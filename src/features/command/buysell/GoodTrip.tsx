import { useMemo, useState } from 'react'
import type { TradeGoodRow } from '../../../domain/market'
import type { PlanDraft } from '../../../domain/plan'
import type { BestSale, FleetView } from '../../../lib/rpc'
import { useWorld } from '../../../live/worldStore'
import { useTripPlan } from '../plans/useTripPlan'
import { Bill } from './Bill'
import type { TradeFace } from './faceParts'
import { saleChoices } from './saleChoice'
import type { TradeDone } from './tradeDone'

// A GOOD'S TRIP, IN ITS TRAY: Buy & sell (bought here, sold where it pays), Sail & buy, Sail & sell. HIDDEN AT LAUNCH behind `answers`
// (app/launchList.ts; UX plan 2026-12-15 §6): it names the best sale, and a route is made on the Map (the one Send). Trade asks the list
// before it mounts this, so its reads are not asked either. The paper and its one press are Bill.tsx's.

export function GoodTrip({
  fleet,
  city,
  here,
  side,
  row,
  price,
  sale,
  onDone,
}: {
  fleet: FleetView
  /** The city in hand (port CODE), and whether she lies there. */
  city: string
  here: boolean
  side: TradeFace
  row: TradeGoodRow
  /** The side's price at the city, as the row prints it. */
  price: number
  /** The good's best sale from here (world.best_sales). */
  sale: BestSale | undefined
  onDone: (d: TradeDone) => void
}) {
  const goodClass = useWorld((s) => s.goodByCode[row.code]?.class)
  // THE SALE CHOSEN (P1, saleChoice.ts): the best sale unless another place was pressed
  const [to, setTo] = useState<{ sellAt: string; units: number } | null>(null)
  const best = side === 'buy' && row.buy !== null && sale !== undefined && sale.pays && sale.port !== null && sale.basis !== 'on_board' ? sale : null
  const sellAt = best ? (to?.sellAt ?? best.port) : null
  const units = best ? (to?.units ?? best.units ?? 0) : 0
  const also = best && sellAt === best.port && best.top ? { ...best.top, with: units, on: true } : null
  const want: PlanDraft | null =
    sellAt !== null
      ? { good: row.code, buyAt: city, sellAt, units, max: null, min: null, insure: false, also }
      : !here
        ? { good: row.code, buyAt: side === 'buy' ? city : null, sellAt: side === 'sell' ? city : null, units: null, max: null, min: null, insure: false }
        : null
  const { plan, trip } = useTripPlan(fleet, want)
  const now = useMemo(() => (sellAt !== null ? saleChoices(trip.board, city, sellAt, best?.port ?? null) : null), [trip.board, city, sellAt, best])
  // while the board is read again (a sale pressed) the places stand as they were: the list never empties under the eye
  const [held, setHeld] = useState(now)
  if (now && held !== now) setHeld(now)
  if (!want || !row.goodId) return null
  // the most a trip bought here may load, as served for the sale in hand (the best sale's own count, or the far sale's)
  const most =
    best && sellAt === best.port && best.units != null
      ? { units: best.units, purse: best.need != null }
      : best?.far && sellAt === best.far.port && best.far.units != null
        ? { units: best.far.units, purse: false }
        : null
  return (
    <Bill
      key={`${side}:${sellAt ?? ''}`}
      side={side}
      fleet={fleet}
      city={city}
      good={{ good_id: row.goodId, code: row.code, name: row.name, category: row.category, rarity: row.row?.rarity, class: row.row?.class ?? goodClass, price }}
      market={row.row}
      docked={false}
      sellAt={sellAt}
      most={most}
      noGain={side === 'buy' && sale !== undefined && !sale.pays && !sale.short}
      trip={trip}
      choices={now ?? held}
      onChoose={(port) => port !== sellAt && setTo({ sellAt: port, units: plan?.units ?? units })}
      onDone={onDone}
    />
  )
}
