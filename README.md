# Bolkar Fit

Bolkar Fit is a voice-first notebook for blouse, men’s shirt, and men’s pants fittings. A tailor can call out measurements while holding the tape, hear the values back, and save a dated card under the customer's name. When the customer returns, the tailor can find the old card by voice and use it for a new order.

Bolkar Fit was built for **India Runs on Voice** in the **Livelihoods and small business** track. It supports **English, Telugu, and Hindi**.

## Run the app

Start Docker Desktop or Docker Engine with Docker Compose v2. Open a terminal and run:

```sh
git clone https://github.com/MEGHANADHA-REDDY/scawis.git
cd scawis
docker compose up --build -d --wait
```

Open **[http://localhost:8080](http://localhost:8080/)** on the computer running Docker. The page should display **Bolkar Fit** and the language switch. Compose maps host port **8080** to container port **8080**.

- **No API keys or `.env` file are needed.** The first build needs internet access to download the Python image, dependencies, and two public Piper voice models.
- Run `docker compose ps` from the repo root to check that the app is **healthy** and that port **8080** is published.
- If you already cloned the repo, run `git pull --ff-only` before rebuilding with the command above.
- Run `docker compose down` to stop the app.

## Works offline and installs like an app

- **Offline:** after the first visit, the app keeps a copy of itself on the device. It still opens, records and saves fittings with no internet. An **Offline** tag appears in the header while the connection is down. Spoken replies in Telugu and Hindi need the app's server, so they come back when it is reachable again.
- **Install:** in Chrome or Edge, use **Install app** or **Add to Home screen** to put Bolkar Fit on the home screen with its own icon. Browsers allow this on `localhost` or over HTTPS.
- **Inches or centimetres:** the **in / cm** switch in the header changes how every measurement is shown. Measurements are always spoken and stored in inches, so saved fittings stay the same when you switch.

## Set up Wispr Flow

### Optional AI extraction

For NVIDIA NIM, set `NVIDIA_API_KEY`. The default model is `nvidia/nemotron-3.5-super-vl-120b-a12b`. To use a different hosted chat model, set `NVIDIA_MODEL` to its exact model ID.

For Docker Compose, copy `.env.example` to `.env` and set the NVIDIA key there. Rebuild with `docker compose up --build -d --wait`. Leave the key empty to use the built-in parser.

When the server has an NVIDIA key, natural dictation uses NVIDIA automatically and the app displays a transcript-sharing notice. Start a fitting and dictate as usual. Try **“Chottu Sachin ke measurements, collar fifteen, shoulder eighteen, chest forty, waist thirty-six, sleeve twenty-four, shirt length thirty, cuff nine. Blue shirt due fifteen December. Slim fit, no chest pocket.”** Select Men’s shirt first. Review the customer name, phone, measurements, and per-piece job details in one screen, then select **Save order**. You can dictate several pieces with different deadlines and instructions. Missing measurements stay blank and the job can be reopened through **Complete measurements**. The original transcript is available in the review.

If AI extraction fails, the built-in rules handle the turn. Check that the name, units, measurements, date, and notes are correct before saving.

1. Install and sign in to **Wispr Flow** on the device you will use for dictation.
2. Select the same language in **Bolkar Fit** and **Wispr Flow**. The app's switch changes its interface and replies. Wispr Flow's setting controls transcription.
3. Turn on sound, select the **Dictation** field, and use Wispr Flow's start and stop controls for each turn. Bolkar Fit processes the text automatically after Flow inserts it.
4. Let the app finish speaking before the next turn. Tap **Hear reply** to replay a prompt.

The **same Dictation field** handles measurements, confirmations, lookup, and reuse. You can search for a saved fitting without starting a new one.

Check the spelling shown on the card after dictating a name. In English mode, a name transcribed in Telugu or Devanagari prompts you to retry with English selected in Wispr Flow. If Flow uses the wrong spelling, say the letters (“Name R O C H A N”) or choose **Edit name / phone** to type it exactly. **Edit name / phone** is also available on saved cards.

## Try the complete workflow

Pick one language and use its column throughout. Dictate one row at a time, stop Flow, and wait for the reply. Use the customer name as it appears on the saved card.

### Record a fitting

Select **Blouse** at the top right, then click **New fitting**. In Telugu it appears as **కొత్త ఫిట్టింగ్** and in Hindi as **नई फिटिंग**.

| English | తెలుగు | हिन्दी | What happens |
| --- | --- | --- | --- |
| Customer name Anita. | కస్టమర్ పేరు అనిత. | नाम अनीता। | The customer's name appears on the draft. |
| Shoulder sixteen, bust thirty-six, waist thirty, sleeve ten. | భుజం పదహారు, ఛాతీ ముప్పై ఆరు, నడుము ముప్పై, చేతి పొడవు పది. | कंधा सोलह, छाती छत्तीस, कमर तीस, बाजू की लंबाई दस। | Four fields fill automatically and the app reads back the values in inches. |
| Done. | అయిపోయింది. | हो गया। | The app tells you blouse length is still needed. |
| Blouse length fifteen. | బ్లౌజ్ పొడవు పదిహేను. | ब्लाउज़ की लंबाई पंद्रह। | The fifth field fills in. |
| Done. | అయిపోయింది. | हो गया। | A dated card appears under **Saved fittings**. |

### Find and reuse the fitting

| English | తెలుగు | हिन्दी | What happens |
| --- | --- | --- | --- |
| Show Anita’s fitting. | అనిత ఫిట్టింగ్ చూపించండి. | अनीता की फिटिंग दिखाइए। | The saved card opens. If there are several matches, choose a numbered card by date, for example **“Option two”**, **“ఎంపిక రెండు”**, or **“विकल्प दो”**. |
| Use this fitting for a new blouse. | ఈ కొలతలు కొత్త బ్లౌజ్ కోసం వాడండి. | ये नाप नए ब्लाउज़ के लिए इस्तेमाल करें। | The app copies the customer name and measurements into a new draft. If another draft is in progress, it asks before replacing it. |
| Sleeve eleven inches. | చేతి పొడవు పదకొండు అంగుళాలు. | बाजू की लंबाई ग्यारह इंच। | The app asks whether to change the sleeve from **10** to **11 inches**. |
| Yes. | అవును. | हाँ। | The new draft shows **11 inches**. |
| Done. | అయిపోయింది. | हो गया। | The saved list now has both dated cards. The original sleeve is **10 in** and the new one is **11 in**. |

Say **“Show Anita’s last fitting”** to open the newest fitting directly. If a partial name matches different customers, the app still asks which record you want. If there is no match, it tells you and keeps your current draft. You can also open a card by tapping it and select **Use for a new blouse**.

### Record a men’s shirt

Select **Men’s shirt** at the top right and click **New fitting**. Say **“Name Rahul”**, then dictate the seven measurements in one turn or in smaller groups:

| Language | Sample dictation |
| --- | --- |
| English | Neck fifteen, shoulder eighteen, chest forty, waist thirty-six, sleeve twenty-four, shirt length thirty, cuff nine. |
| Telugu | మెడ పదిహేను, భుజం పద్దెనిమిది, ఛాతీ నలభై, నడుము ముప్పై ఆరు, చేతి పొడవు ఇరవై నాలుగు, షర్టు పొడవు ముప్పై, కఫ్ తొమ్మిది. |
| Hindi | गला पंद्रह, कंधा अठारह, छाती चालीस, कमर छत्तीस, बाजू की लंबाई चौबीस, शर्ट की लंबाई तीस, कफ़ नौ। |

Say **“Done”** to save. The card is marked **Men’s shirt**. Say **“Show Rahul’s shirt fitting”** to filter out any blouse cards under the same name. Open a shirt card and say **“Use this fitting”** to copy it into a new shirt draft.

### Record men’s pants

Select **Men’s pants** at the top right and click **New fitting**. Say **“Name Rahul”**, then give the six values in inches. Use **inside leg** for inseam and **outside leg** for outseam. **Hip** and **seat** refer to the same field.

| Language | Sample dictation |
| --- | --- |
| English | Waist thirty-four, hip forty, thigh twenty-two, inside leg thirty, outside leg forty, opening fifteen. |
| Telugu | నడుము ముప్పై నాలుగు, హిప్ నలభై, తొడ ఇరవై రెండు, లోపలి పొడవు ముప్పై, బయటి పొడవు నలభై, కింది వెడల్పు పదిహేను. |
| Hindi | कमर चौंतीस, हिप चालीस, जांघ बाईस, अंदर की लंबाई तीस, बाहर की लंबाई चालीस, मोहरी पंद्रह। |

Say **“Done”** to save. Say **“Show Rahul’s pants fitting”** to find the saved card. Open it and say **“Use this fitting”** to start a new pants draft.

### Try real fitting conversation

- **Speak naturally:** “Can you lift your arm? Sleeve thirteen inches. Please stand straight. Waist thirty inches.” The app puts **13 in** in sleeve and **30 in** in waist.
- **Correct yourself in one turn:** “Sleeve thirteen, actually twelve and a half” proposes **12.5 in**. If you are changing a value already on the card, the app asks for confirmation.
- **Resolve an unclear value:** “Sleeve twelve or thirteen inches, waist thirty” records the waist and asks which sleeve value to use. Reply **“Thirteen.”**
- **Mark a measurement if needed:** In a busy conversation, say **“Note this,” “కొలత రాయి,”** or **“नोट करो”** before each value you want to capture.

Run these examples in a fresh draft to see the capture behavior. Listen to the read-back before saving. The app interprets text from Wispr Flow. Overlapping speech or discussion of an old measurement can still produce a transcript that needs clarification.

## How the pieces fit together

| Component | Role |
| --- | --- |
| **Wispr Flow** | Turns what the tailor says into text in the dictation field. |
| **Browser app** | Interprets measurement names, numbers, corrections, lookup commands, and confirmations. Stores drafts and saved cards in browser storage. |
| **Python server** | Serves the web app and generates Hindi and Telugu audio with [Piper](https://github.com/OHF-Voice/piper1-gpl), using [Pratham](https://huggingface.co/rhasspy/piper-voices/tree/main/hi/hi_IN/pratham/medium) and [Maya](https://huggingface.co/rhasspy/piper-voices/tree/main/te/te_IN/maya/medium). English replies use browser speech synthesis. |
| **Docker Compose** | Builds and serves the app and speech service together on port 8080. |

Saved fittings stay in the browser on the **same device, browser profile, and site address**. They do not sync across devices. Keep the same URL while testing persistence, because `localhost`, `127.0.0.1`, and another port each use separate browser storage.

## Track stitching jobs and pickup dates

1. Tap **Add stitching job** on the measurement card right after saving a fitting. To use an older card, tap **Add stitching job** under **Stitching jobs** and choose the fitting in the form.
2. The **Dictate job details** field in the form is ready for Wispr Flow. Say **“Blue shirt. Due 12 December. Slim fit, no chest pocket.”** For Hindi or Telugu, use the example shown in the form. You can edit any field, including picking a date on the calendar.
3. Review the fields and tap **Save job**. Open the same fitting again to add another piece, for example **“White shirt. Due 15 December. Regular fit, add a chest pocket.”**
4. Find both pieces under **Stitching jobs**. Pending jobs are sorted by due date. Use **Edit job** for a changed pickup date or instructions and **Mark ready** when stitching is complete.

Each job keeps its own date, instructions, and copy of the garment measurements. Jobs stay in the current browser alongside saved fittings.

## Several pieces or customers in one visit

Say these in the same **Dictation** field. Each is understood in English, Telugu, and Hindi.

| English | తెలుగు | हिन्दी | What happens |
| --- | --- | --- | --- |
| Three shirts, same measurements. | మూడు షర్టులు, ఒకే కొలతలు. | तीन शर्ट, एक ही नाप। | The card shows **× 3**. Saved cards and stitching jobs made from this fitting keep the count. |
| Now pants. | ఇప్పుడు ప్యాంటు. | अब पैंट। | Saves the finished shirt and starts pants for the same customer. Measurements both garments share, such as **waist**, are filled in already. |
| Next customer, Priya. | తర్వాతి కస్టమర్ ప్రియ. | अगला ग्राहक प्रिया। | Saves the finished fitting and starts a new one for Priya. |

| Phone 98480 12345. | ఫోన్ నంబర్ 98480 12345. | फ़ोन नंबर 98480 12345। | Saves the customer's mobile number under their name. You can also say it with the name: “Customer name Ravi, phone 98480 12345.” |

When a stitching job is marked **Ready**, a **Send on WhatsApp** button opens WhatsApp with a message telling the customer their stitching is ready, in the app's language. You still tap Send in WhatsApp. The number is optional, stays on this device, and can be typed or fixed with **Edit name / phone**.

The app never drops work. If the current garment is only half measured, it lists the missing measurements instead of moving on. “Now pants” also works right after opening an old card with “Show Ravi’s shirt fitting”.

## Other ways to run

**On a phone:** Connect the phone and Docker computer to the same trusted Wi-Fi. Use `ipconfig` on Windows or network settings on macOS/Linux to find the computer's Wi-Fi IPv4 address. On the phone, open `http://<computer-ip>:8080`. If the computer can open it and the phone cannot, check the firewall and Wi-Fi device isolation.

**Without Docker on Windows:** From the repo root, with Python installed:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install piper-tts==1.4.1
New-Item -ItemType Directory -Force voices | Out-Null
.\.venv\Scripts\python.exe -m piper.download_voices --download-dir voices te_IN-maya-medium hi_IN-pratham-medium
.\.venv\Scripts\python.exe server.py
```

Keep the terminal open and visit [http://127.0.0.1:8080](http://127.0.0.1:8080/). Press **Ctrl+C** to stop. After the first setup, only the final command is needed to restart it.

## Troubleshooting

| If you see this | Check this |
| --- | --- |
| `no configuration file provided` | Run Compose from the `scawis` folder that contains `docker-compose.yml`. |
| Docker daemon or API error | Start Docker Desktop or Docker Engine and retry. |
| Port 8080 already in use | Stop the other preview or container on port 8080 and retry. |
| Page unavailable | Run `docker compose ps` and `docker compose logs app` from the repo root. |
| Dictation does not update the card | Focus **Dictation**, match the language in Flow, and stop dictation so Flow inserts its text. To isolate the parser during troubleshooting, paste the exact transcript. |
| Saved fitting cannot be found | Check the exact customer name and use the same browser and URL where it was saved. |
| Reply is silent | Turn sound on and tap **Hear reply**. Browsers may require a tap before playing audio. The written prompt is also shown. |

### Pricing and WhatsApp

Set shop defaults under Stitching jobs → Shop stitching rates. Each piece also has an editable rupee price. Dictate a price per piece to override the default for that order. New saves require an Indian mobile number. The invoice uses quantity × unit price. The measurement card gives numeric shopping references in inches to compare with a retailer’s body-size chart.

Pieces in one order with the same customer number and deadline share a completion button. Separate deadlines have separate pickup invoices. Older jobs without an order identifier stay independent.

Saving requests a new tab for the customer’s WhatsApp chat with the measurement chart and invoice prefilled. If the browser blocks the new tab after dictation, click Open WhatsApp. Use Share card image on supported devices or download the PNG and attach it to the chat. Tap Send in WhatsApp. This works without messaging credentials. The Docker backend supports automatic pickup notifications when configured. In the ignored .env file set WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_GRAPH_VERSION (your supported Graph version), WHATSAPP_TEMPLATE (approved utility template with one positional body text parameter), WHATSAPP_LANGUAGE (template language code), and SHOP_MESSAGING_PASSWORD (a private shop password). Restart Docker and enter the shop password on the first send in each browser session. Use a customer number authorized for WhatsApp updates. A provider acknowledgement means accepted for delivery. Without configuration, or if sending fails, use the WhatsApp link to send manually. Long invoices exceeding the template limit also have a manual link.
