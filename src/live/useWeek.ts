import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { formatRealShort, instantMs } from '../lib/format'
import { worldPortPrices, worldWeekNews, worldWeekPrices, type NewsItem, type PortPrices, type WeekPrices } from '../lib/rpc'
import { SESSION_MS } from '../store/resourceCache'
import { useServedRead } from './useServedRead'
import { useWorld } from './worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HER WEEK (owner row 411; docs/design/week-route-2026-12-08/PLAN.md): the served week and the plans she made for it
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
//   useWeek()           world.week_prices (0572): the week (Monday 00:00 Korean time), the next turn, whether prices turn weekly (`on`),
//                       and her ledger by fleet this week and last (`earned`, `last`). Asked on the world's beat, and again when
//                       one of her fleets acts (a new version).
//   usePortPrices(id)   world.port_prices (0572): one city's prices she knows, live in her light or as her fleets last saw them.
//   useWeekPlans        THE PLANS SHE SENT, one a fleet, kept on this device (decided by default: the planned figure is her own arithmetic
//                       at seen prices, not a server fact): the week it was made for, its stops, what it planned. The card reads it to
//                       say planned against earned, and last week's plan for the week-end card.

/** Her week, as served; null until it answers (or with no company). */
export function useWeek(): WeekPrices | null {
  const company = useWorld((s) => s.player?.id ?? null)
  // her fleets' versions are part of the question: a fleet that trades moves her ledger, and Earned is asked again at once
  const versions = useWorld((s) => s.fleets.map((f) => `${f.id}.${f.version}`).join(','))
  const { view } = useServedRead<WeekPrices>(company, () => worldWeekPrices(), {
    name: 'worldWeekPrices',
    question: company === null ? null : `${company}:${versions}`,
  })
  return view ?? null
}

/** THE ONE WEEK CLOCK (UX plan 2026-12-15, slice B7: "One clock"): the real time left to the week's turn, on the caller's clock
 *  (the shell's `nowMs`, the server's time), in the one duration text ("5d 13h"). The top bar and HQ's "This week" paper both print
 *  this, so they cannot disagree. Null until the week is served, and with no company. The week is served whether or not the
 *  weekly prices are lit (0572): her Earned turns over on Monday either way. */
export function useWeekLeft(nowMs: number): string | null {
  const week = useWeek()
  const next = instantMs(week?.next)
  return next !== null ? formatRealShort(next - nowMs) : null
}

const NO_NEWS: readonly NewsItem[] = []

/** THE WEEK'S NEWS (world.week_news, 0576): the weekly turn's own lines, at most two, empty dark or before the second list. Asked once, and
 *  again when the week turns (the trigger is this week's start), never on the beat. */
export function useWeekNews(): readonly NewsItem[] {
  const company = useWorld((s) => s.player?.id ?? null)
  const week = useWeek()?.week ?? null
  const { view } = useServedRead<{ items: NewsItem[] }>(company, () => worldWeekNews(), {
    name: 'worldWeekNews',
    trigger: instantMs(week) ?? 0,
    freshMs: SESSION_MS,
    keep: true,
  })
  return view?.items ?? NO_NEWS
}

/** The week's news lines at one city (by its port code; null: all of them). */
export function useWeekNewsAt(port: string | null): readonly NewsItem[] {
  const portById = useWorld((s) => s.portById)
  return useWeekNews().filter((i) => port === null || (i.port_id !== null && portById[i.port_id]?.code === port))
}

/** One city's prices she knows (by its port id); null until it answers, with no city, or dark (seen prices off: `{on: false}`). */
export function usePortPrices(portId: string | null): PortPrices | null {
  const { view } = useServedRead<PortPrices>(portId, () => worldPortPrices(portId ?? ''), { name: 'worldPortPrices' })
  return portId ? (view ?? null) : null
}

/** A plan she sent for one fleet. */
export interface SentPlan {
  fleet: string
  /** The week it was made in (world.week_prices `week`). */
  week: string
  /** When it was sent (ISO). */
  at: string
  /** The kept stops, port CODES, in order. */
  stops: string[]
  /** Her plan's profit at the prices she knew (domain/route `planFigures`). */
  planned: number
}

interface WeekPlans {
  plans: Record<string, SentPlan>
  /** The plan she sent before this one, for the week-end card (the last week's, once a new week's is sent). */
  before: Record<string, SentPlan>
  save: (p: SentPlan) => void
}

export const useWeekPlans = create<WeekPlans>()(
  persist(
    (set) => ({
      plans: {},
      before: {},
      save: (p) =>
        set((s) => {
          const was = s.plans[p.fleet]
          const before = was && was.week !== p.week ? { ...s.before, [p.fleet]: was } : s.before
          return { plans: { ...s.plans, [p.fleet]: p }, before }
        }),
    }),
    {
      name: 'byeharu-voyage.week-plans.v1',
      storage: createJSONStorage(() => {
        try {
          return localStorage
        } catch {
          return sessionStorage
        }
      }),
    },
  ),
)
