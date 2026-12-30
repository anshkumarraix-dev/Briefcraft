-- Disposable database only, same test identities as test.sql.
begin;
set local role authenticated;
set local test.uid='00000000-0000-4000-8000-000000000001';
select set_config('test.ticket',public.pact_publish('First quote')::text,true);
select set_config('test.room',id::text,true) from public.pact_reviews();
set local test.uid='00000000-0000-4000-8000-000000000002';
do $$ begin
 if exists(select from public.pact_reviews()) or public.pact_revoke(current_setting('test.room')::uuid)
 then raise exception 'cross owner access'; end if;
end $$;
set local role anon;
do $$ declare k uuid:=current_setting('test.ticket')::uuid; begin
 if has_function_privilege('anon','public.pact_reviews()','execute') or has_function_privilege('anon','public.pact_publish(text)','execute')
 then raise exception 'public write'; end if;
 if exists(select from public.pact_view(current_setting('test.room')::uuid)) then raise exception 'id exposed'; end if;
 if (select document from public.pact_view(k)) is distinct from 'First quote' then raise exception 'read'; end if;
 if public.pact_respond(k,'Revise','') or not public.pact_respond(k,'Revise','Add search') or
    public.pact_respond(k,'Approve','') or exists(select from public.pact_view(k)) then raise exception 'reply'; end if;
end $$;
set local role authenticated;
set local test.uid='00000000-0000-4000-8000-000000000001';
do $$ begin
 if (select note from public.pact_reviews()) is distinct from 'Add search' then raise exception 'lost reply';end if;
 if not public.pact_revoke(current_setting('test.room')::uuid) then raise exception 'delete';end if;
end $$;
select set_config('test.ticket',public.pact_publish('Expired')::text,true);
reset role;
update briefready_private.review_rooms set expires_at=now()-interval '1 day';
set local role anon;
do $$ declare k uuid:=current_setting('test.ticket')::uuid; begin
 if exists(select from public.pact_view(k)) or public.pact_respond(k,'Approve','') then raise exception 'expired';end if;
end $$;
rollback;
