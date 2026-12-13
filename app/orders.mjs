// Voice commands for orders with more than one piece or person:
//   "Three shirts, same measurements"  -> quantity on the current fitting
//   "Now pants" / "Now two pants"      -> next garment for the same customer
//   "Next customer, Priya"             -> start a fitting for someone else
// Each pattern must match the whole utterance, so measurement phrases such as
// "shirt length thirty" are never mistaken for a command.
import { fieldsFor } from "./fitting.mjs";

const numberWords = [
  ["1", "one", "ek", "ఒకటి", "ఒక", "ఒక్క", "एक"],
  ["2", "two", "do", "రెండు", "दो"],
  ["3", "three", "teen", "tin", "మూడు", "तीन"],
  ["4", "four", "char", "chaar", "నాలుగు", "चार"],
  ["5", "five", "paanch", "panch", "ఐదు", "అయిదు", "पांच", "पाँच"],
  ["6", "six", "chhe", "chhah", "ఆరు", "छह", "छः"],
  ["7", "seven", "saat", "ఏడు", "सात"],
  ["8", "eight", "aath", "ఎనిమిది", "आठ"],
  ["9", "nine", "nau", "తొమ్మిది", "नौ"],
  ["10", "ten", "das", "పది", "दस"]
];
const numbers = new Map(numberWords.flatMap((words, index) => words.map(word => [word, index + 1])));

const garmentWords = {
  shirt: ["shirts", "shirt", "షర్టులు", "షర్ట్లు", "షర్ట్స్", "షర్టు", "షర్ట్", "చొక్కాలు", "చొక్కా", "शर्टें", "शर्ट्स", "शर्ट", "कमीज़ें", "कमीजें", "कमीज़", "कमीज"],
  pants: ["trousers", "trouser", "pants", "pant", "ప్యాంట్లు", "ప్యాంటులు", "ప్యాంటు", "ప్యాంట్", "పాంట్లు", "పాంటు", "पैंटें", "पैंट्स", "पैंट", "पतलून"],
  blouse: ["blouses", "blouse", "బ్లౌజులు", "బ్లౌజ్లు", "బ్లౌజు", "బ్లౌజ్", "జాకెట్లు", "జాకెట్", "ब्लाउज़ें", "ब्लाउजें", "ब्लाउज़", "ब्लाउज"]
};
const garmentOf = new Map(Object.entries(garmentWords).flatMap(([garment, words]) => words.map(word => [word, garment])));

// Words that may surround a command without changing it ("now pants measurements please").
const filler = [
  "same", "measurements", "measurement", "measure", "with", "the", "please", "too", "also", "as", "well",
  "for", "him", "her", "them", "pieces", "piece", "of", "pairs", "pair",
  "ఒకే", "అవే", "కొలతలు", "కొలతలతో", "కొలత", "కూడా", "కావాలి", "తీసుకోండి", "తీసుకుందాం", "చేద్దాం", "ముక్కలు", "జతలు", "జతల", "జత",
  "एक", "ही", "उसी", "वही", "नाप", "में", "से", "का", "के", "की", "भी", "लो", "लें", "बनाना", "बनाओ", "है", "चाहिए", "पीस", "जोड़ी", "naap"
];
const cues = ["and now", "now", "next", "then", "also", "plus", "add", "another", "one more",
  "ఇప్పుడు", "తర్వాత", "తరువాత", "ఇంకో", "ఇంకా", "अब", "फिर", "और", "एक और", "ab", "phir"];

const escape = word => word.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
const alternation = words => [...words].sort((a, b) => b.length - a.length).map(escape).join("|");
const NUM = `(${alternation(numbers.keys())})`;
const GARMENT = `(${alternation(garmentOf.keys())})`;
const FILL = `(?:\\s+(?:${alternation(filler)}))*`;
const CUE = `(?:${alternation(cues)})`;
const PIECES = "(?:pieces|piece|pcs|ముక్కలు|పీసులు|పీస్|पीस)";

const nextGarment = [
  new RegExp(`^${CUE}(?:\\s+(?:a|an))?(?:\\s+${NUM})?${FILL}\\s+${GARMENT}${FILL}$`, "iu"),
  new RegExp(`^(?:${NUM}\\s+)?${GARMENT}\\s+(?:next|now|ఇప్పుడు|अब)${FILL}$`, "iu")
];
const quantity = [
  new RegExp(`^(?:make\\s+it\\s+)?${NUM}${FILL}\\s+${GARMENT}${FILL}$`, "iu"),
  new RegExp(`^(?:make\\s+it\\s+)?${NUM}\\s+${PIECES}${FILL}$`, "iu")
];
const nextCustomer = [
  /^(?:next|new|another)\s+(?:customer|client|person)(?:\s+(?:is|name|named|called))*(?:\s+(.+))?$/iu,
  /^(?:తర్వాతి|తరువాతి|తర్వాత|కొత్త|ఇంకో)\s+(?:కస్టమర్|కష్టమర్|వ్యక్తి)(?:\s+పేరు)?(?:\s+(.+))?$/u,
  /^(?:अगला|अगली|अगले|नया|नई|दूसरा|दूसरी|agla|agli|naya)\s+(?:ग्राहक|कस्टमर|grahak|customer)(?:\s+(?:का\s+नाम|नाम|ka\s+naam|naam))?(?:\s+(.+))?$/iu
];

