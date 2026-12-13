// Published v2 links depend on this order. Append new labels at the end.
const labels = ["Neck", "Shoulder", "Chest", "Waist", "Sleeve length", "Shirt length", "Cuff", "Hip / seat", "Thigh", "Inside leg", "Outside leg", "Leg opening", "Bust", "Blouse length"];

export function encodeCard([name, pieces]) {
  const previous = [];
  const compact = pieces.map(([title, qty, price, date, values, advance]) => {
    const packed = values.flatMap(([field, value]) => {
      const index = labels.indexOf(field);
      return [index < 0 ? field : index, value];
    });
    const signature = JSON.stringify(packed);
    const same = previous.indexOf(signature);
    previous.push(signature);
    const piece = [title, qty, price, date, same < 0 ? packed : same];
    if (advance) piece.push(advance);
    return piece;
  });
  const bytes = new TextEncoder().encode(JSON.stringify([name, compact]));
  return "v2." + btoa(Array.from(bytes, b => String.fromCharCode(b)).join("")).replaceAll("+","-").replaceAll("/","_").replace(/=+$/u,"");
}

export function decodeCard(token) {
  if (!/^v[12]\./u.test(token)) throw Error();
  const bytes = Uint8Array.from(atob(token.slice(3).replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
  const card = JSON.parse(new TextDecoder().decode(bytes));
  if (token.startsWith("v1.")) return card;
  const previous = [];
  for (const piece of card[1]) {
    const packed = piece[4];
    if (Array.isArray(packed)) {
      const values = [];
      for (let i = 0; i < packed.length; i += 2) values.push([labels[packed[i]] ?? packed[i], packed[i+1]]);
      piece[4] = values;
    } else piece[4] = previous[packed];
    previous.push(piece[4]);
  }
  return card;
}
