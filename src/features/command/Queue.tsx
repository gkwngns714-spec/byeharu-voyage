import { Button, Figure, Icon, Note, Row } from '../../components/ui'
import { boundForLabel, fixOf, fleetNewRefusal, voyageEtaMs, whereabouts } from '../../domain/fleet'
import { queuedOrderWords, refusalOfOrder } from '../../domain/order'
import { formatArrivalIn, formatMiles, formatRelative, instantMs } from '../../lib/format'
import { useShellState } from '../../app/shellState'
import { WorkerFixButton } from '../../live/FixButton'
import { litAway, useAwayReport } from '../../live/useAwayReport'
import { usePress } from '../../live/usePress'
import { portNameOf, useWorld } from '../../live/worldStore'
import type { FleetView, QueuedOrder } from '../../lib/rpc'
import { useT, t as tNow, translateMaybe, getLocale } from '../../lib/i18n'
import { seaWallOf } from '../../lib/rpc'

// HER QUEUE, AS ROWS ON THE SHEET — the whole of what COMMAND shows about a fleet now.
//
// It was a `Tray` behind a `queued` pill because the verb grid stood on the sheet (§6). The grid
// is gone (CommandScreen.tsx says where each verb went), so the queue is the sheet's own content:
// a halted queue is one Note at the top, the passage is one row while there is one, every order is
// a row in the player's words (domain/order's `queuedOrderWords` — a route's SELL and BUY read as
// its stop does) with a trailing cancel, and the Clear button follows the last row.
// CANCEL and CLEAR are still the server's verbs (domain/order's QUEUE_VERBS), composed here and
// nowhere else. The `> SAIL Gaivota TO CAD` parser line is never printed (§5, §2 item 14).
//
// ONE PRESS AT A TIME, ACROSS THE QUEUE (src/live/usePress.ts). Every ✕ and the Clear button used
// to wear the store's world-read flag as `disabled`, so they greyed on every beat (the owner,
// 2026-09-30: "a bar ... blinks occasionally on its own"). Now the queue wears one gate: a CANCEL
// addresses its order by `seq` and awaits the read that renumbers them, so while one press is on
// the wire no other ✕ may fire on a stale seq — and outside a press, nothing greys anything.
//
// THE ARRIVAL COUNTS DOWN ON THE ONE CLOCK (owner row 170, 2026-10-20):
//
//     "When arriving a city, why is there a waiting time? Arrives in (min)??? This should be gone,
//      meaning it should arrive at city as soon as it reaches it."
//
// There is no wait at the quay to remove. A player's own fleet is docked by the READ that finds her
// arrived — migration 0009's first law, "every read RPC that touches a fleet first calls
// voyage.settle" — so the arrivals sweep never gates her, and the shell reads every 7.5 s at the
// live clock (AppShell.tsx). What the owner was reading as a wait was THIS COUNTDOWN, drawn two
// ways that both made a moving figure look like a stationary one:
//
//   * it counted against `readAt`, the LAST READ'S instant, not against the clock. Between two
//     reads the figure did not move at all — the row said "arrives in 1m" and went on saying it;
//   * it was drawn with `formatRealShort`, which rounds the seconds away (its own doc-comment says
//     "a countdown drawn with it would only move once a minute and read as stuck"). So the last
//     thing a player saw before she docked was a whole minute, standing still. Hence "(min)???".
//
// Both are gone. The countdown now rides the shell's one clock (shellState.ts: "this game is full
// of 'arrives in 4h 12m': each of those is a countdown, and a countdown needs something to
// re-render it") and is drawn with the one duration text (`formatRealShort`: `48s`, ticking every second under a minute; UX plan
// 2026-12-15, slice B7). Past the instant the word is "due", never "arrived": the next
// read is what lands her, and the client never decides an arrival on its own.
// 2026-12-07 (owner row 406, Leg 0): it is the game's ONE time-to-arrive text now (lib/format/time.ts `formatArrivalIn`: "in 11m",
// seconds inside the last minute, "now" once her hour has come), the same on the Fleets card, the Map's tray, Trade's head and HQ's row.
//
// A REFUSED ORDER NO LONGER STOPS HER (0186; the owner, 2026-10-18: "stopped at order 29 and will not skip
// it"). The server cancels what depended on it — the rest of its plan, whatever stood behind a refused SAIL —
// each with the reason, and runs the rest. The refused row stays as a record until it is dismissed, so every
// row, refused or live, has a ✕. The ✕ sends the row's POSITION in the served queue (1-based, what
// cmd.cancel_at counts), never its seq: sending the seq is why the ✕ did nothing once a fleet had a history.
//
// THE NOTE IS FOR A REFUSAL THAT IS STILL NEWS (0499; the owner, 2026-11-24, read "Order 200 was refused: the flagship is not fit to
// sail ... Gaivota is free" seven minutes after her repair and six hours after the order failed: the record was announced as news every
// time her sheet opened). domain/fleet `fleetNewRefusal`: a refusal whose cause is mended, or that is older than her standing job,
// is not announced; it stays below as a row with its time until it is dismissed. A fresh one names HER (never the order's number),
// says why in the server's words, and carries the one press that mends it (live/FixButton.tsx: Repair, Hire crew).

