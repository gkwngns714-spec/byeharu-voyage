import { create } from 'zustand'
import type { BestSale } from '../lib/rpc'
import { shown, type LaunchPart } from './launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE ONE WAY TO OPEN AN HQ SHEET (2026-11-24, docs/design/simplify-2026-11-24.md S1)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, 2026-11-24: *"when i press HQ - city, a whole new tab shows up then i cannot go back to the previous page … i can make
// trade in HQ, or trade in trade tab. it routes to trade tab."* Every press on HQ (a door, a board card, a fleet row, the Market's
// Buy / Sell) opens its activity IN PLACE: a sheet over HQ (HqSheet.tsx) with a visible back; Esc and the browser's back close it
// (components/ui/useBackLayer.ts); HQ's scroll and its open plate stay as they were. Nothing on HQ navigates to another tab.
//
// `openHq` is the one door; `hqHref` the link another screen uses to land on HQ with a sheet open (HqSheet takes the ask out of
// the URL once, so the URL stays `/city`).

/** HQ's five places, the doors of its quay (features/city/CityScreen.tsx): each opens its fold directly under the picture. */
export type HqPlaceId = 'hall' | 'market' | 'production' | 'port' | 'inn'

export type HqAsk =
  /** One of HQ's doors (port CODE: HQ's city): the place's own face, folded under the picture (features/city/PlaceFace.tsx). */
  | { sheet: 'place'; place: HqPlaceId; port: string }
  /** The company's shares and the city halls it may invest in (features/command/invest/Invest.tsx). */
  | { sheet: 'invest' }
  /** The voyage log: her fleets' last stops, newest first, each with what was bought and sold there (features/command/report/Report.tsx). */
  | { sheet: 'report' }
  /** The records of the time away: every entry since she last pressed OK, with the sales as bars (app/AwayRecords.tsx): While away's Records.
   *  With `since` and `until` (instants in ms): the records of that window alone (0609: the While away card's own window). */
  | { sheet: 'away'; since?: number; until?: number }
  /** A city's building yard (port CODE), a hull's sheet open when one is named. */
  | { sheet: 'yard'; port: string; hull?: string }
  /** A city's Craft (its workstation): fittings made from trade goods, for her fleet lying there. */
  | { sheet: 'craft'; port: string }
  /** The Academy: the captain studies and their training queue (one served read, wherever she is). */
  | { sheet: 'academy' }
  /** A city's inn, for her fleet lying there. */
  | { sheet: 'inn'; port: string; fleet?: string }
  /** A city's market Requests, for her fleet lying there (its Fulfil). */
  | { sheet: 'requests'; port: string; fleet: string }
  /** THE trade sheet (features/command/buysell/TradePanel.tsx): one good at one city, Buy or Sell; with `best`, the board's best
   *  sale for it (a trip: bought here, sold there; or her cargo sold there). */
  | { sheet: 'trade'; port: string; fleet: string; good: string; side: 'buy' | 'sell'; best?: BestSale }
  /** A fleet's sheet: her cargo and where it sells, her route, her orders; `route` stands her route first. */
  | { sheet: 'fleet'; fleet: string; route?: boolean }
  /** THE ONE ASSIGN SHEET (features/city/corp/AssignSheet.tsx; docs/design/hq-corp-2026-11-24.md C3): work for one worker, a fleet's id
   *  or 'party' (the land party). A caller that knows the trade fills it in: the good and its two harbours (port CODES), and a board card
   *  its own `units` (in memory only, like `best`: a link names no units), so the sheet opens on the card's figures. */
  | { sheet: 'assign'; worker: string; good?: string; buy?: string; sell?: string; units?: number }
  /** A worker's sheet: her action, what it did, Change and Stop (the worker named as Assign names her). */
  | { sheet: 'worker'; worker: string }

