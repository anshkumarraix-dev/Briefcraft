import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyze,
  format,
  checks,
  questions,
  decide,
  restore,
} from "../src/rules.ts";
import inputs from "./replay.json" with { type: "json" };
for (const [name, text] of Object.entries(inputs))
  test("Replay " + name, () => {
    const d = analyze(text),
      tasks = checks(d.rows),
      q = questions(d.rows);
    for (const r of d.rows)
      if (r.quote)
        assert.equal(text.slice(r.start, r.start + r.quote.length), r.quote);
    assert.deepEqual(restore(JSON.stringify(d)), d);
    switch (name) {
      case "restaurant":
        assert.ok(
          tasks.some((x) => x.check.includes("gallery")) &&
            tasks.some((x) => x.check.includes("invalid input")),
        );
        break;
      case "negation":
        assert.equal(tasks.length, 0);
        break;
      case "deadline":
        assert.deepEqual(
          q
            .filter((x) => x.kind === "Conflict")
            .map((x) => x.key)
            .sort(),
          ["budget", "deadline"],
        );
        break;
      case "conflict": {
        const next = decide(d, q[0], "Include login", "Agreed work");
        assert.equal(checks(next.rows).length, 2);
        assert.doesNotMatch(format(next), /No login/);
        assert.throws(() => decide(next, q[0], "Add login", "Agreed work"));
        break;
      }
      case "store":
      case "block":
      case "dates":
        assert.equal(q.filter((x) => x.kind === "Conflict").length, 1);
        break;
      case "optional":
        assert.equal(tasks.length, 0);
        break;
      case "price":
        assert.match(format(d), /\$499\.99/);
        break;
      case "booking":
      case "reference":
        assert.ok(d.rows.some((x) => x.kind === "Excluded"));
        break;
      case "hindi":
      case "hinglish":
        assert.ok(d.partial && d.warnings?.length);
        break;
      case "question":
        assert.ok(q.length);
        break;
      case "outcome":
        assert.ok(!q.some((x) => x.key === "destination"));
        assert.doesNotMatch(format(d), /@/);
        break;
      case "boundary":
        assert.ok(
          d.rows.some(
            (r) => r.kind === "Excluded" && r.text.includes("login or payment"),
          ),
        );
        break;
      case "contradiction":
        assert.equal(tasks.length, 0);
        assert.equal(
          checks(decide(d, q[0], "Build 5 pages", "Agreed work").rows).length,
          1,
        );
        break;
      case "mixed":
        assert.ok(tasks.length === 2 && !q.some((r) => r.kind === "Conflict"));
        break;
      case "long":
        assert.ok(d.partial && d.rows.some((r) => r.kind === "Excluded"));
        break;
      case "labels":
        assert.equal(tasks.length, 3);
        break;
      case "channel":
        assert.throws(() =>
          decide(d, q[0], "We are unsure. Please wait.", "Agreed work"),
        );
        assert.equal(
          checks(
            decide(d, q[0], "No confirmation needed. Remove it.", "Remove")
              .rows,
          ).length,
          1,
        );
        break;
    }
  });
test("late exclusion and repeats", () => {
  const d = analyze("Add a banner. ".repeat(55) + "No online payments.");
  assert.equal(checks(d.rows)[0].occurrences?.length, 55);
  assert.match(format(d), /No online payments/);
});
test("private notes, bad inputs and invalid imports", () => {
  const d = analyze("Design a menu. Private: test AND add PRIVATE_MARKER.");
  assert.doesNotMatch(format(d), /PRIVATE_MARKER/);
  for (const bad of ["", "x".repeat(10001)]) assert.throws(() => analyze(bad));
  d.rows[0].quote = "fabricated";
  assert.throws(() => restore(JSON.stringify(d)));
});
test("new deposit case requires a decision", () => {
  const d = analyze(
    "Create a studio booking page. No online payments. Could you take a deposit at checkout?",
  );
  assert.equal(questions(d.rows)[0].key, "deposit");
});
