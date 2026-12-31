import { test } from "node:test";
import assert from "node:assert/strict";
import { initial, calculate, clientPlan, empty } from "../src/plan.ts";
import { analyze, restore, questions, format } from "../src/rules.ts";
import { handoff } from "../src/studioTools.ts";
function fixture() {
  const p = initial(["Booking form", "Live availability"]);
  p.lines[0].hours = "8";
  p.lines[1].hours = "16";
  p.lines[1].requires = "1";
  p.lines[1].included = false;
  return {
    ...p,
    rate: "1000",
    cap: "15000",
    capacity: "12",
    weeks: "1",
    cost: "500",
    expenses: "3000",
    target: "40",
  };
}
test("Scenario comparison follows capacity, target and budget", () => {
  const p = fixture(),
    a = calculate(p, false),
    b = calculate(p, true);
  assert.deepEqual(
    [a.fee, a.weeks, a.gap, a.late, a.profit, a.margin, a.low],
    [2400000, 2, -900000, true, 900000, 37.5, true],
  );
  assert.deepEqual([b.fee, b.weeks, b.gap, b.late], [800000, 1, 700000, false]);
});
test("Absent costs never imply profit", () => {
  const p = fixture();
  p.cost = "";
  assert.equal(calculate(p, true).margin, null);
  p.cost = "0";
  p.expenses = "0";
  assert.equal(calculate(p, true).margin, 100);
});
test("Missing dependencies and cycles prevent publication", () => {
  const p = fixture();
  p.lines[0].included = false;
  p.lines[1].included = true;
  assert.throws(() => clientPlan(p, true), /needs/);
  p.lines[0].requires = "2";
  assert.throws(() => calculate(p, false));
});
test("File roundtrip keeps private inputs out of client export", () => {
  const d = restore(
    JSON.stringify({ ...analyze("Create a web app."), plan: fixture() }),
  );
  assert.equal(d.plan!.expenses, "3000");
  assert.doesNotMatch(
    handoff(d) + clientPlan(d.plan!, true),
    /3000|37.5|margin|Live availability/,
  );
  assert.throws(() =>
    restore(
      JSON.stringify({
        ...d,
        plan: { ...fixture(), lines: [{ ...empty(), name: 8 }] },
      }),
    ),
  );
});
test("Invalid fees never make it into proposals", () => {
  for (const rate of ["-100", "0", "1e6", "4.009", "NaN", "Infinity"]) {
    assert.throws(() => clientPlan({ ...fixture(), rate }, false));
  }
});
test("Booking, payment policy and access gaps are not confirmed", () => {
  const d = analyze(
    "Build a booking website. Add a payment gateway. Include an admin dashboard.",
  );
  for (const key of ["calendar", "payment-flow", "roles"])
    assert(
      d.rows.some((x) => x.kind === "Missing" && x.key === key && !x.quote),
    );
});
test("Roman Hindi exclusion, ambiguous cap and relative date", () => {
  const d = analyze(
    "Website chahiye. Payment abhi nahi, baad mein. Budget 15k max. Next Sunday tak.",
  );
  assert(
    d.rows.some((x) => x.kind === "Excluded" && x.quote.includes("abhi nahi")),
  );
  assert(questions(d.rows).some((x) => x.key === "currency"));
  assert(questions(d.rows).some((x) => /exact date/.test(x.question)));
});
test("Conflict comes first and needs manual resolution", () => {
  const d = analyze("Add a dashboard. No payments. Integrate Stripe.");
  assert.equal(questions(d.rows)[0].kind, "Conflict");
  assert(!format(d, "Checks").includes("Stripe"));
});
test("Speaker intent and exact spans survive a follow-up conversation", () => {
  const d = analyze(
    "Client: Website chahiye. 15k max.\nMe: Add payments. Add live chat.\nCustomer: No login.",
  );
  assert.equal(d.rows.find((x) => x.quote === "No login")?.kind, "Excluded");
  assert(
    !d.rows.some(
      (x) => x.kind === "Agreed work" && /payments|live chat/.test(x.text),
    ),
  );
  for (const r of d.rows)
    if (r.quote)
      assert.equal(d.source.slice(r.start, r.start + r.quote.length), r.quote);
  assert(questions(d.rows).some((x) => x.key === "currency"));
});
import { portfolio } from "../src/portfolio.ts";
test("Latest saved plan only, archived drafts excluded", () => {
  const a = analyze("Build a site."),
    b = analyze("Design a logo.");
  const plan = { ...fixture(), stage: "Completed", actual: "28" };
  const stats = portfolio([
    { ...a, plan },
    { ...a, plan: { ...plan, actual: "20" } },
    { ...b, plan: { ...plan, stage: "Archived" } },
  ]);
  assert.equal(stats.current.length, 1);
  assert.deepEqual(stats.hours, [4]);
});
