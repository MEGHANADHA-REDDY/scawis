export const fields = [
  { id: "shoulder", label: "Shoulder", speech: "शोल्डर", aliases: ["shoulder", "kandha", "kandhe", "कंधा", "कंधे", "शोल्डर"] },
  { id: "bust", label: "Bust", speech: "बस्ट", aliases: ["bust", "chest", "seena", "chaati", "chhati", "बस्ट", "चेस्ट", "सीना", "छाती"] },
  { id: "waist", label: "Waist", speech: "कमर", aliases: ["waist", "kamar", "वेस्ट", "कमर"] },
  {
    id: "sleeve", label: "Sleeve length", speech: "स्लीव",
    aliases: [
      "sleeve length", "sleeve", "seelve", "baaju", "स्लीव", "बाजू",
      ...["baaju", "baazu", "baju", "bazu"].flatMap(arm =>
        ["lambai", "lambayi", "lambaai"].map(length => `${arm} ki ${length}`)
      ),
      ...["बाजू", "बाज़ू", "बाजु", "बाज़ु", "बाँह", "बांह"].flatMap(arm =>
        ["लंबाई", "लम्बाई", "लंबायी", "लम्बायी"].map(length => `${arm} की ${length}`)
      )
    ]
  },
  { id: "length", label: "Blouse length", speech: "ब्लाउज़ की लंबाई", aliases: ["blouse length", "blouse ki lambai", "ब्लाउज की लंबाई", "ब्लाउज़ की लंबाई", "ब्लाउज लेंथ", "ब्लाउज़ लेंथ"] }
];

const english = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const teluguFields = [
  ["భుజం", "భుజము", "భుజాల వెడల్పు", "షోల్డర్", "షోల్డరు", "షోల్డర్స్", "bhujam"],
  ["ఛాతీ", "ఛాతి", "చాతి", "చాతీ", "చెస్ట్", "బస్ట్", "chaati"],
  ["నడుము", "వెయిస్ట్", "వైస్ట్", "వేస్ట్", "nadumu"],
  ["చేతి పొడవు", "చేయి పొడవు", "స్లీవ్ పొడవు", "స్లీవ్", "sleeve podavu"],
  ["బ్లౌజ్ పొడవు", "బ్లౌజు పొడవు", "జాకెట్ పొడవు", "బ్లౌజ్ లెంగ్త్", "blouse podavu"]
];
fields.forEach((field, index) => {
  field.speech = teluguFields[index][0];
  field.hindi = ["कंधा", "छाती", "कमर", "बाजू की लंबाई", "ब्लाउज़ की लंबाई"][index];
  field.aliases.push(field.hindi);
  field.aliases.push(...teluguFields[index]);
});
const [shoulder, bust, waist, sleeve] = fields;
const shirtFields = [
  { id: "neck", label: "Neck", speech: "మెడ", hindi: "गला", aliases: ["neck", "collar", "neck size", "మెడ", "కాలర్", "गला", "गर्दन", "कॉलर", "gala", "gardan"] },
  shoulder,
  { ...bust, label: "Chest" },
  waist,
  sleeve,
  { id: "length", label: "Shirt length", speech: "షర్టు పొడవు", hindi: "शर्ट की लंबाई", aliases: ["shirt length", "shirt ki lambai", "shirt ki lambayi", "షర్టు పొడవు", "షర్ట్ పొడవు", "చొక్కా పొడవు", "शर्ट की लंबाई", "शर्ट की लम्बाई", "कमीज़ की लंबाई", "कमीज की लंबाई"] },
  { id: "cuff", label: "Cuff", speech: "కఫ్", hindi: "कफ़", aliases: ["cuff", "cuffs", "wrist", "cuff size", "కఫ్", "మణికట్టు", "कफ़", "कफ", "कलाई", "kalai"] }
];
const pantsFields = [
  waist,
  { id: "seat", label: "Hip / seat", speech: "హిప్", hindi: "हिप", aliases: ["hip", "hips", "seat", "hip size", "హిప్", "హిప్స్", "పిరుదులు", "हिप", "हिप्स", "कूल्हा", "कूल्हे", "koolhe"] },
  { id: "thigh", label: "Thigh", speech: "తొడ", hindi: "जांघ", aliases: ["thigh", "thigh size", "తొడ", "थाई", "जांघ", "जाँघ", "jaangh"] },
  { id: "inseam", label: "Inside leg", speech: "లోపలి పొడవు", hindi: "अंदर की लंबाई", aliases: ["inside leg length", "inside leg", "inner leg", "inside length", "inseam", "in seam", "లోపలి పొడవు", "లోపలి కాలు పొడవు", "अंदर की लंबाई", "अन्दर की लंबाई", "अंदर की लम्बाई", "इनसीम", "andar ki lambai"] },
  { id: "outseam", label: "Outside leg", speech: "బయటి పొడవు", hindi: "बाहर की लंबाई", aliases: ["outside leg length", "outside leg", "outer leg", "outside length", "outseam", "out seam", "pant length", "pants length", "trouser length", "బయటి పొడవు", "బయటి కాలు పొడవు", "ప్యాంటు పొడవు", "ప్యాంట్ పొడవు", "बाहर की लंबाई", "बाहर की लम्बाई", "पैंट की लंबाई", "आउटसीम", "bahar ki lambai"] },
  { id: "opening", label: "Leg opening", speech: "కింది వెడల్పు", hindi: "मोहरी", aliases: ["leg opening", "bottom opening", "ankle opening", "opening", "bottom", "కింది వెడల్పు", "కింద వెడల్పు", "బాటమ్", "मोहरी", "मोरी", "बॉटम", "mohri", "mori"] }
];
const garmentFields = { blouse: fields, shirt: shirtFields, pants: pantsFields };

