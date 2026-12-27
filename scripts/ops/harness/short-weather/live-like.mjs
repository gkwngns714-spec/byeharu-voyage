// live-like.mjs: 0602 applied over a world as untidy as production (LOCAL PGlite only; not in CI). Usage: node ... [file.sql]
// The chain's world is tidy: no switch lit, nobody at sea. Production has the switches lit, companies and merchants under way, days
// already settled with weather on them, and a sea whose danger has moved. 0599's own test failed there on 2026-12-26 because it held
// only on a tidy world (the idea is scripts/ops/harness/news-ahead/live-like.mjs). Here: the switches production has lit, a company
// with a voyage under way that already carries a recorded delay, a second company still in port, and whatever merchants the world
// founds; then the file runs, and its own test must pass.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { MIGRATIONS_DIR, PREFIX_CACHE_DIR, migrationFiles, preambleVariant } from '../../../db/apply-chain.mjs'
import { applyWithPrefixCache } from '../../../db/prefix-cache.mjs'
const names = await migrationFiles()
const mine = names.find((n) => n.startsWith('20260818000602'))
const files = []
for (const name of names) if (name < '20260818000602') files.push({ name, sql: await readFile(path.join(MIGRATIONS_DIR, name), 'utf8') })
const { db } = await applyWithPrefixCache({ variant: await preambleVariant(), files, cacheDir: PREFIX_CACHE_DIR, log: () => {}, snapshots: false })
await db.exec(`
  update public.world_config set value = 'true'::jsonb
   where key in ('week_prices_enabled', 'seen_prices_enabled', 'price_fall_enabled', 'fleet_jobs_enabled', 'first_cargo_enabled', 'starter_fleet_enabled',
                 'city_treasury_enabled', 'economy_closed', 'sea_choices_enabled', 'sea_orders_enabled', 'happenings_bite', 'world_events_enabled',
                 'raid_orders_enabled', 'goods_mastery_enabled', 'hold_requests_enabled', 'houses_board_enabled', 'skills_bite', 'sea_conditions_bite');
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 5000000;
  update public.seas set piracy_index = least(0.9, piracy_index * 1.7) where code in ('NOR', 'MED', 'BAY');
`)
const one = async (sql, p) => (await db.query(sql, p)).rows[0]
// a company under way from Lisbon, her first day already settled with a calm of 60 hours on it (as the old rule recorded it)
const a = (await one(`select public.new_house('00000000-0602-4000-8000-00000000aaa1'::uuid, 'Casa Viva', 'PRT') as id`)).id
const fa = (await one(`select id from public.fleets where player_id = $1`, [a])).id
const far = (await one(`select r.port_id as id from voyage.reach_from((select id from public.ports where code = 'LIS')) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
                         where r.nm between 700 and 1100 and public.sea_course((select id from public.ports where code = 'LIS'), r.port_id) is not null order by r.nm limit 1`)).id
await db.query(`update public.ships set water_t = 500, food_t = 500 where fleet_id = $1`, [fa])
const v = (await one(`select voyage.depart($1::uuid, voyage.segments_from_course(public.sea_course((select id from public.ports where code = 'LIS'), $2::uuid)),
                                        (select id from public.ports where code = 'LIS'), $2::uuid, now() - interval '10 minutes') as v`, [fa, far])).v
await db.query(`insert into public.voyage_events (voyage_id, day_index, kind, payload, resolved_at)
                values ($1, 1, 'CALM', '{"delay_hours": 60}'::jsonb, now() - interval '2 minutes')`, [v]).catch((e) => console.log('planted day:', e.message.slice(0, 200)))
await db.query(`update public.voyages set last_settled_day = 1 where id = $1`, [v]).catch(() => {})
await db.query(`select voyage.recompute_eta($1::uuid)`, [v]).catch((e) => console.log('eta:', e.message.slice(0, 160)))
const before = await one(`select eta, delay_hours, status from public.voyages where id = $1`, [v])
// a second company in port, with the names and the sign-ins of a real one
await db.query(`select public.new_house('00000000-0602-4000-8000-00000000aaa2'::uuid, 'Casa Quieta', 'ESP', 'SVQ')`).catch((e) => console.log('second house:', e.message.slice(0, 160)))
const sql = (await readFile(process.argv[2] ?? path.join(MIGRATIONS_DIR, mine), 'utf8')).replaceAll('\r', '')
let red = null
const said = []
const t0 = Date.now()
try { await db.exec(sql, { onNotice: (n) => said.push(n.message) }) } catch (e) { red = e.message }
const ms = Date.now() - t0
console.log(`the file took ${ms} ms here (production runs it about 20 times slower; its own budget is 45 s): ${(said.find((m) => m.includes('self-assert ok')) ?? '').slice(-160)}`)
const after = await one(`select eta, delay_hours, status, (select count(*)::int from public.fleets f join public.players p on p.id = f.player_id where p.is_npc and f.status = 'SAILING') as merchants_at_sea,
                                (select voyage.arrival_at($1::uuid, now() + interval '900 days')) as lands from public.voyages where id = $1`, [v]).catch((e) => ({ err: e.message }))
console.log(`0602: ${red ? 'RED ' + red.slice(0, 400) : 'applied, its self-test passed'}`)
console.log(`her voyage under way: before ${JSON.stringify(before)}; after ${JSON.stringify(after)}`)
if (!red && after.eta && (String(after.eta) !== String(before.eta) || String(after.delay_hours) !== String(before.delay_hours))) { console.log('RED: the voyage under way moved at the push'); red = 'moved' }
await db.close()
process.exit(red ? 1 : 0)
