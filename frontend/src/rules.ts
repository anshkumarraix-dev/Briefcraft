import { validatePlan, type Plan } from "./plan.ts";
import { checkBook, type Ledger } from "./ledger.ts";
import { field, industries } from "./industries.ts";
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
  projectId?: string;
  source: string;
  title: string;
  ledger?: Ledger;
  plan?: Plan;
  client?: string;
  studio?: string;
  reference?: string;
  rows: Row[];
  partial: boolean;
  warnings?: string[];
};
export const channel =
  "Should visitors see confirmation on the page, receive an email, get both, or use another method?";
export function acceptance(text: string) {
  const examples: [RegExp, string][] = [
    [/\b(?:editable|source) files?\b/i, "Open each supplied native file in the agreed editor, verify its layers or components remain editable, and confirm the handoff file list."],
    [/\b(?:packaging|labels?)\b/i, "Count the approved labels, inspect each artwork against the agreed dieline, dimensions and text, and verify the supplied print formats."],
    [/\b(?:inventory|stock control|warehouse)\b/i, "Create and update a test stock item, reconcile its quantity with a sample transaction, and verify permitted roles can view or edit it."],
    [
      /\bform\b/i,
      "Submit valid details and check the intended outcome. Verify invalid input prevents submission.",
    ],
    [
      /\bconfirm(?:ation|ed)?\b/i,
      "Verify confirmation occurs only after success. Check the channel against the approved decision.",
    ],
    [
      /\bbooking (?:page|calendar)\b/i,
      "Complete a booking and check the date, availability and submitted details.",
    ],
    [
      /\bdeposit\b.*\bin person\b/i,
      "Confirm the page explains in-person collection and requests no payment online.",
    ],
    [
      /\bschedule\b.*\bmap\b/i,
      "Compare session times with the programme and check the map pin against the venue address.",
    ],
    [
      /\banalytics\b/i,
      "Trigger an agreed event and verify its name, count and reporting period.",
    ],
    [
      /\b(?:e-?mails?|sms)\b/i,
      "Check the recipient and approved wording with test data. Check that excluded events send nothing.",
    ],
    [
      /\b(?:login|sign[ -]?in)\b/i,
      "Try permitted and denied access and confirm the correct pages are visible.",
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
      /\b(?:logo|posters?|brochure)\b/i,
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
  const industry = field(text);
  if (/\bdashboard\b/i.test(text))
    return (
      text +
      " — Compare displayed totals with the source and verify the agreed refresh interval. Check visibility for each role." +
      (/\b(?:inventory|stock)\b/i.test(text) ? " Update a test stock item and reconcile the resulting quantity." : "")
    );
  const explicit = examples.slice(0, 3).find(([pattern]) => pattern.test(text))?.[1];
  if (explicit) return text + " — " + explicit;
  if (industry && industry.name !== "Web design")
    return text + " — " + industry.check;
  const detail = examples.find(([pattern]) => pattern.test(text))?.[1];
  return detail ? text + " — " + detail : text + " — Confirm the acceptance criteria with the client (expected output, success condition and approver), then verify the delivered result against them.";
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
  /\b(?:if|unless|maybe|could|might|perhaps|would consider|would like|possibly|optional|depends|pending|or|not sure|ideally|subject to|tbd|preferably|thinking about|consider)\b|\?/i;
const action =
  /^(?:(?:the (?:app|system|website|site|product)|please|also|we|i|they|the client|you|visitors?|users?|customers?|guests?|be able|our team|must|should|can|to|will|would like to)\s+)*(?:organise|organize|plan|manage|film|shoot|renovate|coordinate|build|make|design|need|want|deliver|create|add|include|provide|implement|support|develop|write|set up|enable|get|receive|show|send|produce|redesign|integrate|allow|require|display|launch|prepare|install|print|export|supply|offer|update|use|remove|translate|replace|upload|accept|let|sell|collect|book|track|generate|edit|record|animate|turn|pay|sign[ -]?in|log[ -]?in|would like)\b/i;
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
const sensitive =
  /\b(?:internal(?:[- ]only)?|private(?:[- ]note)?|confidential|note to self|our (?:cost|margin|profit)|do not share|don't share|not for (?:the )?client|secret|password|api key)\b/i;
export function clientText(input: string) {
  return input
    .split(/\r?\n/)
    .map((line) =>
      sensitive.test(line)
        ? "[withheld for privacy]"
        : line.replace(/[\w.+-]+@[\w.-]+/g, "[contact withheld]").replace(/\b(?:sb_secret_[A-Za-z0-9_-]{10,}|sk-[A-Za-z0-9_-]{16,}|AIza[A-Za-z0-9_-]{30,}|eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})\b/g, "[credential withheld]"),
    )
    .join("\n");
}
const amounts = /(?:₹|\$|€|INR\s*|USD\s*)\s*\d[\d,]*(?:\.\d+)?/gi;
const paymentDomain = /\b(?:online payments?|payments?|payment gateway|pay online|pay by|pay using|checkout|upi|credit cards?|debit cards?|card payments?|stripe|razorpay|paypal|online deposit)\b/i;
const authDomain = /\b(?:login|log[ -]?in|sign[ -]?in|account authentication)\b/i;
const paymentMethods: [string, RegExp][] = [
  ["upi", /\bupi\b/i], ["card", /\b(?:credit cards?|debit cards?|card payments?|cards?)\b/i],
  ["stripe", /\bstripe\b/i], ["razorpay", /\brazorpay\b/i], ["paypal", /\bpaypal\b/i],
];
const paymentSet = (text: string) => paymentMethods.filter(([, re]) => re.test(text)).map(([name]) => name);
const paymentOverlap = (a: string, b: string) => {
  const am = paymentSet(a), bm = paymentSet(b);
  return !am.length || !bm.length || am.some(m => bm.includes(m));
};
const compareReference = /\b(?:similar to|something like|just like|same as|inspired by|modelled on|modeled on|clone of|(?:make it|look|work|function) like|like (?:a |an |the )?(?:marketplace|competitor|existing site)|(?:site|website|app|store|platform) like)\b/i;
const deadlineLead = /^(?:delivery(?: date)?|deliver(?:y)? by|due(?: date)?|deadline|launch date|launch by|launch on|completion(?: date)?|complete(?:d)? by|finish(?:ed)? by|handoff(?: date)?|by)\b/i;
const cancellation =
  /^(?:actually,?\s+)?(?:please\s+)?(?:cancel|remove|drop|scrap|retract|skip|forget|no longer need)\b/i;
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
  let teamLine = -1;
  for (const m of source.matchAll(/(?:[^.!?;\n।]|\.(?=[^\s.!?;]))+[?]?/gu)) {
    let sentence = m[0].trim().replace(/^[-*•]\s*/, "");
    if (!sentence) continue;
    // Strip only explicit role labels. Preserve their positions in the source.
    let base = m.index! + m[0].indexOf(sentence);
    const role = sentence.match(
      /^(?:\[[^\]\n]{1,34}\]\s*)?(client|customer|buyer|freelancer|designer|developer|me|agency)\s*:\s*/i,
    );
    if (role) teamLine = -1;
    if (!role && base < teamLine) {
      add(row("Context", sentence, sentence, base, "", "", "Team wording."));
      continue;
    }
    if (role) {
      if (!/^(?:client|customer|buyer)$/i.test(role[1])) {
        teamLine = source.indexOf("\n", base);
        if (teamLine === -1) teamLine = source.length;
        add(
          row(
            "Context",
            sentence,
            sentence,
            base,
            "",
            "",
            "Team wording. Confirm with the client first.",
          ),
        );
        continue;
      }
      sentence = sentence.slice(role[0].length);
      base += role[0].length;
      if (!sentence) continue;
    }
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
    const sensitiveStart = sentence.search(sensitive);
    if (sensitiveStart !== -1) {
      const safe = sentence
        .slice(0, sensitiveStart)
        .replace(/[\s(\[—:,-]+$/g, "");
      const tail = sentence.slice(safe.length).trim();
      add(
        row(
          "Context",
          tail,
          tail,
          base + sentence.length - tail.length,
          "",
          "",
          "Private wording omitted from the client brief.",
        ),
      );
      sentence = safe;
      if (!sentence) continue;
    }
    const choices = sentence.match(amounts);
    if (
      choices &&
      choices.length > 1 &&
      !negative.test(sentence) &&
      !risk.test(sentence) &&
      /\b(?:or|if|budget|stretch|instead)\b/i.test(sentence)
    ) {
      const prefix = sentence
        .slice(0, sentence.indexOf(choices[0]))
        .replace(/\s+(?:for|at|from|under|up to)\s*$/i, "")
        .trim();
      if (action.test(prefix) && !uncertain.test(prefix))
        add(
          row(
            "Agreed work",
            prefix,
            prefix,
            base,
            "",
            "",
            "Scope separated from the budget options.",
          ),
        );
      const detail = /print/i.test(sentence)
        ? "printing"
        : /delivery/i.test(sentence)
          ? "delivery"
          : "the extra work";
      add(
        row(
          "Unclear",
          choices.join(" or "),
          sentence,
          base,
          "Which budget applies (" +
            choices.join(" or ") +
            "), and does it include " +
            detail +
            "?",
          "budget",
          "Price depends on what is included.",
        ),
      );
      continue;
    }
    if (
      cancellation.test(sentence) &&
      !risk.test(sentence) &&
      !uncertain.test(sentence)
    ) {
      add(
        row(
          "Excluded",
          sentence,
          sentence,
          base,
          "",
          "",
          "Cancellation requested. Check related work.",
        ),
      );
      continue;
    }
    const list = /^deliverables?\s*:/i.test(sentence);
    const contrast = sentence.split(/(?:,\s*|\s+)(?:although|even though|though|however|yet|but|whereas)\s+/i);
    const mixedPayment = contrast.length > 1 && [paymentDomain, authDomain].some(domain =>
      contrast.some(x => negative.test(x) && domain.test(x)) &&
      contrast.some(x => !negative.test(x) && domain.test(x)));
    const pieces =
      mixedPayment && !risk.test(sentence) && !/\b(if|unless|pending|subject to)\b/i.test(sentence)
        ? contrast
        : risk.test(sentence) ||
      /\b(if|unless|pending|subject to)\b/i.test(sentence)
        ? [sentence]
        : action.test(sentence) &&
            !negative.test(sentence) &&
            !uncertain.test(sentence) &&
            /\s+and\s+(?:(?:a|an|\d+)\s+)?(?:posters?|logos?|brochures?|flyers?)\b/i.test(
              sentence,
            )
          ? sentence.split(
              /\s+and\s+(?=(?:(?:a|an|\d+)\s+)?(?:posters?|logos?|brochures?|flyers?)\b)/i,
            )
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
      } else if (
        /^(?:\d+(?:[.,]\d+)?\s*(?:k|lakh|hazaar)\s*(?:max|tak)|max\s*\d+\s*k)\b/i.test(
          q,
        )
      ) {
        kind = "Constraints";
        reason = "Upper limit. Verify the currency.";
      } else if (
        /\b(?:abhi nahi[n]?|baad (?:me|mein)|mat (?:karo|lagana))\b/i.test(q) &&
        !uncertain.test(q)
      ) {
        kind = "Excluded";
        reason = "Deferred or excluded from this phase. Verify before quoting.";
      } else if (
        /\b(?:kal tak|agle hafte|next (?:sun|mon|tues|wednes|thurs|fri|satur)day)\b/i.test(
          q,
        )
      ) {
        kind = "Unclear";
        question = "What exact date should we use for delivery?";
        reason = "Relative deadline.";
      } else if (/\b(?:nahi|nahin|chahiye)\b|[\u0900-\u097f]/i.test(q)) {
        reason = "Language needs manual review.";
        if (/नहीं|\b(?:nahi|nahin)\b/i.test(q)) kind = "Excluded";
        else if (
          /चाहिए|बनाएं|chahiye/i.test(q) &&
          /website|वेबसाइट|पेज|logo|लोगो|poster/i.test(q)
        )
          kind = "Agreed work";
        else if (/बजट|budget/i.test(q)) kind = "Constraints";
      } else if (paymentDomain.test(q) && negative.test(q) && /\b(?:except|apart from|other than)\b/i.test(q)) {
        kind = "Unclear";
        question = "Which payment methods are allowed, and which must be excluded at launch?";
        reason = "The payment exception needs an explicit boundary.";
      } else if (compareReference.test(q) && !negative.test(q)) {
        kind = "Unclear";
        question = "Which specific functions, pages or visual details from the reference are required, and which are outside scope?";
        reason = "A reference is not a defined deliverable.";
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
        deadlineLead.test(q) &&
        /\b(?:\d+|today|tomorrow|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(q) &&
        !/^(?:deliver|complete|finish)\s+(?!by\b)/i.test(q)
      ) {
        kind = "Constraints";
        reason = "Explicit timing. Confirm the calendar year or start date where necessary.";
      } else if (
        /^(?:keep it under|launch by|(?:my |our |the )?budget|deadline|launch date|by |due |cost|price|we (?:will )?(?:provide|supply)|client (?:provides|supplies))|^(?:₹|\$|€)\s*\d/i.test(
          q,
        )
      ) {
        kind = "Constraints";
        reason = "Budget, timing or client responsibility.";
      } else if (
        (list ||
          /^(?:(?:(?:a|an|\d+) )?(?:posters?|logos?|brochures?|flyers?)|actually make that|contact form|gallery|confirmation|email me|a contact form|a gallery|\d+ pages?)\b/i.test(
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
  detectConflicts(rows);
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
  for (const industry of industries) {
    if (
      industry.name !== "Web design" &&
      industry.match.test(agreed) &&
      !industry.answered.test(agreed)
    )
      gap(
        "field-" + industry.name,
        industry.name + " brief",
        industry.question,
      );
  }
  if (!agreed && !rows.some((r) => r.question))
    gap(
      "outcome",
      "Expected outcome",
      "What should be delivered, for whom, and how will you approve it?",
    );
  if (
    /\b(bookings?|appointments?|scheduling)\b/i.test(agreed) &&
    !/\b(instant(?:ly)?|manual(?:ly)?|live availability|staff approval|request only|table|tables|booking link)\b/i.test(
      agreed,
    )
  )
    gap(
      "calendar",
      "Booking workflow",
      "Should visitors send a booking request, or should the site confirm an available slot instantly?",
    );
  if (
    /\b(?:payment gateway|online payments?|checkout|razorpay|stripe)\b/i.test(
      agreed,
    ) &&
    !/refund|failed payment|deposit|payment link/i.test(source)
  )
    gap(
      "payment-flow",
      "Payment handling",
      "Who handles failed payments and refunds, and which actions should the site support?",
    );
  if (
    /\b(?:dashboard|admin panel)\b/i.test(agreed) &&
    !/permissions|read.only|access levels/i.test(agreed)
  )
    gap(
      "roles",
      "Access levels",
      "Who can use the dashboard, and which actions can each role take?",
    );
  const visible = rows
    .filter((r) => r.kind !== "Context" && r.kind !== "Excluded")
    .map((r) => r.quote)
    .join(" ");
  if (
    /\b(?:budget|cap|max|tak)\b/i.test(visible) &&
    /\d+\s*(k|lakh|hazaar)?\b/i.test(visible) &&
    !/(?:₹|USD|INR|Rs\b|[$€£]|rupees?)/i.test(visible)
  )
    gap(
      "currency",
      "Budget currency",
      "Which currency applies to the budget and what must it cover?",
    );
  if (
    /\b(?:next (?:week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|kal tak|agle hafte|tomorrow)\b/i.test(
      visible,
    )
  )
    if (
      !rows.some(
        (x) => x.question === "What exact date should we use for delivery?",
      )
    )
      gap(
        "delivery-day",
        "Calendar date",
        "What exact date should we use for delivery?",
      );
  const calendarWithoutYear = rows.find(r => r.kind === "Constraints" &&
    deadlineLead.test(r.quote) &&
    /\b(?:\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2})\b/i.test(r.quote) &&
    !/\b\d{4}\b/.test(r.quote));
  if (calendarWithoutYear)
    gap("delivery-year", "Delivery year", "Which year applies to the stated delivery date?");
  if (/\b(?:within|in)\s+\d+\s+(?:working\s+|business\s+)?(?:days?|weeks?|months?)\b/i.test(visible) &&
      !/\b(?:from kickoff|from approval|after approval|after deposit|from (?:the )?start)\b/i.test(source))
    gap("delivery-start", "Delivery start", "When does the delivery period begin, and are these calendar or working days?");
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
    projectId: crypto.randomUUID(),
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
  if (r.kind === "Conflict") return -5;
  if (
    ["calendar", "delivery-day", "delivery-year", "delivery-start", "currency", "payment-flow", "roles"].includes(
      r.key,
    )
  )
    return -3;
  return r.key === "booking"
    ? -2
    : r.key === "channel"
      ? -1
      : ["pages", "destination", "date", "outcome"].includes(r.key)
        ? 1
        : 2;
}
export function format(d: Draft, part = "Brief", reviewed = false) {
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
  if (qs.length === 1 && part === "Questions")
    qs.push("No questions selected.");
  return clientText(
    (part === "Checks"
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
                : reviewed && checks(rows).length > 0
                  ? "Reviewed by preparer"
                  : "Draft · check before sharing",
            ],
            ...(d.partial ? [["Partial review — verify original"]] : []),
            ...sections,
            ...(decisions.length > 1 ? [decisions] : []),
            tasks,
            ...(qs.length > 1 ? [qs] : []),
          ]
    )
      .map((s) => s.join("\n"))
      .join("\n\n"),
  );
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
  if (sensitive.test(value))
    throw Error("Keep private details out of the recorded decision.");
  if (
    mode === "Agreed work" &&
    (cancellation.test(value) ||
      negative.test(value) ||
      uncertain.test(value) ||
      risk.test(value) ||
      /^remove\b/i.test(value))
  )
    throw Error(
      "Check the wording. Use Remove or Excluded for negative instructions.",
    );
  if (r.kind === "Conflict" && r.key === "payment-boundary" &&
      paymentDomain.test(value) && /\b(?:although|even though|however|yet|but|whereas)\b/i.test(value) &&
      negative.test(value) && mode !== "Remove")
    throw Error("Record one clear payment decision, including the accepted or excluded methods.");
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
    [d.client, d.studio, d.reference].some(
      (v) =>
        v !== undefined && (!str(v) || v.length > 80 || /[\r\n\0]/.test(v)),
    ) ||
    !str(d.source) ||
    !Array.isArray(d.rows) ||
    d.rows.length > 500 ||
    typeof d.partial !== "boolean" ||
    (d.warnings !== undefined &&
      (!Array.isArray(d.warnings) || !d.warnings.every(str)))
  )
    throw Error();
  if (
    d.projectId !== undefined &&
    (typeof d.projectId !== "string" || !/^[0-9a-f-]{36}$/i.test(d.projectId))
  )
    throw Error();
  analyze(d.source);
  if (d.ledger !== undefined) checkBook(d.ledger);
  if (d.plan !== undefined) validatePlan(d.plan);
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

function detectConflicts(rows: Row[]) {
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
      /\b(?:delivery by|delivery on|delivery date|deliver by|complete by|finish by|launch by|launch on|launch|by|deadline|due)\b\s*:?\s*(\d+[\/.-]\d+[\/.-]\d+|\d+\s+[a-z]+(?:\s+\d{4})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|mon|tue|wed|thu|fri|sat|sun)[a-z]*(?:\s+\d+)?|tomorrow|today|next week)\b/i,
    ],
    ["pages", /\b(\d+)[ -]*pages?\b/i],
    ["screens", /\b(\d+)[ -]*screens?\b/i],
  ] as const) {
    const hits = scope().filter(
      (r) => pattern.test(r.text) && r.kind !== "Excluded",
    );
    const values = hits.map((r) => {
      const m = r.text.match(pattern)!;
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
          hits.map((r) => clientText(r.text)).join(" / "),
      );
  }
  const deposit = rows.filter(
    (r) =>
      /\bdeposit\b/i.test(r.text) &&
      /checkout|online/i.test(r.text) &&
      r.kind !== "Context",
  );
  const noPay = scope().filter(
    (r) => r.kind === "Excluded" && /payment|pay online/i.test(r.text),
  );
  if (deposit.length && noPay.length)
    conflict(
      "deposit",
      [...new Set([...noPay, ...deposit])],
      "Should guests pay a deposit online, in person, or another way?",
    );
  const online = scope().filter(
    (r) => r.kind === "Agreed work" && !compareReference.test(r.text) && paymentDomain.test(r.text),
  );
  const ban = scope().filter(
    (r) => r.kind === "Excluded" && paymentDomain.test(r.text),
  );
  const opposing = [...ban.filter(a => online.some(b => paymentOverlap(a.text, b.text))),
                    ...online.filter(b => ban.some(a => paymentOverlap(a.text, b.text)))];
  if (opposing.length > 1)
    conflict("payment-boundary", opposing,
      "Which payment methods, if any, should customers use at launch? Confirm the excluded methods too.");
  const auth = scope().filter(r => r.kind !== "Constraints" && authDomain.test(r.text));
  if (auth.some(r => r.kind === "Excluded") && auth.some(r => r.kind === "Agreed work"))
    conflict("include-login", auth, "Should users need an account or sign-in for this release?");
  for (const term of [
    "confirmation",
    ...terms.filter(t => !["payment", "checkout", "login"].includes(t)),
    "ad",
    "gallery",
    "poster",
    "brochure",
    "notification",
    "animation",
    "newsletter",
  ]) {
    const matching = scope().filter(
      (r) =>
        r.kind !== "Constraints" &&
        new RegExp("\\b" + term + "s?\\b", "i").test(r.text),
    );
    if (
      term === "email" &&
      matching.every((r) => /customers?|staff|email me/i.test(r.text))
    ) {
      const customer = matching.filter((r) => /customers?/i.test(r.text));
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
}
export function followUp(d: Draft, message: string): Draft {
  const offset = d.source.length + 1,
    source = d.source + "\n" + message;
  if (Array.from(source).length > 10000) throw Error("Request too long");
  const extra = analyze(message);
  const rows = structuredClone(d.rows);
  for (const r of extra.rows) {
    if (
      r.kind === "Missing" &&
      (r.key === "outcome" || rows.some((x) => x.key === r.key))
    )
      continue;
    if (r.start >= 0) r.start += offset;
    if (r.occurrences) r.occurrences = r.occurrences.map((x) => x + offset);
    const match = rows.find(
      (x) =>
        !x.removed &&
        x.kind === r.kind &&
        x.text === r.text &&
        x.quote === r.quote,
    );
    if (match) {
      if (r.quote)
        (match.occurrences ??= [match.start]).push(
          ...(r.occurrences || [r.start]),
        );
      continue;
    }
    rows.push(r);
  }
  const active = rows.filter((x) => !x.removed);
  detectConflicts(active);
  const seen = new Set<string>();
  for (const r of active)
    if (r.question) {
      if (seen.has(r.question)) r.question = "";
      else seen.add(r.question);
    }
  return {
    ...d,
    rows,
    source,
    partial: d.partial || extra.partial,
    warnings: [
      ...(d.warnings || []),
      ...(extra.warnings || []).map((w) => "Follow-up: " + w),
    ],
  };
}
