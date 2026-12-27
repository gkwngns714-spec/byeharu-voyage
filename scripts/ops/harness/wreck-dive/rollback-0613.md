# Rollback of 0613 (a wreck is dived)

Forward only, and the owner's (or the lead's on his word). Nothing here was run on production.

## Quick, and whole for a player

```sql
update public.world_config set value = 'false'::jsonb where key = 'wreck_dive_enabled';
```

Nothing is sighted from the next departure, the read answers `{"on": false}` (the strip leaves her row at her next read, a minute at
most), and both doors refuse `E_NOT_IN_USE`. **A pile already found is not lost:** `public.wreck_settle` does not ask the switch, so
her arrival still puts it aboard and tells it. A wreck open and undived passes at her arrival, as always.

## The knobs alone

Each is one row of `world_config`; the values 0613 wrote are in `after-0613.sql`'s header. To make a wreck rarer:
`wreck_chance` (0.25) or `wreck_day_max` (8). Smaller: `wreck_stake_pct` (0.01). Safer or riskier: `wreck_steps` (the one table;
the read and the door both read it, so the odds printed follow at once).

## Full (the code out)

Only if the hooks themselves must go. One transaction, in this order:

1. `wreck_dive_enabled` false, and wait until no row of `public.wrecks` is `open` (every trip under way has landed: at most the
   longest trip), so no pile is left behind.
2. `voyage.depart`: remove the line `perform public.wreck_plan(v_voyage, p_at);` with its comment (the hunk of 0613, reversed).
3. `voyage.settle`: remove the comment line and `perform public.wreck_settle(v.id);` (the hunk reversed).
4. `public.client_rpc_entry_points`: remove the comment and the three rows `('world', 'wrecks', '')`, `('cmd', 'wreck_dive', 'uuid, integer')`,
   `('cmd', 'wreck_take', 'uuid')`.
5. `drop function cmd.wreck_dive(uuid, integer), cmd.wreck_take(uuid), world.wrecks(), public.wreck_settle(uuid), public.wreck_plan(uuid, timestamptz),
   public.wreck_tell(uuid), public.wreck_close(uuid, text, timestamptz), public.wreck_row(uuid), public.wreck_next(uuid), public.wreck_dive_on();`
6. `drop table public.wrecks;` and `delete from public.world_config where key in (` the twelve keys of 0613 `);`

Each reversed hunk must occur once in the live body first (the migration's own self-assert shows the form). The client draws nothing
without the read. Goods already taken from wrecks stay in her hold or in what she sold: they were hers. `WRECK` events stay in History.
