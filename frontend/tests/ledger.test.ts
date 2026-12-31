import test from "node:test";
import assert from "node:assert/strict";
import {
  type Ledger,
  type Order,
  checkBook,
  units,
  extra,
  totals,
  proposalText,
  terms,
  related,
} from "../src/ledger.ts";
import { restore, analyze } from "../src/rules.ts";
import { handoff } from "../src/studioTools.ts";
const created = "2026-12-30T00:00:00Z";
const item = {
  quote: "Add checkout",
  label: "Card checkout",
  kind: "Extra" as const,
  hours: "2.25",
  rate: "1200.50",
};
const order: Order = {
  request: "Add checkout (private remark)",
  created,
  items: [item],
  delivery: "April",
};
const book: Ledger = {
  created,
  scope: "One catalogue",
  delivery: "March",
  currency: "INR",
  fee: "30000",
  evidence: "priv-ref",
  orders: [order],
};
test("Decimal fees round per line to minor units", () => {
  assert.equal(extra(order), 270113);
  assert.equal(
    extra({
      ...order,
      items: [
        { ...item, kind: "Included" },
        { ...item, kind: "Omit" },
      ],
    }),
    0,
  );
});
test("Proposal is not revenue and leaves date intact", () => {
  assert.deepEqual(totals(book), {
    agreed: 3000000,
    pending: 270113,
    delivery: "March",
  });
  assert.doesNotMatch(terms(book), /checkout/);
});
test("Declines leave fee and deadline untouched", () => {
  const b = {
    ...book,
    orders: [
      {
        ...order,
        decision: "Declined" as const,
        decided: created,
        evidence: "ref",
      },
    ],
  };
  assert.deepEqual(totals(checkBook(b)), {
    agreed: 3000000,
    pending: 0,
    delivery: "March",
  });
});
test("Acceptance recorded once, survives a private project round trip", () => {
  const ledger = {
    ...book,
    orders: [
      {
        ...order,
        decision: "Accepted" as const,
        decided: created,
        evidence: "private reply",
      },
    ],
  };
  const d = restore(
    JSON.stringify({ ...analyze("Create a catalogue."), ledger }),
  );
  assert.equal(totals(d.ledger!).agreed, 3270113);
  assert.equal(totals(d.ledger!).delivery, "April");
  assert.match(handoff(d), /Card checkout/);
  assert.doesNotMatch(handoff(d), /private reply|priv-ref|private remark/);
});
test("Untrusted snapshots cannot introduce unsupported fees or approvals without references", () => {
  for (const v of ["1e3", "-20", "Infinity", "1.009", "0xF", "5,000"])
    assert.throws(() => units(v));
  for (const o of [
    { ...order, decision: "Accepted" },
    { ...order, items: [{ ...item, quote: "fake" }] },
    { ...order, items: [{ ...item, rate: "-1" }] },
  ])
    assert.throws(() => checkBook({ ...book, orders: [o] } as Ledger));
  assert.throws(() => checkBook({ ...book, orders: [order, order] }));
});
test("Quote does not include evidence or raw follow-up", () => {
  const text = proposalText(book, 0, "Shop");
  assert.doesNotMatch(text, /private remark|priv-ref/);
  assert.match(text, /Awaiting client confirmation/);
});
test("Comparison highlights previous exclusions without setting a price", () => {
  assert.deepEqual(
    related("Contact form\nExcluded · Online payments", "Add online payments"),
    ["Excluded · Online payments"],
  );
});
test("Earlier term stays in place until acceptance and disappears afterward", () => {
  const l = { ...item, replaces: book.scope };
  const o = { ...order, items: [l] };
  assert.equal(terms({ ...book, orders: [o] }), book.scope);
  const updated = checkBook({
    ...book,
    orders: [{ ...o, decision: "Accepted", evidence: "ref", decided: created }],
  });
  assert.doesNotMatch(terms(updated), /catalogue/);
  assert.match(terms(updated), /Card checkout/);
  assert.throws(() =>
    checkBook({ ...book, orders: [{ ...o, items: [l, l] }] }),
  );
});
test("Withdrawals stay in history without affecting price or current scope", () => {
  const b = checkBook({
    ...book,
    orders: [
      {
        ...order,
        decision: "Withdrawn",
        evidence: "Correction",
        decided: created,
      },
    ],
  });
  assert.deepEqual(totals(b), {
    agreed: 3000000,
    pending: 0,
    delivery: "March",
  });
  assert.equal(terms(b), book.scope);
});
test("An excluded payment cannot slip through an unchanged dropdown", () => {
  for (const scope of [
    "No online payments",
    "Excluded · Online payments",
    "Without Stripe",
  ]) {
    for (const kind of ["Extra", "Included"] as const) {
      const o = { ...order, items: [{ ...item, kind }] };
      assert.throws(
        () => checkBook({ ...book, scope, orders: [o] }),
        /exclusion/,
      );
      const clean = checkBook({
        ...book,
        scope,
        orders: [{ ...o, items: [{ ...item, kind, replaces: scope }] }],
      });
      assert.equal(terms(clean), scope);
    }
  }
});
test("Opposing baseline terms and contradictory proposals require correction", () => {
  assert.throws(
    () =>
      checkBook({
        ...book,
        orders: [],
        scope: "No online payments\nAdd checkout",
      }),
    /opposing/,
  );
  assert.throws(
    () =>
      checkBook({
        ...book,
        scope: "Include checkout",
        orders: [
          { ...order, items: [{ ...item, label: "No online payments" }] },
        ],
      }),
    /opposing/,
  );
});
test("Deferred questions survive handoff without disclosing agreement evidence", () => {
  const d = analyze("Build a website. Add a photo gallery.");
  d.ledger = checkBook({ ...book, deferred: ["Who supplies the photos?"] });
  const output = handoff(d);
  assert.match(output, /Who supplies the photos\?.*To be confirmed/);
  assert.doesNotMatch(output, /priv-ref/);
  assert.throws(() =>
    checkBook({ ...book, deferred: [null as unknown as string] }),
  );
});
