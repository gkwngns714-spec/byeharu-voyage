# 0609 rollback (a draft; forward only, owner only)

0609 has no switch. It adds two functions (`cmd.move_stored`, `world.away_done`), one knob (`make_ready_days`, 7), and 16 hunks in six
bodies. It changes no price, no speed and no row of a player. What a press did through it stays: stores bought, goods stored, a job
ended by her own Send, `STARTER_REWARD` events and the ledger rows that name them.

## Quick, by part (no migration)

| part | quick undo | who |
|---|---|---|
| 1. Make ready buys days | `update public.world_config set value = '0'::jsonb where key = 'make_ready_days'` : Make ready bills no stores at all (a SAIL still buys its own leg's). To have the old full fill back: the full rollback, hunks `ready_2` and `ready_3`. | owner |
| 2. her Send ends her Repeat | none: the full rollback, hunk `replace_1`. Meanwhile she sets Repeat again in Send. | |
| 3. goods stored at once | revert the client line in `src/live/GoodPanel.tsx` (`moveStored` back to `issue`): the old order door never left. | client |
| 4. one window away | revert `src/app/AwayCard.tsx`: `world.away_report` never left. | client |
| 6. History adds up | none needed: the rows are the same rows, only named. The full rollback, hunks `voyages_*`, `sell_*`, `stored_*`. | |

## Full: a new migration (prod head + 1)

In one transaction, each hunk checked to occur once in the live body (0609's own loop, with `old` and `new` swapped). The hunks are
the table `hunks_0609` of `supabase/migrations/20260818000609_an_honest_idle.sql`; each `old` text is repeated below.

1. Reverse the 16 hunks, in each body from its last to its first.
2. `drop function cmd.move_stored(uuid, text, integer);` and `drop function world.away_done(timestamptz, timestamptz);`
   (first publish a client that no longer calls them).
3. `delete from public.world_config where key = 'make_ready_days';`
4. Assert: each body equal to its pre-0609 text, no other function, grant or knob moved.

Nothing to undo in the data.

## The pre-images (`old`), by body and hunk

### `cmd.make_ready(uuid,text[],boolean)` hunk 1 (`ready_1`)

```sql
  v_name   text;
begin
```

### `cmd.make_ready(uuid,text[],boolean)` hunk 2 (`ready_2`)

```sql
          v_verb := 'PROVISION';
          v_args := jsonb_build_object('mode', 'FULL');
```

### `cmd.make_ready(uuid,text[],boolean)` hunk 3 (`ready_3`)

```sql
          v_lines := v_lines || jsonb_build_array(v_res || jsonb_build_object('fleet_id', r.id, 'fleet', r.name, 'fix', v_fix, 'ok', true));
```

### `cmd.replace_lines(uuid,jsonb,integer,jsonb)` hunk 1 (`replace_1`)

```sql
  return v_res || jsonb_build_object('ok', true, 'queue', cmd.queue(p_fleet),
```

### `world.first_voyages()` hunk 1 (`voyages_1`)

```sql
            v_res := public.capital_pays(v_cap, v_pl.nation_id, v_me, 'VOYAGE_REWARD', v_duc, null, false, null);
```

### `world.first_voyages()` hunk 2 (`voyages_2`)

```sql
            perform public.city_pays(v_cap, v_me, 'VOYAGE_REWARD', v_duc, null);
```

### `cmd.do_sell(uuid,jsonb)` hunk 1 (`sell_1`)

```sql
  v_tax     bigint := 0;   -- 0122: the profit tax this sale pays
```

### `cmd.do_sell(uuid,jsonb)` hunk 2 (`sell_2`)

```sql
  perform public.city_pays(f.port_id, f.player_id, 'SELL', q.total,
    public.emit_event(f.player_id, 'SOLD', jsonb_build_object(
```

### `cmd.do_sell(uuid,jsonb)` hunk 3 (`sell_3`)

```sql
      || coalesce(nullif(current_setting('byeharu.job_said', true), '')::jsonb, '{}'::jsonb)));
```

### `cmd.do_sell(uuid,jsonb)` hunk 4 (`sell_4`)

```sql
    perform public.pay_city(f.player_id, f.port_id, 'TAX', v_tax, null);
```

### `cmd.do_sell(uuid,jsonb)` hunk 5 (`sell_5`)

```sql
  v_wages := public.pay_wages(p_fleet, f.port_id, v_profit - v_tax, null);
```

### `public.storage_sale_for(uuid,uuid,uuid,numeric)` hunk 1 (`stored_1`)

```sql
  v_tax    bigint := 0;
  v_debt   bigint := 0;
```

### `public.storage_sale_for(uuid,uuid,uuid,numeric)` hunk 2 (`stored_2`)

```sql
  perform public.city_pays(p_port, p_player, 'SELL', q.total,
    public.emit_event(p_player, 'SOLD', jsonb_build_object(
```

### `public.storage_sale_for(uuid,uuid,uuid,numeric)` hunk 3 (`stored_3`)

```sql
      || public.nation_race_sale(p_player, p_port, q.total)));
```

### `public.storage_sale_for(uuid,uuid,uuid,numeric)` hunk 4 (`stored_4`)

```sql
    perform public.pay_city(p_player, p_port, 'TAX', v_tax, null);
```

### `public.client_rpc_entry_points()` hunk 1 (`entry_1`)

```sql
      ('world',       'course_risk',           'text[]'),
```
