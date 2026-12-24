import { Corner, Icon, Row } from '../../components/ui'
import { FleetRow } from '../../components/fleet'
import { fleetLine } from '../../domain/fleet'
import { useWorld } from '../../live/worldStore'
import { CHART_CHROME, type ChartModel, type MapPort } from '../../chart'
import { FleetHull } from './FleetHull'
import { useT } from '../../lib/i18n'

// THE FLEETS PILL, TOP-LEFT — `⛵ 1`, and a list when it is pressed.
//
// docs/UI_DIRECTION.md §6, MAP: "Fold: the Fleets panel to a pill `⛵ 1` that opens a `Corner`
// list." The old panel was a `MapPanel` — `OverlayPanel` + `Collapsible` + an absolutely-placed
// close button over the fold's header — with a `compact` flag deciding whether it opened by
// default. A `Corner` is the primitive that shape was reaching for: a 44px pill that says what is
// inside it, a fold chevron, glass over the sea, and it never closes, so it can never be lost.
//
// One row per fleet, the compact `FleetRow`: her name and the one line every screen prints for her
// (domain/fleet `fleetLine`: the port she lies in, or where she is going and when), read off the
// served fleet the chart drew her from. No tonnage, no cargo, no condition: those are the Fleets tab's job, and a map that starts
// answering them stops being a map. Pressing a row SELECTS (DESIGN §E.5 says so in as many words);
// the screen also brings the chart to her, which is a view change and nothing else.
//
// `CHART_CHROME` is spread onto the corner for the two jobs it always does: a press here never
// pans the chart, and `useChromeBoxes` measures the box into `keepOut`, so no harbour's name is
// printed under the pill.
export function FleetsCorner({
  model,
  portsByCode,
  selectedId,
  nowMs,
  onSelect,
}: {
  model: ChartModel
  /** The WHOLE port table: a fleet bound for a port off the glass still has to be able to name it. */
  portsByCode: ReadonlyMap<string, MapPort>
  selectedId: string | null
  nowMs: number
  onSelect: (id: string) => void
}) {
  const t = useT()
  const fleets = model.fleets
  // the served fleets the chart's marks were made from (chart/liveWorld.ts): the line is read off the fleet, never off her mark
  const served = useWorld((s) => s.fleets)
  const portName = (code: string) => portsByCode.get(code)?.name ?? code
  return (
    <Corner
      slot="top-left"
      mark={<Icon name="ship" size={20} className="text-accent" />}
      label={String(fleets.length)}
      // ON A PHONE THE OPEN LIST STOPS SHORT OF THE ZOOM COLUMN (2026-11-14): Corner's own 70 % ran 26 px under the
      // Regions button at 320. 8.5rem is that column (its widest word, the two insets and a gap).
      className="pointer-events-auto max-sm:max-w-[calc(100%-8.5rem)]!"
      data-testid="map-fleets-corner"
      {...CHART_CHROME}
    >
      {fleets.length === 0 ? (
        <Row tone="muted" hairline={false} label={t('map.noFleets')} />
      ) : (
        fleets.map((f, i) => {
          const own = served.find((x) => x.id === f.fleet.id)
          if (!own) return null
          const line = fleetLine(own, portName, nowMs)
          return (
            <FleetRow
              key={f.fleet.id}
              size="compact"
              fleetId={f.fleet.id}
              // HER FLAGSHIP'S SILHOUETTE (slice 4), where a sail or an anchor glyph stood; in port or at sea is the line under her name.
              mark={<FleetHull fleet={f} />}
              name={f.fleet.name}
              line={line.text}
              battle={line.battle} notes={line.notes}
              hairline={i < fleets.length - 1}
              onPress={() => onSelect(f.fleet.id)}
              // SELECTED IS A SHAPE, NOT ONLY A SHADE: a brass wash and a brass bar at her left edge, as the chart rings her.
              selected={selectedId === f.fleet.id}
              tone={selectedId === f.fleet.id ? 'accent' : 'default'}
              className="rounded-control px-2"
              data-testid="map-fleet-row"
            />
          )
        })
      )}
    </Corner>
  )
}
