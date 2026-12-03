import { useId } from 'react'
import type { SkylineKind } from './skylineKinds'
import { SKYLINE_FRAME, SKYLINES } from './skylineShapes'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A HARBOUR'S SKYLINE — the one picture of a place (docs/design/visual-overhaul-2026-11-23.md, principle 7:
// "HQ, a harbour's tray, the yard and the Land site each get one picture: a drawn SVG skyline or scene in the
// night-sea palette, from a small set of regional silhouettes").
//
// WHAT IT IS   one concept: THE REGIONAL SILHOUETTES. Six skylines, each drawn here from a handful of plain shapes
//              (a house, a gable, a dome, a minaret, a spire, a pagoda's tier, a palm), seen at dusk across the
//              water: a far row in faint ink, a near row in the night's own ground, a gold glow on the horizon and
//              its light on the water. Our own shapes, copied from nowhere; no bitmap, no new dependency.
// WHICH ONE    `skylineOf(culture)`: the served `ports.culture` (13 words, world.culture_faith) folded to six
//              pictures. THIS TABLE IS THE ONE AUTHORITY for which place looks like what; a caller hands the culture
//              and never picks a picture itself. A culture the table does not name is drawn as the latin harbour.
// WHERE        the design system, pure props, like `Flag`: it is handed the kind and draws it, and reads no store.
//              Its callers today: the Map's harbour tray (features/map/SendFleet.tsx) and HQ's title bar (slice 7,
//              features/city/CityScreen.tsx, `Sheet backdrop`). The yard and the Land site are the overhaul's later slices.
// IT SAYS NOTHING. The picture is decoration (`aria-hidden`): the place's name and flag are the tray's head.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

// the frame and the six pictures' shapes: skylineShapes.ts (shared with PortScene)
const { W, H, G } = SKYLINE_FRAME

/** THE PICTURE. `kind` from `skylineOf(culture)`; the band takes its container's width, at `height` px. */
export function Skyline({
  kind,
  height = 72,
  className = '',
  'data-testid': testId,
}: {
  kind: SkylineKind
  height?: number
  className?: string
  'data-testid'?: string
}) {
  const id = useId().replace(/:/g, '')
  const art = SKYLINES[kind]
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
      width="100%"
      height={height}
      aria-hidden="true"
      className={`block ${className}`}
      data-testid={testId}
      data-skyline={kind}
    >
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--color-surface-2)" />
          <stop offset="0.72" stopColor="color-mix(in srgb, var(--color-accent) 22%, var(--color-surface-2))" />
          <stop offset="1" stopColor="color-mix(in srgb, var(--color-accent) 34%, var(--color-surface-2))" />
        </linearGradient>
        <linearGradient id={`${id}-sea`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="color-mix(in srgb, var(--color-chart-sea) 80%, var(--color-accent))" />
          <stop offset="1" stopColor="var(--color-chart-sea)" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width={W} height={G} fill={`url(#${id}-sky)`} />
      {/* the evening star */}
      <circle cx={W * 0.82} cy={13} r={1.4} fill="var(--color-accent)" fillOpacity={0.8} />
      <g transform={`translate(0 ${G * 0.12}) scale(1 0.88)`} fill="var(--color-ink-faint)" fillOpacity={0.22}>
        {art.far.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <g fill="var(--color-bg)">
        {art.near.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <rect x="0" y={G} width={W} height={H - G} fill={`url(#${id}-sea)`} />
      {/* the horizon's light on the water */}
      <g stroke="var(--color-accent)" strokeLinecap="round" strokeOpacity={0.4} strokeWidth={1}>
        <path d={`M${W * 0.18} ${G + 4}h22M${W * 0.46} ${G + 6}h30M${W * 0.72} ${G + 4}h18M${W * 0.3} ${G + 10}h14M${W * 0.6} ${G + 12}h20`} />
      </g>
      <path d={`M0 ${G}H${W}`} stroke="var(--color-accent)" strokeOpacity={0.35} strokeWidth={0.8} />
    </svg>
  )
}
