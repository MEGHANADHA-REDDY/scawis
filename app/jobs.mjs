const months = [
  ["january", "jan", "जनवरी", "జనవరి"], ["february", "feb", "फ़रवरी", "फरवरी", "ఫిబ్రవరి"],
  ["march", "mar", "मार्च", "మార్చి"], ["april", "apr", "अप्रैल", "ఏప్రిల్"],
  ["may", "मई", "మే"], ["june", "jun", "जून", "జూన్"],
  ["july", "jul", "जुलाई", "జూలై"], ["august", "aug", "अगस्त", "ఆగస్టు"],
  ["september", "sep", "सितंबर", "సెప్టెంబర్"], ["october", "oct", "अक्टूबर", "అక్టోబర్"],
  ["november", "nov", "नवंबर", "నవంబర్"], ["december", "dec", "दिसंबर", "డిసెంబర్"]
];
const ordinals = "first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth twenty-first twenty-second twenty-third twenty-fourth twenty-fifth twenty-sixth twenty-seventh twenty-eighth twenty-ninth thirtieth thirty-first".split(" ");

export function localDate(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, "0")).join("-");
}

function dateKey(year, month, day) {
  const date = new Date(year, month - 1, day);
  return year >= 1900 && date.getFullYear() === year && date.getMonth() === month - 1 &&
    date.getDate() === day ? localDate(date) : "";
}

function readDay(value) {
  if (!value) return 0;
  const ordinal = ordinals.indexOf(value.replace(/ /g, "-")) + 1;
  return ordinal || (/^\d{1,2}(?:st|nd|rd|th)?$/u.test(value) ? parseInt(value, 10) : 0);
}

export function readJobDate(input, today = new Date()) {
  const value = input.normalize("NFC").toLowerCase().trim()
    .replace(/[०-९౦-౯]/gu, digit => String(digit.codePointAt(0) - (digit >= "౦" ? 0xC66 : 0x966)))
    .replace(/^(?:on|by|the)\s+/u, "")
    .replace(/\s+of\s+/gu, " ")
    .replace(/\s*,\s*/gu, " ");
  if (["today", "आज", "ఈరోజు", "ఈ రోజు"].includes(value)) return localDate(today);
  if (["tomorrow", "రేపు"].includes(value)) {
    return localDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
  }
  const iso = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/u);
  if (iso) return dateKey(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const numeric = value.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?$/u);
  const words = value.split(/\s+/u);
  const monthIndex = words.findIndex(word => months.some(names => names.includes(word)));
  let month;
  let day;
  let year;
  if (numeric) {
    [, day, month, year] = numeric;
  } else if (monthIndex >= 0) {
    month = months.findIndex(names => names.includes(words[monthIndex])) + 1;
    year = /^\d{4}$/u.test(words.at(-1)) ? words.pop() : undefined;
    day = readDay(words.filter((_, index) => index !== monthIndex).join(" "));
  }
  if (!day || !month) return "";
  const currentYear = today.getFullYear();
  const first = dateKey(Number(year ?? currentYear), Number(month), Number(day));
  if (year || !first || first >= localDate(today)) return first;
  return dateKey(currentYear + 1, Number(month), Number(day));
}

const weekdays = [
  "sunday ఆదివారం रविवार", "monday సోమవారం सोमवार", "tuesday మంగళవారం मंगलवार",
  "wednesday బుధవారం बुधवार", "thursday గురువారం गुरुवार", "friday శుక్రవారం शुक्रवार", "saturday శనివారం शनिवार"
];
export function deadline(input, today = new Date()) {
  const value = input.trim().toLowerCase();
  const day = value.replace(/^(?:on |by |next |వచ్చే |अगले )/u, "");
  const index = weekdays.findIndex(names => names.split(" ").includes(day));
  if (index < 0) return readJobDate(day === "कल" ? "tomorrow" : day, today);
  const offset = (index - today.getDay() + 7) % 7 || 7;
  return localDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset));
}

export function parseJobSpeech(transcript, today) {
  const start = transcript.trim().match(/^(.*?)\b(?:due(?: date)?|delivery(?: due)?(?: date)?|deadline|pickup(?: date)?)\s*[:]?\s+/iu) ??
    transcript.trim().match(/^(.*?)\s*(?:తేదీ|డెలివరీ|डिलीवरी|డెడ్‌లైన్|तक चाहिए|डेडलाइन|तारीख)\s*[:]?\s+/u);
  if (!start) return null;
  const rest = transcript.trim().slice(start[0].length);
  const notesMarker = /(?:[.!?।,]\s*|\s+)(?:notes?|instructions?|గమనిక|సూచనలు|नोट|निर्देश)\s*[:]?\s+/iu;
  const separator = notesMarker.exec(rest) ?? /(?:[.!?।](?=\s|$)|,(?=\s+(?!\d{4}\b)))/u.exec(rest);
  const due = (separator ? rest.slice(0, separator.index) : rest).trim();
  return {
    title: start[1].replace(/^[\s,:.!?।]+|[\s,:.!?।]+$/gu, "").trim(),
    dueDate: deadline(due.replace(/^is\s+/iu, ""), today),
    notes: separator ? rest.slice(separator.index + separator[0].length).trim() : ""
  };
}

// Wispr may flatten a numbered list into a single line.
export function numberedJobPieces(text) {
  const parts = text.split(/(?:^|\s)\d{1,2}[.)]\s+(?=(?:an?\s+)?[a-z])/iu);
  if (parts.length < 3) return null;
  return parts.slice(1).map(part => {
    const parsed = parseJobSpeech(part);
    const description = (parsed?.title || part).replace(/[,\s]*(?:and\s+)?(?:the\s+)?$/iu, "");
    const [name, notes = ""] = description.split(/,?\s+(?:which\s+should\s+have|should\s+have|with)\s+/iu, 2);
    const title = name.replace(/^an?\s+/iu, "").replace(/\s+colou?r\s+/iu, " ").trim();
    return { title, notes: [notes, parsed?.notes].filter(Boolean).join(". "), dueDate: parsed?.dueDate || "" };
  });
}

export function makeJob(fitting, details) {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
    fittingId: fitting.id,
    customer: fitting.customer,
    garment: fitting.garment ?? "blouse",
    values: { ...fitting.values },
    quantity: fitting.quantity ?? 1,
    phone: fitting.phone ?? "",
    ...details,
    ready: false
  };
}
