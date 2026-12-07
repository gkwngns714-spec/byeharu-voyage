import { Clip, FOLD, FoldMark, Hint, Icon, Skeleton, goodIcon, useFolds } from '../../../components/ui'
import { cargoPort, fleetCargoByCode, paidPerTun } from '../../../domain/fleet'
import { PortFlag } from '../../../live/PortFlag'
import { useGoodBoard, usePriceWhy } from '../../../live/useDesk'
import { useSaleEstimate } from '../../../live/useSaleEstimate'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { formatTripTime, formatInt, formatPriceDelta, formatPriceFigure } from '../../../lib/format'
import type { BoardSellRow, FleetView } from '../../../lib/rpc'
import { useT } from '../../../lib/i18n'

// HER CARGO, AND WHERE TO SELL IT — the top of the Sell face, under the map (owner row 231, 2026-10-26: *"the command,
// sell tab is not good enough, i can't sell because i can't dock. and i can't move to that location … make the sell
// tab more convenient. come on!"*).
//
// One block per good aboard: its name and units, then
//   · HERE — where she lies, when that city buys it: its bid now (world.price_why, the served price), 0 days;
//   · the few BEST cities she can sail to for it, and the few NEAREST: the served board's own rows (world.good_board
//     for what is aboard — the rows it prices in full, `price_each`; that she can sail, `sailable`): the price, the
//     days (0361: the whole trip, the calls on the way in them), and the PROFIT after wages, supplies, dock fees and
//     tax (the row's `profit`, served — nothing is added up here).
//     The board prices in full its `good_board_quoted` dearest cities (10) and its `good_board_quoted_near` nearest
//     she can sail to (5, 0251), so "best" is the best of those and "near" the nearest of them. Nearest first.
// HERE DOES NOT WAIT FOR THE BOARD (owner row 400, 2026-12-07): where she lies, the row is that city's own bid (world.price_why, a
// small read) and the sale's own dry run. The board (world.good_board) is the OTHER cities; it took 8.6 s for her on prod and was cut at
// 8, and until this the Here row stood behind it: no board, no place to sell. A board that does not answer leaves Here standing.
// AT SEA NOTHING IS SOLD (owner row 401: "if it is carried on ship, it shouldn't have ability to sell, since it is outside city"): the
// places still say where it would sell and what it would leave, and a place pressed opens its bill, which has no Sell until she is in a port.
// One press on a row is that city and that good, ready to go (BuySell.tsx: the city in hand, the map glides to it,
// the panel opens with ONE button — Sell there, or Sail & sell).

/** How many cities a good lists — a few, not a directory: the best few by profit, and the nearest few. */
const BEST = 3
const NEAR = 3

export function CargoBest({
  fleet,
  city,
  picked,
  onPress,
  here = true,
}: {
  fleet: FleetView
  /** The city in hand and the good pressed (the row that matches is lit). */
  city: string | null
  picked: string | null
  onPress: (city: string, good: string) => void
  /** The row of where she lies ("Here"). False on Trade's Sell face: there her hold's own lines are "here" (SellFace.tsx), and this
   *  block is the other cities. */
  here?: boolean
}) {
  const t = useT()
  const aboard = Object.entries(fleetCargoByCode(fleet))
    .filter(([, units]) => units > 0)
    .sort(([a], [b]) => a.localeCompare(b))
  return (
    // THE HEADING BELONGS TO THE CALLER (Trade.tsx puts this block on its own full-screen page;
    // the page's header carries the word). The block itself is the goods and their places.
    <section className="mb-4" data-testid="cargo-best">
      {aboard.length === 0 ? (
        <Hint data-testid="cargo-best-empty">{t('desk.holdEmpty')}</Hint>
      ) : (
        <div className="flex flex-col gap-2">
          {aboard.map(([code, units]) => (
            <CargoGood key={code} fleet={fleet} code={code} units={units} city={city} picked={picked} onPress={onPress} withHere={here} />
          ))}
        </div>
      )}
    </section>
  )
}

