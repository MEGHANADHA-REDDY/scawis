import { encodeCard } from "./card-link.mjs";
import { flowOrder } from "./flow.mjs";
import { spokenSizes } from "./fitting.mjs";
import { cleanCustomerName, customerNameError, fieldsFor, fittingConfirmation, newFitting, runTurn, updateCustomerName } from "./fitting.mjs";
import { fieldText, languages, uiText } from "./language.mjs";
import { cancelPlayback, primePlayback, speakOffline } from "./playback.mjs";
import { findFittings, fittingLookup, fittingOption, historyNeedsChoice, isFittingReuseCommand } from "./history.mjs";
import { deadline, localDate, makeJob, numberedJobPieces, parseJobSpeech, readJobDate } from "./jobs.mjs";
import { parseBatch } from "./orders.mjs";
import { addDemoData } from "./demo.mjs";
import { formatPhone, garmentNames, normalizePhone, parseOrderCommand, readPhone, sharedMeasurements, whatsappLink } from "./orders.mjs";

const key = "bolkar-fit-v1";
const byId = id => document.getElementById(id);
const input = byId("transcript");
const speechEngine = globalThis.speechSynthesis;
const hasOfflineVoice = Boolean(globalThis.AudioContext && location.protocol !== "file:");
const canSpeak = Boolean(speechEngine || hasOfflineVoice);
let autoSubmitTimer;
let lastReply;
let lookup;
let selectedSavedId;
let pendingReuse;
let editingName;
let editingJob;
let aiEnabled = false;
// Keep the disclosure in the scrolling page on phones, outside the fixed dock.
const mobileLayout = matchMedia("(max-width: 760px)");
function placeAiNotice() {
  const notice = byId("ai-notice");
  if (mobileLayout.matches) document.querySelector(".intro").after(notice);
  else byId("form").after(notice);
}
mobileLayout.addEventListener("change", placeAiNotice);
placeAiNotice();
if (location.protocol !== "file:") {
  fetch("/api/ai-status", { cache: "no-store", signal: AbortSignal.timeout(3000) })
    .then(response => response.ok ? response.json() : null)
    .then(status => {
      aiEnabled = status?.enabled === true;
      byId("ai-notice").hidden = !aiEnabled;
    })
    .catch(() => {});
}
let jobTranscriptTimer;
let storageAvailable = true;
let lastRender = { id: undefined, values: {} };
let justSavedId;
let state = { active: null, saved: [], sound: canSpeak };

try {
  const saved = JSON.parse(localStorage.getItem(key) ?? "null");
  if (saved && Array.isArray(saved.saved)) state = saved;
} catch {
  storageAvailable = false;
}
if (!Array.isArray(state.jobs)) state.jobs = [];
if (new URLSearchParams(location.search).has("demo")) {
  addDemoData(state);
  history.replaceState(null, "", location.pathname);
  try { localStorage.setItem(key, JSON.stringify(state)); } catch { storageAvailable = false; }
}
let lang = languages.includes(state.lang) ? state.lang : "te";
const t = key => uiText(key, lang);
const localizedReply = key => ({ text: uiText(key, "en"), speech: uiText(key, "te"), hindi: uiText(key, "hi") });
// Values are always stored in inches; the unit switch only changes how they are shown.
const shown = inches => state.unit === "cm" ? Number((inches * 2.54).toFixed(1)) : inches;
const unitLabel = () => t(state.unit === "cm" ? "unitCm" : "unit");
const replyText = reply => (lang === "te" ? reply.speech : lang === "hi" ? reply.hindi : reply.text) ?? reply.text;

function showReply(reply) {
  byId("replay").hidden = !canSpeak || !reply;
  byId("reply").textContent = (reply ? replyText(reply) : t(state.active?.savedAt ? "saved" : state.active ? "draft" : "idle"))
    + (storageAvailable ? "" : " " + t("storageError"));
}

function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    storageAvailable = false;
  }
}

let speechTurn = 0;
function say(reply) {
  const turn = ++speechTurn;
  lastReply = reply;
  showReply(reply);
  if (!state.sound) return;
  const words = replyText(reply).split(/\s+/u);
  const chunks = [""];
  for (const word of words) {
    if (chunks.at(-1).length + word.length > 400) chunks.push("");
    chunks[chunks.length - 1] += (chunks.at(-1) ? " " : "") + word;
  }
  speechEngine?.cancel();
  cancelPlayback();
  let index = 0;
  function next() {
    if (turn !== speechTurn || !state.sound || index >= chunks.length) return;
    const text = chunks[index++];
    speakPart(text, next);
  }
  next();
  function speakPart(text, ended) {
  const audioError = () => {
    byId("reply").textContent = replyText(reply) + " " + t("speechError");
  };
  if (hasOfflineVoice && lang !== "en") {
    speakOffline(lang, text, audioError, ended);
    return;
  }
  cancelPlayback();
  if (!speechEngine) return;
  const voices = speechEngine.getVoices();
  const preferred = voices.find(voice => voice.lang.toLowerCase().split(/[-_]/)[0] === lang);
  function speakEnglish() {
    if (lang !== "en") {
      audioError();
      return;
    }
    const fallback = new SpeechSynthesisUtterance(text);
    fallback.lang = "en-IN";
    const english = voices.find(voice => /^en-IN$/i.test(voice.lang))
      ?? voices.find(voice => /^en(?:-|_|$)/i.test(voice.lang));
    if (english) {
      fallback.voice = english;
      fallback.lang = english.lang;
    } else {
      fallback.lang = "en-US";
    }
    fallback.onerror = event => {
      if (event.error !== "canceled" && event.error !== "interrupted") {
        byId("reply").textContent = replyText(reply) + " " + t("speechError");
      }
    };
    fallback.onend = ended;
    speechEngine.speak(fallback);
  }
  if (!preferred) {
    speakEnglish();
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = preferred.lang;
  utterance.voice = preferred;
  utterance.onerror = event => {
      if (event.error !== "canceled" && event.error !== "interrupted") speakEnglish();
  };
  utterance.onend = ended;
  speechEngine.speak(utterance);
  }
}

// marks: { fresh: Set of field ids just changed, next: id, ask: pending question about a field }
function makeRows(values, garment, marks = {}) {
  return fieldsFor(garment).map(field => {
    const row = document.createElement("div");
    const known = values[field.id] !== undefined;
    row.className = known ? "measurement is-set" : "measurement";
    const name = document.createElement("dt");
    name.textContent = fieldText(field, lang);
    const value = document.createElement("dd");
    value.textContent = known ? `${shown(values[field.id])} ${unitLabel()}` : t("pending");
    if (marks.fresh?.has(field.id)) row.classList.add("is-fresh");
    if (marks.next === field.id) {
      row.classList.add("is-next");
      value.textContent = t("nextUp");
    }
    if (marks.ask?.id === field.id) {
      row.classList.add("is-ask");
      value.textContent = marks.ask.type === "replace"
        ? `${shown(values[field.id])} → ${shown(marks.ask.value)} ${unitLabel()}?`
        : t("askValue");
    }
    if (marks.diagram) {
      row.dataset.field = field.id;
      row.addEventListener("mouseenter", () => highlightLine(field.id, true));
      row.addEventListener("mouseleave", () => highlightLine(field.id, false));
    }
    row.append(name, value);
    return row;
  });
}

// Only the drawing for the current garment is visible; ids repeat across garments.
const visibleDiagram = () => document.querySelector("#diagram svg:not([hidden])");

function highlightLine(id, on) {
  visibleDiagram()?.querySelector(`[data-field="${id}"]`)?.classList.toggle("is-hover", on);
}

function paintDiagram(garment, values, marks) {
  document.querySelectorAll("#diagram svg[data-garment]").forEach(svg => {
    svg.toggleAttribute("hidden", svg.dataset.garment !== garment);
  });
  visibleDiagram()?.querySelectorAll("[data-field]").forEach(line => {
    const id = line.dataset.field;
    line.classList.toggle("is-set", values[id] !== undefined);
    line.classList.toggle("is-next", marks.next === id);
    line.classList.toggle("is-ask", marks.ask?.id === id);
    line.classList.toggle("is-fresh", Boolean(marks.fresh?.has(id)));
  });
}

let toastTimer;
function showToast(text) {
  const toast = byId("toast");
  byId("toast-text").textContent = text;
  toast.hidden = false;
  toast.classList.remove("is-out");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add("is-out");
    toastTimer = setTimeout(() => { toast.hidden = true; }, 300);
  }, 2800);
}

function renderHistory() {
  const history = byId("history");
  history.replaceChildren();
  byId("clear-lookup").hidden = !lookup;
  const records = lookup?.records ?? state.saved;
  if (!records.length) {
    const empty = document.createElement("p");
    empty.textContent = t(lookup ? "lookupEmpty" : "noHistory");
    history.append(empty);
    return;
  }
  byId("history-count").textContent = state.saved.length ? String(state.saved.length) : "";
  records.forEach((fitting, index) => {
    const entry = document.createElement("details");
    const heading = document.createElement("summary");
    const initial = document.createElement("span");
    initial.className = "initial";
    initial.setAttribute("aria-hidden", "true");
    initial.textContent = Array.from(fitting.customer?.trim() || "?")[0].toLocaleUpperCase();
    if (fitting.id === justSavedId) entry.classList.add("is-fresh");
    heading.append(initial);
    const who = document.createElement("span");
    who.className = "who";
    const garment = fitting.garment ?? "blouse";
    who.textContent = `${lookup?.choosing ? `${index + 1}. ` : ""}${fitting.customer || "—"} · ${t(garment)}${fitting.quantity > 1 ? ` × ${fitting.quantity}` : ""}`;
    const when = document.createElement("time");
    when.dateTime = fitting.savedAt;
    when.textContent = new Date(fitting.savedAt).toLocaleString(`${lang}-IN`, { dateStyle: "medium", timeStyle: "short" });
    heading.append(who, when);
    entry.open = selectedSavedId === fitting.id;
    heading.addEventListener("click", () => {
      if (!entry.open) selectedSavedId = fitting.id;
      else if (selectedSavedId === fitting.id) selectedSavedId = undefined;
      pendingReuse = undefined;
    });
    const list = document.createElement("dl");
    list.append(...makeRows(fitting.values, garment));
    const reuse = document.createElement("button");
    reuse.type = "button";
    reuse.textContent = t("changeSizes");
    reuse.addEventListener("click", () => {
      if (hasOfflineVoice) primePlayback();
      selectedSavedId = fitting.id;
      if (orderReview) closeReview();
      showTurn(copySavedFitting(fitting));
      state.active.replaces = fitting.id;
    });
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = t("editName");
    edit.addEventListener("click", () => openNameEditor(fitting));
    const addJob = document.createElement("button");
    addJob.type = "button";
    addJob.textContent = t("jobAdd");
    addJob.addEventListener("click", () => openJobEditor(fitting));
    entry.append(heading, list, reuse, edit, addJob);
    history.append(entry);
  });
  justSavedId = undefined;
}

function openLookupRecord(record) {
  selectedSavedId = record.id;
  lookup.choosing = false;
  const name = record.customer;
  return {
    text: `Opened ${name}’s fitting under Saved fittings.`,
    speech: `${name} ఫిట్టింగ్ సేవ్ చేసిన ఫిట్టింగ్‌లలో తెరిచాను.`,
    hindi: `${name} की फिटिंग सेव की गई फिटिंग में खोल दी है।`
  };
}

function lookupTurn(transcript) {
  const query = fittingLookup(transcript);
  if (query) {
    const { name, garment, latest } = query;
    selectedSavedId = undefined;
    const records = findFittings(state.saved, name, garment);
    lookup = { records, choosing: historyNeedsChoice(records, latest) };
    if (!records.length) {
      return {
        text: `No saved fitting found for ${name}.`,
        speech: `${name} పేరుతో సేవ్ చేసిన ఫిట్టింగ్ దొరకలేదు.`,
        hindi: `${name} के नाम से कोई सेव की गई फिटिंग नहीं मिली।`
      };
    }
    if (!lookup.choosing) return openLookupRecord(records[0]);
    return {
      text: `Found ${records.length} matching fittings. Check the names and dates below, then say “Option one” or another option number.`,
      speech: `${records.length} ఫిట్టింగ్‌లు దొరికాయి. కింద పేరు, తేదీ చూసి “ఎంపిక ఒకటి” అని లేదా మరో ఎంపిక సంఖ్య చెప్పండి.`,
      hindi: `${records.length} फिटिंग मिलीं। नीचे नाम और तारीख देखकर “विकल्प एक” या दूसरा विकल्प नंबर बोलें।`
    };
  }
  if (!lookup?.choosing) return null;
  const option = fittingOption(transcript);
  if (option === null) return null;
  const record = lookup.records[option - 1];
  if (record) return openLookupRecord(record);
  return {
    text: "Say an option number from the saved fittings shown below.",
    speech: "కింద కనిపిస్తున్న ఫిట్టింగ్‌లలో ఒక ఎంపిక సంఖ్య చెప్పండి.",
    hindi: "नीचे दिख रही फिटिंग में से कोई विकल्प नंबर बोलें।"
  };
}

