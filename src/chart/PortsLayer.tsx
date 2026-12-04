import { memo } from 'react'
import { project, type LatLon } from '../lib/geo'
import type { PortMark, PortRole } from './chartModel'
import { GREAT_PORT_TIER } from './chartView'
import { GLYPH, harbourLightGlow, harbourLightHalo, lozengePath, portMarkScale, portStrokeWidth } from './glyphs'
import { nightStyle } from './sun'

// GLYPH 1 — THE PORT, in two weights and five RANKS.
//
// DESIGN §E.5: "Ports the fleet is not using are quieter than ports it is." So one shape, two
// WEIGHTS: a hollow triangle in faint ink for a port nothing of yours touches, a filled brass one
// for a port a fleet is at or bound for. Which is which comes from `portRoles` on the chart model —
// the same table the label engine ranks by, so a loud glyph and a high-priority label can never
// disagree.
//
// On top of the weight, the RANK is the port's own `size_tier`, on two channels that ./glyphs.ts
// owns: `portMarkScale` (how big) and `portStrokeWidth` (how firm the line). That is what keeps 214
// harbours legible — the eye reads the great ports first because they are drawn bigger and firmer,
// not because someone hand-picked a list.
//
// IT WAS ONE CHANNEL AND TOO NARROW A ONE. Measured on the running chart at 390 px, a tier-3 mark
// came out 6.77 px wide against a tier-5 at 8.50 px, in the same colour and at the same 1.2 px line
// weight: 26% apart, which at arm's length is 214 identical triangles. Both ramps widened together
// (glyphs.ts carries the numbers and what was rejected); nothing here decides anything new, and no
// new notion of "important" was invented — `size_tier` was already the metric, and PORT_TIER_BANDS
// was already using it to decide which ports are on the sheet at all.
//
// `marks` is EVERY port on the glass (chartModel.portMarks), each already decided FULL or DOT by
// the zoom's tier floor. This layer draws exactly what it is handed and makes no decision of its
// own about what belongs on the sheet.
//
// ROW 94 (2026-09-14, the owner: "all the ports in the game when i zoom out, it can be a dot,
// then once zoomed in i will be able to see the marker"): a port below the zoom's tier floor is
// not left off the sheet any more — it is drawn as a DOT, `GLYPH.portDotRadius`, in the quiet
// ink, no ring, no name, no roads, no tap. Same `<g data-port-code>`, same identity, the dot is that
// harbour's rendering at this zoom and it becomes the triangle on the zoom ladder the tier bands
// already define. `data-port-mark` says which it is, so a drive can count both.
//
// THE MARK'S POSITION IS WRITTEN ON THE GROUP (`data-port-x`, `data-port-y`, chart units) for
// the same reason `data-port-code` is: a mark's `d` is a shape and not a coordinate, and the
// landfall spec (row 92) has to read where each harbour was actually drawn.
//
// THE SUN (2026-10-14, ./sun.ts). Every harbour's group carries `--night` — 1 where the Sun is
// down over it, 0 where it is up, the twilights between — and the inks read it (`.bv-sun-core`, src/index.css). On the paper
// chart (2026-12-03, ./paperChartCss.ts) both inks are the paper's ink, so a city is a small ink dot by day and by night, and
// nothing here holds a colour — the group holds one number.
//
// THIS LAYER DRAWS MARKS AND NOTHING ELSE. No text (labels are placed as a set by ./labels.ts and
// drawn by LabelsLayer — a label placed here could not know what the next port is about to print)
// and no handler at all (taps are resolved by one nearest-wins hit test on the surface,
// ./hitTest.ts). There is nothing in this file that could ever grow into an order.

/**
 * MEMOISED, AND THAT IS A FRAME-RATE DECISION (2026-10-12: *"the game looks stuck. optimize it so
 * that it is smoothe"*). A harbour does not move. A fleet drifts between reads, so the chart
 * re-renders on a clock — and without this, every one of those frames also rebuilt 252 harbours,
 * which at the globe is now 252 x 3 circles of light for a picture that is identical to the last
 * one. The props here change only when the zoom, the pan, the roles or the Sun (once a minute)
 * change; `marks` and `portRoles` are already memoised upstream by ./chartModel.ts, so the
 * comparison holds.
 */
/**
 * HER HQ'S FLAG (the owner, 2026-11-30: "my HQ should be visible on map"): a brass pennant on a staff standing on the city's mark,
 * drawn at every zoom (a dot or a full mark), so her HQ cities read from across the world. Brass is "yours" on this chart.
 * `slot` 1 is her first HQ (her capital). Sizes are screen pixels, like every glyph here.
 */
