import { useMemo, useState } from 'react'
import { formatRealShort, instantMs } from '../lib/format'
import { ok, worldPlanBuys, worldPortPrices, worldSaleTotals, worldWeekNews, worldWeekPrices, type FleetView, type NewsItem, type PlanBuy, type PlanStep, type PortPrices, type RpcResult, type SaleAsk, type SaleTotal, type SaleTotals, type WeekNews, type WeekPlan, type WeekPrices } from '../lib/rpc'
import { SESSION_MS } from '../store/resourceCache'
import { useServedRead } from './useServedRead'
import { useSettled } from './useSettled'
import { useWorld } from './worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HER WEEK (owner row 411; docs/design/week-route-2026-12-08/PLAN.md): the served week and the plans she made for it
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
//   useWeek()           world.week_prices (0572): the week (Monday 00:00 Korean time), the next turn, whether prices turn weekly (`on`),
//                       and her profit by fleet this week and last (`earned`, `last`; last week's is the kept week once it is closed).
//                       Asked on the world's beat, and again when one of her fleets acts (a new version) or a plan of hers is kept.
//   usePortPrices(id)   world.port_prices (0572): one city's prices she knows, live in her light or as her fleets last saw them.
//   THE PLANS SHE SENT  are the week's own (0584, UX plan 2026-12-15 step A1): `plans` and `last_plans` of the same read, one a fleet,
//                       kept on the server by `cmd.plan_week` (worldStore `planWeek`, pressed by the Send tray's Sail). The planned
//                       figure is still her own arithmetic at the prices she knew; the server keeps it. No device store: a second
//                       browser reads the same Planned, and "Last week" opens the same on any device.
//   weekResult()        ONE WEEK'S RESULT, a row a fleet (Earned beside Planned), for HQ's "Last week" tray and History's two periods.

