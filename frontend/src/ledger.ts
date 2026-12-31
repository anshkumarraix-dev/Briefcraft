export type Line = {
  replaces?: string;
  quote: string;
  label: string;
  kind: "Extra" | "Included" | "Omit";
  hours: string;
  rate: string;
};
export type Order = {
  heading?: string;
  request: string;
  items: Line[];
  delivery: string;
  created: string;
  decision?: "Accepted" | "Declined" | "Withdrawn";
  evidence?: string;
  decided?: string;
};
export type Ledger = {
  deferred?: string[];
  scope: string;
  fee: string;
  currency: string;
  delivery: string;
  evidence: string;
  created: string;
  orders: Order[];
  sample?: boolean;
};
export const currencies = ["INR", "USD", "GBP", "EUR"];
export function units(s: string) {
  if (typeof s !== "string" || !/^\d{1,7}(?:\.\d{1,2})?$/.test(s))
    throw Error("Enter a non-negative amount with up to two decimal places.");
  const [a, b = ""] = s.split(".");
  return Number(a) * 100 + Number(b.padEnd(2, "0"));
}
export function price(line: Line) {
  if (line.kind !== "Extra") return 0;
  const h = units(line.hours),
    r = units(line.rate);
  if (!h || h > 100000 || !r)
    throw Error(
      "Each extra needs hours (up to 1,000) and a positive hourly rate.",
    );
  const amount = Math.round((h * r) / 100);
  if (!amount) throw Error("The fee rounds to zero. Check the hours and rate.");
  return amount;
}
export const extra = (o: Order) => o.items.reduce((n, l) => n + price(l), 0);
export const money = (n: number, c: string) =>
  new Intl.NumberFormat(c === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency: c,
    minimumFractionDigits: n % 100 ? 2 : 0,
  }).format(n / 100);
export function totals(book: Ledger, until = book.orders.length) {
  let agreed = units(book.fee),
    pending = 0,
    delivery = book.delivery;
  for (const o of book.orders.slice(0, until)) {
    if (o.decision === "Accepted") {
      agreed += extra(o);
      delivery = o.delivery;
    } else if (!o.decision) pending += extra(o);
  }
  return { agreed, pending, delivery };
}
export function terms(book: Ledger) {
  const lines = book.scope
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
  for (const o of book.orders)
    if (o.decision === "Accepted") {
      for (const l of o.items) {
        if (l.kind === "Omit") continue;
        if (l.replaces) lines.splice(lines.indexOf(l.replaces), 1);
        if (l.kind === "Extra" || l.replaces)
          lines.push("Added or clarified · " + l.label);
      }
    }
  return lines.join("\n");
}
export function related(scope: string, request: string) {
  const words = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .match(/[\p{L}\d]{3,}/gu)
        ?.filter(
          (w) =>
            ![
              "the",
              "add",
              "for",
              "and",
              "can",
              "you",
              "our",
              "with",
              "include",
              "please",
              "need",
              "this",
              "that",
              "also",
              "work",
              "agreed",
              "extra",
              "added",
              "clarified",
            ].includes(w),
        ),
    );
  const query = words(request);
  return scope
    .split("\n")
    .map((text) => ({
      text,
      score: [...words(text)].filter((w) => query.has(w)).length,
    }))
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((x) => x.text);
}
export function checkBook(b: Ledger) {
  const valid = (s: string, n = 150) =>
    typeof s === "string" && !!s.trim() && s.length <= n && !s.includes("\0");
  const time = (s: string) => valid(s, 32) && Number.isFinite(Date.parse(s));
  if (
    !b ||
    !valid(b.scope, 16000) ||
    !valid(b.delivery) ||
    !valid(b.evidence, 240) ||
    !time(b.created) ||
    !currencies.includes(b.currency) ||
    !Array.isArray(b.orders) ||
    b.orders.length > 50 ||
    (b.sample !== undefined && typeof b.sample !== "boolean")
  )
    throw Error(
      "Check the scope, deadline and agreement reference. Maximum 50 changes per project.",
    );
  units(b.fee);
  checkScope(b.scope);
  if (
    b.deferred !== undefined &&
    (!Array.isArray(b.deferred) ||
      b.deferred.length > 500 ||
      !b.deferred.every((x) => valid(x, 30000)))
  )
    throw Error("Invalid deferred questions.");
  b.orders.forEach((o, i) => {
    if (o.heading !== undefined && !valid(o.heading, 500))
      throw Error("Check the project title.");
    if (
      !valid(o.request, 3000) ||
      !valid(o.delivery) ||
      !time(o.created) ||
      !Array.isArray(o.items) ||
      !o.items.length ||
      o.items.length > 20 ||
      o.items.every((l) => l.kind === "Omit")
    )
      throw Error(
        "Provide the new delivery terms and at least one included or extra item.",
      );
    if (
      o.decision !== undefined
        ? !["Accepted", "Declined", "Withdrawn"].includes(o.decision) ||
          !valid(o.evidence || "", 240) ||
          !time(o.decided || "")
        : i !== b.orders.length - 1
    )
      throw Error("Record a decision before creating another proposal.");
    const prior = terms({ ...b, orders: b.orders.slice(0, i) }).split("\n");
    const used = new Set<string>();
    for (const l of o.items) {
      if (l.replaces !== undefined) {
        if (
          !valid(l.replaces, 16000) ||
          l.kind === "Omit" ||
          used.has(l.replaces) ||
          !prior.includes(l.replaces)
        )
          throw Error("Choose each earlier term only once.");
        used.add(l.replaces);
      }
      if (
        !valid(l.label, 500) ||
        !valid(l.quote, 3000) ||
        !o.request.includes(l.quote) ||
        !["Extra", "Included", "Omit"].includes(l.kind) ||
        typeof l.hours !== "string" ||
        typeof l.rate !== "string"
      )
        throw Error(
          "Describe each item in up to 500 characters and classify it.",
        );
      if (
        !["Declined", "Withdrawn"].includes(o.decision || "") &&
        clashes(prior.join("\n"), l).length
      )
        throw Error(
          "Resolve the overlapping exclusion before preparing the proposal.",
        );
      price(l);
    }
    if (!o.decision)
      checkScope(
        terms({
          ...b,
          orders: [...b.orders.slice(0, i), { ...o, decision: "Accepted" }],
        }),
      );
  });
  checkScope(terms(b));
  return b;
}
export function proposalText(book: Ledger, i: number, name: string) {
  const o = book.orders[i],
    base = totals(book, i),
    fmt = (n: number) => money(n, book.currency);
  return [
    o.heading || name,
    (book.sample ? "SAMPLE · " : "") +
      "Change " +
      String(i + 1).padStart(2, "0") +
      " · " +
      (o.decision
        ? o.decision + " (recorded by preparer)"
        : "Awaiting client confirmation"),
    "",
    ...o.items.map(
      (l) =>
        (l.replaces ? "Replaces · " + l.replaces + "\n" : "") +
        (l.kind === "Extra"
          ? "+ " +
            l.label +
            " — " +
            l.hours +
            " h × " +
            fmt(units(l.rate)) +
            "/h = " +
            fmt(price(l))
          : l.kind === "Included"
            ? "Included · " + l.label
            : "Outside proposal · " + l.label),
    ),
    "",
    "Existing fee · " + fmt(base.agreed),
    "Additional fee · " + fmt(extra(o)),
    (o.decision === "Accepted" ? "Revised" : "Proposed") +
      " total · " +
      fmt(base.agreed + extra(o)),
    "Delivery before change · " + base.delivery,
    "Delivery with change · " + o.delivery,
    "",
    o.decision && o.decision !== "Accepted"
      ? "Existing terms remain unchanged."
      : o.decision
        ? "Other agreed terms remain unchanged."
        : "Please confirm the work, additional fee and delivery terms in writing before we proceed. Other agreed terms remain unchanged.",
  ].join("\n");
}