function normalize(text) {
  return text.normalize("NFC")
    .replace(/[‌‍]/gu, "")
    .replace(/[౦-౯]/gu, char => String(char.codePointAt(0) - 0xC66))
    .replace(/[०-९]/gu, char => String(char.codePointAt(0) - 0x966))
    .replace(/[.,!?।;:"“”'’]+/gu, " ")
    .replace(/\s[\p{Pd}−]+(?=\s|$)/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

const count = word => word ? numbers.get(word.toLowerCase()) : undefined;
const garment = word => garmentOf.get(word.toLowerCase());

// Match a fresh batch, never add the old fitting's quantity to it.
const batch = new RegExp("^(?:(?:i want|client wants|customer wants|add|make|another|ఇంకా)\\s+)?" +
  NUM + "\\s+(?:(more|extra|additional|और)\\s+)?" + GARMENT + "(?=$|[\\s,:.-])(.*)$", "iu");

export function parseBatch(title) {
  const match = batch.exec(title.trim().replace(/[.!।]+$/u,""));
  if (!match) return null;
  const quantity = count(match[1]);
  const labels = match[4].replace(/^[\s,.:–—-]+|[\s,.:]+$/gu,"")
    .replace(/^(?:in|colou?rs?)\s+/iu,"")
    .split(/\s*(?:[,;&]|\band\b|మరియు|और)\s*/iu)
    .map(s => s.trim().replace(/^(?:one|1|एक|ఒక)\s+/iu,"").replace(/\bvoilet\b/iu,"violet"))
    .filter(Boolean);
  if (!match[2] && !labels.length) return null;
  // "red blue and green" for three pieces: split the run-together colours.
  const words = labels.flatMap(label => label.split(/\s+/u));
  if (labels.length > 1 && labels.length !== quantity && words.length === quantity) labels.splice(0, labels.length, ...words);
  if (labels.some(s => /\d|\b(?:measurements?|price|advance|waist|chest|sleeve|length|phone)\b/iu.test(s))) return null;
  return { garment: garment(match[3]), quantity, labels };
}

export function parseOrderCommand(transcript) {
  const text = normalize(transcript);
  if (!text) return null;
  for (const pattern of nextCustomer) {
    const match = text.match(pattern);
    if (match) {
      const name = (match[1] ?? "").replace(/\s+(?:है|hai|అండి)$/iu, "").trim();
      return { type: "customer", name };
    }
  }
  for (const pattern of nextGarment) {
    const match = text.match(pattern);
    if (match) return { type: "garment", garment: garment(match[2]), quantity: count(match[1]) };
  }
  const piece = text.match(quantity[0]);
  if (piece) return { type: "quantity", garment: garment(piece[2]), quantity: count(piece[1]) };
  const pieces = text.match(quantity[1]);
  if (pieces) return { type: "quantity", garment: undefined, quantity: count(pieces[1]) };
  return null;
}

// Measurements that mean the same thing on both garments (waist, chest, shoulder, sleeve).
// "length" is left out: a shirt length is not a blouse length.
export function sharedMeasurements(from, to, values) {
  if (from === to) return fieldsFor(to).filter(field => values[field.id] !== undefined);
  const source = new Set(fieldsFor(from).map(field => field.id));
  return fieldsFor(to).filter(field => field.id !== "length" && source.has(field.id) && values[field.id] !== undefined);
}

export const garmentNames = {
  blouse: { one: ["blouse", "బ్లౌజ్", "ब्लाउज़"], many: ["blouses", "బ్లౌజులు", "ब्लाउज़"] },
  shirt: { one: ["shirt", "షర్టు", "शर्ट"], many: ["shirts", "షర్టులు", "शर्ट"] },
  pants: { one: ["pants", "ప్యాంటు", "पैंट"], many: ["pants", "ప్యాంట్లు", "पैंट"] }
};

// ---------- customer phone number ----------
// "Phone 98480 12345", "mobile number 9848012345", "ఫోన్ నంబర్ ...", "फ़ोन नंबर ...".
// The phone part can follow other speech: "Customer name Ravi, phone 98480 12345".
const phoneCue = /(?:^|[\s,.;।])((?:phone|mobile|contact|cell|whatsapp|ఫోన్|ఫోను|మొబైల్|వాట్సాప్|फ़ोन|फोन|मोबाइल|व्हाट्सएप)(?:\s*(?:number|no|నంబర్|నెంబర్|నంబరు|नंबर|नम्बर))?(?:\s+(?:is|ka|का|(?:v?[ou]?ch+h?e[sy]i|vach+h?e[sy]i)|వచ్చేసి|వచ్చేసీ|ఒచ్చేసి|ఓచ్చేసి))?[\s,:–-]*)([+\d०-९౦-౯][\d०-९౦-౯\s\-–]{0,20}[\d०-९౦-౯])(?=$|[\s,.;!?।])/iu;

export function normalizePhone(text) {
  let digits = String(text ?? "")
    .replace(/[౦-౯]/gu, char => String(char.codePointAt(0) - 0xC66))
    .replace(/[०-९]/gu, char => String(char.codePointAt(0) - 0x966))
    .replace(/\D/gu, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/u.test(digits) ? digits : "";
}

export const formatPhone = phone => phone ? `${phone.slice(0, 5)} ${phone.slice(5)}` : "";

// Returns { phone, raw, rest } when the utterance ends with a phone number, otherwise null.
export function readPhone(transcript) {
  const text = transcript.normalize("NFC").trim();
  const match = text.match(phoneCue);
  if (!match) return null;
  return {
    phone: normalizePhone(match[2]),
    raw: match[2].trim(),
    rest: [text.slice(0, match.index), text.slice(match.index + match[0].length)].map(part => part.replace(/^[\s,.;:!?।]+|[\s,.;:!?।]+$/gu, "")).filter(Boolean).join(", ")
  };
}

// Link that opens WhatsApp with the message typed; the tailor still taps Send.
export function whatsappLink(phone, message) {
  return `https://wa.me/91${phone}?text=${encodeURIComponent(message)}`;
}
