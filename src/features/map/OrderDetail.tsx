import { Bar, Button, Figure, Note } from '../../components/ui'
import { formatDucats, formatFixed, formatInt, formatPriceDelta, formatRealShort, voyageDaysToRealMs } from '../../lib/format'
import type { FleetView, Refusal } from '../../lib/rpc'
import { seaWallOf } from '../../lib/rpc'
import { sailEstimate } from '../../domain/order'
import { portNameOf, useWorld } from '../../live/worldStore'
import { RaidOrder } from '../../live/RaidOrder'
import { useT } from '../../lib/i18n'
import { SendInsurance } from './SendInsurance'
import type { Fix } from './sendRules'
import { orderFigures } from './orderFigures'
import type { SendFlow } from './useSendFleet'

// THE ORDER FOR THE FLEET IN HAND — its figures (distance, time, cost) and, under them, only what that one fleet's passage asks
// of the player: the harbours on the way, a refusal and its fixes, the insurance press, her raid order. Every figure is the
// server's (the dry run, the passage planner, world.trip_cost); nothing here judges a passage. useSendFleet.ts holds the flow.

/** The three figures of the order, in a fixed row: a dash until the server has answered. */
/** `roadsNm`: how far off the quay a harbour's roads lie (0076): the passage ends there, said as a figure. */
export function OrderFigures({ fleet, flow, roadsNm = null }: { fleet: FleetView | null; flow: SendFlow; roadsNm?: number | null }) {
  const t = useT()
  const o = fleet ? orderFigures(fleet, flow) : null
  const dash = '—'
  return (
    <dl className={`grid gap-2 border-y border-hairline py-2 ${roadsNm !== null ? 'grid-cols-4' : 'grid-cols-3'}`} data-testid="map-order-figures" data-checking={o?.checking || undefined}>
      <OrderFigure label={t('map.distance')} value={o?.nm != null ? t('map.milesShort', { n: formatInt(Math.round(o.nm)) }) : dash} testId="map-order-distance" />
      <OrderFigure
        label={t('map.time')}
        value={
          o?.days != null ? (
            <span data-testid="map-send-passage" data-days={o.days} data-real-ms={Math.round(voyageDaysToRealMs(o.days))}>
              {formatRealShort(voyageDaysToRealMs(o.days))}
            </span>
          ) : (
            dash
          )
        }
        testId="map-order-time"
      />
      <OrderFigure label={t('map.cost')} value={o?.cost != null ? formatDucats(o.cost) : dash} testId="map-order-cost" amount={o?.cost ?? undefined} />
      {/* WHERE THE TRACK ENDS (0076): the roads, this far off the quay — a figure, where it was a sentence */}
      {roadsNm !== null && <OrderFigure label={t('map.anchorage')} value={t('map.milesShort', { n: formatFixed(roadsNm, 1) })} testId="map-send-roads" />}
    </dl>
  )
}

function OrderFigure({ label, value, testId, amount }: { label: string; value: React.ReactNode; testId: string; amount?: number }) {
  return (
    <div className="min-w-0" data-testid={testId} data-amount={amount}>
      <dt className="text-t-caption text-ink-muted">{label}</dt>
      <dd className="text-t-title font-bold whitespace-nowrap tabular-nums text-ink">{value}</dd>
    </div>
  )
}