function CargoGood({
  fleet,
  code,
  units,
  city,
  picked,
  onPress,
  withHere,
}: {
  fleet: FleetView
  code: string
  units: number
  city: string | null
  picked: string | null
  onPress: (city: string, good: string) => void
  withHere: boolean
}) {
  const t = useT()
  const good = useWorld((s) => s.goodByCode[code] ?? null)
  const portByCode = useWorld((s) => s.portByCode)
  const lies = cargoPort(fleet)   // 0497: or the port a wreck lies in
  // where she lies is a row of this block only where the caller wants it (Trade's Sell face lists her hold itself)
  const docked = withHere ? lies : null
  const board = useGoodBoard(good?.id ?? null, fleet.id, fleet.version, null, null)
  const b = board.view
  // where she lies, when that city trades it: its bid now, the served price. Asked of the city itself, never of the board (the header)
  const hereBid = usePriceWhy(docked ? (portByCode[docked]?.id ?? null) : null, docked ? (good?.id ?? null) : null)
  const priced: BoardSellRow[] = (b?.sell ?? []).filter((r) => r.port !== lies && r.price_each != null && r.sailable === true)
  // the served profit first; where none is served (her cost unknown), the served price
  const top = [...priced]
    .sort((x, y) => (y.profit ?? -Infinity) - (x.profit ?? -Infinity) || (y.price_each ?? 0) - (x.price_each ?? 0))
    .slice(0, BEST)
  const byDays = (x: BoardSellRow, y: BoardSellRow) => (x.days ?? Infinity) - (y.days ?? Infinity) || x.port.localeCompare(y.port)
  const near = priced.filter((r) => !top.includes(r)).sort(byDays).slice(0, NEAR)
  // one list, nearest first: the near cities and the best ones, each with its days and profit
  const best = [...top, ...near].sort(byDays)
  const here = docked && hereBid.view ? hereBid.view.bid : null
  // 0490: HERE'S PROFIT is the sale's own dry run (cmd.do_sell of all she carries of it, rolled back): its `trip_net`, the one profit
  // the SOLD event then tells, tax, wages and the dock fee of her call counted. Asked only where she lies and the city buys it.
  const hereSale = useSaleEstimate(fleet, 'sell', here !== null ? code : null, here !== null ? units : 0)
  const paid = paidPerTun(fleet, code)
  // the board is on the wire (or waits its turn in the line): the other cities are not known yet
  const boardWaits = b === null && board.loading
  const none = b !== null && best.length === 0 && here === null && !hereBid.loading
  // the board did not answer (cut at the server's limit) and she lies nowhere that buys it: said, never an endless skeleton
  const unanswered = b === null && !board.loading && here === null && !hereBid.loading
  return (
    <div className="rounded-md bg-surface-2 p-2" data-testid="cargo-good" data-good={code}>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <Icon name={goodIcon(code, good?.category ?? '')} size={16} className="shrink-0 text-ink-muted" />
          <Clip className="text-t-label font-medium text-ink">{good?.name ?? code}</Clip>
        </span>
        <span className="flex shrink-0 items-baseline gap-x-3 text-t-caption tabular-nums text-ink-muted">
          {/* 0490: what she paid a unit (FleetView.cargo_basis, served) beside what she carries. Goods that cost her nothing (a Land
              haul taken on board, spoils) were not bought, and say so: no "Bought 0" (owner row 399, 2026-12-07) */}
          {paid !== null && paid > 0 && (
            <span data-testid="cargo-good-bought" data-each={paid}>
              {t('trade.bought')} {formatPriceFigure(paid)}
            </span>
          )}
          {paid === 0 && <span data-testid="cargo-good-free">{t('trade.notBought')}</span>}
          <span>{t('desk.aboardN', { n: formatInt(units) })}</span>
        </span>
      </div>
      {none ? (
        <Hint className="mt-0" data-testid="cargo-best-none">
          {t('desk.noPlace')}
        </Hint>
      ) : unanswered ? (
        <Hint className="mt-0" data-testid="cargo-best-unanswered">
          {t('codes.E_TIMEOUT')}
        </Hint>
      ) : here === null && (boardWaits || hereBid.loading) ? (
        <Skeleton className="h-8 w-full" />
      ) : (
        <ul className="flex flex-col">
          {docked && here !== null && (
            <PlaceRow
              port={docked}
              name={t('desk.here')}
              price={here}
              avg={false}
              days={null}
              profit={hereSale.previewLoading ? null : (hereSale.preview?.trip_net ?? null)}
              on={city === docked && picked === code}
              onPress={() => onPress(docked, code)}
            />
          )}
          {best.map((r) => (
            <PlaceRow
              key={r.port}
              port={r.port}
              name={portNameOf(portByCode, r.port)}
              price={r.price_each as number}
              avg
              days={r.days}
              profit={r.profit ?? null}
              on={city === r.port && picked === code}
              onPress={() => onPress(r.port, code)}
            />
          ))}
          {/* the other cities are still asked for: Here stands meanwhile */}
          {boardWaits && (
            <li>
              <Skeleton className="mt-1 h-6 w-full" data-testid="cargo-best-waiting" />
            </li>
          )}
        </ul>
      )}
    </div>
  )
}