// ---------- order commands: more pieces, next garment, next customer ----------
const say3 = (en, te, hi) => ({ text: en, speech: te, hindi: hi });
const piece = (garment, quantity = 1) => {
  const names = garmentNames[garment] ?? garmentNames.blouse;
  return quantity > 1 ? names.many : names.one;
};
const missingFields = fitting => fieldsFor(fitting.garment ?? "blouse").filter(field => fitting.values[field.id] === undefined);
// Values copied from the previous garment don't count as work the tailor has started.
const hasMeasurements = fitting => Object.entries(fitting?.values ?? {})
  .some(([id, value]) => fitting.carried?.[id] !== value);

// The customer the tailor is talking about: a card they just opened by voice, otherwise the current fitting.
function orderSource() {
  const opened = lookup && state.saved.find(record => record.id === selectedSavedId);
  return opened ?? state.active;
}

// Before moving on, the current draft must be finished (it is then saved) or hold no measurements yet.
function settleDraft() {
  const active = state.active;
  if (!active || active.savedAt || !hasMeasurements(active)) return { blocked: null, saved: null };
  if (active.pending?.reply) return { blocked: active.pending.reply, saved: null };
  const missing = missingFields(active);
  const [en, te, hi] = piece(active.garment);
  if (missing.length) {
    return { blocked: say3(
      `Finish the ${en} first. Still needed: ${missing.map(field => field.label.toLowerCase()).join(", ")}.`,
      `ముందు ఈ ${te} పూర్తి చేయండి. ఇంకా కావాలి: ${missing.map(field => field.speech).join(", ")}.`,
      `पहले इस ${hi} का नाप पूरा करें। बाकी: ${missing.map(field => field.hindi).join(", ")}।`
    ), saved: null };
  }
  if (!active.customer) {
    return { blocked: say3(`Say the customer's name to save the ${en} first.`, `ముందు ఈ ${te} సేవ్ చేయడానికి కస్టమర్ పేరు చెప్పండి.`, `पहले इस ${hi} को सेव करने के लिए ग्राहक का नाम बोलें।`), saved: null };
  }
  if (!normalizePhone(active.phone)) return { blocked: phoneRequired(), saved: null };
  runTurn(active, "done", lang);
  persistFitting();
  const name = active.customer;
  return { blocked: null, saved: say3(`${name}'s ${en} saved.`, `${name} ${te} సేవ్ అయింది.`, `${name} के ${hi} का नाप सेव हो गया।`) };
}

function startFitting(fitting) {
  editingName = undefined;
  pendingReuse = undefined;
  lookup = undefined;
  selectedSavedId = undefined;
  state.garment = fitting.garment;
  state.active = fitting;
  persist();
}

const join3 = (...replies) => say3(
  replies.filter(Boolean).map(reply => reply.text).join(" "),
  replies.filter(Boolean).map(reply => reply.speech).join(" "),
  replies.filter(Boolean).map(reply => reply.hindi).join(" ")
);

function setQuantity(fitting, quantity) {
  if (quantity > 1) fitting.quantity = quantity;
  else delete fitting.quantity;
}

function quantityReply(fitting) {
  const quantity = fitting.quantity ?? 1;
  const [en, te, hi] = piece(fitting.garment, quantity);
  const who = fitting.customer;
  if (quantity === 1) return say3(`One ${en}${who ? ` for ${who}` : ""}.`, `${who ? who + " కోసం " : ""}ఒక ${te}.`, `${who ? who + " के लिए " : ""}एक ${hi}।`);
  return say3(
    `${quantity} ${en}${who ? ` for ${who}` : ""}, all with the same measurements.`,
    `${who ? who + " కోసం " : ""}${quantity} ${te}, అన్నీ ఒకే కొలతలతో.`,
    `${who ? who + " के लिए " : ""}${quantity} ${hi}, सब एक ही नाप से।`
  );
}

function nextGarmentTurn(garment, quantity) {
  const source = orderSource();
  if (!source?.customer) {
    return say3("Say the customer's name first, then the next piece.", "ముందు కస్టమర్ పేరు చెప్పండి, తర్వాత తదుపరి దుస్తులు.", "पहले ग्राहक का नाम बोलें, फिर अगला कपड़ा।");
  }
  // Never drop work: a finished draft is saved first, an unfinished one with measurements blocks the switch.
  const { blocked, saved } = settleDraft();
  if (blocked) return blocked;
  const from = source.garment ?? "blouse";
  const carried = sharedMeasurements(from, garment, source.values ?? {});
  const fitting = { ...newFitting(garment), customer: source.customer };
  if (source.phone) fitting.phone = source.phone;
  carried.forEach(field => { fitting.values[field.id] = source.values[field.id]; });
  if (carried.length) fitting.carried = { ...fitting.values };
  setQuantity(fitting, quantity ?? 1);
  startFitting(fitting);
  const name = fitting.customer;
  const [en, te, hi] = piece(garment, fitting.quantity);
  const count = fitting.quantity ? `${fitting.quantity} ` : "";
  const intro = say3(`${count}${en} for ${name}.`.replace(/^./u, c => c.toUpperCase()), `${name} కోసం ${count}${te}.`, `${name} के लिए ${count}${hi}।`);
  if (!carried.length) return join3(saved, intro, say3("Say the measurements.", "కొలతలు చెప్పండి.", "नाप बोलें।"));
  const [fromEn, fromTe, fromHi] = piece(from);
  const all = carried.length === fieldsFor(garment).length;
  return join3(saved, intro, say3(
    `From the ${fromEn}: ${carried.map(field => `${field.label.toLowerCase()} ${fitting.values[field.id]} in`).join(", ")}. ${all ? "Say Done to save, or change any measurement." : "Say the remaining measurements."}`,
    `${fromTe} నుంచి: ${carried.map(field => `${field.speech} ${fitting.values[field.id]} అంగుళాలు`).join(", ")}. ${all ? "సేవ్ చేయడానికి అయిపోయింది అనండి." : "మిగతా కొలతలు చెప్పండి."}`,
    `${fromHi} से: ${carried.map(field => `${field.hindi} ${fitting.values[field.id]} इंच`).join(", ")}। ${all ? "सेव करने के लिए हो गया बोलें।" : "बाकी नाप बोलें।"}`
  ));
}

function nextCustomerTurn(name) {
  if (name) {
    name = cleanCustomerName(name);
    const error = customerNameError(name, lang);
    if (error) return error;
  }
  const { blocked, saved } = settleDraft();
  if (blocked) return blocked;
  const garment = state.active?.garment ?? state.garment ?? "blouse";
  startFitting({ ...newFitting(garment), customer: name });
  const [en, te, hi] = piece(garment);
  const intro = name
    ? say3(`New ${en} fitting for ${name}. Say the measurements.`, `${name} కోసం కొత్త ${te} ఫిట్టింగ్. కొలతలు చెప్పండి.`, `${name} के लिए नई ${hi} फिटिंग। नाप बोलें।`)
    : say3(`New ${en} fitting. Say the customer's name.`, `కొత్త ${te} ఫిట్టింగ్. కస్టమర్ పేరు చెప్పండి.`, `नई ${hi} फिटिंग। ग्राहक का नाम बोलें।`);
  return join3(saved, intro);
}

function orderTurn(transcript) {
  const command = parseOrderCommand(transcript);
  if (!command) return null;
  if (command.type === "customer") return nextCustomerTurn(command.name);
  if (command.type === "garment") return nextGarmentTurn(command.garment, command.quantity);
  const source = orderSource();
  const current = source?.garment ?? state.garment ?? "blouse";
  // "Two pants" while on a shirt means the next garment; "Three shirts" on a shirt sets the count.
  if (command.garment && command.garment !== current && source?.customer) {
    return nextGarmentTurn(command.garment, command.quantity);
  }
  const target = state.active ?? source;
  if (!target) return say3("Start a fitting first.", "ముందుగా కొత్త ఫిట్టింగ్ మొదలుపెట్టండి.", "पहले नई फिटिंग शुरू करें।");
  setQuantity(target, command.quantity);
  persist();
  return quantityReply(target);
}

function copySavedFitting(record) {
  editingName = undefined;
  state.garment = record.garment ?? "blouse";
  state.active = { ...newFitting(state.garment), customer: record.customer ?? "", editingSizes: true, values: { ...record.values } };
  if (record.phone) state.active.phone = record.phone;
  pendingReuse = undefined;
  lookup = undefined;
  selectedSavedId = undefined;
  persist();
  return localizedReply("askSizeChanges");
}

function requestReuse(record) {
  if (!record) return localizedReply("reuseMissing");
  const active = state.active;
  if (active && !active.savedAt && (active.customer || Object.keys(active.values).length || active.pending)) {
    pendingReuse = record;
    return localizedReply("reuseConfirm");
  }
  return copySavedFitting(record);
}

function render() {
  const piece = orderReview?.editors[orderReview.selected];
  const active = piece ? {
    garment: piece.garment, customer: orderReview.customer.value, phone: orderReview.mobile.value,
    quantity: orderReview.editors.filter(editor => editor.garment === piece.garment).length * (orderReview.existingJob?.quantity || 1),
    values: Object.fromEntries(Object.entries(piece.values).filter(([, field]) => field.value !== "").map(([id, field]) => [id, Number(field.value)]))
  } : state.active;
  const garment = active?.garment ?? state.garment ?? "blouse";
  const isBlouse = garment === "blouse";
  const fields = fieldsFor(garment);
  const garmentCopy = { title: `${garment}Title`, sample: `${garment}Sample`, reuseHelp: `${garment}ReuseHelp` };
  document.documentElement.lang = lang;
  document.querySelectorAll(".dialog-close").forEach(button => button.setAttribute("aria-label", t("closeDialog")));
  byId("open-rates").setAttribute("aria-label", t("shopRates"));
  document.title = `Bolkar Fit · ${t(isBlouse ? "title" : garmentCopy.title)}`;
  document.querySelectorAll("[data-copy]").forEach(element => {
    const key = element.dataset.copy;
    element.textContent = t(isBlouse ? key : garmentCopy[key] ?? key);
  });
  document.querySelector(".language-switch").setAttribute("aria-label", t("language"));
  byId("language-label").textContent = t("language");
  document.querySelectorAll("[data-lang]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
  });
  document.querySelectorAll("button[data-garment]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.garment === garment));
  });
  input.placeholder = t(isBlouse ? "placeholder" : `${garment}Placeholder`);
  byId("customer").textContent = active?.customer || t("customer");
  byId("quantity").hidden = !(active?.quantity > 1);
  byId("quantity").textContent = active?.quantity > 1 ? `× ${active.quantity}` : "";
  byId("phone").hidden = !active?.phone;
  byId("phone").textContent = active?.phone ? formatPhone(active.phone) : "";
  byId("name-editor").hidden = !editingName;
  byId("edit-name").hidden = !active || Boolean(active.savedAt || editingName);
  const values = active?.values ?? {};
  const count = fields.filter(field => values[field.id] !== undefined).length;
  byId("badge").textContent = t(active?.savedAt ? "saved" : active ? "progress" : "empty");
  byId("badge").dataset.state = active?.savedAt ? "saved" : active ? "progress" : "empty";
  // Which rows changed since the last render of this same fitting?
  const fresh = new Set(active && active.id === lastRender.id
    ? fields.filter(field => values[field.id] !== undefined && values[field.id] !== lastRender.values[field.id]).map(field => field.id)
    : []);
  lastRender = { id: active?.id, values: { ...values } };
  const pending = active?.pending;
  const ask = pending && (pending.type === "replace" || pending.type === "value") ? pending : undefined;
  const open = active && !active.savedAt;
  const next = open && !ask ? fields.find(field => values[field.id] === undefined)?.id : undefined;
  const marks = { fresh, next, ask, diagram: true };
  paintDiagram(garment, values, marks);
  byId("customer").classList.toggle("is-placeholder", !active?.customer);
  const total = fields.length;
  const progress = { en: `${count} of ${total} measurements`, te: `${total} కొలతల్లో ${count} నమోదు అయ్యాయి`, hi: `${total} में से ${count} नाप दर्ज` };
  byId("progress").textContent = progress[lang];
  byId("meter").setAttribute("aria-label", progress[lang]);
  byId("meter").max = total;
  byId("meter").value = count;
  byId("measurements").replaceChildren(...makeRows(values, garment, marks));
  const save = byId("save");
  save.hidden = !!piece || !active || Boolean(active.savedAt) || count !== fields.length || active.pending?.type === "replace";
  if (piece) updateReceipt();
  save.textContent = t("save");
  const units = document.querySelector(".units");
  units.setAttribute("aria-label", t("units"));
  units.querySelectorAll("button[data-unit]").forEach(button => {
    button.textContent = t(button.dataset.unit === "cm" ? "unitCm" : "unit");
    button.setAttribute("aria-pressed", String(button.dataset.unit === (state.unit ?? "in")));
  });
  renderNetwork();
  byId("sound").disabled = !canSpeak;
  byId("sound").textContent = t(canSpeak ? (state.sound ? "soundOn" : "soundOff") : "soundNone");
  byId("sound").setAttribute("aria-pressed", String(Boolean(canSpeak && state.sound)));
  renderHistory();
  renderJobs();
}