interface HqPlaceState {
  /** The sheet standing over HQ, or none. */
  ask: HqAsk | null
  /** The sheet a trade sheet was opened from: closing the trade goes back to it. */
  back: HqAsk | null
  /** HOW MANY TIMES HQ WAS ASKED TO OPEN ITS STORAGE (the home city's Production page, live/PortProduction.tsx): a count, so a
   *  second ask opens it again. features/city/CityScreen.tsx follows it. */
  storageAsks: number
  /** Close whatever stands over HQ and open its Storage (a job that stopped on a full shed). */
  openStorage: () => void
  open: (ask: HqAsk) => void
  /** THE OPEN THING PRESSED AGAIN CLOSES (docs/design/renewal-2026-12-03/b-port.md "Going back"): the same ask shut, and the step it put
   *  on the browser's history taken back, so Back then leaves nothing dead behind; any other ask opens. */
  toggle: (ask: HqAsk) => void
  close: () => void
  /** HQ left (its screen unmounted): nothing stands over it when it comes back. */
  clear: () => void
}

/** THE SHEETS THAT ARE A PART OF THE LAUNCH LIST (app/launchList.ts, owner row 410): an ask for a hidden one opens nothing, whether a
 *  press, a board card or a link asked for it (the sheets' equivalent of a hidden route opening HQ). A sheet is named with the parts
 *  its doors stand in, and is shown while one of them is: a door that is drawn always opens, and with every door hidden the sheet's
 *  address (`/city?sheet=…`, `/city?place=…`) opens HQ itself.
 *    · place: HQ's plates (the Storage press, `openStorage`, asks for the Production place and is held by the same line);
 *    · yard:  the Port place, and the goal card's "second ship" press (`levels`);
 *    · inn:   the Inn place and the yard in it, and the company page's ship list (`hqBooks`). */
const SHEET_PARTS: Partial<Record<HqAsk['sheet'], readonly LaunchPart[]>> = {
  place: ['plates'],
  yard: ['plates', 'levels'],
  inn: ['plates', 'hqBooks'],
  invest: ['invest'],
  craft: ['crafting'],
  academy: ['academy'],
  requests: ['requests'],
  assign: ['jobs'],
  worker: ['jobs'],
}
const sheetShown = (ask: HqAsk): boolean => {
  if (ask.sheet === 'place' && ask.place === 'hall' && !shown('townHall')) return false
  const parts = SHEET_PARTS[ask.sheet]
  return parts === undefined || parts.some(shown)
}

export const useHqPlace = create<HqPlaceState>()((set) => ({
  ask: null,
  back: null,
  storageAsks: 0,
  openStorage: () => set((s) => ({ ask: null, back: null, storageAsks: s.storageAsks + 1 })),
  // A trade pressed inside a sheet (a fleet's cargo, the Requests' market) stands in its place, and its close returns to it.
  open: (ask) => set((s) => (!sheetShown(ask) ? s : { ask, back: ask.sheet === 'trade' && s.ask && s.ask.sheet !== 'trade' ? s.ask : null })),
  toggle: (ask) =>
    set((s) => {
      if (!sheetShown(ask)) return s
      if (s.ask && askKey(s.ask) === askKey(ask)) {
        // the fold's layer goes with the ask; its step is taken back here (useBackLayer.ts: a dead step is never left under HQ)
        if (typeof window !== 'undefined' && (window.history.state as Record<string, unknown> | null)?.bvLayer) window.history.back()
        return { ask: null, back: null }
      }
      return { ask, back: ask.sheet === 'trade' && s.ask && s.ask.sheet !== 'trade' ? s.ask : null }
    }),
  close: () => set((s) => ({ ask: s.back, back: null })),
  clear: () => set({ ask: null, back: null }),
}))

