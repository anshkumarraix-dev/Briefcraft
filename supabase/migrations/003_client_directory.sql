-- Anonymous Supabase Auth sessions assume the authenticated role with a unique uid.
begin;
create table public.br_clients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 90),
  contact text not null default '' check (char_length(contact) <= 160),
  created_at timestamptz not null default now(),
  unique (owner_id,id)
);
create index br_clients_owner on public.br_clients(owner_id,created_at desc);
create table public.br_versions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  client_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 150),
  created_at timestamptz not null default now(),
  snapshot jsonb not null check (jsonb_typeof(snapshot)='object' and
    jsonb_typeof(snapshot->'rows') is not distinct from 'array' and
    jsonb_typeof(snapshot->'source') is not distinct from 'string' and
    octet_length(snapshot::text)<=524288),
  foreign key(owner_id,client_id) references public.br_clients(owner_id,id) on delete cascade
);
create index br_versions_owner on public.br_versions(owner_id,client_id,created_at desc);
alter table public.br_clients enable row level security;
alter table public.br_versions enable row level security;
alter table public.br_clients force row level security;
alter table public.br_versions force row level security;
revoke all on public.br_clients, public.br_versions from public, anon, authenticated;
grant select,delete on public.br_clients, public.br_versions to authenticated;
grant insert(name,contact),update(name,contact) on public.br_clients to authenticated;
grant insert(client_id,title,snapshot) on public.br_versions to authenticated;
create policy own_clients on public.br_clients for all to authenticated
 using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy own_versions on public.br_versions for all to authenticated
 using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
commit;
