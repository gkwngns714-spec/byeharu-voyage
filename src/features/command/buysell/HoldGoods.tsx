import { Button, Hint, Icon, KEEP_WORDS_CLASS, TRAIL_FIGURES_CLASS, goodIcon } from '../../../components/ui'
import { PlaceName } from '../../../components/place'
import { cargoPort, fleetCargoByCode, paidPerTun } from '../../../domain/fleet'
import { PricesPress } from '../../../live/prices/PricesPress'
import { isBest } from '../../../live/prices/priceRows'
import type { PricesAsk } from '../../../live/prices/pricesAsk'
import { usePins } from '../../../live/pins'
import { useGoodPrices } from '../../../live/useGoodPrices'
import { usePlaceName } from '../../../live/usePlace'
import { useWorld } from '../../../live/worldStore'
import { formatInt, formatPriceDelta, formatPriceFigure } from '../../../lib/format'
import type { FleetView } from '../../../lib/rpc'
import { useT } from '../../../lib/i18n'
import { shown } from '../../../app/launchList'

// HER HOLD ON HQ'S FLEET SHEET (Trade's Sell face lists her hold itself, SellFace.tsx, with this file's `HoldBest` and the Prices press) (owner row 231: "make the sell tab more convenient"; owner row 406,
// the convenience plan's Leg 3: the hold's own list of places is gone, the hold opens THE Prices table).
//
// One row per good aboard: its name, the units, what she paid a unit; where it sells best of the cities she knows (the table's own
// best row, `world.good_prices`, 0563); and two presses:
//   Sell      its bill where she lies (0497: or where her wreck lies), else at the city in hand. AT SEA NOTHING IS SOLD (owner row
//             401): the bill opens and has no Sell until she is in a port.
//   Prices    the one Prices table for this good and this fleet, in from the right: every known city, Sail here on each.
// Nothing is priced here. While prices are dark (`seen_prices_enabled`) the row is the name, the units and Sell.

export function HoldGoods({
  fleet,
  city,
  picked,
  onSell,
  onTrade,
}: {
  fleet: FleetView
  /** The city in hand (where Sell opens when she lies nowhere) and the good pressed (its row is lit). */
  city: string | null
  picked: string | null
  onSell: (city: string, good: string) => void
  /** A city chosen in the Prices table: the good there, on a side. Absent: the Trade tab. */
  onTrade?: PricesAsk['onTrade']
}) {
  const t = useT()
  const aboard = Object.entries(fleetCargoByCode(fleet))
    .filter(([, units]) => units > 0)
    .sort(([a], [b]) => a.localeCompare(b))
  // where a sale is: the port she lies in (or her wreck does), else the city in hand
  const at = cargoPort(fleet) ?? city
  return (
    // THE HEADING BELONGS TO THE CALLER (Trade's Sell fold, HQ's fleet sheet).
    <section className="mb-4" data-testid="cargo-best">
      {aboard.length === 0 ? (
        <Hint data-testid="cargo-best-empty">{t('desk.holdEmpty')}</Hint>
      ) : (
        <div className="flex flex-col gap-2">
          {aboard.map(([code, units]) => (
            <HoldGood key={code} fleet={fleet} code={code} units={units} at={at} on={picked === code} onSell={onSell} onTrade={onTrade} />
          ))}
        </div>
      )}
    </section>
  )
}

function BestName({ code }: { code: string }) {
  return <PlaceName {...usePlaceName(code)} className="text-ink" />
}

function HoldGood({
  fleet,
  code,
  units,
  at,
  on,
  onSell,
  onTrade,
}: {
  fleet: FleetView
  code: string
  units: number
  at: string | null
  on: boolean
  onSell: (city: string, good: string) => void
  onTrade?: PricesAsk['onTrade']
}) {
  const t = useT()
  const good = useWorld((s) => s.goodByCode[code] ?? null)
  const paid = paidPerTun(fleet, code)
  return (
    <div className={`rounded-md p-2 ${on ? 'bg-accent-soft ring-1 ring-accent' : 'bg-surface-2'}`} data-testid="cargo-good" data-good={code}>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
        <span className="flex min-w-0 items-center gap-1.5">
          <Icon name={goodIcon(code, good?.category ?? '')} size={16} className="shrink-0 text-ink-muted" />
          <b className={`text-t-label font-medium text-ink ${KEEP_WORDS_CLASS}`} data-name="">
            {good?.name ?? code}
          </b>
        </span>
        <span className={TRAIL_FIGURES_CLASS}>
          {/* 0490: what she paid a unit (FleetView.cargo_basis, served). Goods that cost her nothing (a Land haul, spoils) were not
              bought, and say so: no "Bought 0" (owner row 399) */}
          {paid !== null && paid > 0 && (
            <span data-testid="cargo-good-bought" data-each={paid}>
              {t('trade.bought')} {formatPriceFigure(paid)}
            </span>
          )}
          {paid === 0 && <span data-testid="cargo-good-free">{t('trade.notBought')}</span>}
          <span>{t('desk.aboardN', { n: formatInt(units) })}</span>
        </span>
      </div>
      {shown('answers') && <HoldBest fleet={fleet} goodId={good?.id ?? null} />}
      <div className="mt-2 flex min-w-0 flex-wrap gap-2">
        {at !== null && (
          <Button variant="primary" size="sm" onClick={() => onSell(at, code)} data-testid="cargo-sell" data-port={at}>
            {t('desk.sell')}
          </Button>
        )}
        {good && <PricesPress good={good.id} fleet={fleet.id} onTrade={onTrade} data-testid="cargo-prices" />}
      </div>
    </div>
  )
}

/** WHERE A GOOD OF HER HOLD SELLS BEST of the cities she knows: the Prices table's own best row (`world.good_prices`, 0563), asked only
 *  while prices are lit (the panel then opens on the same answer). HQ's fleet sheet (above) and Trade's Sell lines (SellFace.tsx). */
export function HoldBest({ fleet, goodId, className = 'mt-1' }: { fleet: FleetView; goodId: string | null; className?: string }) {
  const t = useT()
  const lit = usePins().on
  const read = useGoodPrices(lit ? goodId : null, fleet.id, fleet.version)
  const best = read.view && read.view.on ? (read.view.rows.find((r) => isBest(r, true)) ?? null) : null
  if (!best) return null
  return (
    <p className={`flex min-w-0 flex-wrap items-baseline gap-x-2 text-t-caption text-ink-muted ${className}`} data-testid="cargo-good-best" data-port={best.port}>
      <span>{t('prices.best')}</span>
      <BestName code={best.port} />
      {best.profit !== null && <span className={`tabular-nums ${best.profit >= 0 ? 'text-success' : 'text-danger'}`}>{formatPriceDelta(best.profit)}</span>}
    </p>
  )
}
