-- 0541 EUROPE ONLY, THE RELEASE (read only; one statement): the pending and failed orders cmd.clear_for will cancel on the fleets the move takes, and the
-- standing routes of the companies (fleet, paused).
begin transaction read only;
set local statement_timeout = '15s';
select jsonb_build_object(
  'orders_to_cancel', (select count(*) from public.orders o join public.fleets f on f.id = o.fleet_id join public.players pl on pl.id = f.player_id and not pl.is_npc and pl.retired_at is null
                        left join public.ports p on p.id = f.port_id
                        where o.status in ('pending', 'failed') and not (p.code is not distinct from public.sea_home(f.player_id) and f.status = 'DOCKED')
                          and public.sea_home(f.player_id) = 'LIS'),
  'routes', (select jsonb_agg(jsonb_build_object('fleet', r.fleet_id is not null, 'paused', r.paused_reason)) from public.standing_routes r join public.players pl on pl.id = r.player_id and not pl.is_npc)
) as release;
rollback;
