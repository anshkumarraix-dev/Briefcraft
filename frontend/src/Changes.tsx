import { Publish } from "./Rooms";
import { useState, useRef } from "react";
import { CopyAction } from "./Evidence";
import { ArrowRight } from "lucide-react";
import { clientText, type Draft } from "./rules.ts";
import {
  checkBook,
  clashes,
  units,
  price,
  currencies,
  extra,
  money,
  proposalText,
  related,
  terms,
  totals,
  type Ledger,
  type Line,
  type Order,
} from "./ledger.ts";

const now = () => new Date().toISOString();
const sampleRequest =
  "Add a product gallery.\nAdd online payments.\nKeep the original contact form.";
export function trial(): Ledger {
  return {
    scope:
      "Included · One catalogue page\nIncluded · Contact form\nExcluded · Online payments",
    fee: "30000",
    delivery: "15 March",
    currency: "INR",
    evidence: "Illustrative agreement",
    created: now(),
    orders: [],
    sample: true,
  };
}
function blank(quote: string): Line {
  return {
    quote,
    label: quote.length <= 500 && clientText(quote) === quote ? quote : "",
    kind: "" as Line["kind"],
    hours: "",
    rate: "",
  };
}
export function Changes({
  d,
  commit,
  copy,
  save,
  printOrder,
}: {
  d: Draft;
  printOrder: (text: string) => void;
  commit: (b: Ledger) => void;
  copy: (s: string) => Promise<boolean>;
  save: (n: string, s: string) => void;
}) {
  const book = d.ledger;
  const [tone, setTone] = useState("Professional");
  const [error, say] = useState(""),
    [request, type] = useState(
      book?.sample && !book.orders.length ? sampleRequest : "",
    ),
    [items, set] = useState<Line[]>([]),
    [delivery, date] = useState(""),
    [evidence, record] = useState("");
  const [working, work] = useState(false);
  const [fold, collapse] = useState<number[]>([]);
  const [invalid, mark] = useState("");
  const area = useRef<HTMLDivElement>(null);
  const blockedConflict = d.rows.some(r => !r.removed && !r.reply && r.kind === "Conflict");
  const unresolved = [
    ...new Set(
      d.rows
        .filter(
          (r) =>
            !r.removed &&
            !r.reply &&
            ["Missing", "Unclear", "Conflict"].includes(r.kind),
        )
        .map((r) => clientText(r.question || r.text)),
    ),
  ];
  const target = (selector: string) =>
    requestAnimationFrame(() => {
      const el = area.current?.querySelector<HTMLElement>(selector);
      if (el) {
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: "nearest" });
      }
    });
  function problem(i: number, k: string, text: string) {
    say(text);
    mark(i + k);
    collapse([]);
    target("#field-" + i + k);
  }
  const first = d.rows
    .filter(
      (r) =>
        !r.removed &&
        !r.ai &&
        ["Agreed work", "Excluded", "Constraints"].includes(r.kind) &&
        !["budget", "deadline", "date"].includes(r.key),
    )
    .map((r) => r.kind + " · " + r.text)
    .join("\n");
  function store(b: Ledger) {
    try {
      checkBook(b);
      if (new Blob([JSON.stringify({ ...d, ledger: b })]).size > 2900000)
        throw Error(
          "Project is too large. Keep a private backup before starting a new project.",
        );
      commit(b);
      collapse([]);
      mark("");
      target(".stepFocus");
      say("");
      work(false);
      set([]);
      type("");
      record("");
      date("");
    } catch (e) {
      say((e as Error).message);
    }
  }
  if (!book)
    return (
      <div className="reviewLayout">
        <aside className="reviewRail">
          <small>01 / AGREEMENT</small>
          <h2>What did the client accept?</h2>
          <p>
            Record the work, fee and timing you both confirmed. Future edits to
            the brief won’t change this record.
          </p>
          <p>
            Still negotiating? Return to Questions first. This record is your
            own account of an agreement, not an electronic signature.
          </p>
        </aside>
        <form
          className="single"
          onSubmit={(e) => {
            e.preventDefault();
            if (blockedConflict) {
              say("Resolve conflicting requirements in Questions before recording an agreement.");
              return;
            }
            const data = new FormData(e.currentTarget);
            const get = (k: string) => String(data.get(k) || "").trim();
            store({
              deferred: unresolved,
              scope: get("scope"),
              fee: get("fee"),
              currency: get("currency"),
              delivery: get("delivery"),
              evidence: get("evidence"),
              created: now(),
              orders: [],
            });
          }}
        >
          <h2>Record agreed scope</h2>
          <p>
            Check the suggested lines against the client’s reply. Keep one term
            per line. Remove unresolved work and enter price and timing
            separately.
          </p>
          <label>
            Agreed work and exclusions
            <textarea
              name="scope"
              required
              defaultValue={first}
              maxLength={16000}
            />
          </label>
          <div className="fees">
            <label>
              Currency
              <select name="currency">
                {currencies.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Agreed fee
              <input
                name="fee"
                inputMode="decimal"
                required
                placeholder="30000"
              />
            </label>
          </div>
          <label>
            Agreed delivery
            <input
              name="delivery"
              maxLength={150}
              required
              placeholder="Date or milestone"
            />
          </label>
          <label>
            Private agreement reference
            <input
              name="evidence"
              maxLength={240}
              required
              placeholder="e.g. Email, 12 March, 2 pm"
            />
          </label>
          {blockedConflict && <div className="hold" role="alert"><strong>Conflicting requirements remain.</strong> Resolve them in Questions before recording an agreement.</div>}
          {!!unresolved.length && (
            <div className="hold">
              <strong>Still open · {unresolved.length}</strong>
              <ul>
                {unresolved.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
              <label>
                Resolve in Questions or explicitly defer
                <select required defaultValue="" aria-label="Open decisions">
                  <option value="">Choose how to proceed</option>
                  <option value="defer">
                    Defer all outside this agreement
                  </option>
                </select>
              </label>
            </div>
          )}
          <label>
            <input type="checkbox" required />I confirmed these terms with the
            client.
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={blockedConflict}>
            Record agreement <ArrowRight />
          </button>
        </form>
      </div>
    );
  const base = totals(book),
    scope = terms(book),
    fmt = (n: number) => money(n, book.currency);
  const last = book.orders.at(-1),
    pending = last && !last.decision ? last : null;
  function patch(i: number, delta: Partial<Line>) {
    set(items.map((l, j) => (i === j ? { ...l, ...delta } : l)));
    say("");
    mark("");
  }
  function decide(decision: "Accepted" | "Declined") {
    if (!book || !pending || !evidence.trim()) return;
    store({
      ...book,
      orders: [
        ...book.orders.slice(0, -1),
        { ...pending, decision, evidence: evidence.trim(), decided: now() },
      ],
    });
  }
  const heading = [d.title, d.client, d.studio, d.reference]
    .filter(Boolean)
    .join(" · ");
  const output = (i: number) => clientText(proposalText(book, i, heading));
  const actions = (i: number) => (
    <div className="actions">
      <CopyAction label="Copy proposal" value={output(i)} copy={copy} />
      <button onClick={() => save("Change-" + (i + 1) + ".txt", output(i))}>
        Download proposal
      </button>
      <button onClick={() => printOrder(output(i))}>
        Print proposal / PDF
      </button>
    </div>
  );
  let total: number | undefined;
  try {
    if (items.length && items.every((l) => l.kind))
      total = extra({ items } as Order);
  } catch {}
  return (
    <div ref={area} className="reviewLayout changeDesk">
      <aside className="contract">
        <small>{book.sample ? "SAMPLE / " : ""}CURRENT AGREEMENT</small>
        <h2>{fmt(base.agreed)}</h2>
        <p>Delivery · {base.delivery}</p>
        <div className="balances">
          <span>
            Accepted extras <b>{fmt(base.agreed - units(book.fee))}</b>
          </span>
          <span>
            Pending <b>{fmt(base.pending)}</b>
          </span>
        </div>
        <h3>Agreed scope</h3>
        <div className="terms" tabIndex={0}>
          {scope}
        </div>
        {!!book.deferred?.length && (
          <details>
            <summary>Deferred · {book.deferred.length}</summary>
            {book.deferred.map((q) => (
              <p key={q}>{q}</p>
            ))}
          </details>
        )}
        <details>
          <summary>Private record</summary>
          {book.evidence} · {new Date(book.created).toLocaleString()}
        </details>
        <p className="caption">
          Recorded manually. Use Projects to keep a version before leaving. No
          payment is collected.
        </p>
      </aside>
      <section className="single">
        {book.sample && (
          <p className="sampleTag">
            Fictional project · Practise quoting a change
          </p>
        )}
        {pending ? (
          <>
            <small>WAITING FOR A REPLY</small>
            <h2 className="stepFocus" tabIndex={-1}>
              Change proposal
            </h2>
            <pre>{output(book.orders.length - 1)}</pre>
            {actions(book.orders.length - 1)}
            <Publish text={output(book.orders.length - 1)} copy={copy} />
            <details>
              <summary>Original follow-up · private</summary>
              <div className="terms">{pending.request}</div>
            </details>
            <details>
              <summary>Ask for a written decision</summary>
              <p>
                Send this with the proposal. Keep the reply in your own records.
              </p>
              <CopyAction
                label="Copy approval request"
                copy={copy}
                value={
                  clientText(heading) +
                  " · Change " +
                  book.orders.length +
                  "\nPlease review the attached scope, delivery and fee. Reply with one of these options.\n\n• I approve change " +
                  book.orders.length +
                  " as written.\n• I decline this change and want to keep the existing agreement.\n• I would like these revisions before deciding …"
                }
              />
            </details>
            <details>
              <summary>Prepare a negotiation message</summary>
              <label>
                Tone
                <select
                  aria-label="Negotiation tone"
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                >
                  {[
                    "Professional",
                    "Friendly",
                    "Budget-conscious",
                    "Hinglish",
                  ].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              {(() => {
                const fee = fmt(extra(pending)),
                  delivery = clientText(pending.delivery);
                const body =
                  tone === "Hinglish"
                    ? "Naye scope ke liye extra fee " +
                      fee +
                      " hai. Proposed delivery " +
                      delivery +
                      ". Kaam shuru karne se pehle attached proposal confirm kar dijiye."
                    : (tone === "Friendly"
                        ? "Thanks for the new ideas! "
                        : tone === "Budget-conscious"
                          ? "If the budget is fixed, we can discuss which items to defer. "
                          : "I’ve compared the requested changes with our agreement. ") +
                      "The attached proposal adds " +
                      fee +
                      " to the fee, with delivery proposed for " +
                      delivery +
                      ". Please confirm the scope in writing before we proceed.";
                return (
                  <>
                    <pre>{body}</pre>
                    <CopyAction label="Copy reply" value={body} copy={copy} />
                  </>
                );
              })()}
            </details>
            <h3>Record the client’s decision</h3>
            <p>
              Share the proposal yourself. Record an answer only after you
              receive it. If you need to revise your own proposal, withdraw it
              and create a replacement.
            </p>
            <label>
              Private reply reference
              <input
                value={evidence}
                maxLength={240}
                onChange={(e) => record(e.target.value)}
                placeholder="Meeting note or email reference"
              />
            </label>
            <button
              className="primary"
              disabled={!evidence.trim()}
              onClick={() => decide("Accepted")}
            >
              Record acceptance
            </button>
            <button
              disabled={!evidence.trim()}
              onClick={() => decide("Declined")}
            >
              Record decline
            </button>
            <button
              onClick={() => {
                if (
                  !confirm(
                    "Withdraw this proposal and return to editing? Its history will be kept.",
                  )
                )
                  return;
                store({
                  ...book,
                  orders: [
                    ...book.orders.slice(0, -1),
                    {
                      ...pending,
                      decision: "Withdrawn",
                      decided: now(),
                      evidence: "Withdrawn by preparer",
                    },
                  ],
                });
                type(pending.request);
                set(pending.items);
                date(pending.delivery);
                work(true);
              }}
            >
              Withdraw and revise
            </button>
          </>
        ) : (
          <>
            <div className="line">
              <h2 className="stepFocus" tabIndex={-1}>
                Review a scope change
              </h2>
              <button
                className="outline"
                onClick={() =>
                  document
                    .querySelector<HTMLButtonElement>(".projectsBtn")
                    ?.click()
                }
              >
                Save version
              </button>
            </div>
            <p>
              Paste the follow-up. Put each request on a separate line. This
              comparison runs locally.
            </p>
            <label className={working ? "compactRequest" : ""}>
              New client request
              <textarea
                aria-label="New client request"
                value={request}
                maxLength={3000}
                onChange={(e) => {
                  type(e.target.value);
                  set([]);
                  say("");
                  work(false);
                }}
              />
            </label>
            {!working ? (
              <button
                className="primary"
                disabled={!request.trim()}
                onClick={() => {
                  const lines = request
                    .split(/\r?\n/)
                    .map((s) => s.trim())
                    .filter(Boolean);
                  if (lines.length > 20) {
                    say("Review up to 20 items at once.");
                    return;
                  }
                  set(lines.map(blank));
                  collapse([]);
                  mark("");
                  target("#field-0kind");
                  date(base.delivery);
                  work(true);
                  say("");
                }}
              >
                Compare with agreement <ArrowRight />
              </button>
            ) : (
              <>
                <p className="caption">
                  Matches use shared words. Check each line yourself before
                  pricing. The original message stays private.
                </p>
                {items.map((l, i) => {
                  const hits = related(scope, l.quote);
                  const conflict = clashes(scope, l)[0];
                  const previous =
                    items
                      .slice(0, i)
                      .reverse()
                      .find((x) => {
                        try {
                          return x.kind === "Extra" && units(x.rate) > 0;
                        } catch {
                          return false;
                        }
                      })?.rate || "";
                  const folded = fold.includes(i);
                  const bad = (key: string) => invalid === i + key;
                  let amount = "";
                  try {
                    if (l.kind === "Extra") amount = fmt(price(l));
                  } catch {}
                  return (
                    <div key={i} className="changeLine">
                      <button
                        className="lineTitle"
                        aria-expanded={!folded}
                        onClick={() =>
                          collapse(
                            folded ? fold.filter((x) => x !== i) : [...fold, i],
                          )
                        }
                      >
                        <b>{String(i + 1).padStart(2, "0")}</b>
                        <span>{l.quote}</span>
                        <em>
                          {amount || l.kind} {folded ? "+" : "−"}
                        </em>
                      </button>
                      <div hidden={folded}>
                        <div className="match">
                          {hits.length ? (
                            <>
                              <b>Related terms</b>
                              {hits.map((h, j) => (
                                <div key={j}>{h}</div>
                              ))}
                            </>
                          ) : (
                            "No wording match. Check the agreement before calling this extra work."
                          )}
                        </div>
                        <label>
                          Proposal wording {i + 1}
                          <input
                            id={"field-" + i + "label"}
                            aria-invalid={bad("label")}
                            aria-describedby={
                              bad("label") ? "error-" + i : undefined
                            }
                            value={l.label}
                            maxLength={500}
                            onChange={(e) =>
                              patch(i, { label: e.target.value })
                            }
                          />
                        </label>
                        <label>
                          Scope decision {i + 1}
                          <select
                            id={"field-" + i + "kind"}
                            aria-invalid={bad("kind")}
                            aria-describedby={
                              bad("kind") ? "error-" + i : undefined
                            }
                            aria-label={"Scope decision " + (i + 1)}
                            value={l.kind}
                            onChange={(e) =>
                              patch(i, {
                                kind: e.target.value as Line["kind"],
                                replaces: undefined,
                                rate:
                                  e.target.value === "Extra" ? previous : "",
                                hours: "",
                              })
                            }
                          >
                            <option value="">Choose a decision</option>
                            <option value="Extra">Additional work</option>
                            <option value="Included">Already included</option>
                            <option value="Omit">Outside this proposal</option>
                          </select>
                        </label>
                        {conflict && (
                          <p className="hold" role="alert">
                            This overlaps “{conflict}”. Replace that term or
                            leave this item outside the proposal.
                          </p>
                        )}
                        {(l.kind === "Extra" || conflict || l.replaces) && (
                          <label>
                            Earlier term replaced {i + 1}
                            <select
                              id={"field-" + i + "term"}
                              aria-invalid={bad("term")}
                              aria-describedby={
                                bad("term") ? "error-" + i : undefined
                              }
                              aria-label={"Earlier term replaced " + (i + 1)}
                              value={l.replaces || ""}
                              onChange={(e) =>
                                patch(i, {
                                  replaces: e.target.value || undefined,
                                })
                              }
                            >
                              <option value="">Keep existing terms</option>
                              {scope.split("\n").map((s, j) => (
                                <option value={s} key={j}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        {l.kind === "Extra" && (
                          <div className="fees">
                            <label>
                              Hours {i + 1}
                              <input
                                inputMode="decimal"
                                id={"field-" + i + "hours"}
                                aria-invalid={bad("hours")}
                                aria-describedby={
                                  bad("hours") ? "error-" + i : undefined
                                }
                                value={l.hours}
                                onChange={(e) =>
                                  patch(i, { hours: e.target.value })
                                }
                              />
                            </label>
                            <label>
                              Hourly rate {i + 1} ({book.currency})
                              <input
                                inputMode="decimal"
                                id={"field-" + i + "rate"}
                                aria-invalid={bad("rate")}
                                aria-describedby={
                                  bad("rate") ? "error-" + i : undefined
                                }
                                value={l.rate}
                                onChange={(e) =>
                                  patch(i, { rate: e.target.value })
                                }
                              />
                            </label>
                          </div>
                        )}
                        {previous && l.kind === "Extra" && (
                          <small>
                            Previous rate · {previous} {book.currency}/h. Edit
                            for this item.
                          </small>
                        )}
                        {parseInt(invalid, 10) === i && error && (
                          <p
                            id={"error-" + i}
                            className="fieldError"
                            role="alert"
                          >
                            {error}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
                <label>
                  Proposed delivery
                  <input
                    maxLength={150}
                    value={delivery}
                    onChange={(e) => date(e.target.value)}
                  />
                </label>
                <div className="pricing" aria-live="polite">
                  {total === undefined ? (
                    "Choose each decision and enter valid rates to see the total."
                  ) : (
                    <>
                      <span>
                        Additional fee <b>{fmt(total)}</b>
                      </span>
                      <span>
                        Proposed total <b>{fmt(base.agreed + total)}</b>
                      </span>
                    </>
                  )}
                </div>
                <p className="caption">
                  Prepare before switching tabs to keep these inputs. Review
                  wording for private details. Rates are shown to the client. No
                  taxes are calculated.
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    for (const [i, l] of items.entries()) {
                      if (!l.label.trim())
                        return problem(
                          i,
                          "label",
                          "Enter client-safe wording.",
                        );
                      if (!l.kind)
                        return problem(
                          i,
                          "kind",
                          "Choose how to handle this item.",
                        );
                      if (clashes(scope, l).length)
                        return problem(
                          i,
                          "term",
                          "Resolve the exclusion before quoting.",
                        );
                      if (l.kind === "Extra") {
                        for (const key of ["hours", "rate"] as const) {
                          try {
                            const n = units(l[key]);
                            if (!n || (key === "hours" && n > 100000))
                              throw Error();
                          } catch {
                            return problem(
                              i,
                              key,
                              key === "hours"
                                ? "Enter hours above zero and at most 1,000."
                                : "Enter a positive hourly rate with up to two decimals.",
                            );
                          }
                        }
                      }
                    }
                    const order = {
                      heading,
                      items: items.map((l) => ({
                        ...l,
                        label: l.label.trim(),
                      })),
                      request,
                      delivery: delivery.trim(),
                      created: now(),
                    };
                    store({ ...book, orders: [...book.orders, order] });
                  }}
                >
                  Prepare proposal
                </button>
              </>
            )}
          </>
        )}
        {error && !invalid && (
          <p role="alert" className="warn">
            {error}
          </p>
        )}
        {book.orders.some((o) => o.decision) && (
          <>
            <h3>Decision history</h3>
            {book.orders.map(
              (o, i) =>
                o.decision && (
                  <details key={i}>
                    <summary>
                      Change {i + 1} · {o.decision} · {fmt(extra(o))}
                    </summary>
                    <p>
                      Recorded {new Date(o.decided!).toLocaleString()} ·{" "}
                      {o.evidence}
                    </p>
                    <pre>{output(i)}</pre>
                    {actions(i)}
                    {!pending && o.decision === "Declined" && (
                      <button
                        className="outline"
                        onClick={() => {
                          if (
                            request.trim() &&
                            !confirm(
                              "Replace this unfinished request with a copy?",
                            )
                          )
                            return;
                          type(o.request);
                          set(
                            o.items.map((l) => ({
                              ...l,
                              replaces:
                                l.replaces &&
                                scope.split("\n").includes(l.replaces)
                                  ? l.replaces
                                  : undefined,
                            })),
                          );
                          date(o.delivery);
                          work(true);
                          collapse([]);
                          say("");
                          mark("");
                          target("#field-0kind");
                        }}
                      >
                        Duplicate as new proposal
                      </button>
                    )}
                  </details>
                ),
            )}
          </>
        )}
      </section>
    </div>
  );
}
