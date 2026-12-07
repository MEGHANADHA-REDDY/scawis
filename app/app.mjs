import { fields, fittingConfirmation, newFitting, runTurn } from "./fitting.mjs";
import { fieldText, languages, uiText } from "./language.mjs";
import { cancelPlayback, primePlayback, speakOffline } from "./playback.mjs";
import { findFittings, fittingLookupName, fittingLookupWantsLatest, fittingOption, historyNeedsChoice, isFittingReuseCommand } from "./history.mjs";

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
let storageAvailable = true;
let state = { active: null, saved: [], sound: canSpeak };

try {
  const saved = JSON.parse(localStorage.getItem(key) ?? "null");
  if (saved && Array.isArray(saved.saved)) state = saved;
} catch {
  storageAvailable = false;
}
let lang = languages.includes(state.lang) ? state.lang : "te";
const t = key => uiText(key, lang);
const localizedReply = key => ({ text: uiText(key, "en"), speech: uiText(key, "te"), hindi: uiText(key, "hi") });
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

function say(reply) {
  lastReply = reply;
  showReply(reply);
  if (!state.sound) return;
  speechEngine?.cancel();
  const audioError = () => {
    byId("reply").textContent = replyText(reply) + " " + t("speechError");
  };
  if (hasOfflineVoice && lang !== "en") {
    speakOffline(lang, replyText(reply), audioError);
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
    const fallback = new SpeechSynthesisUtterance(reply.text);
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
    speechEngine.speak(fallback);
  }
  if (!preferred) {
    speakEnglish();
    return;
  }
  const utterance = new SpeechSynthesisUtterance(replyText(reply));
  utterance.lang = preferred.lang;
  utterance.voice = preferred;
  utterance.onerror = event => {
      if (event.error !== "canceled" && event.error !== "interrupted") speakEnglish();
  };
  speechEngine.speak(utterance);
}

