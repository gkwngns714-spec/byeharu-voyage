// live-like.mjs: 0599, 0600 and 0601 applied in order over a world as untidy as production (LOCAL PGlite only; not in CI).
//   node scripts/ops/harness/planned-net/live-like.mjs
// The chain's world is tidy. Production is not, and a self-test that leans on the tidy world refuses itself there (0599 did on
// 2026-12-26; 0600's sold 100 units at a fixed cost at whatever the row had been sold that week). Here, before the files run:
// every switch production has lit is lit; every harbour's list is thrown off its hidden price and every stock moved; every market
// row carries a week of heavy sales (the week's fall bites); the day's allowance is a twentieth; the cities' purses are thin; twelve
// hours of events of the old kind are named; and a standing Repeat job of the old shape (no units) exists. Each file must pass its
// own self-test; after 0601 the old job must still plan BUY ALL.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { MIGRATIONS_DIR, PREFIX_CACHE_DIR, migrationFiles, preambleVariant } from '../../../db/apply-chain.mjs'
import { applyWithPrefixCache } from '../../../db/prefix-cache.mjs'
const FIRST = '20260818000599'
const names = await migrationFiles()
const files = []
for (const name of names) if (name < FIRST) files.push({ name, sql: await readFile(path.join(MIGRATIONS_DIR, name), 'utf8') })
const { db } = await applyWithPrefixCache({ variant: await preambleVariant(), files, cacheDir: PREFIX_CACHE_DIR, log: () => {}, snapshots: false })
await db.exec(`
  update public.world_config set value = 'true'::jsonb
   where key in ('week_prices_enabled', 'world_events_enabled', 'city_treasury_enabled', 'economy_closed', 'map_squares_on', 'price_fall_enabled', 'city_wants',
                 'seen_prices_enabled', 'fleet_jobs_enabled', 'jobs_wait_enabled', 'run_guard_enabled', 'first_cargo_enabled', 'starter_fleet_enabled',
                 'goods_mastery_enabled', 'hold_requests_enabled', 'sea_choices_enabled', 'sea_orders_enabled', 'pirates_bite', 'premium_goods_enabled',
                 'passive_settings_enabled', 'houses_board_enabled', 'standing_routes_enabled');
  update public.world_config set value = to_jsonb(0.05) where key = 'daily_cap_fraction';
  insert into public.price_weeks (week_start, turned_at, ended_at, pairs, news)
    values (public.week_start(now()), public.week_start(now()), null, 1, '[]'::jsonb) on conflict (week_start) do nothing;
  update public.port_goods pg set list_mid = world.mid_price(pg.port_id, pg.good_id, pg.stock)
           / (0.80 + 0.70 * (('x' || substr(md5(pg.port_id::text || pg.good_id::text), 1, 8))::bit(32)::bigint / 4294967296.0));
  update public.port_goods pg set stock = greatest(1, round(pg.stock * (0.3 + 2 * (('x' || substr(md5(pg.good_id::text || pg.port_id::text), 1, 8))::bit(32)::bigint / 4294967296.0)))),
         week_sold = round(pg.stock_target * 3), week_sold_from = public.week_start(now());
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 5000000;
`)
for (let i = 0; i < 12; i++) await db.exec(`select public.tick_world_events(now() - interval '${12 - i} hours')`).catch((e) => console.log('tick:', e.message.slice(0, 160)))
// a Repeat job of the old shape, standing before the files (a company's fleet with a fixed job that names no units)
await db.exec(`
  do $j$
  declare v_p uuid; v_f uuid;
  begin
    v_p := public.new_house('00000000-0601-4000-8000-00000000eeee', 'Casa Antiga', 'PRT');
    select f.id into v_f from public.fleets f where f.player_id = v_p order by f.id limit 1;
    insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at)
    values (v_f, v_p, 'fixed', jsonb_build_object('good', (select g.code from public.goods g join public.port_goods pg on pg.good_id = g.id
                                                             join public.ports p on p.id = pg.port_id and p.code = 'LIS' where public.port_offers(p.id, g.id) order by g.code limit 1),
                                                   'buy', 'LIS', 'sell', 'SET', 'stops', '[]'::jsonb), now(), now())
    on conflict (fleet_id) do nothing;
  end $j$;`).catch((e) => { console.log('the old job could not be set:', e.message.slice(0, 400)); process.exit(1) })
// the cities' purses are thin when the files run (a founding in a closed economy is paid out of a purse: a probe must fill its own)
await db.exec('update public.port_treasury set ducats = 300')
let failed = false
for (const name of names.filter((n) => n >= FIRST)) {
  const sql = (await readFile(path.join(MIGRATIONS_DIR, name), 'utf8')).replaceAll('\r', '')
  let note = ''
  const t0 = Date.now()
  try {
    await db.exec(sql, { onNotice: (n) => { if (/self-assert ok/.test(n.message)) note = n.message.slice(0, 200) } })
    // production ran 0599's self-test about 20 times slower than this world: a file is wanted under about 1,000 ms here
    console.log(`${name.slice(10, 14)}: applied in ${Date.now() - t0} ms, its self-test passed. ${note}`)
  } catch (e) {
    failed = true
    console.log(`${name.slice(10, 14)}: RED ${e.message.slice(0, 600)}`)
    break
  }
}
if (!failed) {
  const r = await db.query(`select j.params, public.fleet_job_buy_line(j.fleet_id, j.params ->> 'good', j.params, null) as buy
                              from public.fleet_jobs j join public.players p on p.id = j.player_id where p.company_name = 'Casa Antiga'`)
  console.log(`the job that stood before the files: params ${JSON.stringify(r.rows[0]?.params)}; its buy line now: ${r.rows[0]?.buy}`)
  if (!/ ALL$/.test(r.rows[0]?.buy ?? '')) failed = true
}
await db.close()
process.exit(failed ? 1 : 0)
