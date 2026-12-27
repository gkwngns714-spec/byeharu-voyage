-- newcomers.sql: READ ONLY. WHERE EACH NEW PERSON STOPPED: one row an account with a company, newest first, and the accounts that
-- signed up and never founded one. No email and no id is read out: the company's name, as the game shows it to everybody.
--   min_*        minutes from founding to the first of each (null: never)
--   days_opened  days (KST) on which the account signed in or its session was renewed: the only mark of a RETURN here, since a
--                Repeat sails, buys and sells with nobody there. A floor: Supabase may clear old session rows.
--   last_event   the newest thing in her History that the world did not do to her (a city's flag), and hours since (a Repeat's too)
begin transaction read only;
set local statement_timeout = '15s';
with pl as (
  select p.id, p.auth_uid, p.company_name, p.created_at, p.ducats, p.company_level
    from public.players p where p.auth_uid is not null and not p.is_npc
), ev as (
  select e.player_id, e.kind, min(e.created_at) as first_at, count(*) as n
    from public.events e where e.player_id in (select pl.id from pl) group by 1, 2
), opened as (
  select x.uid, count(distinct (x.at at time zone 'Asia/Seoul')::date) as days, max(x.at) as last_at
    from (select u.id as uid, u.created_at as at from auth.users u
          union all select u.id, u.last_sign_in_at from auth.users u where u.last_sign_in_at is not null
          union all select s.user_id, s.created_at from auth.sessions s
          union all select r.user_id::uuid, r.created_at from auth.refresh_tokens r where r.user_id is not null) x
   group by 1
), steps as (
  select pl.id,
         min(round(extract(epoch from ev.first_at - pl.created_at) / 60)) filter (where ev.kind = 'DEPARTED') as min_sail,
         min(round(extract(epoch from ev.first_at - pl.created_at) / 60)) filter (where ev.kind = 'BOUGHT') as min_buy,
         min(round(extract(epoch from ev.first_at - pl.created_at) / 60)) filter (where ev.kind = 'SOLD') as min_sell,
         max(ev.n) filter (where ev.kind = 'DEPARTED') as trips,
         max(ev.n) filter (where ev.kind = 'SOLD') as sales
    from pl left join ev on ev.player_id = pl.id group by pl.id
)
select jsonb_build_object(
  'signed_up_no_company', (select count(*) from auth.users u where not exists (select 1 from pl where pl.auth_uid = u.id)),
  'problem_reports', (select count(*) from public.problem_reports),
  'people', (select jsonb_agg(jsonb_build_object(
      'company', pl.company_name, 'founded', to_char(pl.created_at at time zone 'Asia/Seoul', 'MM-DD HH24:MI'),
      'min_sail', s.min_sail, 'min_buy', s.min_buy, 'min_sell', s.min_sell, 'trips', coalesce(s.trips, 0), 'sales', coalesce(s.sales, 0),
      'fleets', (select count(*) from public.fleets f where f.player_id = pl.id),
      'squares', (select count(*) from public.company_squares q where q.player_id = pl.id),
      'coins', pl.ducats, 'level', pl.company_level, 'days_opened', o.days,
      'opened_h_ago', round(extract(epoch from now() - o.last_at) / 3600),
      'last_event', l.kind, 'last_event_h_ago', round(extract(epoch from now() - l.created_at) / 3600)) order by pl.created_at desc)
    from pl join steps s on s.id = pl.id left join opened o on o.uid = pl.auth_uid
    left join lateral (select e.kind, e.created_at from public.events e where e.player_id = pl.id and e.kind not in ('FLAG_CHANGED', 'REGARD_CHANGED') order by e.created_at desc limit 1) l on true)
) as r;
rollback;
