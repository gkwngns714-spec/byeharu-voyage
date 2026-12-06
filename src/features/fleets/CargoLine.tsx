import { Crate, Figure } from '../../components/ui'
import { fleetCargo, fleetHoldTotal, fleetHoldUsed, paidPerTun } from '../../domain/fleet'
import { formatInt, formatOfTotal, formatPriceFigure } from '../../lib/format'
import { useT } from '../../lib/i18n'
import type { FleetView } from '../../lib/rpc'
import { usePriceWhy } from '../../live/useDesk'
import { useWorld } from '../../live/worldStore'
import { CARGO_LINE_HEIGHT, type RunLeg } from './cargoLeg'

// THE ASSIGNED CARGO LINE (owner 2026-12-04: "when assigned, a icon of what is carrying, out of cargo space, and buying price, and
// selling price"). One line under an assigned fleet's state on HQ's row and on the Fleets card, from the moment she is assigned, through
// Loading and the passage: each good she carries as its crate and its units, her hold as used / total, and per good what she paid a tun
// and what it sells for at her sale harbour. Figures, not a sentence.
//
// NOTHING IS WORKED OUT HERE, AND NO SECOND PRICE IS KEPT. The goods and units are her served ships' cargo; her hold is the Hold meter's
// own figure (fleetHoldUsed / fleetHoldTotal); BUY is what she paid a tun (FleetView.cargo_basis, 0081: the Trade tab's "Bought"), and,
// while none of the run's good is aboard yet, the ask at her buy harbour; SELL is the bid at her sale harbour. Both harbour prices are
// `world.price_why(port, good)`, the Trade tab's own read of one good's price at one harbour (it prices a good the harbour buys
// but does not stock, which its market list does not carry), through usePriceWhy. A price the server has
// not served for a good prints a dash: never zero, never the other side.
// SEVERAL GOODS: each good has its own cell (crate, units, Buy). SELL is the RUN's price, so it stands on the run's good alone: another
// good aboard (a leftover) has no sale harbour here, and its Sell is a dash.
// THE LINE KEEPS ITS PLACE: it is drawn (a dash for every figure not yet served) from the first frame, at a height that holds a row of
// cells, so the figures arriving move nothing (tests/pages.standStill.spec.ts law).

const NO_FIGURE = '—'

function Cell({ word, children, testid, each, unit }: { word: string; children: string; testid: string; each?: number | null; unit?: string }) {
  return (
    <span className="flex min-w-0 flex-col" data-testid={testid} data-each={each ?? undefined}>
      <span className="text-t-caption text-ink-muted">{word}</span>
      <Figure value={children} size="body" unit={unit} />
    </span>
  )
}

// `hold`: HQ's row prints her hold as used / total; the Fleets card has the Hold meter under the line and passes false (one hold figure there).
export function CargoLine({ fleet, leg, hold = true }: { fleet: FleetView; leg: RunLeg | null; hold?: boolean }) {
  const t = useT()
  const goodByCode = useWorld((s) => s.goodByCode)
  const portByCode = useWorld((s) => s.portByCode)
  const aboard = fleetCargo(fleet)
  const runGood = leg?.good ?? null
  const loaded = runGood !== null && aboard.some((c) => c.code === runGood)
  const lines = runGood !== null && !loaded ? [...aboard, { code: runGood, qty: 0 }] : aboard
  // the two harbours' prices: the sale harbour's bid always; the buy harbour's ask only while none of the run's good is aboard
  const runGoodId = runGood !== null ? (goodByCode[runGood]?.id ?? null) : null
  const sell = usePriceWhy(leg?.sell ? (portByCode[leg.sell]?.id ?? null) : null, runGoodId).view
  const buy = usePriceWhy(!loaded && leg?.buy ? (portByCode[leg.buy]?.id ?? null) : null, runGoodId).view
  const bid = (code: string) => (code === runGood ? (sell?.bid ?? null) : null)
  const ask = (code: string) => (code === runGood && !loaded ? (buy?.ask ?? null) : null)
  const price = (n: number | null) => (n === null ? NO_FIGURE : formatPriceFigure(n))
  const total = fleetHoldTotal(fleet)
  return (
    <div className={`flex flex-wrap items-end gap-x-4 gap-y-1 ${CARGO_LINE_HEIGHT}`} data-testid="cargo-line" data-goods={lines.length}>
      {lines.map((c) => {
        const good = goodByCode[c.code]
        const paid = c.qty > 0 ? paidPerTun(fleet, c.code) : ask(c.code)
        return (
          <span key={c.code} className="flex items-end gap-2" data-testid="cargo-line-good" data-good={c.code} data-units={c.qty}>
            <Crate code={c.code} category={good?.category ?? ''} size="sm" label={good?.name ?? c.code} />
            <Cell word={good?.name ?? c.code} testid="cargo-line-units" unit={t('trade.units')}>
              {formatInt(c.qty)}
            </Cell>
            <Cell word={t('fleets.cargoBuy')} testid="cargo-line-buy" each={paid}>
              {price(paid)}
            </Cell>
            <Cell word={t('fleets.cargoSell')} testid="cargo-line-sell" each={bid(c.code)}>
              {price(bid(c.code))}
            </Cell>
          </span>
        )
      })}
      {hold && (
        <Cell word={t('fleets.hold')} testid="cargo-line-hold">
          {formatOfTotal(fleetHoldUsed(fleet), total)}
        </Cell>
      )}
    </div>
  )
}