function makeRows(values) {
  return fields.map(field => {
    const row = document.createElement("div");
    row.className = "measurement";
    const name = document.createElement("dt");
    name.textContent = fieldText(field, lang);
    const value = document.createElement("dd");
    value.textContent = values[field.id] === undefined ? t("pending") : `${values[field.id]} ${t("unit")}`;
    row.append(name, value);
    return row;
  });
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
  records.forEach((fitting, index) => {
    const entry = document.createElement("details");
    const heading = document.createElement("summary");
    heading.textContent = [fitting.customer, new Date(fitting.savedAt).toLocaleString(`${lang}-IN`)].filter(Boolean).join(" · ");
    if (lookup?.choosing) heading.textContent = `${index + 1}. ${heading.textContent}`;
    entry.open = selectedSavedId === fitting.id;
    heading.addEventListener("click", () => {
      if (!entry.open) selectedSavedId = fitting.id;
      else if (selectedSavedId === fitting.id) selectedSavedId = undefined;
      pendingReuse = undefined;
    });
    const list = document.createElement("dl");
    list.append(...makeRows(fitting.values));
    const reuse = document.createElement("button");
    reuse.type = "button";
    reuse.textContent = t("reuse");
    reuse.addEventListener("click", () => {
      if (hasOfflineVoice) primePlayback();
      selectedSavedId = fitting.id;
      showTurn(requestReuse(fitting));
    });
    entry.append(heading, list, reuse);
    history.append(entry);
  });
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
  const name = fittingLookupName(transcript);
  if (name !== null) {
    selectedSavedId = undefined;
    const records = findFittings(state.saved, name);
    lookup = { records, choosing: historyNeedsChoice(records, fittingLookupWantsLatest(transcript)) };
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

function copySavedFitting(record) {
  state.active = { ...newFitting(), customer: record.customer ?? "", values: { ...record.values } };
  pendingReuse = undefined;
  lookup = undefined;
  selectedSavedId = undefined;
  persist();
  const name = state.active.customer;
  return {
    text: `Copied ${name ? name + "’s" : "the"} measurements into a new draft. Say any measurement you want to change.`,
    speech: `${name} కొలతలను కొత్త డ్రాఫ్ట్‌లో పెట్టాను. మార్చాల్సిన కొలత చెప్పండి.`,
    hindi: `${name} के नाप नए ड्राफ़्ट में कॉपी हो गए। जो नाप बदलना है, उसे बोलें।`
  };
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
  document.documentElement.lang = lang;
  document.title = `Bolkar Fit · ${t("title")}`;
  document.querySelectorAll("[data-copy]").forEach(element => {
    element.textContent = t(element.dataset.copy);
  });
  document.querySelector(".language-switch").setAttribute("aria-label", t("language"));
  byId("language-label").textContent = t("language");
  document.querySelectorAll("[data-lang]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
  });
  input.placeholder = t("placeholder");
  const active = state.active;
  byId("customer").textContent = active?.customer || t("customer");
  const values = active?.values ?? {};
  const count = fields.filter(field => values[field.id] !== undefined).length;
  byId("badge").textContent = t(active?.savedAt ? "saved" : active ? "progress" : "empty");
  const total = fields.length;
  const progress = { en: `${count} of ${total} measurements`, te: `${total} కొలతల్లో ${count} నమోదు అయ్యాయి`, hi: `${total} में से ${count} नाप दर्ज` };
  byId("progress").textContent = progress[lang];
  byId("meter").setAttribute("aria-label", progress[lang]);
  byId("meter").value = count;
  byId("measurements").replaceChildren(...makeRows(values));
  const save = byId("save");
  save.hidden = !active || Boolean(active.savedAt) || count !== fields.length || active.pending?.type === "replace";
  save.textContent = t(active?.pending?.type === "save" ? "confirm" : "save");
  byId("sound").disabled = !canSpeak;
  byId("sound").textContent = t(canSpeak ? (state.sound ? "soundOn" : "soundOff") : "soundNone");
  byId("sound").setAttribute("aria-pressed", String(Boolean(canSpeak && state.sound)));
  renderHistory();
}

byId("new").addEventListener("click", () => {
  if (hasOfflineVoice) primePlayback();
  if (state.active && !state.active.savedAt) {
    const okay = window.confirm(t("discard"));
    if (!okay) return;
  }
  state.active = newFitting();
  lookup = undefined;
  selectedSavedId = undefined;
  pendingReuse = undefined;
  clearTimeout(autoSubmitTimer);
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
  clearTimeout(autoSubmitTimer);
  input.value = "";
  render();
  input.focus();
  say(reply);
  if (browseHistory) byId("history-panel").scrollIntoView({ block: "nearest" });
}

function submitTurn(transcript) {
  clearTimeout(autoSubmitTimer);
  if (!transcript.trim()) return;
  if (pendingReuse) {
    const record = pendingReuse;
    pendingReuse = undefined;
    const answer = fittingConfirmation(transcript);
    if (answer !== null) {
      showTurn(answer ? copySavedFitting(record) : localizedReply("reuseKept"));
      return;
    }
  }
  if (isFittingReuseCommand(transcript)) {
    showTurn(requestReuse(state.saved.find(record => record.id === selectedSavedId)));
    return;
  }
  const active = state.active;
  const found = lookupTurn(transcript);
  const reply = found ?? runTurn(active, transcript);
  if (!found) {
    if (active?.savedAt && !state.saved.some(fitting => fitting.id === active.id)) {
      state.saved.unshift(active);
      lookup = undefined;
      selectedSavedId = active.id;
    }
    persist();
  }
  showTurn(reply, Boolean(found));
}

byId("form").addEventListener("submit", event => {
  event.preventDefault();
  submitTurn(input.value);
});

function scheduleAutoSubmit(event) {
  clearTimeout(autoSubmitTimer);
  if (event.isComposing || !input.value.trim()) return;
  // Wait for the field to settle in case dictation arrives in several edits.
  autoSubmitTimer = setTimeout(() => submitTurn(input.value), 700);
}

input.addEventListener("input", scheduleAutoSubmit);
input.addEventListener("compositionend", scheduleAutoSubmit);

byId("save").addEventListener("click", () => {
  submitTurn(state.active?.pending?.type === "save" ? "yes" : "save");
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

lastReply = state.active?.pending?.reply;
render();
showReply(lastReply);
