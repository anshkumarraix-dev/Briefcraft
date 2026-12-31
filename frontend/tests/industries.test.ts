import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze, checks, questions, format } from "../src/rules.ts";
import { industries, field } from "../src/industries.ts";
for (const sector of industries)
  test(
    sector.name + " example has real checks, anchored evidence and a question",
    () => {
      const d = analyze(sector.example);
      const work = checks(d.rows);
      assert.ok(work.length > 0);
      assert.ok(questions(d.rows).length);
      assert.ok(work.some((r) => field(r.text)?.name === sector.name));
      assert.ok(
        work.every(
          (x) =>
            x.check &&
            d.source.slice(x.start, x.start + x.quote.length) === x.quote,
        ),
      );
      assert.ok(!format(d).includes("Olive & Co."));
    },
  );
test("unfamiliar campaign and venue questions", () => {
  const d = analyze(
    "Organize a spring concert. Plan a ticket campaign. No ads.",
  );
  assert.ok(questions(d.rows).some((x) => /attendees/.test(x.question)));
  assert.ok(questions(d.rows).some((x) => /outcome/.test(x.question)));
  assert.ok(!checks(d.rows).some((x) => x.text === "No ads"));
});
test("no format question if already answered", () => {
  assert.ok(
    !questions(analyze("Design a brand identity in SVG.").rows).some(
      (r) => r.key === "field-Brand identity",
    ),
  );
});
test("launch assets and attribution are not dates", () => {
  const d = analyze(
    "Produce a launch video. Include a soundtrack by Ravi. Deadline: 12 May.",
  );
  assert.equal(checks(d.rows).length, 2);
  assert.ok(!d.rows.some((x) => x.kind === "Conflict"));
});

test("A booking calendar has an availability check",()=>{
  assert.match(checks(analyze("Add a booking calendar.").rows)[0].check,/availability/);
});
test("Dashboard checks describe the refresh interval",()=>{
  assert.match(checks(analyze("Add a dashboard.").rows)[0].check,/refresh interval/);
});
