import { decodeCard } from "./card-link.mjs";
const root = document.querySelector("#card");
function add(parent, tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}
try {
  const token = location.hash.slice(1);
  const [name, pieces] = decodeCard(token);
  if (!pieces.length) throw Error();
  document.title = "Bolkar Fit · " + name + " · Invoice";
  const sheet = add(root, "section", "");
  sheet.className = "measurement-sheet";
  const hero = add(sheet, "div", "");
  hero.className = "hero";
  add(hero, "p", "Customer measurement card");
  add(hero, "h1", name);
  const content = add(sheet, "div", "");
  content.className = "content";
  const head = add(content, "div", "");
  head.className = "section-head";
  add(head, "h2", "Your measurements");
  const units = add(head, "div", "");
  units.className = "unit-switch";
  units.setAttribute("role", "group");
  units.setAttribute("aria-label", "Measurement units");
  const rows = [];
  const buttons = ["in", "cm"].map(unit => {
    const button = add(units, "button", unit === "in" ? "Inches" : "cm");
    button.onclick = () => selectUnit(unit);
    return button;
  });
  function selectUnit(unit) {
    buttons.forEach((button,i) => button.setAttribute("aria-pressed", String((i === 0) === (unit === "in"))));
    for (const [cell, value] of rows) cell.textContent = (unit === "in" ? value : Number((value * 2.54).toFixed(1))) + " " + unit;
  }
  const invoice = add(root, "section", "");
  invoice.className = "invoice";
  const invoiceHead = add(invoice, "div", "");
  invoiceHead.className = "section-head";
  add(invoiceHead, "h2", "Stitching invoice");
  const print = add(invoiceHead, "button", "Save invoice as PDF");
  print.className = "print";
  print.onclick = () => window.print();
  add(invoice, "p", "Billed to " + name);
  const money = new Intl.NumberFormat("en-IN", {style:"currency", currency:"INR", minimumFractionDigits:2});
  let total = 0;
  let paid = 0;
  let priced = true;
  for (const [title, quantity, price, due, values, advance = 0] of pieces) {
    paid += Math.round(advance * 100);
    const group = add(content, "article", "");
    group.className = "measure-group";
    add(group, "h3", title);
    if (!values.length) add(group, "p", "Measurements pending");
    const grid = add(group, "dl", "");
    for (const [label,value] of values) {
      const pair = add(grid, "div", "");
      add(pair, "dt", label);
      rows.push([add(pair, "dd", ""), value]);
    }
    const line = add(invoice, "div", "");
    line.className = "bill-line";
    const item = add(line, "div", "");
    add(item, "strong", title);
    add(item, "p", "Qty " + quantity + (price === null ? "" : " × " + money.format(price)));
    if (due) add(item, "p", "Delivery · " + due).className = "due";
    if (price === null) priced = false;
    const amount = Math.round(price * 100) * quantity;
    total += amount;
    add(line, "strong", price === null ? "Price pending" : money.format(amount / 100));
  }
  selectUnit("in");
  add(content, "p", "Shopping online? Match these measurements to the retailer’s size chart. Check whether the chart lists body or finished garment measurements.").className = "hint";
  const sum = add(invoice, "div", "");
  sum.className = "total";
  add(sum, "span", "Invoice total");
  add(sum, "span", priced ? money.format(total / 100) : "Price pending");
  if (paid && priced) {
    add(invoice, "p", "Advance paid · " + money.format(paid / 100));
    add(invoice, "strong", "Balance due · " + money.format((total - paid) / 100));
  }
} catch { root.textContent = "This card link is incomplete. Ask your tailor to share it again."; }
