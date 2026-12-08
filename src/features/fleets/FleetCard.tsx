import type { ReactNode } from 'react'
import { Bar, Button, Crate, Flag, FleetPicture, FOLD, FoldArea, FoldMark, Icon, JETTY_CARD_CLASS, TRAIL_FIGURE_CLASS, useBackLayer, type IconName } from '../../components/ui'
import type { BarTone } from '../../components/ui'
import { fleetCargo, fleetHoldTotal, fleetHoldUsed, fleetStoresSpace, inBattle, voyageFraction, whereabouts, whereLine, worstHullFraction } from '../../domain/fleet'
import { formatDucatsDelta, formatInt, formatOfTotal, formatPct, formatVoyageDays } from '../../lib/format'
import { useT } from '../../lib/i18n'
import type { FleetView, WorkerRow } from '../../lib/rpc'
import { nationNameOf, portNameOf, useWorld } from '../../live/worldStore'
import { berthOf, canSend, hullTone, workFraction } from './fleetBerth'
import { fleetDue } from './fleetLine'
import { SendFold } from './SendFold'
import { FleetShips, HEAD_SHIPS } from './FleetShips'

// ONE FLEET, ONE CARD (renewal 2026-12-03, b-port.md "Fleets"; the owner: "it is fleet - multiple ships").
//
//   her PICTURE      `FleetPicture`, the one way a fleet is drawn: her flagship in front, every other ship of hers astern, her count,
//                    her state as a glyph and a word, her name. The picture is the press that opens her ships, in place, under the card.
//   her TASK         idle: her harbour's flag and name, and Send · loading: the good and its bar · at sea: from, the voyage's bar, to, when
//   her FIGURES      Hold (brass), Hull (green), Supplies (green): thick notched bars with their figures, no sentence
//   her INCOME       her coin an hour as served (world.workers), and what she carries
// HER SHIPS' SHORT HEAD (owner row 408, 2026-12-08: "short head in the card"): pressed, her first ships stand right under her picture,
// INSIDE the card, so something opened is always where she pressed. Her whole list opens under the card as before, and the page is not
// moved for it (tests/fleets.design.spec.ts law h: nothing at or above the press moves; what stands under her picture goes down by the head).
// Send opens its fold under the card (SendFold.tsx): one history step, Back or a second press closes it, nothing above it moves.
// Her ships' page, her ship's page and her whole fleet open as folds in the card's own slot (FleetsScreen mounts `DetailFolds`).

export function FleetCard({
  fleet,
  worker,
  hour,
  wide,
  nowMs,
  shipsOpen,
  onShips,
  onShip,
  openShipId,
  sendOpen,
  onSend,
  jobs,
}: {
  fleet: FleetView
  /** Her served row of world.workers; null until it answers. */
  worker: WorkerRow | null
  hour: number
  wide: boolean
  nowMs: number
  shipsOpen: boolean
  onShips: () => void
  /** One of her ships pressed on the short head under her picture: her page opens (as from her row in the fold). */
  onShip: (shipId: string) => void
  /** Her ship whose page is up (its row reads `accent`, in the head as in the list). */
  openShipId: string | null
  sendOpen: boolean
  onSend: (open: boolean) => void
  /** Standing jobs are lit on this server (world.away_report): only then is there a Send to offer. */
  jobs: boolean
}) {
  const t = useT()
  const berth = berthOf(worker)
  const closeSend = useBackLayer(() => onSend(false), sendOpen)
  const ships = fleet.ships.length > 0

  return (
    <FoldArea name={`fleet-${fleet.id}`} className={JETTY_CARD_CLASS}>
      <article className="flex min-w-0 flex-col" data-testid="fleet-card" data-fleet-id={fleet.id} data-fleet-name={fleet.name} data-berth={berth}>
        {/* HER PICTURE IS THE PRESS that opens her ships (a press again closes them) */}
        <button
          type="button"
          onClick={onShips}
          {...FOLD}
          data-fold-still=""
          aria-expanded={shipsOpen}
          className="relative block w-full text-left outline-offset-[-3px]"
          data-testid="fleet-row"
        >
          <FleetPicture place="card" size={wide ? 'tall' : 'band'} hour={hour} name={fleet.name} ships={fleet.ships} state={berth} data-testid="fleet-picture" />
          {/* THE FOLD MARK, on her picture (owner row 406, Leg 0): it turns where she pressed, so the press is seen to have opened them */}
          <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-chip bg-night-deep/80 text-ink" data-testid="fleet-row-mark">
            <FoldMark />
          </span>
        </button>
        {/* HER SHORT HEAD (owner row 408): her first ships, the rows of her list (FleetShips `head`), right under her picture */}
        {shipsOpen && ships && (
          <div className="border-b border-edge px-3 lg:px-4" data-testid="fleet-head">
            <FleetShips fleet={fleet} openShipId={openShipId} onOpenShip={onShip} head />
            {fleet.ships.length > HEAD_SHIPS && (
              <p className="border-t border-edge py-1.5 text-t-caption tabular-nums text-ink-muted" data-testid="fleet-head-more">
                {t('fleets.moreBelow', { n: formatInt(fleet.ships.length - HEAD_SHIPS) })}
              </p>
            )}
          </div>
        )}
        <div className="flex flex-col gap-3 px-3 pb-3 pt-2 lg:gap-4 lg:px-4 lg:pb-4">
          <Task fleet={fleet} worker={worker} nowMs={nowMs} send={jobs && canSend(fleet, worker)} sendOpen={sendOpen} onSend={() => (sendOpen ? closeSend() : onSend(true))} />
          {ships && <Meters fleet={fleet} wide={wide} />}
          {ships && <Foot fleet={fleet} worker={worker} />}
          {sendOpen && <SendFold fleet={fleet} onDone={closeSend} />}
        </div>
      </article>
    </FoldArea>
  )
}

