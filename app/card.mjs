const root = document.querySelector("#card");
function add(parent, tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}
try {
  const token = location.hash.slice(1);
  if (!token.startsWith("v1.")) throw Error();
  const bytes = Uint8Array.from(atob(token.slice(3).replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
  const [name, pieces] = JSON.parse(new TextDecoder().decode(bytes));
  if (!pieces.length) throw Error();
  add(root, "h2", name);
  let total = 0;
  let priced = true;
  for (const [title, quantity, price, due, values] of pieces) {
    const section = add(root, "article", "");
    add(section, "h2", title);
    if (due) add(section, "p", "Delivery · " + due);
    const list = add(section, "dl", "");
    for (const [label, value] of values) {
      add(list, "dt", label); add(list, "dd", value + " in");
    }
    if (price === null) { priced = false; add(section, "p", "Price pending"); }
    else {
      total += Math.round(price * 100) * quantity;
      add(section, "p", quantity + " × ₹" + price + " = ₹" + (quantity * price).toFixed(2));
    }
  }
  if (priced) add(root, "h2", "Invoice total · ₹" + (total / 100).toFixed(2));
  add(root, "p", "For online shopping, compare your measurements with the retailer’s body-size chart.");
} catch { root.textContent = "This card link is incomplete. Ask your tailor to share it again."; }