/** One city for one good: name · price · days · profit — one line, one press. */
function PlaceRow({
  port,
  name,
  price,
  avg,
  days,
  profit,
  on,
  onPress,
}: {
  port: string
  name: string
  price: number
  /** The price is the AVERAGE a unit of what is aboard fetches there (the served `price_each`: the bid slides as she sells),
   *  and says so; her own quay's is the bid now, for one unit, and carries no word. */
  avg: boolean
  days: number | null
  profit: number | null
  on: boolean
  onPress: () => void
}) {
  const t = useT()
  // on HQ a place's press unfolds the trade tray in place: the line wears the fold mark
  const folds = useFolds()
  return (
    <li>
      <button
        type="button"
        onClick={onPress}
        {...(folds ? FOLD : {})}
        aria-pressed={on}
        className={[
          // ONE WRAPPING LINE (2026-11-11, the full-names slice): the city, then its three figures together at the right. The city is
          // printed WHOLE: it keeps its longest word (`Clip`), takes what the figures leave and turns at a space; where even its
          // longest word does not fit beside the figures (a Korean name is one word: 산타크루스데테네리페 at 390 px)
          // the figures stand on the next line, still at the right, instead of the name running under them.
          'flex w-full flex-wrap items-baseline gap-x-3 rounded px-1.5 py-1.5 text-left transition active:scale-[0.99]',
          on ? 'bg-accent-soft ring-1 ring-accent' : 'hover:bg-surface-2',
        ].join(' ')}
        data-testid="cargo-place"
        data-port={port}
      >
        {/* A 9-REM START (2026-11-11, the trade-flow slice): the figures grew ("84.8 avg", "0.1 days · 10s"), and beside them a
            name was squeezed to its longest word, the flag alone on the line above it (tests/names.whole.spec.ts). The name
            now asks for 9 rem first; where the figures do not fit beside that they take the next line, whole, at the right. */}
        <Clip className="flex-1 basis-36 text-t-caption text-ink" data-testid="cargo-place-name">
          {/* the flag and the name's first word are one piece: the flag never stands alone on a line. A no-break space alone
              does NOT do it: Chromium keeps a break chance between a picture and the space after it, so the box's narrowest
              width was the name's longest word WITHOUT the flag; where the figures left the name a width between that and
              flag + word (the 9-rem start at 390 px: main's ko-KR names.whole red on 산타크루스데테네리페), the flag stood
              alone above the name and the figures beside the flag. Now the flag and its no-break space are one unbreakable
              piece, the space glues the name's first word to it, and the name stays one text that turns at its own spaces.
              THE FLAG COUNTS IN THAT WIDTH (2026-11-24, main's ko-KR names.whole red on f324df21: "157 px in 151"): the page's
              base style gives every picture `max-width: 100%`, and a picture with a percentage max-width counts as 0 px when the
              browser works out a box's narrowest width. So the box asked for the name's longest word without the 24-px flag
              (about 134 px, under the 9-rem start), while the line it drew kept the flag with the word (157 px); where the
              figures were short enough to stand beside a box under 157 px, the name ran out of it. `max-w-none` on the flag
              here makes it count at its real width, so the box is never narrower than flag + space + longest word. */}
          <span className="whitespace-nowrap [&_img]:max-w-none">
            <PortFlag code={port} />
            {' '}
          </span>
          {name}
        </Clip>
        <span className="ml-auto flex shrink-0 items-baseline gap-x-3">
          <span className="text-t-caption font-semibold tabular-nums text-ink" data-testid="cargo-place-price">
            {formatPriceFigure(price)}
            {avg && (
              <span className="font-normal text-ink-faint" data-testid="cargo-place-avg">
                {' '}
                {t('desk.avg')}
              </span>
            )}
          </span>
          <span className="text-t-caption tabular-nums text-ink-muted" data-testid="cargo-place-days">
            {/* the trip's real wait, one unit (lib/format/time.ts `formatTripTime`) */}
            {days === null ? '' : formatTripTime(days)}
          </span>
          <span
            className={`text-t-caption tabular-nums ${profit === null ? 'text-ink-faint' : profit >= 0 ? 'text-success' : 'text-danger'}`}
            data-testid="cargo-place-profit"
          >
            {profit === null ? '—' : formatPriceDelta(profit)}
          </span>
          {folds && <FoldMark size={14} className="self-center" />}
        </span>
      </button>
    </li>
  )
}
