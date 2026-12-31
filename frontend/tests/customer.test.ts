import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyze,
  format,
  followUp,
  decide,
  restore,
  questions,
  checks,
} from "../src/rules.ts";
test("internal cost stays outside every client output", () => {
  const d = analyze(
    "Create a menu. Budget ₹30,000 (internal only: our cost is ₹8,000). No online payments.",
  );
  assert.match(format(d), /₹30,000/);
  assert.ok(d.source.includes("₹8,000"));
  for (const part of ["Brief", "Questions", "Checks"])
    assert.doesNotMatch(format(d, part), /8,000|internal only/);
  d.rows[0].check = "Private: margin 40%";
  assert.doesNotMatch(format(d), /40%/);
});
test("cancelled confirmation is withheld even within one message", () => {
  const d = analyze(
    "Create a booking form. Send a confirmation email. Actually, cancel the confirmation email.",
  );
  assert.equal(checks(d.rows).length, 1);
  assert.doesNotMatch(format(d, "Checks"), /email/);
  assert.ok(questions(d.rows).find((r) => r.kind === "Conflict"));
});
test("preserve settled deadline and completed checks across reopen and revision", () => {
  let d = analyze(
    "Build a landing page. Deadline: 8 March. Deadline: 15 March.",
  );
  d = decide(d, questions(d.rows)[0], "Launch on 15 March", "Constraints");
  checks(d.rows)[0].done = true;
  const next = followUp(restore(JSON.stringify(d)), "Add a gallery.");
  assert.equal(questions(next.rows).length, 0);
  assert.match(format(next), /15 March/);
  assert.doesNotMatch(format(next), /8 March/);
  assert.equal(checks(next.rows)[0].done, true);
  const gallery = checks(next.rows)[1];
  assert.equal(
    next.source.slice(gallery.start, gallery.start + gallery.quote.length),
    gallery.quote,
  );
  assert.equal(
    questions(followUp(next, "Deadline: 20 March.").rows)[0].key,
    "deadline",
  );
  assert.equal(checks(d.rows).length, 1);
});
test("two prices leave the shop in scope", () => {
  const d = analyze("Create a shop for ₹40,000 or ₹55,000 including delivery.");
  assert.equal(checks(d.rows)[0].text, "Create a shop");
  assert.match(questions(d.rows)[0].question, /delivery/);
});
test("separate poster checks and explicit review", () => {
  const d = analyze("We need a logo and 4 posters.");
  assert.equal(checks(d.rows).length, 2);
  assert.match(format(d), /Draft/);
  assert.match(format(d, "Brief", true), /Reviewed by preparer/);
  assert.doesNotMatch(
    format(analyze("Add login. No login."), "Brief", true),
    /Reviewed by preparer/,
  );
});
test("limited bilingual prompts retain exclusions with warnings", () => {
  for (const input of [
    "Mujhe ek website chahiye. Payment gateway nahi chahiye.",
    "हमें एक वेबसाइट चाहिए। ऑनलाइन भुगतान नहीं चाहिए।",
  ]) {
    const d = analyze(input);
    assert.ok(d.partial);
    assert.ok(d.rows.find((r) => r.kind === "Excluded"));
    assert.equal(checks(d.rows).length, 1);
  }
});
