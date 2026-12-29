-- Apply as database owner. Only the backend may reserve a paid-in-quota attempt.
begin;
create schema if not exists briefready_private;
revoke all on schema briefready_private from public, anon, authenticated;
create table if not exists briefready_private.review_budget(
  singleton boolean primary key default true check(singleton),
  day_utc date not null, attempts integer not null,
  recent timestamptz[] not null
);
alter table briefready_private.review_budget enable row level security;
revoke all on briefready_private.review_budget from public, anon, authenticated;

create or replace function public.reserve_briefready_review(daily_cap integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  b briefready_private.review_budget%rowtype;
  stamp timestamptz;
  today date;
begin
  if daily_cap is null or daily_cap not between 1 and 100 then return false; end if;
  insert into briefready_private.review_budget(day_utc,attempts,recent)
    values ((now() at time zone 'UTC')::date,0,'{}') on conflict do nothing;
  select * into strict b from briefready_private.review_budget where singleton for update;
  stamp := clock_timestamp();
  today := (stamp at time zone 'UTC')::date;
  if today > b.day_utc then b.attempts := 0; end if;
  b.recent := array(select t from unnest(b.recent) as t where t > stamp - interval '60 seconds');
  if b.day_utc > today or b.attempts >= daily_cap or cardinality(b.recent) >= 5 then
    return false;
  end if;
  update briefready_private.review_budget
    set day_utc = today, attempts = b.attempts+1, recent = array_append(b.recent,stamp)
    where singleton;
  return true;
end $$;
revoke all on function public.reserve_briefready_review(integer) from public, anon, authenticated;
grant execute on function public.reserve_briefready_review(integer) to service_role;
commit;