/** The task line: one fixed height whatever she is doing, so a read that changes it moves nothing. */
function Task({ fleet, worker, nowMs, send, sendOpen, onSend }: { fleet: FleetView; worker: WorkerRow | null; nowMs: number; send: boolean; sendOpen: boolean; onSend: () => void }) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const nationByCode = useWorld((s) => s.nationByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const name = (code: string) => portNameOf(portByCode, code)
  const berth = berthOf(worker)
  const due = fleetDue(fleet, nowMs)
  let body: ReactNode
  if (fleet.ships.length === 0) {
    body = <span className="text-t-body text-ink-muted">{t('fleets.noShips')}</span>
  } else if (berth === 'sea') {
    const fraction = voyageFraction(fleet)
    const from = worker?.progress?.from_port ?? null
    const to = fleet.voyage?.to ?? null
    body = (
      <>
        {from && <span className="shrink-0 text-t-label text-ink">{name(from)}</span>}
        <Bar pct={(fraction ?? 0) * 100} tone="info" label={t('fleets.howFar')} className="min-w-12 flex-1" />
        <span className="shrink-0 text-t-label text-ink">{to ? name(to) : whereLine(whereabouts(fleet), name)}</span>
        {due && <span className={`shrink-0 text-t-body font-semibold tabular-nums ${inBattle(fleet) ? 'text-warning' : 'text-info'}`}>{due}</span>}
      </>
    )
  } else if (berth === 'loading') {
    const good = worker?.action?.good ?? null
    const fraction = workFraction(worker, nowMs)
    const g = good ? goodByCode[good] : undefined
    body = (
      <>
        {good && <Crate code={good} category={g?.category ?? ''} size="sm" />}
        {good && <span className="shrink-0 text-t-label text-ink">{g?.name ?? good}</span>}
        <Bar pct={(fraction ?? 0) * 100} tone="accent" label={t('ui.stateLoading')} className="min-w-12 flex-1" />
        <span className={TRAIL_FIGURE_CLASS}>{fraction !== null ? formatPct(fraction) : (due ?? '')}</span>
      </>
    )
  } else {
    const port = fleet.port ? portByCode[fleet.port] : undefined
    body = (
      <>
        <span className="flex min-w-0 flex-1 items-center gap-2 text-t-body text-ink">
          {port?.nation && <Flag code={port.nation} name={nationNameOf(nationByCode, port.nation)} />}
          <span className="min-w-0 break-words">{fleet.port ? name(fleet.port) : whereLine(whereabouts(fleet), name)}</span>
          {due && <span className={`shrink-0 text-t-caption tabular-nums ${inBattle(fleet) ? 'text-warning' : 'text-ink-muted'}`}>{due}</span>}
        </span>
        {!send && worker?.action && !worker.action.good && (
          <span className="shrink-0 text-t-label text-ink" data-testid="fleet-task-job">
            {t(worker.action.id === 'sea:near' ? 'corp.near' : worker.action.id === 'sea:best' ? 'corp.bestRun' : 'corp.work')}
          </span>
        )}
        {!send && worker?.action?.good && (
          <span className="flex shrink-0 items-center gap-2 text-t-label text-ink" data-testid="fleet-task-job">
            <Crate code={worker.action.good} category={goodByCode[worker.action.good]?.category ?? ''} size="sm" />
            {worker.action.sell ? `→ ${name(worker.action.sell)}` : (goodByCode[worker.action.good]?.name ?? worker.action.good)}
          </span>
        )}
        {send && (
          <Button variant="primary" className="shrink-0 gap-2" onClick={onSend} aria-expanded={sendOpen} data-testid="fleet-send-open">
            <Icon name="sailing" size={18} />
            {t('fleets.send')}
          </Button>
        )}
      </>
    )
  }
  return (
    <div className="flex min-h-11 min-w-0 items-center gap-2.5" data-testid="fleet-task" data-berth={berth}>
      {body}
    </div>
  )
}

