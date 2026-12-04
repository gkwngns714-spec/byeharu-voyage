import { Fragment, type ReactNode } from 'react'
import type { PortAllegiance, PortMerchant } from '../../lib/rpc'
import { fleetsAtPort, fleetsBoundFor, GoToLink, type ChartModel, type FleetOnChart, type MapPort } from '../../chart'
import { Icon } from '../../components/ui'
import { CityFlag } from '../../live/CityFlag'
import { merchantsCount, merchantsSummary } from '../../live/merchantGroups'
import { t as tNow } from '../../lib/i18n'

/** The one line under a harbour's name in the order: the flag it flies today (0143), how many merchants the city concerns and how
 *  many lie here (a sail and a figure, an anchor and a figure; `27 merchants · 2 in port` is their accessible name), and which of
 *  yours are here or heading here (their names after an anchor or a route glyph). The harbour's own read (`world.port_merchants`)
 *  counts the merchants, never the capped sea window. */
export function PortLine({ model, port, merchants, allegiance }: { model: ChartModel; port: MapPort; merchants: readonly PortMerchant[]; allegiance: PortAllegiance | undefined }) {
  const here = fleetsAtPort(model, port.code)
  const bound = fleetsBoundFor(model, port.code)
  const parts: ReactNode[] = allegiance ? [<CityFlag allegiance={allegiance} />] : []
  const count = merchantsCount(merchants, port.code)
  if (count.all > 0)
    parts.push(
      <span
        className="inline-flex items-center gap-2 whitespace-nowrap align-bottom"
        role="img"
        aria-label={merchantsSummary(merchants, port.code)}
        data-testid="map-place-merchants"
        data-all={count.all}
        data-in-port={count.inPort}
      >
        <GlyphFigure icon="ship" n={count.all} />
        {count.inPort > 0 && <GlyphFigure icon="anchor" n={count.inPort} />}
      </span>,
    )
  if (here.length > 0) parts.push(<OwnFleets icon="anchor" word={tNow('map.here')} fleets={here} />)
  else if (bound.length > 0) parts.push(<OwnFleets icon="route" word={tNow('map.headingHere')} fleets={bound} />)
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && ' · '}
          {p}
        </Fragment>
      ))}
    </>
  )
}

/** A glyph and its figure, one unit: `[sail] 27`. */
function GlyphFigure({ icon, n }: { icon: 'ship' | 'anchor'; n: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 tabular-nums" aria-hidden="true">
      <Icon name={icon} size={14} />
      {n}
    </span>
  )
}

/** Your fleets here or bound here: the glyph that says which (its word as its name), then their names in brass, each a go-to. */
function OwnFleets({ icon, word, fleets }: { icon: 'anchor' | 'route'; word: string; fleets: readonly FleetOnChart[] }) {
  return (
    <span className="text-accent" data-testid="map-place-own">
      <span role="img" aria-label={word} className="mr-0.5 inline-flex align-[-2px]">
        <Icon name={icon} size={14} />
      </span>
      {fleets.map((f, i) => (
        <Fragment key={f.fleet.id}>
          {i > 0 && ', '}
          <GoToLink to={{ kind: 'fleet', id: f.fleet.id }}>{f.fleet.name}</GoToLink>
        </Fragment>
      ))}
    </span>
  )
}