/** A sheet's identity: a new ask is a new sheet, mounted afresh (HqSheet.tsx keys its sheet by it). */
export function askKey(a: HqAsk): string {
  return [
    a.sheet,
    'port' in a ? a.port : '',
    'place' in a ? a.place : '',
    'fleet' in a ? (a.fleet ?? '') : '',
    a.sheet === 'trade' ? `${a.good}:${a.side}` : '',
    'hull' in a ? (a.hull ?? '') : '',
    'worker' in a ? a.worker : '',
  ].join('|')
}

/** Open an HQ sheet, in place. */
export function openHq(ask: HqAsk): void {
  useHqPlace.getState().open(ask)
}

/** Open an HQ sheet, or close it when it is the one open (a door, a berth, a fleet's row pressed again). */
export function toggleHq(ask: HqAsk): void {
  useHqPlace.getState().toggle(ask)
}

/** The URL fields a link carries, by the ask's own field (`best` is not one: a link names the good and the side). The sheet's city
 *  rides as `at`, since `port` is HQ's own city. */
const FIELDS = { sheet: 'sheet', port: 'at', fleet: 'fleet', good: 'good', side: 'side', hull: 'hull', route: 'route', worker: 'worker', buy: 'buy', sell: 'sell', since: 'since', until: 'until' } as const
const SHEETS: readonly HqAsk['sheet'][] = ['place', 'invest', 'report', 'away', 'yard', 'craft', 'academy', 'inn', 'requests', 'trade', 'fleet', 'assign', 'worker']

/** A link to HQ from another screen: on `port` (else the city in hand), the `place` plate open, and `ask`'s sheet over it. */
export function hqHref({ port, place, ask }: { port?: string; place?: string; ask?: HqAsk } = {}): string {
  const q = new URLSearchParams()
  if (port) q.set('port', port)
  if (place) q.set('place', place)
  if (ask)
    for (const [k, name] of Object.entries(FIELDS)) {
      const v = (ask as Record<string, unknown>)[k]
      if (v !== undefined && v !== false) q.set(name, String(v))
    }
  const s = q.toString()
  return s ? `/city?${s}` : '/city'
}

/** The sheet a URL asks for (the inverse of `hqHref`), or null. */
export function askOfParams(p: URLSearchParams): HqAsk | null {
  const sheet = p.get('sheet') as HqAsk['sheet'] | null
  if (!sheet || !SHEETS.includes(sheet)) return null
  const port = p.get('at')
  const fleet = p.get('fleet')
  switch (sheet) {
    // a door is opened by the `place` field (hqHref's own), never as a sheet of a link
    case 'place':
      return null
    case 'away': {
      const since = Number(p.get('since'))
      const until = Number(p.get('until'))
      return p.get('since') !== null && p.get('until') !== null && Number.isFinite(since) && Number.isFinite(until) && until > since ? { sheet, since, until } : { sheet }
    }
    case 'invest':
    case 'report':
    case 'academy':
      return { sheet }
    case 'craft':
      return port ? { sheet, port } : null
    case 'yard':
      return port ? { sheet, port, hull: p.get('hull') ?? undefined } : null
    case 'inn':
      return port ? { sheet, port, fleet: fleet ?? undefined } : null
    case 'requests':
      return port && fleet ? { sheet, port, fleet } : null
    case 'trade': {
      const good = p.get('good')
      const side = p.get('side') === 'sell' ? 'sell' : 'buy'
      return port && fleet && good ? { sheet, port, fleet, good, side } : null
    }
    case 'fleet':
      return fleet ? { sheet, fleet, route: p.get('route') === 'true' } : null
    case 'assign': {
      const worker = p.get('worker')
      return worker ? { sheet, worker, good: p.get('good') ?? undefined, buy: p.get('buy') ?? undefined, sell: p.get('sell') ?? undefined } : null
    }
    case 'worker': {
      const worker = p.get('worker')
      return worker ? { sheet, worker } : null
    }
  }
}

/** The URL fields `hqHref` writes for a sheet, which HqSheet removes once it has opened it. */
export const HQ_ASK_FIELDS: readonly string[] = Object.values(FIELDS)
