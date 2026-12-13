const lookupPatterns = [
  /^(?:show(?: me)?|find|open|look up)\s+(?:the\s+)?(?:(?<latest>last|latest|most recent)\s+)?(?:(?<garment>blouse|shirt|pants?|trousers?)\s+)?fittings?\s+for\s+(?<name>.+)$/iu,
  /^(?:show(?: me)?|find|open|look up)\s+(?:that\s+)?(?<name>.+?)\s+(?:(?<latest>last|latest|most recent)\s+)?(?:(?<garment>blouse|shirt|pants?|trousers?)\s+)?fittings?$/iu,
  /^(?<name>.+?)\s+(?:(?<latest>చివరి)\s+)?(?:(?<garment>బ్లౌజ్|షర్టు|షర్ట్|చొక్కా|ప్యాంటు|ప్యాంట్)\s+)?(?:ఫిట్టింగ్|కొలతలు)\s+(?:చూపించు|చూపించండి)$/u,
  /^(?<name>.+?)\s+(?:की\s+|के\s+)?(?:(?<latest>पिछली)\s+)?(?:(?<garment>ब्लाउज़|ब्लाउज|शर्ट|पैंट|पतलून)\s+)?(?:फिटिंग|नाप)\s+(?:दिखाओ|दिखाइए)$/u
];

const choices = [
  ["one", "ఒకటి", "एक"], ["two", "రెండు", "दो"],
  ["three", "మూడు", "तीन"], ["four", "నాలుగు", "चार"], ["five", "ఐదు", "पाँच"]
];

function normalizeName(name) {
  return name.normalize("NFC").toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
}

export function fittingLookup(transcript) {
  const text = transcript.trim().replace(/[.!?।。]+$/u, "");
  for (const pattern of lookupPatterns) {
    const match = text.match(pattern);
    if (match) {
      const { name, garment, latest } = match.groups;
      const type = garment && (
        /^(?:pants?|trousers?|ప్యాంటు|ప్యాంట్|पैंट|पतलून)$/iu.test(garment) ? "pants" :
        /^(?:blouse|బ్లౌజ్|ब्लाउज़|ब्लाउज)$/iu.test(garment) ? "blouse" : "shirt"
      );
      return { name: name.trim().replace(/['’]s$/iu, ""), garment: type, latest: Boolean(latest) };
    }
  }
  return null;
}

export function isFittingReuseCommand(transcript) {
  if (/^(?:same measurements as last time|same as last time|గత సారి కొలతలు|पिछली बार वाला नाप)[.!।]*$/iu.test(transcript.trim())) return true;
  const text = transcript.normalize("NFC").trim().toLowerCase().replace(/[.!?।。]+$/u, "");
  return /^(?:use this fitting(?: for (?:a )?new (?:blouse|shirt|pants?|trousers?))?|use these measurements for (?:a )?new (?:blouse|shirt|pants?|trousers?)|reuse this fitting|copy this fitting|ఈ కొలతలు కొత్త (?:బ్లౌజ్|షర్టు|షర్ట్|ప్యాంటు|ప్యాంట్) కోసం వాడండి|ఈ ఫిట్టింగ్ మళ్ళీ వాడండి|ये नाप (?:नए ब्लाउज़|नए ब्लाउज|नई शर्ट|नई पैंट) के लिए इस्तेमाल करें|यह फिटिंग दोबारा इस्तेमाल करें)$/u.test(text);
}

export function fittingOption(transcript) {
  const match = transcript.trim().match(/^(?:option|ఎంపిక|विकल्प)\s+(.+?)[.!?।。]*$/iu);
  if (!match) return null;
  const value = match[1].toLowerCase()
    .replace(/[౦-౯]/gu, char => String(char.codePointAt(0) - 0xC66))
    .replace(/[०-९]/gu, char => String(char.codePointAt(0) - 0x966));
  if (/^\d+$/u.test(value)) return Number(value);
  const index = choices.findIndex(words => words.includes(value));
  return index < 0 ? 0 : index + 1;
}

export function findFittings(saved, name, garment) {
  const query = normalizeName(name);
  const normalized = saved.filter(record => record.customer &&
    (!garment || (record.garment ?? "blouse") === garment)).map(record => ({
    record,
    name: normalizeName(record.customer)
  }));
  const exact = normalized.filter(entry => entry.name === query);
  const matches = exact.length ? exact : normalized.filter(entry =>
    query && ` ${entry.name} `.includes(` ${query} `)
  );
  return matches.map(entry => entry.record)
    .sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
}

export function historyNeedsChoice(records, wantsLatest = false) {
  return records.length > 1 && (!wantsLatest ||
    new Set(records.map(record => normalizeName(record.customer))).size > 1);
}
