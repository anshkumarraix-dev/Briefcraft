-- Disposable database only, after the role setup in test.sql and migration 003.
begin;
set local role authenticated;
set local test.uid='00000000-0000-4000-8000-000000000001';
insert into public.br_clients(name) values ('Demo studio');
select set_config('test.first',id::text,true) from public.br_clients;
insert into public.br_versions(client_id,title,snapshot)
 select id,'Demo','{"source":"Design a poster","rows":[]}' from public.br_clients;
set local test.uid='00000000-0000-4000-8000-000000000002';
do $$ begin
 if exists(select from public.br_clients) or exists(select from public.br_versions) then raise exception 'cross read'; end if;
 update public.br_clients set name='Changed';
 if found then raise exception 'cross write'; end if;
 delete from public.br_clients;
 if found then raise exception 'cross delete'; end if;
 begin
  insert into public.br_versions(client_id,title,snapshot)
  values(current_setting('test.first')::uuid,'Demo','{"source":"test","rows":[]}');
  raise exception 'cross link';
 exception when foreign_key_violation then null;
 end;
 if has_table_privilege('anon','public.br_clients','SELECT') or
    has_column_privilege('authenticated','public.br_versions','owner_id','INSERT') or
    has_table_privilege('authenticated','public.br_versions','UPDATE') then raise exception 'unexpected grant'; end if;
end $$;
set local test.uid='00000000-0000-4000-8000-000000000001';
do $$ begin
 if (select count(*) from public.br_versions)<>1 then raise exception 'lost snapshot'; end if;
 delete from public.br_clients;
 if not found or exists(select from public.br_versions) then raise exception 'cascade'; end if;
end $$;
rollback;
