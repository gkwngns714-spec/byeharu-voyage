// THE CLOSED SQUARES (owner row 413, 0570): every closed square on the glass drawn dark, with a lock and, when the square
// is large enough on the glass, its name and the word for it. Drawn in the view's own units (x = longitude, y = minus the
// latitude), over the marks and the names: nothing of a closed square shows through. What is in one (a port, a ship, a sea
// name) is not handed to the chart at all (./squares.ts); this only paints the dark. The squares are the server's.
// 0591 (owner 2026-12-21, plan R3): a closed square her company may open (`forSale`, the server's word) is drawn lighter, edged in
// brass, and carries its price and the word for the press (`sale`); the press itself is the screen's (features/map: a tap on the
// chart is resolved by the surface, never here). `opened` is the square she has just opened: its dark lifts and a brass edge
// fades, once (the moment).
import { properName } from '../lib/i18n'
import type { ViewBox } from '../lib/geo'
import { closedSquaresIn, type MapSquares } from './squares'

/** A lock, in a 16 x 16 box centred on 0,0: the shackle and the body. */
const LOCK_SHACKLE = 'M -4 -1 V -4 A 4 4 0 0 1 4 -4 V -1'
const LOCK_PX = 16
/** A square narrower than this on the glass shows its lock alone. */
const NAME_MIN_PX = 90
/** A square for sale narrower than this on the glass shows its lock alone, no price. */
const PRICE_MIN_PX = 56
/** The part of a square on the glass must be this tall for its words (the lock, a name line, a second line). */
const WORDS_MIN_PX = 64
const BRASS = 'rgb(214 170 92)'
/** An empty step for sale: quieter than a square of ports (slate, a broken edge). */
const STEP = 'rgb(148 163 184)'

export function SquaresLayer({ squares, box, unitsPerPx, closedWord, lock = true, sale = null, opened = null }: {
  squares: MapSquares
  box: ViewBox
  unitsPerPx: number
  closedWord: string
  /** The lock and the name; false (the minimap) draws the dark alone. */
  lock?: boolean
  /** 0591: what a square for sale says: its price (already in the screen's figures) and the word for the press. Null: nothing is sold on this chart. */
  sale?: { price: string; word: string; ports: (n: number) => string; noPorts: string } | null
  /** 0591: the id of the square just opened, for the moment; null at rest. */
  opened?: string | null
}) {
  const closed = closedSquaresIn(squares, { minLon: box.x, maxLon: box.x + box.width, minLat: -(box.y + box.height), maxLat: -box.y })
  const n = squares.size
  const s = unitsPerPx * (LOCK_PX / 16)
  const font = 11 * unitsPerPx
  const lifted = opened ? (squares.squares.find((q) => q.id === opened && q.open) ?? null) : null
  return (
    <g data-testid="map-squares" pointerEvents="none">
      {closed.map((q) => {
        // the lock and the words stand in the middle of the part of the square that is ON THE GLASS (the chart is locked half a square
        // past the open ones, so an edge square shows half of itself: words at its own centre would stand on the glass's edge)
        const x0 = Math.max(q.lon, box.x)
        const x1 = Math.min(q.lon + n, box.x + box.width)
        const y0 = Math.max(-(q.lat + n), box.y)
        const y1 = Math.min(-q.lat, box.y + box.height)
        const cx = (x0 + x1) / 2
        const cy = (y0 + y1) / 2
        const wide = (x1 - x0) / unitsPerPx
        const tall = (y1 - y0) / unitsPerPx
        const named = lock && wide >= NAME_MIN_PX && tall >= WORDS_MIN_PX
        const priced = lock && sale !== null && wide >= PRICE_MIN_PX && tall >= WORDS_MIN_PX
        // 0591: A SQUARE OF PORTS STANDS OUT FROM AN EMPTY STEP. Ports: lighter, a whole brass edge, brass words and how many ports. A step
        // (no harbour in it; it leads to a square that has some): darker, a broken slate edge, slate words and "No ports here".
        const selling = q.forSale && sale !== null
        const step = selling && q.use === 'step'
        const ink = step ? STEP : BRASS
        const holds = selling && sale ? (step || !q.harbours ? sale.noPorts : sale.ports(q.harbours)) : null
        return (
          <g key={q.id} data-testid="map-square-closed" data-square={q.id} data-for-sale={selling ? 'true' : undefined} data-use={selling ? (q.use ?? undefined) : undefined}>
            <rect x={q.lon} y={-(q.lat + n)} width={n} height={n} fill="rgb(8 12 22)" fillOpacity={selling ? (step ? 0.8 : 0.66) : 0.86} />
            <rect
              x={q.lon}
              y={-(q.lat + n)}
              width={n}
              height={n}
              fill="none"
              stroke={selling ? ink : 'rgb(148 163 184)'}
              strokeOpacity={selling ? (step ? 0.6 : 0.9) : 0.35}
              strokeWidth={selling && !step ? 2 : 1}
              strokeDasharray={step ? '4 4' : undefined}
              vectorEffect="non-scaling-stroke"
            />
            {lock && (
              <g transform={`translate(${cx} ${named || (priced && q.forSale) ? cy - font : cy}) scale(${s})`}>
                <path d={LOCK_SHACKLE} fill="none" stroke="rgb(203 213 225)" strokeWidth={1.6} />
                <rect x={-6} y={-1} width={12} height={9} rx={1.5} fill="rgb(203 213 225)" />
              </g>
            )}
            {named && (
              <text x={cx} y={cy + font * 1.4} textAnchor="middle" fontSize={font} fill="rgb(203 213 225)">
                <tspan x={cx}>{properName('sea', q.name, q.name)}</tspan>
                {q.forSale && sale ? (
                  <>
                    <tspan x={cx} dy={font * 1.25} fill={ink} data-testid="map-square-price-mark">
                      {sale.word} {sale.price}
                    </tspan>
                    <tspan x={cx} dy={font * 1.25} fill={ink} fillOpacity={step ? 0.8 : 1} data-testid="map-square-holds">
                      {holds}
                    </tspan>
                  </>
                ) : (
                  <tspan x={cx} dy={font * 1.25} fillOpacity={0.75}>
                    {closedWord}
                  </tspan>
                )}
              </text>
            )}
            {!named && priced && q.forSale && sale && (
              <text x={cx} y={cy + font * 1.4} textAnchor="middle" fontSize={font} fill={ink} data-testid="map-square-price-mark">
                {sale.price}
              </text>
            )}
          </g>
        )
      })}
      {lifted && (
        <g key={`opened-${lifted.id}`} data-testid="map-square-opened" data-square={lifted.id}>
          <rect x={lifted.lon} y={-(lifted.lat + n)} width={n} height={n} fill="rgb(8 12 22)" fillOpacity={0}>
            <animate attributeName="fill-opacity" from="0.86" to="0" dur="1.6s" fill="freeze" />
          </rect>
          <rect x={lifted.lon} y={-(lifted.lat + n)} width={n} height={n} fill="none" stroke={BRASS} strokeWidth={3} strokeOpacity={0} vectorEffect="non-scaling-stroke">
            <animate attributeName="stroke-opacity" from="1" to="0" dur="2.6s" fill="freeze" />
          </rect>
        </g>
      )}
    </g>
  )
}
