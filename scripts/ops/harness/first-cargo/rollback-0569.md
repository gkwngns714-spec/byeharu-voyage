# Rollback draft: 0569, a new company sails with her first cargo

Owner only. Nothing here has been run. 0569 ships DARK (`first_cargo_enabled` false), so before the switch is lit there is nothing to
roll back in play.

## Quick (the switch)

```sql
update public.world_config set value = 'false'::jsonb, updated_at = now() where key = 'first_cargo_enabled';
```

From the next sign-up, `cmd.found_house` calls `public.first_cargo_load`, which answers null and buys nothing; `world.first_cargo()`
answers `{on: false}` and the client's Trade opens as before. A cargo already bought stays hers (it was a normal buy: her coin is in the
city's purse and the goods are in her hold). Her `players.first_cargo` record stays; nothing reads it while dark.

## Full (a forward migration, if the code itself must go)

1. Reverse the two hunks, each once in its live body:
   - `cmd.found_house(text,text)`: delete the two lines
     `  -- 0569 (first_cargo_enabled; dark: nothing): her first ship sails loaded with one good of this city, bought at its price (public.first_cargo_load)`
     and `  perform public.first_cargo_load(v_player);` with the blank line after them.
   - `public.client_rpc_entry_points()`: delete the two lines `      -- 0569: a new company's first cargo (a read; {on: false} dark)` and
     `      ('world',       'first_cargo',         ''),`.
   Assert each body then equals its pre-0569 image (`supabase/migrations/20260818000569_*.sql`, the `old` text of each hunk).
2. `drop function world.first_cargo(); drop function public.first_cargo_load(uuid); drop function public.first_cargo_pick(uuid); drop function public.first_cargo_on();`
   (the client reads `world.first_cargo` and draws nothing on E_NO_SUCH_RPC: ship the client change first or together).
3. `delete from public.world_config where key in ('first_cargo_enabled', 'first_cargo_purse_share', 'first_cargo_max_seconds');`
4. Keep `players.first_cargo` (a nullable column; dropping it rewrites nothing but loses the record of what was bought). Drop only if
   wanted: `alter table public.players drop column first_cargo;`
5. No money moves back: each first cargo was a normal BUY with its ledger row and the city's flow.

After either: `scripts/ops/harness/first-cargo/after-check-0569.sql` shows `switch` false (quick) or `functions` all false (full).
