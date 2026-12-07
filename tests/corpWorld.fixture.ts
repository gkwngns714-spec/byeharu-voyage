import { expect, type Locator } from '@playwright/test'
import { patchedWorldImage } from './worldImage.fixture'

// THE HQ COMPANY'S WORLD (tests/hq.corp.spec.ts, tests/hq.join.spec.ts): the shipped image with the switches production runs lit,
// the served board, the standing jobs and the Land lit; a fresh company, one barca at Lisbon, and the land party.
// THE JOBS TICK: on a server pg_cron calls public.tick_fleet_jobs every 2 minutes; a tab has no cron. So this world runs the same
// procedure (one pass, in the caller's transaction, as the migration's own self-assert does) right after a job is set.

const LIT = [
  'raid_companies_enabled',
  'yard_order_enabled',
  'hold_requests_enabled',
  'houses_board_enabled',
  'level_unlocks_enabled',
  'world_events_enabled',
  'pirate_bounties_enabled',
  'first_hour_enabled',
  'regard_enabled',
  'levels_bite',
  'land_enabled',
  'hq_board_enabled',
  'fleet_jobs_enabled',
]

/** `near`: 0497's and 0498's switches lit too (jobs_wait_enabled, near_round_enabled: a job waits instead of losing, and the near
 *  round is offered). `nearLow`: and every near round is given a round of ONE mile as it is set (a spec's own trigger on her job's
 *  row), so nothing is within it and she waits for a price at her base at once: the wait state without hours of play.
 *  `courses`: 0482's switch lit too (sea_courses_enabled: the server holds a course between any two harbours, so a job's run needs no
 *  voyage sailed before it, and a board card's run can be assigned as it stands).
 *  `home`: 0492's switch lit too (assign_home_enabled: Bring home and the run count).
 *  `sellAt`: every fixed job set is sent to sell its good (`sellGood`) at this harbour, whatever run was pressed (a spec's own trigger on
 *  her job's row): a run Assign's market of the day may not offer (tests/jobs.closedSea.spec.ts: Torshavn, whose course crosses Iceland).
 *  `hold`: every company's ship is founded LADEN (tests/hq.fleetSheet.spec.ts): 20 baltic-amber bought at 500, 10 black-coral that cost
 *  nothing (not bought) and 10 burma-rubies of unknown cost: three goods Lisbon trades, little of her hold.
 *  `veteran`: every job of the Land asks level 1 and Woodcutting is lit, so a fresh company is offered what a company of high levels
 *  is: the party's whole list (tests/hq.partyList.spec.ts, owner row 407). */
