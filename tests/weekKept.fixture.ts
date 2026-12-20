// A KEPT LAST WEEK FOR A FRESH COMPANY (migration 0584: the week is kept on the server; UX plan 2026-12-15, step A1).
//
// The door (cmd.plan_week) writes this week only and the week's close runs after a turn, so a spec's fresh company has no last week.
// This SQL, patched into a world image (worldImage.fixture.ts), gives every company of people one the moment her first fleet is formed:
// in public.fleet_weeks, last week's row for that fleet, with a plan (Lisbon to Porto, Planned 1,234) and a kept result (Earned 321,
// closed). So "Last week" must read 1,234 and 321 from the SERVER'S kept week: no device store holds them, and her ledger has no sale
// in last week (the rule over the ledger would say 0).
export const KEPT_PLANNED = 1234
export const KEPT_EARNED = 321

export const LAST_WEEK_KEPT = `
  create function public.spec_keep_last_week() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
  begin
    if not (select p.is_npc from public.players p where p.id = new.player_id) then
      insert into public.fleet_weeks (week_start, player_id, fleet_id, stops, planned, planned_at, earned, closed_at)
      values (public.week_start(now()) - interval '7 days', new.player_id, new.id, array['LIS', 'OPO'], ${KEPT_PLANNED},
              public.week_start(now()) - interval '1 day', ${KEPT_EARNED}, public.week_start(now()) + interval '2 minutes')
      on conflict do nothing;
    end if;
    return new;
  end $f$;
  revoke all on function public.spec_keep_last_week() from public, anon, authenticated;
  create trigger spec_keep_last_week after insert on public.fleets for each row execute function public.spec_keep_last_week();`