function openJobEditor(fitting, job = null) {
  cancelScheduledTurn();
  clearTimeout(jobTranscriptTimer);
  if (hasOfflineVoice) primePlayback();
  const draft = !job && fitting && !fitting.savedAt ? fitting : null;
  editingJob = { job, draft, extraPieces: [] };
  byId("extra-job-pieces").replaceChildren();
  pendingReuse = undefined;
  const picker = byId("job-fitting");
  byId("job-heading").textContent = t(job ? "jobEdit" : "jobAdd");
  picker.hidden = byId("job-fitting-label").hidden = Boolean(job || draft);
  byId("job-customer").hidden = !job && !draft;
  byId("job-customer").textContent = job || draft ? `${fitting.customer} · ${t(fitting.garment)}` : "";
  picker.replaceChildren(...(job ? [] : state.saved.map(record => {
    const option = document.createElement("option");
    option.value = record.id;
    const date = new Date(record.savedAt).toLocaleString(`${lang}-IN`, { dateStyle: "medium", timeStyle: "short" });
    option.textContent = `${record.customer} · ${t(record.garment ?? "blouse")} · ${date}`;
    return option;
  })));
  if (fitting && !job) picker.value = fitting.id;
  const transcript = byId("job-transcript");
  transcript.value = "";
  transcript.placeholder = t("jobVoicePlaceholder");
  byId("job-feedback").textContent = "";
  const details = job ?? fitting?.jobDraft;
  byId("job-title").value = details?.title ?? "";
  byId("job-due").value = details?.dueDate ?? "";
  byId("job-notes").value = details?.notes ?? "";
  previewBatch();
  byId("job-dialog").showModal();
  transcript.focus();
  say(localizedReply("askJobDetails"));
}

// The fitting's number wins, so a number added later reaches older jobs too.
function phoneFor(job) {
  const fitting = state.saved.find(record => record.id === job.fittingId);
  return fitting ? fitting.phone : job.phone;
}

function phoneRequired() {
  return say3("Say the customer's 10-digit mobile number before saving.", "సేవ్ చేయడానికి కస్టమర్ మొబైల్ నంబర్ చెప్పండి.", "सेव करने के लिए ग्राहक का मोबाइल नंबर बोलें।");
}
const defaultPrice = garment => state.rates?.[garment] ?? ({ shirt: 400, pants: 300, blouse: 350 }[garment]);
function cardLink(group) {
  const url = new URL("card.html", localStorage.getItem("public-card-base") || document.baseURI);
  const card = [group[0].customer, group.map(j => [j.title || t(j.garment), j.quantity || 1,
    j.unitPrice ?? null, j.dueDate || "", fieldsFor(j.garment).filter(f => Number.isFinite(j.values[f.id]))
      .map(f => [f.label, j.values[f.id]])])];
  url.hash = encodeCard(card);
  return url.href;
}
function shareMessage(group, ready) {
  return (ready ? "Your stitching is ready. " : "") + "View your measurements and invoice: " + cardLink(group);
}

async function notifyCustomer(group, ready) {
  if (!ready && group.some(job => !job.dueDate)) return;
  const phone = normalizePhone(phoneFor(group[0]));
  if (!phone) return;
  const full = new URL(cardLink(group));
  let message = shareMessage(group, ready);
  const tab = ready ? null : window.open("about:blank", "_blank");
  if (tab) tab.opener = null;
  if (full.origin === location.origin && !location.hostname.endsWith(".vercel.app")) {
    try {
      const res = await fetch("/api/cards", {method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({token:full.hash.slice(1)}), signal:AbortSignal.timeout(3000)});
      if (res.ok) {
        const {path} = await res.json();
        if (/^\/c\/[A-Za-z0-9_-]{16}$/.test(path)) message = message.replace(full.href, full.origin + path);
      }
    } catch { /* Static and offline installations keep the self-contained card link. */ }
  }
  const box = byId("customer-message");
  const link = document.createElement("a");
  link.href = whatsappLink(phone, message);
  link.target = "_blank"; link.rel = "noopener";
  link.textContent = "Open WhatsApp with " + (ready ? "pickup invoice" : "measurement card and invoice");
  box.replaceChildren(link);
  if (!ready) {
    if (tab && !tab.closed) tab.location.replace(link.href);

    return;
  }
  try {
    const status = await fetch("/api/ai-status").then(r => r.json());
    if (!status.whatsapp) return;
    const code = sessionStorage.getItem("shop-code") || prompt("Shop messaging password");
    if (!code) return;
    const res = await fetch("/api/notify", { method:"POST", headers:{"Content-Type":"application/json", Authorization:"Bearer " + code}, body:JSON.stringify({phone, message, ready}) });
    if (!res.ok) { if (res.status === 403) sessionStorage.removeItem("shop-code"); throw Error(); }
    sessionStorage.setItem("shop-code",code);
    link.textContent = "WhatsApp accepted the message for " + group[0].customer;
    link.removeAttribute("href");
  } catch { link.textContent = "Automatic delivery unconfirmed · open WhatsApp"; }
}

const statusLabels = { overdue: "jobOverdue", today: "jobToday", ready: "jobReady" };

