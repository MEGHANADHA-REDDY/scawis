import { localDate } from "./jobs.mjs";

// Sample customers for trying the app: open the page with ?demo to add them.
// The phone numbers are placeholders; put your own number in a card to test a real WhatsApp message.
const day = offset => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date;
};

const fitting = (id, customer, garment, values, phone, offset, quantity = 1) => ({
  id: `demo-${id}`,
  customer,
  garment,
  values,
  pending: null,
  savedAt: day(offset).toISOString(),
  ...(phone ? { phone } : {}),
  ...(quantity > 1 ? { quantity } : {})
});

const job = (source, details) => ({
  id: `demo-job-${source.id}`,
  fittingId: source.id,
  customer: source.customer,
  garment: source.garment,
  values: { ...source.values },
  quantity: source.quantity ?? 1,
  phone: source.phone ?? "",
  title: "",
  notes: "",
  ready: false,
  ...details
});

export function demoData() {
  const lakshmi = fitting("lakshmi", "Lakshmi", "blouse", { shoulder: 14, bust: 34, waist: 30, sleeve: 10, length: 15 }, "9876543210", -6);
  const raviShirt = fitting("ravi-shirt", "Ravi", "shirt", { neck: 15.5, shoulder: 17.5, bust: 40, waist: 36, sleeve: 24, length: 29, cuff: 9.5 }, "9876501234", -2, 3);
  const raviPants = fitting("ravi-pants", "Ravi", "pants", { waist: 34, seat: 40, thigh: 24, inseam: 30, outseam: 40, opening: 15 }, "9876501234", -2);
  const priya = fitting("priya", "Priya", "blouse", { shoulder: 14.5, bust: 35, waist: 31, sleeve: 9, length: 15 }, "9876512345", -3);
  const sita = fitting("sita", "Sita", "blouse", { shoulder: 13.5, bust: 36, waist: 32, sleeve: 11, length: 14.5 }, "", -4);
  return {
    saved: [raviShirt, raviPants, priya, sita, lakshmi],
    jobs: [
      job(lakshmi, { title: "Silk blouse", dueDate: localDate(day(-1)), notes: "Boat neck, back hooks", ready: true }),
      job(raviShirt, { title: "White shirts", dueDate: localDate(day(3)), notes: "Pocket on the left" }),
      job(raviPants, { title: "Formal pants", dueDate: localDate(day(-1)), notes: "" }),
      job(priya, { title: "Cotton blouse", dueDate: localDate(day(0)), notes: "Princess cut" }),
      job(sita, { title: "Wedding blouse", dueDate: localDate(day(0)), notes: "Mirror work on sleeves", ready: true })
    ]
  };
}

// Adds the demo cards and jobs without touching the tailor's own ones.
export function addDemoData(state) {
  const { saved, jobs } = demoData();
  const savedIds = new Set(state.saved.map(item => item.id));
  const jobIds = new Set(state.jobs.map(item => item.id));
  state.saved.unshift(...saved.filter(item => !savedIds.has(item.id)));
  state.jobs.push(...jobs.filter(item => !jobIds.has(item.id)));
}
