const lookupPatterns = [
  /^(?:show(?: me)?|find|open|look up)\s+(?:the\s+)?(?:(last|latest|most recent)\s+)?(?:(?<garment>blouse|shirt)\s+)?fittings?\s+for\s+(?<name>.+)$/iu,
  /^(?:show(?: me)?|find|open|look up)\s+(?:that\s+)?(?<name>.+?)\s+(?:(?:last|latest|most recent)\s+)?(?:(?<garment>blouse|shirt)\s+)?fittings?$/iu,
  /^(?<name>.+?)\s+(?:చివరి\s+)?(?:(?<garment>బ్లౌజ్|షర్టు|షర్ట్|చొక్కా)\s+)?(?:ఫిట్టింగ్|కొలతలు)\s+(?:చూపించు|చూపించండి)$/u,
  /^(?<name>.+?)\s+(?:की\s+|के\s+)?(?:पिछली\s+)?(?:(?<garment>ब्लाउज़|ब्लाउज|शर्ट)\s+)?(?:फिटिंग|नाप)\s+(?:दिखाओ|दिखाइए)$/u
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
      const { name, garment } = match.groups;
      const type = garment && (/^(?:blouse|బ్లౌజ్|ब्लाउज़|ब्लाउज)$/iu.test(garment) ? "blouse" : "shirt");
      return { name: name.trim().replace(/['’]s$/iu, ""), garment: type };
    }
  }
  return null;
}

export function fittingLookupWantsLatest(transcript) {
  const text = transcript.trim().replace(/[.!?।。]+$/u, "");
  return Boolean(lookupPatterns[0].exec(text)?.[1]) ||
    /\s(?:last|latest|most recent)\s+(?:(?:blouse|shirt)\s+)?fittings?$/iu.test(text) ||
    /\sచివరి\s+(?:(?:బ్లౌజ్|షర్టు|షర్ట్|చొక్కా)\s+)?(?:ఫిట్టింగ్|కొలతలు)\s/u.test(text) ||
    /\sपिछली\s+(?:(?:ब्लाउज़|ब्लाउज|शर्ट)\s+)?(?:फिटिंग|नाप)\s/u.test(text);
}

export function isFittingReuseCommand(transcript) {
  const text = transcript.normalize("NFC").trim().toLowerCase().replace(/[.!?।。]+$/u, "");
  return /^(?:use this fitting(?: for (?:a )?new (?:blouse|shirt))?|use these measurements for (?:a )?new (?:blouse|shirt)|reuse this fitting|copy this fitting|ఈ కొలతలు కొత్త (?:బ్లౌజ్|షర్టు|షర్ట్) కోసం వాడండి|ఈ ఫిట్టింగ్ మళ్ళీ వాడండి|ये नाप (?:नए ब्लाउज़|नए ब्लाउज|नई शर्ट) के लिए इस्तेमाल करें|यह फिटिंग दोबारा इस्तेमाल करें)$/u.test(text);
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
