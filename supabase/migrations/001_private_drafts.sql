begin;
create table public.briefs (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 262144)
);
create index briefs_by_owner on public.briefs(owner_id,created_at desc);
alter table public.briefs enable row level security;
alter table public.briefs force row level security;
revoke all on public.briefs from public, anon, authenticated;
grant select, delete on public.briefs to authenticated;
grant insert(snapshot) on public.briefs to authenticated;
create policy read_own on public.briefs for select to authenticated using ((select auth.uid()) = owner_id);
create policy save_own on public.briefs for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy delete_own on public.briefs for delete to authenticated using ((select auth.uid()) = owner_id);
commit;
