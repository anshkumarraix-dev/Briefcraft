import { useState, useEffect } from "react";
import { CopyAction } from "./Evidence.tsx";
type Room = {
  id: string;
  document: string;
  expires_at: string;
  decision?: string;
  note?: string;
  decided_at?: string;
};
const stamp = (s: string) => new Date(s).toLocaleString();
async function owner(
  method: "pact_publish" | "pact_reviews" | "pact_revoke",
  data?: Record<string, string>,
) {
  return (await import("./directory")).ownerRPC(method, data);
}
export function Publish({
  text,
  copy,
}: {
  text: string;
  copy: (x: string) => Promise<boolean>;
}) {
  const [link, set] = useState(""),
    [busy, wait] = useState(false),
    [error, say] = useState("");
  useEffect(() => {
    set("");
    say("");
  }, [text]);
  if (!CONFIG.db)
    return (
      <p className="caption">
        Share the exported document yourself. Record any reply privately.
      </p>
    );
  return (
    <details className="roomTools">
      <summary>Share for client review</summary>
      <p>
        Only the client text will be stored online. Anyone with this link can
        read it and respond once for seven days. It does not verify identity.
        Remove the record in Projects → Responses. Keep this browser profile to
        retain access.
      </p>
      <pre>{text}</pre>
      {location.hostname === "localhost" && (
        <p>Local preview. Links on this address work only on this computer.</p>
      )}
      {!link ? (
        <button
          className="outline"
          disabled={busy}
          onClick={async () => {
            if (
              !confirm(
                "I have checked this client text. Create a private link and store this version online?",
              )
            )
              return;
            wait(true);
            say("");
            try {
              const ticket = await owner("pact_publish", { body: text });
              if (typeof ticket !== "string" || !ticket) throw Error();
              set(location.origin + "/#review/" + ticket);
            } catch {
              say(
                "Unable to verify publication. Check Responses before trying again.",
              );
            } finally {
              wait(false);
            }
          }}
        >
          {busy ? "Creating…" : "Create review link"}
        </button>
      ) : (
        <>
          <input
            readOnly
            aria-label="Review link"
            value={link}
            onFocus={(e) => e.target.select()}
          />
          <CopyAction label="Copy link" value={link} copy={copy} />
          <p>
            Copy now. The link will not be shown again after you leave this
            view.
          </p>
        </>
      )}
      <p role="status">{error}</p>
    </details>
  );
}
export function Inbox() {
  const [rooms, set] = useState<Room[]>([]),
    [message, say] = useState(""),
    [busy, wait] = useState(false);
  if (!CONFIG.db) return null;
  async function refresh(remove?: string) {
    wait(true);
    say("");
    try {
      if (remove && !(await owner("pact_revoke", { room: remove })))
        throw Error();
      const data = await owner("pact_reviews");
      set(data);
      say(
        data.length
          ? "Compare the exact version before manually recording a decision."
          : "No online reviews yet.",
      );
    } catch {
      say("Could not verify responses. Try again from the original browser.");
    } finally {
      wait(false);
    }
  }
  return (
    <details className="roomTools">
      <summary>Responses</summary>
      <p>
        Connect to your private workspace here. Expired and closed reviews stay
        in your records until deleted. Deleting also revokes the link.
      </p>
      <button disabled={busy} onClick={() => refresh()}>
        Refresh responses
      </button>
      <p role="status">{message}</p>
      {rooms.map((r) => (
        <section key={r.id}>
          <b>
            Version {r.id.slice(0, 8)} ·{" "}
            {r.decision ||
              (+new Date(r.expires_at) < Date.now() ? "Expired" : "Waiting")}
          </b>
          <p>
            {r.decided_at
              ? stamp(r.decided_at)
              : "Expires " + stamp(r.expires_at)}{" "}
            · {r.note}
          </p>
          <details>
            <summary>Shared text</summary>
            <pre>{r.document}</pre>
          </details>
          <button
            disabled={busy}
            onClick={() => {
              if (
                confirm("Delete this response and close the link permanently?")
              )
                refresh(r.id);
            }}
          >
            Revoke and delete
          </button>
        </section>
      ))}
    </details>
  );
}
async function rpc(method: string, body: Record<string, string>) {
  if (!CONFIG.db || !CONFIG.key) throw Error();
  const r = await fetch(CONFIG.db + "/rest/v1/rpc/" + method, {
    method: "POST",
    credentials: "omit",
    cache: "no-store",
    redirect: "error",
    headers: { apikey: CONFIG.key, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(14000),
  });
  if (!r.ok) throw Error();
  return r.json();
}
export function ClientReview({ code }: { code: string }) {
  const [room, set] = useState<Room>(),
    [answer, pick] = useState(""),
    [memo, write] = useState(""),
    [busy, wait] = useState(false),
    [msg, say] = useState("Opening this version…");
  useEffect(() => {
    if (!/^[0-9a-f-]{36}$/i.test(code)) {
      say("Invalid review link.");
      return;
    }
    rpc("pact_view", { code })
      .then((v) => {
        if (!v[0]) throw Error();
        set(v[0]);
        say("");
      })
      .catch(() =>
        say(
          "Review unavailable. This link may be closed, expired or offline. Ask the sender to check it.",
        ),
      );
  }, [code]);
  return (
    <main className="reviewRoom">
      <div className="brand">
        <img width="25" src="/beacon.svg" alt="" />
        Pactlume
      </div>
      <h1>Review the proposal</h1>
      {room && (
        <>
          <p>
            Version {room.id.slice(0, 8)} · expires {stamp(room.expires_at)}
          </p>
          <pre>{room.document}</pre>
          <p className="privacyLine">
            The sender will receive your response and the time you submitted it.
            Anyone with the link can reply once. This is not an identity check
            or a signature.
          </p>
          <label>
            Your decision
            <select value={answer} onChange={(e) => pick(e.target.value)}>
              <option value="">Select a response</option>
              <option>Approve</option>
              <option>Revise</option>
              <option>Decline</option>
            </select>
          </label>
          <label>
            Feedback {answer === "Revise" ? "(required)" : "(optional)"}
            <textarea
              maxLength={600}
              value={memo}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <button
            className="primary"
            disabled={busy || !answer || (answer === "Revise" && !memo.trim())}
            onClick={async () => {
              if (
                !confirm(
                  "Send this decision for this version? You can reply only once.",
                )
              )
                return;
              wait(true);
              try {
                if (
                  !(await rpc("pact_respond", {
                    code,
                    answer,
                    commentary: memo.trim(),
                  }))
                )
                  throw Error();
                set(undefined);
                say(
                  "Response recorded for version " +
                    room.id.slice(0, 8) +
                    ". You can close this page.",
                );
              } catch {
                say(
                  "Could not verify your reply. Check with the sender before trying again.",
                );
              } finally {
                wait(false);
              }
            }}
          >
            Send response
          </button>
        </>
      )}
      <div role="status">{msg}</div>
    </main>
  );
}
