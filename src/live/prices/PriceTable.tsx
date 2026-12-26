import { useMemo, useState } from 'react'
import { Button, Chip, Hint, Icon, KEEP_WORDS_CLASS, Skeleton, goodIcon } from '../../components/ui'
import { setMapLayer } from '../../chart'
import { Place, PlaceName } from '../../components/place'
import { cargoPort, fleetHoldUnits } from '../../domain/fleet'
import { formatInt, formatPriceDelta, formatPriceFigure, formatRealShort, formatRelative } from '../../lib/format'
import { useT } from '../../lib/i18n'
import type { GoodPriceRow, GoodPricesSort, SaleTotal } from '../../lib/rpc'
import { useManifest } from '../../store/manifest'
import { usePins, usePinsStore } from '../pins'
import { useGoodPrices } from '../useGoodPrices'
import { usePlace, usePlaceName } from '../usePlace'
import { useLotSales } from '../useWeek'
import { useWorld } from '../worldStore'
import { firstSort, isBest, sortPriceRows } from './priceRows'
import { shown } from '../../app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// PRICES — ONE GOOD ACROSS EVERY CITY SHE KNOWS A PRICE OF (owner row 406, the convenience plan's Leg 3; the mock "Prices: one good
// across every known city", docs/design/ux-convenience-2026-12-07/index.html)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// THE ONE TABLE. "Prices" pressed on any good opens it (PricesPanel.tsx, in from the right); her hold on Trade and on HQ opens the same
// one (it replaced the hold's own list of places, CargoBest.tsx, deleted with this).
//
//   the good      its name, what she carries of it and what she paid a unit, and its Pin
//   sort chips    Profit · Near · Price (they wrap; the rows are ordered here, the read is not asked again)
//   a row         the city's whole name on a line of its own, the best one marked; under it how long it is away (the one time text),
//                 the price's age ("live" in her light, else "seen 3 h ago": the last price a fleet of hers saw), and in the
//                 table's columns Buy, Sell, and the Profit on her hold
//   the lot       "×72": what EACH unit of a lot of the good sells for at that city, on average (the listed Sell is the price of ONE
//                 unit; a lot moves it). The lot is what she carries of the good, else what she has put in her basket, else a whole
//                 hold of it. The server's figure (world.sale_totals, 0589: a city in her light answers what the sale pays now; a
//                 city her fleets saw, that price walked down the week's fall), so only for cities whose prices she may see. A FACT
//                 A CITY, IN THE TABLE'S OWN ORDER: it sorts nothing, marks nothing and names no best (owner row 411).
//   the place     the city pressed (the first row until one is): its name and its presses, Sail here among them (components/place)
//
// NOTHING IS WORKED OUT HERE. Every figure is `world.good_prices`'s (0563): the prices, the seconds away, the profit (units aboard x
// (sell - paid) at the listed price; the Sell bill stays the authority on what a sale leaves), the best marks. A press on a row only
// selects it: no row moves, and the place's block stands under the table from the first frame.

const SORTS: readonly GoodPricesSort[] = ['profit', 'near', 'price']

