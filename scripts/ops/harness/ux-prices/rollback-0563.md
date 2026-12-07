# 0563 rollback (a draft; forward only, owner only)

## Quick: the switch

Nothing else is needed to stop every change in behaviour:

```sql
update public.world_config set value = 'false'::jsonb where key = 'seen_prices_enabled';
```

Then: an arrival and a departure write nothing (one knob read each), `world.good_prices` and `world.pins` answer `{"on": false}`, and `cmd.pin_good` refuses `E_NOT_IN_USE`. The rows of `public.seen_prices` and `public.company_pins` stay, inert; lit again, a seen row older than `seen_price_keep_days` is not served and is deleted at that company's next call.

Softer than dark: `seen_price_cities` to `1` notes only the harbour she calls at; to `0` notes nothing while the reads and the pin stay.

## Full: a new migration (prod head + 1)

In this order, in one transaction, each hunk checked to occur once (the file's own loop, with `old` and `new` swapped):

1. Reverse the three hunks. The pre-image of each is the `old` text below; the `new` text is in `supabase/migrations/20260818000563_prices_are_what_her_fleets_saw.sql`.
2. `drop function cmd.pin_good(uuid, boolean), world.pins(), world.good_prices(uuid, uuid, text), public.seen_prices_mark(uuid, uuid, timestamptz), public.price_light(uuid), public.price_shown(uuid, uuid), public.seen_prices_on();`
3. `drop table public.seen_prices, public.company_pins;`
4. `delete from public.world_config where key in ('seen_prices_enabled', 'seen_price_cities', 'seen_price_keep_days', 'pin_cap');`

A client that asks `world.good_prices` after step 2 is refused by the registry; the face must treat a refused read as `{on: false}` (as it does while dark) before the full rollback, or be reverted first.

## The three pre-images (`old`)

### `voyage.settle(uuid,timestamp with time zone)`

```sql
    perform public.chart_mark(f.player_id, v.id);
```

(the line 0563 adds after it: the comment `-- 0563: what she sees at this call ...` and `perform public.seen_prices_mark(f.player_id, v.dest_port_id, v.eta);`)

### `voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)`

```sql
    perform public.sea_choice_plan(v_voyage, p_at);   -- 0486: does this long trip meet a storm, a wreck or a strange sail? (dark: one knob read; never raises)
```

(the line 0563 adds after it: `perform public.seen_prices_mark(v_player, p_origin_port, p_at);` with its comment)

### `public.client_rpc_entry_points()`

```sql
      ('world',       'watchlist',             'uuid'),
```

(the lines 0563 adds after it: a comment and the entries `('world', 'good_prices', 'uuid, uuid, text')`, `('world', 'pins', '')`, `('cmd', 'pin_good', 'uuid, boolean')`)
