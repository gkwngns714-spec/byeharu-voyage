import { memo, useLayoutEffect, useRef, type RefObject } from 'react'
import { CHART_WIDTH, project, shortLonDelta, unproject, type LatLon } from '../lib/geo'
import { GLYPH } from './glyphs'
import { MapFlagDefs } from './MapFlagDefs'
import { flagSymbolId } from './flagSymbolStore'
import { FLAG_ADVANCE_EM, FLAG_HEIGHT_EM, NOTE_LINE_EM, type LabelTone, type PlacedLabel } from './labels'
import { setPlacedNames } from './placedNames'
import { nightStyle } from './sun'
import { useUnderway } from './underway'

// EVERY NAME ON THE CHART, DRAWN IN ONE PLACE.
//
// The positions are not computed here — they arrive already placed from ./labels.ts, which sees
// all of them at once and is the only thing that can therefore keep two apart. This layer just
// paints what it is handed, last of all, so a name is never under a coastline or a glyph.
//
// The `paint-order: stroke` trick draws a sea-coloured halo BEHIND the letters, which is what
// keeps a name readable where it crosses land without putting a box round it.
//
// ROW 90: the seas' names are in the SAME plan — placed last, at the lowest priority, centred on
// their anchors (./seaNames.ts) — and painted FIRST here, in their own group, so a water's name
// is ground under every place's name. ROW 93: a region's name (./regions.ts) is ground the same
// way, in the same group, and is only in the plan while the regions filter is on. Each label
// carries the size and spacing it was planned at
// (`sizePx`, `spacingEm`), so the box the planner kept clear is the box that is drawn.
//
// A FLEET'S NAME SAILS WITH HER (2026-10-20, owner row 169: *"smooth, not by ticks"*). The plan is
// made once a second, against the point the model drew her at; in between, ./underway.ts moves the
// name by the difference between where she is drawn NOW and that same point, so the name keeps its
// planned place beside a hull that is moving instead of catching up with her once a second. It is a
// MOVE and not a re-plan: the layout — which names fit, and on which side — is the planner's and is
// not re-decided on a frame. The shift is a fraction of a second of her passage: a pixel or two, far
// inside the clearance the planner kept, and it is applied to the name's whole group, so a stepped
// name's hairline back to her moves with it.
//
// THE SUN (2026-10-14): a name carries `--night` for the point it names, and its ink and halo mix
// from the night's tokens toward the day's dark mark on the day's water (`.bv-sun-name-*`,
// src/index.css) — the same one number every mark on this sheet reads.
//
// A HARBOUR'S FLAG (2026-10-18, the owner: "beside the name show flag"; then "the flag is too far
// away from the name of city, it looks unnatural") stands FIRST and SNUG: the flag at the box's
// left edge, the name set from FLAG_ADVANCE_EM after it, so the gap between them is FLAG_GAP_EM
// (~3.5 px) at every zoom — the name is anchored to the flag, never to an estimated far end (the
// estimate is a monospace advance and the face is a sans, so a flag placed at the box's far end
// stood a word's slack away from the letters). Flag and name are one unit, and a tap anywhere on it
// opens the city (./placedNames.ts → hitTest.ts `names`). The picture is one `<symbol>` per nation
// (./flagSymbolStore.ts), the same bundled file a tray's Flag draws, in the same 3:2 box.

/** Each tone's night class (the token the scheme defines) beside its Sun-mixing rule. */
const TONE: Record<LabelTone, string> = {
  fleet: 'fill-accent',
  'port-destination': 'fill-paper-chart-route',
  'port-active': 'bv-sun-name-active fill-ink',
  'port-quiet': 'bv-sun-name-quiet fill-ink-faint',
  sea: 'bv-sun-name-water fill-chart-sea-name',
  // A region's name (row 93) is ground like a sea's, in the same thinned ink, a size up.
  region: 'bv-sun-name-water fill-chart-sea-name',
  // A sea zone's name (the Seas filter): a place's ink and a city's pale day halo.
  zone: 'bv-sun-name-active fill-ink',
}

/**
 * A FLEET'S NAME, WHICH SAILS WITH HER (the header) — the same `Name`, in a group whose one
 * transform ./underway.ts writes on the frame: the letters and the leader move together because
 * they are both inside it.
 *
 * ITS OWN COMPONENT so that the two hundred harbour, water and region names on a sheet carry no
 * part of it. A name is one of these or the other for as long as it exists, so nothing swaps.
 */
