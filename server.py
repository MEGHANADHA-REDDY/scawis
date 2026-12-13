import hmac
import re
from urllib.request import Request, urlopen
import sqlite3
import hashlib
import secrets
from contextlib import closing
import argparse
import io
import json
import mimetypes
import os
import threading
import wave
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from piper import PiperVoice
from nvidia_ai import DEFAULT_NVIDIA_MODEL, FIELDS, extract_transcript, interpret_question


ROOT = Path(__file__).resolve().parent
MODELS = {"te": "te_IN-maya-medium", "hi": "hi_IN-pratham-medium"}
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("font/woff2", ".woff2")
mimetypes.add_type("application/manifest+json", ".webmanifest")


def messaging_configured():
    demo = os.getenv("WHATSAPP_DEMO_RECIPIENT", "").strip()
    mode_ready = bool(re.fullmatch(r"[6-9][0-9]{9}", demo)) if demo else bool(os.getenv("WHATSAPP_TEMPLATE"))
    return mode_ready and all(os.getenv(name, "").strip() for name in (
        "WHATSAPP_ACCESS_TOKEN", "WHATSAPP_PHONE_ID",
        "WHATSAPP_GRAPH_VERSION", "SHOP_MESSAGING_PASSWORD"
    ))


class FittingServer(ThreadingHTTPServer):
    def __init__(self, address, model_dir):
        super().__init__(address, FittingHandler)
        self.model_dir = model_dir
        self.voices = {}
        self.speech_lock = threading.Lock()

    def speak(self, language, text):
        with self.speech_lock, io.BytesIO() as output:
            if language not in self.voices:
                self.voices[language] = PiperVoice.load(
                    self.model_dir / f"{MODELS[language]}.onnx"
                )
            with wave.open(output, "wb") as wav:
                self.voices[language].synthesize_wav(text, wav)
            return output.getvalue()


class FittingHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "app"), **kwargs)

    def end_headers(self):
        # Make browsers revalidate app files so a rebuilt app shows up on a normal refresh.
        if self.command in ("GET", "HEAD") and "Cache-Control" not in self._headers_text():
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def _headers_text(self):
        return b"".join(getattr(self, "_headers_buffer", [])).decode("latin-1")

    def card_db(self):
        directory = ROOT / "card-data"
        directory.mkdir(exist_ok=True)
        db = sqlite3.connect(directory / "cards.sqlite")
        db.execute("CREATE TABLE IF NOT EXISTS cards (id TEXT PRIMARY KEY, digest TEXT UNIQUE, token TEXT NOT NULL)")
        return db

    def store_card(self):
        if os.getenv("VERCEL"):
            self.send_error(503, "Share a self-contained card on this host")
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if self.headers.get_content_type() != "application/json" or not 0 < size <= 24000:
                raise ValueError
            token = json.loads(self.rfile.read(size))["token"]
            if not isinstance(token, str) or not re.fullmatch(r"v2\.[A-Za-z0-9_-]+", token):
                raise ValueError
        except (ValueError, TypeError, KeyError):
            self.send_error(400)
            return
        digest = hashlib.sha256(token.encode()).hexdigest()
        with closing(self.card_db()) as db, db:
            db.execute("INSERT OR IGNORE INTO cards VALUES (?, ?, ?)", (secrets.token_urlsafe(12), digest, token))
            code, = db.execute("SELECT id FROM cards WHERE digest=?", (digest,)).fetchone()
        output = json.dumps({"path": "/c/" + code}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(output)))
        self.end_headers()
        self.wfile.write(output)

    def do_GET(self):
        if re.fullmatch(r"/c/[A-Za-z0-9_-]{16}", self.path):
            with closing(self.card_db()) as db:
                row = db.execute("SELECT token FROM cards WHERE id=?", (self.path[3:],)).fetchone()
            if not row:
                self.send_error(404)
                return
            self.send_response(302)
            self.send_header("Location", "/card.html#" + row[0])
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return
        if self.path != "/api/ai-status":
            super().do_GET()
            return
        output = json.dumps({"whatsapp": messaging_configured(), "enabled": bool(os.getenv("NVIDIA_API_KEY", "").strip())}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(output)))
        self.end_headers()
        self.wfile.write(output)

    def do_POST(self):
        if self.path == "/api/cards":
            self.store_card()
            return
        if self.path == "/api/notify":
            self.notify_customer()
            return
        if self.path in ("/api/extract", "/api/card-question"):
            self.extract()
            return
        if self.path != "/api/speech":
            self.send_error(404)
            return
        if self.headers.get_content_type() != "application/json":
            self.send_error(415)
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 4096:
                raise ValueError
            request = json.loads(self.rfile.read(size))
            language, text = request["language"], request["text"]
            if language not in MODELS or not isinstance(text, str) or not 0 < len(text.strip()) <= 700:
                raise ValueError
        except (TypeError, ValueError, KeyError):
            self.send_error(400, "Expected Telugu or Hindi and a short reply")
            return

        try:
            audio = self.server.speak(language, text)
        except Exception as error:
            self.log_error("Speech synthesis failed: %s", type(error).__name__)
            self.send_error(503, "Speech unavailable")
            return
        self.send_response(200)
        self.send_header("Content-Type", "audio/wav")
        self.send_header("Content-Length", str(len(audio)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(audio)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def notify_customer(self):
        if not messaging_configured():
            self.send_error(503)
            return
        token = "Bearer " + os.environ["SHOP_MESSAGING_PASSWORD"]
        if not hmac.compare_digest(self.headers.get("Authorization", "").encode(), token.encode()):
            self.send_error(403)
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 24000:
                raise ValueError
            body = json.loads(self.rfile.read(size))
            phone = body["phone"]
            demo = os.getenv("WHATSAPP_DEMO_RECIPIENT", "").strip()
            message = body["message"].strip() if demo else " ".join(body["message"].split())
            if not re.fullmatch(r"[6-9][0-9]{9}", phone) or not 0 < len(message) <= (4096 if demo else 1000):
                raise ValueError
        except (AttributeError, TypeError, ValueError, KeyError):
            self.send_error(400)
            return
        payload = {"messaging_product": "whatsapp", "to": "91" + phone, "type": "template",
                   "template": {"name": os.getenv("WHATSAPP_TEMPLATE"),
                                "language": {"code": os.getenv("WHATSAPP_LANGUAGE") or "en_US"},
                                "components": [{"type": "body", "parameters": [{"type": "text", "text": message}]}]}}
        if demo:
            payload = {"messaging_product": "whatsapp", "to": "91" + demo, "type": "text", "text": {"body": message}}
        url = "https://graph.facebook.com/{}/{}/messages".format(os.environ["WHATSAPP_GRAPH_VERSION"], os.environ["WHATSAPP_PHONE_ID"])
        request = Request(url, data=json.dumps(payload).encode(), headers={
            "Authorization": "Bearer " + os.environ["WHATSAPP_ACCESS_TOKEN"], "Content-Type": "application/json"})
        try:
            with urlopen(request, timeout=12) as response:
                if not json.load(response).get("messages"):
                    raise ValueError
        except (OSError, ValueError):
            self.send_error(502)
            return
        self.send_response(204)
        self.end_headers()

    def extract(self):
        key = os.getenv("NVIDIA_API_KEY", "").strip()
        nvidia_model = os.getenv("NVIDIA_MODEL", "").strip() or DEFAULT_NVIDIA_MODEL
        if not key:
            self.send_error(503, "AI extraction not configured")
            return
        if self.headers.get_content_type() != "application/json":
            self.send_error(415)
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 12000:
                raise ValueError
            body = json.loads(self.rfile.read(size))
            text, garment, today = body["transcript"], body["garment"], body["today"]
            if not isinstance(text, str) or not 0 < len(text.strip()) <= 4000 or garment not in FIELDS:
                raise ValueError
            from datetime import date
            today = date.fromisoformat(today).isoformat()
        except (AttributeError, TypeError, ValueError, KeyError):
            self.send_error(400)
            return
        try:
            if self.path == "/api/card-question":
                pieces = body.get("pieces")
                if not isinstance(pieces, list) or not 1 <= len(pieces) <= 40:
                    self.send_error(400)
                    return
                result = interpret_question(key, nvidia_model, text, pieces)
            else:
                result = extract_transcript(key, text, garment, today, nvidia_model)
            output = json.dumps(result).encode()
        except Exception:
            self.send_error(502, "AI extraction unavailable")
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(output)))
        self.end_headers()
        try:
            self.wfile.write(output)
        except (BrokenPipeError, ConnectionResetError):
            pass


if __name__ == "__main__":
    # Local launches use the same NVIDIA settings as Docker Compose.
    env_file = ROOT / ".env"
    if env_file.is_file():
        for line in env_file.read_text(encoding="utf-8-sig").splitlines():
            name, separator, value = line.partition("=")
            if separator and name.strip() in {"NVIDIA_API_KEY", "NVIDIA_MODEL"}:
                os.environ.setdefault(name.strip(), value.strip().strip(chr(34) + chr(39)))
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", default=8080, type=int)
    parser.add_argument("--voices", default=ROOT / "voices", type=Path)
    options = parser.parse_args()
    with FittingServer((options.host, options.port), options.voices) as server:
        print(f"Bolkar Fit: http://{options.host}:{options.port}", flush=True)
        server.serve_forever()
