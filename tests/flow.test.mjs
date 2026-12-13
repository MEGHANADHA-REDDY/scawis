import test from "node:test";
import assert from "node:assert/strict";
import {flowOrder} from "../app/flow.mjs";
import {newFitting,runTurn,spokenSizes} from "../app/fitting.mjs";
import {encodeCard,decodeCard} from "../app/card-link.mjs";
import {isFittingReuseCommand} from "../app/history.mjs";
const today = new Date(2026,11,13);
const order = text => flowOrder(text, null, today);
for (const [input, expected] of [
  ["fourteen and a quarter",14.25],["14 1/4",14.25],["14½",14.5],["14¾",14.75],
  ["fourteen and three quarters",14.75],["14, no, 15",15],["साढ़े चौदह",14.5],
  ["padnalugunnara",14.5],["పద్నాలుగున్నర",14.5],["14 sorry 14.5",14.5],
  ["30, no, make it 32",32], ["30 no make it 32",32]
]) test(input,()=>{
  const fitting = newFitting();
  runTurn(fitting,"shoulder "+input,"en");
  assert.equal(fitting.values.shoulder, expected);
});
for (const input of [
  "Anita madam blouse, shoulder fourteen and a half, chest thirty-six, waist thirty, sleeve ten, delivery next Saturday, stitching charge eight hundred, advance three hundred",
  "Anita gariki blouse shoulder padnalugunnara chest thirty-six nadumu muppai sleeve 10 delivery Saturday stitching 800 advance 300",
  "అనిత గారికి బ్లౌజ్ భుజం పద్నాలుగున్నర ఛాతీ 36 నడుము 30 స్లీవ్ 10 డెలివరీ శనివారం కుట్టుకూలి 800 అడ్వాన్స్ 300",
  "अनीता का ब्लाउज कंधा साढ़े चौदह छाती ३६ कमर ३० बाजू १० डिलीवरी शनिवार सिलाई आठ सौ एडवांस तीन सौ"
]) test(input.slice(0,25),()=>{
  const piece=order(input);
  assert.deepEqual(piece.values,{shoulder:14.5,bust:36,waist:30,sleeve:10});
  assert.equal(piece.dueDate,"2026-12-19");
  assert.equal(piece.unitPrice,800);
  assert.equal(piece.advance,300);
});
test("shirt and pants remain separate",()=>{
  assert.equal(order("Rahul shirt neck 16 delivery tomorrow price 450").values.neck,16);
  assert.equal(order("Rahul pants waist 32 inside leg 30 delivery tomorrow price 400").values.inseam,30);
  assert.equal(order("Rahul shirt pants delivery tomorrow"),null);
  assert.equal(order("three shirts same measurements"),null);
  assert.equal(order("show Anita's fitting"),null);
  assert.ok(isFittingReuseCommand("same measurements as last time"));
});
test("relative changes, payments and corrected delivery",()=>{
  const old={garment:"blouse",advance:300,values:{sleeve:10}};
  const edit=text=>flowOrder(text,old,today);
  assert.equal(edit("sleeve half inch increase cheyyi").values.sleeve,10.5);
  assert.equal(edit("reduce sleeve by a quarter inch").values.sleeve,9.75);
  assert.equal(edit("advance ఇంకో 200 ఇచ్చారు").advance,500);
  assert.equal(edit("delivery Saturday kaadu Monday").dueDate,"2026-12-14");
  assert.equal(old.values.sleeve,10);
  assert.equal(edit("advance 300 or 500").invalid,true);
  assert.equal(edit("waist 30 or 32").invalid,true);
  assert.equal(edit("increase shoulder by 1").invalid,true);
  assert.equal(spokenSizes("sleeve 25 cm","blouse"),false);
});
test("phone, currency, old and new invoices",()=>{
  const parsed=order("Anita phone 9876543210 blouse shoulder 14 delivery tomorrow price ₹1,200 advance ₹400");
  assert.equal(parsed.phone,"9876543210");
  assert.equal(parsed.unitPrice,1200);
  const row=["Blouse",1,1200,"2026-12-14",[["Shoulder",14]]];
  for(const card of [["Anita",[row]],["Anita",[row,[...row,400]]]])assert.deepEqual(decodeCard(encodeCard(card)),card);
});
