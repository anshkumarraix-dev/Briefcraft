import { useState } from "react";
import { auth, list, remove, restore, save, logout } from "./cloud";
import type { Draft } from "./rules";
export function Vault({
  draft,
  load,
}: {
  draft?: Draft;
  load: (d: Draft) => void;
}) {
  const [token, setToken] = useState(""),
    [message, msg] = useState(""),
    [working, busy] = useState(false);
  const [items, set] = useState<{ id: string; created_at: string }[]>([]);
  async function run(f: () => Promise<void>) {
    if (working) return;
    busy(true);
    msg("");
    try {
      await f();
    } catch {
      msg(
        "Could not complete this action. Check your sign-in, connection and Supabase setup.",
      );
    } finally {
      busy(false);
    }
  }
  return (
    <details className="vault">
      <summary>Private snapshots</summary>
      {!CONFIG.url || !CONFIG.key ? (
        <p>Cloud storage is off. Copy your brief before closing this tab.</p>
      ) : (
        <>
          <p>
            Optional Supabase storage. Saving sends the original, replies and
            edits to your account until you delete them. Only save material you
            have permission to store. Sign-in lasts in this tab only.
          </p>
          {!token ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.currentTarget,
                  data = new FormData(f);
                const signup =
                  (e.nativeEvent as SubmitEvent).submitter?.id === "signup";
                run(async () => {
                  const t = await auth(
                    String(data.get("email")),
                    String(data.get("password")),
                    signup,
                  );
                  f.reset();
                  if (!t) return msg("Check your email, then sign in.");
                  setToken(t);
                  set(await list(t));
                });
              }}
            >
              <label>
                Email
                <input required name="email" type="email" />
              </label>
              <label>
                Password
                <input required minLength={8} name="password" type="password" />
              </label>
              <button disabled={working}>Sign in</button>{" "}
              <button id="signup" disabled={working}>
                Register
              </button>
            </form>
          ) : (
            <>
              <button
                disabled={working || !draft}
                onClick={() =>
                  run(async () => {
                    await save(token, draft!);
                    msg("Saved a new snapshot.");
                    set(await list(token));
                  })
                }
              >
                Save a copy
              </button>
              <button
                disabled={working}
                onClick={() =>
                  run(async () => {
                    setToken("");
                    set([]);
                    await logout(token);
                  })
                }
              >
                Sign out
              </button>
              <p>Latest 50 snapshots</p>
              {items.map((i) => (
                <div key={i.id}>
                  <button
                    disabled={working}
                    onClick={() =>
                      run(async () => {
                        if (
                          confirm(
                            "Replace this workspace with the saved version?",
                          )
                        )
                          load(await restore(token, i.id));
                      })
                    }
                  >
                    Open {new Date(i.created_at).toLocaleString()}
                  </button>
                  <button
                    disabled={working}
                    onClick={() =>
                      run(async () => {
                        if (confirm("Delete this saved copy?")) {
                          await remove(token, i.id);
                          set(await list(token));
                        }
                      })
                    }
                  >
                    Delete
                  </button>
                </div>
              ))}
            </>
          )}
          <p role="status">{message}</p>
        </>
      )}
    </details>
  );
}