export function PriceTable({
  good,
  fleet,
  onTrade,
  via = (act) => act(),
}: {
  /** The good's id. */
  good: string
  /** The fleet the times and the profit are for; null: the server names the fleet of hers soonest there. */
  fleet: string | null
  /** The good at a city, on a side: the caller opens its bill. */
  onTrade: (city: string, good: string, side: 'buy' | 'sell', fleet: string | null) => void
  /** How a press that leaves the table is taken (the panel closes itself first, then runs it). */
  via?: (act: () => void) => void
}) {
  const t = useT()
  const fleets = useWorld((s) => s.fleets)
  const known = useWorld((s) => s.snapshot?.goods.find((g) => g.id === good) ?? null)
  const asked = fleets.find((f) => f.id === fleet) ?? null
  const read = useGoodPrices(good, fleet, asked?.version ?? null)
  const view = read.view && read.view.on ? read.view : null
  const held = (view?.held ?? 0) > 0
  const [chosen, setChosen] = useState<GoodPricesSort | null>(null)
  const answers = shown('answers')
  const sort = chosen ?? (answers ? firstSort(held) : 'price')
  const rows = useMemo(() => (view ? sortPriceRows(view.rows, sort, held) : []), [view, sort, held])
  // the Best tag, the Profit column and the Profit sort are the game's answer: hidden with `answers` (launch list, B1)
  const [pressed, setPressed] = useState<string | null>(null)
  const picked = rows.find((r) => r.port === pressed) ?? rows[0] ?? null

  // THE LOT: what she carries of the good, else her basket's count of it, else a whole hold; asked for the cities that pay for it
  const code = view?.good.code ?? known?.code ?? ''
  const lotFleet = fleets.find((f) => f.id === (fleet ?? view?.fleet ?? view?.rows.find((r) => r.fleet !== null)?.fleet)) ?? null
  const staged = useManifest((s) => (lotFleet && s.key?.fleet === lotFleet.id ? (s.lines.find((l) => l.side === 'buy' && l.good === code)?.qty ?? 0) : 0))
  const lotUnits = held ? (view?.held ?? 0) : staged > 0 ? staged : lotFleet && known ? fleetHoldUnits(lotFleet, known.bulk) : 0
  const lotAsks = useMemo(
    () => (code && lotUnits > 0 ? (view?.rows ?? []).filter((r) => r.sell !== null).map((r) => ({ port: r.port, good: code, units: lotUnits })) : []),
    [view, code, lotUnits],
  )
  const lotSales = useLotSales(lotFleet?.id ?? null, lotAsks, lotFleet?.version ?? null)
  const lots = useMemo(() => new Map((lotSales ?? []).filter((s) => s.total !== null).map((s) => [s.port, s])), [lotSales])
  const lot = lotSales !== null
  const cols = (answers ? 4 : 3) + (lot ? 1 : 0)
  const span = cols === 5 ? 'col-span-5' : cols === 4 ? 'col-span-4' : 'col-span-3'

  // HER PIN: the server keeps it and judges the cap; its refusal is said under the press
  const pins = usePins()
  const pinned = pins.goods.some((g) => g.id === good)
  const [pinning, setPinning] = useState(false)
  const [pinWhy, setPinWhy] = useState<string | null>(null)
  const pin = async () => {
    setPinning(true)
    const on = !pinned
    const refusal = await usePinsStore.getState().set(good, on)
    setPinWhy(refusal ? refusal.sentence : null)
    // A PINNED GOOD COLOURS THE MAP: the Map's Prices layer is turned on for it (her press; she turns it off at the Map's filter)
    if (!refusal && on && code) {
      usePinsStore.getState().chooseMapGood(code)
      setMapLayer('prices')
    }
    setPinning(false)
  }

  const name = known?.name ?? view?.good.name ?? ''
  // what the asked fleet paid a unit (every row of one fleet carries the same figure); with no fleet asked a row names its own
  const paid = fleet !== null ? (view?.rows.find((r) => r.paid !== null)?.paid ?? null) : null
  const hereOf = (r: GoodPriceRow): boolean => {
    const f = fleets.find((x) => x.id === r.fleet)
    return f !== undefined && cargoPort(f) === r.port
  }
  const awayOf = (r: GoodPriceRow): string | null => (hereOf(r) ? t('desk.here') : r.seconds !== null ? formatRealShort(r.seconds * 1000) : null)
  const nowMs = view ? Date.parse(view.clock.now) : 0
  const ageOf = (r: GoodPriceRow): string => (r.live ? t('prices.live') : t('prices.seen', { t: formatRelative(nowMs - r.age_s * 1000, nowMs) }))

  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="price-table" data-good={code} data-sort={sort} data-ready={view ? 'true' : undefined} data-lot={lot ? lotUnits : undefined}>
      {/* THE GOOD, AND ITS PIN */}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-md bg-surface-2 p-3">
        <span className="flex min-w-0 flex-1 basis-40 items-center gap-2">
          <Icon name={goodIcon(code, known?.category ?? '')} size={20} className="shrink-0 text-ink-muted" />
          <span className="flex min-w-0 flex-col">
            <b className={`text-t-body text-ink ${KEEP_WORDS_CLASS}`} data-name="" data-testid="price-good-name">
              {name}
            </b>
            {view && view.held > 0 && (
              <span className="text-t-caption tabular-nums text-ink-muted" data-testid="price-good-held">
                {t('desk.aboardN', { n: formatInt(view.held) })}
                {paid !== null && paid > 0 && ` · ${t('trade.bought')} ${formatPriceFigure(paid)}`}
              </span>
            )}
          </span>
        </span>
        {pins.on && (
          <Button variant={pinned ? 'tonal' : 'secondary'} size="sm" aria-pressed={pinned} busy={pinning} onClick={() => void pin()} data-testid="price-pin" data-pinned={pinned || undefined}>
            {t(pinned ? 'prices.pinned' : 'prices.pin')}
          </Button>
        )}
        {pinWhy && (
          <p className="w-full text-t-caption text-warning" role="status" data-testid="price-pin-why">
            {pinWhy}
          </p>
        )}
      </div>

      {/* THE SORT: three chips, wrapping */}
      <div className="flex min-w-0 flex-wrap gap-2" role="group" aria-label={t('prices.sortBy')} data-testid="price-sorts">
        {SORTS.filter((s) => answers || s !== 'profit').map((s) => (
          <Chip key={s} on={sort === s} onClick={() => setChosen(s)} data-testid={`price-sort-${s}`}>
            {t(`prices.${s}`)}
          </Chip>
        ))}
      </div>

      {view === null ? (
        read.loading || read.view === null ? (
          <div className="flex flex-col gap-2" data-testid="price-waiting">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : (
          <Hint data-testid="price-dark">{t('codes.E_NOT_IN_USE')}</Hint>
        )
      ) : rows.length === 0 ? (
        <div data-testid="price-none">
          <p className="text-t-label text-ink">{t('prices.none')}</p>
          <Hint className="mt-1">{t('prices.noneWhy')}</Hint>
        </div>
      ) : (
        <>
          {/* ONE GRID, its three figure columns as wide as their widest figure: every row is a line of it (subgrid), so the figures stand
              in columns and a long name turns inside its own cell. Nothing scrolls sideways. */}
          <div className={`grid min-w-0 ${GRID[cols]} gap-x-3`} data-testid="price-rows">
            <div className={`${span} grid grid-cols-subgrid px-2 pb-1 text-t-caption text-ink-faint`} aria-hidden="true">
              <span>{t('prices.city')}</span>
              <span className="text-right">{t('prices.buy')}</span>
              <span className="text-right">{t('prices.sell')}</span>
              {lot && (
                <span className="text-right tabular-nums" data-testid="price-lot-head">
                  {t('prices.lotN', { n: formatInt(lotUnits) })}
                </span>
              )}
              {answers && <span className="text-right">{t('prices.profit')}</span>}
            </div>
            {rows.map((r) => {
              const on = picked?.port === r.port
              const away = awayOf(r)
              const best = answers && isBest(r, held)
              return (
                <button
                  key={r.port}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPressed(r.port)}
                  className={`${span} grid min-h-11 grid-cols-subgrid items-baseline gap-y-0.5 rounded px-2 py-2 text-left transition ${on ? 'bg-accent-soft ring-1 ring-accent' : 'hover:bg-surface-2'}`}
                  data-testid="price-row"
                  data-port={r.port}
                  data-live={r.live ? 'true' : 'false'}
                  data-best={best || undefined}
                  data-here={hereOf(r) || undefined}
                >
                  {/* THE NAME HAS THE ROW'S WHOLE WIDTH (it is printed whole, and turns at a space); its figures stand under it, in the
                      table's columns, beside how far and how old */}
                  <span className={`${span} flex min-w-0 flex-wrap items-baseline gap-x-2`}>
                    <RowName code={r.port} />
                    {best && (
                      <span className="rounded-chip border border-success px-1.5 text-t-caption font-semibold text-success" data-testid="price-row-best">
                        {t('prices.best')}
                      </span>
                    )}
                  </span>
                  <span className="text-t-caption tabular-nums text-ink-muted">
                    {away !== null && <span data-testid="price-row-away">{away} · </span>}
                    <span data-testid="price-row-age">{ageOf(r)}</span>
                  </span>
                  <span className={`text-right text-t-label tabular-nums ${answers && r.best_buy ? 'font-semibold text-success' : 'text-ink'}`} data-testid="price-row-buy">
                    {r.buy !== null ? formatPriceFigure(r.buy) : ''}
                  </span>
                  <span className={`text-right text-t-label tabular-nums ${answers && r.best_sell ? 'font-semibold text-success' : 'text-ink'}`} data-testid="price-row-sell">
                    {r.sell !== null ? formatPriceFigure(r.sell) : ''}
                  </span>
                  {lot && <LotEach sale={lots.get(r.port)} />}
                  {answers && (
                    <span
                      className={`text-right text-t-label tabular-nums ${r.profit === null ? '' : r.profit >= 0 ? 'text-success' : 'text-danger'}`}
                      data-testid="price-row-profit"
                    >
                      {r.profit !== null ? formatPriceDelta(r.profit) : ''}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* THE PLACE: the city pressed, with its presses (Sail here). It stands from the first frame, so a press moves no row. */}
          {picked && (
            <PickedPlace
              row={picked}
              here={hereOf(picked)}
              away={picked.seconds !== null ? formatRealShort(picked.seconds * 1000) : null}
              lot={lots.get(picked.port)}
              onTrade={(side) => via(() => onTrade(picked.port, code, side, picked.fleet))}
              via={via}
            />
          )}
        </>
      )}
    </div>
  )
}

/** The grid of the table, by how many columns it has (the city, Buy, Sell, and the lot and the Profit where they are shown). */
const GRID: Record<number, string> = {
  3: 'grid-cols-[minmax(0,1fr)_auto_auto]',
  4: 'grid-cols-[minmax(0,1fr)_auto_auto_auto]',
  5: 'grid-cols-[minmax(0,1fr)_auto_auto_auto_auto]',
}

/** What each unit of the lot sells for at a row's city, on average: the served total over the asked units. Empty where the server
 *  answers no figure. */
function LotEach({ sale }: { sale: SaleTotal | undefined }) {
  const each = sale && sale.total !== null && sale.units > 0 ? sale.total / sale.units : null
  return (
    <span className="text-right text-t-label tabular-nums text-ink" data-testid="price-row-lot" data-total={sale?.total ?? undefined} data-units={sale?.units}>
      {each !== null ? formatPriceFigure(each) : ''}
    </span>
  )
}

/** A row's city: its flag and whole name. */
function RowName({ code }: { code: string }) {
  return <PlaceName {...usePlaceName(code)} className="text-t-label font-medium text-ink" data-testid="price-row-name" />
}

function PickedPlace({
  row,
  here,
  away,
  lot,
  onTrade,
  via,
}: {
  row: GoodPriceRow
  here: boolean
  away: string | null
  /** What the lot sells for here (world.sale_totals); undefined: no figure. */
  lot: SaleTotal | undefined
  onTrade: (side: 'buy' | 'sell') => void
  via: (act: () => void) => void
}) {
  const t = useT()
  // the good at that city: her cargo is sold there, else it is bought where the city sells it
  // AT A CITY SHE IS NOT AT its one press is Sail here: the trade waits there (a trip planned from a price is an answer, `answers`; UX plan
  // 2026-12-15, slice B5)
  const side: 'buy' | 'sell' | null = !here && !shown('answers') ? null : row.units > 0 && row.sell !== null ? 'sell' : row.buy !== null ? 'buy' : null
  // the place's own Prices (that city's market) is left out: the press before it already is the good at that city
  const place = usePlace(row.port, { fleet: row.fleet, here, prices: false, via })
  return (
    <div className="rounded-md bg-surface-2 p-3" data-testid="price-place">
      <Place
        {...place}
        note={here ? t('desk.here') : away !== null ? t('prices.away', { t: away }) : undefined}
        first={
          side !== null && (
            <Button variant="primary" size="sm" onClick={() => onTrade(side)} data-testid="price-place-trade" data-side={side}>
              {t(side === 'sell' ? (here ? 'desk.sell' : 'desk.sailSell') : here ? 'desk.buy' : 'desk.sailBuy')}
            </Button>
          )
        }
      />
      {/* THE LOT HERE, IN FULL: what it sells for in all, and each */}
      {lot && lot.total !== null && lot.units > 0 && (
        <p className="mt-2 flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 text-t-label text-ink-muted" data-testid="price-place-lot" data-total={lot.total} data-units={lot.units}>
          <span className="tabular-nums">{t('prices.lotN', { n: formatInt(lot.units) })}</span>
          <span className="tabular-nums">
            <b className="text-ink">{formatPriceFigure(lot.total)}</b> · {t('prices.each', { n: formatPriceFigure(lot.total / lot.units) })}
          </span>
        </p>
      )}
    </div>
  )
}