function renderJobs() {
  byId("add-job").hidden = !state.saved.length;
  byId("add-current-job").hidden = !!orderReview || (!state.active?.savedAt && !canOrderDraft(state.active));
  const list = byId("jobs");
  const today = localDate();
  const jobs = [...state.jobs].sort((a, b) => Number(a.ready) - Number(b.ready) ||
    (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
  const legend = byId("job-legend");
  const statusOf = job => job.ready ? "ready" : job.dueDate && job.dueDate < today ? "overdue" : job.dueDate === today ? "today" : "upcoming";
  const counts = jobs.reduce((all, job) => ({ ...all, [statusOf(job)]: (all[statusOf(job)] ?? 0) + 1 }), {});
  legend.replaceChildren(...["overdue", "today", "ready"].filter(status => counts[status]).map(status => {
    const item = document.createElement("span");
    item.dataset.status = status;
    item.textContent = `${counts[status]} ${t(statusLabels[status])}`;
    return item;
  }));
  legend.hidden = !legend.childElementCount;
  if (!jobs.length) {
    list.textContent = t("jobsEmpty");
    return;
  }
  const groups = new Map();
  for (const job of jobs) {
    const key = job.orderId && job.dueDate ? JSON.stringify([job.orderId, phoneFor(job), job.dueDate]) : job.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(job);
  }
  list.replaceChildren(...Array.from(groups.values(), group => {
    const container = document.createElement("section");
    const toolbar = document.createElement("div");
    toolbar.className = "job-actions";
    for (const job of group) {
    const row = document.createElement("article");
    row.className = "job-row";
    row.dataset.status = statusOf(job);
    const head = document.createElement("div");
    head.className = "job-head";
    const title = document.createElement("strong");
    title.textContent = `${job.customer} · ${job.title || t(job.garment)}${job.quantity > 1 ? ` × ${job.quantity}` : ""}`;
    const date = document.createElement("p");
    const displayDate = job.dueDate
      ? new Date(job.dueDate + "T12:00:00").toLocaleDateString(`${lang}-IN`, { dateStyle: "medium" })
      : "Date needed";
    date.textContent = `${t("jobDue")} · ${displayDate}`;
    head.append(title);
    if (job.unitPrice != null) {
      const payment = document.createElement("p");
      payment.textContent = receipt(job);
      head.append(payment);
    }
    if (statusLabels[row.dataset.status]) {
      const pill = document.createElement("span");
      pill.className = "status-pill";
      pill.textContent = t(statusLabels[row.dataset.status]);
      head.append(pill);
    }
    const notes = document.createElement("p");
    notes.textContent = job.notes;
    notes.hidden = !job.notes;
    const measurements = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = t("card");
    const values = document.createElement("dl");
    values.append(...makeRows(job.values, job.garment));
    measurements.append(summary, values);
    const actions = group.length === 1 ? toolbar : document.createElement("div");
    actions.className = "job-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    const missing = fieldsFor(job.garment).filter(field => !Number.isFinite(job.values[field.id]));
    edit.textContent = missing.length ? "Complete measurements" : t("jobEdit");
    edit.addEventListener("click", () => openOrderReview({
      name: job.customer, phone: phoneFor(job), pieces: [job], existingJob: job,
      transcript: job.transcript ?? ""
    }));
    if (missing.length) {
      const warning = document.createElement("p");
      warning.textContent = "Needs measurements: " + missing.map(field => fieldText(field, lang)).join(", ");
      head.append(warning);
    }
    actions.append(edit);
    row.append(head, date, notes, measurements, actions);
    container.append(row);
    }
    const done = group.every(job => job.ready);
    const ready = document.createElement("button");
    ready.textContent = t(done ? "jobMarkOpen" : "jobMarkReady") + (group.length > 1 ? " × " + group.length : "");
    ready.disabled = !done && group.some(job => fieldsFor(job.garment).some(f => !Number.isFinite(job.values[f.id])));
    ready.onclick = () => {
      const updated = {...state, jobs: state.jobs.map(job => group.includes(job) ? {...job, ready: !done} : job)};
      try { localStorage.setItem(key, JSON.stringify(updated)); } catch { showToast(t("storageError")); return; }
      state = updated;
      renderJobs();
      if (!done) notifyCustomer(group, true);
    };
    if (group.length > 1) {
      container.className = "job-group";
      container.append(toolbar);
    }
    toolbar.append(ready);
    const phone = phoneFor(group[0]);
    if (phone) {
      const call = document.createElement("a");
      call.href = "tel:+91" + phone; call.textContent = t("callCustomer"); call.className = "call-link";
      const share = document.createElement("a");
      share.href = whatsappLink(phone, shareMessage(group, done));
      share.textContent = t("sendWhatsapp"); share.target = "_blank"; share.rel = "noopener"; share.className = "wa-send";
      toolbar.append(call, share);
    }
    return container;
  }));
}

function closeJobEditor() {
  clearTimeout(jobTranscriptTimer);
  editingJob = undefined;
  byId("job-dialog").close();
}

byId("add-job").addEventListener("click", () => {
  const selected = state.saved.find(record => record.id === selectedSavedId);
  const current = state.active;
  openJobEditor(selected ?? (current?.savedAt || canOrderDraft(current) ? current : state.saved[0]));
});
byId("add-current-job").addEventListener("click", () => openJobEditor(state.active));
byId("cancel-job").addEventListener("click", closeJobEditor);
byId("job-dialog").querySelector(".dialog-close").onclick = closeJobEditor;
byId("shop-rates").querySelector(".dialog-close").onclick = () => byId("shop-rates").close();
byId("job-dialog").addEventListener("cancel", event => {
  event.preventDefault();
  closeJobEditor();
});

function canOrderDraft(fitting) {
  return fitting?.customer && normalizePhone(fitting.phone) && !fitting.pending && !missingFields(fitting).length;
}

function jobSource() {
  return editingJob?.draft ?? state.saved.find(record => record.id === byId("job-fitting").value);
}

function previewBatch() {
  const fitting = jobSource();
  const batch = !editingJob?.extraPieces.length && !editingJob?.job && parseBatch(byId("job-title").value);
  const preview = byId("job-batch");
  preview.textContent = "";
  if (!batch || !fitting) return null;
  if (batch.garment !== fitting.garment || (batch.labels.length > 1 && batch.labels.length !== batch.quantity)) {
    preview.textContent = t("batchMismatch");
    return { invalid: true };
  }
  const titles = Array.from({length:batch.quantity}, (_,i) => {
    const label = batch.labels.length === 1 ? batch.labels[0] : batch.labels[i];
    return [label, t(batch.garment)].filter(Boolean).join(" ");
  });
  preview.textContent = titles.join(" · ") + " — ₹" + Number((titles.length * defaultPrice(batch.garment)).toFixed(2));
  return { titles };
}
byId("job-title").addEventListener("input", previewBatch);
byId("job-fitting").addEventListener("change", previewBatch);

byId("job-editor").addEventListener("submit", event => {
  event.preventDefault();
  if (byId("job-transcript").value.trim()) processJobDictation(false);
  if (!editingJob || !byId("job-due").value) return;
  const details = {
    title: byId("job-title").value.trim(),
    dueDate: byId("job-due").value,
    notes: byId("job-notes").value.trim()
  };
  let created;
  if (editingJob.job) Object.assign(editingJob.job, details);
  else {
    const fitting = jobSource();
    if (!fitting) return;
    const batch = previewBatch();
    if (batch?.invalid) return;
    if (editingJob.draft) {
      fitting.savedAt = new Date().toISOString();
      state.saved.unshift(fitting);
    }
    const orderId = crypto.randomUUID();
    const pieces = batch ? batch.titles.map(title => ({ ...details, title })) : [details, ...editingJob.extraPieces.map(fields => ({
      title: fields.title.value.trim(), notes: fields.notes.value.trim(), dueDate: fields.dueDate.value
    }))];
    created = pieces.map(piece => makeJob(fitting, {
      ...piece, orderId, quantity: batch || pieces.length > 1 ? 1 : fitting.quantity ?? 1, unitPrice: defaultPrice(fitting.garment)
    }));
    state.jobs.push(...created);
    delete fitting.jobDraft;
    if (state.active?.id === fitting.id) delete state.active.jobDraft;
  }
  closeJobEditor();
  persist();
  render();
  if (created && storageAvailable) notifyCustomer(created, false);
  say(localizedReply("jobSaved"));
  showToast(t("jobSaved"));
});

function processJobDictation(allowSave = true) {
  clearTimeout(jobTranscriptTimer);
  const field = byId("job-transcript");
  const transcript = field.value.trim();
  if (!editingJob || !transcript) return;
  if (/^(?:save(?: job| order| it)?|సేవ్|పని సేవ్ చేయండి|सेव|काम सेव करें)[.!?।]*$/iu.test(transcript)) {
    field.value = "";
    if (allowSave) byId("job-editor").requestSubmit();
    return;
  }
  const invoiceCommand = /(?:^|[\s.,;])(?:please\s+)?send\s+(?:the\s+)?invoice(?:\s+to\s+(?:the\s+)?customer)?[.!\s]*$/iu;
  const wantsInvoice = invoiceCommand.test(transcript);
  const description = transcript.replace(invoiceCommand, "").trim();
  const pieces = !editingJob.job && numberedJobPieces(description);
  if (pieces) {
    const [first, ...others] = pieces;
    byId("job-title").value = first.title;
    byId("job-due").value = first.dueDate;
    byId("job-notes").value = first.notes;
    const container = byId("extra-job-pieces");
    container.replaceChildren();
    editingJob.extraPieces = others.map(piece => {
      const section = document.createElement("fieldset");
      container.append(section);
      return {
        title: reviewInput(section, t("jobItem"), piece.title, { required: true, maxLength: 80 }),
        dueDate: reviewInput(section, t("jobDue"), piece.dueDate, { type: "date", required: true }),
        notes: reviewInput(section, t("jobNotes"), piece.notes, { type: "textarea", maxLength: 500 })
      };
    });
    previewBatch();
    field.value = "";
    const complete = pieces.every(piece => piece.dueDate);
    if (wantsInvoice && complete && allowSave) byId("job-editor").requestSubmit();
    else say(localizedReply(complete ? "jobReview" : "jobDateHelp"));
    return;
  }
  if (wantsInvoice && !description) {
    field.value = "";
    if (allowSave) byId("job-editor").requestSubmit();
    return;
  }
  const notesOnly = transcript.match(/^(?:notes?|instructions?|గమనిక|సూచనలు|नोट|निर्देश)\s*[:：]?\s+(.+)/iu);
  const parsed = notesOnly ? {notes: notesOnly[1]} : parseJobSpeech(transcript);
  const job = parsed ?? { dueDate: deadline(transcript.replace(/[.!।]+$/u,"")) };
  if (!parsed && !job.dueDate) job.title = transcript;
  if (job?.title) byId("job-title").value = job.title.slice(0, 80);
  if (job.dueDate) byId("job-due").value = job.dueDate;
  if (job?.notes) byId("job-notes").value = job.notes.slice(0, 500);
  const batch = previewBatch();
  const reply = localizedReply(byId("job-due").value ? "jobReview" : "jobDateHelp");
  byId("job-feedback").textContent = replyText(reply);
  field.value = "";
  if (!batch) say(reply);
  if (batch) {
    const summary = byId("job-batch").textContent;
    say(join3(say3(summary, summary, summary), reply));
  }
}

function scheduleJobDictation(event) {
  clearTimeout(jobTranscriptTimer);
  if (!event.isComposing) jobTranscriptTimer = setTimeout(processJobDictation, 700);
}

byId("job-transcript").addEventListener("input", scheduleJobDictation);
byId("job-transcript").addEventListener("compositionend", scheduleJobDictation);
byId("job-transcript").addEventListener("keydown", event => {
  if (event.key !== "Enter" || event.isComposing) return;
  event.preventDefault();
  processJobDictation();
});

byId("speak-here").addEventListener("click", () => {
  input.scrollIntoView({ block: "center", inline: "nearest" });
  input.focus({ preventScroll: true });
});

byId("new").addEventListener("click", () => {
  if (orderReview) {
    if (!window.confirm(t("discard"))) return;
    closeReview();
  }
  if (hasOfflineVoice) primePlayback();
  if (state.active && !state.active.savedAt) {
    const okay = window.confirm(t("discard"));
    if (!okay) return;
  }
  state.active = newFitting(state.garment);
  editingName = undefined;
  lookup = undefined;
  selectedSavedId = undefined;
  pendingReuse = undefined;
  cancelScheduledTurn();
  input.value = "";
  persist();
  render();
  input.focus();
  say({ text: uiText("start", "en"), speech: uiText("start", "te"), hindi: uiText("start", "hi") });
});

input.addEventListener("click", () => {
  if (hasOfflineVoice) primePlayback();
});

byId("clear-lookup").addEventListener("click", () => {
  lookup = undefined;
  selectedSavedId = undefined;
  pendingReuse = undefined;
  lastReply = state.active?.pending?.reply;
  render();
  showReply(lastReply);
  input.focus();
});

byId("sound").addEventListener("click", () => {
  state.sound = !state.sound;
  if (state.sound && hasOfflineVoice) primePlayback();
  if (!state.sound) {
    speechEngine?.cancel();
    cancelPlayback();
  }
  persist();
  render();
  if (state.sound && lastReply) say(lastReply);
});

byId("replay").addEventListener("click", () => {
  if (hasOfflineVoice) primePlayback();
  state.sound = true;
  persist();
  render();
  if (lastReply) say(lastReply);
});

function showTurn(reply, browseHistory = false) {
  cancelScheduledTurn();
  input.value = "";
  render();
  input.focus();
  say(reply);
  if (browseHistory) byId("history-panel").scrollIntoView({ block: "nearest" });
}

function persistFitting() {
  const active = state.active;
  if (active?.savedAt && !state.saved.some(fitting => fitting.id === active.id)) {
    state.saved.unshift(active);
    lookup = undefined;
    selectedSavedId = active.id;
    justSavedId = active.id;
    persist();
    // A saved measurement card can acquire a delivery date through Add stitching job.
    showToast([t("savedToast"), active.customer].filter(Boolean).join(" · "));
  }
  persist();
}

function openNameEditor(record) {
  if (!record) return;
  cancelScheduledTurn();
  if (hasOfflineVoice) primePlayback();
  editingName = record;
  byId("name-error").textContent = "";
  const nameInput = byId("name-input");
  nameInput.value = record.customer ?? "";
  byId("phone-input").value = formatPhone(record.phone ?? "");
  render();
  nameInput.focus();
  nameInput.select();
}

byId("edit-name").addEventListener("click", () => {
  if (!orderReview) return openNameEditor(state.active);
  orderReview.customer.parentElement.hidden = orderReview.mobile.parentElement.hidden = false;
  orderReview.customer.focus();
});
byId("cancel-name").addEventListener("click", () => {
  editingName = undefined;
  render();
  input.focus();
});
byId("name-editor").addEventListener("submit", event => {
  event.preventDefault();
  if (!editingName) return;
  const name = cleanCustomerName(byId("name-input").value);
  const error = customerNameError(name, lang);
  if (error) {
    byId("name-error").textContent = replyText(error);
    return;
  }
  const typedPhone = byId("phone-input").value.trim();
  const phone = normalizePhone(typedPhone);
  if ((typedPhone || editingName.savedAt) && !phone) {
    byId("name-error").textContent = t("phoneInvalid");
    return;
  }
  const edited = editingName;
  editingName = undefined;
  if (phone) edited.phone = phone;
  else delete edited.phone;
  const reply = updateCustomerName(edited, name);
  if (edited.savedAt) lookup = undefined;
  if (state.active?.id === edited.id) state.active.customer = name;
  persistFitting();
  showTurn(reply);
});

function replyFor(transcript) {
  if (pendingReuse) {
    const record = pendingReuse;
    pendingReuse = undefined;
    const answer = fittingConfirmation(transcript);
    if (answer !== null) return { reply: answer ? copySavedFitting(record) : localizedReply("reuseKept") };
  }
  if (isFittingReuseCommand(transcript)) {
    return { reply: requestReuse(state.saved.find(record => record.id === selectedSavedId)) };
  }
  const order = orderTurn(transcript);
  if (order) return { reply: order };
  const active = state.active;
  const found = lookupTurn(transcript);
  const before = !found && active && !active.savedAt ? JSON.stringify(active) : null;
  const reply = found ?? runTurn(active, transcript, lang);
  if (before && !active.savedAt && before !== JSON.stringify(active)) previousDraft = JSON.parse(before);
  if (!found) persistFitting();
  return { reply, browse: Boolean(found) };
}

// "Phone 98480 12345" saves the customer's number, also after a name in the same breath.
function phoneTurn({ phone, raw }) {
  const target = orderSource();
  if (!target) return say3("Start a fitting first, then say the phone number.", "ముందు ఫిట్టింగ్ మొదలుపెట్టి, తర్వాత ఫోన్ నంబర్ చెప్పండి.", "पहले फिटिंग शुरू करें, फिर फ़ोन नंबर बोलें।");
  if (!phone) {
    return say3(
      `${raw} doesn't look like a 10-digit mobile number. Say it again, or type it with Edit name / phone.`,
      `${raw} సరైన 10 అంకెల మొబైల్ నంబర్ కాదు. మళ్ళీ చెప్పండి లేదా పేరు / ఫోన్ మార్చండి లో టైప్ చేయండి.`,
      `${raw} 10 अंकों का मोबाइल नंबर नहीं लगता। फिर से बोलें या नाम / फ़ोन बदलें में टाइप करें।`
    );
  }
  target.phone = phone;
  persist();
  const number = formatPhone(phone);
  const who = target.customer;
  return say3(
    `Phone ${number} saved${who ? ` for ${who}` : ""}.`,
    `${who ? who + " " : ""}ఫోన్ నంబర్ ${number} సేవ్ అయింది.`,
    `${who ? who + " का " : ""}फ़ोन नंबर ${number} सेव हो गया।`
  );
}

const orderDialog = byId("order-review");
let orderReview;

function reviewInput(parent, labelText, value, attributes = {}) {
  const label = document.createElement("label");
  label.textContent = labelText;
  const field = document.createElement(attributes.type === "textarea" ? "textarea" : "input");
  for (const [key, entry] of Object.entries(attributes)) {
    if (key !== "type" || entry !== "textarea") field[key] = entry;
  }
  field.value = value ?? "";
  label.append(field);
  parent.append(label);
  return field;
}

// Usual adult ranges in inches; a number outside them is almost always a dictation slip ("chest 4").
const sensibleInches = { neck: [10, 25], shoulder: [10, 26], bust: [20, 70], waist: [18, 70], sleeve: [3, 36],
  length: [8, 50], cuff: [5, 16], seat: [25, 70], thigh: [12, 45], inseam: [15, 45], outseam: [25, 55], opening: [7, 30] };
const oddSize = (id, value) => { const [low, high] = sensibleInches[id] ?? [1, 100]; return value < low || value > high; };

function measurementReadback(pieces) {
  function summary(language) {
    const unit = {en: "inches", te: "అంగుళాలు", hi: "इंच"}[language];
    // Pieces with the same measurements are read once: "red shirt, blue shirt. Neck 15, ..."
    const groups = new Map();
    for (const piece of pieces) {
      const values = fieldsFor(piece.garment).filter(f => Number.isFinite(piece.values[f.id]))
        .map(f => fieldText(f, language) + " " + piece.values[f.id]);
      if (!values.length) continue;
      const key = JSON.stringify([piece.garment, values]);
      if (!groups.has(key)) groups.set(key, { titles: [], values });
      groups.get(key).titles.push(piece.title || uiText(piece.garment, language));
    }
    return [...groups.values()].map(({ titles, values }) =>
      [...new Set(titles)].join(", ") + ". " + values.join(", ") + " " + unit + ".").join(" ");
  }
  return say3(summary("en"), summary("te"), summary("hi"));
}

function receipt({unitPrice, quantity = 1}) {
  return t("totalPrice") + " ₹" + Number((unitPrice * quantity).toFixed(2));
}

function reviewPiece(editor) {
  return {
    garment: editor.garment, title: editor.title.value, notes: editor.notes.value,
    quantity: orderReview.existingJob?.quantity || 1, dueDate: editor.dueDate.value,
    unitPrice: Number(editor.price.value),
    values: Object.fromEntries(Object.entries(editor.values).filter(([, f]) => f.value).map(([k,f]) => [k, Number(f.value)]))
  };
}

function updateReceipt() {
  const piece = reviewPiece(orderReview.editors[orderReview.selected]);
  const date = piece.dueDate && new Date(piece.dueDate + "T12:00:00").toLocaleDateString(lang + "-IN", {dateStyle:"medium"});
  byId("receipt").textContent = [orderReview.customer.value, t(piece.garment), date && t("jobDue") + " " + date, receipt(piece)].filter(Boolean).join(" · ");
}

function openOrderReview({ name, phone, pieces, unclear = [], transcript = "", existingJob }) {
  const root = byId("order-review-fields");
  root.replaceChildren();
  byId("order-review-status").textContent = unclear.length
    ? "Check these details: " + unclear.join(", ")
    : "Every measurement and the delivery date are needed before saving.";
  byId("order-review-transcript").textContent = transcript;
  const customer = reviewInput(root, t("customer"), name, { required: true, maxLength: 60 });
  const mobile = reviewInput(root, t("mobileFlow"), phone, { type: "tel", maxLength: 32 });
  customer.parentElement.hidden = !!name;
  mobile.parentElement.hidden = !!phone;
  const shared = new Map();
  const gaps = [];
  const editors = pieces.map(piece => {
    const section = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = t(piece.garment);
    section.append(legend);
    root.append(section);
    const title = reviewInput(section, t("jobItem"), piece.title, { maxLength: 80 });
    const dueDate = reviewInput(section, t("jobDue"), piece.dueDate, { type: "date" });
    const notes = reviewInput(section, t("jobNotes"), piece.notes, { type: "textarea", maxLength: 500 });
    const money = { type: "number", min: "0", max: "1000000", step: "0.01", required: true };
    const price = reviewInput(section, t("piecePrice"), piece.unitPrice ?? defaultPrice(piece.garment), money);
    section.addEventListener("input", updateReceipt);
    const key = JSON.stringify([piece.garment, fieldsFor(piece.garment).map(f => piece.values[f.id])]);
    if (shared.has(key)) return { garment: piece.garment, title, dueDate, notes, price, values: shared.get(key) };
    const grid = document.createElement("div");
    grid.className = "review-measurements";
    // The illustration and measurement rows are rendered by the main card.
    const values = Object.fromEntries(fieldsFor(piece.garment).map(field => [
      field.id, reviewInput(grid, fieldText(field, lang) + " (in)", piece.values[field.id],
        { type: "number", min: "0.01", max: "100", step: "any" })
    ]));
    shared.set(key, values);
    const missing = fieldsFor(piece.garment).filter(f => piece.values[f.id] == null);
    if (missing.length) gaps.push(t(piece.garment) + ": " + missing.map(f => fieldText(f, lang)).join(", "));
    const odd = fieldsFor(piece.garment).filter(f => piece.values[f.id] != null && oddSize(f.id, piece.values[f.id]));
    if (odd.length) gaps.push(replyText(say3("check ", "సరిచూడండి ", "जाँचें ")) +
      odd.map(f => fieldText(f, lang) + " " + piece.values[f.id]).join(", "));
    return { garment: piece.garment, title, dueDate, notes, price, values };
  });
  const selected = Math.min(orderReview?.selected || 0, editors.length - 1);
  orderReview = { customer, mobile, editors, existingJob, transcript, selected };
  const sections = [...root.querySelectorAll("fieldset")];
  const buttons = editors.map((editor, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pill";
    const label = () => button.textContent = editor.title.value || t(editor.garment) + " " + (index + 1);
    label();
    editor.title.addEventListener("input", label);
    button.addEventListener("click", () => select(index, true));
    return button;
  });
  const editSizes = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = replyText(say3("Edit measurements", "కొలతలు మార్చండి", "नाप बदलें"));
  editSizes.append(summary);
  editSizes.addEventListener("input", render);
  const measurements = document.createElement("button");
  measurements.type = "button";
  measurements.className = "pill";
  measurements.textContent = replyText(say3("Measurements", "కొలతలు", "नाप"));
  measurements.onclick = () => select(orderReview.selected, false);
  function select(index, showDetails = false) {
    const firstField = Object.values(editors[index].values)[0];
    const grid = firstField.closest(".review-measurements");
    editSizes.replaceChildren(summary, grid);
    sections[index].append(editSizes);
    editSizes.open = false;
    byId("measurements").hidden = showDetails;
    byId("order-review-title").hidden = !showDetails;
    measurements.setAttribute("aria-pressed", String(!showDetails));
    orderReview.selected = index;
    sections.forEach((section, i) => section.hidden = !showDetails || i !== index);
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(showDetails && i === index)));
    render();
    input.focus({ preventScroll: true });
    if (showDetails) {
      const editor = editors[index];
      const missing = fieldsFor(editor.garment).filter(f => !editor.values[f.id].value).map(f => fieldText(f, lang));
      if (!editor.dueDate.value) missing.push(t("jobDue"));
      if (!editor.notes.value.trim()) missing.push(t("jobNotes"));
      if (missing.length) {
        const detail = missing.join(", ");
        const reply = say3("Missing: " + detail, "నమోదు కాలేదు: " + detail, "दर्ज नहीं है: " + detail);
        byId("order-review-status").textContent = replyText(reply);
        say(reply);
      } else byId("order-review-status").textContent = "";
    } else byId("order-review-status").textContent = "";
  }
  byId("piece-switch").replaceChildren(measurements, ...buttons);
  customer.addEventListener("input", render);
  mobile.addEventListener("input", render);
  orderDialog.hidden = false;
  select(selected);
  orderDialog.scrollTop = 0;
  for (const editor of editors) {
    if (!editor.dueDate.value) gaps.push((editor.title.value || t(editor.garment)) + ": " + t("jobDue"));
  }
  if (!name) gaps.unshift(replyText(say3("Customer name", "కస్టమర్ పేరు", "ग्राहक का नाम")));
  const details = [...gaps, ...unclear].join(". ");
  // The price stays on the card and invoice; reading it aloud after every change is noise.
  const readback = replyText(measurementReadback(pieces)).trim() ? measurementReadback(pieces) : null;
  const check = details ? join3(readback, say3("Still needed: " + details + ".", "ఇంకా చెప్పాల్సినవి: " + details + ".", "अभी बाकी है: " + details + "।")) : readback;
  const reply = details ? check : join3(check, phone ? localizedReply("confirmOrder") : phoneRequired());
  if (replyText(reply)) {
    byId("order-review-status").textContent = replyText(reply);
    say(reply);
  }
}

