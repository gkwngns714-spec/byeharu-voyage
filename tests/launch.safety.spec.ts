import { test, expect } from '@playwright/test'
import { openLocalDb, type LocalDb } from '../src/lib/db/localDb'
import { loadChain } from '../src/lib/db/chainSource.node.mjs'
import { builtWorldImage } from './builtWorld.fixture'
import { clearBackend, cmdAttack, cmdPreviewAttack, createLocalBackend, setBackend, worldEarlySighting, worldFleets, worldMoneyFeed } from '../src/lib/rpc'
import { translate } from '../src/lib/i18n'

// ═════════════════════════════════════════════════════════════════
// THE LAUNCH'S SAFETY SEAMS (0586; the owner, 2026-12-21, launch decisions 6 and 7), through the client's one RPC layer on the built world.
// Proof 280 proves the server's rules. This proves what a signed-in client is served: her own coin and no other company's, one answer
// from the attack door for a ship she may not attack whether it exists or not, and the knob that makes every raid pass her by.
// ═════════════════════════════════════════════════════════════════

let db: LocalDb
let fleet: string
let other: string
let merchant: string
let mine: string

const OTHER = 'Vizinha Spec 0586'

test.beforeAll(async () => {
  test.setTimeout(360_000)
  db = await openLocalDb({ loadChain, loadImage: builtWorldImage, dataDir: 'memory://', log: () => {} })
  setBackend(createLocalBackend(db))
  // the local world's own company is the caller
  mine = await db.callAs<string>(`select p.company_name as result from public.players p where p.id = public.current_player_id()`)
  expect(mine, 'the built world has no company for the caller').toBeTruthy()
  // a second company of people, with a coin of her own in the book, and a coin of mine
  await db.callAs(`select public.new_house('00000000-0586-4000-8000-0000000000e2'::uuid, $1, 'PRT') is not null as result`, [OTHER])
  await db.callAs(
    `select public.credit(p.id, 'PROBE_SAFETY', -3, null) is null as result from public.players p where p.company_name = any($1::text[]) order by p.company_name`,
    [[OTHER, mine]],
  )
  other = await db.callAs<string>(`select f.id as result from public.fleets f join public.players p on p.id = f.player_id where p.company_name = $1 limit 1`, [OTHER])
  merchant = await db.callAs<string>(`select nf.fleet_id as result from public.npc_fleets nf order by nf.fleet_id limit 1`)
  const fleets = await worldFleets()
  expect(fleets.ok).toBe(true)
  if (!fleets.ok) return
  fleet = fleets.value[0].id
  await db.callAs(`with lit as (update public.world_config set value = 'true'::jsonb where key = 'attack_enabled' returning 1) select count(*)::int as result from lit`)
})

test.afterAll(async () => {
  clearBackend()
  await db?.close()
})

test('the money feed serves my own coin and no other company’s', async () => {
  const hers = await db.callAs<number>(
    `select count(*)::int as result from public.ledger l join public.players p on p.id = l.player_id where p.company_name = $1 and l.ducats_delta <> 0`,
    [OTHER],
  )
  expect(hers, 'the other company has no ledger row: the feed would be judged on nothing').toBeGreaterThan(0)
  const feed = await worldMoneyFeed(null, 200)
  expect(feed.ok, JSON.stringify(feed)).toBe(true)
  if (!feed.ok) return
  const companies = feed.value.moves.filter((m) => m.holder !== 'city')
  expect(companies.length, 'none of my own moves was served').toBeGreaterThan(0)
  expect(companies.filter((m) => !m.own), 'a move of another company was served').toEqual([])
  expect([...new Set(companies.map((m) => `${m.holder}: ${m.who}`))]).toEqual([`company: ${mine}`])
  expect(JSON.stringify(feed.value)).not.toContain(OTHER)
})

test('the attack door gives one answer for a ship I may not attack, whether it exists or not', async () => {
  const none = '00000000-0586-4000-8000-00000000dead'
  expect(merchant, 'no merchant in the built world').toBeTruthy()
  const answers: string[] = []
  for (const target of [none, other, fleet, merchant]) {
    for (const r of [await cmdPreviewAttack(fleet, target), await cmdAttack(fleet, target, null)]) {
      expect(r.ok, `target ${target} was not refused`).toBe(false)
      if (!r.ok) answers.push(`${r.refusal.code}: ${r.refusal.sentence}`)
    }
  }
  expect(answers).toHaveLength(8)
  expect(new Set(answers), answers.join(' | ')).toEqual(new Set([answers[0]]))
  expect(answers[0].startsWith('E_NOT_A_TARGET:')).toBe(true)
  expect(translate('en', 'codes.E_NOT_A_TARGET')).toBe('Cannot attack that ship.')
})

test('every raid passes a company by while the softening is lit, and never a merchant', async () => {
  expect(await db.callAs<number>(`select public.wc_num('raid_company_pass')::float8 as result`)).toBe(1)
  await db.callAs(`with lit as (update public.world_config set value = 'true'::jsonb where key = 'raids_softened_enabled' returning 1) select count(*)::int as result from lit`)
  const spared = await db.callAs<boolean>(
    `select bool_and(public.raid_spares(p.id, null, now(), c.coin)) as result
       from public.players p cross join (values (0::numeric), (0.5), (0.999999)) c(coin) where p.company_name = any($1::text[])`,
    [[OTHER, mine]],
  )
  expect(spared).toBe(true)
  const npc = await db.callAs<boolean>(`select public.raid_spares_fleet($1::uuid, gen_random_uuid(), now()) as result`, [merchant])
  expect(npc).toBe(false)
  // the third door: the early sighting (0477) does not ask that rule, so 0586 leaves its own switch dark and the client is told so
  expect(await db.callAs<boolean>(`select (public.wc('early_sighting_enabled') = 'false'::jsonb) as result`)).toBe(true)
  const sighting = await worldEarlySighting()
  expect(sighting.ok, JSON.stringify(sighting)).toBe(true)
  if (sighting.ok) expect(sighting.value.on).toBe(false)
})