export function fieldsFor(garment) {
  return Object.hasOwn(garmentFields, garment) ? garmentFields[garment] : fields;
}
const teluguNumbers = "ఒకటి రెండు మూడు నాలుగు ఐదు ఆరు ఏడు ఎనిమిది తొమ్మిది పది పదకొండు పన్నెండు పదమూడు పద్నాలుగు పదిహేను పదహారు పదిహేడు పద్దెనిమిది పంతొమ్మిది ఇరవై ఇరవైఒకటి ఇరవైరెండు ఇరవైమూడు ఇరవైనాలుగు ఇరవైఐదు ఇరవైఆరు ఇరవైఏడు ఇరవైఎనిమిది ఇరవైతొమ్మిది ముప్పై ముప్పైఒకటి ముప్పైరెండు ముప్పైమూడు ముప్పైనాలుగు ముప్పైఐదు ముప్పైఆరు ముప్పైఏడు ముప్పైఎనిమిది ముప్పైతొమ్మిది నలభై నలభైఒకటి నలభైరెండు నలభైమూడు నలభైనాలుగు నలభైఐదు నలభైఆరు నలభైఏడు నలభైఎనిమిది నలభైతొమ్మిది యాభై".split(" ");
const hindi = [
  ["ek", "एक"], ["do", "दो"], ["teen", "tin", "तीन"], ["char", "chaar", "चार"],
  ["paanch", "panch", "पांच", "पाँच"], ["chhe", "chhah", "छह", "छः"],
  ["saat", "सात"], ["aath", "आठ"], ["nau", "nav", "नौ"], ["das", "dus", "दस"],
  ["gyarah", "gyaarah", "ग्यारह"], ["barah", "baarah", "बारह"],
  ["terah", "तेरह"], ["chaudah", "choudah", "चौदह"],
  ["pandrah", "पंद्रह", "पन्द्रह"], ["solah", "सोलह"], ["satrah", "सत्रह"],
  ["atharah", "अठारह"], ["unnees", "unnis", "उन्नीस"], ["bees", "बीस"],
  ["ikkees", "इक्कीस"], ["baais", "बाईस"], ["teis", "तेईस"],
  ["chaubees", "चौबीस"], ["pachis", "pachees", "पच्चीस"], ["chhabbees", "छब्बीस"],
  ["sattais", "सत्ताईस"], ["atthais", "अट्ठाईस"], ["untees", "उनतीस"],
  ["tees", "तीस"], ["ikattis", "इकतीस"], ["battees", "बत्तीस"],
  ["taintees", "तैंतीस"], ["chauntees", "चौंतीस"], ["paintees", "पैंतीस"],
  ["chhattees", "chhattis", "छत्तीस"], ["saintees", "सैंतीस"], ["adtees", "अड़तीस"],
  ["untalees", "उनतालीस"], ["chalees", "chalis", "चालीस"],
  ["iktalees", "इकतालीस"], ["bayalees", "बयालीस"], ["taintalees", "तैंतालीस"],
  ["chawalees", "चवालीस"], ["paintalees", "पैंतालीस"], ["chhiyalees", "छियालीस"],
  ["saintalees", "सैंतालीस"], ["adtalees", "अड़तालीस"], ["unchaas", "उनचास"],
  ["pachaas", "pachas", "पचास"]
];
const numbers = new Map();
for (const [i, word] of "zero okati rendu moodu nalugu aidu aaru edu enimidi tommidi padi".split(" ").entries()) numbers.set(word, i);
for (const [word, value] of Object.entries({ padnalugu:14, padnalugunnara:14.5, muppai:30, muppayi:30, iravai:20, nalabhai:40, seventy:70, eighty:80, ninety:90 })) numbers.set(word, value);
teluguNumbers.forEach((word, index) => numbers.set(word, index + 1));
for (const [word, value] of [
  ["పధ్నాలుగు", 14], ["పదనాలుగు", 14], ["పద్దెనిమిది", 18], ["తొమ్మిదిన్నర", 9.5],
  ["పద్నాలుగున్నర", 14.5], ["పధ్నాలుగున్నర", 14.5], ["పదిన్నర", 10.5],
  ["పదైదు", 15], ["పదియైదు", 15], ["పదారు", 16], ["ముప్పయి", 30],
  ["ముప్పయారు", 36], ["ముప్పయ్యారు", 36],
  ["తొమ్మిదీ", 9], ["పద్నాలుగూ", 14], ["పద్నాలుగునర", 14.5]
]) numbers.set(word, value);
english.forEach((word, index) => numbers.set(word, index + 1));
hindi.forEach((words, index) => words.forEach(word => numbers.set(word, index + 1)));
const tens = new Map([["twenty", 20], ["thirty", 30], ["forty", 40], ["fifty", 50], ["sixty", 60]]);
for (const [word, number] of tens) numbers.set(word, number);
const fractions = new Map([
  ["saade", .5], ["sadhe", .5], ["साढ़े", .5], ["साढ़े", .5],
  ["sawa", .25], ["sava", .25], ["सवा", .25],
  ["paune", -.25], ["पौने", -.25]
]);
const halves = new Set(["half", "aadha", "adha", "आधा"]);
const joins = new Set(["and", "aur", "और", "a"]);
for (const word of ["అర", "అరఁ", "సగం", "న్నర"]) halves.add(word);
joins.add("మరియు");
const otherUnits = new Set(["cm", "centimeter", "centimeters", "centimetre", "centimetres", "सेंटीमीटर", "सेमी", "mm", "मीटर", "meter", "metre"]);
const yes = new Set(["haan", "ha", "han", "हां", "हाँ", "yes", "ji haan", "जी हाँ", "जी हां", "haan ji", "han ji", "हाँ जी", "हां जी", "haan save kar do", "हाँ सेव कर दो", "yes save it"]);
const no = new Set(["nahi", "nahin", "nai", "नहीं", "नही", "no", "cancel", "रद्द"]);
const finish = new Set(["ho gaya", "hogaya", "हो गया", "done", "finish", "save", "सेव", "save fitting", "save kar do", "सेव कर दो", "ho gaya save kar do", "हो गया सेव कर दो"]);
for (const phrase of ["save measurements", "save the measurements", "save the fitting", "save my measurements", "కొలతలు సేవ్ చేయండి", "కొలతలు సేవ్ చెయ్", "కొలతలు సేవ్ చేయి", "ఫిట్టింగ్ సేవ్ చేయండి", "नाप सेव करो", "फिटिंग सेव करो"]) finish.add(phrase);
const saveConfirmation = /^(?:save|సేవ్|సేవు)\s+(?:chey+u*|cheyyandi|చెయ్|చేయ్|చెయ్యి|చేయి|చేయు|చెయ్యు|చేయండి|చెయ్యండి)$/iu;
const finishAtEnd = /(?:^|[\s,;])(?:అయిపోయింది|పూర్తయింది|పూర్తి అయింది|ayipoyindi|हो गया|ho gaya|done)[.!?।\s]*$/iu;
for (const word of ["అవును", "సరే", "సేవ్ చేయండి", "avunu", "sare"]) yes.add(word);
for (const word of ["కాదు", "వద్దు", "kaadu", "vaddu"]) no.add(word);
for (const word of ["అయిపోయింది", "పూర్తయింది", "పూర్తి అయింది", "సేవ్", "సేవ్ చేయండి", "ayipoyindi"]) finish.add(word);
for (const word of ["సెం", "సెమీ", "సెంటీమీటర్", "సెంటీమీటర్లు", "మిల్లీమీటర్లు"]) otherUnits.add(word);

