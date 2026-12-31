import { portfolio } from "./portfolio.ts";
import { money, totals } from "./ledger.ts";
import { Inbox } from "./Rooms";
import { estimate } from "./plan.ts";
import { useRef, useState } from "react";
import { FolderOpen, PenLine } from "lucide-react";
import { restore, questions, type Draft } from "./rules.ts";
import { changes } from "./studioTools.ts";

export function Details({
  draft,
  update,
}: {
  draft: Draft;
  update: (d: Draft) => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        aria-label="Project details"
        title="Project details"
        onClick={() => modal.current?.showModal()}
      >
        <PenLine />
        Details
      </button>
      <dialog ref={modal} aria-labelledby="details-title">
        <form
          key={JSON.stringify([
            draft.title,
            draft.client,
            draft.studio,
            draft.reference,
          ])}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const value = (key: string) => String(data.get(key) || "").trim();
            if (!value("title")) return;
            update({
              ...draft,
              title: value("title"),
              studio: value("studio"),
              client: value("client"),
              reference: value("reference"),
            });
            modal.current?.close();
          }}
        >
          <h2 id="details-title">Project details</h2>
          <p className="caption">
            These details appear in client exports. They stay out of automatic
            review.
          </p>
          <label>
            Project name
            <input
              name="title"
              defaultValue={draft.title}
              required
              pattern=".*\S.*"
              maxLength={150}
            />
          </label>
          <label>
            Client or organisation
            <input
              name="client"
              defaultValue={draft.client}
              placeholder="Client name"
              maxLength={80}
            />
          </label>
          <label>
            Your studio
            <input
              name="studio"
              defaultValue={draft.studio}
              placeholder="Your name or studio"
              maxLength={80}
            />
          </label>
          <label>
            Reference
            <input
              name="reference"
              defaultValue={draft.reference}
              placeholder="e.g. Website redesign · v2"
              maxLength={80}
            />
          </label>
          <button className="primary">Update details</button>
          <button
            type="button"
            onClick={() => {
              modal.current?.close();
              modal.current?.querySelector("form")?.reset();
            }}
          >
            Cancel
          </button>
        </form>
      </dialog>
    </>
  );
}

