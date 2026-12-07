import { test, expect } from '@playwright/test'
import { raidEndOf } from '../src/live/raidEndOf'
import { seaChoiceOf } from '../src/live/seaChoiceOf'
import type { LedgerEvent } from '../src/lib/rpc'

// 0554 (owner row 402): what the arrival card reads off the server's events. PURE: no page.

const ev = (kind: string, payload: Record<string, unknown>): LedgerEvent => ({ id: `e-${kind}`, kind, payload }) as unknown as LedgerEvent

test('a SEA_CHOICE answered by her standing answer is read as by order; a default and a pick as before', () => {
  expect(seaChoiceOf(ev('SEA_CHOICE', { kind: 'storm', option: 'shelter', good: true, amount: -1250, by: 'order', fleet: 'Gaivota' }))).toMatchObject({
    kind: 'storm', option: 'shelter', amount: -1250, by: 'order', fleet: 'Gaivota',
  })
  expect(seaChoiceOf(ev('SEA_CHOICE', { kind: 'wreck', option: 'pass', good: true, amount: 0, by: 'default' }))?.by).toBe('default')
  expect(seaChoiceOf(ev('SEA_CHOICE', { kind: 'sail', option: 'hail', good: false, amount: -600, by: 'you' }))?.by).toBe('you')
})

test('a raid on her fleet is read off her BATTLE_REPORT; a battle she started, or no fight, is not a raid line', () => {
  expect(raidEndOf(ev('BATTLE_REPORT', { raid: true, outcome: 'RANSOM', lost: 1200, fleet: 'Gaivota', battle_id: 'b1' }))).toEqual({
    id: 'e-BATTLE_REPORT', battle: 'b1', fleet: 'Gaivota', outcome: 'RANSOM', lost: 1200,
  })
  expect(raidEndOf(ev('BATTLE_REPORT', { raid: true, outcome: 'DRIVEN_OFF', lost: 0, fleet: 'Gaivota' }))?.lost).toBe(0)
  expect(raidEndOf(ev('BATTLE_REPORT', { outcome: 'RANSOM', loot: 500 }))).toBeNull()
  expect(raidEndOf(ev('BATTLE_REPORT', { raid: true, outcome: 'NO_FIGHT', lost: 0 }))).toBeNull()
  expect(raidEndOf(ev('VOYAGE_REPORT', { raid: true, outcome: 'RANSOM' }))).toBeNull()
})
