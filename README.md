# Bolkar Fit

**A voice-first fitting notebook for Indian tailoring shops.** A tailor can keep both hands on the tape, call out measurements in the order they take them, and review the fitting before the customer leaves. The same order becomes a stitching job, a customer measurement card, and an itemized invoice.

**Scaler × Wispr Flow hackathon** · Livelihoods and small business · English · తెలుగు · हिन्दी

[Open Bolkar Fit](https://scawis.vercel.app/) · [See a customer card and invoice](https://scawis.vercel.app/card.html#v2.WyJEZW1vIixbWyJTaGlydCIsMSw0MDAsIjIwMjctMDEtMTAiLFsyLDQwXV1dXQ) · [Fallbacks](#when-something-goes-wrong) · [UI contributor guide](#handoff-for-ui-contributors)

## Start locally

From the repository root, with Docker running:

```sh
docker compose up --build -d --wait
```

**Open [localhost:8080](http://localhost:8080/).** Port 8080 shows the fitting screen. No API key or `.env` file is required to start. The first build downloads the Telugu and Hindi speech models. Check startup with `docker compose ps` and `docker compose logs app`. Stop with `docker compose down`. [Docker setup](docker-compose.yml)

## Try a fitting in two minutes

1. Choose **English → Men’s shirt → New fitting**. Click **Speak here**, start Wispr Flow using your device shortcut, and dictate. Stop Flow to insert the transcript. Bolkar Fit processes it automatically.
2. Try this on the live site or with NVIDIA enabled locally. Use your own test phone number in place of the bracketed words.

   > Customer name Anita. Mobile number [your ten-digit number]. Two shirts, one white and one red. Neck 15, shoulder 16, chest 40, waist 34, sleeve 24, shirt length 28, cuff 8. Both due on 10 January 2027. The red shirt needs a pocket. Four hundred rupees each.

3. Check the illustrated card. Select **Red shirt** to see its notes and deadline. Ask **“What is the total for both shirts?”** The expected total is **₹800**. Try **“Change the name to Anitha”** to correct the name while keeping the sizes.
4. Say **“Save it.”** The order is stored in this browser. WhatsApp opens with a customer card link ready to send. On the customer page, switch between inches and centimetres or use **Save invoice as PDF** in the print dialog.

**Testing without a model key?** Start a blouse fitting and try shorter turns: “Customer name Anita”, “Mobile number [your number]”, then “Shoulder sixteen, bust thirty-six, waist thirty, sleeve ten, blouse length fifteen.” Say “Done” to save the completed fitting. Use **Add stitching job** to enter delivery details. To diagnose a dictation issue, paste the exact transcript in the same field.

## Try a complete order with Wispr Flow

Select the language and tap **Wispr Flow** to focus the dictation field. Start dictation in Flow. For spoken guidance, tap the speaker next to Wispr Flow. You can still use **New fitting** for the original step-by-step workflow.

Try saying “Anita madam blouse, shoulder fourteen and a half, chest thirty-six, waist thirty, sleeve ten, blouse length fifteen, delivery Saturday, stitching charge eight hundred, advance three hundred.”

Stop Flow and check the readback. The single-garment review should show ₹800 total, ₹300 received and ₹500 due. Give the customer's phone number, then say “Save” after checking the order. Saving opens the existing WhatsApp sharing flow. Only send a card to the intended customer.

- Give measurements in inches. The centimetre switch changes the display.
- Say “Sleeve half inch increase cheyyi”, “Delivery Saturday kaadu Monday” or “Waist thirty, sorry, thirty-two” while reviewing.
- “Advance four hundred” replaces the advance. “Advance another 100” adds ₹100. Say “Undo” to reverse the last size or payment correction in a single-piece review, or “Repeat” to hear the reply again.
- A weekday means its next occurrence, including when you say “next Saturday”. Check the calendar date before saving. An advance records money received and does not initiate payment.
- The local shortcut expects a customer, one garment, sizes, then delivery and pricing. More complex orders can use the existing multi-piece workflow. For later payments open the job for editing, dictate the advance, check the balance and save.

## Regression checks

Run `node --test tests/flow.test.mjs` with Node 20 or later. For the optional browser test, run Docker Compose locally and use `python tests/browser.py` with Python Playwright and Chrome installed. The test uses a fresh browser context, simulates Flow text entry and blocks external sharing. It doesn't require a Wispr Flow account.

## What the tailor and customer can do

| During a fitting | After the fitting |
| --- | --- |
| Record a blouse, men’s shirt, or pants. Each garment has its own measurement fields. | Find a customer by voice, choose among dated fittings, or reuse a fitting in a new draft. |
| Capture several pieces, customer details, deadlines, prices and notes in a single supported AI turn. Shirts can share a measurement set and have individual exceptions. | Track stitching jobs by deadline. Pieces from one order with the same customer number and deadline can be marked ready together. |
| Review sizes, hear a read-back, ask what is missing, or ask about prices, dates and measurements on the current card. | Send the customer a read-only snapshot with measurements, shopping units, delivery dates and an invoice. Anyone with the link can read it. |
| Set shop rates or override an individual price. Starting rates are ₹400 for a shirt, ₹300 for pants and ₹350 for a blouse. | Compare numeric measurements with a retailer’s body-size chart. The app does not promise a universal S/M/L size. |

## When something goes wrong

| Situation | What the app does and what to do next |
| --- | --- |
| Wispr is still recording or text lands elsewhere | Press **Speak here**, start Flow, speak, then stop Flow. A pause by itself does not submit text. Check the transcript first if a name or number sounds wrong. |
| NVIDIA is unavailable, times out, or returns no usable initial extraction | The initial fitting flow tries the built-in parser. Named measurements and simpler turns work best. Free-form mixed-language orders depend on the model. |
| A correction cannot be applied to an open order | The review stays open. Retry the correction or edit the field. The app rejects an AI correction that unexpectedly changes the number of pieces. |
| Name or mobile number is missing or invalid | Saving asks for the missing detail. Dictate the name or number again, or use **Edit name / phone**. A new save requires a valid Indian mobile number. |
| A measurement is missing, unclear or out of range | AI measurements must be numeric and greater than 0 and at most 100 inches. Unusable values stay blank. Review flags gaps and can read them aloud. The basic fitting flow requests missing sizes before saving. An order with a valid name, phone and deadlines can retain incomplete sizes for later completion; **Mark ready** stays disabled until the required sizes are filled. |
| A garment or deadline is unclear | Review flags an unsupported garment or ambiguous details. A missing delivery date blocks order sharing and prompts for the affected piece. Orders showing more than 12 extracted pieces ask the tailor to dictate the rest separately. |
| Two pieces differ, or a price or note is omitted | Check the piece buttons. Explicit size overrides, notes and dates belong to their piece. A missing price uses the shop default; notes are optional. |
| A question has no answer on the card | Recognized questions use a read-only path. Missing values are reported as unrecorded. An unclear query or unavailable question service asks the tailor to rephrase. Unexpected phrasing can still be misinterpreted; check the review. |
| More than one fitting matches a name | Choose a numbered match or ask for the **last fitting**. With no match the current draft is kept. Reuse creates a new draft and can ask before replacing work in progress. |
| Read-back is silent | Check **Sound** and tap **Hear reply**. English uses a browser voice; Hindi and Telugu use the local speech service on supported browsers. The written reply remains visible when audio fails. |
| Browser storage or connectivity fails | The app reports storage errors. Use the same browser and site address to find saved work. Cached app files can support basic local entry; AI, server speech and sharing need their respective services. Browser storage is the shop’s working copy. Clearing it can remove fittings. |
| WhatsApp or the short link service is unavailable | Use **Open WhatsApp** if the popup is blocked. Same-host persistent servers can issue short links. Vercel and short-link failures use a self-contained snapshot link. When testing from localhost, set the deployed HTTPS address under **Shop stitching rates** before sharing externally. |
| Pickup automation is unconfigured or delivery is unconfirmed | The tailor can send manually through WhatsApp. A successful provider response acknowledges the message request; it does not confirm the customer read it. |

## How voice and storage work

**Wispr Flow → transcript → fitting/order parser → illustrated review → save → customer link.** Wispr supplies the text. NVIDIA interprets free-form transcripts when configured. The app validates fields, computes prices, and controls saving. Card questions use the model to identify the requested piece and field; the app reads the answer from the actual card.

- **Optional NVIDIA extraction:** copy [.env.example](.env.example) to `.env`, set `NVIDIA_API_KEY`, and restart the app. Check [local AI status](http://localhost:8080/api/ai-status). The configured model receives the dictated transcript, which can include customer details. Keep keys server-side.
- **Order storage:** fittings, jobs and shop settings live in browser local storage. The Docker volume `customer_cards` holds SQLite snapshots for short links. A snapshot already sent to a customer stays as shared; send a new link after editing.
- **Sharing:** normal order saving prepares a WhatsApp draft. Optional automatic pickup notifications use the server-side WhatsApp settings in [.env.example](.env.example). A configured demo recipient redirects automatic messages to the test number. Manual chat links use the order’s customer number.

<details><summary>Run without Docker on Windows</summary>

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install piper-tts==1.4.1
New-Item -ItemType Directory -Force voices | Out-Null
.\.venv\Scripts\python.exe -m piper.download_voices --download-dir voices te_IN-maya-medium hi_IN-pratham-medium
.\.venv\Scripts\python.exe server.py
```

Open [localhost:8080](http://localhost:8080/). On later runs only the last command is needed.

</details>

## Handoff for UI contributors

**Scope for the next teammate: UI and UX only.** Start with the presentation files below. The existing voice, parsing, validation, pricing, storage and sharing behavior is the baseline for the redesign.

| Surface | Files and boundaries |
| --- | --- |
| Tailor workspace | [Page markup](app/index.html), [styles](app/style.css), [translated UI copy](app/language.mjs). Preserve element IDs, form types, language keys, labels and event hooks used by [the controller](app/app.mjs). |
| Customer card and printable invoice | [Customer page](app/card.html), [card styles](app/customer-card.css), [rendering](app/card.mjs). Preserve inch/cm conversion, invoice arithmetic, old link decoding and the invoice-only print layout. |
| Behavior to preserve | [Fitting parser](app/fitting.mjs), [order commands](app/orders.mjs), [history](app/history.mjs), [jobs](app/jobs.mjs), [card link format](app/card-link.mjs), [audio playback](app/playback.mjs), [server](server.py), [NVIDIA integration](nvidia_ai.py). |

**Before handing back a visual change:** try mobile and desktop, all three languages, keyboard focus on the dictation field, the garment buttons, a missing deadline, and a complete save. Open a previously shared card and its print view. Test locally first. Push or deploy only when the project owner asks.