const prefix = "br.snapshot.v1.";
type Entry = { id: string; time: number; draft: Draft };
export function Projects({
  draft,
  open,
  saved,
}: {
  draft?: Draft;
  open: (d: Draft) => boolean;
  saved: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [list, set] = useState<Entry[]>([]),
    [error, say] = useState(""),
    [search, filter] = useState(""),
    [compare, pick] = useState(""),
    [allow, consent] = useState(false);
  const { current, hours, fees } = portfolio(list.map((x) => x.draft));
  function refresh() {
    const found: Entry[] = [];
    let skipped = 0;
    try {
      for (const id of Object.keys(localStorage).filter((k) =>
        k.startsWith(prefix),
      )) {
        try {
          const time = Number(id.slice(prefix.length).split(".")[0]);
          if (!Number.isFinite(time)) throw Error();
          found.push({
            id,
            time,
            draft: restore(localStorage.getItem(id) || ""),
          });
        } catch {
          skipped++;
        }
      }
      set(found.sort((a, b) => b.time - a.time));
      if (skipped)
        say("Some versions could not be read. Keep your private file backup.");
    } catch {
      set([]);
      say("Browser storage unavailable. Use Save privately instead.");
    }
  }
  return (
    <>
      <button
        className="projectsBtn"
        onClick={() => {
          say("");
          refresh();
          filter("");
          consent(false);
          pick("");
          modal.current?.showModal();
        }}
      >
        <FolderOpen />
        Projects
      </button>
      <dialog
        className="projects"
        aria-labelledby="project-list"
        ref={modal}
        onClose={() => {
          set([]);
          consent(false);
        }}
      >
        <div className="line">
          <h2 id="project-list">On this device</h2>
          <button onClick={() => modal.current?.close()}>Close</button>
        </div>
        <p className="caption">
          These copies stay in this browser profile. Anyone using it can read
          them. Clearing site data removes them. Keep a private file backup.
        </p>
        <Inbox />
        {current.length > 0 && (
          <div className="privacyLine">
            <b>
              {current.length} saved projects ·{" "}
              {
                current.filter((x) => x.ledger?.orders.some((o) => !o.decision))
                  .length
              }{" "}
              awaiting decisions
            </b>
            <p>
              Latest version per project. Archived, legacy files without IDs and
              practice agreements are excluded.
            </p>
            {[...fees].map(([c, v]) => (
              <p key={c}>
                {money(v.agreed, c)} agreed · {money(v.pending, c)} pending.
                Payment status is not tracked.
              </p>
            ))}
            {!!hours.length && (
              <p>
                Mean difference from the original estimate across {hours.length}{" "}
                completed plans ·{" "}
                {(hours.reduce((a, b) => a + b, 0) / hours.length).toFixed(1)}{" "}
                hours.
              </p>
            )}
          </div>
        )}
        {list.length > 0 && (
          <details>
            <summary>Insights · saved versions</summary>
            <p>
              Each version is a snapshot, so the same project can appear twice.
              Compare actual hours against the original plan. Fees are
              estimates, not receipts.
            </p>
            {list.map((x) => {
              const p = x.draft.plan;
              const v = p && estimate(p, false);
              return (
                <p key={x.id}>
                  <b>{x.draft.title}</b> ·{" "}
                  {new Date(x.time).toLocaleDateString()} ·{" "}
                  {p?.stage || "Draft"}
                  {p &&
                    v &&
                    " · " +
                      v.hours +
                      " h planned" +
                      (p.actual && Number(p.actual) > 0
                        ? " · " +
                          p.actual +
                          " h actual · " +
                          (Number(p.actual) - v.hours).toFixed(2) +
                          " h variance"
                        : "")}
                </p>
              );
            })}
          </details>
        )}
        {draft && (
          <div className="safety">
            <label>
              <input
                type="checkbox"
                checked={allow}
                onChange={(e) => consent(e.target.checked)}
              />
              Keep a copy of this brief, including the request and private
              notes, on this device.
            </label>
            <button
              className="primary"
              disabled={!allow}
              onClick={() => {
                try {
                  localStorage.setItem(
                    prefix + Date.now() + "." + crypto.randomUUID(),
                    JSON.stringify(draft),
                  );
                  consent(false);
                  filter("");
                  saved();
                  say("Version saved. Later edits need a new save.");
                  refresh();
                } catch {
                  say(
                    "Could not save here. Download a private project file instead.",
                  );
                }
              }}
            >
              Save version here
            </button>
          </div>
        )}
        <div role="status">{error}</div>
        {list.length > 0 && (
          <input
            type="search"
            aria-label="Search projects"
            value={search}
            placeholder="Search by project, reference or client"
            onChange={(e) => filter(e.target.value)}
          />
        )}
        {!list.length && (
          <p>
            No saved versions yet. Create a brief and open Projects to keep a
            copy.
          </p>
        )}
        {list
          .filter(({ draft: d }) =>
            [d.title, d.client, d.reference]
              .join(" ")
              .toLowerCase()
              .includes(search.trim().toLowerCase()),
          )
          .map(({ id, draft: d, time }) => {
            const diff = draft && compare === id ? changes(d, draft) : null;
            return (
              <section className="version" key={id}>
                <small>
                  {new Date(time).toLocaleString()} · {questions(d.rows).length}{" "}
                  open
                </small>
                <h3>{d.title}</h3>
                <p>
                  {d.plan?.stage || "Draft"}
                  {d.ledger &&
                    " · " +
                      money(totals(d.ledger).agreed, d.ledger.currency) +
                      " · Delivery " +
                      totals(d.ledger).delivery}
                </p>
                {[d.client, d.reference].filter(Boolean).join(" · ")}
                <div className="actions">
                  <button
                    onClick={() => {
                      if (open(d)) modal.current?.close();
                    }}
                  >
                    Open version
                  </button>
                  {draft && (
                    <button
                      aria-expanded={compare === id}
                      onClick={() => pick(compare === id ? "" : id)}
                    >
                      Compare
                    </button>
                  )}
                  <button
                    onClick={() => {
                      if (!confirm("Delete this saved copy from this device?"))
                        return;
                      try {
                        localStorage.removeItem(id);
                        say("Version deleted.");
                        refresh();
                      } catch {
                        say("Could not delete this version.");
                      }
                    }}
                  >
                    Delete
                  </button>
                </div>
                {diff && (
                  <div className="diff">
                    <strong>
                      Client-facing lines compared with the open brief
                    </strong>
                    {!diff.added.length && !diff.removed.length && (
                      <p>No changes to listed items.</p>
                    )}
                    {diff.removed.map((s, i) => (
                      <p key={"r" + i}>Earlier · {s}</p>
                    ))}
                    {diff.added.map((s, i) => (
                      <p key={"a" + i}>Current · {s}</p>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
      </dialog>
    </>
  );
}
