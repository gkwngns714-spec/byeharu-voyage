import { useState } from 'react'
import { Button, Figure, Note, Skeleton } from '../components/ui'
import { formatDucats, formatInt, formatTons, formatVoyageDays } from '../lib/format'
import { useT, type TKey } from '../lib/i18n'
import { cmdLandStores, cmdMakeReady, cmdPreviewLandStores, cmdPreviewMakeReady, seaWallOf, type LandStores, type LandStoresLine, type MakeReady as Bill, type ReadyFix, type ReadyLine } from '../lib/rpc'
import { usePress } from './usePress'
import { useServedRead } from './useServedRead'
import { useWorld } from './worldStore'

// MAKE READY — crew, supplies and repair in one press, with one bill (owner row 406, Leg 4; docs/design/ux-convenience-2026-12-07/
// PLAN.md: "crew, supplies, repair for one fleet or all in port, one press, one bill").
//
// It was five presses each, in three folds (the Inn's Crew, the Inn's Supplies, the yard's Repair), on HQ only. THE SERVER HAS ONE DOOR
// for it, cmd.make_ready (0566), over the three existing fixes (cmd.do_hire to the hands she is short, cmd.do_provision, cmd.do_repair
// to 100): nothing of the three is worked out here.
// SUPPLIES ARE THE DAYS SHE NEEDS (0609; the play-test of 2026-12-28: one press filled 45% of both holds with ten months of stores, and
// her next cargo was 119 units where she planned 150). The server tops her up to a week (world_config make_ready_days), never sells
// stores she has, and its line says the days she will hold and the tons they take of her hold BEFORE she presses. This draws the door's own dry run (the same door, rolled back): one
// line a fix that is due, its cost or the server's reason it cannot be done, the total, and the one press. A line has its own press too
// (the same door, asked for that fix alone), so a purse that covers only the stores can still buy them.
//   fleetId   one fleet (the Send sheet: her shortfalls before she sails), or null: every fleet of hers in port (the Fleets tab).
// Nothing is drawn for one fleet with nothing due; for all in port that is one line, "All ready".
// PUT EXTRA SUPPLIES ASHORE (0612). Ships the old Make ready filled hold months of stores in half their hold, and nothing took stores
// off a ship. Under the bill stands one line a fleet that holds far more than she needs (the server's own judge and figures,
// cmd.land_stores dry): "298.0 days take 83 tons of hold", its press "Keep 7 days", and, before she commits, "Nothing is paid for
// them." It is HER press for that one fleet: never part of the one press above, never a job's.

const FIX_WORD: Record<ReadyFix, TKey> = { crew: 'fleets.crew', supplies: 'fleets.supplies', repair: 'corp.repair' }