// Conservative lexical guard. Shared terms are reviewed by a person.
const negative =
  /\b(?:excluded?|excluding|without|no|omit(?:ted)?|not included|out of scope|do not|don't|must not)\b/i;
function concepts(s: string) {
  return new Set(
    (
      s
        .toLowerCase()
        .replace(
          /\bonline payments?\b|\b(?:checkout|payments?|stripe|razorpay|upi)\b/g,
          "payment",
        )
        .replace(/\bsign[ -]?in\b|\blog[ -]?in\b/g, "login")
        .replace(/\be-mail/g, "email")
        .replace(/\b(?:contact|booking) form/g, (x) => x.replace(" ", ""))
        .match(/[\p{L}\d]{3,}/gu) || []
    )
      .map((w) => w.replace(/s$/, ""))
      .filter(
        (w) =>
          !"the add for and with new excluded without agreed work scope include included not online page website client project extra request support added clarified form"
            .split(" ")
            .includes(w),
      ),
  );
}
export function clashes(scope: string, l: Line) {
  if (l.kind === "Omit" || !l.kind) return [];
  const text = l.label + " " + l.quote,
    words = concepts(text);
  return scope
    .split("\n")
    .filter(
      (s) =>
        s !== l.replaces &&
        negative.test(s) &&
        [...concepts(s)].some((w) => words.has(w)),
    );
}
export function checkScope(scope: string) {
  const lines = scope
    .split("\n")
    .map((t) => t.trim())
    .filter(Boolean);
  if (new Set(lines.map((x) => x.toLowerCase())).size !== lines.length)
    throw Error("Remove duplicate agreement lines.");
  const blocked = lines.filter((t) => negative.test(t)).join("\n");
  for (const t of lines)
    if (!negative.test(t)) {
      const hit = clashes(blocked, {
        quote: t,
        label: t,
        kind: "Included",
        hours: "",
        rate: "",
      })[0];
      if (hit)
        throw Error(
          "Check these opposing terms before recording: " + hit + " / " + t,
        );
    }
}
