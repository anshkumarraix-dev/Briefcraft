import { Publish, ClientReview } from "./Rooms";
import { Simulator } from "./Simulator";
import { Evidence, Untangle, CopyAction } from "./Evidence";
import { flushSync } from "react-dom";
import { Changes, trial } from "./Changes";
import { Projects, Details } from "./Projects";
import { clientMessage, handoff } from "./studioTools.ts";
import { publicExcerpt, reviewOutline, reconcileReview } from "./secondPass.ts";
import { Guide } from "./Guide";
import { Clients } from "./Clients";
import { field, industries } from "./industries.ts";
import {
  Smartphone,
  PenTool,
  Clapperboard,
  Armchair,
  Megaphone,
  Camera,
  Boxes,
  CalendarDays,
  NotebookPen,
  PanelsTopLeft,
  ArrowLeft,
} from "lucide-react";
import { useMemo, useState, useEffect, useRef } from "react";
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
  followUp,
  clientText,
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
import "./ink.css";
import "./pact.css";

const sample =
  "We need a booking page for Olive & Co. Keep it under ₹25,000 and launch by 10 May. No online payments. Could you take a deposit at checkout?";
import olive from "./images/olive.webp";
import restaurant from "./images/restaurant.webp";
import workshop from "./images/workshop.webp";
import catalogue from "./images/catalogue.webp";
const projects = [
  {
    name: "Olive & Co.",
    photo: olive,
    request: sample,
    quote: "We need a booking page.",
    highlight: "No online payments.",
    end: "Could we take a deposit at checkout?",
    question: "How should guests pay the deposit?",
  },
  {
    name: "Restaurant",
    photo: restaurant,
    request: examples[0][1],
    quote: "Customers should be able to",
    highlight: "book tables",
    end: "and receive confirmation.",
    question: "Is each table reserved instantly or after staff approval?",
  },
  {
    name: "Workshop",
    photo: workshop,
    request: examples[1][1],
    quote: "Build a workshop website. Add registration.",
    highlight: "No login. Add login.",
    end: "",
    question: "Should guests register without an account?",
  },
  {
    name: "Catalogue",
    photo: catalogue,
    request: examples[2][1],
    quote: "Design a catalogue for our furniture store.",
    highlight: "Add checkout if approved.",
    end: "",
    question: "Is checkout part of this release?",
  },
];
const symbols = [
  Smartphone,
  PenTool,
  Clapperboard,
  Armchair,
  Megaphone,
  Camera,
  Boxes,
  CalendarDays,
  NotebookPen,
  PanelsTopLeft,
];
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
    if (mark.current?.getClientRects().length) {
      const box = mark.current.closest(".letter")!;
      if (innerWidth > 760)
        box.scrollTop +=
          mark.current.getBoundingClientRect().top -
          box.getBoundingClientRect().top -
          box.clientHeight * 0.35;
      else mark.current.scrollIntoView({ block: "center" });
    }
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
function Proof({ text }: { text: string }) {
  return (
    <pre className="proof">
      {text.split("\n").map((line, i, all) => (
        <span
          key={i}
          className={
            i === 0
              ? "proofTitle"
              : i === 1
                ? "proofStatus"
                : /^(Prepared for|Prepared by|Reference)   /.test(line)
                  ? "proofMeta"
                  : all[i - 1] === "" && line
                    ? "proofHeading"
                    : ""
          }
        >
          {line}
          {i < all.length - 1 ? "\n" : ""}
        </span>
      ))}
    </pre>
  );
}
function App() {
  const [printText, printOnly] = useState("");
  const [shortMessage, shorten] = useState(false);
  const [voice, chooseVoice] = useState("Professional");
  const [pickedProject, pickProject] = useState(-1);
  const project = projects[pickedProject];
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
    [pass, status] = useState("Draft ready"),
    [hours, cost] = useState(["", "", ""]),
    [example, exampleSet] = useState(false);
  const [reviewed, reviewedByMe] = useState(false);
  const task = useRef<AbortController | null>(null);
  const rows = d?.rows.filter((x) => !x.removed) || [],
    pending = questions(rows),
    active = rows.find((x) => x.id === id) || pending[0] || rows[0];
  const ready =
    !!d &&
    !d.partial &&
    checks(rows).length > 0 &&
    !rows.some(
      (x) =>
        ["Conflict", "Missing", "Unclear"].includes(x.kind) &&
        (!x.ai || x.selected),
    );
  const picked = pending.filter((x) => x.selected),
    proof = d
      ? handoff(
          d,
          reviewed &&
            ready &&
            pass === "Pactlume Intelligence · initial review complete",
        )
      : "",
    qs = d ? clientMessage(d, shortMessage, voice) : "";
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    if (dirty || reply || revision || editor)
      window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, reply, revision, editor]);
  function stopReview() {
    task.current?.abort();
    task.current = null;
    wait(false);
  }
  function reset() {
    reviewedByMe(false);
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
        ["budget", "deadline", "date", "style", "content"].includes(r.key) ||
          r.key.startsWith("field-")
          ? "Constraints"
          : "Agreed work",
      );
    }
    return true;
  }
  function load(next?: Draft, isExample = false) {
    chooseVoice("Professional");
    shorten(false);
    stopReview();
    pickProject(-1);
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
    status(isExample ? "Practice brief" : CONFIG.api ? "Draft ready" : "Basic assessment · on this device");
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
    stopReview();
    reset();
    if (reply) {
      change("");
      say("Draft changed. Recheck the decision before applying a reply.");
    }
    status("Edited draft · check changes");
    if (d) hist(next.ledger === d.ledger ? [...history.slice(-19), d] : []);
    set(next);
    flag(true);
    exampleSet(false);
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
      if (demo)
        a.title =
          projects.find((p) => p.request === value)?.name ??
          industries.find((p) => p.example === value)?.name ??
          a.title;
      load(a, demo);
      if (!demo && CONFIG.api) void finish(a);
    } catch (e) {
      say((e as Error).message);
    }
  }
  async function copy(s: string) {
    try {
      await navigator.clipboard.writeText(s);
      copyText("");
      say("Copied to clipboard.");
      return true;
    } catch {
      copyText(s);
      say("Select the text below and copy it manually.");
      requestAnimationFrame(() => {
        const manual = document.querySelector<HTMLTextAreaElement>(
          'textarea[aria-label="Copy manually"]',
        );
        manual?.focus();
        manual?.select();
      });
      return false;
    }
  }
  function openLab(x: Row) {
    if (select(x)) go("ScopeLab");
  }
  async function finish(base: Draft) {
    const excerpt = publicExcerpt(base.source);
    const outline = reviewOutline(base.rows, excerpt);
    if (!outline.text || !excerpt.replace(/\[[^\]]+\]/g, "").trim()) {
      status("Basic assessment · limited source text");
      return;
    }
    const c = new AbortController();
    task.current = c;
    wait(true);
    status("Pactlume Intelligence · checking details");
    try {
      const result = await review(
        excerpt,
        outline.text,
        AbortSignal.any([c.signal, AbortSignal.timeout(18000)]),
      );
      if (c.signal.aborted) return;
      const seen = new Set(
        base.rows.map((r) => r.question.trim().toLowerCase()),
      );
      let partial =
        result.partial || !!outline.omitted || excerpt !== base.source;
      const additional: Row[] = [];
      for (const r of result.rows as Row[]) {
        const pos = base.source.indexOf(r.quote);
        if (
          pos < 0 ||
          base.source.lastIndexOf(r.quote) !== pos ||
          publicExcerpt(r.question) !== r.question
        ) {
          partial = true;
          continue;
        }
        const key = r.question.trim().toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        additional.push({ ...r, start: pos, selected: true });
      }
      if (base.rows.length + additional.length > 500) throw Error();
      set((current) =>
        current?.source === base.source
          ? { ...current, rows: reconcileReview(current.rows, additional) }
          : current,
      );
      if (additional.length) flag(true);
      status(
        partial
          ? "Pactlume Intelligence · partial review"
          : "Pactlume Intelligence · initial review complete",
      );
      if (additional.length)
        say(
          "Added " +
            additional.length +
            " clarification" +
            (additional.length === 1 ? "" : "s") +
            " to Questions.",
        );
    } catch {
      if (!c.signal.aborted)
        status("Basic assessment · extended review unavailable");
    } finally {
      if (task.current === c) {
        task.current = null;
        wait(false);
      }
    }
  }
  const desk = tab === "Brief" || tab === "ScopeLab";
  const issue = pending.find((x) => x === active) || pending[0];
  let issueError = "";
  const preview = () => {
    if (d && issue)
      try {
        return decide(d, issue, reply, mode);
      } catch (e) {
        issueError = (e as Error).message;
        return undefined;
      }
  };
  const proposal = preview();
  const revised = useMemo(() => {
    try {
      if (d && revision.trim()) return followUp(d, revision);
    } catch {
      return undefined;
    }
  }, [d, revision]);
  const peek = useMemo(() => {
    if (d || !source.trim() || source.length > 2500) return;
    try {
      return analyze(source);
    } catch {
      return undefined;
    }
  }, [source, d]);
  const protectedNote =
    !!d &&
    (clientText(d.source) !== d.source ||
      proof.includes("[withheld") ||
      proof.includes("[contact withheld]"));
  const summary = (x: Draft) => [
    ...x.rows
      .filter((r) => !r.removed && ["Constraints", "Excluded"].includes(r.kind))
      .map((r) => r.kind + " · " + r.text),
    ...checks(x.rows).map((r) => r.check),
  ];
  const diff = (a: Draft, b: Draft) => {
    const known = new Set(summary(b));
    return summary(a).filter((t) => !known.has(t));
  };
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
  const bars = ["Brief", "ScopeLab", "Checklist", "Questions", "Changes"];
  return (
    <>
      <header>
        <div className="brand">
          <img src="/beacon.svg" width="27" height="35" alt="" />
          Pactlume<sup>™</sup>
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
          {!d && (
            <span className="local">
              <LockKeyhole /> Pactlume Intelligence
            </span>
          )}
          <Guide />
          <Projects
            draft={d}
            saved={() => flag(false)}
            open={(item) => {
              if (!leave()) return false;
              load(item);
              flag(false);
              return true;
            }}
          />
          {CONFIG.db && (
            <Clients
              draft={d}
              saved={() => {
                flag(false);
                say("A copy was saved to Clients.");
              }}
              open={(item) => {
                if (!leave()) return false;
                load(item);
                flag(false);
                return true;
              }}
            />
          )}
          {d && (
            <button className="outline" onClick={() => go("Client preview")}>
              Client preview <ArrowUpRight />
            </button>
          )}
        </div>
      </header>
      <main>
        <div role="status" className={msg ? "notice" : ""}>
          {msg}
          {msg && (
            <button
              aria-label="Dismiss"
              onClick={() => {
                say("");
                copyText("");
              }}
            >
              ×
            </button>
          )}
        </div>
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
          <div className="intake">
            <div className="intro">
              <h1>
                Know it before you <em>owe it.</em>
              </h1>
              <p>
                Turn a client message into a clear brief. Catch the questions
                that could change your quote.
              </p>
            </div>
            <div className="start">
              <section>
                <div className="line sectionTop">
                  <h2>
                    <FileText /> Client request
                  </h2>
                  <button
                    className="outline"
                    onClick={() => leave() && start(projects[1].request, true)}
                  >
                    Try a sample <ArrowUpRight />
                  </button>
                </div>
                <textarea
                  aria-label="Client request"
                  placeholder="Paste the client’s email, chat or project notes here…"
                  value={source}
                  onChange={(e) => {
                    type(e.target.value);
                    flag(!!e.target.value);
                    say("");
                  }}
                />
                {CONFIG.api && (
                  <div className="disclosure" id="processing">
                    Use public or fictional text only. Creating a brief sends
                    filtered text and a draft outline for automatic external AI
                    review. Human review and product improvement may apply.
                    <details>
                      <summary>Privacy and processing</summary>
                      <p>
                        Google’s Gemini service processes this review. Filtering
                        can miss private details. Never include personal or
                        confidential information. Samples stay on this device.
                        Saving online separately uses Supabase.
                      </p>
                    </details>
                  </div>
                )}
                <div className="line">
                  <span>{Array.from(source).length} / 10,000</span>
                  <button
                    className="primary"
                    aria-describedby={CONFIG.api ? "processing" : undefined}
                    onClick={() => start(source)}
                  >
                    Create brief <ArrowRight />
                  </button>
                </div>
                <p className="caption">
                  {CONFIG.api
                    ? "English works best. Nothing saves automatically."
                    : "Your request stays on this device unless you choose to share or save online."}
                </p>
                <Untangle />
              </section>
              <aside>
                <small>
                  {peek
                    ? "02 / Live outline"
                    : project
                      ? "02 / Worked example"
                      : "Explore the workspace"}
                </small>
                {!peek && !project ? (
                  <div className="explore">
                    <div className="triptych" hidden aria-hidden="true">
                      {[workshop, catalogue, restaurant].map((src) => (
                        <img key={src} src={src} alt="" />
                      ))}
                    </div>
                    <button
                      className="demoOrder"
                      onClick={() => {
                        if (!leave()) return;
                        load(
                          {
                            ...analyze(
                              "Create a catalogue page. Include a contact form. No online payments.",
                            ),
                            title: "The showroom catalogue",
                            ledger: trial(),
                          },
                          true,
                        );
                        go("Changes");
                      }}
                    >
                      <span>
                        <small>CHANGE REQUEST　 /　 DEMO</small>“Can we add
                        online payments?”
                        <em>Compare the request and quote the extra work.</em>
                      </span>
                      <ArrowRight />
                    </button>
                    <h2>Try a sample brief</h2>
                    <div className="industries">
                      {industries.map((item, i) => {
                        const Icon = symbols[i];
                        return (
                          <button
                            key={item.name}
                            onClick={() => leave() && start(item.example, true)}
                          >
                            <Icon />
                            {item.name}
                            <ChevronRight />
                          </button>
                        );
                      })}
                    </div>
                    <button className="link" onClick={() => pickProject(0)}>
                      Browse visual examples <ArrowUpRight />
                    </button>
                  </div>
                ) : (
                  <>
                    {!peek && (
                      <button onClick={() => pickProject(-1)}>
                        <ArrowLeft />
                        All industries
                      </button>
                    )}
                    <div
                      className={peek ? "stationery" : "stationery illustrated"}
                      key={peek ? "input" : project.name}
                    >
                      {!peek && (
                        <img
                          className="cover"
                          src={project.photo}
                          width="1000"
                          height="244"
                          alt=""
                        />
                      )}
                      <div className="leaf">
                        <span>
                          {peek
                            ? (field(
                                checks(peek.rows)
                                  .map((r) => r.text)
                                  .join(" "),
                              )?.name ?? "Live preview")
                            : project.name}
                        </span>
                        <i aria-hidden="true">B</i>
                      </div>
                      {peek ? (
                        <>
                          <h2>
                            {checks(peek.rows).length} work{" "}
                            {checks(peek.rows).length === 1 ? "item" : "items"}
                          </h2>
                          {checks(peek.rows)
                            .slice(0, 3)
                            .map((r, i) => (
                              <p className="mini" key={i}>
                                <Check />
                                {clientText(r.text)}
                              </p>
                            ))}
                          <div className="query">
                            {questions(peek.rows)[0]
                              ? clientText(questions(peek.rows)[0].question)
                              : "Review wording and exclusions before sharing."}
                          </div>
                          <p className="caption">
                            {questions(peek.rows).length} open decisions ·{" "}
                            {
                              peek.rows.filter((x) => x.kind === "Excluded")
                                .length
                            }{" "}
                            exclusions
                          </p>
                        </>
                      ) : (
                        <>
                          <blockquote>
                            “{project.quote} <mark>{project.highlight}</mark>
                            {project.end && " " + project.end}”
                          </blockquote>
                          <div className="query">
                            <small>One decision to clarify</small>
                            {project.question}
                          </div>
                          <button
                            className="link"
                            onClick={() =>
                              leave() && start(project.request, true)
                            }
                          >
                            Try {project.name} <ArrowUpRight />
                          </button>
                        </>
                      )}
                    </div>
                    {!peek && (
                      <div
                        className="picker"
                        role="group"
                        aria-label="Preview an example"
                      >
                        {projects.map((p, i) => (
                          <button
                            key={p.name}
                            aria-label={"Preview " + p.name}
                            aria-pressed={i === pickedProject}
                            onClick={() => pickProject(i)}
                          >
                            <img
                              width="1000"
                              height="244"
                              alt=""
                              src={p.photo}
                            />
                            <span>{p.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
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
                          say("Choose a valid Pactlume project under 3 MB.");
                        }
                    }}
                  />
                </label>
              </aside>
            </div>
          </div>
        ) : (
          <>
            <div className="line title">
              <div className="projectName">
                {(d.client || d.reference) && (
                  <small>
                    {[d.client, d.reference].filter(Boolean).join("　 /　 ")}
                  </small>
                )}
                <h1>{d.title}</h1>
              </div>
              <Details draft={d} update={apply} />
              <small>
                {example ? "Example" : dirty ? "Unsaved draft" : "Draft ready"}
              </small>
              <div className="actions">
                <button
                  disabled={
                    !history.length || history.at(-1)?.ledger !== d.ledger
                  }
                  onClick={() => {
                    if (
                      reply &&
                      !confirm("Undo and discard the unapplied reply?")
                    )
                      return;
                    stopReview();
                    reset();
                    status("Edited draft · check changes");
                    set({ ...history.at(-1)!, plan: d.plan });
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
                    save("Pactlume-private.json", JSON.stringify(d));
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
            {tab === "Brief" && (
              <div className="secondPass">
                <span>
                  <strong role="status" className={busy ? "scanning" : ""}>
                    {pass}
                  </strong>{" "}
                  · {pending.length} open{" "}
                  {pending.length === 1 ? "question" : "questions"}
                </span>
                <div className="actions">
                  <button onClick={() => go("Estimate")}>Compare plans</button>
                  <button
                    onClick={() =>
                      go(pending.length ? "Questions" : "Client preview")
                    }
                  >
                    {pending.length
                      ? "Prepare client message"
                      : "Review handoff"}{" "}
                    <ArrowRight />
                  </button>
                </div>
              </div>
            )}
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
                  <h2>
                    <FileText /> Original request
                  </h2>
                  <p className="sourceHint">
                    Select a brief item to highlight its original wording.
                  </p>
                  <Source
                    d={d}
                    key={mobile ? "source" : "review"}
                    r={
                      tab === "ScopeLab"
                        ? issue
                        : active?.kind === "Missing"
                          ? undefined
                          : active
                    }
                    select={(r) => {
                      select(r);
                      edit({ ...r });
                    }}
                  />
                  <p className="caption">
                    Confirm open decisions with the client before sharing.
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
                      {protectedNote && (
                        <p className="safety">
                          <LockKeyhole />
                          Private or contact wording detected. Check Client
                          preview.
                        </p>
                      )}
                      <div className="xray">
                        <div className="line">
                          <b>Project X-Ray</b>
                          <small>
                            {pending.length
                              ? "Before you quote"
                              : "Check the draft"}
                          </small>
                        </div>
                        {!pending.length && (
                          <p>
                            No open questions detected. Verify scope, price and
                            dates before sharing.
                          </p>
                        )}
                        {pending.slice(0, 3).map((r, i) => (
                          <button
                            key={r.id}
                            className="queue"
                            onClick={() => openLab(r)}
                          >
                            <b>0{i + 1}</b>
                            <span>
                              {clientText(r.question)}
                              <small>
                                {r.kind === "Conflict"
                                  ? "Conflicting terms · settle before quoting"
                                  : r.key === "calendar"
                                    ? "Booking policy changes the build"
                                    : r.key === "currency"
                                      ? "Confirm the fee basis"
                                      : r.key === "delivery-day"
                                        ? "Avoid a date mismatch"
                                        : r.kind === "Missing"
                                          ? "To be confirmed"
                                          : "Review the wording"}
                              </small>
                            </span>
                            <ArrowRight />
                          </button>
                        ))}
                      </div>
                      <div className="copyTools">
                        <CopyAction
                          label="Copy brief"
                          value={proof}
                          copy={copy}
                          primary
                        />
                        {picked.length > 0 && (
                          <CopyAction
                            label="Copy questions"
                            value={format(d, "Questions")}
                            copy={copy}
                          />
                        )}
                      </div>
                      <Evidence
                        rows={rows}
                        active={active}
                        onSelect={(r) => {
                          if (select(r) && innerWidth <= 760) {
                            show(true);
                            requestAnimationFrame(() =>
                              document
                                .querySelector(".switch")
                                ?.scrollIntoView(),
                            );
                          }
                        }}
                        onEdit={(r) => {
                          if (select(r)) edit({ ...r });
                        }}
                        onResolve={openLab}
                      />
                      {issue && (
                        <div className="actions nextTools">
                          <button onClick={() => openLab(issue)}>
                            Review options <ArrowRight />
                          </button>
                          <button
                            onClick={() => {
                              if (select(issue)) {
                                go("ScopeLab");
                                copyText(clientText(issue.question));
                              }
                            }}
                          >
                            Prepare question
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="line">
                        <h2>ScopeLab</h2>
                        <button
                          className="outline"
                          onClick={() => go("Estimate")}
                        >
                          Compare plans
                        </button>
                      </div>
                      <details open={!issue}>
                        <summary>Compare a new request</summary>
                        {d.ledger && (
                          <button
                            className="outline"
                            onClick={() => go("Changes")}
                          >
                            Price against recorded scope <ArrowRight />
                          </button>
                        )}
                        <p>
                          Paste a follow-up to see the impact. Existing edits
                          and checks stay in place. Conflicting changes go back
                          to review.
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
                                    "Add this follow-up to your brief? You can undo the change.",
                                  )
                                ) {
                                  apply(revised);
                                  change("");
                                  cost(["", "", ""]);
                                  focus("");
                                  revise("");
                                  go("Brief");
                                  say("Follow-up added. Undo is available.");
                                }
                              }}
                            >
                              Apply follow-up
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
                                  {pending.indexOf(r) + 1} of {pending.length} ·{" "}
                                  {r.key?.replace("include-", "") || r.kind}
                                </option>
                              ))}
                            </select>
                          </label>
                          <h3>{clientText(issue.question)}</h3>
                          {issue.kind === "Conflict" && (
                            <p className="caption">
                              Select a statement to draft your decision. Review
                              it before applying.
                            </p>
                          )}
                          {affected(d, issue).map((x) =>
                            issue.kind === "Conflict" ? (
                              <button
                                key={x.id}
                                className="option"
                                onClick={() => {
                                  focus(issue.id);
                                  change(x.text);
                                  choose(
                                    /^(no |without|do not|cancel|remove)|cancel the/i.test(
                                      x.text,
                                    )
                                      ? "Excluded"
                                      : ["deadline", "budget"].includes(
                                            issue.key,
                                          )
                                        ? "Constraints"
                                        : "Agreed work",
                                  );
                                }}
                              >
                                {x.text}
                                <ArrowRight />
                              </button>
                            ) : (
                              <p key={x.id} className="note">
                                {x.text}
                              </p>
                            ),
                          )}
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
                          <CopyAction
                            label="Copy question"
                            value={clientText(issue.question)}
                            copy={copy}
                          />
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
                              {issueError ||
                                "Enter the agreed wording, or defer this decision."}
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
                        <p>No open decisions in the current draft.</p>
                      )}
                    </>
                  )}
                </section>
              </div>
            )}
            {tab === "Changes" && (
              <Changes
                d={d}
                printOrder={(text) => {
                  flushSync(() => printOnly(text));
                  try {
                    window.print();
                  } finally {
                    printOnly("");
                  }
                }}
                copy={copy}
                save={save}
                commit={(ledger) => {
                  apply({ ...d, ledger });
                }}
              />
            )}
            {tab === "Estimate" && (
              <Simulator
                draft={d}
                copy={copy}
                back={() => go("Brief")}
                update={(plan) => {
                  set((current) => (current ? { ...current, plan } : current));
                  flag(true);
                }}
              />
            )}
            {!desk && tab !== "Changes" && tab !== "Estimate" && (
              <div className="reviewLayout">
                <aside className="reviewRail">
                  <small>PROJECT NOTES</small>
                  <h2>
                    {tab === "Questions"
                      ? "Ask the client"
                      : tab === "Checklist"
                        ? "Verify delivery"
                        : "Check the handoff"}
                  </h2>
                  <p>
                    {tab === "Questions"
                      ? "Select what to send. Use Resolve when you have an answer."
                      : tab === "Checklist"
                        ? "Tick a check only after you’ve verified the work. Edit vague checks before sharing."
                        : "Compare this draft with the original. Leave unresolved decisions open."}
                  </p>
                  <button onClick={() => go("Brief")}>
                    Agreed work{" "}
                    <b>{rows.filter((r) => r.kind === "Agreed work").length}</b>
                  </button>
                  <button onClick={() => go("Checklist")}>
                    Checks complete{" "}
                    <b>
                      {checks(rows).filter((r) => r.done).length} /{" "}
                      {checks(rows).length}
                    </b>
                  </button>
                  <button onClick={() => go("Questions")}>
                    Open questions <b>{pending.length}</b>
                  </button>
                  {issue && (
                    <button
                      className="resolveFirst"
                      onClick={() => openLab(issue)}
                    >
                      Review in ScopeLab <ArrowRight />
                    </button>
                  )}
                </aside>
                <section className="single">
                  <h2>{tab}</h2>
                  {tab === "Client preview" && (
                    <button
                      className="contractLink"
                      onClick={() => go("Changes")}
                    >
                      {d.ledger
                        ? "Review agreement and changes"
                        : "Already agreed? Record scope and fee"}{" "}
                      <ArrowRight />
                    </button>
                  )}
                  {tab === "Questions" && (
                    <>
                      <p>
                        {pending.length
                          ? picked.length +
                            " of " +
                            pending.length +
                            " selected · Use Resolve to record a client reply."
                          : "No open questions. Review the brief before sharing."}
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
                            {x.ai ? "Suggested question · " : ""}
                            {x.question}
                          </label>
                          <button onClick={() => openLab(x)}>Resolve</button>
                          <button onClick={() => edit({ ...x })}>Edit</button>
                        </div>
                      ))}
                      {pending.length > 0 && (
                        <>
                          <div className="messageBar">
                            <h3>Client message</h3>
                            <div>
                              <button
                                aria-pressed={!shortMessage}
                                onClick={() => shorten(false)}
                              >
                                Email
                              </button>
                              <button
                                aria-pressed={shortMessage}
                                onClick={() => shorten(true)}
                              >
                                Short message
                              </button>
                            </div>
                          </div>
                          <label>
                            Message style
                            <select
                              aria-label="Message style"
                              value={voice}
                              onChange={(e) => chooseVoice(e.target.value)}
                            >
                              {[
                                "Professional",
                                "Friendly",
                                "Direct",
                                "Hinglish introduction",
                              ].map((t) => (
                                <option key={t}>{t}</option>
                              ))}
                            </select>
                          </label>
                          <pre>{qs}</pre>
                          <CopyAction
                            primary
                            disabled={!picked.length}
                            label="Copy questions"
                            value={qs}
                            copy={copy}
                          />
                          <button
                            disabled={!picked.length}
                            onClick={() => save("Client-message.txt", qs)}
                          >
                            Download message
                          </button>
                        </>
                      )}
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
                      <div className="safety">
                        <LockKeyhole />
                        <span>
                          {protectedNote
                            ? "Private or contact wording detected. Check redactions, prices and names before sharing."
                            : "Check scope, prices and private details. Only the document below goes into your export."}
                        </span>
                      </div>
                      <Proof text={proof} />
                      {!busy && <Publish text={proof} copy={copy} />}
                      {d.ledger ? (
                        <p className="caption">
                          This export uses recorded terms and accepted changes.
                          Working edits stay in Brief. Verify the record before
                          sharing.
                        </p>
                      ) : ready &&
                        pass ===
                          "Pactlume Intelligence · initial review complete" ? (
                        <label className="reviewCheck">
                          <input
                            type="checkbox"
                            checked={reviewed}
                            onChange={(e) => reviewedByMe(e.target.checked)}
                          />
                          I checked the scope, amounts and private details for
                          this export.
                        </label>
                      ) : (
                        <div className="checkNext">
                          <span>
                            Draft only · {pass} ·{" "}
                            {d.partial
                              ? "Review the original wording"
                              : pending.length
                                ? pending.length + " open decisions"
                                : "Check deliverables and unresolved wording"}
                          </span>
                          <button
                            className="link"
                            onClick={() =>
                              issue ? openLab(issue) : go("Brief")
                            }
                          >
                            {issue ? "Resolve next" : "Review brief"}{" "}
                            <ArrowRight />
                          </button>
                        </div>
                      )}
                      <CopyAction
                        label="Copy brief"
                        value={proof}
                        copy={copy}
                        primary
                      />
                      <button onClick={() => save("Project-brief.txt", proof)}>
                        Download text
                      </button>
                      <button onClick={() => window.print()}>
                        Print / PDF
                      </button>
                    </>
                  )}
                  <button className="link" onClick={() => go("Brief")}>
                    Back to editing
                  </button>
                </section>
              </div>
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
      {d && (
        <div className="print" aria-hidden="true">
          <Proof text={printText || proof} />
        </div>
      )}
    </>
  );
}
const ticket = location.hash.startsWith("#review/")
  ? location.hash.slice(8)
  : null;
if (ticket !== null) history.replaceState(null, "", location.pathname);
createRoot(document.getElementById("root")!).render(
  ticket !== null ? <ClientReview code={ticket} /> : <App />,
);
