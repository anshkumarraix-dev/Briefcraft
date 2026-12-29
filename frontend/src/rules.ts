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
};
export type Draft = {
  source: string;
  title: string;
  rows: Row[];
  partial: boolean;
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
  /^(?:(?:the (?:app|system|website|site|product)|please|also|we|i|they|the client|you|visitors?|users?|customers?|our team|must|should|can|to|will|would like to)\s+)*(?:build|make|design|need|want|deliver|create|add|include|provide|implement|support|develop|write|set up|enable|get|receive|show|send|produce|redesign|integrate|allow|require|display|launch|prepare|install|print|export|supply|offer|update|use|remove|translate|replace|upload|accept|let|sell|collect|book|track|generate|edit|record|animate|turn)\b/i;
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
  let partial = false;
  function add(r: Row) {
    if (rows.length < 40) rows.push(r);
    else partial = true;
  }
  for (const m of source.matchAll(/[^.!?;\n]+[?]?/gu)) {
    const sentence = m[0].trim().replace(/^[-*•]\s*/, "");
    if (!sentence) continue;
    const base = m.index! + m[0].indexOf(sentence);
    if (Array.from(sentence).length > 320) {
      partial = true;
      continue;
    }
    const pieces =
      risk.test(sentence) ||
      /\b(if|unless|pending|subject to)\b/i.test(sentence)
        ? [sentence]
        : sentence.split(
            /(?:,\s*|\s+)(?:but\s+|and\s+(?=(?:add|include|create|send|show|build|no|do not|maybe|exclude|allow|enable|deliver|provide)\b)|(?=without |no |exclude |maybe |do not ))/i,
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
      } else if (/^no\s+/i.test(q) && !/[?]|\b(if|maybe)\b/i.test(q)) {
        kind = "Excluded";
        reason = "Explicitly ruled out.";
      } else if (uncertain.test(q)) {
        kind = "Unclear";
        reason = "Conditional, tentative or a choice.";
        question = "What should we commit to for “" + q + "”?";
      } else if (negative.test(q)) {
        kind = "Excluded";
        reason = "Negative wording or a later phase. Verify the boundary.";
      } else if (
        /^(?:budget|deadline|launch date|by |due |cost|price|we (?:will )?(?:provide|supply)|client (?:provides|supplies))|^(?:₹|\$|€)\s*\d/i.test(
          q,
        )
      ) {
        kind = "Constraints";
        reason = "Budget, timing or client responsibility.";
      } else if (
        action.test(q) &&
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
  for (const term of terms) {
    const matching = rows.filter(
      (r) =>
        new RegExp("\\b" + term + "s?\\b", "i").test(r.quote) &&
        ["Agreed work", "Excluded"].includes(r.kind),
    );
    if (new Set(matching.map((r) => r.kind)).size > 1)
      for (const [i, r] of matching.entries()) {
        r.kind = "Conflict";
        r.reason = "Both included and excluded.";
        r.question = i
          ? ""
          : "Should " + term + " be included in this release?";
      }
  }
  for (const pattern of [
    /\b\d+[\s-]*(?:pages?|screens?)\b/i,
    /(?:₹|\$|€)\s*\d[\d,]*/,
    /\b(?:by|deadline|due)\s+\w+(?:\s+\d+)?/i,
  ]) {
    const matches = rows.filter(
      (r) =>
        ["Agreed work", "Constraints"].includes(r.kind) &&
        pattern.test(r.quote),
    );
    if (
      new Set(
        matches.map((r) =>
          r.quote
            .match(pattern)![0]
            .toLowerCase()
            .replace(/(\d)-/, "$1 ")
            .replace(/s$/, ""),
        ),
      ).size > 1
    )
      matches.forEach((r, i) => {
        r.kind = "Conflict";
        r.reason = "Different values need reconciliation.";
        r.question = i ? "" : "Which value applies to this release?";
      });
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
    !/\b(route|inbox|crm|store|send to|forward|destination)\b/i.test(source)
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
      else if (seen.size >= 10) {
        partial = true;
        r.question = "";
      } else seen.add(r.question);
    }
  return { source, title: "Project brief", rows, partial };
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
  return r.key === "channel"
    ? -1
    : r.kind === "Conflict"
      ? 0
      : ["pages", "destination", "date", "outcome"].includes(r.key)
        ? 1
        : 2;
}
export function format(d: Draft, part = "Brief") {
  const rows = d.rows.filter((r) => !r.removed);
  const sections = groups
    .map((g) => [
      g,
      ...rows
        .filter((r) => r.kind === g)
        .map(
          (r) =>
            "- " +
            r.text +
            (r.ai ? " [AI suggestion]" : "") +
            (r.manual ? " [edited]" : "") +
            (r.quote ? "  “" + r.quote + "”" : "") +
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
            [d.title],
            ...(d.partial ? [["Partial review — verify original"]] : []),
            ...sections,
            tasks,
            qs,
          ]
  )
    .map((s) => s.join("\n"))
    .join("\n\n");
}
