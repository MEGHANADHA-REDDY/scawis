import { readAmount, spokenSizes } from "./fitting.mjs";
import { localDate, readJobDate } from "./jobs.mjs";
import { readPhone } from "./orders.mjs";

const weekdays = [
  "sunday ఆదివారం रविवार", "monday సోమవారం सोमवार", "tuesday మంగళవారం मंगलवार",
  "wednesday బుధవారం बुधवार", "thursday గురువారం गुरुवार", "friday శుక్రవారం शुक्रवार", "saturday శనివారం शनिवार"
];
function deadline(value, today) {
  const day = value.replace(/^(?:on |by |next |వచ్చే |अगले )/u, "");
  const index = weekdays.findIndex(names => names.split(" ").includes(day));
  if (index < 0) return readJobDate(day === "कल" ? "tomorrow" : day, today);
  const offset = (index - today.getDay() + 7) % 7 || 7;
  return localDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset));
}

const garments = {
  blouse: "blouse|బ్లౌజు?|బ్లౌజ్|ब्लाउज|ब्लाउज़",
  shirt: "shirt|షర్ట్|షర్టు|చొక్కా|शर्ट",
  pants: "pants?|trousers|ప్యాంటు|ప్యాంట్|पैंट"
};
const garmentPattern = new RegExp("(?<![\\p{L}\\p{M}])(" + Object.values(garments).join("|") + ")(?![\\p{L}\\p{M}])", "giu");
const cues = /(?<![\p{L}\p{M}])(?:(delivery(?: date)?|due(?: date)?|డెలివరీ|डिलीवरी)|(stitching(?: charges?| price| cost)?|total|price|charges?|కుట్టు కూలి|కుట్టుకూలి|స్టిచింగ్|सिलाई|कीमत)|(advance(?: paid)?|paid|అడ్వాన్స్|అడ్వాన్సు|एडवांस|अग्रिम))(?![\p{L}\p{M}])/giu;
const clean = s => s.replace(/^[\s,:;.!?।]+|[\s,:;.!?।]+$/gu, "");
const revised = s => clean(s.split(/(?:^|[\s,])(?:sorry|actually|no|kaadu|kadu|కాదు|नहीं|nahi)(?=[\s,])/iu).at(-1));
const invalid = { invalid: true };

// Only handle one unambiguous garment locally. Other commands follow the usual routing.
export function flowOrder(text, current, today = new Date()) {
  const phone = readPhone(text);
  const source = phone?.rest ?? text;
  const parts = [...source.matchAll(cues)];
  if (!current && !parts.length) return null;
  if (/(?:\bdon't\b|\bdo not\b|\bnever\b|मत करो|వద్దు)/iu.test(text)) return invalid;
  let sizes = clean(source.slice(0, parts[0]?.index));
  let name, garment = current?.garment;
  if (!current) {
    const matches = [...sizes.matchAll(garmentPattern)].filter(m => !/^\s+(?:length|పొడవు|की लंबाई)/iu.test(sizes.slice(m.index + m[0].length)));
    if (matches.length !== 1) return null;
    const [match] = matches;
    garment = Object.keys(garments).find(k => new RegExp("^(" + garments[k] + ")$", "iu").test(match[0]));
    name = clean(sizes.slice(0, match.index)).replace(/^(?:new order for|order for|customer(?: name)?|name|పేరు|नाम)\s+/iu,"")
      .replace(/(?:['’]s|\s+(?:madam|gariki|గారికి|जी|का|की|के लिए|sir|men['’]s))$/iu,"").trim();
    if (!name || /\d|[,?!]|^(?:show|find|use|two|three|what|when)\b/iu.test(name)) return null;
    sizes = clean(sizes.slice(match.index + match[0].length));
  }
  const result = { garment, name, phone: phone?.phone };
  if (phone && !phone.phone) return invalid;
  const seen = new Set();
  for (const [i, match] of parts.entries()) {
    const key = match[1] ? "dueDate" : match[2] ? "unitPrice" : "advance";
    if (seen.has(key)) return invalid;
    seen.add(key);
    let value = revised(source.slice(match.index + match[0].length, parts[i+1]?.index).toLowerCase())
      .replace(/^(?:is|to|for|of)\s+/u,"").replace(/\s+and$/u,"");
    if (key === "dueDate") {
      result.dueDate = deadline(value, today);
      if (!result.dueDate) return invalid;
    } else {
      const extra = /(?:another|more|extra|inko|ఇంకో|और|additional)/u.test(value);
      value = clean(value.replace(/(?:another|more|extra|inko|ఇంకో|ఇచ్చారు|और|दिए|additional|rupees?|rs\.?|₹|రూపాయలు|रुपये)/gu,""));
      const amount = readAmount(value);
      if (amount == null || (extra && (!current || key !== "advance"))) return invalid;
      result[key] = Number((amount + (extra ? current.advance || 0 : 0)).toFixed(2));
    }
  }
  if (sizes) {
    const values = spokenSizes(sizes, garment, current?.values);
    if (values === null) return parts.length ? invalid : null;
    if (!values) return invalid;
    result.values = values;
  } else if (!parts.length) return null;
  return result;
}
