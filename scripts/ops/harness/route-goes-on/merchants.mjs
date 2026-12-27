// merchants.mjs: DOES 0603 COST THE MERCHANTS' TICK ANYTHING? (LOCAL PGlite only; not in CI). node scripts/ops/harness/route-goes-on/merchants.mjs
// The chain up to 0602; 120 merchants put to sea by the world's own switch, then five times every voyage brought to its end and the
// arrivals tick run (they arrive, sell, buy and sail): before 0603 and after it, each run taken back, so both start from the same world.
// Counted by postgres (track_functions): the calls of the measure, the quote, the buy, the sale and the release. Then one Max for every
// good a new company can buy at Lisbon, on four purses, by the body before and the body after, for the SAME company: quotes and units.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { MIGRATIONS_DIR, PREFIX_CACHE_DIR, migrationFiles, preambleVariant } from '../../../db/apply-chain.mjs'
import { applyWithPrefixCache } from '../../../db/prefix-cache.mjs'

const names = await migrationFiles()
const mine = names.find((n) => n.startsWith('20260818000603'))
const files = []
for (const name of names) if (name < mine) files.push({ name, sql: await readFile(path.join(MIGRATIONS_DIR, name), 'utf8') })
const { db } = await applyWithPrefixCache({ variant: await preambleVariant(), files, cacheDir: PREFIX_CACHE_DIR, log: () => {}, snapshots: false })
const one = async (sql, p) => (await db.query(sql, p)).rows[0]
await db.exec(`set track_functions = 'all';
  update public.world_config set value = 'true'::jsonb where key in ('standing_routes_enabled', 'city_treasury_enabled', 'economy_closed', 'price_fall_enabled');
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 5000000;
  update public.world_config set value = to_jsonb(120) where key = 'npc_fleet_max';`)
const WATCH = ['fleet_buy_capacity', 'buy_fit', 'quote_priced', 'do_buy', 'do_sell', 'release_failed', 'advance']
const counts = async () => Object.fromEntries((await db.query(`select funcname f, sum(calls)::int n from pg_stat_xact_user_functions where funcname = any($1) group by 1`, [WATCH])).rows.map((r) => [r.f, r.n]))
const merchants = async (label) => {
  await db.exec('begin')
  await db.query('select setseed(0.603)')
  const t0 = Date.now()
  await db.query('select public.npc_traders_switch(true)')
  await db.exec(`update public.standing_routes sr set laps_per_game_day = 0, hold_until = null from public.players p where p.id = sr.player_id and p.is_npc;
    update public.world_config set value = to_jsonb(0) where key in ('route_rest_voyage_days', 'port_prep_seconds')`)
  for (let i = 0; i < 5; i++) {
    await db.exec(`update public.voyages v set departed_at = v.departed_at - (v.eta - now()) - interval '1 minute', eta = now() - interval '1 minute'
                     from public.fleets f join public.players p on p.id = f.player_id and p.is_npc where v.fleet_id = f.id and v.status = 'SAILING'`)
    await db.query('select public.tick_arrivals(now())')
  }
  const ms = Date.now() - t0
  const o = await one(`select count(*)::int n, count(*) filter (where o.verb = 'BUY' and o.status = 'done')::int buys, count(*) filter (where o.status = 'failed')::int failed,
                              count(*) filter (where o.plan_id is not null)::int planned, count(*) filter (where o.raw_text ~ '^BUY \\S+ (ALL|UPTO)')::int uncounted,
                              count(distinct o.fleet_id)::int fleets from public.orders o join public.players p on p.id = o.player_id and p.is_npc`)
  const ev = await one(`select count(*)::int n from public.events where kind in ('NOT_SOLD', 'NOT_BOUGHT', 'PLAN_STOPPED')`)
  console.log(`${label}: ${ms} ms · merchant orders ${JSON.stringify(o)} · new events ${ev.n} · calls ${JSON.stringify(await counts())}`)
  await db.exec('rollback')
}
const old = (await one(`select replace(pg_get_functiondef('public.fleet_buy_capacity(uuid,uuid)'::regprocedure), chr(13), '') d`)).d
const max = async () => {
  await db.exec('begin')
  await db.exec(old.replace('FUNCTION public.fleet_buy_capacity(', 'FUNCTION public.cap_before('))
  await db.query(`select public.new_house('00000000-0603-4000-8000-0000000009a1'::uuid, 'Casa da Medida', 'PRT', 'LIS')`)
  for (const purse of [1000, 5000, 30486, 1000000]) {
    await db.query(`update public.players set ducats = $1 where company_name = 'Casa da Medida'`, [purse])
    for (const fn of ['cap_before', 'fleet_buy_capacity']) {
      const before = (await counts()).quote_priced ?? 0
      const r = await one(`select count(*)::int goods, sum((c.j ->> 'max_qty')::numeric)::int units
                             from public.fleets f join public.players p on p.id = f.player_id and p.company_name = 'Casa da Medida'
                             join public.port_goods pg on pg.port_id = f.port_id and public.port_offers(pg.port_id, pg.good_id)
                            cross join lateral (select public.${fn}(f.id, pg.good_id) as j) c`)
      console.log(`Max, purse ${purse}, ${fn === 'cap_before' ? 'the body before' : 'the body after '}: ${r.goods} goods, ${r.units} units in all, ${((await counts()).quote_priced ?? 0) - before} quotes`)
    }
  }
  const fewer = await one(`select count(*)::int n from public.fleets f join public.players p on p.id = f.player_id and p.company_name = 'Casa da Medida'
                             join public.port_goods pg on pg.port_id = f.port_id and public.port_offers(pg.port_id, pg.good_id)
                            where (public.fleet_buy_capacity(f.id, pg.good_id) ->> 'max_qty')::numeric < (public.cap_before(f.id, pg.good_id) ->> 'max_qty')::numeric`)
  console.log(`goods with fewer than before: ${fewer.n}`)
  await db.exec('rollback')
}
for (let i = 1; i <= 3; i++) await merchants(`before 0603, run ${i}`)
await db.exec((await readFile(path.join(MIGRATIONS_DIR, mine), 'utf8')).replaceAll('\r', ''))
for (let i = 1; i <= 3; i++) await merchants(`after 0603, run ${i}`)
await max()
await db.close()
process.exit(0)
