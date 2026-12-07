const lookupPatterns = [
  /^(?:show(?: me)?|find|open|look up)\s+(?:the\s+)?(?:(last|latest|most recent)\s+)?(?:blouse\s+)?fittings?\s+for\s+(.+)$/iu,
  /^(?:show(?: me)?|find|open|look up)\s+(?:that\s+)?(.+?)\s+(?:(?:last|latest|most recent)\s+)?(?:blouse\s+)?fittings?$/iu,
  /^(.+?)\s+(?:చివరి\s+)?(?:ఫిట్టింగ్|కొలతలు)\s+(?:చూపించు|చూపించండి)$/u,
  /^(.+?)\s+(?:की\s+|के\s+)?(?:पिछली\s+)?(?:फिटिंग|नाप)\s+(?:दिखाओ|दिखाइए)$/u
];

const choices = [
  ["one", "ఒకటి", "एक"], ["two", "రెండు", "दो"],
  ["three", "మూడు", "तीन"], ["four", "నాలుగు", "चार"], ["five", "ఐదు", "पाँच"]
];

function normalizeName(name) {
  return name.normalize("NFC").toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
}

export function fittingLookupName(transcript) {
  const text = transcript.trim().replace(/[.!?।。]+$/u, "");
  for (const [index, pattern] of lookupPatterns.entries()) {
    const match = text.match(pattern);
    if (match) return (index === 0 ? match[2] : match[1]).trim().replace(/['’]s$/iu, "");
  }
  return null;
}

export function fittingLookupWantsLatest(transcript) {
  const text = transcript.trim().replace(/[.!?।。]+$/u, "");
  return Boolean(lookupPatterns[0].exec(text)?.[1]) ||
    /\s(?:last|latest|most recent)\s+(?:blouse\s+)?fittings?$/iu.test(text) ||
    /\sచివరి\s+(?:ఫిట్టింగ్|కొలతలు)\s/u.test(text) ||
    /\sपिछली\s+(?:फिटिंग|नाप)\s/u.test(text);
}

export function isFittingReuseCommand(transcript) {
  const text = transcript.normalize("NFC").trim().toLowerCase().replace(/[.!?।。]+$/u, "");
  return /^(?:use this fitting(?: for (?:a )?new blouse)?|use these measurements for (?:a )?new blouse|reuse this fitting|copy this fitting|ఈ కొలతలు కొత్త బ్లౌజ్ కోసం వాడండి|ఈ ఫిట్టింగ్ మళ్ళీ వాడండి|ये नाप नए ब्लाउज़ के लिए इस्तेमाल करें|ये नाप नए ब्लाउज के लिए इस्तेमाल करें|यह फिटिंग दोबारा इस्तेमाल करें)$/u.test(text);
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

export function findFittings(saved, name) {
  const query = normalizeName(name);
  const normalized = saved.filter(record => record.customer).map(record => ({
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