byId("order-review-cancel").addEventListener("click", () => closeReview());
function closeReview() {
  orderDialog.hidden = true;
  orderReview = undefined;
  byId("measurements").hidden = false;
  byId("piece-switch").replaceChildren();
  render();
}
byId("order-review-form").noValidate = true;
byId("order-review-form").addEventListener("submit", event => {
  event.preventDefault();
  if (!orderReview) return;
  const { customer, mobile, editors, existingJob, transcript } = orderReview;
  const name = cleanCustomerName(customer.value);
  const error = name ? customerNameError(name) : say3("Say the customer's name.", "కస్టమర్ పేరు చెప్పండి.", "ग्राहक का नाम बोलें।");
  const phone = normalizePhone(mobile.value);
  if (error || !phone) {
    mobile.parentElement.hidden = false;
    if (error) customer.parentElement.hidden = false;
    const reply = error || phoneRequired();
    byId("order-review-status").textContent = replyText(reply);
    say(reply);
    return;
  }
  const incomplete = editors.map(editor => [editor, fieldsFor(editor.garment).filter(f => !editor.values[f.id]?.value)])
    .find(([, missing]) => missing.length);
  const odd = !incomplete && editors.flatMap(editor => fieldsFor(editor.garment)
    .filter(f => oddSize(f.id, Number(editor.values[f.id].value))).map(f => [editor, f]))[0];
  if (odd) {
    const [editor, field] = odd;
    const size = editor.values[field.id].value;
    const reply = say3(`${fieldText(field, "en")} ${size} inches looks wrong. Say the ${fieldText(field, "en").toLowerCase()} again.`,
      `${fieldText(field, "te")} ${size} అంగుళాలు సరిగా లేదు. మళ్లీ చెప్పండి.`, `${fieldText(field, "hi")} ${size} इंच सही नहीं लगता। फिर से बोलें।`);
    byId("order-review-status").textContent = replyText(reply);
    say(reply);
    input.focus();
    return;
  }
  if (incomplete) {
    const [editor, missing] = incomplete;
    const item = editor.title.value || t(editor.garment);
    const list = language => missing.map(f => fieldText(f, language)).join(", ");
    const reply = say3("Still needed for " + item + ": " + list("en") + ".",
      item + " కోసం ఇంకా కావాలి: " + list("te") + ".", item + " के लिए अभी बाकी: " + list("hi") + "।");
    byId("order-review-status").textContent = replyText(reply);
    say(reply);
    input.focus();
    return;
  }
  const missingDeadline = editors.find(editor => !editor.dueDate.value);
  if (missingDeadline) {
    const item = missingDeadline.title.value || t(missingDeadline.garment);
    const reply = say3("What is the delivery date for " + item + "?",
      item + " ఎప్పుడు ఇవ్వాలి? డెలివరీ తేదీ చెప్పండి.", item + " की डिलीवरी किस तारीख को है?");
    byId("order-review-status").textContent = replyText(reply);
    say(reply);
    input.focus();
    return;
  }
  const savedAt = new Date().toISOString();
  const fittings = [];
  const orderId = existingJob?.orderId || crypto.randomUUID();
  // Pieces dictated with the same measurements share one card, so three shirts make one "Ravi" card.
  const sharedFittings = new Map();
  const jobs = editors.map(({ garment, title, dueDate, notes, values, price }) => {
    const fitting = sharedFittings.get(values) ?? {
      ...newFitting(garment),
      customer: name, phone, savedAt,
      values: Object.fromEntries(Object.entries(values).filter(([, input]) => input.value !== "")
        .map(([id, input]) => [id, Number(input.value)]))
    };
    // Editing one colour must not replace the fitting shared by other pieces.
    if (existingJob?.fittingId && !state.jobs.some(j => j.id !== existingJob.id && j.fittingId === existingJob.fittingId)) {
      fitting.id = existingJob.fittingId;
    }
    if (!sharedFittings.has(values)) {
      sharedFittings.set(values, fitting);
      fittings.push(fitting);
    }
    const job = makeJob(fitting, { title: title.value.trim(), dueDate: dueDate.value, notes: notes.value.trim(), transcript });
    job.orderId = orderId;
    job.unitPrice = Number(price.value);
    if (existingJob) {
      job.id = existingJob.id;
      job.quantity = existingJob.quantity;
      job.ready = existingJob.ready;
    }
    return job;
  });
  const keepDraft = existingJob && state.active && !state.active.savedAt;
  const completed = { ...state, active: keepDraft ? state.active : fittings.at(-1),
    garment: keepDraft ? state.garment : fittings.at(-1).garment,
    saved: [...fittings, ...state.saved.filter(record => !fittings.some(fitting => fitting.id === record.id))],
    jobs: [...state.jobs.filter(job => job.id !== existingJob?.id), ...jobs]
  };
  try {
    localStorage.setItem(key, JSON.stringify(completed));
  } catch {
    byId("order-review-status").textContent = t("storageError");
    return;
  }
  state = completed;
  lookup = undefined;
  selectedSavedId = state.active.id;
  closeReview();
  if (!existingJob) notifyCustomer(jobs, false);
  showTurn(join3(say3("Order saved.", "ఆర్డర్ సేవ్ అయింది.", "ऑर्डर सेव हो गया।"), measurementReadback(jobs)));
});