/** Under the figures: what her passage needs said, and nothing when it needs nothing. */
export function OrderDetail({ fleet: f, flow }: { fleet: FleetView; flow: SendFlow }) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const o = orderFigures(f, flow)
  const { pressable, verdict: v, plan, trip, supplies } = o
  const acted = flow.act?.fleetId === f.id ? flow.act : null
  const name = (code: string | null) => (code === null ? '' : portNameOf(portByCode, code))
  const costs: { id: string; label: string; amount: number }[] = []
  if (supplies !== null) costs.push({ id: 'supplies', label: t('desk.supplies'), amount: supplies })
  if (trip && trip.wages !== null) costs.push({ id: 'wages', label: t('desk.wages'), amount: trip.wages })
  if (trip && trip.dock_fee !== null) costs.push({ id: 'dock', label: t('desk.dockFee'), amount: trip.dock_fee })
  const via = pressable && v?.kind === 'chain' ? v.plan.stops : null
  const first = !pressable ? null : v?.kind === 'ok' ? v.result : v?.kind === 'chain' ? v.first : null
  const onCredit = first ? (sailEstimate(first.estimate).onCredit ?? 0) : 0
  const seaStops = pressable && v?.kind === 'refused' && plan?.kind === 'shut' ? plan.sea : null
  const noWay =
    pressable && v?.kind === 'refused' && plan?.kind === 'shut'
      ? plan.noStops
        ? t('map.sendNoStops')
        : plan.from !== null && plan.refusal
          ? t('map.sendLegShut', { from: name(plan.from), to: name(plan.to) })
          : null
      : null

  return (
    <div className="flex flex-col gap-1 pt-2" data-testid="map-send-row" data-fleet={f.id}>
      {via !== null && (
        <span className="block text-t-caption text-ink-muted" data-testid="map-send-via" data-stops={via.join(' ')}>
          {t('map.sendVia', { stops: via.map(name).join(', ') })}
        </span>
      )}
      {costs.length > 1 && (
        <span className="flex flex-wrap gap-x-3 text-t-caption text-ink-muted" data-testid="map-send-costs">
          {costs.map((c) => (
            <span key={c.id} className="whitespace-nowrap tabular-nums" data-testid={`map-send-cost-${c.id}`} data-amount={c.amount}>
              {c.label} {formatPriceDelta(c.amount > 0 ? -c.amount : 0)}
            </span>
          ))}
        </span>
      )}
      {pressable && v?.kind === 'refused' && seaStops === null && <Refused refusal={v.refusal} fixes={flow.fixesOf(f, v.refusal)} testId="map-send-refusal" />}
      {seaStops !== null && (
        <Note tone="danger" code="E_SEA_CLOSED" sea={seaStops} data-testid="map-send-refusal">
          {seaStops.zoneName}
        </Note>
      )}
      {noWay !== null && seaStops === null && (
        <span className="block text-t-caption text-warning" data-testid="map-send-no-way">
          {noWay}
        </span>
      )}
      {onCredit > 0 && (
        <span className="block text-t-caption text-warning" data-testid="map-send-on-credit">
          {t('map.onCredit', { amount: formatPriceDelta(-onCredit) })}
        </span>
      )}
      {pressable && <SendInsurance fleet={f} flow={flow} />}
      {/* 0353: her standing order when raiders close, chosen where the passage is chosen. Draws nothing while orders are dark. */}
      {pressable && <RaidOrder fleetId={f.id} />}
      {acted?.state === 'refused' && acted.refusal && <Refused refusal={acted.refusal} fixes={flow.fixesOf(f, acted.refusal)} testId="map-send-issue-refusal" />}
      {acted?.state === 'refused' && !acted.refusal && (
        <Note tone="warning" data-testid="map-send-silent">
          {t('map.silent')}
        </Note>
      )}
    </div>
  )
}

/** A refusal: the server's sentence, have against need as a `Bar` when it serves figures, and the fixes as presses. */
function Refused({ refusal, fixes, testId }: { refusal: Refusal; fixes: Fix[]; testId: string }) {
  const t = useT()
  const figures = refusal.figures
  return (
    <div className="py-1">
      <Note
        tone="danger"
        code={refusal.code}
        figures={refusal.figures}
        sea={seaWallOf(refusal)}
        data-testid={testId}
        figure={
          figures ? (
            <Bar
              pct={figures.need > 0 ? (figures.have / figures.need) * 100 : 0}
              tone="danger"
              label={t('map.haveNeed', { unit: figures.unit })}
              figure={<Figure value={`${figures.have} / ${figures.need}`} unit={figures.unit} />}
            />
          ) : undefined
        }
      >
        {refusal.sentence}
      </Note>
      {fixes.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {fixes.map((fix) => (
            <Button key={fix.label} variant="secondary" size="sm" onClick={fix.run}>
              {fix.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
