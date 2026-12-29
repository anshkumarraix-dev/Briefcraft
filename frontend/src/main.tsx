import { useState, useEffect, useRef } from "react";
import { acceptance } from "./rules.ts";
import { createRoot } from "react-dom/client";
import {
  analyze,
  checks,
  format,
  groups,
  questions,
  row,
  type Row,
  type Draft,
  type Kind,
} from "./rules.ts";
import { review } from "./cloud";
import { Vault } from "./Vault";
import "./style.css";

const sample =
  "We need a modern website for our pottery studio. Include a gallery and add a contact form. Visitors should get confirmation. No online payments. Launch by 16 April.";
function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <textarea
      className="line"
      aria-label={label}
      rows={Math.max(1, Math.ceil(value.length / 54))}
      value={value}
      maxLength={1500}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
function App() {
  const [source, type] = useState(""),
    [draft, set] = useState<Draft>(),
    [previous, undo] = useState<Draft>();
  const [tab, switchTab] = useState("Review"),
    [left, show] = useState(true),
    [note, msg] = useState(""),
    [focus, highlight] = useState<Row>();
  const [deferred, stash] = useState<Record<string, string>>({});
  const [target, select] = useState(""),
    [reply, answer] = useState(""),
    [preview, propose] = useState(false);
  const [consent, agree] = useState(false),
    [busy, wait] = useState(false),
    [copyText, inspect] = useState(""),
    [all, more] = useState(false);
  const request = useRef<AbortController | null>(null),
    paper = useRef<HTMLDivElement>(null);
  const rows = draft?.rows ?? [],
    qs = questions(rows),
    tasks = checks(rows);
  const current = rows.find((r) => r.id === target);
  function cancel() {
    request.current?.abort();
    request.current = null;
    wait(false);
  }
  function closeReply() {
    select("");
    answer("");
    propose(false);
  }
  function load(d?: Draft) {
    cancel();
    stash({});
    closeReply();
    highlight(undefined);
    undo(undefined);
    set(d);
    type(d?.source ?? "");
    show(!d);
    switchTab("Review");
    msg("");
    inspect("");
    agree(false);
    more(false);
  }
  function change(next: Draft) {
    undo(draft);
    set(next);
    inspect("");
    msg("");
    propose(false);
  }
  function patch(r: Row, p: Partial<Row>) {
    const updated = rows.map((x) => {
      if (x.id === r.id) return { ...x, ...p };
      if (x.id === "check-" + r.id && p.removed !== undefined)
        return { ...x, removed: p.removed };
      return x;
    });
    change({ ...draft!, rows: updated });
  }
  useEffect(() => {
    if (!note || busy) return;
    const timer = setTimeout(() => msg(""), 6500);
    return () => clearTimeout(timer);
  }, [note, busy]);
  function start(manual = false) {
    try {
      const d = analyze(source);
      load(manual ? { ...d, rows: [], partial: false } : d);
    } catch (e) {
      msg((e as Error).message);
    }
  }
  function locate(r: Row) {
    highlight(r);
    show(true);
    requestAnimationFrame(() =>
      paper.current?.querySelector("mark")?.scrollIntoView({ block: "center" }),
    );
  }
  function addByText() {
    const q = prompt("Paste an exact, unique phrase from the request.");
    if (!q?.trim()) return;
    const start = source.indexOf(q);
    if (start < 0 || source.indexOf(q, start + 1) >= 0 || q.length > 512)
      return msg("Use one unique exact phrase of at most 512 characters.");
    if (rows.length >= 100) return msg("Draft limit reached.");
    const item = row(
      "Unclear",
      q,
      q,
      start,
      "What does “" + q + "” mean for delivery?",
    );
    change({ ...draft!, rows: [...rows, { ...item, manual: true }] });
    show(false);
    switchTab("Review");
  }
  function add(kind: Kind) {
    if (rows.length >= 100) return msg("This draft has reached 100 items.");
    const sel = window.getSelection();
    const quote = sel?.toString() ?? "";
    let start = -1;
    if (kind !== "Missing") {
      if (
        !sel?.rangeCount ||
        !quote.trim() ||
        !paper.current?.contains(sel.anchorNode) ||
        !paper.current?.contains(sel.focusNode)
      )
        return msg("Select wording in the original request first.");
      const range = sel.getRangeAt(0).cloneRange();
      range.selectNodeContents(paper.current);
      range.setEnd(
        sel.getRangeAt(0).startContainer,
        sel.getRangeAt(0).startOffset,
      );
      start = range.toString().length;
      if (quote.length > 512) return msg("Select up to 512 characters.");
      if (source.slice(start, start + quote.length) !== quote)
        return msg("Reselect a single phrase.");
    }
    const item = row(
      kind,
      kind === "Missing" ? "New decision" : quote,
      kind === "Missing" ? "" : quote,
      start,
      kind === "Missing"
        ? "What should we agree on?"
        : kind === "Unclear"
          ? "What does “" + quote + "” mean for delivery?"
          : "",
    );
    change({ ...draft!, rows: [...rows, { ...item, manual: true }] });
    show(false);
    switchTab("Review");
  }
  async function ai() {
    if (!consent || request.current) return;
    const ctrl = new AbortController();
    request.current = ctrl;
    wait(true);
    msg("Checking the original wording…");
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const result = await review(source, ctrl.signal);
      if (request.current !== ctrl || ctrl.signal.aborted) return;
      set((old) => {
        if (!old) return old;
        const extra: Row[] = result.rows.filter(
          (a: Row) =>
            !old.rows.some(
              (r) => r.quote === a.quote && r.question === a.question,
            ),
        );
        return {
          ...old,
          partial:
            old.partial ||
            result.partial ||
            old.rows.length + extra.length > 100,
          rows: [...old.rows, ...extra].slice(0, 100),
        };
      });
      inspect("");
      undo(undefined);
      msg("Second review complete. Check any AI questions under Unclear.");
    } catch {
      if (request.current === ctrl)
        msg(
          "Online review unavailable. Your local brief and edits are intact.",
        );
    } finally {
      clearTimeout(timer);
      if (request.current === ctrl) {
        wait(false);
        request.current = null;
        agree(false);
      }
    }
  }
  useEffect(() => () => request.current?.abort(), []);
  async function copy(value: string) {
    inspect(value);
    try {
      await navigator.clipboard.writeText(value);
      msg("Copied to clipboard.");
      inspect("");
    } catch {
      msg("Select and copy the text below.");
      requestAnimationFrame(() =>
        document.querySelector<HTMLTextAreaElement>("#copy")?.select(),
      );
    }
  }
  function ask(r: Row) {
    select(r.id);
    answer(deferred[r.id] || "");
    propose(false);
  }
  function reopen(r: Row) {
    change({
      ...draft!,
      rows: rows.map((x) =>
        x.id === r.id
          ? { ...x, reply: undefined }
          : x.id === "check-" + r.id
            ? { ...x, removed: true, done: false }
            : x,
      ),
    });
  }
  function apply() {
    if (!current || !preview) return;
    const linked = rows.find((x) => x.id === "check-" + current.id);
    if (
      linked?.manual &&
      !confirm(
        "Replace the manually edited confirmation check with this approved answer?",
      )
    )
      return;
    const updated = rows.map((r) => {
      if (r.id === current.id) return { ...r, reply };
      if (r.id === "check-" + current.id)
        return {
          ...r,
          text: "Confirmation: " + reply,
          manual: false,
          check: "Verify the approved reply: " + reply,
          reply,
          done: false,
          removed: false,
        };
      return r;
    });
    if (
      current.key === "channel" &&
      !updated.some((r) => r.id === "check-" + current.id)
    ) {
      if (updated.length >= 100) return msg("Draft limit reached.");
      updated.push({
        ...row("Agreed work", "Confirmation: " + reply),
        id: "check-" + current.id,
        reply,
        reason: "Approved reply",
        check: "Verify the approved reply: " + reply,
      });
    }
    stash({ ...deferred, [current.id]: "" });
    change({ ...draft!, rows: updated });
    closeReply();
    msg("Reply recorded. Check the linked decision before sharing.");
  }
  return (
    <>
      <header>
        <b className="brand">
          <i aria-hidden="true" />
          BriefReady
        </b>
        <span className="sub">ScopeLab</span>
        <div className="grow" />
        <small className="local">Local review</small>
        {draft && (
          <button
            onClick={() => {
              if (confirm("Clear the original and unsaved work?")) load();
            }}
          >
            New brief
          </button>
        )}
      </header>
      {draft && (
        <div className="mobile">
          <button aria-pressed={left} onClick={() => show(true)}>
            Original
          </button>
          <button aria-pressed={!left} onClick={() => show(false)}>
            Brief
          </button>
        </div>
      )}
      <main className={left ? "left" : "right"}>
        <aside>
          <div className="kicker">01 &nbsp; / &nbsp; SOURCE</div>
          <h1>Client request</h1>
          {!draft ? (
            <>
              <p>
                Paste the message as it came in. Remove private details first.
              </p>
              <div className="input">
                <textarea
                  aria-label="Client request"
                  placeholder="We need a website for our studio…"
                  value={source}
                  onChange={(e) => {
                    type(e.target.value);
                    msg("");
                  }}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") start();
                  }}
                />
                <div className="flex">
                  <button
                    onClick={() => {
                      if (
                        !source ||
                        confirm("Replace this text with the example?")
                      ) {
                        type(sample);
                        msg("");
                      }
                    }}
                  >
                    Try an example
                  </button>
                  <small>
                    {Array.from(source).length.toLocaleString("en-US")} / 10,000
                  </small>
                </div>
              </div>
              <div className="actions">
                <button className="primary" onClick={() => start()}>
                  Review request &nbsp; →
                </button>
                <button onClick={() => start(true)}>Start manually</button>
              </div>
              <p className="fine">
                Local review stays in this tab. Refreshing clears unsaved work.
              </p>
            </>
          ) : (
            <>
              <div
                className="paper"
                tabIndex={0}
                aria-label="Original request"
                ref={paper}
              >
                {focus ? (
                  <>
                    {source.slice(0, focus.start)}
                    <mark>{focus.quote}</mark>
                    {source.slice(focus.start + focus.quote.length)}
                  </>
                ) : (
                  source
                )}
              </div>
              {focus && (
                <button
                  onClick={() => {
                    highlight(undefined);
                    show(false);
                  }}
                >
                  ← Return to brief
                </button>
              )}
              <p className="fine">
                Select wording above or enter an exact quote.
              </p>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => add("Agreed work")}
              >
                + Work
              </button>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => add("Unclear")}
              >
                + Unclear
              </button>
              <button onClick={() => add("Missing")}>+ Missing</button>
              <button onClick={addByText}>Enter quote</button>
              <details>
                <summary>Optional AI review</summary>
                {!CONFIG.api ? (
                  <p>Online review is off. Local tools are ready.</p>
                ) : (
                  <>
                    <p>
                      Only use synthetic or public text. Google may store,
                      review and use free-tier inputs to improve its products.
                      Never send personal, confidential or sensitive
                      information.
                    </p>
                    <label>
                      <input
                        disabled={busy}
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => agree(e.target.checked)}
                      />{" "}
                      Send this original request to the review server and Google
                      Gemini for extra questions.
                    </label>
                    {busy ? (
                      <button
                        onClick={() => {
                          cancel();
                          msg(
                            "Stopped waiting. The request may already have been sent.",
                          );
                        }}
                      >
                        Cancel
                      </button>
                    ) : (
                      <button disabled={!consent} onClick={ai}>
                        Get second review
                      </button>
                    )}
                  </>
                )}
              </details>
              <p className="fine">
                Refresh clears unsaved edits. It cannot retract sent text.
              </p>
            </>
          )}
          <Vault draft={draft} load={load} />
        </aside>
        <article>
          <div className="flex">
            <div className="kicker">02 &nbsp; / &nbsp; DRAFT</div>
            {draft && (
              <button
                disabled={!previous}
                onClick={() => {
                  if (previous) {
                    set(previous);
                    undo(undefined);
                    closeReply();
                    inspect("");
                    msg("Last change undone.");
                  }
                }}
              >
                Undo
              </button>
            )}
          </div>
          {!draft ? (
            <div className="empty">
              <svg
                width="168"
                height="142"
                viewBox="0 0 168 142"
                aria-hidden="true"
              >
                <g stroke="#294b42" strokeWidth="1.5" fill="#e2ebe2">
                  <path d="M23 19l89 9-11 102-89-9z" />
                  <path fill="#fffcf5" d="M44 8h84v111H44z" />
                  <path d="M58 27h33m-33 9h55m-55 9h47m-47 28h43m-43 10h56m-56 10h34" />
                  <path stroke="#c28442" strokeWidth="10" d="M57 57h48" />
                  <path fill="#174f44" d="M146 40l10 4-24 62-10 9v-14z" />
                </g>
              </svg>
              <h2>From message to brief</h2>
              <p>
                See what’s agreed, trace it to the original words and decide
                what to ask next.
              </p>
              <div className="legend">
                <span>Agreed work</span>
                <span>Unclear</span>
                <span>Missing</span>
              </div>
            </div>
          ) : (
            <>
              <input
                className="title"
                aria-label="Project title"
                value={draft.title}
                onChange={(e) => change({ ...draft, title: e.target.value })}
              />
              <nav>
                {["Review", "Checks", "Questions", "Export"].map((t) => (
                  <button
                    key={t}
                    aria-pressed={tab === t}
                    onClick={() => {
                      switchTab(t);
                      inspect("");
                    }}
                  >
                    {t}
                  </button>
                ))}
              </nav>
              {draft.partial && (
                <p className="warn">
                  Partial review. Verify long passages and add missed decisions
                  manually.
                </p>
              )}
              {tab === "Review" && (
                <>
                  <p className="fine">
                    Check each suggestion. Edit wording or select a quote to
                    trace it.
                  </p>
                  <div className="jump">
                    {groups.map(
                      (g) =>
                        rows.some((r) => r.kind === g && !r.removed) && (
                          <a key={g} href={"#group" + groups.indexOf(g)}>
                            {g}
                          </a>
                        ),
                    )}
                  </div>
                  {groups.map((g) => {
                    const items = rows.filter(
                      (r) => r.kind === g && !r.removed,
                    );
                    if (!items.length) return null;
                    return (
                      <section key={g} id={"group" + groups.indexOf(g)}>
                        <h3>
                          {g} <small>{items.length}</small>
                        </h3>
                        {items.map((r) => (
                          <div className="item" key={r.id}>
                            <Field
                              label={g + " wording"}
                              value={r.text}
                              onChange={(text) =>
                                patch(r, {
                                  text,
                                  manual: true,
                                  done: false,
                                  check:
                                    r.kind === "Agreed work" && !r.custom
                                      ? acceptance(text)
                                      : r.check,
                                })
                              }
                            />
                            {r.quote && (
                              <button
                                className="quote"
                                onClick={() => locate(r)}
                              >
                                “{r.quote}” ↗
                              </button>
                            )}
                            <small>
                              {r.ai ? "AI · " : ""}
                              {r.manual ? "Edited · " : ""}
                              {r.reason}
                            </small>
                            {r.reply && (
                              <p>
                                Reply · {r.reply}{" "}
                                {r.question && (
                                  <button onClick={() => reopen(r)}>
                                    Reopen
                                  </button>
                                )}
                              </p>
                            )}
                            {r.key === "channel" && !r.reply && (
                              <details open>
                                <summary>
                                  ScopeLab · Compare possibilities
                                </summary>
                                <p>
                                  <b>On the page</b> — Visitors see a success
                                  message. Test that it appears only after
                                  submission succeeds.
                                </p>
                                <p>
                                  <b>By email</b> — Visitors get a receipt.
                                  Collect an address and test delivery and
                                  failure handling.
                                </p>
                                <p>Neither option is agreed yet.</p>
                                <button onClick={() => copy(r.question)}>
                                  Copy question
                                </button>
                              </details>
                            )}
                            <div className="controls">
                              <select
                                aria-label="Classification"
                                value={r.kind}
                                onChange={(e) => {
                                  const kind = e.target.value as Kind;
                                  patch(r, {
                                    kind,
                                    manual: true,
                                    done: false,
                                    reason: "Manually classified.",
                                    question:
                                      kind === "Agreed work" ||
                                      kind === "Excluded"
                                        ? ""
                                        : r.question ||
                                          "What needs to be decided?",
                                    check: acceptance(r.text),
                                  });
                                }}
                              >
                                {groups
                                  .filter(
                                    (k) =>
                                      k !== "Agreed work" || r.quote || r.reply,
                                  )
                                  .map((k) => (
                                    <option key={k}>{k}</option>
                                  ))}
                              </select>
                              {r.question && (
                                <button onClick={() => ask(r)}>
                                  {r.reply
                                    ? "Revise reply"
                                    : deferred[r.id]
                                      ? "Resume reply"
                                      : "Add reply"}
                                </button>
                              )}
                              <button
                                onClick={() => patch(r, { removed: true })}
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        ))}
                      </section>
                    );
                  })}
                  {rows
                    .filter((r) => r.removed)
                    .map((r) => (
                      <button
                        key={r.id}
                        onClick={() => patch(r, { removed: false })}
                      >
                        Restore {r.text}
                      </button>
                    ))}
                  <button onClick={() => add("Missing")}>
                    + Missing decision
                  </button>
                </>
              )}
              {tab === "Checks" && (
                <>
                  <h3>Delivery checks</h3>
                  {!tasks.length && (
                    <p>Confirm work in Review before adding delivery checks.</p>
                  )}
                  {tasks.map((r) => (
                    <div key={r.id} className="task">
                      <input
                        type="checkbox"
                        aria-label="Complete check"
                        checked={r.done}
                        onChange={() => patch(r, { done: !r.done })}
                      />
                      <Field
                        label="Acceptance check"
                        value={r.check}
                        onChange={(check) =>
                          patch(r, {
                            check,
                            done: false,
                            manual: true,
                            custom: true,
                          })
                        }
                      />
                    </div>
                  ))}
                </>
              )}
              {tab === "Questions" && (
                <>
                  <h3>Ask the client</h3>
                  <p>Only selected questions appear in the export.</p>
                  {(all ? qs : qs.slice(0, 3)).map((r) => (
                    <div key={r.id} className="item">
                      <div className="task">
                        <input
                          type="checkbox"
                          aria-label="Include question"
                          checked={r.selected}
                          onChange={() => patch(r, { selected: !r.selected })}
                        />
                        <Field
                          label="Question"
                          value={r.question}
                          onChange={(question) =>
                            patch(r, { question, manual: true })
                          }
                        />
                      </div>
                      <button onClick={() => ask(r)}>Add reply</button>
                    </div>
                  ))}
                  {!qs.length && (
                    <p>
                      No open questions. Add a missing decision in Review if
                      needed.
                    </p>
                  )}
                  {qs.length > 3 && (
                    <button onClick={() => more(!all)}>
                      {all ? "Show fewer" : "Show all " + qs.length}
                    </button>
                  )}
                </>
              )}
              {tab === "Export" && <pre>{format(draft)}</pre>}
              <footer>
                {["Brief", "Checks", "Questions"].map((t) => (
                  <button
                    key={t}
                    className={t === "Brief" ? "primary" : ""}
                    onClick={() => copy(format(draft, t))}
                  >
                    Copy {t.toLowerCase()}
                  </button>
                ))}
              </footer>
            </>
          )}
        </article>
      </main>
      {current && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={closeReply}
        >
          <h2>Review a reply</h2>
          <p>{current.question}</p>
          <label>
            Exact client reply
            <textarea
              maxLength={1500}
              value={reply}
              onChange={(e) => {
                answer(e.target.value);
                propose(false);
              }}
            />
          </label>
          {preview ? (
            <>
              <p>Before · {current.reply || "To be confirmed"}</p>
              <p>After · {reply}</p>
              <p>
                This closes the question.{" "}
                {current.key === "channel"
                  ? "The confirmation check becomes “Verify the approved reply: " +
                    reply +
                    "” and resets to incomplete."
                  : "Other checks stay unchanged."}
              </p>
              <button className="primary" onClick={apply}>
                Accept reply
              </button>
            </>
          ) : (
            <button
              className="primary"
              disabled={!reply.trim()}
              onClick={() => propose(true)}
            >
              Preview change
            </button>
          )}
          <button
            onClick={() => {
              stash({ ...deferred, [current.id]: reply });
              closeReply();
            }}
          >
            Defer
          </button>
          <button
            onClick={() => {
              stash({ ...deferred, [current.id]: "" });
              closeReply();
            }}
          >
            Discard
          </button>
        </dialog>
      )}
      {copyText && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => inspect("")}
        >
          <label>
            Copy manually
            <textarea
              id="copy"
              readOnly
              value={copyText}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <button onClick={() => inspect("")}>Done</button>
        </dialog>
      )}
      <div role="status" onClick={() => msg("")}>
        {note}
      </div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
