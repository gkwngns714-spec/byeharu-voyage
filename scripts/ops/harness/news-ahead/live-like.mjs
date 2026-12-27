// live-like.mjs: 0599 applied over a world as untidy as production (LOCAL PGlite only; not in CI). Usage: node ... [file.sql]
// The chain's world is tidy: no harbour's hidden price stands off its list, no event runs, no switch is lit. Production has all three,
// and 0599's own test failed there on 2026-12-26. Here the lists of every harbour are thrown off, the week's list stands, the
// switches are lit and two events of the old kind are under way before the file runs.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { MIGRATIONS_DIR, PREFIX_CACHE_DIR, migrationFiles, preambleVariant } from '../../../db/apply-chain.mjs'
import { applyWithPrefixCache } from '../../../db/prefix-cache.mjs'
const names = await migrationFiles()
const mine = names.find((n) => n.startsWith('20260818000599'))
const files = []
for (const name of names) if (name < '20260818000599') files.push({ name, sql: await readFile(path.join(MIGRATIONS_DIR, name), 'utf8') })
const { db } = await applyWithPrefixCache({ variant: await preambleVariant(), files, cacheDir: PREFIX_CACHE_DIR, log: () => {}, snapshots: false })
await db.exec(`
  update public.world_config set value = 'true'::jsonb
   where key in ('week_prices_enabled', 'world_events_enabled', 'city_treasury_enabled', 'economy_closed', 'map_squares_on', 'price_fall_enabled', 'city_wants');
  insert into public.price_weeks (week_start, turned_at, ended_at, pairs, news)
    values (public.week_start(now()), public.week_start(now()), null, 1, '[]'::jsonb) on conflict (week_start) do nothing;
  update public.port_goods pg set list_mid = world.mid_price(pg.port_id, pg.good_id, pg.stock)
           / (0.80 + 0.70 * (('x' || substr(md5(pg.port_id::text || pg.good_id::text), 1, 8))::bit(32)::bigint / 4294967296.0));
  update public.port_goods pg set stock = greatest(1, round(pg.stock * (0.3 + 2 * (('x' || substr(md5(pg.good_id::text || pg.port_id::text), 1, 8))::bit(32)::bigint / 4294967296.0))));
`)
const events = await db.query("select count(*)::int n from pg_proc where proname = 'tick_world_events'")
if (events.rows[0].n) for (let i = 0; i < 12; i++) await db.exec(`select public.tick_world_events(now() - interval '${12 - i} hours')`).catch((e) => console.log('tick:', e.message.slice(0, 160)))
const cand = await db.query('select count(*)::int n from public.port_goods where list_mid > 0')
const sql = (await readFile(process.argv[2] ?? path.join(MIGRATIONS_DIR, mine), 'utf8')).replaceAll('\r', '')
let red = null
const t0 = Date.now()
try { await db.exec(sql) } catch (e) { red = e.message }
console.log(`${cand.rows[0].n} listed pairs thrown off; 0599: ${red ? 'RED ' + red.slice(0, 260) : 'applied, its self-test passed'}, ${Date.now() - t0} ms`)
await db.close()
process.exit(red ? 1 : 0)