function FleetName({ label, unitsPerPx, sun }: { label: PlacedLabel; unitsPerPx: number; sun: LatLon | null }) {
  const riding = useRef<SVGGElement | null>(null)
  // `from` is where the MODEL drew her, which is what the planner placed this name against; `at` is
  // where she is drawn now. The move is the difference, the short way round the sheet (a correction
  // across the antimeridian is a few miles, not a sweep of the world). A difference, and never the
  // point itself, so the name stays in whichever COPY of the sheet it was planned on.
  useUnderway(label.id.slice('fleet:'.length), null, (at, from) => {
    const el = riding.current
    if (!el) return
    if (!at || !from) {
      el.removeAttribute('transform')
      return
    }
    el.setAttribute(
      'transform',
      `translate(${shortLonDelta(from.lon, at.lon)} ${project(at).y - project(from).y})`,
    )
  })
  return <Name label={label} unitsPerPx={unitsPerPx} sun={sun} riding={riding} />
}

/**
 * THE SAME NAME, NOT DRAWN AGAIN (2026-11-15). The plan is made afresh on every frame of a pan (./ChartCanvas.tsx), so every
 * label arrives as a new object; but a name's place is in CHART units and a pan moves the view, not the name, so almost every
 * one is the same name in the same place. Since the names stay out further and are bigger (the owner, 2026-11-15) the widest
 * desktop view sets ~60 names and ~35 flags where it set ~20: compared by value, a pan re-renders only the names that
 * actually moved, came or went.
 */
function sameName(a: NameProps, b: NameProps): boolean {
  if (a.unitsPerPx !== b.unitsPerPx || a.sun !== b.sun || a.riding !== b.riding) return false
  const p = a.label
  const q = b.label
  if (p === q) return true
  return (
    p.id === q.id && p.text === q.text && p.tone === q.tone && p.side === q.side && p.x === q.x && p.y === q.y && p.anchor === q.anchor &&
    p.sizePx === q.sizePx && p.spacingEm === q.spacingEm && p.flag === q.flag &&
    p.box.x === q.box.x && p.box.y === q.box.y && p.box.width === q.box.width && p.box.height === q.box.height &&
    p.leader?.x1 === q.leader?.x1 && p.leader?.y1 === q.leader?.y1 && p.leader?.x2 === q.leader?.x2 && p.leader?.y2 === q.leader?.y2
  )
}

interface NameProps {
  label: PlacedLabel
  unitsPerPx: number
  sun: LatLon | null
  /** Set for a fleet's name only (`FleetName`): the group her glide moves. */
  riding?: RefObject<SVGGElement | null>
}

