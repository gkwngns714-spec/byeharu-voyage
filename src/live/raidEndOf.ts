import { num, str } from '../lib/json'
import type { LedgerEvent } from '../lib/rpc'

// 0554 (owner row 402: "the card on arrival says what happened"): A RAID ON HER FLEET as the arrival card reads it, off the raided
// company's own BATTLE_REPORT (public.raid_close, 0427: `raid` true, the server's `outcome` and the gold that left her purse, `lost`).
// Nothing is computed. Null for any other event, a battle she started, and a meeting with no fight.

export interface RaidEnd {
  id: string
  battle: string | null
  fleet: string | null
  /** EVADED, DRIVEN_OFF, RANSOM or PLUNDERED. */
  outcome: string
  /** The gold that left her purse. */
  lost: number
}

export function raidEndOf(e: LedgerEvent): RaidEnd | null {
  if (e.kind !== 'BATTLE_REPORT' || e.payload?.raid !== true) return null
  const outcome = str(e.payload, 'outcome')
  if (outcome !== 'EVADED' && outcome !== 'DRIVEN_OFF' && outcome !== 'RANSOM' && outcome !== 'PLUNDERED') return null
  return { id: e.id, battle: str(e.payload, 'battle_id'), fleet: str(e.payload, 'fleet'), outcome, lost: num(e.payload, 'lost') ?? 0 }
}
