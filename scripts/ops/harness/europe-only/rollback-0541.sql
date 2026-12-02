-- 0541 ROLLBACK of the boundary, at once (owner, or the lead on a red after-check): the knob to 8, every sea is judged as before 0541 (the switch alone).
-- Raising it to 2, 3, ... instead opens continent by continent. THE MOVE HOME IS NOT UNDONE: the fleets stay at their capitals, a stopped job stays stopped,
-- the BROUGHT_HOME events and the news row stay (they are history).
-- To use it on production (owner, or the lead): strip the guard line below. With no file: the same update, by hand.
-- LOCAL PGlite WORLD ONLY while it carries this line (scripts/ops/harness/README.md): it writes.
do $$ begin if inet_server_addr() is not null then raise exception 'local PGlite world only: this scene writes'; end if; end $$;
update public.world_config set value = '8'::jsonb, updated_at = now() where key = 'seas_open_rung' returning key, value;