function normalize(text) {
  return text.normalize("NFC").toLowerCase()
    .replace(/([\p{L}\p{M}])(?:అంగుళాలు|ఇంచులు)(?=$|[^\p{L}\p{M}])/gu, "$1 ")
    .replace(/[౦-౯]/gu, char => String(char.codePointAt(0) - 0xC66))
    .replace(/[०-९]/gu, char => String(char.codePointAt(0) - 0x966))
    .replace(/([\p{L}\p{M}])-(?=[\p{L}\p{M}])/gu, "$1 ")
    .replace(/[–—]/gu, " ");
}

function tokenize(text) {
  return normalize(text).match(/-?\d+(?:\.\d+)?|[\p{L}\p{M}]+/gu) ?? [];
}

export function fittingConfirmation(transcript) {
  const command = tokenize(transcript).join(" ");
  if (yes.has(command) && !/(?:save|సేవ్|सेव)/u.test(command)) return true;
  if (no.has(command)) return false;
  return null;
}

function measurementTokens(text) {
  if (/[¼½¾/]/u.test(text)) text = text.replace(/(\d+)\s*(¼|½|¾|[13]\s*\/\s*4|1\s*\/\s*2)/gu, (_, n, f) =>
    String(Number(n) + (/[¾3]/u.test(f) ? .75 : /[½2]/u.test(f) ? .5 : .25)));
  return normalize(text).match(/-?\d+(?:\.\d+)?|[\p{L}\p{M}]+|[.,!?;।。\n]/gu) ?? [];
}

