-- LAUNCH SAFETY PROD CHECK (read only), for the migration "pirates pass a company by, and her coin is hers" (0586).
-- Run before the push and after it. One statement; every function it calls is STABLE or IMMUTABLE (pg_get_functiondef,
-- to_regprocedure, has_function_privilege, md5); it calls no function that writes and it does NOT call the feed, the attack or the rule.
--   before: head = the head before this file; pass 0.5; soft true; pirates_bite true; feed_old 1, feed_new 0; door_old 1, door_new 0;
--           feed_is 's:true:' with authenticated and not anon; door_is 'v:true:' with postgres and service_role (production's
--           default grant, there since 0327; no client role); probe_left 0
--           READ 2026-12-21 07:18 UTC: head 0585, pass 0.5, soft true, pirates_bite true, spared false, feed_old 1, door_old 1,
--           ransom_30d 12, last_ransom 2026-12-07 07:46 UTC, probe_left 0
--           READ 2026-12-21 (the review, tables only): early_sighting_enabled true, public.early_sightings empty, no RAID battle on a
--           company of people in 30 days (the 12 RANSOM rows are voyage days' PIRATES rolls)
--   sighting: the early sighting's switch (0477), the third door a pirate reaches a company by; before true, after false;
--           sighting_live: its rows due or open (before 0; after: any left is fought out by the raids' own close)
--   after:  head + 1; pass 1; soft true (so every raid on a company of people passes her by: spared = true); feed_old 0, feed_new 1;
--           door_old 0, door_new 1; feed_is and door_is as before; probe_left 0
--   raided_30d / ransom_30d: what the pirates took from companies of people in the last 30 days (for the after-check: no new row
--           after the push; SEA_LOSS is 0486's choice at sea, not a raid, and is not this file's)
begin transaction read only;
set local statement_timeout = '15s';
with d as (select replace(pg_get_functiondef('world.money_feed(timestamp with time zone,integer)'::regprocedure), E'\r', '') as feed,
                  replace(pg_get_functiondef('public.attack_for(uuid,uuid,uuid,integer,timestamp with time zone)'::regprocedure), E'\r', '') as door,
                  $h$        from public.ledger l
       where (p_after is null or l.created_at > p_after)
         and l.ducats_delta <> 0 and l.kind <> 'NPC_CARRIED'$h$ as h_feed,
                  $h$  if v_kind is null then
    perform cmd.refuse('E_NOT_FOUND', 'there is no such ship');
  end if;
  if v_kind = 'COMPANY' then
    perform cmd.refuse('E_HUMAN_TARGET', 'no player attacks another player');
  end if;
  if v_kind not in ('CARGO_SHIP', 'NAVY', 'PIRATE') then   -- 0333: owner: players may attack navy ships; 0339: and pirate ships (docs/WORLD_POWERS.md 7.3)
    perform cmd.refuse('E_NOT_A_TARGET', 'merchants are not attacked');
  end if;$h$ as h_door)
select (select max(version) from supabase_migrations.schema_migrations) as head,
       (select c.value from public.world_config c where c.key = 'raid_company_pass') as pass,
       (select c.value from public.world_config c where c.key = 'raids_softened_enabled') as soft,
       (select c.value from public.world_config c where c.key = 'pirates_bite') as pirates_bite,
       (select c.value from public.world_config c where c.key = 'early_sighting_enabled') as sighting,
       (select count(*) from public.early_sightings e where e.state in ('due', 'open')) as sighting_live,
       (select c.value = 'true'::jsonb from public.world_config c where c.key = 'raids_softened_enabled')
         and (select (c.value #>> '{}')::numeric >= 1 from public.world_config c where c.key = 'raid_company_pass')
         and (select c.value = 'false'::jsonb from public.world_config c where c.key = 'early_sighting_enabled') as spared,
       (length(d.feed) - length(replace(d.feed, d.h_feed, ''))) / length(d.h_feed) as feed_old,
       (d.feed like '%where l.player_id = (select me from a)%')::int as feed_new,
       (length(d.door) - length(replace(d.door, d.h_door, ''))) / length(d.h_door) as door_old,
       (d.door like '%if v_kind is null or v_kind not in (''CARGO_SHIP'', ''NAVY'', ''PIRATE'') then%' and d.door not like '%E_NOT_FOUND%' and d.door not like '%E_HUMAN_TARGET%')::int as door_new,
       md5(d.feed) as feed_md5, md5(d.door) as door_md5,
       (select p.provolatile::text || ':' || p.prosecdef::text || ':' || coalesce(p.proacl::text, '') from pg_proc p where p.oid = 'world.money_feed(timestamp with time zone,integer)'::regprocedure) as feed_is,
       (select p.provolatile::text || ':' || p.prosecdef::text || ':' || coalesce(p.proacl::text, '') from pg_proc p where p.oid = 'public.attack_for(uuid,uuid,uuid,integer,timestamp with time zone)'::regprocedure) as door_is,
       (select count(*) from public.ledger l join public.players p on p.id = l.player_id
         where not p.is_npc and l.kind = 'RANSOM' and l.created_at > now() - interval '30 days') as ransom_30d,
       (select max(l.created_at) from public.ledger l join public.players p on p.id = l.player_id where not p.is_npc and l.kind = 'RANSOM') as last_ransom,
       (select count(*) from public.players p where p.company_name in ('Casa Guardada 0586', 'Casa Vizinha 0586')) as probe_left
  from d;
rollback;
