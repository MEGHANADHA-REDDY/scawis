# Bolkar Fit

A voice-first blouse fitting notebook for independent tailors. Speak the customer’s name and measurements in **Telugu, Hindi, or English**, review the read-back, correct a value, and save the fitting. Wispr Flow provides dictation.

## Judges — start here

Clone this public repository and run the following from the **repository root**. Start Docker Desktop or Docker Engine first. Docker Compose v2 is required.

```sh
git clone https://github.com/MEGHANADHA-REDDY/scawis.git
cd scawis
docker compose up --build -d --wait
```

**Open [http://localhost:8080](http://localhost:8080/) on the machine running Docker.** Compose publishes **port 8080** with the mapping `8080:8080`. The page should show the **Bolkar Fit** fitting screen and language switch.

- **No API keys, secrets, environment variables, or `.env` file are required.** There is no `.env.example` because the app requires no environment setup.
- The first build needs internet access to download the base image, dependencies, and two public Piper voice models.
- **Use Wispr Flow for the voice demo.** Install and sign in to Flow, then follow the sample fitting below. Flow transcribes each spoken turn and Bolkar Fit processes it automatically.
- Run `docker compose ps` to confirm the `app` service is **healthy** and publishes `8080->8080/tcp`. Run `docker compose down` to stop it.

## Verify a complete fitting

**For a quick review, select English** in both Bolkar Fit and Wispr Flow. If you prefer Telugu or Hindi, select that language in both apps and use the matching column below. With sound on, start a new fitting. Dictate one row at a time, stop Wispr Flow, and wait for the app’s reply.

| Step | English | తెలుగు | हिन्दी | What to check |
| --- | --- | --- | --- | --- |
| 1 | Customer name Anita. | కస్టమర్ పేరు అనిత. | नाम अनीता। | The customer name appears on the card. |
| 2 | Shoulder sixteen, bust thirty-six, waist thirty, sleeve ten, blouse length fifteen. | భుజం పదహారు, ఛాతీ ముప్పై ఆరు, నడుము ముప్పై, చేతి పొడవు పది, బ్లౌజ్ పొడవు పదిహేను. | कंधा सोलह, छाती छत्तीस, कमर तीस, बाजू की लंबाई दस, ब्लाउज़ की लंबाई पंद्रह। | The card shows **16, 36, 30, 10, 15 inches**. The app reads back the values in the selected language. |
| 3 | Sleeve nine and a half. | చేతి పొడవు తొమ్మిదిన్నర. | बाजू की लंबाई साढ़े नौ। | The app asks whether to change the sleeve from 10 to 9.5 inches. |
| 4 | Yes. | అవును. | हाँ। | Sleeve changes to **9.5 inches**. |
| 5 | Done. | అయిపోయింది. | हो गया। | The app asks whether to save the named fitting. |
| 6 | Yes. | అవును. | हाँ। | The card appears under saved fittings. Refresh the same page to check that it persists. |

Use **Hear reply**, **జవాబు వినండి**, or **जवाब सुनें** to replay the latest prompt.

## Use Wispr Flow

Choose the same language in Bolkar Fit and in **Wispr Flow’s language settings**. Start a fitting, focus the dictation field, and use Flow’s own start and stop controls. When you stop, Flow inserts the transcript and the app processes it automatically.

You can speak directly with conversation between measurements. Try **“Can you lift your arm? Sleeve thirteen inches. Please stand straight. Waist thirty inches.”** When Flow sends the transcript, the card should show sleeve **13 in** and waist **30 in**.

- **Correct yourself in the same turn:** “Sleeve thirteen, actually twelve and a half” proposes **12.5 in**. Changing an existing value still requires confirmation.
- **Give two possible values:** “Sleeve twelve or thirteen inches, waist thirty” captures waist and asks which sleeve value to use. Reply “Thirteen.”
- **Mark a measurement if the shop is busy:** “Note this,” “కొలత రాయి,” and “नोट करो” are available when you want to mark each measurement.

Review the read-back before saving. The app sees a transcript, so it can still need clarification when people discuss previous measurements or talk over one another.

### Find a returning customer's fitting

Use the same dictation field, even between fittings. Say **“Show Anita’s fitting,” “అనిత ఫిట్టింగ్ చూపించండి,”** or **“अनीता की फिटिंग दिखाइए।”** If there are several matches, the app lists their dates under **Saved fittings**. Say **“Option two”** (or **“ఎంపిక రెండు”** or **“विकल्प दो”**) to open the second card. Say **“Show Anita’s last fitting”** to open her newest card directly. Your current draft stays available.

### Reuse a saved fitting for a new blouse

Open the saved card you want, then use the same dictation field:

- **English:** “Use this fitting for a new blouse.”
- **Telugu:** “ఈ కొలతలు కొత్త బ్లౌజ్ కోసం వాడండి.”
- **Hindi:** “ये नाप नए ब्लाउज़ के लिए इस्तेमाल करें।”

You can also use the **Use for a new blouse** button on the saved card. If a fitting is already in progress, confirm before replacing that unsaved draft. The app copies the customer name and measurements into a new draft. Change the values you need, then save. The original and new fitting stay available as two dated cards.

## Open on a phone

Connect the phone and the Docker computer to the same trusted Wi-Fi. Find the computer’s Wi-Fi IPv4 address using `ipconfig` on Windows or network settings on macOS/Linux. Open `http://<computer-ip>:8080` on the phone, for example `http://192.168.1.42:8080`. Keep Docker running. If it works on the computer but not the phone, check the host firewall and whether the Wi-Fi blocks connections between devices.

The GitHub URL is for source code. The app URL is available on the machine running it, or over the local network as described above.

## Run locally without Docker

From the repository root on Windows, with Python installed:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install piper-tts==1.4.1
New-Item -ItemType Directory -Force voices | Out-Null
.\.venv\Scripts\python.exe -m piper.download_voices --download-dir voices te_IN-maya-medium hi_IN-pratham-medium
.\.venv\Scripts\python.exe server.py
```

Keep PowerShell open and visit [http://127.0.0.1:8080](http://127.0.0.1:8080/). Press **Ctrl+C** to stop. The environment and model setup is one-time.

## Dependencies and storage

- Wispr Flow provides speech-to-text. Browser JavaScript interprets the transcript and manages the fitting.
- The Python server serves the app and uses [Piper](https://github.com/OHF-Voice/piper1-gpl) for local neural read-back in Telugu ([Maya](https://huggingface.co/rhasspy/piper-voices/tree/main/te/te_IN/maya/medium)) and Hindi ([Pratham](https://huggingface.co/rhasspy/piper-voices/tree/main/hi/hi_IN/pratham/medium)). English playback uses the browser’s voice. Written replies remain available if audio fails.
- Fittings stay in browser storage on the current device and site address. Different addresses or ports have separate storage.

## Troubleshooting

- **“No configuration file provided”** — change into the cloned `scawis` directory before running Compose.
- **Docker API or daemon error** — start Docker Desktop or Docker Engine and retry.
- **Port 8080 is in use** — stop the other local preview, then rerun Compose. For personal testing, you can change the mapping to `8081:8080` and open `http://localhost:8081`.
- **Page unavailable** — run `docker compose ps` and `docker compose logs app` from the repo root.
- **Checking transcript handling** — if you are troubleshooting a dictation issue, paste the exact transcript into the dictation field and compare the result.
- **Silent reply** — turn sound on and tap **Hear reply**. Browsers can require a tap before allowing playback.