function HqFlag({ code, x, y, base, slot, px, unitsPerPx }: { code: string; x: number; y: number; base: number; slot: number; px: (n: number) => number; unitsPerPx: number }) {
  const foot = y - px(base)
  const top = foot - px(20)
  return (
    <g data-testid="map-port-hq" data-hq-port={code} data-hq-slot={slot} pointerEvents="none">
      {/* HER CITY'S LIGHT, ALWAYS ON (the owner, 2026-11-30: "there aren't light on map on my city - HQ"): a brass light, a great harbour's
          size and half again and never under 30 px, that the Sun does not put out */}
      <circle cx={x} cy={y} r={Math.max(harbourLightHalo(5, unitsPerPx) * 1.5, px(30))} className="fill-accent/20" data-hq-light="bloom" />
      <circle cx={x} cy={y} r={Math.max(harbourLightGlow(5, unitsPerPx) * 1.5, px(15))} className="fill-accent/40" data-hq-light="glow" />
      <circle cx={x} cy={y} r={px(GLYPH.portDotRadius * 1.6)} className="fill-accent" data-hq-light="core" />
      {/* the ring: brass round the city, read from across the sheet before the flag is */}
      <circle cx={x} cy={y} r={px(11)} className="fill-accent/15 stroke-accent" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      <line x1={x} y1={foot} x2={x} y2={top} className="stroke-ink" strokeWidth={2} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path d={`M ${x} ${top} L ${x + px(14)} ${top + px(4.5)} L ${x} ${top + px(9)} Z`} className="fill-accent stroke-chart-sea" strokeWidth={1} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </g>
  )
}