export function MakeReady({
  fleetId,
  onDone,
  want,
  quiet = false,
  className = '',
}: {
  fleetId: string | null
  /** After a press went through (the world is read again first): the caller's own re-ask. */
  onDone?: () => void
  /** Which due lines this place bills (the Send sheet leaves out stores she already has enough of). The press pays for exactly these. */
  want?: (line: ReadyLine) => boolean
  /** Not the brass press: the place it stands in has its own (the Send tray's Sail). */
  quiet?: boolean
  className?: string
}) {
  const t = useT()
  const company = useWorld((s) => s.player?.id ?? null)
  // asked again when a fleet it is about moved on (a hire, a sale, an arrival), never on the world's beat
  const stamp = useWorld((s) =>
    s.fleets
      .filter((f) => fleetId === null || f.id === fleetId)
      .map((f) => `${f.id}.${f.version}.${f.status}`)
      .join(','),
  )
  const [pressed, setPressed] = useState(0)
  const [answer, setAnswer] = useState<Bill | null>(null)
  const [refusal, setRefusal] = useState<{ code: string; sentence: string } | null>(null)
  const press = usePress()
  const subject = company === null ? null : (fleetId ?? 'all')
  const read = useServedRead<Bill>(subject, () => cmdPreviewMakeReady(fleetId), {
    question: `${stamp}:${pressed}`,
    trigger: 0,
    cache: false,
  })
  const bill = read.view
  // 0612: the fleets whose stores over the days she keeps take real room of her hold (asked with the bill, and again after a press)
  const extra = useServedRead<LandStores>(subject, () => cmdPreviewLandStores(fleetId), { question: `land:${stamp}:${pressed}`, trigger: 0, cache: false }).view
  const ashore = extra?.lines ?? []
  const land = (line: LandStoresLine) =>
    press.run(async () => {
      setRefusal(null)
      const done = await cmdLandStores(line.fleet_id)
      if (!done.ok) setRefusal({ code: done.refusal.code, sentence: done.refusal.sentence })
      await useWorld.getState().refresh()
      setPressed((n) => n + 1)
      if (done.ok) onDone?.()
    })
  const due = (bill?.lines ?? []).filter((l) => want === undefined || want(l))
  const payable = due.filter((l) => l.ok)
  const total = payable.reduce((n, l) => n + (l.cost ?? 0), 0)
  const fixes = want === undefined ? null : [...new Set(payable.map((l) => l.fix))]
  const many = fleetId === null
  const go = (lineFleet: string | null, fixes: ReadyFix[] | null) =>
    press.run(async () => {
      setRefusal(null)
      const done = await cmdMakeReady(lineFleet, fixes)
      if (!done.ok) setRefusal({ code: done.refusal.code, sentence: done.refusal.sentence })
      else setAnswer(done.value)
      await useWorld.getState().refresh()
      setPressed((n) => n + 1)
      if (done.ok) onDone?.()
    })

  if (subject === null) return null
  if (bill === null) return read.loading && many ? <Skeleton className={`h-24 w-full ${className}`} data-testid="make-ready-loading" /> : null
  if (due.length === 0 && ashore.length === 0 && !many && refusal === null) return null
  return (
    <section className={`flex min-w-0 flex-col gap-2 ${className}`} data-testid="make-ready" data-fleets={bill.fleets} data-lines={due.length} data-total={total}>
      {due.length === 0 ? (
        (many || ashore.length === 0) && (
          <p className="text-t-body text-ink-muted" data-testid="make-ready-none" data-done={answer !== null || undefined}>
            {t('fleets.readyNone')}
          </p>
        )
      ) : (
        <ul className="flex min-w-0 flex-col">
          {due.map((l) => (
            <Line key={`${l.fleet_id}:${l.fix}`} line={l} named={many} busy={press.pending} onFix={() => void go(l.fleet_id, [l.fix])} />
          ))}
        </ul>
      )}
      {ashore.length > 0 && (
        <ul className="flex min-w-0 flex-col" data-testid="land-stores">
          {ashore.map((l) => (
            <li key={l.fleet_id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-edge py-2 last:border-b-0" data-testid="land-stores-line" data-fleet-id={l.fleet_id} data-tons={l.tons} data-days={l.days} data-keep={l.keep}>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-t-body text-ink">{t('fleets.supplies')}</span>
                {many && <span className="break-words text-t-caption text-ink-muted">{l.fleet}</span>}
                <span className="break-words text-t-caption text-ink-muted" data-testid="land-stores-what">
                  {t('fleets.landStores', { days: formatVoyageDays(l.days), tons: formatTons(l.tons, 0) })}
                </span>
                <span className="break-words text-t-caption text-ink-muted" data-testid="land-stores-free">
                  {t('fleets.landFree')}
                </span>
              </span>
              <Button size="sm" variant="secondary" disabled={press.pending} onClick={() => void land(l)} data-testid="land-stores-go">
                {t('fleets.landKeep', { days: formatVoyageDays(l.keep, Number.isInteger(l.keep) ? 0 : 1) })}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {refusal && (
        <Note tone="danger" code={refusal.code} data-testid="make-ready-refusal">
          {refusal.sentence}
        </Note>
      )}
      {payable.length > 0 && (
        <Button variant={quiet ? 'secondary' : 'primary'} className="w-full" busy={press.pending} onClick={() => void go(fleetId, fixes)} data-testid="make-ready-go" data-total={total}>
          {t('fleets.readyFor', { n: formatDucats(total) })}
        </Button>
      )}
    </section>
  )
}

/** One fix that is due: what it is (and whose, when several fleets are on the bill), its cost and its own press, or why it cannot be done. */
function Line({ line: l, named, busy, onFix }: { line: ReadyLine; named: boolean; busy: boolean; onFix: () => void }) {
  const t = useT()
  const word = t(FIX_WORD[l.fix])
  // 0609: a supplies line tops her up to the days asked; a server before 0609 (no `days`) filled her, and said so
  const act = l.fix === 'crew' ? (l.hired != null ? t('inn.hire', { n: formatInt(l.hired) }) : t('corp.hire')) : l.fix === 'supplies' ? t(l.days != null ? 'fleets.readyTopUp' : 'ship.fillUp') : t('corp.repair')
  // the days she will hold after it, and the room they take of her hold (none where stores have their own space)
  const stores =
    l.fix === 'supplies' && l.ok && l.endurance_days != null
      ? l.hold_t != null && l.hold_t > 0
        ? t('fleets.readyStores', { days: formatVoyageDays(l.endurance_days), tons: formatTons(l.hold_t, l.hold_t < 10 ? 1 : 0) })
        : formatVoyageDays(l.endurance_days)
      : null
  return (
    <li className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-edge py-2 last:border-b-0" data-testid="make-ready-line" data-fix={l.fix} data-fleet-id={l.fleet_id} data-ok={l.ok} data-cost={l.cost ?? undefined}>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-t-body text-ink">{word}</span>
        {named && <span className="break-words text-t-caption text-ink-muted">{l.fleet}</span>}
        {stores !== null && (
          <span className="break-words text-t-caption text-ink-muted" data-testid="make-ready-stores" data-days={l.endurance_days} data-hold={l.hold_t ?? undefined}>
            {stores}
          </span>
        )}
      </span>
      {l.ok ? (
        <>
          <Figure value={formatDucats(l.cost ?? 0)} />
          <Button size="sm" variant="secondary" disabled={busy} onClick={onFix} data-testid="make-ready-fix">
            {act}
          </Button>
        </>
      ) : (
        l.refusal && (
          <Note tone="warning" code={l.refusal.code} figures={l.refusal.figures} sea={seaWallOf(l.refusal)} className="basis-full" data-testid="make-ready-line-refusal">
            {l.refusal.sentence}
          </Note>
        )
      )}
    </li>
  )
}
