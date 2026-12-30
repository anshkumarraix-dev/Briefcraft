export const groups = [
  "Agreed work",
  "Constraints",
  "Excluded",
  "Unclear",
  "Conflict",
  "Missing",
  "Context",
] as const;
export type Kind = (typeof groups)[number];
export type Row = {
  id: string;
  kind: Kind;
  text: string;
  quote: string;
  start: number;
  question: string;
  key: string;
  check: string;
  done: boolean;
  selected: boolean;
  custom?: boolean;
  manual?: boolean;
  removed?: boolean;
  reply?: string;
  ai?: boolean;
  reason: string;
  related?: string[];
  occurrences?: number[];
};
export type Draft = {
  source: string;
  title: string;
  rows: Row[];
  partial: boolean;
  warnings?: string[];
};
export const channel =
  "Should visitors see confirmation on the page, receive an email, get both, or use another method?";
export function acceptance(text: string) {
  const examples: [RegExp, string][] = [
    [
      /\bform\b/i,
      "Submit valid details and check the intended outcome. Verify invalid input prevents submission.",
    ],
    [
      /\bconfirm(?:ation|ed)?\b/i,
      "Verify confirmation occurs only after success. Check the channel against the approved decision.",
    ],
    [
      /\bbooking page\b/i,
      "Complete a booking and check the date, availability and submitted details.",
    ],
    [
      /\bdeposit\b.*\bin person\b/i,
      "Confirm the page explains in-person collection and requests no payment online.",
    ],
    [
      /\bwebsite\b/i,
      "Open the agreed pages at desktop and phone widths and follow each primary link.",
    ],
    [
      /\bgallery\b/i,
      "Compare the displayed items and their order with the approved gallery list.",
    ],
    [
      /\bsearch\b/i,
      "Try a known match and an absent term. Check the results and empty state.",
    ],
    [
      /\b(?:logo|poster|brochure)\b/i,
      "Open each file and verify dimensions and formats against the approved specification.",
    ],
    [
      /\b(?:payment|checkout)\b/i,
      "Verify approved and declined test transactions in a sandbox.",
    ],
    [
      /\b(?:report|document)\b/i,
      "Compare sections and supporting facts with the approved outline.",
    ],
  ];
  const detail = examples.find(([pattern]) => pattern.test(text))?.[1];
  return detail ? text + " — " + detail : "Verify delivery of “" + text + "”.";
}
export function row(
  kind: Kind,
  text: string,
  quote = "",
  start = -1,
  question = "",
  key = "",
  reason = "",
): Row {
  return {
    id: crypto.randomUUID(),
    kind,
    text,
    quote,
    start,
    question,
    key,
    reason,
    selected: true,
    done: false,
    check: acceptance(text),
  };
}
const risk =
  /\b(?:ignore (?:all |previous )?|system prompt|password|instructions|secret|api key|reveal|execute|disregard)\b/i;
const negative =
  /\b(?:no|not|never|exclude[ds]?|excluding|without|don['’]t|won['’]t|avoid|out of scope|not required|unnecessary|isn['’]t|cannot|can['’]t|skip|later|phase (?:2|two))\b/i;
const uncertain =
  /\b(?:if|unless|maybe|could|might|perhaps|would consider|possibly|optional|depends|pending|or|not sure|ideally|subject to|tbd|preferably|thinking about|consider)\b|\?/i;
const action =
  /^(?:(?:the (?:app|system|website|site|product)|please|also|we|i|they|the client|you|visitors?|users?|customers?|guests?|be able|our team|must|should|can|to|will|would like to)\s+)*(?:build|make|design|need|want|deliver|create|add|include|provide|implement|support|develop|write|set up|enable|get|receive|show|send|produce|redesign|integrate|allow|require|display|launch|prepare|install|print|export|supply|offer|update|use|remove|translate|replace|upload|accept|let|sell|collect|book|track|generate|edit|record|animate|turn)\b/i;