const aliasesByGarment = Object.fromEntries(Object.keys(garmentFields).map(garment => [
  garment,
  fieldsFor(garment).flatMap(field =>
    field.aliases.map(alias => ({ field, words: tokenize(alias) }))
  ).sort((a, b) => b.words.length - a.words.length)
]));
const aliasesFor = garment => Object.hasOwn(aliasesByGarment, garment) ? aliasesByGarment[garment] : aliasesByGarment.blouse;

function readWhole(words, index) {
  const word = words[index];
  if (word === undefined) return null;
  if (/^-?\d/u.test(word)) return { value: Number(word), end: index + 1 };
  if (!numbers.has(word)) return null;
  const base = numbers.get(word);
  const ones = english.indexOf(words[index + 1]) + 1;
  const teluguOnes = teluguNumbers.indexOf(words[index + 1]) + 1;
  const suffix = tens.has(word) ? ones : ["ఇరవై", "ముప్పై", "ముప్పయి", "నలభై", "యాభై"].includes(word) ? teluguOnes : 0;
  if (suffix > 0 && suffix < 10) {
    return { value: base + suffix, end: index + 2 };
  }
  return { value: base, end: index + 1 };
}

function readNumber(words, index) {
  const word = words[index];
  if ((word === "do" && words[index - 1] === "kar") ||
      (word === "दो" && words[index - 1] === "कर")) return null;
  const fraction = fractions.get(word);
  const whole = readWhole(words, index + Number(fraction !== undefined));
  if (!whole) return null;
  if (fraction === undefined) {
    let suffix = whole.end;
    while (joins.has(words[suffix])) suffix += 1;
    if (["quarter", "పావు", "paavu"].includes(words[suffix])) return { value: whole.value + .25, end: suffix + 1 };
    if (words[suffix] === "ముప్పావు") return { value: whole.value + .75, end: suffix + 1 };
    if (words[suffix] === "three" && ["quarters", "fourths"].includes(words[suffix+1])) return { value: whole.value + .75, end: suffix + 2 };
    if (halves.has(words[suffix])) {
      return { value: whole.value + .5, end: suffix + 1 };
    }
  }
  return { value: whole.value + (fraction ?? 0), end: whole.end };
}

const clauseBreaks = new Set([".", ",", "!", "?", ";", "।", "。", "\n"]);
const fieldConnectors = new Set([
  "is", "was", "at", "of", "to", "measure", "measures", "measurement", "should", "be",
  "को", "का", "की", "नाप", "है", "था", "थी", "కొలత", "కు"
]);
const inchUnits = new Set(["in", "inch", "inches", "इंच", "అంగుళాలు", "అంగుళం", "ఇంచులు", "ఇంచ్"]);
const alternatives = new Set(["or", "या", "లేదా"]);
const unrelatedUnits = new Set(["minute", "minutes", "second", "seconds", "day", "days", "times", "बार", "मिनट", "నిమిషాలు"]);
const correctionPatterns = [
  ["kaadu"], ["kadu"], ["nahi"],
  ["actually"], ["sorry"], ["rather"], ["make", "it"], ["change", "it", "to"], ["no", "make", "it"],
  ["i", "mean"], ["instead", "use"], ["use"], ["नहीं"], ["असल", "में"], ["नहीं", "इसे"],
  ["కాదు"], ["అసలు"], ["బదులుగా"], ["no"]
];
const historyCue = /(?:^| )(?:last time|previously|old measurement|earlier|पिछली बार|पहले|పోయినసారి|పోయిన సారి|గతసారి|గత సారి)(?: |$)/u;
const questionCue = /^(?:was|is|did|what|would|could|क्या)(?: |$)/u;

function matchesAt(words, phrase, index) {
  return phrase.every((word, offset) => words[index + offset] === word);
}

function readMeasurement({ words, before = [] }) {
  let index = 0;
  while (fieldConnectors.has(words[index])) index += 1;
  const first = readNumber(words, index);
  if (!first || unrelatedUnits.has(words[first.end])) {
    return { values: [], wrongUnit: false, corrected: false };
  }

  const values = [first.value];
  let wrongUnit = otherUnits.has(words[first.end]);
  let corrected = false;
  const immediateEnd = first.end + Number(inchUnits.has(words[first.end]) || wrongUnit);
  const historical = historyCue.test([...before, ...words.slice(immediateEnd, immediateEnd + 3)].join(" "));
  const question = questionCue.test(before.join(" ")) && words[immediateEnd] === "?";
  index = immediateEnd;
  while (index < words.length) {
    const separator = words[index];
    while (clauseBreaks.has(words[index])) index += 1;
    const correction = correctionPatterns.find(phrase => matchesAt(words, phrase, index));
    const alternative = alternatives.has(words[index]);
    if (!correction && !alternative && clauseBreaks.has(separator) && separator !== ",") break;
    let start = index + (correction?.length ?? Number(alternative));
    if (correction) {
      while (clauseBreaks.has(words[start])) start++;
      if (matchesAt(words, ["make","it"], start)) start += 2;
    }
    const next = readNumber(words, start);
    if (!next || unrelatedUnits.has(words[next.end])) {
      if (correction || alternative) values.length = 0;
      break;
    }
    const nextWrongUnit = otherUnits.has(words[next.end]);
    if (correction) {
      values.length = 0;
      wrongUnit = nextWrongUnit;
      corrected = true;
    } else {
      wrongUnit ||= nextWrongUnit;
    }
    values.push(next.value);
    index = next.end + Number(inchUnits.has(words[next.end]) || nextWrongUnit);
  }
  return { values: (historical || question) && !corrected ? [] : [...new Set(values)], wrongUnit, corrected };
}

