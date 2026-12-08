# 0568 rollback (a draft; forward only, owner only)

0568 does two things:

1. **The worth.** `world.cargo()` counts each hull at `public.ship_sale_value(ship)` (half her class's build price, less her wear)
   instead of her class's build price. No switch: it is a figure of a read. Nothing is written, so nothing in the data needs undoing.
2. **Bring home (dark).** A switch `bring_home_enabled` (false), a door `cmd.bring_home(uuid, uuid)`, four server-only bodies
   (`public.bring_home_on()`, `public.bring_home_param(uuid, uuid, jsonb)`, `public.bring_home_plan(uuid)`,
   `public.bring_home_fleet(uuid, uuid, uuid)`), a new fleet-job kind `fetch` in `public.fleet_jobs_kind_check`, one branch in
   `public.fleet_job_plan(uuid)` and one in `public.fleet_job_set_for(uuid, uuid, text, jsonb)`, and one row in
   `public.client_rpc_entry_points()`.

## QUICK (bring home misbehaves once lit)

`update public.world_config set value = 'false'::jsonb where key = 'bring_home_enabled';` (owner only). The door answers
`E_NOT_IN_USE`; a `fetch` job stops at its next turn (`E_NOT_IN_USE`) and sends no line. A fleet already under way finishes the lines she
was given (her TAKEs are done; her STOREs land the goods at home, as a hand-made trip would). Her stopped job can be cleared by her
(`cmd.clear_fleet_job`) or left.

## FULL: a new migration (prod head + 1), in one transaction

1. The switch must be false and no `fetch` job may be left: `delete from public.fleet_jobs where kind = 'fetch';` (fleet_jobs is not
   append-only; a job row is a standing setting).
2. Reverse each hunk with the migration's own loop (`old` and `new` swapped; each `new` text once in its live body first). The hunks are
   in `supabase/migrations/20260818000568_a_ship_is_worth_her_sale_and_storage_comes_home.sql`, section 4:
   - `world.cargo()` x4 (puts the build price back as a ship's worth; the join to `public.ship_classes` comes back with hunk 2);
   - `public.fleet_job_plan(uuid)` x1, `public.fleet_job_set_for(uuid,uuid,text,jsonb)` x1, `public.client_rpc_entry_points()` x1.
3. `alter table public.fleet_jobs drop constraint fleet_jobs_kind_check, add constraint fleet_jobs_kind_check check (kind in ('best', 'fixed', 'land', 'round'));`
4. `drop function cmd.bring_home(uuid, uuid);` then the four bodies, then `drop function public.ship_sale_value(uuid);` (after step 2:
   `world.cargo` reads it until then).
5. `delete from public.world_config where key = 'bring_home_enabled';`

To undo only the worth (keep bring home): reverse the four `world.cargo()` hunks alone; keep `public.ship_sale_value`.

## The client

A client that calls a dropped door is answered `E_NO_SUCH_RPC` and says so. If a Bring home press is live by then, take it out first.
The TAKEN and STORED events of trips made stay in `events` (append-only).

## After

Run `scripts/ops/harness/worth-home/before-0568.sql`: `here` false, each hunk 1, `kinds` without `fetch`.
