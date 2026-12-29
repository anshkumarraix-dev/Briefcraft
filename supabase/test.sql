-- Run only in an empty disposable Postgres database, never in Supabase.
create role anon;
create role authenticated;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as
$$ select current_setting('test.uid')::uuid $$;
grant usage on schema auth to authenticated;
insert into auth.users values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
-- MIGRATION
set role authenticated;
set test.uid='00000000-0000-4000-8000-000000000001';
insert into public.briefs(snapshot) values ('{"test":true}');
set test.uid='00000000-0000-4000-8000-000000000002';
do $$ begin
 if exists (select from public.briefs) then raise exception 'cross-read'; end if;
 delete from public.briefs;
 if found then raise exception 'cross-delete'; end if;
 if has_table_privilege('anon','public.briefs','SELECT') or
 has_table_privilege('authenticated','public.briefs','UPDATE') or
 has_column_privilege('authenticated','public.briefs','owner_id','INSERT') then raise exception 'grants'; end if;
end $$;
set test.uid='00000000-0000-4000-8000-000000000001';
do $$ begin
 delete from public.briefs;
 if not found then raise exception 'owner denied'; end if;
end $$;