const Name = memo(function Name({
  label,
  unitsPerPx,
  sun,
  riding,
}: NameProps) {
  const size = label.sizePx * unitsPerPx
  // A NAME THAT STEPPED OUT OF THE CROWD CARRIES A HAIRLINE BACK TO ITS MARK (2026-10-20, the
  // owner: "Any way to see the cities all? Without overlapping?"). The planner decided the two
  // ends and kept the line clear of every other mark and name (./labels.ts `leaderOf`); this draws
  // it, under the letters, in the roads' own faint ink so it reads as chart furniture and never as
  // a course. Non-scaling, so it is a hairline at every zoom.
  const leader = label.leader && (
    <line
      x1={label.leader.x1}
      y1={label.leader.y1}
      x2={label.leader.x2}
      y2={label.leader.y2}
      className="bv-sun-road stroke-ink-faint/70"
      strokeWidth={GLYPH.graticuleStroke}
      vectorEffect="non-scaling-stroke"
      data-testid="map-label-leader"
    />
  )
  const text = (
    <text
      x={label.flag ? label.box.x + FLAG_ADVANCE_EM * size : label.x}
      y={label.y}
      fontSize={size}
      textAnchor={label.flag ? 'start' : label.anchor}
      dominantBaseline="middle"
      // A FLEET OF YOURS HAS NO HALO: her name stands on its own dark plate (below).
      className={`${label.tone === 'fleet' ? 'font-bold' : 'bv-sun-name-halo stroke-chart-sea'} font-mono ${TONE[label.tone]}`}
      strokeWidth={label.tone === 'fleet' ? 0 : GLYPH.labelHaloWidth * unitsPerPx}
      // ROUND, or the halo's default sharp corners leave a spike past the last stroke of an e, a k or an
      // r: every name grew a stray dash ("Le Havre-", "Seville-", measured 2026-11-14).
      strokeLinejoin="round"
      strokeLinecap="round"
      style={{
        paintOrder: 'stroke',
        letterSpacing: label.spacingEm > 0 ? `${label.spacingEm}em` : undefined,
        ...nightStyle(unproject({ x: label.x, y: label.y }), sun),
      }}
      data-label-id={label.id}
      data-label-side={label.side}
      data-label-tone={label.tone}
    >
      {label.text}
    </text>
  )
  if (label.note) {
    const noteSize = (label.noteSizePx ?? label.sizePx) * unitsPerPx
    return (
      <g style={nightStyle(unproject({ x: label.x, y: label.y }), sun)}>
        {text}
        <text
          x={label.x}
          y={label.box.y + label.box.height - (noteSize * NOTE_LINE_EM) / 2}
          fontSize={noteSize}
          textAnchor="middle"
          dominantBaseline="middle"
          className={`bv-sun-name-halo stroke-chart-sea font-mono ${TONE[label.tone]}`}
          strokeWidth={GLYPH.labelHaloWidth * unitsPerPx}
          strokeLinejoin="round"
          strokeLinecap="round"
          style={{ paintOrder: 'stroke' }}
          data-label-note={label.id}
        >
          {label.note}
        </text>
      </g>
    )
  }
  // HER FLEET'S NAME STANDS ON A PLATE (2026-12-03, the paper chart): dark, brass-edged, brass letters, so her fleets are the
  // brightest named things on the sheet and no harbour's name outweighs them. The plate is the planned box, padded.
  const pad = 3 * unitsPerPx
  const plate = label.tone === 'fleet' && (
    <rect
      x={label.box.x - pad}
      y={label.box.y - pad * 0.6}
      width={label.box.width + 2 * pad}
      height={label.box.height + 1.2 * pad}
      rx={4 * unitsPerPx}
      className="fill-desk stroke-accent"
      strokeWidth={1.2}
      vectorEffect="non-scaling-stroke"
      data-testid="map-fleet-plate"
    />
  )
  if (!label.flag) {
    // A FLEET'S NAME ALWAYS GETS THE GROUP, leader or not: it is the element her glide moves.
    return leader || riding ? (
      <g ref={riding} style={nightStyle(unproject({ x: label.x, y: label.y }), sun)}>
        {leader}
        {plate}
        {text}
      </g>
    ) : (
      text
    )
  }
  const flagHeight = FLAG_HEIGHT_EM * size
  // A CAPITAL'S FLAG ALONE (./labels.ts `flagOnlyFallback`): no letters, so no <text>; the group carries the id.
  const flagOnly = label.text === ''
  return (
    <g
      ref={riding}
      data-label-flag={label.flag}
      {...(flagOnly ? { 'data-label-id': label.id, 'data-label-flag-only': 'yes' } : {})}
      style={nightStyle(unproject({ x: label.x, y: label.y }), sun)}
    >
      {leader}
      {/* Drawn at a 30×20 box and scaled down to the label's size: the chart's units are tiny (a
          name is ~0.15 units tall), and Chrome rasterises a fraction of a unit to nothing. */}
      <use
        href={`#${flagSymbolId(label.flag)}`}
        width={30}
        height={20}
        transform={`translate(${label.box.x} ${label.y - flagHeight / 2}) scale(${flagHeight / 20})`}
        data-testid="map-label-flag"
      />
      {!flagOnly && text}
    </g>
  )
}, sameName)

/**
 * A NAME'S KEY: its id AND the copy of the sheet it is set on (2026-11-15). A harbour near the edge of a copy's window is
 * asked for on two copies at once (./ChartCanvas.tsx, THE COPIES) and planned twice, at x and x + 360; keyed by id alone
 * the two shared one key, and React left the loser's element on the glass, never updated again: on the 1920 px desktop,
 * zoomed in from the whole world, a flag planned at the globe's scale stood across the Mediterranean ten times its size.
 */
const keyOf = (label: PlacedLabel) => `${label.id}@${Math.floor((label.x + CHART_WIDTH / 2) / CHART_WIDTH)}`

export function LabelsLayer({
  labels,
  unitsPerPx,
  sun,
}: {
  labels: readonly PlacedLabel[]
  unitsPerPx: number
  /** Where the Sun is overhead (./sun.ts). */
  sun: LatLon | null
}) {
  const isGround = (l: PlacedLabel) => l.tone === 'sea' || l.tone === 'region' || l.tone === 'zone'
  const ground = labels.filter(isGround)
  const places = labels.filter((l) => !isGround(l))
  // The names actually drawn, for the map's tap (./placedNames.ts): a tap on a name opens its city.
  useLayoutEffect(() => setPlacedNames(labels, unitsPerPx), [labels, unitsPerPx])
  return (
    <>
      <MapFlagDefs codes={places.flatMap((l) => (l.flag ? [l.flag] : []))} />
      <g pointerEvents="none" data-testid="map-sea-names">
        {ground.map((label) => (
          <Name key={keyOf(label)} label={label} unitsPerPx={unitsPerPx} sun={sun} />
        ))}
      </g>
      <g pointerEvents="none" data-testid="map-labels">
        {places.map((label) =>
          label.tone === 'fleet' ? (
            <FleetName key={keyOf(label)} label={label} unitsPerPx={unitsPerPx} sun={sun} />
          ) : (
            <Name key={keyOf(label)} label={label} unitsPerPx={unitsPerPx} sun={sun} />
          ),
        )}
      </g>
    </>
  )
}