export function Queue({
  fleet,
  onCancel,
  onClear,
  picked = null,
  onPick,
}: {
  fleet: FleetView
  /** OWNER ROW 217: the order pressed — `voyage` for the passage under way, else a live order's id. Pressing a
   *  row selects it (Trade.tsx draws it on the map on top, with its estimate); pressing it again clears it. */
  picked?: string | null
  onPick?: (pick: { kind: 'voyage' } | { kind: 'order'; id: string } | null) => void
  /** The verbs, as promises: a press is busy until its own act settles (worldStore's cancel/clear).
   *  `onCancel` takes the row's 1-based position in `fleet.queue` — cmd.cancel_at's index (0186). */
  onCancel: (position: number) => Promise<boolean>
  onClear: () => Promise<boolean>
}) {
  const t = useT()
  // THE ONE CLOCK, not the last read's instant — see the header. A DISPLAY value only: whether she
  // has arrived is the server's, decided by `voyage.settle` inside the read.
  const { nowMs } = useShellState()
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const press = usePress()

  const orders = fleet.queue
  // her standing job's start, where the report serves one (0481): a refusal older than it is not news
  const job = litAway(useAwayReport().view)?.jobs.find((j) => j.fleet === fleet.id) ?? null
  // The refused row that is still news, read where the picker's "stuck" dot reads it (domain/fleet), so the two agree.
  const failed = fleetNewRefusal(fleet, job ? instantMs(job.since) : null)
  const failedRefusal = failed ? refusalOfOrder(failed) : null
  const where = whereabouts(fleet)
  const eta = voyageEtaMs(fleet)
  // Null when nothing is counting; "due" once the instant has passed and the read that lands her
  // has not come back yet — the same wording `fleetLine.ts`'s `fleetDue` uses, for the same reason.
  const due = eta === null ? null : formatArrivalIn(eta, nowMs)

  return (
    <>
      {failedRefusal && (
        <>
          <Note tone="danger" code={failedRefusal.code} figures={failedRefusal.figures} sea={seaWallOf(failedRefusal)} data-testid="queue-halt">
            {t('command.refusedNews', { fleet: fleet.name, why: failedRefusal.sentence.replace(/\.$/, '') })}
          </Note>
          {fixOf(failedRefusal.code) && (
            <div className="mb-2 mt-2 flex flex-col gap-2" data-testid="queue-halt-fix">
              <WorkerFixButton fix={fixOf(failedRefusal.code)} worker={fleet.id} className="w-full" />
            </div>
          )}
        </>
      )}

      {fleet.voyage && where.kind === 'sailing' && (
        <Row
          mark={<Icon name="ship" size={18} className="text-info" />}
          label={t('command.sailingTo', { place: boundForLabel(where, (c) => portNameOf(portByCode, c)) })}
          value={due !== null ? <Figure value={due} tone="info" /> : undefined}
          tone={picked === 'voyage' ? 'accent' : 'default'}
          onClick={onPick ? () => onPick(picked === 'voyage' ? null : { kind: 'voyage' }) : undefined}
          aria-pressed={onPick ? picked === 'voyage' : undefined}
          data-testid="queue-passage"
        >
          <span className="block text-t-caption text-ink-faint">
            {t('command.milesOf', { done: formatMiles(fleet.voyage.nm_done), total: formatMiles(fleet.voyage.total_nm) })}
          </span>
        </Row>
      )}

      {orders.length === 0 ? (
        <Row label={t('command.noOrders')} tone="muted" hairline={false} />
      ) : (
        orders.map((order, i) => {
          const live = order.status === 'pending' || order.status === 'active'
          const refused = order.status === 'failed'
          const words = queuedOrderWords(order, fleet.name, portByCode, goodByCode)
          return (
            <Row
              key={order.id}
              label={
                onPick && live ? (
                  // the label is the press (the ✕ beside it is its own button): it selects the order's trip
                  <button
                    type="button"
                    className="w-full text-left underline-offset-4 hover:underline"
                    aria-pressed={picked === order.id}
                    onClick={() => onPick(picked === order.id ? null : { kind: 'order', id: order.id })}
                    data-testid="queue-pick"
                  >
                    {words}
                  </button>
                ) : (
                  words
                )
              }
              tone={order.status === 'failed' ? 'muted' : order.status === 'active' || picked === order.id ? 'accent' : 'default'}
              hairline={i < orders.length - 1}
              data-testid="queue-row"
              value={
                live || refused ? (
                  <span className="inline-flex items-center gap-2">
                    {refused && <span className="text-t-caption text-ink-faint">{statusWord(order.status)}</span>}
                    <Button
                      variant="quiet"
                      size="icon"
                      busy={press.pending}
                      aria-label={t(refused ? 'command.dismissRefused' : 'command.cancelOrder', { n: order.seq })}
                      onClick={() => void press.run(() => onCancel(i + 1))}
                    >
                      <Icon name="close" size={18} />
                    </Button>
                  </span>
                ) : (
                  <span className="text-t-caption text-ink-faint">{statusWord(order.status)}</span>
                )
              }
            >
              {/* a refused row is a record: when it was refused (0499 serves it), so an old one reads as old */}
              {refused && order.at && instantMs(order.at) !== null && (
                <span className="block text-t-caption text-ink-faint" data-testid="queue-refused-at">
                  {formatRelative(instantMs(order.at)!, nowMs)}
                </span>
              )}
              {order.status === 'active' && due !== null && (
                <span className="block text-t-caption text-accent">{t('format.arrives', { t: due })}</span>
              )}
            </Row>
          )
        })
      )}

      {orders.length > 0 && (
        <Button
          variant="secondary"
          className="mt-3 w-full"
          busy={press.pending}
          onClick={() => void press.run(onClear)}
          data-testid="queue-clear"
        >
          {t('command.clearAll')}
        </Button>
      )}
    </>
  )
}

function statusWord(status: QueuedOrder['status']): string {
  switch (status) {
    case 'done':
      return tNow('command.st_done')
    case 'failed':
      return tNow('command.st_refused')
    default:
      return translateMaybe(getLocale(), 'command', `st_${status}`) ?? status
  }
}
