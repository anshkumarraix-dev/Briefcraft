import { row } from "./rules.ts";
declare global {
  const CONFIG: { api: string; db: string; key: string };
}
export async function review(source: string, draft: string, signal: AbortSignal) {
  const operationId = crypto.randomUUID();
  const res = await fetch(CONFIG.api + "/api/v1/analyze", {
    method: "POST",
    signal,
    credentials: "omit",
    cache: "no-store",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      schemaVersion: 1,
      operationId,
      consent: true,
      localDraft: { text: draft },
      source: { id: "s1", revision: 1, text: source },
    }),
  });
  if (!res.ok) throw Error();
  const data = await res.json();
  if (
    data.operationId !== operationId ||
    data.schemaVersion !== 1 ||
    data.comparedDraft !== true ||
    typeof data.partial !== "boolean" ||
    data.sourceId !== "s1" ||
    data.sourceRevision !== 1 ||
    !Array.isArray(data.findings) ||
    data.findings.length > 10
  )
    throw Error();
  const rows = data.findings.map(
    (f: { id: string; quote: string; status: string }, i: number) => {
      const q = data.questions[i],
        pos = source.indexOf(f.quote);
      if (
        f.status !== "unclear" ||
        q.findingIds[0] !== f.id ||
        typeof q.text !== "string" ||
        !q.text.trim() ||
        q.text.length > 320 ||
        typeof f.quote !== "string" ||
        !f.quote ||
        pos < 0 ||
        source.indexOf(f.quote, pos + 1) >= 0
      )
        throw Error();
      return {
        ...row(
          "Unclear",
          f.quote,
          f.quote,
          pos,
          q.text,
          "",
          "AI suggestion. Check with the client.",
        ),
        ai: true,
        selected: false,
      };
    },
  );
  return { rows, partial: data.partial };
}
