import { useId, useMemo, type ReactNode } from 'react'
import { compassRose, neatline, paperGround, rhumbLines } from './paperChartArt'

// THE PAPER CHART'S FRAME, AND THE COMPASS ROSE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md).
//
// `PaperChartFrame` is the SHEET: vellum, rhumb lines fanning from the rose, the rose, the neatline. What is charted goes
// BETWEEN the rhumb lines and the rose as SVG children (the land, a course): src/chart/SmallPaperChart.tsx draws the game's real
// coast there. `mini` is the small sheet on a paper (plain ground, a double rule, an eight-point rose); otherwise the full
// sheet with its stains, folds and ticked border. The frame is `w` × `h` in its own units and scales to the width it is given.
// `over` is HTML laid over the sheet (a port's name in the name face), like a scene's plates: the chart itself has no text.
// It has an accessible name (`label`): "Course, Lisbon to Seville".

export function PaperChartFrame({
  w,
  h,
  mini = false,
  rose,
  label,
  children,
  over,
  className = '',
  ...rest
}: {
  w: number
  h: number
  mini?: boolean
  /** where the rose stands, in the frame's units, and its radius */
  rose: { x: number; y: number; r: number }
  label: string
  /** SVG, in the frame's units: the land and the course */
  children?: ReactNode
  /** HTML laid over the sheet */
  over?: ReactNode
  className?: string
} & { 'data-testid'?: string }) {
  const id = useId().replace(/:/g, '')
  const under = useMemo(() => paperGround(id, w, h, mini) + rhumbLines(rose.x, rose.y, rose.r, w, h, mini), [id, w, h, mini, rose.x, rose.y, rose.r])
  const top = useMemo(() => compassRose(rose.x, rose.y, rose.r, mini) + neatline(w, h, mini), [w, h, mini, rose.x, rose.y, rose.r])
  return (
    <div className={`relative w-full overflow-hidden ${className}`} style={{ aspectRatio: `${w} / ${h}` }} data-paper-chart={mini ? 'mini' : 'sheet'} {...rest}>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" role="img" aria-label={label} className="absolute inset-0 block">
        <g dangerouslySetInnerHTML={{ __html: under }} />
        {children}
        <g dangerouslySetInnerHTML={{ __html: top }} />
      </svg>
      {over !== undefined && <div className="pointer-events-none absolute inset-0">{over}</div>}
    </div>
  )
}

/** The compass rose alone: an ornament on the desk, a "north" beside a bearing. Decoration unless `label` names it. */
export function CompassRose({ size = 64, mini = false, label, className = '' }: { size?: number; mini?: boolean; label?: string; className?: string }) {
  const art = useMemo(() => compassRose(0, 0, 40, mini), [mini])
  return (
    <svg
      viewBox="-46 -56 92 104"
      width={size}
      height={(size * 104) / 92}
      role={label === undefined ? undefined : 'img'}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      className={`shrink-0 ${className}`}
      data-compass-rose=""
      dangerouslySetInnerHTML={{ __html: art }}
    />
  )
}
