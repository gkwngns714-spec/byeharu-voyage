-- QUIET SEAS / TEST COMPANIES (0558, owner row 403). A PROD CHECK: read-only, ONE statement.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/quiet-seas/companies.sql
-- Every company that is not an NPC and not closed: her name, when she was made, whether an account ever signed in, what she holds
-- (purse, request escrow, dividends set aside, debts, fleets and their states, ships), what would refuse her retirement
-- (public.restart_refusal, stable) and the city her coin would go to (public.company_heir, stable). `fixture` is the rule 0558 retires by:
-- the name starts "Casa ", no sign-in on record, made 2026-08-30..2026-10-25. Run before the deploy (14 fixtures) and after (0).
begin transaction read only;
set local statement_timeout = '15s';
select p.id, p.company_name, p.created_at, p.ducats, (p.auth_uid is not null) as has_account,
       u.last_sign_in_at, (u.id is not null) as account_exists,
       (p.company_name like 'Casa %' and u.last_sign_in_at is null
        and p.created_at >= '2026-08-30'::timestamptz and p.created_at < '2026-10-26'::timestamptz) as fixture,
       (select n.code from public.nations n where n.id = p.nation_id) as nation,
       (select q.code from public.ports q where q.id = public.company_heir(p.id)) as heir,
       public.restart_refusal(p.id, now())->>'code' as refusal,
       (select count(*) from public.fleets f where f.player_id = p.id) as fleets,
       (select jsonb_object_agg(s.state, s.n) from (select c.state, count(*) as n from public.fleets f cross join lateral public.fleet_census(f.id) c
                                                     where f.player_id = p.id group by c.state) s) as fleet_states,
       (select count(*) from public.ships s where s.player_id = p.id) as ships,
       (select coalesce(sum(m.escrow), 0) from public.market_requests m where m.player_id = p.id and m.status = 'open') as escrow,
       (select coalesce(sum(c.accrued), 0) from public.city_shares c where c.player_id = p.id) as set_aside,
       (select coalesce(sum(c.paid), 0) from public.city_shares c where c.player_id = p.id) as shares_paid,
       (select coalesce(sum(d.ducats), 0) from public.port_fee_debts d where d.player_id = p.id) as debts,
       (select count(*) from public.courier_contracts c where (c.poster_id = p.id and c.status in ('open', 'taken')) or (c.carrier_id = p.id and c.status = 'taken')) as contracts,
       (select max(l.created_at) from public.ledger l where l.player_id = p.id) as last_ledger
  from public.players p
  left join auth.users u on u.id = p.auth_uid
 where not p.is_npc and p.retired_at is null
 order by p.created_at;
commit;