export const corpWorld = ({ courses = false, home = false, near = false, nearLow = false, slow = 0, wreck = false, settings = false, rounds = false, clear = false, veteran = false, sellAt = '', sellGood = 'silk-cloth', hold = false }: { hold?: boolean; courses?: boolean; home?: boolean; near?: boolean; nearLow?: boolean; slow?: number; wreck?: boolean; settings?: boolean; rounds?: boolean; clear?: boolean; veteran?: boolean; sellAt?: string; sellGood?: string } = {}) =>
  patchedWorldImage(`hq-corp${courses ? '-courses' : ''}${home ? '-home' : ''}${near ? '-near' : ''}${nearLow ? '-low' : ''}${slow ? `-slow${slow}` : ''}${wreck ? '-wreck' : ''}${settings ? '-settings' : ''}${rounds ? '-rounds' : ''}${clear ? '-clear' : ''}${veteran ? '-veteran' : ''}${sellAt ? `-sell-${sellGood}-${sellAt}` : ''}${hold ? '-hold' : ''}`, async (pg) => {
    if (hold)
      await pg.exec(`
        create function public.spec_laden() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
        begin
          if exists (select 1 from public.players p where p.id = new.player_id and not p.is_npc) then
            new.cargo := '{"baltic-amber": 20, "black-coral": 10, "burma-rubies": 10}'::jsonb;
            new.cargo_basis := '{"baltic-amber": 500, "black-coral": 0}'::jsonb;
          end if;
          return new;
        end $f$;
        create trigger spec_laden before insert on public.ships for each row execute function public.spec_laden();`)

    // (0500: her job then WAITS for her repair. A tab has no cron, so the yard's work done is followed by the jobs' tick, as the next
    // two minutes would: the trigger at the foot of this world.)
    // `wreck`: her flagship is a wreck by the time her FIRST JOB is planned (her hull put at nought as the job's row is written, once, in the
    // assign's own call, so it stands): the plan finds her not fit to sail and her job waits on E_FLAGSHIP_DISABLED (0500): prod's case of
    // 24 Nov, without a fight. (Until 0555 the wreck was made as the run's first SAIL order was written. A run that bought and whose SAIL is
    // refused is now taken back whole by the door, cmd.issue_lines, and a wreck made inside that run was taken back with it: no wreck at all.
    // A flagship lost between a plan and its open is proofs 242 LD_WHOLE and 268.)
    if (wreck)
      await pg.exec(`
        create sequence public.spec_wrecks;
        create function public.spec_wreck_once() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
        begin
          if nextval('public.spec_wrecks') = 1 then
            update public.ships set durability = 0 where fleet_id = new.fleet_id and is_flagship;
          end if;
          return null;
        end $f$;
        create trigger spec_wreck_once after insert on public.fleet_jobs for each row execute function public.spec_wreck_once();`)
    // `slow`: world.actions' first `slow` answers are its last resort, closed E_SLOW (the read took too long), and every later one is the
    // real read: the real function is kept under another name and a spec's own door counts its calls.
    if (slow)
      await pg.exec(`
        alter function world.actions(text) rename to actions_real;
        create sequence public.spec_slow_asks;
        create function world.actions(p_worker text) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $f$
        begin
          if nextval('public.spec_slow_asks') <= ${slow} then
            return jsonb_build_object('company', true, 'worker', p_worker, 'kind', 'fleet', 'now', now(), 'ask_s', 300, 'options', '[]'::jsonb, 'cut', false,
                                      'closed', jsonb_build_object('code', 'E_SLOW', 'sentence', 'the quotes are slow just now: ask again in a moment'), 'ms', 5000);
          end if;
          return world.actions_real(p_worker);
        end $f$;
        revoke all on function world.actions(text) from public, anon;
        grant execute on function world.actions(text) to authenticated;`)
    // `settings`: 0516's switch lit (a world without it has no such row); a job that stops over 31 % finds her hull halved; and her jobs
    // are asked again when a repair is over, seconds here (the server's tick runs every 2 minutes; a tab has no cron)
    if (sellAt)
      await pg.exec(`
        create function public.spec_sell_at() returns trigger language plpgsql as $f$
        begin
          if new.kind = 'fixed' then new.params := new.params || jsonb_build_object('good', '${sellGood}', 'sell', '${sellAt}'); end if;
          return new;
        end $f$;
        create trigger aa_spec_sell_at before insert or update of params on public.fleet_jobs for each row execute function public.spec_sell_at();`)
    if (settings)
      await pg.exec(`
        create function public.spec_halve_hull() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
        begin
          if new.params->>'stop_damage' = '31' then
            update public.ships s set durability = (select sb.durability from public.ship_base(s.id) sb) * 0.5 where s.fleet_id = new.fleet_id;
          end if;
          return new;
        end $f$;
        create trigger spec_halve_hull before insert or update of since on public.fleet_jobs for each row execute function public.spec_halve_hull();
        create function public.spec_tick_on_repair() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
        begin
          call public.tick_fleet_jobs(false);
          return null;
        end $f$;
        create trigger spec_tick_on_repair after update of status on public.fleets for each row
          when (old.status = 'REPAIRING' and new.status = 'DOCKED') execute function public.spec_tick_on_repair();
        update public.world_config set value = '0.01'::jsonb where key = 'repair_sim_hours_per_pct';`)
    // `rounds`: 0518 to 0535 lit (a world without them has no such rows); every ship founded is an armed xebec, manned and stored; a run was sent 25
    // minutes ago (two rounds of ten done, one of fifteen); every round of an expedition finds an uncommon artifact; Lisbon's purse is full
    if (rounds)
      await pg.exec(`
        create function public.spec_armed() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
        begin
          select c.id, c.crew_required + 20, c.durability into new.class_id, new.crew, new.durability from public.ship_classes c where c.code = 'xebec';
          new.food_t := 40; new.water_t := 60;
          new.cargo := '{"gunpowder": 30, "shot-and-ball": 30}'::jsonb;
          return new;
        end $f$;
        create trigger spec_armed before insert on public.ships for each row execute function public.spec_armed();
        create function public.spec_sent_before() returns trigger language plpgsql as $f$
        begin
          new.sent_at := new.sent_at - interval '25 minutes'; new.stop_at := new.stop_at - interval '25 minutes';
          return new;
        end $f$;
        create trigger spec_sent_before before insert on public.round_runs for each row execute function public.spec_sent_before();
        create function public.spec_tick_docked() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
        begin
          call public.tick_fleet_jobs(false);
          return null;
        end $f$;
        create trigger spec_tick_docked after update of status on public.fleets for each row
          when (old.status = 'REPAIRING' and new.status = 'DOCKED') execute function public.spec_tick_docked();
        update public.world_config set value = '0.01'::jsonb where key = 'repair_sim_hours_per_pct';
        update public.world_config set value = '[{"tier": "uncommon", "pct": 100, "gold": 400, "rp": 15}]'::jsonb where key = 'artifact_tiers';
        insert into public.port_treasury (port_id, ducats) select p.id, 50000000 from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do update set ducats = 50000000;`)
    const keys = [...(rounds ? ['rounds_enabled', 'ammo_enabled', 'combat_rounds_enabled', 'expedition_rounds_enabled', 'wrecks_yield_enabled', 'artifacts_enabled', 'city_treasury_enabled', 'reputation_on', 'ship_stores_separate'] : []), ...(settings ? ['passive_settings_enabled', 'jobs_wait_enabled'] : []), ...LIT, ...(courses ? ['sea_courses_enabled'] : []), ...(home ? ['assign_home_enabled'] : []), ...(near ? ['jobs_wait_enabled', 'near_round_enabled'] : [])]
    if (nearLow)
      await pg.exec(`
        create function public.spec_near_low() returns trigger language plpgsql as $f$
        begin
          if new.params ? 'within' then new.params := new.params || jsonb_build_object('within', 1); end if;
          return new;
        end $f$;
        create trigger spec_near_low before insert or update of params on public.fleet_jobs
          for each row execute function public.spec_near_low();`)
    await pg.exec(`update public.world_config set value = 'true'::jsonb where key in (${keys.map((k) => `'${k}'`).join(', ')})`)
    await pg.exec(`update public.world_config set value = 'false'::jsonb where key = 'sea_conditions_bite'`)
    // `clear`: NO WEATHER (hazard_p_max 0), for a spec that waits a voyage out by the wall clock: a storm is 36 hours at sea (675 real seconds)
    // and a calm 1 to 4 days (450 to 1,800 s). Lisbon to Setubal is under a minute; 13 of 1,500 sails there met one (main, 2026-11-25)
    if (clear) await pg.exec(`update public.world_config set value = '0'::jsonb where key = 'hazard_p_max'`)
    if (veteran)
      await pg.exec(`
        update public.land_actions set level = 1;
        update public.world_config set value = 'true'::jsonb where key = 'land_wood_enabled';`)
    await pg.exec(`
      create function public.spec_tick_fleet_jobs() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
      begin
        if pg_trigger_depth() = 1 then call public.tick_fleet_jobs(false); end if;
        return null;
      end $f$;
      create trigger spec_tick_fleet_jobs after insert or update of since on public.fleet_jobs
        for each statement execute function public.spec_tick_fleet_jobs();`)
    if (wreck)
      await pg.exec(`
        -- the yard works for seconds here, not minutes (nothing of it is asserted)
        update public.world_config set value = '0.04'::jsonb where key = 'repair_sim_hours_per_pct';
        create function public.spec_tick_repaired() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
        begin
          if old.status = 'REPAIRING' and new.status = 'DOCKED' then
            call public.tick_fleet_jobs(false);
          end if;
          return null;
        end $f$;
        create constraint trigger spec_tick_repaired after update of status on public.fleets deferrable initially deferred
          for each row execute function public.spec_tick_repaired();`)
  })