function splitMeasurements(words, aliases) {
  const chunks = [];
  let leadEnd = words.length;
  let clauseStart = 0;
  for (let index = 0; index < words.length;) {
    if (clauseBreaks.has(words[index])) clauseStart = index + 1;
    const match = aliases.find(entry => matchesAt(words, entry.words, index));
    if (!match) {
      index += 1;
      continue;
    }
    if (chunks.length) {
      chunks.at(-1).words = words.slice(chunks.at(-1).start, index);
    } else {
      leadEnd = index;
    }
    const before = words.slice(clauseStart, index);
    index += match.words.length;
    chunks.push({ field: match.field, start: index, words: [], before });
    clauseStart = index;
  }
  if (chunks.length) chunks.at(-1).words = words.slice(chunks.at(-1).start);
  return { chunks, lead: words.slice(0, leadEnd) };
}

function fieldById(fitting, id) {
  return fieldsFor(fitting.garment).find(field => field.id === id);
}

const askValue = field => `${field.speech} ఎన్ని అంగుళాలు?`;

export function newFitting(garment = "blouse") {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
    customer: "",
    garment,
    values: {},
    pending: null,
    savedAt: null
  };
}

function note(text, speech = text, hindi = text) {
  return { text, speech, hindi };
}

function requestNext(fitting) {
  if (fitting.pending?.type === "value") return fitting.pending.reply;
  const missing = fieldsFor(fitting.garment).filter(field => fitting.values[field.id] === undefined);
  if (missing.length) {
    return note(
      `Still needed: ${missing.map(field => field.label).join(", ")}.`,
      `ఇంకా చెప్పాల్సిన కొలతలు: ${missing.map(field => field.speech).join(", ")}.`,
      `बाकी नाप: ${missing.map(field => field.hindi).join(", ")}।`
    );
  }
  if (!fitting.customer) {
    fitting.pending = { type: "name" };
    return note("Say the customer's name before saving.", "సేవ్ చేయడానికి కస్టమర్ పేరు చెప్పండి.", "सेव करने से पहले ग्राहक का नाम बोलें।");
  }
  if (!/^[6-9]\d{9}$/.test(fitting.phone || "")) return note("Say the customer's mobile number before saving.", "సేవ్ చేయడానికి మొబైల్ నంబర్ చెప్పండి.", "सेव करने के लिए मोबाइल नंबर बोलें।");
  fitting.savedAt = new Date().toISOString();
  fitting.pending = null;
  return note("Fitting saved.", "కొలతలు సేవ్ అయ్యాయి.", "नाप सेव हो गए।");
}

function askAboutValues(field, values, wrongUnit) {
  if (wrongUnit) return note(`How many inches for ${field.label.toLowerCase()}?`, askValue(field), `${field.hindi} कितने इंच?`);
  if (values.length > 1) {
    return note(
      `${field.label}: which value, ${values.join(" or ")} inches?`,
      `${field.speech}: ${values.join(" లేదా ")} అంగుళాలా?`,
      `${field.hindi}: ${values.join(" या ")} इंच?`
    );
  }
  return note(`Please repeat the ${field.label.toLowerCase()} measurement in inches.`, `${field.speech} కొలత అంగుళాల్లో మళ్ళీ చెప్పండి.`, `${field.hindi} का नाप इंच में फिर से बोलें।`);
}

