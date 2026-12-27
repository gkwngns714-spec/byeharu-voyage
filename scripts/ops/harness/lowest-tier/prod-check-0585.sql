-- 0585 PROD CHECK (read only). Run before the push and after it. One statement; every function it calls is STABLE or IMMUTABLE
-- (pg_get_functiondef, to_regprocedure, has_function_privilege); it calls no function that writes, and it does NOT call the rule.
--   before: head 0584, rule false, knob null, each of the four hunks' old text once (build 1, order 1, card 1, yard 1), asks 0,
--           people_big 0 (no ship of a company of people above tier 1), orders_big 0, starter barca tier 1, probe_left 0
--   after:  head 0585, rule true (rule_is 's:true:' and postgres alone), knob 1, asks 4 (each cut body asks the rule),
--           people_big and orders_big as before (no ship row is touched), probe_left 0
begin transaction read only;
set local statement_timeout = '15s';
with d as (select replace(pg_get_functiondef('cmd.do_build(uuid,jsonb)'::regprocedure), E'\r', '') as build,
                  replace(pg_get_functiondef('public.hull_order_for(uuid,uuid,text,timestamp with time zone)'::regprocedure), E'\r', '') as ord,
                  replace(pg_get_functiondef('public.starter_fleet_card(uuid,uuid)'::regprocedure), E'\r', '') as card,
                  replace(pg_get_functiondef('world.building_yard(uuid)'::regprocedure), E'\r', '') as yard,
                  to_regprocedure('public.hull_shut(uuid,text)') as rule,
                  $h$  if public.hull_unmade(c.code) is not null then
    perform cmd.refuse('E_NOT_BUILDABLE', public.hull_unmade(c.code));
  end if;$h$ as h_build,
                  $h$  if public.hull_unmade(c.code) is not null then
    perform cmd.refuse('E_NOT_BUILDABLE', public.hull_unmade(c.code), null);
  end if;$h$ as h_ord,
                  $h$    when v_npc is null or v_npc then 'E_NO_HOUSE'
$h$ as h_card,
                  $h$public.hull_unmade(c.code) as unmade) yw)) || public.hull_order_card(v_player, p_port);$h$ as h_yard)
select (select max(version) from supabase_migrations.schema_migrations) as head,
       d.rule is not null as rule,
       (select p.provolatile::text || ':' || p.prosecdef::text || ':' || coalesce(p.proacl::text, '') from pg_proc p where p.oid = d.rule) as rule_is,
       (select c.value from public.world_config c where c.key = 'player_hull_tier_max') as knob,
       (length(d.build) - length(replace(d.build, d.h_build, ''))) / length(d.h_build) as build_once,
       (length(d.ord) - length(replace(d.ord, d.h_ord, ''))) / length(d.h_ord) as order_once,
       (length(d.card) - length(replace(d.card, d.h_card, ''))) / length(d.h_card) as card_once,
       (length(d.yard) - length(replace(d.yard, d.h_yard, ''))) / length(d.h_yard) as yard_once,
       (d.build like '%public.hull_shut(%')::int + (d.ord like '%public.hull_shut(%')::int + (d.card like '%public.hull_shut(%')::int
         + (d.yard like '%public.hull_shut(%')::int as asks,
       (select count(*) from public.ships s join public.ship_classes c on c.id = s.class_id join public.players p on p.id = s.player_id
         where not p.is_npc and c.tier > 1) as people_big,
       (select count(*) from public.hull_orders o join public.ship_classes c on c.code = o.class_code join public.players p on p.id = o.player_id
         where not p.is_npc and o.launched_at is null and c.tier > 1) as orders_big,
       (select c.code || ' tier ' || c.tier from public.ship_classes c where c.code = (select w.value #>> '{}' from public.world_config w where w.key = 'starter_fleet_class')) as starter,
       (select min(c.tier) || ' to ' || max(c.tier) from public.ship_classes c) as tiers,
       (select count(*) from public.players p where p.company_name in ('Casa Pequena 0585', 'Mercador 0585')) as probe_left
  from d;
rollback;