/**
 * ASSIGN'S RUNS, SHOWN (#875 folds a run that loses under "Show losses · n"; on a world's clock where no run pays the sheet lists none
 * and says "No run pays now"). Waits for a run or the fold, opens the fold when no run is listed, then holds a run visible. One helper
 * for every drive that presses a run (main's reds of 2026-11-30: hq.corp, passive.settings, hq.join). Returns how many times it pressed
 * Try again.
 */
export async function assignRunsShown(sheet: Locator, message = 'a run on Assign', timeout = 180_000, runsOf?: Locator, retrySlow = true): Promise<number> {
  const runs = runsOf ?? sheet.getByTestId('corp-assign-run')
  const losses = sheet.getByTestId('corp-assign-losses')
  // A SLOW READ (E_SLOW) says so and offers Try again: a busy runner's quote can take that long (#883's run, 2026-11-30). `retrySlow` false:
  // a drive that counts its own presses of Try again (hq.join's slow read) presses it itself, so the helper never does.
  // ONLY A TRY AGAIN THAT CAN BE PRESSED COUNTS (2026-12-07): once pressed it stands disabled until its answer lands, and when that answer
  // is the list the button is gone; a wait for "the button, then enabled" sat out its whole minute on a list that already stood.
  const retry = sheet.locator('[data-testid="corp-assign-retry"]:enabled')
  const shown = retrySlow ? runs.first().or(losses).first().or(retry).first() : runs.first().or(losses).first()
  let presses = 0
  for (;;) {
    await expect(shown, message).toBeVisible({ timeout })
    if (!retrySlow || (await runs.count()) > 0 || (await losses.count()) > 0) break
    if (presses >= 3) throw new Error(`${message}: the read stayed slow after ${presses} presses of Try again`)
    // (the list may land between the read above and this press: the press then finds no button, and the next turn finds the list)
    if (await retry.click({ timeout: 5_000 }).then(() => true, () => false)) presses++
  }
  if ((await runs.count()) === 0) await losses.click()
  await expect(runs.first(), message).toBeVisible({ timeout: 60_000 })
  return presses
}
