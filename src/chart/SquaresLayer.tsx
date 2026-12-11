// THE CLOSED SQUARES (owner row 413, 0570): every closed square on the glass drawn dark, with a lock and, when the square
// is large enough on the glass, its name and the word for it. Drawn in the view's own units (x = longitude, y = minus the
// latitude), over the marks and the names: nothing of a closed square shows through. What is in one (a port, a ship, a sea
// name) is not handed to the chart at all (./squares.ts); this only paints the dark. The squares are the server's.
import type { ViewBox } from '../lib/geo'
import { closedSquaresIn, type MapSquares } from './squares'

/** A lock, in a 16 x 16 box centred on 0,0: the shackle and the body. */
const LOCK_SHACKLE = 'M -4 -1 V -4 A 4 4 0 0 1 4 -4 V -1'
const LOCK_PX = 16
/** A square narrower than this on the glass shows its lock alone. */
const NAME_MIN_PX = 90

export function SquaresLayer({ squares, box, unitsPerPx, closedWord, lock = true }: {
  squares: MapSquares
  box: ViewBox
  unitsPerPx: number
  closedWord: string
  /** The lock and the name; false (the minimap) draws the dark alone. */
  lock?: boolean
}) {
  const closed = closedSquaresIn(squares, { minLon: box.x, maxLon: box.x + box.width, minLat: -(box.y + box.height), maxLat: -box.y })
  const n = squares.size
  const s = unitsPerPx * (LOCK_PX / 16)
  const named = lock && n / unitsPerPx >= NAME_MIN_PX
  const font = 11 * unitsPerPx
  return (
    <g data-testid="map-squares" pointerEvents="none">
      {closed.map((q) => {
        const cx = q.lon + n / 2
        const cy = -(q.lat + n / 2)
        return (
          <g key={q.id} data-testid="map-square-closed" data-square={q.id}>
            <rect x={q.lon} y={-(q.lat + n)} width={n} height={n} fill="rgb(8 12 22)" fillOpacity={0.86} />
            <rect
              x={q.lon}
              y={-(q.lat + n)}
              width={n}
              height={n}
              fill="none"
              stroke="rgb(148 163 184)"
              strokeOpacity={0.35}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
            {lock && (
              <g transform={`translate(${cx} ${named ? cy - font : cy}) scale(${s})`}>
                <path d={LOCK_SHACKLE} fill="none" stroke="rgb(203 213 225)" strokeWidth={1.6} />
                <rect x={-6} y={-1} width={12} height={9} rx={1.5} fill="rgb(203 213 225)" />
              </g>
            )}
            {named && (
              <text x={cx} y={cy + font * 1.4} textAnchor="middle" fontSize={font} fill="rgb(203 213 225)">
                <tspan x={cx}>{q.name}</tspan>
                <tspan x={cx} dy={font * 1.25} fillOpacity={0.75}>
                  {closedWord}
                </tspan>
              </text>
            )}
          </g>
        )
      })}
    </g>
  )
}