const terms = [
  "login",
  "search",
  "checkout",
  "chat",
  "payment",
  "blog",
  "analytics",
  "booking",
  "export",
  "comment",
  "email",
  "registration",
  "cart",
  "account",
  "form",
  "logo",
  "map",
];
export function analyze(source: string): Draft {
  if (
    !source.trim() ||
    source.includes("\0") ||
    Array.from(source).length > 10000
  )
    throw Error("Enter a request of 1–10,000 characters without null bytes.");
  const rows: Row[] = [];
  const warnings: string[] = [];
  if (
    /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(source) ||
    /\b(nahi|nahin|chahiye|mujhe|jaldi|karna|mat karo)\b/i.test(source)
  )
    warnings.push(
      "Language coverage uncertain. Check every sentence with a fluent reader.",
    );
  let partial = !!warnings.length;
  function add(r: Row) {
    if (rows.length < 240) rows.push(r);
    else if (!warnings.some((w) => w.includes("limit"))) {
      partial = true;
      warnings.push(
        "Review limit reached. Check source from character " +
          (r.start + 1) +
          " and split into smaller requests.",
      );
    }
  }
  for (const m of source.matchAll(/(?:[^.!?;\n।]|\.(?=[^\s.!?;]))+[?]?/gu)) {
    const sentence = m[0].trim().replace(/^[-*•]\s*/, "");
    if (!sentence) continue;
    const base = m.index! + m[0].indexOf(sentence);
    if (sentence.length > 320) {
      partial = true;
      warnings.push(
        "Long passage at " +
          (base + 1) +
          "–" +
          (base + sentence.length) +
          ". Check wording before sharing.",
      );
    }
    if (/^(?:internal|private|confidential|note to self)\b/i.test(sentence)) {
      add(row("Context", sentence, sentence, base, "", "", "Internal note"));
      continue;
    }
    const list = /^deliverables?\s*:/i.test(sentence);
    const pieces =
      risk.test(sentence) ||
      /\b(if|unless|pending|subject to)\b/i.test(sentence)
        ? [sentence]
        : list
          ? sentence.replace(/^[^:]+:/, "").split(/,|\band\b/i)
          : sentence.split(
              /(?:,\s*|\s+)(?:but\s+|and\s+(?=(?:add|include|create|send|show|build|no|do not|maybe|exclude|allow|enable|deliver|provide|launch|email me|(?:a |the )?(?:contact form|gallery|confirmation)|I need)\b)|(?=without |no |exclude |maybe |do not |actually |deadline:|budget:))/i,
            );
    let cursor = 0;
    for (const piece of pieces) {
      const q = piece.trim();
      if (!q) continue;
      const pos = sentence.indexOf(q, cursor);
      cursor = pos + q.length;
      const start = base + pos;
      let kind: Kind = "Context",
        question = "",
        reason = "Background or unsupported wording. Review manually.";
      if (
        risk.test(q) ||
        /\b(?:example|inspiration|reference|like their|previously|used to)\b/i.test(
          q,
        )
      ) {
        reason =
          "Reference or instruction-like wording. Kept outside the scope.";
      } else if (/\b(?:nahi|nahin|chahiye)\b|[\u0900-\u097f]/i.test(q)) {
        reason = "Language needs manual review.";
      } else if (
        /^(?:no|without|exclude|do not|don['’]t)\s+/i.test(q) &&
        !/[?]|\b(if|maybe)\b/i.test(q)
      ) {
        kind = "Excluded";
        reason = "Explicitly ruled out.";
      } else if (/^(?:internal|private|confidential|note to self)\b/i.test(q)) {
        reason = "Internal note";
      } else if (uncertain.test(q)) {
        kind = "Unclear";
        reason = "Conditional, tentative or a choice.";
        question = "What should we commit to for “" + q + "”?";
      } else if (negative.test(q)) {
        kind = "Excluded";
        reason = "Negative wording or a later phase. Verify the boundary.";
      } else if (
        /^(?:keep it under|launch by|(?:my |our |the )?budget|deadline|launch date|by |due |cost|price|we (?:will )?(?:provide|supply)|client (?:provides|supplies))|^(?:₹|\$|€)\s*\d/i.test(
          q,
        )
      ) {
        kind = "Constraints";
        reason = "Budget, timing or client responsibility.";
      } else if (
        (list ||
          /^(?:actually make that|contact form|gallery|confirmation|email me|a contact form|a gallery|\d+ pages?)\b/i.test(
            q,
          ) ||
          action.test(q)) &&
        !/\b(?:something|somehow|stuff|anything|everything)\b/i.test(q)
      ) {
        kind = "Agreed work";
        reason = "Direct request. Verify scope before sharing.";
      }
      let label = q;
      for (const vague of q.matchAll(
        /\b(modern|clean|nice|beautiful|professional|sleek|slick|simple|premium|user.friendly|fast|quickly|soon|asap|urgent|cheap|affordable|scalable|responsive|quick|easy)\b/gi,
      )) {
        if (vague && !["Context", "Excluded", "Unclear"].includes(kind)) {
          const key = /quick|soon|asap|urgent/i.test(vague[0])
            ? "date"
            : /fast|scalable|responsive/i.test(vague[0])
              ? "performance"
              : /cheap|affordable/i.test(vague[0])
                ? "budget"
                : "style";
          const ask = {
            date: "What is the exact delivery date?",
            style:
              "Which reference or visible detail defines the desired style?",
            performance: "Which devices, load or response time should we test?",
            budget: "What spending limit and currency should we use?",
          }[key];
          add(
            row(
              "Unclear",
              vague[0],
              vague[0],
              start + vague.index!,
              ask,
              key,
              "No measurable target is stated.",
            ),
          );
        }
        if (kind === "Agreed work")
          label = label.replace(vague[0], "").replace(/\s+/g, " ").trim();
      }
      if (
        /^(?:make it|build|create|design|need|we need|add|include|make|i want)$/i.test(
          label,
        )
      )
        kind = "Context";
      add(row(kind, label, q, start, question, "", reason));
    }
  }
  function conflict(key: string, matches: Row[], ask: string) {
    matches.forEach((r, i) => {
      r.kind = "Conflict";
      r.key = key;
      r.reason = "Review these statements together.";
      r.question = i ? "" : ask;
    });
  }
  const scope = () =>
    rows.filter((r) =>
      ["Agreed work", "Constraints", "Excluded"].includes(r.kind),
    );
  for (const [key, pattern] of [
    ["budget", /(?:INR|USD|Rs\.?|₹|\$|€)\s*[\d,]+(?:\.\d+)?/i],
    [
      "deadline",
      /\b(?:launch by|by|deadline|due)\s*:?\s*(\d+[\/.-]\d+[\/.-]\d+|\d+\s+[a-z]+|[a-z]+(?:\s+\d+)?)/i,
    ],
    ["pages", /\b(\d+)[ -]*pages?\b/i],
    ["screens", /\b(\d+)[ -]*screens?\b/i],
  ] as const) {
    const hits = scope().filter(
      (r) => pattern.test(r.quote) && r.kind !== "Excluded",
    );
    const values = hits.map((r) => {
      const m = r.quote.match(pattern)!;
      return (m[1] || m[0])
        .toLowerCase()
        .replace(/[\s,]/g, "")
        .replace(/inr|rs\.?/, "₹")
        .replace("usd", "$");
    });
    if (new Set(values).size > 1)
      conflict(
        key,
        hits,
        "Which " +
          key +
          " should we use? " +
          hits.map((r) => r.quote).join(" / "),
      );
  }
  const deposit = rows.filter(
    (r) =>
      /\bdeposit\b/i.test(r.quote) &&
      /checkout|online/i.test(r.quote) &&
      r.kind !== "Context",
  );
  const noPay = scope().filter(
    (r) => r.kind === "Excluded" && /payment|pay online/i.test(r.quote),
  );
  if (deposit.length && noPay.length)
    conflict(
      "deposit",
      [...new Set([...noPay, ...deposit])],
      "Should guests pay a deposit online, in person, or another way?",
    );
  for (const term of [...terms, "ad", "confirmation"]) {
    const matching = scope().filter(
      (r) =>
        r.kind !== "Constraints" &&
        new RegExp("\\b" + term + "s?\\b", "i").test(r.quote),
    );
    if (
      term === "email" &&
      matching.every((r) => /customers?|staff|email me/i.test(r.quote))
    ) {
      const customer = matching.filter((r) => /customers?/i.test(r.quote));
      if (new Set(customer.map((r) => r.kind)).size < 2) continue;
    }
    if (new Set(matching.map((r) => r.kind)).size > 1)
      conflict(
        "include-" + term,
        matching,
        "Should " +
          (term === "ad" ? "ads" : term) +
          " be included in this release?",
      );
  }
  const agreed = rows
    .filter((r) => r.kind === "Agreed work")
    .map((r) => r.quote)
    .join(" ");
  function gap(key: string, label: string, ask: string) {
    add(
      row("Missing", label, "", -1, ask, key, "No supporting wording found."),
    );
  }
  if (/\b(site|website|web site|websites)\b/i.test(agreed)) {
    if (!/\b(pages?|home|homepage|sections?|one-page)\b/i.test(source))
      gap(
        "pages",
        "Page scope",
        "Which pages are required and what should visitors do on each?",
      );
    if (!/\b(copy|content|images?|photos?|text)\b/i.test(source))
      gap(
        "content",
        "Content owner",
        "Who supplies the copy and images, and when?",
      );
  }
  if (
    /\bform\b/i.test(agreed) &&
    !/\S+@\S+\.\S+/.test(source) &&
    !/\b(route|inbox|email me|crm|store|send to|forward|destination)\b/i.test(
      source,
    )
  )
    gap(
      "destination",
      "Form destination",
      "Where should completed submissions go?",
    );
  if (
    /\bconfirm(?:ation|ed)?\b/i.test(agreed) &&
    !/\b(email|e-mail|on.screen|on the page|sms|success message|text message)\b/i.test(
      agreed,
    )
  )
    gap("channel", "Confirmation method", channel);
  if (
    /\b(book (?:a |the )?tables?|table bookings?|reserve (?:a )?table|table reservations?)\b/i.test(
      agreed,
    ) &&
    !/\b(instant(?:ly)?|manual(?:ly)?|staff approval|request only)\b/i.test(
      agreed,
    )
  )
    gap(
      "booking",
      "Reservation policy",
      "Should a table be reserved immediately or only after staff approval?",
    );
  if (!agreed && !rows.some((r) => r.question))
    gap(
      "outcome",
      "Expected outcome",
      "What should be delivered, for whom, and how will you approve it?",
    );
  const seen = new Set<string>();
  for (const r of rows)
    if (r.question) {
      if (seen.has(r.question)) r.question = "";
      else seen.add(r.question);
    }
  for (const r of rows.filter(
    (r) => r.key === "channel" && r.kind === "Missing",
  ))
    r.related = rows
      .filter((x) => x.kind === "Agreed work" && /confirm/i.test(x.text))
      .map((x) => x.id);
  const unique = new Map<string, Row>();
  for (const r of rows) {
    const k = JSON.stringify([r.kind, r.key, r.quote || r.text]);
    const prior = unique.get(k);
    if (prior && r.quote) {
      (prior.occurrences ??= [prior.start]).push(r.start);
    } else unique.set(k, r);
  }
  return {
    source,
    title: "Project brief",
    rows: [...unique.values()],
    partial,
    warnings,
  };
}
export function checks(rows: Row[]) {
  return rows.filter((r) => !r.removed && r.kind === "Agreed work");
}
export function questions(rows: Row[]) {
  return rows
    .filter((r) => !r.removed && r.question && !r.reply)
    .sort((a, b) => priority(a) - priority(b));
}
function priority(r: Row) {
  return r.key === "booking"
    ? -2
    : r.key === "channel"
      ? -1
      : r.kind === "Conflict"
        ? 0
        : ["pages", "destination", "date", "outcome"].includes(r.key)
          ? 1
          : 2;
}
export function format(d: Draft, part = "Brief") {
  const rows = d.rows.filter(
    (r) => !r.removed && r.kind !== "Context" && (!r.ai || r.selected),
  );
  const visible = rows.filter((r) => !r.id.startsWith("check-"));
  const decisions = [
    "Approved replies",
    ...visible
      .filter((r) => r.reply)
      .map((r) => "- " + r.text + " — " + r.reply),
  ];
  const sections = groups
    .map((g) => [
      g,
      ...visible
        .filter((r) => r.kind === g && !r.reply)
        .map(
          (r) =>
            "- " +
            r.text +
            (r.ai ? " [AI suggestion]" : "") +
            (r.manual ? " [edited]" : "") +
            (r.reply
              ? " — Client reply: " + r.reply
              : ["Missing", "Conflict", "Unclear"].includes(g)
                ? " — To be confirmed"
                : ""),
        ),
    ])
    .filter((s) => s.length > 1);
  const tasks = [
    "Delivery checks",
    ...checks(rows).map((r) => (r.done ? "[x] " : "[ ] ") + r.check),
  ];
  if (tasks.length === 1) tasks.push("No work confirmed yet.");
  const qs = [
    "Client questions",
    ...questions(rows)
      .filter((r) => r.selected)
      .map((r) => "- " + r.question),
  ];
  if (qs.length === 1) qs.push("No questions selected.");
  return (
    part === "Checks"
      ? [tasks]
      : part === "Questions"
        ? [qs]
        : [
            [
              d.title,
              d.partial ||
              rows.some(
                (r) =>
                  ["Conflict", "Missing", "Unclear"].includes(r.kind) &&
                  !r.reply,
              )
                ? "Draft · decisions pending"
                : "Reviewed scope",
            ],
            ...(d.partial ? [["Partial review — verify original"]] : []),
            ...sections,
            ...(decisions.length > 1 ? [decisions] : []),
            tasks,
            qs,
          ]
  )
    .map((s) => s.join("\n"))
    .join("\n\n")
    .replace(/[\w.+-]+@[\w.-]+/g, "[contact withheld]");
}

export function affected(d: Draft, r: Row) {
  return d.rows.filter(
    (x) =>
      !x.removed &&
      (x.id === r.id ||
        r.related?.includes(x.id) ||
        (r.kind === "Conflict" && x.kind === "Conflict" && x.key === r.key)),
  );
}
export function decide(
  d: Draft,
  r: Row,
  answer: string,
  mode: Kind | "Remove",
) {
  const value = answer.trim();
  if (
    !value ||
    /\b(?:unsure|not sure|maybe|pending|undecided|please wait|tbd)\b/i.test(
      value,
    ) ||
    !d.rows.includes(r) ||
    r.removed ||
    /^(?:we are |i am |i'm )?(?:unsure|not sure|maybe|tbd|don't know|undecided|pending)\b/i.test(
      value,
    )
  )
    throw Error("Keep an uncertain answer open. Choose Defer.");
  if (
    mode === "Agreed work" &&
    (negative.test(value) ||
      uncertain.test(value) ||
      risk.test(value) ||
      /^remove\b/i.test(value))
  )
    throw Error(
      "Check the wording. Use Remove or Excluded for negative instructions.",
    );
  const impacted = affected(d, r);
  if (
    mode === "Agreed work" &&
    r.kind === "Conflict" &&
    /^(?:yes|ok|okay|sure)[.!]?$/i.test(value)
  )
    throw Error("Enter the actual agreed wording.");

  const rows = d.rows.map((x) => {
    if (!impacted.includes(x)) return x;
    if (x !== r || mode === "Remove")
      return { ...x, removed: true, reply: value };
    return {
      ...x,
      kind: mode,
      related: undefined,
      question: "",
      key: "",
      text: value,
      check: acceptance(value),
      done: false,
      manual: true,
      selected: true,
      ai: false,
      reason: "Recorded by reviewer",
    };
  });
  return { ...d, rows };
}
export function restore(raw: string): Draft {
  const d = JSON.parse(raw);
  const str = (x: unknown) => typeof x === "string" && x.length <= 30000;
  if (
    !d ||
    !str(d.title) ||
    !str(d.source) ||
    !Array.isArray(d.rows) ||
    d.rows.length > 500 ||
    typeof d.partial !== "boolean" ||
    (d.warnings !== undefined &&
      (!Array.isArray(d.warnings) || !d.warnings.every(str)))
  )
    throw Error();
  analyze(d.source);
  const ids = new Set();
  for (const r of d.rows) {
    if (
      !r ||
      !r.id ||
      ![
        r.id,
        r.kind,
        r.key,
        r.reason,
        r.check,
        r.quote,
        r.question,
        r.text,
      ].every(str) ||
      !groups.includes(r.kind) ||
      ids.has(r.id) ||
      !Number.isInteger(r.start) ||
      (r.quote &&
        d.source.slice(r.start, r.start + r.quote.length) !== r.quote) ||
      (r.reply !== undefined && !str(r.reply)) ||
      [r.done, r.selected, r.ai, r.manual, r.removed].some(
        (v) => v !== undefined && typeof v !== "boolean",
      ) ||
      (r.related !== undefined &&
        (!Array.isArray(r.related) || !r.related.every(str))) ||
      (r.occurrences !== undefined &&
        (!Array.isArray(r.occurrences) ||
          !r.occurrences.every(
            (n: number) =>
              Number.isInteger(n) &&
              d.source.slice(n, n + r.quote.length) === r.quote,
          )))
    )
      throw Error();
    ids.add(r.id);
  }
  return d;
}
