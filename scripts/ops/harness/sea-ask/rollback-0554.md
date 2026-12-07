# 0554 rollback (a draft; forward only, owner only)

## Quick: the switch

Nothing else is needed to stop every change in behaviour:

```sql
update public.world_config set value = 'false'::jsonb where key = 'sea_orders_enabled';
```

Then: no event is answered at its departure (HQ's card asks again), `cmd.sea_order` refuses `E_NOT_IN_USE`, `world.sea_orders` is `{"on": false}`, and a fleet with no order fights. A `FIGHT` row kept while lit reads `FIGHT`, as no row does; the next pressed `FIGHT` deletes it. An event already answered (`decided_by = 'order'`, still open) is settled at her arrival with that answer.

## Full: a new migration (prod head + 1)

In this order, in one transaction, each hunk checked to occur once (the file's own loop, with `old` and `new` swapped):

1. Reverse the eight hunks. The pre-image of each is the `old` text below; the `new` text is in `supabase/migrations/20260818000554_the_sea_is_answered_before_she_sails.sql`.
2. `delete from public.fleet_raid_orders where raid_order = 'FIGHT';` then put the check back: `alter table public.fleet_raid_orders drop constraint fleet_raid_orders_raid_order_check, add constraint fleet_raid_orders_raid_order_check check (raid_order in ('FLEE', 'PAY'));` and the table's 0353 comment.
3. `update public.sea_choices set decided_by = case when state = 'open' then null else 'you' end where decided_by = 'order';` (a handful of rows, kept 3 days) then `alter table public.sea_choices drop constraint sea_choices_decided_by_check, add constraint sea_choices_decided_by_check check (decided_by in ('you', 'default'));`
4. `drop function world.sea_orders(uuid, bigint, numeric), cmd.sea_order(uuid, text, text), public.sea_order_of(uuid, text), public.raid_order_of(uuid), public.hulls_can_fire(jsonb), public.sea_orders_on();`
5. `drop table public.fleet_sea_orders;`
6. `delete from public.world_config where key = 'sea_orders_enabled';`

The client needs no change first: a refused `world.sea_orders` draws nothing.

## The eight pre-images (`old`)

### `cmd.raid_order(uuid,text)`

```sql
    if p_order = 'FIGHT' then
```

### `world.raid_read(uuid)`

```sql
    'order', coalesce((select o.raid_order from public.fleet_raid_orders o where o.fleet_id = p_fleet), 'FIGHT'),
    'guns', exists (select 1 from jsonb_array_elements(v_hulls) e
                     where (e->>'attack')::numeric > 0 and (e->>'accuracy')::numeric > 0 and (e->>'hull')::numeric > 0),
```

### `voyage.freeze_order(jsonb,uuid)`

```sql
                               from public.fleet_raid_orders o where o.fleet_id = p_fleet), p_segments) end
```

### `public.battle_opening_stance(uuid)`

```sql
  select coalesce((select o.raid_order
                     from public.fleet_raid_orders o
                     join public.fleets f on f.id = o.fleet_id
                     join public.players p on p.id = f.player_id
                    where o.fleet_id = p_fleet and not p.is_npc and public.raid_orders_on()), 'FIGHT')
```

### `public.sea_choice_plan(uuid,timestamp with time zone)`

```sql
            v.departed_at + make_interval(secs => (v_secs * least(1, greatest(0, public.wc_num('sea_choices_appear_at'))))::double precision), p_at);
```

### `public.sea_choice_settle(uuid)`

```sql
    v_by := case when c.chosen is null then 'default' else 'you' end;
```

### `world.sea_choices()`

```sql
              where c.player_id = v_me and c.state = 'open' and c.appears_at <= now() and v.status = 'SAILING'),
```

### `public.client_rpc_entry_points()`

```sql
      ('world',       'sea_choices',           ''),
```