const progress = byId("flow-progress");
let readingTimer;
function showProgress(key) {
  const label = byId("flow-progress-text");
  label.dataset.copy = key;
  label.textContent = t(key);
  progress.hidden = false;
}

function cancelScheduledTurn() {
  clearTimeout(autoSubmitTimer);
  clearTimeout(readingTimer);
  if (!input.disabled) progress.hidden = true;
}

async function modelDetails(path, options) {
  showProgress("fetchingFlow");
  const waiting = setTimeout(() => showProgress("waitingFlow"), 3500);
  try {
    const response = await fetch(path, options);
    if (!response.ok) throw new Error("AI unavailable");
    clearTimeout(waiting);
    showProgress("finishingFlow");
    return await response.json();
  } finally {
    clearTimeout(waiting);
    progress.hidden = true;
  }
}

async function extractTurn(transcript, active, previousActive, current, correction) {
  const result = await modelDetails("/api/extract", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transcript, garment: active.garment ?? "blouse", today: localDate() }),
    signal: AbortSignal.timeout(22000)
  });
  if (previousActive !== state.active || (current && current !== orderReview)) return true;
  const text = (value, max) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const name = cleanCustomerName(text(result.name, 60));
  const rawPhone = text(result.phone, 32);
  const phone = normalizePhone(rawPhone) || rawPhone;
  const unclear = Array.isArray(result.unclear) ? result.unclear
    .filter(value => typeof value === "string").slice(0, 8).map(value => text(value, 160)) : [];
  const extracted = Array.isArray(result.pieces) ? result.pieces : [];
  if (extracted.length > 12) unclear.push("Only the first 12 pieces are shown. Dictate the rest separately.");
  const pieces = extracted.slice(0, 12).flatMap(piece => {
    if (!piece || !["blouse", "shirt", "pants"].includes(piece.garment)) {
      unclear.push("Garment type. Choose blouse, shirt, or pants and dictate that piece again.");
      return [];
    }
    const values = {};
    for (const field of fieldsFor(piece.garment)) {
      const value = piece.measurements?.[field.id];
      if (Number.isFinite(value) && value > 0 && value <= 100) values[field.id] = value;
    }
    const date = text(piece.dueDate, 10);
    const dueDate = /^\d{4}-\d{2}-\d{2}$/u.test(date) ? readJobDate(date) : "";
    return [{ garment: piece.garment, title: text(piece.title, 80), unitPrice: Number.isFinite(piece.unitPrice) && piece.unitPrice >= 0 ? piece.unitPrice : undefined, dueDate, notes: text(piece.notes, 500), values }];
  });
  if (current && pieces.length !== current.editors.length) return false;
  if (!name && !phone && !pieces.length && !unclear.length) return false;
  if (!pieces.length && !unclear.length && (!name || !customerNameError(name)) &&
      (!active.customer || !name || active.customer === name) && (!phone || normalizePhone(phone))) {
    state.active = active;
    if (name) active.customer = name;
    if (phone) active.phone = phone;
    if (active.pending?.type === "name" && name) active.pending = null;
    persist();
    const label = [active.customer, phone && formatPhone(phone)].filter(Boolean).join(" · ");
    showTurn(say3(label, label, label));
    return true;
  }
  if (!pieces.length) {
    pieces.push({ garment: active.garment ?? "blouse", values: {} });
  }
  if (pieces.length === 1 && pieces[0].garment === (active.garment ?? "blouse") &&
      (!name || !active.customer || name.toLowerCase() === active.customer.toLowerCase())) {
    pieces[0].values = { ...active.values, ...pieces[0].values };
  }
  const sameCustomer = !name || !active.customer || name.toLowerCase() === active.customer.toLowerCase();
  if (current) pieces.forEach((piece, i) => {
    const old = current.editors[i];
    if (old?.garment === piece.garment) {
      piece.unitPrice ??= Number(old.price.value);
    } else if (old) {
      const before = reviewPiece(old).values;
      for (const field of sharedMeasurements(old.garment, piece.garment, before)) piece.values[field.id] ??= before[field.id];
    }
  });
  openOrderReview({ name: name || active.customer, phone: phone || (sameCustomer ? active.phone : ""),
    pieces, unclear, existingJob: current?.existingJob, transcript: current ? current.transcript + "\n" + correction : transcript });
  input.value = "";
  return true;
}
function renameByVoice(text) {
  const command = text.normalize("NFC").trim().replace(/[.!?।,]+$/u, "").trim();
  const patterns = [
    /^(?:please\s+)?(?:change|update|correct)\s+(?:the\s+)?(?:customer(?:['’]s)?\s+)?name\s+to\s+(.+)$/iu,
    /^(?:चेंज|चेंज्)\s+(?:द\s+)?नेम\s+(?:टू|टु)\s+(.+)$/u,
    /^చేంజ్\s+(?:ది?\s+)?నేమ్\s+(?:టు|టూ)\s+(.+)$/u,
    /^(?:नाम\s+(?:बदलकर|बदल\s+कर)\s+)(.+?)\s+(?:कर\s*दो|रखो|रख\s+दो)$/u,
    /^(?:(?:इसका|इनका|(?:(?:ग्राहक|कस्टमर)\s+का))\s+)?नाम(?:\s+को)?\s+(.+?)\s+(?:(?:बदल|चेंज)\s+)?(?:कर\s*दो|करो|कर\s+दीजिए|रख\s+दो|रखो|बदल\s+दो)$/u,
    /^(?:(?:customer|grahak)\s+ka\s+)?naam(?:\s+ko)?\s+(.+?)\s+(?:(?:change|badal)\s+)?(?:kar\s*do|karo|rakh\s+do|badal\s+do)$/iu,
    /^(?:కస్టమర్\s+)?(?:పేరు|పేరును|పేరుని|పేరుని?కి)\s+(.+?)(?:\s*(?:గా|కి|కు|అని))?\s+(?:మార్చు|మార్చండి|మార్చేయి|మార్చేయండి|పెట్టు|పెట్టండి|చేంజ్\s+చెయ్యి|చేంజ్\s+చేయి)$/u,
    /^(?:customer\s+)?(?:peru|peeru|peruni)\s+(.+?)(?:\s+(?:ga|gaa|ki|ku))?\s+(?:marchu|maarchu|marchandi|marchesi|march(es)?ey|pettu|change\s+chey(?:i|yu)?)$/iu
  ];
  // Match verb-first Hindi before the more general name-first construction.
  const nameMatch = patterns.map(pattern => command.match(pattern)).find(Boolean);
  if (!nameMatch) return false;
  const name = cleanCustomerName(nameMatch[1]);
  const target = orderSource();
  const error = customerNameError(name, lang);
  if (error) showTurn(error);
  else if (orderReview || target) {
    if (orderReview) {
      orderReview.customer.value = name;
    } else {
      target.customer = name;
      if (target.pending?.type === "name") target.pending = null;
      for (const record of [state.active, ...state.saved]) {
        if (record?.id === target.id) record.customer = name;
      }
      for (const job of state.jobs) {
        if (job.fittingId === target.id) job.customer = name;
      }
      persist();
    }
    showTurn(say3("Customer name changed to " + name + ".", "కస్టమర్ పేరు " + name + "గా మార్చాను.", "ग्राहक का नाम " + name + " कर दिया।"));
  } else showTurn(localizedReply("idle"));
  return true;
}

function checkOrderByVoice(transcript) {
  const text = transcript.trim().toLowerCase().replace(/[?!.,।]+$/u, "").trim();
  const questions = [
    /^(?:is everything (?:fine|ok(?:ay)?|complete)|(?:am i|im i|are we) missing (?:anything|something)|(?:is )?anything missing|what(?:'s| is) missing)$/u,
    /^(?:क्या )?(?:सब (?:ठीक|सही|पूरा) है|कुछ (?:बाकी|छूट गया|रह गया|मिसिंग) है|कुछ (?:छूट|रह) गया|क्या बाकी है)$/u,
    /^(?:kya )?(?:sab (?:theek|thik|sahi) hai|kuch (?:baaki|baki|missing) hai|kuch (?:chhoot|reh) gaya)$/u,
    /^(?:అన్నీ (?:సరిగ్గా|బాగానే|సరేనా|ఓకేనా)(?: ఉన్నాయా)?|ఏమైనా (?:మిగిలిందా|మిస్సయిందా|మిస్ అయ్యిందా|మిస్ అయిందా|మర్చిపోయానా))$/u,
    /^(?:anni (?:okay na|ok na|bagunnaya|sarigga unnaya)|emaina (?:miss (?:ayinda|ayyinda)|migilinda))$/u
  ];
  if (!questions.some(pattern => pattern.test(text))) return false;
  const fitting = orderSource();
  if (!orderReview && !fitting) { showTurn(localizedReply("idle")); return true; }
  const gaps = [];
  const name = orderReview ? orderReview.customer.value : fitting.customer;
  const phone = orderReview ? orderReview.mobile.value : fitting.phone;
  if (!name.trim()) gaps.push(replyText(say3("customer name", "కస్టమర్ పేరు", "ग्राहक का नाम")));
  if (!normalizePhone(phone)) gaps.push(replyText(say3("mobile number", "మొబైల్ నంబర్", "मोबाइल नंबर")));
  function inspect(garment, values, title, deadline) {
    const missing = fieldsFor(garment).filter(f => values[f.id] == null || values[f.id] === "").map(f => fieldText(f, lang));
    if (deadline === "") missing.push(t("jobDue"));
    if (missing.length) gaps.push((title || t(garment)) + ": " + missing.join(", "));
  }
  if (orderReview) {
    for (const e of orderReview.editors) inspect(e.garment, Object.fromEntries(Object.entries(e.values).map(([k,v]) => [k,v.value])), e.title.value, e.dueDate.value);
  } else inspect(fitting.garment || "blouse", fitting.values, "", fitting.jobDraft?.dueDate);
  const details = gaps.join(". ");
  showTurn(details ? say3("Still needed: " + details, "ఇంకా కావాలి: " + details, "अभी बाकी है: " + details)
    : orderReview ? say3("All required order details are filled in.", "ఆర్డర్ వివరాలన్నీ ఉన్నాయి.", "ऑर्डर की सभी ज़रूरी जानकारी दर्ज है।")
    : say3("The fitting details are complete.", "ఫిట్టింగ్ వివరాలన్నీ ఉన్నాయి.", "फिटिंग की सभी ज़रूरी जानकारी दर्ज है।"));
  return true;
}

function isCardQuestion(text) {
  return /[?？]|\b(?:how much|how many|when|what(?:’s|'s)?|which|tell me|remind me|is it|did we|kitn[aie]|kab|kya|entha|enta|eppudu|eppatiki)\b|कितन|कब|क्या|बताओ|बताइए|ఎంత|ఎప్పుడు|ఎప్పటి|ఏంటి|ఏమిటి|చెప్పు|చెప్పండి/iu.test(text);
}

async function answerCardQuestion(question) {
  const active = orderSource();
  let pieces = [];
  if (orderReview) {
    pieces = orderReview.editors.map(e => ({
      title: e.title.value, garment: e.garment, dueDate: e.dueDate.value,
      quantity: orderReview.existingJob?.quantity || 1, price: e.price.value,
      values: Object.fromEntries(Object.entries(e.values).map(([k,v]) => [k, v.value]))
    }));
  } else if (active) {
    const job = state.jobs.find(j => j.fittingId === active.id);
    const group = job?.orderId ? state.jobs.filter(j => j.orderId === job.orderId) : job ? [job] : [active];
    pieces = group.map(j => ({...j, price: j.unitPrice, dueDate: j.dueDate || j.jobDraft?.dueDate}));
  }
  const fallback = say3("Please ask which piece, price, delivery date or measurement you want to check.", "ఏ దుస్తుల ధర, డెలివరీ తేదీ లేదా కొలత కావాలో అడగండి.", "किस कपड़े का दाम, डिलीवरी तारीख या नाप जानना है?");
  if (!pieces.length) return showTurn(localizedReply("idle"));
  input.disabled = true;
  try {
    const {topic, indices, field} = await modelDetails("/api/card-question", {method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({transcript:question, garment:pieces[0].garment || "blouse", today:localDate(),
        pieces:pieces.map(p => ({title:p.title, garment:p.garment}))}), signal:AbortSignal.timeout(22000)});
    if (!Array.isArray(indices) || !indices.length || !indices.every(i => Number.isInteger(i) && pieces[i])) throw Error();
    const selected = [...new Set(indices)].map(i => pieces[i]);
    const missing = replyText(say3("not recorded", "నమోదు కాలేదు", "दर्ज नहीं है"));
    const money = n => "₹" + Number(n.toFixed(2));
    const priced = p => p.price != null && p.price !== "" && Number.isFinite(Number(p.price));
    let answer;
    if (topic === "total") {
      const amount = selected.every(priced) ? money(selected.reduce((n,p) => n + Number(p.price) * (p.quantity || 1), 0)) : missing;
      answer = replyText(say3("Total: ", "మొత్తం: ", "कुल: ")) + amount;
    } else {
      answer = selected.map(p => {
        let detail;
        if (topic === "price") detail = priced(p) ? money(Number(p.price)) : missing;
        else if (topic === "deadline") detail = p.dueDate
          ? new Date(p.dueDate + "T12:00:00").toLocaleDateString(`${lang}-IN`, { dateStyle: "medium" }) : missing;
        else if (topic === "measurement") {
          const fields = fieldsFor(p.garment).filter(f => field == null || f.id === field);
          if (!fields.length) throw Error();
          detail = fields.map(f => fieldText(f, lang) + ": " + (p.values[f.id] == null || p.values[f.id] === "" ? missing : shown(Number(p.values[f.id])) + " " + unitLabel())).join(", ");
        } else throw Error();
        return (p.title || t(p.garment)) + ": " + detail;
      }).join(". ");
    }
    showTurn(say3(answer, answer, answer));
  } catch { showTurn(fallback); }
  finally { input.disabled = false; input.focus(); }
}

let previousDraft;
byId("hear-steps").onclick = () => {
  if (hasOfflineVoice) primePlayback();
  state.sound = canSpeak;
  render();
  say(localizedReply("flowSteps"));
};
function scrollToPanel(id) {
  const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
  byId(id).scrollIntoView({ behavior, block: "start" });
}
byId("find-flow").onclick = () => scrollToPanel("history-panel");
byId("jobs-flow").onclick = () => scrollToPanel("jobs-panel");
byId("open-rates").onclick = () => byId("shop-rates").showModal();
byId("undo-flow").onclick = () => submitTurn("undo");

function undoTurn() {
  if (orderReview?.previous) {
    input.value = "";
    openOrderReview(orderReview.previous);
  } else if (!orderReview && previousDraft && state.active?.id === previousDraft.id && !state.active.savedAt) {
    state.active = previousDraft;
    previousDraft = undefined;
    persist();
    showTurn(localizedReply("undone"));
  } else showTurn(say3("Nothing to undo.", "వెనక్కి తీసుకోవడానికి ఏమీ లేదు.", "वापस लेने के लिए कुछ नहीं है।"));
}

// "3 shirts, red, blue and green, delivery Saturday" on an open single-piece order:
// the same measurements, one piece per colour.
function multiplyPiece(text, old) {
  const job = parseJobSpeech(text);
  const batch = parseBatch(job?.title || text.replace(/[.!।]+$/u, ""));
  if (!batch || batch.garment !== old.garment) return false;
  if (batch.labels.length > 1 && batch.labels.length !== batch.quantity) return false;
  const current = orderReview;
  const titles = Array.from({length: batch.quantity}, (_, i) =>
    [batch.labels.length === 1 ? batch.labels[0] : batch.labels[i], t(batch.garment)].filter(Boolean).join(" "));
  const more = /\b(?:more|another|extra)\b|ఇంకా|ఇంకో|और/iu.test(text);
  const pieces = [...(more ? [old] : []), ...titles.map(title => ({
    ...old, title, quantity: 1, dueDate: job?.dueDate || old.dueDate, notes: job?.notes || old.notes
  }))];
  const previous = {name: current.customer.value, phone: current.mobile.value, pieces: [old],
    transcript: current.transcript, existingJob: current.existingJob};
  input.value = "";
  openOrderReview({name: previous.name, phone: previous.phone, pieces,
    transcript: [previous.transcript, text].filter(Boolean).join("\n")});
  orderReview.previous = previous;
  return true;
}

function localFlow(text) {
  const current = orderReview;
  // A new customer's order while another is open would overwrite it: ask to save or cancel first.
  const fresh = current && flowOrder(text, null);
  const openName = current?.customer.value.trim();
  if (fresh && !fresh.invalid && fresh.name && openName && fresh.name.toLowerCase() !== openName.toLowerCase()) {
    showTurn(say3(`${openName}'s order is not saved yet. Say save, or say cancel, then start ${fresh.name}'s order.`,
      `${openName} ఆర్డర్ ఇంకా సేవ్ కాలేదు. సేవ్ అనండి లేదా రద్దు అనండి, తర్వాత ${fresh.name} ఆర్డర్ చెప్పండి.`,
      `${openName} का ऑर्डर अभी सेव नहीं हुआ। सेव या रद्द बोलें, फिर ${fresh.name} का ऑर्डर बताएं।`));
    return true;
  }
  if (fresh && !fresh.invalid && fresh.name && !openName && current.editors.length === 1) {
    const old = reviewPiece(current.editors[0]);
    const kept = Object.fromEntries(sharedMeasurements(old.garment, fresh.garment, old.values).map(f => [f.id, old.values[f.id]]));
    const previous = {name: "", phone: current.mobile.value, pieces: [old], transcript: current.transcript};
    input.value = "";
    openOrderReview({name: fresh.name, phone: fresh.phone || previous.phone, transcript: [previous.transcript, text].filter(Boolean).join("\n"),
      pieces: [{...old, garment: fresh.garment, title: fresh.garment === old.garment ? old.title : "",
        dueDate: fresh.dueDate || old.dueDate, unitPrice: fresh.unitPrice ?? (fresh.garment === old.garment ? old.unitPrice : undefined),
        values: {...kept, ...fresh.values}}]});
    orderReview.previous = previous;
    return "changed";
  }
  if (current && current.editors.length !== 1) return sharedEdit(text, current);
  const active = state.active;
  const draft = !current && active && !active.savedAt ? active : null;
  const old = current && reviewPiece(current.editors[0]);
  if (current && multiplyPiece(text, old)) return "changed";
  const change = flowOrder(text, old);
  if (!change) return false;
  // Sentences the quick parser can't read (several pieces, colours) go to the AI when it is on.
  if (change.invalid && aiEnabled) return false;
  if (change.invalid || (draft?.customer && change.name && draft.customer.toLowerCase() !== change.name.toLowerCase())) {
    showTurn(localizedReply("retryFlow"));
    return true;
  }
  // Measurements said before the name carry into the order when they fit the garment.
  const carried = draft ? Object.fromEntries(Object.entries(draft.values)
    .filter(([id]) => fieldsFor(change.garment).some(f => f.id === id))) : {};
  const piece = {...old, ...change, values: {...(old?.values ?? carried), ...change.values}};
  const previous = current && {name: current.customer.value, phone: current.mobile.value, pieces: [old],
    transcript: current.transcript, existingJob: current.existingJob};
  input.value = "";
  openOrderReview({name: change.name || previous?.name || draft?.customer, phone: change.phone || previous?.phone || draft?.phone,
    pieces:[piece], existingJob: current?.existingJob, transcript: [previous?.transcript, text].filter(Boolean).join("\n")});
  orderReview.previous = previous;
  return "changed";
}

// Saving changed sizes updates the original card and its unfinished jobs.
function replaceSavedCard(edited) {
  const index = state.saved.findIndex(record => record.id === edited.replaces);
  delete edited.replaces;
  if (index < 0) return;
  edited.id = state.saved[index].id;
  state.saved[index] = edited;
  for (const job of state.jobs) if (job.fittingId === edited.id && !job.ready) job.values = { ...edited.values };
}

// Several pieces cut from one set of measurements: "waist 38" or "delivery Monday" applies to all of them.
function sharedEdit(text, current) {
  const { editors } = current;
  if (!editors.every(e => e.garment === editors[0].garment && e.values === editors[0].values)) return false;
  const pieces = editors.map(reviewPiece);
  const change = flowOrder(text, pieces[0]);
  if (!change || change.invalid || change.name) return false;
  const previous = {name: current.customer.value, phone: current.mobile.value, pieces,
    transcript: current.transcript, existingJob: current.existingJob};
  input.value = "";
  openOrderReview({name: previous.name, phone: change.phone || previous.phone, existingJob: current.existingJob,
    transcript: [previous.transcript, text].filter(Boolean).join("\n"),
    pieces: pieces.map(piece => ({...piece, ...(change.dueDate && {dueDate: change.dueDate}),
      ...(change.unitPrice != null && {unitPrice: change.unitPrice}), values: {...piece.values, ...change.values}}))});
  orderReview.previous = previous;
  return "changed";
}

async function submitTurn(transcript) {
  cancelScheduledTurn();
  if (!transcript.trim() || input.disabled) return;
  if (editingJob && byId("job-dialog").open) {
    byId("job-transcript").value = transcript;
    input.value = "";
    processJobDictation();
    return;
  }
  const command = transcript.trim().replace(/[.!।]+$/u,"");
  if (/^(?:undo|go back|వెనక్కి|वापस)$/iu.test(command)) return undoTurn();
  if (/^(?:repeat|say again|మళ్ళీ చెప్పు|మళ్లీ చెప్పు|फिर से बोलो)$/iu.test(command)) {
    input.value = "";
    return say(lastReply || localizedReply("flowSteps"));
  }
  const saveEnding = /(?:^|[\s,.!?।])(?:(?:(?:इसे|इसको|ऑर्डर|नाप|ise|isko|order|naap)\s+)?(?:सेव|save)\s+(?:कर\s*(?:दो|दीजिए|दें)|करो|करें|kar\s*(?:do|dijiye|dein)|karo|karen)|save(?: (?:it|(?:the |this )?(?:order|fitting|measurements)|chey(?:i|u|yu)?|karo))?|सेव(?: कर दो| करो)?|సేవ్(?: చేయి| చెయ్యి| చెయ్యు| చేయు)?)\s*[.!?।]*\s*$/iu.exec(transcript);
  const beforeSave = saveEnding ? transcript.slice(0, saveEnding.index).trim() : transcript;
  const shouldSave = Boolean(saveEnding) && !/(?:don['’]?t|do not|never|should I|can I|मत|नहीं|mat|nahi|nahin)\s*$/iu.test(beforeSave);
  if (checkOrderByVoice(transcript)) return;
  if (!orderReview && !pendingReuse) {
    const source = orderSource();
    if (source && (source.savedAt || canOrderDraft(source)) &&
        parseBatch(parseJobSpeech(beforeSave)?.title || beforeSave)) {
      input.value = "";
      openJobEditor(source);
      byId("job-transcript").value = beforeSave;
      processJobDictation();
      return;
    }
  }
  const edited = state.active;
  if (!orderReview && edited?.editingSizes && !edited.savedAt) {
    if (beforeSave) {
      const updates = spokenSizes(beforeSave, edited.garment, edited.values);
      if (updates) {
        Object.assign(edited.values, updates);
        persist();
        if (!shouldSave) {
          const changes = fieldsFor(edited.garment).filter(f => f.id in updates)
            .map(f => fieldText(f, lang) + " " + updates[f.id]).join(", ");
          return showTurn(say3("Changed " + changes + " inches. Save this fitting?",
            changes + " అంగుళాలకు మార్చాను. సేవ్ చేయాలా?", changes + " इंच कर दिया। नाप सेव करूँ?"));
        }
      } else if (!isCardQuestion(transcript) && !readPhone(beforeSave) && !renameByVoice(beforeSave)) {
        return showTurn(localizedReply("askSizeChanges"));
      } else if (!isCardQuestion(transcript) && !readPhone(beforeSave)) return;
    }
    if (shouldSave) {
      const reply = runTurn(edited, "done", lang);
      if (edited.savedAt) replaceSavedCard(edited);
      if (edited.savedAt) delete edited.editingSizes;
      persistFitting();
      return showTurn(reply);
    }
  }
  if (renameByVoice(beforeSave.replace(/[,;]\s*$/u, ""))) {
    if (shouldSave && orderReview) byId("order-review-form").requestSubmit();
    return;
  }
  if (isCardQuestion(transcript)) {
    await answerCardQuestion(transcript);
    return;
  }
  const spoken = (shouldSave ? beforeSave : transcript).trim();
  if (orderReview && /^(?:cancel|cancel (?:the |this )?order|stop|रद्द(?: करो| कर दो)?|cancel karo|రద్దు(?: చేయి| చెయ్యి)?|క్యాన్సిల్(?: చేయి)?)$/iu.test(command)) {
    closeReview();
    return showTurn(say3("Order cancelled. Nothing was saved.", "ఆర్డర్ రద్దు చేశాను. ఏదీ సేవ్ కాలేదు.", "ऑर्डर रद्द कर दिया। कुछ सेव नहीं हुआ।"));
  }
  const local = spoken && localFlow(spoken);
  if (local) {
    if (local === "changed" && shouldSave && orderReview) byId("order-review-form").requestSubmit();
    return;
  }
  if (!orderReview && state.active && !state.active.savedAt &&
      /(?:\bincrease\b|\breduce\b|\bdecrease\b|పెంచు|తగ్గించు|बढ़ा|घटा|कम कर)/iu.test(spoken)) {
    const sizes = spokenSizes(spoken, state.active.garment, state.active.values);
    if (!sizes) return showTurn(localizedReply("retryFlow"));
    const [id, value] = Object.entries(sizes)[0];
    const field = fieldsFor(state.active.garment).find(f => f.id === id);
    return showTurn(replyFor(field.aliases[0] + " " + value).reply);
  }
  if (orderReview) {
    if (saveEnding && !transcript.slice(0, saveEnding.index).trim()) {
      input.value = "";
      byId("order-review-form").requestSubmit();
      return;
    }
    const current = orderReview;
    const heardPhone = readPhone(beforeSave) || (/^[+\d०-९౦-౯\s.-]+$/u.test(beforeSave) && readPhone("phone " + beforeSave));
    if (heardPhone && !heardPhone.phone && !heardPhone.rest) {
      input.value = "";
      return showTurn(say3(`${heardPhone.raw} is not a 10-digit mobile number. Say it again.`,
        `${heardPhone.raw} 10 అంకెల మొబైల్ నంబర్ కాదు. మళ్లీ చెప్పండి.`, `${heardPhone.raw} 10 अंकों का मोबाइल नंबर नहीं है। फिर से बोलें।`));
    }
    if (heardPhone?.phone && !heardPhone.rest) {
      current.mobile.value = heardPhone.phone;
      current.mobile.parentElement.hidden = true;
      input.value = "";
      render();
      say(localizedReply("confirmOrder"));
      if (shouldSave) byId("order-review-form").requestSubmit();
      return;
    }
    const pieces = current.editors.map(({ garment, title, dueDate, notes, price, values }) => ({
      garment, unitPrice: Number(price.value), title: title.value, dueDate: dueDate.value, notes: notes.value,
      measurements: Object.fromEntries(Object.entries(values).filter(([, field]) => field.value)
        .map(([id, field]) => [id, Number(field.value)]))
    }));
    const draft = { name: current.customer.value, phone: current.mobile.value, pieces };
    input.disabled = true;
    try {
      const active = state.active;
      const updated = await extractTurn("Current order: " + JSON.stringify(draft) +
        "\nApply this correction and return the entire updated order: " + transcript,
        newFitting(pieces[0]?.garment), active, current, transcript);
      if (!updated) throw new Error("Incomplete correction");
      if (shouldSave && orderReview) byId("order-review-form").requestSubmit();
    } catch {
      const reply = say3("I couldn't apply that. Say it again, one change at a time, or edit the card.",
        "ఆ మార్పు చేయలేకపోయాను. ఒక్కో మార్పు మళ్లీ చెప్పండి, లేదా కార్డులో సరిచేయండి.",
        "वह बदलाव नहीं कर पाया। एक-एक बदलाव फिर से बोलें, या कार्ड में ठीक करें।");
      byId("order-review-status").textContent = replyText(reply);
      say(reply);
    } finally {
      input.disabled = false;
      input.focus();
    }
    return;
  }
  const heard = readPhone(shouldSave && beforeSave ? beforeSave : transcript);
  {
    let usedFallback = false;
    const active = state.active;
    const localCommand = /^(?:done|finish|save|yes|no|हाँ|नहीं|हो गया|सेव|అవును|కాదు|అయిపోయింది|సేవ్)(?:[.!?।\s]*$|\s)/iu.test(transcript.trim()) ||
      fittingLookup(transcript) || parseOrderCommand(transcript) || isFittingReuseCommand(transcript);
    if (aiEnabled &&
        !["replace", "save"].includes(active?.pending?.type) && !pendingReuse && !localCommand) {
      input.disabled = true;
      try {
        const draft = !active || active.savedAt ? newFitting(state.garment ?? active?.garment) : active;
        if (await extractTurn(shouldSave && beforeSave ? beforeSave : transcript, draft, active)) {
          if (shouldSave && orderReview) byId("order-review-form").requestSubmit();
          return;
        }
      } catch {
        // Keep the built-in parser usable if the key, model, or network is unavailable.
        if (state.active !== active) return;
        usedFallback = true;
      } finally {
        input.disabled = false;
        if (!byId("job-dialog").open) input.focus();
      }
    }
    if (heard) {
      const phoneReply = phoneTurn(heard);
      const rest = heard.rest + (shouldSave ? " అయిపోయింది" : "");
      const fittingReply = rest.trim() ? replyFor(rest.trim()).reply : null;
      showTurn(join3(phoneReply, fittingReply));
      return;
    }
    const { reply, browse } = replyFor(transcript);
    showTurn(reply, browse);
    if (usedFallback) {
      byId("reply").textContent += lang === "te" ? " AI అందుబాటులో లేదు." :
        lang === "hi" ? " AI उपलब्ध नहीं है।" : " AI unavailable. Used the built-in parser.";
    }
    if (active?.savedAt && active.jobDraft && !byId("job-dialog").open) openJobEditor(active);
    return;
  }
}

byId("form").addEventListener("submit", event => {
  event.preventDefault();
  submitTurn(input.value);
});

function scheduleAutoSubmit(event) {
  cancelScheduledTurn();
  if (event.isComposing || !input.value.trim()) return;
  // Wait for the field to settle in case dictation arrives in several edits.
  readingTimer = setTimeout(() => showProgress("readingFlow"), 220);
  autoSubmitTimer = setTimeout(() => submitTurn(input.value), 700);
}

input.addEventListener("input", scheduleAutoSubmit);
input.addEventListener("compositionend", scheduleAutoSubmit);


byId("save").addEventListener("click", () => {
  submitTurn("save");
});

document.querySelectorAll("[data-lang]").forEach(button => {
  button.addEventListener("click", () => {
    lang = button.dataset.lang;
    state.lang = lang;
    speechEngine?.cancel();
    cancelPlayback();
    if (hasOfflineVoice) primePlayback();
    persist();
    render();
    showReply(lastReply);
  });
});

document.querySelectorAll("button[data-garment]").forEach(button => {
  button.addEventListener("click", () => {
    const garment = button.dataset.garment;
    const active = state.active;
    if (garment === (active?.garment ?? state.garment ?? "blouse")) return;
    if (active && !active.savedAt && (active.customer || Object.keys(active.values).length || active.pending) &&
        !window.confirm(t("switchGarment"))) return;
    cancelScheduledTurn();
    input.value = "";
    speechEngine?.cancel();
    cancelPlayback();
    state.garment = garment;
    state.active = null;
    editingName = undefined;
    pendingReuse = undefined;
    selectedSavedId = undefined;
    lookup = undefined;
    lastReply = undefined;
    persist();
    render();
    showReply();
  });
});

document.querySelectorAll("button[data-unit]").forEach(button => {
  button.addEventListener("click", () => {
    if (button.dataset.unit === (state.unit ?? "in")) return;
    state.unit = button.dataset.unit;
    persist();
    render();
  });
});

// A small "Offline" tag tells the tailor the app still works and saves on this device.
function renderNetwork() {
  const tag = byId("offline");
  tag.hidden = navigator.onLine !== false;
  tag.textContent = t("offline");
  tag.title = t("offlineHelp");
  tag.setAttribute("aria-label", `${t("offline")}. ${t("offlineHelp")}`);
}
addEventListener("online", renderNetwork);
addEventListener("offline", renderNetwork);

// Install the app shell for offline use. Works on localhost and HTTPS; other origins just skip it.
if ("serviceWorker" in navigator && isSecureContext) {
  const firstInstall = !navigator.serviceWorker.controller;
  navigator.serviceWorker.register("./sw.js").then(registration => {
    const worker = registration.installing;
    if (!firstInstall || !worker) return;
    worker.addEventListener("statechange", () => {
      if (worker.state === "activated") showToast(t("offlineReady"));
    });
  }).catch(() => {});
}

// On phones the dictation dock is pinned to the bottom; keep page padding and the toast clear of it.
const dock = byId("dock");
const replyToggle = byId("reply-toggle");
const replyLine = byId("reply");
function fitReply() {
  replyToggle.hidden = true;
  replyToggle.setAttribute("aria-expanded", "false");
  if (mobileLayout.matches) replyToggle.hidden = replyLine.scrollWidth <= replyLine.clientWidth;
}
replyToggle.onclick = () => {
  replyToggle.setAttribute("aria-expanded", String(replyToggle.getAttribute("aria-expanded") !== "true"));
  replyLine.scrollTop = 0;
};
new MutationObserver(fitReply).observe(replyLine, {childList:true});
window.addEventListener("resize", fitReply);
document.fonts.ready.then(fitReply);
const fitDock = () => document.documentElement.style.setProperty("--dock-h", `${dock.offsetHeight}px`);
if (globalThis.ResizeObserver) new ResizeObserver(fitDock).observe(dock);
fitDock();

// "/" jumps to the dictation field from anywhere; Esc clears it.
document.addEventListener("keydown", event => {
  if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target.closest?.("input, textarea, [contenteditable]")) return;
  event.preventDefault();
  input.focus();
});
input.addEventListener("keydown", event => {
  if (event.key !== "Escape" || !input.value) return;
  cancelScheduledTurn();
  input.value = "";
});

// Remember whether the how-to guide was closed; first-time users see it open.
const guide = document.querySelector(".guide");
guide.open = state.guideOpen ?? !state.saved.length;
guide.addEventListener("toggle", () => {
  state.guideOpen = guide.open;
  persist();
});

lastReply = state.active?.pending?.reply;
for (const garment of ["shirt","pants","blouse"]) {
  const field = reviewInput(byId("price-settings"), "", defaultPrice(garment), {type:"number", min:"0", max:"1000000", step:"0.01", required:true});
  const caption = document.createElement("span");
  caption.dataset.copy = garment;
  field.before(caption, " (₹)");
  field.onchange = () => {
    if (!field.reportValidity()) return;
    state.rates = {...state.rates, [garment]: Number(field.value)};
    persist();
  };
}
render();
showReply(lastReply);
if (document.activeElement === document.body) input.focus({ preventScroll: true });