/** Her week, as served; null until it answers (or with no company). */
export function useWeek(): WeekPrices | null {
  const company = useWorld((s) => s.player?.id ?? null)
  // her fleets' versions are part of the question: a fleet that trades moves her ledger, and Earned is asked again at once
  const versions = useWorld((s) => s.fleets.map((f) => `${f.id}.${f.version}`).join(','))
  // a plan of hers the server kept is part of the question too: Planned stands on HQ at once
  const plans = useWorld((s) => s.weekAsk)
  const { view } = useServedRead<WeekPrices>(company, () => worldWeekPrices(), {
    name: 'worldWeekPrices',
    question: company === null ? null : `${company}:${versions}:${plans}`,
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

/** After the hour a rumour is told, this long before it is asked for (the drift job writes it within its minute). */
const RUMOUR_GRACE_MS = 90_000

/** world.week_news, asked once, again when the list turns (the trigger is the turn's own instant, so the lines of a new week are asked
 *  for after the turn wrote them) and once more when Saturday's rumour is told (0599: `rumour_at`, the server's hour). Never on the beat. */
function useWeekNewsRead(): WeekNews | null {
  const company = useWorld((s) => s.player?.id ?? null)
  const week = useWeek()
  const beatAt = useWorld((s) => s.readAt) ?? 0
  const [toldAt, setToldAt] = useState<number | null>(null)
  const told = toldAt !== null && beatAt >= toldAt + RUMOUR_GRACE_MS
  const { view } = useServedRead<WeekNews>(company, () => worldWeekNews(), {
    name: 'worldWeekNews',
    trigger: (instantMs(week?.turned_at ?? week?.week) ?? 0) + (told ? 1 : 0),
    freshMs: SESSION_MS,
    keep: true,
  })
  // the served hour is kept as it arrives (state adjusted while rendering: no effect, no second pass on the glass)
  const servedAt = instantMs(view?.rumour_at)
  if (view && servedAt !== toldAt) setToldAt(servedAt)
  return view ?? null
}

/** THE WEEK'S NEWS (world.week_news, 0576): the weekly turn's own lines, at most two, empty dark or before the second list. */
export function useWeekNews(): readonly NewsItem[] {
  return useWeekNewsRead()?.items ?? NO_NEWS
}

/** The week's news lines at one city (by its port code; null: all of them). */
export function useWeekNewsAt(port: string | null): readonly NewsItem[] {
  const portById = useWorld((s) => s.portById)
  return useWeekNews().filter((i) => port === null || (i.port_id !== null && portById[i.port_id]?.code === port))
}

/** SATURDAY'S RUMOUR (0599): what the hidden market said on Saturday about next week's list, or, early in a week, how last week's
 *  rumours turned out. At most two, the server's own rows; empty until one is told. */
export function useWeekRumours(): readonly NewsItem[] {
  return useWeekNewsRead()?.rumours ?? NO_NEWS
}

/** WHAT THE WEEK TELLS AT ONE CITY (Trade's one line): the rumour about it first, then the turn's news of it. */
export function useWeekToldAt(port: string): readonly NewsItem[] {
  const portById = useWorld((s) => s.portById)
  const here = (i: NewsItem) => i.port_id !== null && portById[i.port_id]?.code === port
  const rumours = useWeekRumours()
  const news = useWeekNews()
  return useMemo(() => [...rumours.filter(here), ...news.filter(here)], [rumours, news, portById, port]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** One city's prices she knows (by its port id); null until it answers, with no city, or dark (seen prices off: `{on: false}`). */
export function usePortPrices(portId: string | null): PortPrices | null {
  const { view } = useServedRead<PortPrices>(portId, () => worldPortPrices(portId ?? ''), { name: 'worldPortPrices' })
  return portId ? (view ?? null) : null
}

/** WHAT HER PLANNED SALES PAY (world.sale_totals, 0589: the server's one rule; a city pays less for a good the more of it was sold there
 *  this week). One row an asked sale, in the asked order; null until it answers, with no sale planned, or dark (the tray then adds up
 *  the listed prices, as before). Asked again when her plan's sales change, never on a timer. `waiting`: these very sales are asked and
 *  not answered yet (a refusal is an answer): the figure added up without them is not Planned, and the tray does not show it as such. */
export function useSaleTotals(fleetId: string, sales: readonly SaleAsk[]): { sales: readonly SaleTotal[] | null; waiting: boolean } {
  const question = sales.length > 0 ? JSON.stringify(sales) : null
  const { view, loading } = useServedRead(question === null ? null : fleetId, () => worldSaleTotals(fleetId, sales), { name: 'worldSaleTotals', question })
  return { sales: question !== null && view && view.on ? view.sales : null, waiting: question !== null && loading }
}

/** WHAT HER PLANNED BUYS WILL REALLY TAKE (world.plan_buys, 0603: the server's one measure of what fits, public.buy_fit). One row a buy
 *  step, in the asked order; null until it answers or with no buy asked. Asked again when her plan's steps change, never on a timer.
 *  `name`: two askers (the plan's own buys; the open stop's most) keep their answers apart. */
export function usePlanBuys(fleetId: string, steps: readonly PlanStep[], name = 'worldPlanBuys'): { buys: readonly PlanBuy[] | null; waiting: boolean } {
  const question = steps.some((s) => 'good' in s) ? JSON.stringify(steps) : null
  const { view, loading } = useServedRead(question === null ? null : fleetId, () => worldPlanBuys(fleetId, steps), { name, question })
  return { buys: question !== null && view ? view.buys : null, waiting: question !== null && loading }
}

/** The most sales one call of world.sale_totals reads (0589: "the first 24 are read"). */
const SALES_A_CALL = 24

/** The asked sales, 24 a call, answered as one list in the asked order. Dark, or a call refused: that answer alone. */
async function askLots(fleetId: string, sales: readonly SaleAsk[]): Promise<RpcResult<SaleTotals>> {
  const all: SaleTotal[] = []
  for (let i = 0; i < sales.length; i += SALES_A_CALL) {
    const r = await worldSaleTotals(fleetId, sales.slice(i, i + SALES_A_CALL))
    if (!r.ok || !r.value.on) return r
    all.push(...r.value.sales)
  }
  return ok<SaleTotals>({ on: true, sales: all })
}

/** WHAT A LOT WOULD BRING, WHERE SHE LOOKS (world.sale_totals, 0589; the Prices table's lot column and Trade's Sell at another city):
 *  the same server rule as `useSaleTotals`, for sales she has not planned: a good's lot at each city of a list, or her hold at one
 *  city. The server answers only what she may see (a city in her light: what the sale pays now; one her fleets saw: that price walked
 *  down the week's fall; else no figure). One row an asked sale, in the asked order; null until it answers, with nothing asked, or
 *  dark. ASKED ON DEMAND, NEVER ON A TIMER: once the asked sales have stood still, and again only when `stamp` moves (her fleet's
 *  version: a trade of hers landed). */
export function useLotSales(fleetId: string | null, sales: readonly SaleAsk[], stamp: number | null = null): readonly SaleTotal[] | null {
  const text = fleetId !== null && sales.length > 0 ? JSON.stringify(sales) : ''
  const settled = useSettled(text)
  const question = text !== '' && settled === text ? `${settled}:${stamp ?? '-'}` : null
  const { view } = useServedRead<SaleTotals>(text === '' ? null : fleetId, () => askLots(fleetId as string, JSON.parse(settled) as SaleAsk[]), {
    name: 'worldLotSales',
    question,
    trigger: 0,
    freshMs: 30_000,
  })
  // an answer for other sales than the ones now asked is not shown
  if (question === null || !view || !view.on || view.sales.length !== sales.length) return null
  return view.sales.every((s, i) => s.port === sales[i].port && s.good === sales[i].good && s.units === sales[i].units) ? view.sales : null
}

/** The two periods her week is told in: the one running and the one before it. */
export type WeekPeriod = 'this' | 'last'

/** One fleet's week: the plan she sent in it (none: no figure) against what she earned (as served; null until the week has answered). */
export interface WeekRow {
  fleet: FleetView
  plan: WeekPlan | null
  earned: number | null
}

/** ONE WEEK'S RESULT, a row a fleet of hers, from the one served week: HQ's rows and "Last week" tray and History's periods all print
 *  this, so they cannot disagree. A fleet with no sale in the week earned 0; one with no plan has no Planned. */
export function weekResult(week: WeekPrices | null, fleets: readonly FleetView[], period: WeekPeriod): WeekRow[] {
  const earned = period === 'this' ? week?.earned : week?.last
  const plans = period === 'this' ? week?.plans : week?.last_plans
  return fleets.map((fleet) => ({ fleet, plan: plans?.[fleet.id] ?? null, earned: earned ? (earned[fleet.id] ?? 0) : null }))
}

/** A week's Earned over all her fleets; null until the week has answered. */
export function weekSum(rows: readonly WeekRow[]): number | null {
  return rows.some((r) => r.earned === null) ? null : rows.reduce((n, r) => n + (r.earned ?? 0), 0)
}
