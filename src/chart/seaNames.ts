// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE SEAS' NAMES — which waters ask to be named at this zoom, and where. PURE.
//
// ── §7B, ANSWERED FIRST ────────────────────────────────────────────────────────────────────────
// WHAT IT IS   one concept: A NAMED WATER AS A LABEL REQUEST — data/seas.json's 51 seas turned
//              into the same `LabelRequest`s a port's name is, so the ONE planner (./labels.ts)
//              keeps a sea's name off every harbour's mark and name. There is no second collision
//              rule and no second text layer: `LabelsLayer` paints what `planLabels` returns.
// WHERE        src/chart, beside ./labels.ts and ./roadsteads.ts — the DECISION about what is on
//              the paper is data, and data is what a plain Node spec can hold to account
//              (tests/map.atmosphere.spec.ts reads data/seas.json off disk and runs this).
// SECOND CALLER  `ChartCanvas` today; the minimap deliberately not (its 144 px cannot set a word).
//              A future "waters ahead" highlight would read `MapSea.at` from here, not re-parse.
// WRONG SHAPE  a sea-name layer with its own placement — two planners that disagree about which
//              names fit, which is the defect ./labels.ts was written to end.
//
// ── WHAT THE DATA IS, AND IS NOT ───────────────────────────────────────────────────────────────
// `centroid` is, in the file's own words, "a hand-placed label anchor for map rendering, NOT a
// surveyed centroid". That is exactly a label's anchor, copied. `kind` is READ OFF THE NAME —
// the file has no rank column, and a water the data calls an Ocean is set at every zoom while a
// sea waits for `SEA_NAME_SPAN_LIMIT`. If the file ever grows a rank, this is the one place to
// read it instead. `danger` and `note` are the server's business on a voyage (`MapWater`), not a
// backdrop's, and are not carried.
//
// Tolerant like ./coastlineBuild.ts: a malformed row is skipped, never thrown — a backdrop may
// not take the chart down.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

import { project } from '../lib/geo'
import { properName } from '../lib/i18n'
import { SEA_NAME_SPAN_LIMIT } from './chartView'
import { GLYPH } from './glyphs'
import { LABEL_PRIORITY, type LabelRequest } from './labels'
import type { MapSea } from './mapTypes'

interface SeaSource {
  readonly id?: unknown
  readonly name?: unknown
  readonly centroid?: { readonly lat?: unknown; readonly lon?: unknown }
}

/** Every well-formed sea in a parsed data/seas.json, in the file's own order. */
export function mapSeasOf(json: unknown): MapSea[] {
  const rows = (json as { seas?: unknown })?.seas
  if (!Array.isArray(rows)) return []
  const out: MapSea[] = []
  for (const row of rows as SeaSource[]) {
    const lat = row?.centroid?.lat
    const lon = row?.centroid?.lon
    if (typeof row?.id !== 'string' || typeof row?.name !== 'string') continue
    if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) continue
    out.push({
      id: row.id,
      name: row.name,
      at: { lat, lon },
      kind: /\bOcean\b/.test(row.name) ? 'ocean' : 'sea',
    })
  }
  return out
}

/**
 * The names the water asks for at this span — an ocean at every zoom, a sea once the frame is
 * inside `SEA_NAME_SPAN_LIMIT`. Every request is CENTRED on its anchor (there is no glyph), set
 * in the sea tone at the sea sizes, and at `LABEL_PRIORITY.sea`, below every harbour, so the
 * planner places them last and drops any that would touch a name or a mark.
 *
 * Off-glass anchors are dropped here rather than by the frame test, for the reason
 * `mapLabelRequests` gives: asking the planner about water that is not on the paper is a
 * question whose answer is already known.
 */
export function seaNameRequests(
  seas: readonly MapSea[],
  view: { x: number; y: number; width: number; height: number },
  /** False for a second copy of the sheet's window: the ocean is brought into view ONCE, on the first copy. */
  standIn = true,
): LabelRequest[] {
  const requests: LabelRequest[] = []
  const showSeas = view.width <= SEA_NAME_SPAN_LIMIT
  // the ocean whose water this frame is in: the nearest anchor to the frame's middle (the others are not in view)
  const cx = view.x + view.width / 2
  const cy = view.y + view.height / 2
  const nearest = seas
    .filter((x) => x.kind === 'ocean')
    .map((x) => ({ id: x.id, d: Math.hypot(project(x.at).x - cx, project(x.at).y - cy) }))
    .sort((a, b) => a.d - b.d)[0]?.id
  for (const sea of seas) {
    if (sea.kind === 'sea' && !showSeas) continue
    let at = project(sea.at)
    const off = at.x < view.x || at.x > view.x + view.width || at.y < view.y || at.y > view.y + view.height
    // AN OCEAN'S NAME STANDS IN THE WATER YOU CAN SEE (2026-12-04, the mock's "Atlantic Ocean"): its hand-placed anchor is mid-ocean,
    // far outside a harbour-sized frame, and a name that waits for it is never read. Off the glass, it stands on the glass's side that
    // FACES the anchor (the ray from the frame's middle to the anchor, held inside the frame); a sea (whose bounds are not known) is
    // still only named where its anchor is. The planner still drops it before it covers a mark or a name.
    if (off) {
      if (sea.id !== nearest || !standIn) continue
      const dx = at.x - cx
      const dy = at.y - cy
      const k = Math.min(1, dx === 0 ? Infinity : (view.width * 0.3) / Math.abs(dx), dy === 0 ? Infinity : (view.height * 0.4) / Math.abs(dy))
      at = { x: cx + dx * k, y: cy + dy * k }
    }
    requests.push({
      id: `sea:${sea.id}`,
      text: properName('sea', sea.name, sea.name),
      at,
      priority: sea.kind === 'ocean' ? LABEL_PRIORITY.ocean : LABEL_PRIORITY.sea,
      tone: 'sea',
      placement: 'centred',
      // give (2026-11-15, "some names aren't showed"): a line up or down, then a third of its width aside (./labels.ts
      // `centredNear`), before a water's name is dropped; an ocean is wide water and takes four lines (still inside it)
      slackLines: sea.kind === 'ocean' ? 4 : 1,
      sizePx: sea.kind === 'ocean' ? GLYPH.oceanNameSize : GLYPH.seaNameSize,
      spacingEm: GLYPH.seaNameSpacingEm,
    })
  }
  return requests
}
