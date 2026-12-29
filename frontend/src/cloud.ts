import { row, groups, type Draft } from "./rules.ts";
declare global {
  const CONFIG: { api: string; url: string; key: string };
}
export async function review(source: string, signal: AbortSignal) {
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
      source: { id: "s1", revision: 1, text: source },
    }),
  });
  if (!res.ok) throw Error();
  const data = await res.json();
  if (
    data.operationId !== operationId ||
    data.schemaVersion !== 1 ||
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
async function call(
  path: string,
  method: string,
  token: string,
  body?: object,
) {
  const response = await fetch(CONFIG.url + path, {
    method,
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
    headers: {
      apikey: CONFIG.key,
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw Error();
  return response;
}
export async function auth(email: string, password: string, signup: boolean) {
  const r = await call(
    "/auth/v1/" + (signup ? "signup" : "token?grant_type=password"),
    "POST",
    "",
    { email, password },
  );
  return (await r.json()).access_token as string | undefined;
}
export async function list(
  token: string,
): Promise<{ id: string; created_at: string }[]> {
  return (
    await call(
      "/rest/v1/briefs?select=id,created_at&order=created_at.desc&limit=50",
      "GET",
      token,
    )
  ).json();
}
export async function save(token: string, snapshot: Draft) {
  await call("/rest/v1/briefs", "POST", token, { snapshot });
}
export async function remove(token: string, id: string) {
  await call(
    "/rest/v1/briefs?id=eq." + encodeURIComponent(id),
    "DELETE",
    token,
  );
}
export async function restore(token: string, id: string): Promise<Draft> {
  const [{ snapshot: d }] = await (
    await call(
      "/rest/v1/briefs?select=snapshot&id=eq." + encodeURIComponent(id),
      "GET",
      token,
    )
  ).json();
  if (
    typeof d?.source !== "string" ||
    typeof d.title !== "string" ||
    !Array.isArray(d.rows) ||
    d.rows.length > 100
  )
    throw Error();
  const ids = new Set();
  for (const r of d.rows) {
    if (
      !groups.includes(r.kind) ||
      ["text", "quote", "id", "question", "reason", "check", "key"].some(
        (k) => typeof r[k] !== "string",
      ) ||
      ids.has(r.id) ||
      typeof (r.reply ?? "") !== "string" ||
      !Number.isInteger(r.start) ||
      (r.quote && d.source.slice(r.start, r.start + r.quote.length) !== r.quote)
    )
      throw Error();
    ids.add(r.id);
  }
  return d;
}
export async function logout(token: string) {
  await call("/auth/v1/logout?scope=local", "POST", token);
}