export const PortsLayer = memo(function PortsLayer({
  marks,
  portRoles,
  selectedCode,
  unitsPerPx,
  dotsOnly,
  quiet,
  sun,
}: {
  marks: readonly PortMark[]
  portRoles: ReadonlyMap<string, PortRole>
  selectedCode: string | null
  unitsPerPx: number
  /** Pulled back past `DOT_SPAN_DEG`: a city is its dot and NOTHING else — no ring. */
  dotsOnly: boolean
  /** The harbours drawn as a quiet dot on this glass (./chartModel.ts `quietHarbours`); absent: none. */
  quiet?: ReadonlySet<string>
  /** Where the Sun is overhead (./sun.ts), for each harbour's `--night`. */
  sun: LatLon
}) {
  const px = (n: number) => n * unitsPerPx
  // YOURS LAST, so the brass mark of a harbour your fleet lies in is painted over every neighbour.
  const ordered = [...marks].sort((a, b) => Number(portRoles.has(a.port.code)) - Number(portRoles.has(b.port.code)))

  return (
    <>
    <g data-testid="map-ports">
      {ordered.map(({ port, full: hasMark }) => {
        const { x, y } = project(port)
        const night = nightStyle(port, sun)
        // AT THE WIDEST SPAN A CITY IS ITS DOT AND NOTHING ELSE.
        const full = hasMark && !dotsOnly
        // A QUIET DOT (./chartModel.ts `quietHarbours`): the core alone, no light.
        if (full && quiet?.has(port.code)) {
          return (
            <g key={port.code} data-port-code={port.code} data-port-tier={port.sizeTier} data-port-kind={port.kind} data-port-capital={port.capital ? 'yes' : undefined} data-port-hq={port.hq} data-port-mark="quiet" data-port-x={x} data-port-y={y} style={night}>
              <circle cx={x} cy={y} r={px(GLYPH.portDotRadius)} className="bv-sun-core bv-sun-day-dot fill-harbour-light" pointerEvents="none" />
            </g>
          )
        }
        if (!full) {
          // THE DOT — the harbour at a zoom too wide for its mark: nameless, roadless, and not a target (chartModel.ts says why).
          return (
            <g
              key={port.code}
              data-port-code={port.code}
              data-port-tier={port.sizeTier}
              data-port-kind={port.kind} data-port-capital={port.capital ? 'yes' : undefined} data-port-hq={port.hq}
              data-port-mark="dot"
              data-port-x={x}
              data-port-y={y}
              style={night}
            >
              <circle
                cx={x}
                cy={y}
                r={px(GLYPH.portDotRadius)}
                className="bv-sun-core bv-sun-day-dot fill-harbour-light"
                pointerEvents="none"
              />
            </g>
          )
        }
        const active = portRoles.has(port.code)
        const selected = selectedCode === port.code
        // drawn a little bigger than the ramp (the owner, 2026-11-15: "city icon slightly bigger"; glyphs.ts `markGrowth`)
        const scale = portMarkScale(port.sizeTier) * GLYPH.markGrowth
        // A HARBOUR IS A SMALL INK DOT (2026-12-03, the paper chart): bigger for a bigger port, brass with an ink edge where one of
        // her fleets is using it. A place at sea (SEA_PLACE) keeps its hollow lozenge: no quay, no dot.
        const r = px((active ? GLYPH.loudPortHalfWidth : GLYPH.quietPortHalfWidth) * scale * 0.62)

        return (
          <g
            key={port.code}
            data-port-code={port.code}
            data-port-tier={port.sizeTier}
            data-port-kind={port.kind} data-port-capital={port.capital ? 'yes' : undefined} data-port-hq={port.hq}
            data-port-mark="full"
            data-port-x={x}
            data-port-y={y}
            style={night}
          >
            {port.kind === 'SEA_PLACE' ? (
              <path
                d={lozengePath(x, y, px(GLYPH.quietPortHalfWidth * scale), px(GLYPH.quietPortHeight * scale))}
                className={active ? 'fill-accent stroke-ink' : 'fill-transparent stroke-ink'}
                strokeWidth={portStrokeWidth(port.sizeTier)}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            ) : (
              <circle
                cx={x}
                cy={y}
                r={r}
                className={active ? 'fill-accent stroke-ink' : 'fill-ink stroke-chart-day-sea'}
                strokeWidth={active ? 1.4 : 1}
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
                data-port-dot=""
              />
            )}

            {/* ROW 90 — A GREAT HARBOUR WEARS A RING. The two ramps make Lisbon 1.75× Setúbal,
                which is a difference you measure; a thin ring round the 35 tier-5 marks is one
                you see from across the room. Hollow, faint ink, never brass: brass is "yours". */}
            {port.sizeTier >= GREAT_PORT_TIER && (
              <circle
                cx={x}
                cy={y}
                r={px(GLYPH.greatPortRingRadius)}
                className="fill-none stroke-ink/55"
                strokeWidth={GLYPH.glyphStroke * 0.7}
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
                data-testid="map-port-ring"
              />
            )}

            {selected && (
              <g pointerEvents="none" data-testid="map-destination-ring">
                {/* the mock's destination: a cream collar under a bold red ring, so it reads on land and on sea */}
                <circle cx={x} cy={y} r={px(GLYPH.destinationRingRadius + 4)} className="fill-none stroke-paper-chart-sea" strokeWidth={GLYPH.glyphStroke * 4.2} strokeOpacity={0.9} vectorEffect="non-scaling-stroke" />
                <circle cx={x} cy={y} r={px(GLYPH.destinationRingRadius + 4)} className="fill-none stroke-paper-chart-route" strokeWidth={GLYPH.glyphStroke * 2} vectorEffect="non-scaling-stroke" />
              </g>
            )}
          </g>
        )
      })}
    </g>
    {/* THE CITIES THE FLEET IN HAND CAN SAIL TO (owner 2026-12-01: "the cities that i can go, marked in a different color"): a green ring in a
        layer of its own, under the HQ flags, at every zoom; it takes no press (the city's own group answers it) and moves nothing */}
    <g data-testid="map-reach">
      {ordered.map(({ port }) => {
        if (!port.reach) return null
        const { x, y } = project(port)
        return (
          <circle key={port.code} data-testid="map-port-reach" data-reach-port={port.code} cx={x} cy={y} r={px(9)} className="fill-success/10 stroke-success" strokeWidth={2} vectorEffect="non-scaling-stroke" pointerEvents="none" />
        )
      })}
    </g>
    {/* HER HQ CITIES (owner 2026-11-30), a layer of their own over the cities: each city's own group stays its dot or its mark */}
    <g data-testid="map-hqs">
      {ordered.map(({ port, full: hasMark }) => {
        if (port.hq === undefined) return null
        const { x, y } = project(port)
        const full = hasMark && !dotsOnly && !quiet?.has(port.code)
        const base = full ? (portRoles.has(port.code) ? GLYPH.loudPortHeight : GLYPH.quietPortHeight) * portMarkScale(port.sizeTier) * GLYPH.markGrowth * 0.5 : GLYPH.portDotRadius
        return <HqFlag key={port.code} code={port.code} x={x} y={y} base={base} slot={port.hq} px={px} unitsPerPx={unitsPerPx} />
      })}
    </g>
    </>
  )
})