function applyMeasurements(fitting, entries) {
  const lines = [];
  const spoken = [];
  const hindi = [];
  const followups = [];
  for (const { field, values, wrongUnit } of entries) {
    if (values.length !== 1 || wrongUnit || values[0] <= 0 || values[0] > 100) {
      followups.push({
        type: "value",
        id: field.id,
        reply: askAboutValues(field, values, wrongUnit)
      });
      continue;
    }
    const value = values[0];
    const previous = fitting.values[field.id];
    if (previous !== undefined && previous !== value) {
      followups.push({
        type: "replace",
        id: field.id,
        value,
        reply: note(
          `Change ${field.label.toLowerCase()} from ${previous} to ${value} inches?`,
          `${field.speech} ${previous} నుంచి ${value} అంగుళాలకు మార్చాలా?`,
          `${field.hindi} ${previous} से ${value} इंच कर दें?`
        )
      });
      continue;
    }
    fitting.values[field.id] = value;
    lines.push(`${field.label} ${value} in.`);
    spoken.push(`${field.speech} ${value} అంగుళాలు.`);
    hindi.push(`${field.hindi} ${value} इंच।`);
  }
  fitting.pending = followups.shift() ?? null;
  if (fitting.pending) {
    const reply = fitting.pending.reply;
    fitting.pending.next = followups;
    lines.push(reply.text);
    spoken.push(reply.speech);
    hindi.push(reply.hindi ?? reply.text);
  }
  return note(lines.join(" "), spoken.join(" "), hindi.join(" "));
}

function combine(reply, pending) {
  if (!pending?.reply) return reply;
  return note(`${reply.text} ${pending.reply.text}`, `${reply.speech} ${pending.reply.speech}`, `${reply.hindi} ${pending.reply.hindi ?? pending.reply.text}`);
}

function continueQueue(fitting, next, reply) {
  if (fitting.pending) {
    fitting.pending.next = [...(fitting.pending.next ?? []), ...next];
    return reply;
  }
  fitting.pending = next[0] ? { ...next[0], next: next.slice(1) } : null;
  return combine(reply, fitting.pending);
}

const namePrefix = /^(?:(?:కస్టమర్|customer(?:['’]s)?|my friend(?:['’]s)?|kastamar|ग्राहक|कस्टमर|grahak)(?:\s+(?:का|ka))?\s+)?(?:పేరు|name|peru|peeru|नाम|naam)(?:\s*[:：,]\s*|\s+)(?:(?:is|అంటే|వచ్చేసి|ఒచ్చేసి|ochesi|vachesi)\s+)?/iu;
const markerPattern = "కొలత రాయండి|కొలత రాయి|note karo|kolata rayi|note this|नोट करो";

function readCustomer(transcript, aliases) {
  const prefix = transcript.match(namePrefix);
  if (!prefix) return null;
  const content = transcript.slice(prefix[0].length);
  const punctuation = content.search(/[.!?।。\n](?!\p{Nd})/u);
  const marker = content.search(new RegExp(markerPattern, "iu"));
  const tokens = [...content.matchAll(/[\p{L}\p{M}]+/gu)];
  const measurement = tokens.findIndex((_, index) => index > 0 && aliases.some(alias =>
    alias.words.every((word, offset) => normalize(tokens[index + offset]?.[0] ?? "") === word)
  ));
  const splitAt = Math.min(
    punctuation < 0 ? content.length : punctuation,
    marker < 0 ? content.length : marker,
    measurement < 0 ? content.length : tokens[measurement].index
  );
  return {
    name: content.slice(0, splitAt).trim().replace(/[,:;]+$/u, "").trim(),
    rest: content.slice(splitAt).replace(/^[\s,.!?।。;:]+/u, "")
  };
}

export function cleanCustomerName(name) {
  return name.normalize("NFC").trim().replace(/[\s]*[\p{Pd}−][\p{Pd}−\s.!?।]*$/u, "");
}

