import { useRef, useState } from "react";
import type { Draft } from "./rules.ts";
import type { Client, Version } from "./directory";
import { UsersRound, X } from "lucide-react";
type Store = typeof import("./directory");
export function Clients({
  draft,
  open,
  saved,
}: {
  draft?: Draft;
  open: (d: Draft) => boolean;
  saved: () => void;
}) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [db, connect] = useState<Store>(),
    [clients, list] = useState<Client[]>([]),
    [current, choose] = useState<Client>(),
    [versions, setVersions] = useState<Version[]>([]),
    [name, setName] = useState(""),
    [contact, setContact] = useState(""),
    [filter, search] = useState(""),
    [editing, edit] = useState(false),
    [message, say] = useState(""),
    [busy, wait] = useState(false),
    [allowed, allow] = useState(false);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    wait(true);
    say("");
    try {
      await fn();
    } catch {
      say(
        "Could not verify this request. Refresh the client list before retrying. Your open brief is still here.",
      );
    } finally {
      wait(false);
    }
  }
  function clear() {
    choose(undefined);
    edit(false);
    allow(false);
    setName("");
    setContact("");
    setVersions([]);
    say("");
  }
  async function refresh() {
    const mod = await import("./directory");
    const rows = await mod.connect();
    connect(mod);
    list(rows);
    clear();
    search("");
  }
  return (
    <>
      <button
        className="clientsBtn"
        onClick={() => {
          clear();
          search("");
          dlg.current?.showModal();
          if (db) run(refresh);
        }}
      >
        <UsersRound />
        Clients
      </button>
      <dialog
        ref={dlg}
        className="clients"
        aria-label="Client directory"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <div className="line">
          <h2>Clients</h2>
          <button
            aria-label="Close clients"
            disabled={busy}
            onClick={() => dlg.current?.close()}
          >
            <X />
          </button>
        </div>
        <div role="status">{busy ? "Connecting…" : message}</div>
        <fieldset disabled={busy}>
          {!CONFIG.db ? (
            <>
              <p>
                Cloud storage is off. Keep your brief as a private file, then
                reopen it on the start screen.
              </p>
              <button onClick={() => dlg.current?.close()}>
                Return to workspace
              </button>
            </>
          ) : !db ? (
            <>
              <p>
                Choose a private browser on your own device. Pactlume will
                create or resume an anonymous session here. No email or password
                required.
              </p>
              <p>
                Anyone using this browser profile can access your records.
                Clearing site data loses access. Delete records before leaving a
                shared device and keep a backup.
              </p>
              <p>
                Only details you explicitly save go to the database. This does
                not start an analysis.
              </p>
              <button className="primary" onClick={() => run(refresh)}>
                Connect private workspace
              </button>
            </>
          ) : (
            <>
              {!current || editing ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(async () => {
                      const c = await db.upsert(name, contact, current?.id);
                      list((old) => [c, ...old.filter((x) => x.id !== c.id)]);
                      choose(c);
                      edit(false);
                      say("Client saved.");
                    });
                  }}
                >
                  <label>
                    Client name or alias
                    <input
                      required
                      maxLength={90}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                  <label>
                    Contact · optional
                    <input
                      maxLength={160}
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                    />
                  </label>
                  <button className="primary" disabled={!name.trim()}>
                    {current ? "Update client" : "Add client"}
                  </button>
                  {current && (
                    <button type="button" onClick={() => edit(false)}>
                      Cancel
                    </button>
                  )}
                </form>
              ) : (
                <>
                  <button onClick={clear}>← All clients</button>
                  <h3>{current.name}</h3>
                  <p>{current.contact}</p>
                  <button
                    onClick={() => {
                      setName(current.name);
                      setContact(current.contact);
                      edit(true);
                    }}
                  >
                    Edit details
                  </button>
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          "Delete this client and all saved versions permanently?",
                        )
                      )
                        run(async () => {
                          await db.remove("br_clients", current.id);
                          list(clients.filter((x) => x.id !== current.id));
                          clear();
                          say("Client and versions deleted.");
                        });
                    }}
                  >
                    Delete client
                  </button>
                  {draft && (
                    <div className="safety">
                      <div>
                        <label>
                          <input
                            type="checkbox"
                            checked={allowed}
                            onChange={(e) => allow(e.target.checked)}
                          />
                          Save “{draft.title}” including the original request,
                          private notes and decisions to this client. I have
                          permission to store this data.
                        </label>
                        <button
                          className="primary"
                          disabled={!allowed}
                          onClick={() =>
                            run(async () => {
                              if (
                                new Blob([JSON.stringify(draft)]).size > 460000
                              ) {
                                say("Use a local file for this large draft.");
                                return;
                              }
                              const v = await db.archive(current.id, draft);
                              setVersions([v, ...versions]);
                              allow(false);
                              saved();
                              say(
                                "Version saved. Future edits stay local until you save again.",
                              );
                            })
                          }
                        >
                          Save version
                        </button>
                      </div>
                    </div>
                  )}
                  <h3>Saved versions</h3>
                  {!versions.length && <p>No saved briefs yet.</p>}
                  {versions.map((v) => (
                    <div className="line" key={v.id}>
                      <button
                        onClick={() =>
                          run(async () => {
                            const d = await db.openVersion(v.id);
                            if (open(d)) dlg.current?.close();
                          })
                        }
                      >
                        {v.title} · {new Date(v.created_at).toLocaleString()}
                      </button>
                      <button
                        onClick={() => {
                          if (confirm("Delete this saved version permanently?"))
                            run(async () => {
                              await db.remove("br_versions", v.id);
                              setVersions(
                                versions.filter((x) => x.id !== v.id),
                              );
                              say("Version deleted.");
                            });
                        }}
                      >
                        Delete version
                      </button>
                    </div>
                  ))}
                </>
              )}
              {!current && (
                <>
                  <label>
                    Find a client
                    <input
                      type="search"
                      value={filter}
                      onChange={(e) => search(e.target.value)}
                    />
                  </label>
                  {clients
                    .filter((x) =>
                      x.name.toLowerCase().includes(filter.toLowerCase()),
                    )
                    .map((c) => (
                      <button
                        className="option"
                        key={c.id}
                        onClick={() =>
                          run(async () => {
                            const v = await db.versions(c.id);
                            setVersions(v);
                            choose(c);
                            allow(false);
                          })
                        }
                      >
                        {c.name} <span>Open →</span>
                      </button>
                    ))}
                  <p className="caption">
                    Up to 100 clients and the latest 100 versions per client.
                  </p>
                </>
              )}
              <button onClick={() => run(refresh)}>Refresh list</button>
            </>
          )}
        </fieldset>
      </dialog>
    </>
  );
}
