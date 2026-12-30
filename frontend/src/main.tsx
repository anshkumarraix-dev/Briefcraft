import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  LockKeyhole,
  Undo2,
  PenLine,
  Plus,
  FileText,
  Download,
  ChevronRight,
} from "lucide-react";
import {
  analyze,
  checks,
  questions,
  format,
  acceptance,
  affected,
  decide,
  restore,
  row,
  type Draft,
  type Row,
  type Kind,
} from "./rules.ts";
import { scenarios, examples } from "./Studio";
import { review } from "./cloud";
import "./style.css";

const sample =
  "We need a booking page for Olive & Co. Keep it under ₹25,000 and launch by 10 May. No online payments. Could you take a deposit at checkout?";
const save = (name: string, value: string) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([value], { type: "text/plain" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
function Source({
  d,
  r,
  select,
}: {
  d: Draft;
  r?: Row;
  select: (r: Row) => void;
}) {
  const ranges = (r ? affected(d, r) : [])
    .flatMap((x) =>
      (x.occurrences || [x.start])
        .filter((i) => i >= 0 && x.quote)
        .map((i) => ({ i, end: i + x.quote.length })),
    )
    .sort((a, b) => a.i - b.i);
  let n = 0;
  const mark = useRef<HTMLElement>(null);
  useEffect(() => {
    if (mark.current?.getClientRects().length)
      mark.current.scrollIntoView({ block: "nearest" });
  }, [r?.id]);
  return (
    <>
      <div className="letter" tabIndex={0} aria-label="Original request">
        {ranges.map(({ i, end }, j) => {
          if (i < n) return null;
          const lead = d.source.slice(n, i);
          n = end;
          return (
            <span key={i}>
              {lead}
              <mark ref={j === 0 ? mark : null}>{d.source.slice(i, end)}</mark>
            </span>
          );
        })}
        {d.source.slice(n)}
      </div>
      <p className="caption">
        Original preserved · {Array.from(d.source).length} characters
      </p>
      {r && (
        <p className="note">
          {r.quote
            ? r.reason
            : "No direct quote. This item was inferred or added manually."}
        </p>
      )}
      {d.warnings?.map((w, i) => (
        <p className="warn" key={i}>
          {w}
        </p>
      ))}
      <details>
        <summary>Private context · excluded from client view</summary>
        {d.rows
          .filter((x) => x.kind === "Context" && !x.removed)
          .map((x) => (
            <button key={x.id} onClick={() => select(x)}>
              {x.text}
            </button>
          ))}
        <p>
          Keep sensitive details out of the brief. Review the client preview
          before sharing.
        </p>
      </details>
    </>
  );
}
function App() {
  const [revision, revise] = useState("");
  const [d, set] = useState<Draft>(),
    [source, type] = useState(""),
    [dirty, flag] = useState(false),
    [history, hist] = useState<Draft[]>([]),
    [tab, view] = useState("Brief"),
    [id, focus] = useState(""),
    [msg, say] = useState(""),
    [reply, change] = useState(""),
    [mode, choose] = useState<Kind | "Remove">("Agreed work"),
    [editor, edit] = useState<Row>(),
    [manual, copyText] = useState(""),
    [mobile, show] = useState(false),
    [busy, wait] = useState(false),
    [consent, agree] = useState(false),
    [hours, cost] = useState(["", "", ""]),
    [outgoing, redact] = useState(""),
    [example, exampleSet] = useState(false);
  const task = useRef<AbortController | null>(null);
  const rows = d?.rows.filter((x) => !x.removed) || [],
    pending = questions(rows),
    active = rows.find((x) => x.id === id) || pending[0] || rows[0];
  const picked = pending.filter((x) => x.selected),
    proof = d ? format(d) : "",
    qs = d ? format(d, "Questions") : "";
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    if (dirty || reply || revision || editor)
      window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, reply, revision, editor]);
  function reset() {
    task.current?.abort();
    task.current = null;
    wait(false);
    agree(false);
    edit(undefined);
    copyText("");
    say("");
    show(false);
  }
  function go(t: string) {
    reset();
    view(t);
    window.scrollTo(0, 0);
  }
  function select(r: Row) {
    if (id !== r.id && !(reply && r.id === issue?.id)) {
      if (reply && !confirm("Discard this unapplied answer?")) return false;
      change("");
      cost(["", "", ""]);
      focus(r.id);
      choose(
        ["budget", "deadline", "date", "style", "content"].includes(r.key)
          ? "Constraints"
          : "Agreed work",
      );
    }
    return true;
  }
  function load(next?: Draft, isExample = false) {
    revise("");
    go("Brief");
    set(next);
    type(next?.source || "");
    hist([]);
    flag(!!next && !isExample);
    change("");
    focus("");
    cost(["", "", ""]);
    exampleSet(isExample);
    redact("");
  }
  function leave() {
    return (
      !(dirty || reply || revision) ||
      confirm("Clear unsaved changes and start again?")
    );
  }
  function apply(next: Draft) {
    if (
      next.rows.length > 500 ||
      new Blob([JSON.stringify(next)]).size > 2900000
    ) {
      alert("Split this project into smaller briefs before adding items.");
      return;
    }
    reset();
    if (reply) {
      change("");
      say("Draft changed. Recheck the decision before applying a reply.");
    }
    if (d) hist([...history.slice(-19), d]);
    set(next);
    flag(true);
  }
  function patch(x: Row) {
    if (d)
      apply({
        ...d,
        rows: d.rows.map((y) =>
          x.id === y.id
            ? x
            : x.removed && y.related?.includes(x.id)
              ? { ...y, removed: true }
              : y,
        ),
      });
  }
  function start(value: string, demo = false) {
    try {
      const a = analyze(value);
      if (demo && value === sample) a.title = "Olive & Co.";
      load(a, demo);
    } catch (e) {
      say((e as Error).message);
    }
  }
  async function copy(s: string) {
    try {
      await navigator.clipboard.writeText(s);
      say("Copied to clipboard.");
    } catch {
      copyText(s);
      say("Select the text below and copy it manually.");
    }
  }
  function openLab(x: Row) {
    if (select(x)) go("ScopeLab");
  }
  function aiOpen() {
    if (!d) return;
    go("Online review");
    redact(
      d.source
        .replace(
          /[^\n.!?]*(?:internal|confidential|private|secret|password|api key)[^\n]*/gi,
          "[private]",
        )
        .replace(/[\w.+-]+@[\w.-]+|\+?[\d ()-]{8,}/g, "[redacted]"),
    );
  }
  async function askAI() {
    if (!d || !consent || busy) return;
    const c = new AbortController();
    task.current = c;
    wait(true);
    agree(false);
    try {
      const res = await review(
        outgoing,
        AbortSignal.any([c.signal, AbortSignal.timeout(18000)]),
      );
      if (c.signal.aborted) return;
      const accepted: Row[] = res.rows
        .filter(
          (x: Row) =>
            d.source.includes(x.quote) &&
            d.source.indexOf(x.quote) === d.source.lastIndexOf(x.quote) &&
            !d.rows.some((y) => x.question === y.question),
        )
        .map((x: Row) => ({ ...x, start: d.source.indexOf(x.quote) }));
      if (accepted.length) {
        apply({ ...d, rows: [...d.rows, ...accepted] });
        go("Questions");
      }
      say(
        accepted.length +
          " new questions. Review before selecting." +
          (res.partial ? " Some suggestions were discarded." : ""),
      );
    } catch {
      if (!c.signal.aborted)
        say("Online review unavailable. Your local brief is unchanged.");
    } finally {
      if (task.current === c) wait(false);
    }
  }
  const desk = tab === "Brief" || tab === "ScopeLab";
  const issue = pending.find((x) => x === active) || pending[0];
  const preview = () => {
    if (d && issue)
      try {
        return decide(d, issue, reply, mode);
      } catch {
        return undefined;
      }
  };
  const proposal = preview();
  const revised = (() => {
    try {
      if (d && revision.trim())
        return { ...analyze(d.source + "\n" + revision), title: d.title };
    } catch {}
    return undefined;
  })();
  const summary = (x: Draft) => [
    ...x.rows
      .filter((r) => !r.removed && ["Constraints", "Excluded"].includes(r.kind))
      .map((r) => r.kind + " · " + r.text),
    ...checks(x.rows).map((r) => r.check),
  ];
  const diff = (a: Draft, b: Draft) =>
    summary(a).filter((t) => !summary(b).includes(t));
  const compare =
    d && proposal ? (
      <div className="diff">
        <h3>Proposed changes</h3>
        {diff(d, proposal).map((t, i) => (
          <p key={i}>Remove · {t}</p>
        ))}
        {diff(proposal, d).map((t, i) => (
          <p key={i}>Add · {t}</p>
        ))}
        <p>Resolve · {issue?.question}</p>
      </div>
    ) : null;
  const bars = ["Brief", "ScopeLab", "Checklist", "Questions"];
  return (
    <>
      <header>
        <div className="brand">
          <i>B</i> BriefReady
        </div>
        {d && (
          <nav>
            {bars.map((t) => (
              <button
                key={t}
                aria-pressed={tab === t}
                onClick={() =>
                  t === "ScopeLab" && issue ? openLab(issue) : go(t)
                }
              >
                {t}
              </button>
            ))}
          </nav>
        )}
        <div className="actions">
          <span className="local">
            <LockKeyhole /> On this device
          </span>
          {d && (
            <button className="outline" onClick={() => go("Client preview")}>
              Client preview <ArrowUpRight />
            </button>
          )}
        </div>
      </header>
      <main>
        <div role="status">{msg}</div>
        {manual && (
          <textarea
            readOnly
            aria-label="Copy manually"
            value={manual}
            onFocus={(e) => e.target.select()}
            autoFocus
          />
        )}
        {!d ? (
          <div className="start">
            <section>
              <small>01 / New project</small>
              <h1>Client request</h1>
              <p>
                Paste the message as you received it. Keep the original wording.
              </p>
              <textarea
                aria-label="Client request"
                placeholder="We need a booking page for our studio…"
                value={source}
                onChange={(e) => {
                  type(e.target.value);
                  flag(!!e.target.value);
                  say("");
                }}
              />
              <div className="line">
                <span>{Array.from(source).length} / 10,000</span>
                <button className="primary" onClick={() => start(source)}>
                  Create brief <ArrowRight />
                </button>
              </div>
              <p className="caption">
                English rules run locally. Online questions are optional and
                require consent. Nothing is saved automatically.
              </p>
            </section>
            <aside>
              <small>02 / Preview</small>
              <h2>Project brief</h2>
              <div className="paper">
                {[
                  "Confirmed work",
                  "Decisions to review",
                  "Delivery checklist",
                ].map((t, i) => (
                  <div className="ghost" key={t}>
                    <span>0{i + 1}</span>
                    {t}
                  </div>
                ))}
              </div>
              <button
                className="link"
                onClick={() => leave() && start(sample, true)}
              >
                Try Olive & Co. <ArrowUpRight />
              </button>
              <details>
                <summary>Other examples</summary>
                {examples.map(([label, v]) => (
                  <button key={label} onClick={() => leave() && start(v, true)}>
                    {label}
                  </button>
                ))}
              </details>
              <label className="file">
                <FileText /> Reopen private project
                <input
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file && leave())
                      try {
                        if (file.size > 3000000) throw Error();
                        load(restore(await file.text()));
                        flag(false);
                      } catch {
                        say("Choose a valid BriefReady project under 3 MB.");
                      }
                  }}
                />
              </label>
            </aside>
          </div>
        ) : (
          <>
            <div className="line title">
              <h1>{d.title}</h1>
              <button
                aria-label="Rename project"
                onClick={() => {
                  const name = prompt("Project title", d.title)?.trim();
                  if (name) apply({ ...d, title: name.slice(0, 150) });
                }}
              >
                <PenLine />
              </button>
              <small>{example ? "Example · " : ""}Draft</small>
              <div className="actions">
                <button
                  disabled={!history.length}
                  onClick={() => {
                    if (
                      reply &&
                      !confirm("Undo and discard the unapplied reply?")
                    )
                      return;
                    reset();
                    set(history.at(-1));
                    flag(true);
                    hist(history.slice(0, -1));
                    focus("");
                    change("");
                    say("Last change undone.");
                  }}
                >
                  <Undo2 /> Undo
                </button>
                <button
                  onClick={() => {
                    save("BriefReady-private.json", JSON.stringify(d));
                    flag(false);
                    say(
                      "Private file includes the original and internal context. Unapplied replies and estimates are omitted.",
                    );
                  }}
                >
                  <Download /> Save privately
                </button>
                <button onClick={() => leave() && load()}>
                  <Plus /> New brief
                </button>
              </div>
            </div>
            {desk && (
              <div className="switch">
                <button aria-pressed={mobile} onClick={() => show(true)}>
                  Request
                </button>
                <button aria-pressed={!mobile} onClick={() => show(false)}>
                  {tab}
                </button>
              </div>
            )}
            {desk && (
              <div className={"spread " + (mobile ? "left" : "right")}>
                <section>
                  <h2>Client request</h2>
                  <Source
                    d={d}
                    r={tab === "ScopeLab" ? issue : active}
                    select={(r) => {
                      select(r);
                      edit({ ...r });
                    }}
                  />
                  {CONFIG.api && (
                    <button className="link" onClick={aiOpen}>
                      Optional Gemini questions
                    </button>
                  )}
                  <p className="caption">
                    Local English rules · Check every decision before sharing.
                  </p>
                </section>
                <section className="sheet" key={tab}>
                  {tab === "Brief" ? (
                    <>
                      <div className="line">
                        <h2>Project brief</h2>
                        <button
                          aria-label="Add work"
                          onClick={() => edit(row("Agreed work", ""))}
                        >
                          <Plus /> Add
                        </button>
                      </div>
                      {d.partial && (
                        <p className="warn">
                          Partial review · check the highlighted warnings in
                          Request.
                        </p>
                      )}
                      <div className="paper">
                        {rows
                          .filter((r) =>
                            ["Agreed work", "Constraints", "Excluded"].includes(
                              r.kind,
                            ),
                          )
                          .map((r) => (
                            <div
                              key={r.id}
                              className={
                                "fact" + (id === r.id ? " highlighted" : "")
                              }
                            >
                              <button
                                onClick={() => {
                                  if (select(r)) {
                                    show(true);
                                    if (innerWidth <= 760)
                                      window.scrollTo(0, 0);
                                  }
                                }}
                              >
                                <span className="tick">
                                  <Check />
                                </span>
                                <span>
                                  <small>{r.kind}</small>
                                  {r.text}
                                </span>
                              </button>
                              <button
                                aria-label={"Edit " + r.text}
                                onClick={() => {
                                  if (select(r)) edit({ ...r });
                                }}
                              >
                                <PenLine />
                              </button>
                            </div>
                          ))}
                        {!checks(rows).length && (
                          <p>
                            No deliverable confirmed yet. Review the request or
                            add work.
                          </p>
                        )}
                      </div>
                      {pending.length ? (
                        <div className="decision">
                          <small>
                            {pending.length} decision
                            {pending.length !== 1 ? "s" : ""} to review
                          </small>
                          <h3>{issue.question}</h3>
                          <p>{issue.reason}</p>
                          <button
                            className="primary"
                            onClick={() => {
                              if (select(issue)) {
                                go("ScopeLab");
                                say(
                                  "Copy this question into your client conversation.",
                                );
                                copyText(
                                  issue.question.replace(
                                    /[\w.+-]+@[\w.-]+/g,
                                    "[contact withheld]",
                                  ),
                                );
                              }
                            }}
                          >
                            Prepare question <ArrowRight />
                          </button>
                          <button onClick={() => openLab(issue)}>
                            Review options
                          </button>
                        </div>
                      ) : (
                        <p>
                          Check your scope and exclusions in Client preview.
                        </p>
                      )}
                      {pending
                        .filter((x) => x !== issue)
                        .map((x) => (
                          <button
                            className="row"
                            key={x.id}
                            onClick={() => openLab(x)}
                          >
                            {x.question}
                            <ChevronRight />
                          </button>
                        ))}
                    </>
                  ) : (
                    <>
                      <h2>ScopeLab</h2>
                      <details open={!issue}>
                        <summary>Compare a new request</summary>
                        <p>
                          Compare the original plus a follow-up with the current
                          draft. This is a fresh analysis. Manual edits,
                          decisions and completed checks must be reviewed again.
                        </p>
                        <label>
                          Follow-up message
                          <textarea
                            value={revision}
                            onChange={(e) => revise(e.target.value)}
                          />
                        </label>
                        {revision.trim() && !revised && (
                          <p>
                            Keep the combined request within 10,000 characters.
                          </p>
                        )}
                        {revised && (
                          <div className="diff">
                            <h3>What would change</h3>
                            {diff(d, revised).map((t, i) => (
                              <p key={i}>Remove or reconsider · {t}</p>
                            ))}
                            {diff(revised, d).map((t, i) => (
                              <p key={i}>Proposed · {t}</p>
                            ))}
                            <p>
                              {questions(revised.rows).length} open decisions.
                              Reconfirm price and schedule.
                            </p>
                            <button
                              onClick={() => {
                                if (
                                  confirm(
                                    "Rebuild from the combined messages? Existing edits and decisions will reset. You can undo this change.",
                                  )
                                ) {
                                  apply(revised);
                                  focus("");
                                  revise("");
                                  go("Brief");
                                }
                              }}
                            >
                              Rebuild draft
                            </button>
                          </div>
                        )}
                      </details>
                      {issue ? (
                        <>
                          <label>
                            Decision
                            <select
                              value={issue.id}
                              onChange={(e) =>
                                openLab(
                                  pending.find((x) => x.id === e.target.value)!,
                                )
                              }
                            >
                              {pending.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.question}
                                </option>
                              ))}
                            </select>
                          </label>
                          <h3>{issue.question}</h3>
                          {affected(d, issue).map((x) => (
                            <p key={x.id} className="note">
                              {x.text}
                            </p>
                          ))}
                          {Object.hasOwn(scenarios, issue.key) &&
                            scenarios[issue.key].map(([name, desc, task]) => (
                              <details key={name}>
                                <summary>{name}</summary>
                                <p>{desc}</p>
                                <p>{task}</p>
                              </details>
                            ))}
                          <details>
                            <summary>Compare effort and cost privately</summary>
                            {[
                              "Current hours",
                              "Proposed hours",
                              "Hourly rate",
                            ].map((t, i) => (
                              <label key={t}>
                                {t}
                                <input
                                  type="number"
                                  min="0"
                                  value={hours[i]}
                                  onChange={(e) =>
                                    cost(
                                      hours.map((x, j) =>
                                        j === i ? e.target.value : x,
                                      ),
                                    )
                                  }
                                />
                              </label>
                            ))}
                            {hours.every((v) => v && Number(v) >= 0) && (
                              <p>
                                Cost difference ·{" "}
                                {((+hours[1] - +hours[0]) * +hours[2]).toFixed(
                                  2,
                                )}
                              </p>
                            )}
                          </details>
                          <button
                            onClick={() =>
                              copy(
                                issue.question.replace(
                                  /[\w.+-]+@[\w.-]+/g,
                                  "[contact withheld]",
                                ),
                              )
                            }
                          >
                            Copy question
                          </button>
                          <label>
                            Decision recorded by reviewer
                            <textarea
                              placeholder="Enter the agreed wording…"
                              maxLength={1500}
                              value={reply}
                              onChange={(e) => {
                                focus(issue.id);
                                change(e.target.value);
                              }}
                            />
                          </label>
                          <label>
                            Outcome
                            <select
                              value={mode}
                              onChange={(e) => choose(e.target.value as Kind)}
                            >
                              {[
                                "Agreed work",
                                "Constraints",
                                "Excluded",
                                "Remove",
                              ].map((k) => (
                                <option key={k}>{k}</option>
                              ))}
                            </select>
                          </label>
                          {compare}
                          {reply && !proposal && (
                            <p className="warn">
                              Defer uncertainty. For a negative answer choose
                              Excluded or Remove.
                            </p>
                          )}
                          <button
                            className="primary"
                            disabled={!proposal}
                            onClick={() => {
                              if (proposal) {
                                apply(proposal);
                                change("");
                                focus("");
                                cost(["", "", ""]);
                                go("Brief");
                                say(
                                  "Decision recorded. Review updated checks or undo.",
                                );
                              }
                            }}
                          >
                            Apply decision
                          </button>
                          <button
                            onClick={() => {
                              go("Brief");
                              say(
                                "Decision remains open. Return to ScopeLab to continue.",
                              );
                            }}
                          >
                            Defer
                          </button>
                        </>
                      ) : (
                        <p>
                          No open questions. Return to Brief to edit the scope.
                        </p>
                      )}
                    </>
                  )}
                </section>
              </div>
            )}
            {!desk && (
              <section className="single">
                <h2>{tab}</h2>
                {tab === "Questions" && (
                  <>
                    <p>
                      {pending.length} shown · {picked.length} selected
                    </p>
                    {pending.map((x) => (
                      <div className="fact" key={x.id}>
                        <label>
                          <input
                            type="checkbox"
                            checked={x.selected}
                            onChange={() =>
                              patch({ ...x, selected: !x.selected })
                            }
                          />
                          {x.ai ? "AI suggestion · " : ""}
                          {x.question}
                        </label>
                        <button onClick={() => openLab(x)}>Resolve</button>
                        <button onClick={() => edit({ ...x })}>Edit</button>
                      </div>
                    ))}
                    <h3>Preview selected</h3>
                    <pre>{qs}</pre>
                    <button className="primary" onClick={() => copy(qs)}>
                      Copy questions
                    </button>
                    <button onClick={() => save("Client-message.txt", qs)}>
                      Download message
                    </button>
                  </>
                )}
                {tab === "Checklist" && (
                  <>
                    {!checks(rows).length && <p>No work confirmed yet.</p>}
                    {checks(rows).map((r) => (
                      <div className="fact" key={r.id}>
                        <label>
                          <input
                            type="checkbox"
                            checked={r.done}
                            onChange={() => patch({ ...r, done: !r.done })}
                          />
                          {r.check}
                        </label>
                        <button onClick={() => edit({ ...r })}>Edit</button>
                      </div>
                    ))}
                    <button onClick={() => copy(format(d, "Checks"))}>
                      Copy checks
                    </button>
                  </>
                )}
                {tab === "Client preview" && (
                  <>
                    <p>
                      Only the text below is included. Check it for private
                      details before sharing.
                    </p>
                    <pre>{proof}</pre>
                    <button className="primary" onClick={() => copy(proof)}>
                      Copy brief
                    </button>
                    <button onClick={() => save("Project-brief.txt", proof)}>
                      Download text
                    </button>
                    <button onClick={() => window.print()}>Print / PDF</button>
                  </>
                )}
                {tab === "Online review" && (
                  <>
                    <p>
                      Gemini can suggest questions only. Your edited text goes
                      to our API and Google. Free-tier data may be reviewed or
                      used to improve products. Use public or synthetic examples
                      only. Check the automatic redactions.
                    </p>
                    <label>
                      Outgoing text
                      <textarea
                        disabled={busy}
                        value={outgoing}
                        onChange={(e) => {
                          redact(e.target.value);
                          agree(false);
                        }}
                      />
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => agree(e.target.checked)}
                      />
                      I consent to sending this text once.
                    </label>
                    <button
                      disabled={!consent || busy || !outgoing.trim()}
                      onClick={askAI}
                    >
                      {busy ? "Reviewing…" : "Send for questions"}
                    </button>
                  </>
                )}
                <button className="link" onClick={() => go("Brief")}>
                  Back to editing
                </button>
              </section>
            )}
            {editor && (
              <dialog
                ref={(el) => {
                  if (el && !el.open) el.showModal();
                }}
                onCancel={() => edit(undefined)}
              >
                <h2>Edit item</h2>
                <p>{editor.quote || "Manually added · no source quote"}</p>
                <label>
                  Brief wording
                  <textarea
                    maxLength={10000}
                    value={editor.text}
                    onChange={(e) =>
                      edit({
                        ...editor,
                        text: e.target.value,
                        check: acceptance(e.target.value),
                        done: false,
                      })
                    }
                  />
                </label>
                {editor.question ? (
                  <label>
                    Client question
                    <textarea
                      maxLength={10000}
                      value={editor.question}
                      onChange={(e) =>
                        edit({ ...editor, question: e.target.value || " " })
                      }
                    />
                  </label>
                ) : (
                  <>
                    <label>
                      Section
                      <select
                        value={editor.kind}
                        onChange={(e) =>
                          edit({ ...editor, kind: e.target.value as Kind })
                        }
                      >
                        {[
                          "Agreed work",
                          "Constraints",
                          "Excluded",
                          "Context",
                        ].map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                    </label>
                    {editor.kind === "Agreed work" && (
                      <label>
                        Delivery check
                        <textarea
                          maxLength={12000}
                          value={editor.check}
                          onChange={(e) =>
                            edit({
                              ...editor,
                              check: e.target.value,
                              done: false,
                            })
                          }
                        />
                      </label>
                    )}
                  </>
                )}
                <button
                  className="primary"
                  disabled={
                    !editor.text.trim() ||
                    (!!editor.question && !editor.question.trim()) ||
                    !editor.check.trim()
                  }
                  onClick={() => {
                    const original = rows.find((r) => r.id === editor.id);
                    if (editor.text.length > 10000) {
                      alert("Shorten the item to 10,000 characters.");
                      return;
                    }
                    if (
                      !editor.question &&
                      editor.kind === "Agreed work" &&
                      (original?.kind === "Excluded" ||
                        analyze(editor.text).rows.some(
                          (x) => x.kind === "Excluded",
                        ) ||
                        rows.some(
                          (r) =>
                            r.kind === "Excluded" &&
                            editor.text
                              .toLowerCase()
                              .split(/\s+/)
                              .some(
                                (t) =>
                                  t.length > 2 &&
                                  ![
                                    "the",
                                    "and",
                                    "with",
                                    "for",
                                    "add",
                                    "include",
                                    "should",
                                    "must",
                                  ].includes(t) &&
                                  r.text.toLowerCase().includes(t),
                              ),
                        ))
                    ) {
                      alert(
                        "Check the original exclusion. Change or remove it first, then add reviewed wording.",
                      );
                      return;
                    }
                    const x = { ...editor, manual: true };
                    if (original) patch(x);
                    else apply({ ...d, rows: [...d.rows, x] });
                  }}
                >
                  Save item
                </button>
                {rows.some((x) => x.id === editor.id) &&
                  editor.kind !== "Conflict" &&
                  !editor.question && (
                    <button onClick={() => patch({ ...editor, removed: true })}>
                      Remove item
                    </button>
                  )}
                <button onClick={() => edit(undefined)}>Cancel</button>
              </dialog>
            )}
          </>
        )}
      </main>
      <div className="print">{proof}</div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
