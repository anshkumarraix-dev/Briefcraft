import { createClient } from "@supabase/supabase-js";
import { restore, type Draft } from "./rules.ts";
const db = createClient(CONFIG.db, CONFIG.key, {
  auth: {
    detectSessionInUrl: false,
    persistSession: true,
    autoRefreshToken: true,
  },
  global: {
    fetch: (input, init) =>
      fetch(input, {
        ...init,
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.any([
          AbortSignal.timeout(14000),
          ...(init?.signal ? [init.signal] : []),
        ]),
      }),
  },
});
export type Client = { id: string; name: string; contact: string };
export type Version = { id: string; title: string; created_at: string };
export async function connect() {
  const session = await db.auth.getSession();
  if (session.error) throw session.error;
  if (!session.data.session) {
    const { data, error } = await db.auth.signInAnonymously();
    if (error || !data.session) throw Error("No session");
  }
  return list();
}
export async function list(): Promise<Client[]> {
  const { data, error } = await db
    .from("br_clients")
    .select("id,name,contact")
    .order("name")
    .limit(100);
  if (error) throw error;
  return data;
}
export async function upsert(
  name: string,
  contact: string,
  id?: string,
): Promise<Client> {
  const table = db.from("br_clients");
  const values = { name: name.trim(), contact: contact.trim() };
  const { data, error } = await (
    id ? table.update(values).eq("id", id) : table.insert(values)
  )
    .select("id,name,contact")
    .single();
  if (error) throw error;
  return data;
}
export async function versions(client: string): Promise<Version[]> {
  const { data, error } = await db
    .from("br_versions")
    .select("id,title,created_at")
    .eq("client_id", client)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data;
}
export async function archive(client: string, d: Draft): Promise<Version> {
  const { data, error } = await db
    .from("br_versions")
    .insert({ client_id: client, title: d.title, snapshot: d })
    .select("id,title,created_at")
    .single();
  if (error) throw error;
  return data;
}
export async function openVersion(id: string) {
  const { data, error } = await db
    .from("br_versions")
    .select("snapshot")
    .eq("id", id)
    .single();
  if (error) throw error;
  return restore(JSON.stringify(data.snapshot));
}
export async function remove(table: "br_clients" | "br_versions", id: string) {
  const { error } = await db
    .from(table)
    .delete()
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw error;
}

export async function ownerRPC(
  name: "pact_publish" | "pact_reviews" | "pact_revoke",
  args: Record<string, string> = {},
) {
  const session = await db.auth.getSession();
  if (session.error) throw session.error;
  if (!session.data.session) {
    const result = await db.auth.signInAnonymously();
    if (result.error || !result.data.session) throw Error();
  }
  const { data, error } = await db.rpc(name, args);
  if (error) throw error;
  return data;
}
