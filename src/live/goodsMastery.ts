import { useMemo } from 'react'
import { worldGoodsMastery, type GoodMastery, type GoodsMasteryView, type LedgerEvent, type MasterySale } from '../lib/rpc'
import { useServedRead } from './useServedRead'
import { useWorld } from './worldStore'
import { shown } from '../app/launchList'
import { formatPct } from '../lib/format'
import type { T } from '../lib/i18n'

// GOODS MASTERY (0479, roadmap 2026-11-23 slice 11; Melvor's mastery per item). Each good she sells has a ladder 1-10 the server keeps
// (public.goods_mastery): each level a slightly better sale price and a bigger day's allowance, which the server's own quotes already
// carry, so no figure here is worked out. The client draws the level: a ring per good on the logbook's Goods page, her specialty on
// You's plate, the good's name in gold at the top (the Trade desk's cards, the From here tiles, the arrival card's sale line), and a
// chip or a toast when a sale raises it. Dark the read is {on: false} and none of it is drawn.
//
// SHOWN AGAIN, SMALLER (the worthy plan 2026-12-27, slice 4 "Your goods"; app/launchList.ts `mastery`): the ring on a good's row on Trade
// and Cargo (MasteryMark.tsx), the line when a level is won (MasteryUp.tsx) and her specialty on Account. ONE DOOR: while `mastery` is
// hidden the read is not asked and a sale says no level, whatever other part is shown.

/** The newest sale she has (its instant): her ladder can only have moved when one lands. */
const lastSaleAt = (s: ReturnType<typeof useWorld.getState>): number =>
  s.events.reduce((m, e) => (e.kind === 'SOLD' ? Math.max(m, Date.parse(e.at) || 0) : m), 0)

/** The ONE mastery read (`world.goods_mastery()`), cached by name: every face shares it. Asked again only when a new sale of hers
 *  lands, never on the world's beat. */
export function useGoodsMastery() {
  const trigger = useWorld(lastSaleAt)
  return useServedRead<GoodsMasteryView>(shown('mastery') ? 'goods_mastery' : null, () => worldGoodsMastery(), { name: 'worldGoodsMastery', trigger, freshMs: 10 * 60_000 })
}

type Ready = Extract<GoodsMasteryView, { company: true }>

/** The served view when it is lit for her company, else null (dark, signed out, or not yet read). */
export function readyMastery(v: GoodsMasteryView | null): Ready | null {
  return v && v.on && v.company ? v : null
}

export interface MasteryLevels {
  /** Her mastery of a good by CODE, or null when she has not sold it (or the ladder is dark). */
  of: (code: string) => GoodMastery | null
  /** Whether a good stands at the top of its ladder: its name is drawn in gold. */
  mastered: (code: string) => boolean
  /** The ladder's top (10 as served), 0 while dark. */
  top: number
  /** Her specialty: her highest good, or null. */
  specialty: GoodMastery | null
  /** What a level gives her, as shares: on her sale price of the good, and on her day's limit of it at a city. The served steps (what
   *  ONE level adds: `price_step`, `cap_step`) times the level, which is the server's own rule (public.goods_mastery_bid and
   *  public.goods_mastery_cap, 0479). */
  gives: (level: number) => { price: number; cap: number }
}

const NONE: MasteryLevels = { of: () => null, mastered: () => false, top: 0, specialty: null, gives: () => ({ price: 0, cap: 0 }) }

/** Her ladder by good, from the one read. Dark: nothing is mastered and no level is known. */
export function useMasteryLevels(): MasteryLevels {
  const v = readyMastery(useGoodsMastery().view)
  return useMemo(() => {
    if (!v) return NONE
    const by = new Map(v.goods.map((g) => [g.good, g]))
    return {
      of: (code) => by.get(code) ?? null,
      mastered: (code) => (by.get(code)?.level ?? 0) >= v.top,
      top: v.top,
      specialty: v.specialty,
      gives: (level) => ({ price: level * v.price_step, cap: level * v.cap_step }),
    }
  }, [v])
}

/** A share as a percentage with one decimal only where it has one: "2%", "2.5%". */
const pct = (share: number) => formatPct(share, Math.abs(share * 100 - Math.round(share * 100)) < 1e-6 ? 0 : 1)

/** WHAT A LEVEL GIVES, in the game's words: "Sells up to +2.5%", "Day limit +25%". Each only where the server's step is above nothing. */
export function masteryGives(t: T, levels: MasteryLevels, level: number): string[] {
  const g = levels.gives(level)
  return [g.price > 0 ? t('mastery.sells', { pct: pct(g.price) }) : '', g.cap > 0 ? t('mastery.limit', { pct: pct(g.cap) }) : ''].filter((w) => w !== '')
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const num = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null)

/** THE FIRST LEVEL THAT IS TOLD. Level 1 is her first sale of a good, and every good has one: told, each first cargo of a new player
 *  would carry a line. The ring shows level 1; a line is for a level she worked for (100 units and over). */
const TOLD_FROM = 2

/** A SOLD event's mastery word (the level after the sale, and whether it rose to a level that is told), or null when it carries none
 *  (dark, a merchant). Hidden with its part (app/launchList.ts `mastery`): the arrival card and the reward strip then say none. */
export function saleMasteryOf(e: LedgerEvent): MasterySale | null {
  if (!shown('mastery')) return null
  if (e.kind !== 'SOLD' || !isObj(e.payload.mastery)) return null
  const m = e.payload.mastery
  const level = num(m.level)
  if (typeof m.good !== 'string' || m.good === '' || level === null) return null
  return {
    good: m.good,
    level,
    from: num(m.from) ?? 0,
    units: num(m.units) ?? 0,
    at: num(m.at),
    next: num(m.next),
    up: m.up === true && level >= TOLD_FROM,
  }
}
