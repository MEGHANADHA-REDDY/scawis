import { uiText } from "./language.mjs";

let context;
const instructions = new Map();
let current;
let request;

export function primePlayback() {
  if (!globalThis.AudioContext) return;
  context ??= new AudioContext();
  if (context.state === "suspended") context.resume().catch(() => {});
}

export function cancelPlayback() {
  request?.abort();
  request = undefined;
  current?.stop();
  current = undefined;
}

export async function speakOffline(language, text, onError, onEnd) {
  cancelPlayback();
  if (!context) {
    onError();
    return;
  }
  const controller = new AbortController();
  request = controller;
  try {
    if (context.state === "suspended") await context.resume();
    const isGuide = (language === "te" || language === "hi") && text === uiText("flowSteps", language);
    let buffer = isGuide && instructions.get(language);
    if (isGuide && !buffer) {
      try {
        const clip = await fetch(`./steps-${language}.wav`, { signal: controller.signal });
        if (clip.ok) buffer = await context.decodeAudioData(await clip.arrayBuffer());
      } catch {
        if (controller.signal.aborted) return;
        // Older installations may not have the recordings yet.
      }
    }
    if (!buffer) {
      const response = await fetch("/api/speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, text }),
        signal: controller.signal
      });
      if (!response.ok) throw new Error("Speech service unavailable");
      buffer = await context.decodeAudioData(await response.arrayBuffer());
    }
    if (isGuide) instructions.set(language, buffer);
    if (controller.signal.aborted) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.onended = () => {
      source.disconnect();
      if (current !== source) return;
      current = undefined;
      onEnd?.();
    };
    source.start();
    current = source;
  } catch {
    if (!controller.signal.aborted) onError();
  } finally {
    if (request === controller) request = undefined;
  }
}