/** HOLD, HULL, SUPPLIES: three across on a phone (mark and figure over the bar), one a line in a wide card (mark, word, figure). */
function Meters({ fleet, wide }: { fleet: FleetView; wide: boolean }) {
  const t = useT()
  const used = fleetHoldUsed(fleet)
  const total = fleetHoldTotal(fleet)
  const hull = worstHullFraction(fleet)
  const stores = fleetStoresSpace(fleet)
  return (
    <div className={`grid gap-3 border-t border-edge pt-3 ${wide ? 'grid-cols-1 gap-4' : 'grid-cols-3'}`} data-testid="fleet-row-bars">
      <Meter icon="hold" word={t('fleets.hold')} figure={formatOfTotal(used, total)} pct={total > 0 ? (used / total) * 100 : 0} tone={fleet.free_hold <= 0 ? 'warning' : 'accent'} wide={wide} testid="fleet-meter-hold" />
      <Meter icon="hull" word={t('fleets.hullSum')} figure={formatPct(hull)} pct={hull * 100} tone={hullTone(hull)} wide={wide} testid="fleet-meter-hull" />
      <Meter
        icon="cask"
        word={t('fleets.supplies')}
        figure={formatVoyageDays(fleet.endurance_days)}
        pct={stores && stores.capT > 0 ? (stores.aboardT / stores.capT) * 100 : undefined}
        tone="success"
        wide={wide}
        testid="fleet-meter-supplies"
      />
    </div>
  )
}

function Meter({ icon, word, figure, pct, tone, wide, testid }: { icon: IconName; word: string; figure: string; pct: number | undefined; tone: BarTone; wide: boolean; testid: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5" data-testid={testid}>
      <span className="flex min-w-0 items-center gap-1.5 text-ink-muted" title={word}>
        <Icon name={icon} size={16} className="shrink-0" />
        {wide && <span className="text-t-label text-ink-muted">{word}</span>}
        <span className={`whitespace-nowrap text-t-label font-semibold tabular-nums text-ink ${wide ? 'ml-auto text-t-body' : ''}`}>{figure}</span>
      </span>
      {pct !== undefined ? <Bar pct={pct} tone={tone} size={wide ? 'tall' : 'md'} label={`${word} ${figure}`} /> : <span className="h-2.5" aria-hidden />}
    </div>
  )
}

/** What she carries (the largest parcel) and her coin an hour, as served: never a sentence. */
function Foot({ fleet, worker }: { fleet: FleetView; worker: WorkerRow | null }) {
  const t = useT()
  const goodByCode = useWorld((s) => s.goodByCode)
  const cargo = fleetCargo(fleet)
  const top = cargo.reduce<(typeof cargo)[number] | null>((a, c) => (a === null || c.qty > a.qty ? c : a), null)
  const perHour = worker?.action?.per_hour ?? null
  const g = top ? goodByCode[top.code] : undefined
  return (
    <div className="flex min-h-11 min-w-0 items-center gap-3 border-t border-edge pt-3" data-testid="fleet-income">
      {top ? (
        <>
          <Crate code={top.code} category={g?.category ?? ''} size="sm" />
          <span className="flex min-w-0 flex-col">
            <span className="break-words text-t-label font-semibold text-ink">{g?.name ?? top.code}</span>
            <span className="text-t-caption tabular-nums text-ink-muted">
              {formatInt(top.qty)}
              {cargo.length > 1 ? ` · +${formatInt(cargo.length - 1)}` : ''}
            </span>
          </span>
        </>
      ) : (
        <span className="flex items-center gap-1.5 text-t-label text-ink-muted">
          <Icon name="hold" size={16} />
          {t('fleets.holdEmpty')}
        </span>
      )}
      {/* her coin an hour only while one is served: an idle fleet earns nothing, and a lone dash is not a figure */}
      {perHour !== null && (
        <span className="ml-auto flex shrink-0 flex-col items-end" title={t('fleets.income')}>
          <span className="text-t-caption text-ink-muted">{t('fleets.income')}</span>
          <span className={`text-t-body font-bold tabular-nums ${perHour < 0 ? 'text-danger' : 'text-success'}`} data-testid="fleet-income-rate" data-per-hour={perHour}>
            {t('corp.perHour', { n: formatDucatsDelta(perHour) })}
          </span>
        </span>
      )}
    </div>
  )
}