export function customerNameError(name, language) {
  if (!/^[\p{L}][\p{L}\p{M} .'’\-]{0,59}$/u.test(name)) {
    return note("Enter just the customer’s name.", "కస్టమర్ పేరు మాత్రమే నమోదు చేయండి.", "केवल ग्राहक का नाम दर्ज करें।");
  }
  const letters = name.match(/\p{L}/gu);
  if (language === "en" && letters.some(letter => !/\p{Script=Latin}/u.test(letter))) {
    return note("Wispr Flow entered the name in a different script. Select English in Wispr Flow and try again, or type the exact spelling with Edit name.");
  }
  return null;
}

export function updateCustomerName(fitting, name) {
  fitting.customer = name;
  if (fitting.pending?.type === "name") return requestNext(fitting);
  return note(`Customer: ${name}`, `కస్టమర్ పేరు ${name}.`, `ग्राहक का नाम ${name}।`);
}

export function runTurn(fitting, transcript, language) {
  if (!fitting || fitting.savedAt) {
    return note("Start a new fitting first.", "ముందుగా కొత్త ఫిట్టింగ్ మొదలుపెట్టండి.", "पहले नई फिटिंग शुरू करें।");
  }
  const aliases = aliasesFor(fitting.garment);
  const end = transcript.match(finishAtEnd);
  const finishAfterMeasurements = Boolean(end && end.index > 0);
  if (finishAfterMeasurements) transcript = transcript.slice(0, end.index).trim();
  // Flow can hear చేతి పొడవు as ఛాతి పొడవు. Disambiguate when bust is separately named.
  if ((fitting.garment ?? "blouse") === "blouse" && /(?:ఛాతి|ఛాతీ|చాతి|చాతీ|బస్ట్)\s+(?!పొడవు)[\p{L}\p{Nd}]/u.test(transcript)) {
    transcript = transcript.replace(/(?:ఛాతి|ఛాతీ|చాతి|చాతీ)\s+పొడవు/gu, "చేతి పొడవు");
  }
  const words = tokenize(transcript);
  const command = words.join(" ");
  const pending = fitting.pending;
  const wantsSave = finish.has(command) || saveConfirmation.test(command);
  // A tailor may introduce the customer after calling out the first few sizes.
  const laterName = /[\s,.;]+(?=(?:(?:కస్టమర్|customer|kastamar)\s+)?(?:పేరు|peru|peeru)\s+)/iu.exec(transcript);
  if (laterName && !namePrefix.test(transcript.trim())) {
    const tail = readCustomer(transcript.slice(laterName.index).replace(/^[\s,.;]+/u, ""), aliases);
    if (tail) {
      const error = customerNameError(tail.name, language);
      if (error) return error;
      fitting.customer = tail.name;
      if (pending?.type === "name") fitting.pending = null;
      return runTurn(fitting, [transcript.slice(0, laterName.index), tail.rest,
        finishAfterMeasurements ? "అయిపోయింది" : ""].filter(Boolean).join(" "), language);
    }
  }
  const named = readCustomer(transcript.trim(), aliases);
  if (named || (pending?.type === "name" && !wantsSave)) {
    let name = cleanCustomerName(named?.name ?? transcript).replace(/[.!?।]+$/u, "")
      .replace(/\s+(?:है|hai)$/iu, "");
    if (language === "en" && /^(?:[a-z]\s+){2,}[a-z]$/iu.test(name)) {
      const letters = name.replace(/\s+/gu, "").toLowerCase();
      name = letters[0].toUpperCase() + letters.slice(1);
    }
    const error = customerNameError(name, language);
    if (error) return error;
    if (yes.has(command) || no.has(command) || splitMeasurements(tokenize(name), aliases).chunks.length) {
      return note("Please say just the customer's name.", "కస్టమర్ పేరు మాత్రమే చెప్పండి.", "केवल ग्राहक का नाम बोलें।");
    }
    if (named?.rest) {
      fitting.customer = name;
      if (pending?.type === "name") fitting.pending = null;
      const reply = runTurn(fitting, named.rest + (finishAfterMeasurements ? " అయిపోయింది" : ""), language);
      return note(`Customer: ${name}. ${reply.text}`, `కస్టమర్ పేరు ${name}. ${reply.speech}`, `ग्राहक का नाम ${name}। ${reply.hindi}`);
    }
    return updateCustomerName(fitting, name);
  }
  // Allow a draft from an older version to finish its existing save prompt.
  if (pending?.type === "save") {
    if (yes.has(command) || wantsSave) return requestNext(fitting);
    if (no.has(command)) {
      fitting.pending = null;
      return note("Draft kept. Continue when ready.", "కొలతలు అలాగే ఉంచాను.", "ड्राफ़्ट सुरक्षित है।" );
    }
  }
  if (pending?.type === "replace") {
    if (wantsSave) {
      pending.saveAfter = true;
      const field = fieldById(fitting, pending.id);
      const previous = fitting.values[pending.id];
      return note(
        `Before saving: change ${field.label.toLowerCase()} from ${previous} to ${pending.value} inches? Say yes or no.`,
        `సేవ్ చేసే ముందు: ${field.speech} ${previous} నుంచి ${pending.value} అంగుళాలకు మార్చాలా? అవును లేదా కాదు అని చెప్పండి.`,
        `सेव करने से पहले: ${field.hindi} ${previous} से ${pending.value} इंच कर दें? हाँ या नहीं कहें।`
      );
    }
    if (yes.has(command)) {
      const field = fieldById(fitting, pending.id);
      fitting.values[pending.id] = pending.value;
      fitting.pending = null;
      const reply = continueQueue(fitting, pending.next ?? [], note(
        `${field.label} updated to ${pending.value} in.`,
        `${field.speech} ఇప్పుడు ${pending.value} అంగుళాలు.`,
        `${field.hindi} अब ${pending.value} इंच है।`
      ));
      if (pending.saveAfter && !fitting.pending) return requestNext(fitting);
      if (pending.saveAfter && fitting.pending?.type === "replace") fitting.pending.saveAfter = true;
      return reply;
    }
    if (no.has(command)) {
      fitting.pending = null;
      const reply = continueQueue(fitting, pending.next ?? [], note(
        "Previous measurement kept. Say the measurement again to make a different change.",
        "పాత కొలత అలాగే ఉంచాను. మార్చాలంటే మళ్ళీ చెప్పండి.",
        "पुराना नाप रखा है। बदलने के लिए फिर से बोलें।"
      ));
      if (pending.saveAfter && !fitting.pending) return requestNext(fitting);
      if (pending.saveAfter && fitting.pending?.type === "replace") fitting.pending.saveAfter = true;
      return reply;
    }
    return pending.reply;
  }
  if (wantsSave) return requestNext(fitting);
  const markers = new RegExp(markerPattern, "giu");
  const marked = transcript.split(markers);
  const { chunks, lead } = marked.length === 1
    ? splitMeasurements(measurementTokens(transcript), aliases)
    : { chunks: marked.slice(1).flatMap(segment => {
      const firstClause = segment.split(/[!?।。\n]|\.(?!\p{Nd})/u)[0];
      const parsed = splitMeasurements(measurementTokens(firstClause), aliases).chunks;
      return parsed.slice(0, 1);
    }), lead: [] };
  if (chunks.length) {
    const grouped = new Map();
    for (const chunk of chunks) {
      const field = chunk.field;
      const reading = readMeasurement(chunk);
      const previous = grouped.get(field.id);
      grouped.set(field.id, {
        field,
        values: [...new Set([...(reading.corrected ? [] : previous?.values ?? []), ...reading.values])],
        wrongUnit: (!reading.corrected && previous?.wrongUnit) || reading.wrongUnit
      });
    }
    const queue = pending?.next ?? [];
    fitting.pending = null;
    const reply = continueQueue(fitting, queue, applyMeasurements(fitting, grouped.values()));
    if (!finishAfterMeasurements) return reply;
    if (fitting.pending?.type === "replace") {
      fitting.pending.saveAfter = true;
      return reply;
    }
    if (fitting.pending) return reply;
    const next = requestNext(fitting);
    return note(`${reply.text} ${next.text}`, `${reply.speech} ${next.speech}`, `${reply.hindi} ${next.hindi}`);
  }
  const reading = readMeasurement({ words: lead });
  if (pending?.type === "value" && reading.values.length) {
    fitting.pending = null;
    return continueQueue(fitting, pending.next ?? [], applyMeasurements(fitting, [
      { field: fieldById(fitting, pending.id), ...reading }
    ]));
  }
  if (reading.values.length) {
    return note("Which measurement is that? Say its name and the number.", "ఏ కొలత? కొలత పేరు, సంఖ్య చెప్పండి.", "कौन सा नाप? उसका नाम और नंबर बोलें।");
  }
  if (pending?.reply) return pending.reply;
  return note("Please repeat the measurement name and number.", "కొలత పేరు, సంఖ్య మళ్ళీ చెప్పండి.", "नाप का नाम और नंबर फिर से बोलें।");
}

export function readAmount(text) {
  if (!/^[\p{L}\p{M}\p{Nd}\s,.-]+$/u.test(text) || /\d\s*-\s*\d|\.\d{3}|,(?!\d{3}\b)/u.test(text)) return null;
  text = text.replace(/([\p{L}\p{M}])-([\p{L}\p{M}])/gu,"$1 $2");
  const words = tokenize(text.replace(/(\d),(?=\d)/gu,"$1"));
  if (!words.length || /[-/]/u.test(text)) return null;
  let total = 0;
  for (let i = 0; i < words.length;) {
    const n = readWhole(words, i);
    if (!n) return null;
    i = n.end;
    const scale = words[i];
    if (["hundred","सौ","వందలు","వంద"].includes(scale)) total += n.value * 100;
    else if (["thousand","हजार","हज़ार","వేలు"].includes(scale)) total += n.value * 1000;
    else return i === words.length ? total + n.value : null;
    i++;
    if (words[i] === "and") i++;
  }
  return total;
}

// A null result means this isn't a size command. False requests clarification.
export function spokenSizes(text, garment, previous = {}) {
  const { chunks } = splitMeasurements(measurementTokens(text), aliasesFor(garment));
  if (!chunks.length) return null;
  const values = {};
  const up = /(?:\bincrease\b|\badd\b|పెంచు|बढ़ा)/iu.test(text);
  const down = /(?:\breduce\b|\bdecrease\b|తగ్గించు|घटा|कम कर)/iu.test(text);
  if ((up || down) && (chunks.length !== 1 || up === down || /\bcm\b|सेमी|సెం/iu.test(text))) return false;
  for (const chunk of chunks) {
    const id = chunk.field.id;
    const reading = readMeasurement(chunk);
    if (reading.wrongUnit || id in values) return false;
    let value = reading.values[0];
    if (up || down) {
      const words = chunk.words.filter(w => !["by","a","increase","reduce","decrease","add","of"].includes(w));
      const amount = halves.has(words[0]) ? .5 : ["quarter","పావు"].includes(words[0]) ? .25 : readNumber(words,0)?.value;
      if (!(amount > 0) || !previous[id] || reading.values.length > 1) return false;
      value = previous[id] + (up ? amount : -amount);
    } else if (reading.values.length !== 1) return false;
    if (!(value > 0 && value <= 100)) return false;
    values[id] = value;
  }
  return values;
}
