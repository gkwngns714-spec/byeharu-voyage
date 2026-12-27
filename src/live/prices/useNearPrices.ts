import { useCallback, useEffect, useMemo, useRef } from 'react'
import { pointOpen } from '../../chart'
import type { NearRule } from '../../domain/market'
import { instantMs } from '../../lib/format'
import { ok, worldGoodPrices, type FleetView, type GoodPriceRow, type GoodPrices, type RpcResult } from '../../lib/rpc'
import { readResource } from '../../store/resourceCache'
import { usePins } from '../pins'
import { useMapSquares } from '../useMapSquares'
import { useServedRead } from '../useServedRead'
import { useWeek } from '../useWeek'
import { useWorld } from '../worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE PRICES A LIST OF GOODS NAMES ON ITS ROWS (domain/market/nearPrice.ts is the rule; this is the read under it)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// NO NEW READ. A row's city is a row of the Prices table itself (`world.good_prices`, 0563), so what a row says and what its press
// opens cannot disagree. A list asks that read once a good, and the answers are kept under the table's own key (useGoodPrices.ts):
// the table of a good whose row was drawn opens with no second ask, and a good whose table was open is not asked again for its row.
//
// WHAT IT COSTS, AND HOW IT IS HELD DOWN (docs/DATABASE_BUDGET.md; the read was measured near 40 ms on production, 0563's dev log):
//   · ONE AT A TIME: the goods are asked one after another, never side by side, so a list of ten is ten short reads in a row on one
//     connection and not ten at once;
//   · ONLY WHERE SHE LIES: a board she reads from another city, or from sea, asks nothing (how far is measured from her fleet);
//   · NEVER ON THE WORLD'S BEAT: asked when the list is opened and when its goods change, and kept a minute;
//   · AT MOST `GOODS_A_LIST` goods a list.
// ONE read of the server that answered a whole list would be cheaper still: see docs/dev-log/2026-12-28-prices-near.md.

/** At most this many goods of one list are asked (a city sells four to ten). */
export const GOODS_A_LIST = 16
const KEEP_MS = 60_000
/** The table's own lifetime of one good's answer (useGoodPrices.ts). */
const TABLE_MS = 30_000
const NEVER_ON_BEAT = 0

/** THE RULE'S TWO FACTS, read from what the client already holds: which cities lie in an open square of her chart (the served
 *  squares, world.my_squares), and when this week's list turned (the served week, world.week_prices). */
export function useNearRule(): NearRule {
  const { squares } = useMapSquares()
  const portByCode = useWorld((s) => s.portByCode)
  const week = useWeek()
  const sinceMs = week && week.on ? instantMs(week.turned_at ?? week.week) : null
  const open = useCallback(
    (port: string) => {
      const p = portByCode[port]
      return p !== undefined && pointOpen(squares, p)
    },
    [squares, portByCode],
  )
  return useMemo(() => ({ open, sinceMs }), [open, sinceMs])
}

/** One good's rows of the Prices table, through the table's own kept answer. */
function askGood(good: string, fleet: FleetView): Promise<RpcResult<GoodPrices>> {
  const subject = `${good}:${fleet.id}`
  return readResource<GoodPrices>(`worldGoodPrices|${subject}|${subject}:${fleet.version}`, () => worldGoodPrices(good, fleet.id), TABLE_MS)
}

/** THE PRICES OF A LIST'S GOODS, for the fleet that lies at `at` (port CODE): by good id, each good's rows of the Prices table.
 *  Null until every good has answered (the rows of a list are filled once, together: nothing arrives a row at a time), with no
 *  fleet in port there, with nothing asked, and while seen prices are dark. A good the server refuses is left out. */
export function useNearPrices(fleet: FleetView | null, at: string | null, goods: readonly string[]): ReadonlyMap<string, readonly GoodPriceRow[]> | null {
  const lit = usePins().on
  const here = fleet !== null && at !== null && fleet.status === 'DOCKED' && fleet.port === at
  const ids = useMemo(() => [...new Set(goods)].sort().slice(0, GOODS_A_LIST), [goods])
  const subject = lit && here && ids.length > 0 ? `${fleet.id}:${at}` : null
  const fleetRef = useRef(fleet)
  useEffect(() => {
    fleetRef.current = fleet
  })
  const read = useServedRead<[string, GoodPriceRow[]][] | null>(
    subject,
    async () => {
      const out: [string, GoodPriceRow[]][] = []
      for (const good of ids) {
        const f = fleetRef.current
        if (f === null) break
        const r = await askGood(good, f)
        if (!r.ok) continue
        if (!r.value.on) return ok(null)
        out.push([good, r.value.rows])
      }
      return ok(out)
    },
    { name: 'worldGoodPrices.list', question: subject === null ? null : `${subject}:${ids.join(',')}`, trigger: NEVER_ON_BEAT, freshMs: KEEP_MS, keep: true },
  )
  return useMemo(() => (subject !== null && read.view ? new Map(read.view) : null), [subject, read.view])
}
