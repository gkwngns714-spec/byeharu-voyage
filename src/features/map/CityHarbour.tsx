import { useMemo, type ReactNode } from 'react'
import { Row, SheetSection, Skeleton } from '../../components/ui'
import { FleetRow } from '../../components/fleet'
import { fleetLine } from '../../domain/fleet'
import { useWorld } from '../../live/worldStore'
import { formatInt } from '../../lib/format'
import { MerchantRow } from '../../live/MerchantRow'
import { merchantParts } from '../../live/merchantLine'
import { harbourSides } from '../../live/merchantGroups'
import type { PortMerchant } from '../../lib/rpc'
import { GoToLink, PlaceLine, type FleetOnChart, type MapPort } from '../../chart'
import { FleetHull } from './FleetHull'
import { useT } from '../../lib/i18n'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE CITY PANEL'S PORT TAB — the ships lying here, and the ships bound here
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, 2026-10-15: *"by clicking on part [port] it should show incomming ships, resting
// ships."* Two sections, and nothing else:
//
//     In port                                        5
//       [hull] Gaivota                                 ›
//       [⛵] Carreira da Guiné    12     2 h 14 min   ›
//            Casa de Aveiro · 3 ships     level  Resting
//     Incoming                                       3
//       [hull] Gaivota II                              ›
//            to Lisbon · 11m
//       [⛵] Costeiros do Sul     4         Ending     ›
//            Casa de Faro · 2 ships · to Lisbon · 11m
//
// YOURS FIRST in each section, because a player's own hull is the thing they are looking for;
// then the merchants, split by the ONE where-rule (src/live/merchantGroups.ts `harbourSides`,
// which asks src/domain/fleet/where.ts). A merchant away on the far side of her loop is in
// neither list — the owner's "stupid useless info". A row opens what a tap on that hull on the
// chart opens: your fleet's panel, or the merchant's read-only sheet. This file decides nothing;
// it is the markup of two served lists.
//
// This file retires `CityMerchants.tsx` (In port · Leaving · Arriving · Passing · Away, 2026-10-14).
export function CityHarbour({
  portCode,
  merchants,
  landed,
  here,
  bound,
  portsByCode,
  nowMs,
  onOpenMerchant,
  onOpenFleet,
}: {
  portCode: string
  /** The harbour's whole read (`world.port_merchants`), handed down by MapScreen. */
  merchants: readonly PortMerchant[]
  /** Whether the harbour's read has ANSWERED for this harbour. Until it has, "nobody here" is not
   *  known, so it is never printed (2026-10-16: the tray said "No ships in port or bound here."
   *  while the read was still on the wire, and tests/map.merchants.spec.ts took that for an answer
   *  whenever a busy machine made the read slower than its wait). */
  landed: boolean
  /** Your fleets lying here, and bound here — the chart model's (`fleetsAtPort` / `fleetsBoundFor`). */
  here: readonly FleetOnChart[]
  bound: readonly FleetOnChart[]
  portsByCode: ReadonlyMap<string, MapPort>
  nowMs: number
  onOpenMerchant: (fleetId: string) => void
  onOpenFleet: (fleetId: string) => void
}) {
  const t = useT()
  const sides = useMemo(() => harbourSides(merchants, portCode), [merchants, portCode])
  const portName = (code: string) => portsByCode.get(code)?.name ?? code

  const inPortCount = here.length + sides.inPort.length
  const incomingCount = bound.length + sides.incoming.length

  if (inPortCount + incomingCount === 0) {
    if (!landed) return <Skeleton className="h-11 w-full" data-testid="map-harbour-loading" />
    return <Row label={t('map.noShips')} tone="muted" hairline={false} data-testid="map-harbour-empty" />
  }

  return (
    <div data-testid="map-harbour" data-landed={landed ? 'true' : 'false'}>
      {inPortCount > 0 && (
        <Section heading={t('map.inPort')} count={inPortCount} testId="map-harbour-in-port">
          {here.map((f, i) => (
            <OwnRow
              key={f.fleet.id}
              f={f}
              portName={portName}
              nowMs={nowMs}
              onOpen={onOpenFleet}
              hairline={i < inPortCount - 1}
            />
          ))}
          {sides.inPort.map((m, i) => (
            <MerchantRow
              key={m.id}
              m={m}
              here
              nowMs={nowMs}
              onOpen={onOpenMerchant}
              hairline={here.length + i < inPortCount - 1}
            />
          ))}
        </Section>
      )}
      {incomingCount > 0 && (
        <Section heading={t('map.incoming')} count={incomingCount} testId="map-harbour-incoming">
          {bound.map((f, i) => (
            <OwnRow
              key={f.fleet.id}
              f={f}
              portName={portName}
              nowMs={nowMs}
              onOpen={onOpenFleet}
              hairline={i < incomingCount - 1}
            />
          ))}
          {sides.incoming.map((m, i) => (
            <MerchantRow
              key={m.id}
              m={m}
              here={false}
              // HER ETA, in the one where-line every fleet is printed with (`to Lisbon · 11m`).
              detail={<PlaceLine parts={merchantParts(m, portName, nowMs)} />}
              nowMs={nowMs}
              onOpen={onOpenMerchant}
              hairline={bound.length + i < incomingCount - 1}
            />
          ))}
        </Section>
      )}
    </div>
  )
}

function Section({
  heading,
  count,
  testId,
  children,
}: {
  heading: string
  count: number
  testId: string
  children: ReactNode
}) {
  return (
    <SheetSection
      heading={heading}
      trailing={
        <span className="text-t-caption tabular-nums text-ink-muted" data-testid="map-harbour-count">
          {formatInt(count)}
        </span>
      }
      surface
      data-testid={testId}
    >
      {children}
    </SheetSection>
  )
}

/** A fleet of yours: her silhouette, her name, and where she is in the one where-line. */
/** ONE OF YOURS, the compact fleet row: her silhouette in brass, her name (a link to her on the chart) and the one line every screen
 *  prints for her (`to Lisbon · 11m`; lying here, the city's name), each place in it a link. */
function OwnRow({
  f,
  portName,
  nowMs,
  onOpen,
  hairline,
}: {
  f: FleetOnChart
  portName: (code: string) => string
  nowMs: number
  onOpen: (fleetId: string) => void
  hairline: boolean
}) {
  // the served fleet her mark was made from (chart/liveWorld.ts): the line is read off the fleet, never off her mark
  const own = useWorld((s) => s.fleets.find((x) => x.id === f.fleet.id))
  if (!own) return null
  const line = fleetLine(own, portName, nowMs)
  return (
    <FleetRow
      size="compact"
      fleetId={f.fleet.id}
      // HER FLAGSHIP'S SILHOUETTE IN BRASS (2026-11-23, the visual overhaul's slice 4) says "yours": the English word "yours"
      // that stood at the right of the row (never in the dictionary) is gone, and her name is in the accent.
      mark={<FleetHull fleet={f} />}
      name={
        <span className="text-t-body text-accent">
          <GoToLink to={{ kind: 'fleet', id: f.fleet.id }}>{f.fleet.name}</GoToLink>
        </span>
      }
      line={<PlaceLine parts={line.parts} />}
      battle={line.battle} notes={line.notes}
      chevron
      hairline={hairline}
      onPress={() => onOpen(f.fleet.id)}
      data-testid="map-harbour-own"
    />
  )
}
