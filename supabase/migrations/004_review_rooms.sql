-- Apply after 001-003 as database owner. One immutable document per link.
begin;
create table briefready_private.review_rooms (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 ticket uuid not null unique default gen_random_uuid(),
 document text not null check (char_length(btrim(document)) between 1 and 30000),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '7 days',
 decision text check(decision in ('Approve','Revise','Decline')),
 note text check(char_length(note)<=600), decided_at timestamptz
);
create index review_owner on briefready_private.review_rooms(owner_id,created_at desc);
alter table briefready_private.review_rooms enable row level security;
revoke all on briefready_private.review_rooms from public, anon, authenticated;

create function public.pact_publish(body text) returns uuid
language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); result uuid;
begin
 if who is null then raise exception 'Workspace required'; end if;
 perform pg_advisory_xact_lock(hashtext(who::text));
 if (select count(*) from briefready_private.review_rooms where owner_id=who)>=20 then
   raise exception 'Remove an old review first'; end if;
 insert into briefready_private.review_rooms(owner_id,document) values (who,body) returning ticket into result;
 return result;
end $$;

create function public.pact_reviews() returns table
(id uuid, document text,created_at timestamptz,expires_at timestamptz,decision text,note text,decided_at timestamptz)
language sql security definer set search_path='' as $$
 select id,document,created_at,expires_at,decision,note,decided_at
 from briefready_private.review_rooms where owner_id=auth.uid() order by created_at desc limit 20
$$;

create function public.pact_revoke(room uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 delete from briefready_private.review_rooms where owner_id=auth.uid() and id=room;
 return found;
end $$;

create function public.pact_view(code uuid) returns table(id uuid,document text,expires_at timestamptz)
language sql security definer set search_path='' as $$
 select id,document,expires_at from briefready_private.review_rooms
 where ticket=code and expires_at>now() and decided_at is null
$$;

create function public.pact_respond(code uuid,answer text,commentary text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if answer is null or answer not in ('Approve','Revise','Decline') or
    commentary is null or char_length(commentary)>600 or (answer='Revise' and btrim(commentary)='') then return false; end if;
 update briefready_private.review_rooms set decision=answer,note=commentary,decided_at=now()
 where ticket=code and expires_at>now() and decided_at is null;
 return found;
end $$;

revoke all on function public.pact_publish(text),public.pact_reviews(),public.pact_revoke(uuid),
 public.pact_view(uuid),public.pact_respond(uuid,text,text) from public,anon,authenticated;
grant execute on function public.pact_publish(text),public.pact_reviews(),public.pact_revoke(uuid) to authenticated;
grant execute on function public.pact_view(uuid),public.pact_respond(uuid,text,text) to anon,authenticated;
commit;
