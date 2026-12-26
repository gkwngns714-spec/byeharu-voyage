import { useState } from 'react'
import { Button, Facts, Figure, Hint, Note, Paper, Row, Skeleton, Tray } from '../../../components/ui'
import { GoodRow } from '../../../components/goods'
import { useShellState } from '../../../app/shellState'
import { formatDucats, formatInt, formatPrice, formatPriceFigure, formatRealShort, formatUnits, tonsWord } from '../../../lib/format'
import { properName, useT } from '../../../lib/i18n'
import type { FleetView, TradeRequest } from '../../../lib/rpc'
import { useShipJobs } from '../../../live/useShipJobs'
import { portNameOf, useWorld } from '../../../live/worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// JOBS: TRADE'S THIRD FACE (the worthy plan 2026-12-27, slice 2 "Ship jobs: a cargo with a clock"; app/launchList.ts `shipJobs`)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// A city wants a cargo: "60 Salt · pays 23,580 · 3h 10m left". At most two a city (the server's cap), hold-sized only. The city in
// hand is Trade's own (the chips), so she reads any city's board from where she lies or from sea.
//
// THE ROW DOES NOT SAY WHERE TO BUY (owner row 411: planning is hers). The server keeps a seller near by for every job it posts (0598:
// ten minutes of sailing at the most, in a square and a sea a new company may enter), so a job can be done; finding the seller is the
// game. The served `from` is drawn nowhere here.
//
// WHAT HAPPENS WITH PART OF A LOT, AND LATE, IS SAID BEFORE SHE COMMITS: one line under the faces, and again in the job's tray.
//   part   she is paid for what she brings (the sale and the bonus a unit); the job stays open for the rest (cmd.run_fulfil, 0311)
//   late   the job is gone; nothing is taken, and the goods are hers to sell at the city's price
//
// DELIVER IS ONE PRESS, WHERE HER FLEET LIES with the good on board: on the job's row here, and on the Sell face (JobsHere below), where
// Trade opens after an arrival. The press is the delivery (`cmd.fulfil`); its answer is the toast, in the server's own figure.
//
// EVERY FIGURE IS SERVED: the units the job still wants, the lot's pay (0598: world.quote's total plus the bonus), the clock.

/** One press: deliver what she carries of the job's good. The toast says what the server paid, or its refusal. */
function useDeliver(fleet: FleetView, onSaid: (words: string) => void) {
  const t = useT()
  const fulfil = useWorld((s) => s.fulfil)
  const [busy, setBusy] = useState<string | null>(null)
  const deliver = (job: TradeRequest) => {
    if (busy !== null) return
    setBusy(job.id)
    void fulfil(fleet.id, job.id).then((r) => {
      setBusy(null)
      if (r) onSaid(t('jobs.delivered', { n: formatInt(r.contract?.qty ?? r.lines[0]?.qty ?? 0), good: properName('good', job.good, job.name), total: formatDucats(r.totals.net) }))
      else onSaid(useWorld.getState().refusal?.sentence ?? '')
    })
  }
  return { busy, deliver }
}

/** "60 wanted · 3h 10m left · 12 on board": the job's second line. `have`: what she carries of it, said where no Deliver press says it
 *  (a city she does not lie in); 0: not said. */
function JobFacts({ job, have }: { job: TradeRequest; have: number }) {
  const t = useT()
  const { nowMs } = useShellState()
  return (
    <Facts
      className="block text-t-caption tabular-nums text-ink-muted"
      items={[
        t('jobs.wants', { n: formatInt(job.qty) }),
        <span data-testid="job-left">{t('jobs.left', { time: formatRealShort(Date.parse(job.expires_at) - nowMs) })}</span>,
        have >= 1 && <span className="text-accent">{t('jobs.onBoard', { n: formatInt(Math.floor(have)) })}</span>,
      ]}
    />
  )
}

/** What the lot pays: the word over the figure, as the bill line's cells are. */
function JobPays({ job }: { job: TradeRequest }) {
  const t = useT()
  return (
    <span className="flex flex-col items-end text-right" data-testid="job-pays" data-total={job.total ?? undefined}>
      <span className="text-t-caption leading-4 text-ink-muted">{t('jobs.pays')}</span>
      <b className="text-t-body leading-6 tabular-nums text-success">{job.total != null ? formatPriceFigure(job.total) : ''}</b>
    </span>
  )
}

export function JobsFace({
  fleet,
  city,
  portId,
  here,
  aboard,
  onSaid,
}: {
  fleet: FleetView
  /** The city in hand (CODE) and its port id; null: none chosen. */
  city: string | null
  portId: string | null
  /** Her fleet lies at the city in hand: a job whose good she carries can be delivered. */
  here: boolean
  /** Units on board by good code. */
  aboard: Readonly<Record<string, number>>
  /** Words for Trade's one toast. */
  onSaid: (words: string) => void
}) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const catalogue = useWorld((s) => s.goodByCode)
  const { jobs, loading } = useShipJobs(portId, fleet.version)
  const { busy, deliver } = useDeliver(fleet, onSaid)
  const [open, setOpen] = useState<string | null>(null)
  const job = open === null ? null : (jobs?.find((j) => j.id === open) ?? null)
  const cityName = city ? portNameOf(portByCode, city) : ''
  return (
    <div className="flex min-w-0 flex-col gap-2" data-testid="jobs-face" data-city={city ?? ''}>
      {/* before she commits: what happens with part of a lot, and late */}
      <div className="flex h-14 items-center">
        <Hint data-testid="jobs-rules">{t('jobs.rules')}</Hint>
      </div>
      {jobs === null ? (
        loading ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-13 w-full" />
            <Skeleton className="h-13 w-full" />
          </div>
        ) : (
          <Note tone="neutral" data-testid="jobs-none">{t('jobs.none')}</Note>
        )
      ) : jobs.length === 0 ? (
        <Note tone="neutral" data-testid="jobs-none">{t('jobs.none')}</Note>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-x-6 xl:grid-cols-2" data-testid="jobs-list">
          {jobs.map((j) => {
            const have = aboard[j.good] ?? 0
            return (
              <GoodRow
                key={j.id}
                good={{ code: j.good, name: properName('good', j.good, j.name), category: j.category, goodClass: catalogue[j.good]?.class }}
                crate
                end
                selected={open === j.id}
                onPress={() => setOpen(open === j.id ? null : j.id)}
                sub={<JobFacts job={j} have={here ? 0 : have} />}
                value={<JobPays job={j} />}
                beside={
                  here && have >= 1 ? (
                    <Button variant="primary" size="sm" className="shrink-0" onClick={() => deliver(j)} disabled={busy !== null} busy={busy === j.id} busyLabel={t('jobs.delivering')} data-testid="job-deliver" data-confirm="">
                      {t('jobs.deliver')}
                    </Button>
                  ) : undefined
                }
                data-testid="job-row"
                data-units={j.qty}
                data-total={j.total ?? undefined}
                data-have={Math.floor(have)}
              />
            )
          })}
        </div>
      )}
      {job && (
        <Tray mode="over" detent="half" onDetentChange={(next) => next === 'closed' && setOpen(null)} title={<span data-name="">{properName('good', job.good, job.name)}</span>} data-testid="job-tray">
          <div className="flex min-w-0 flex-col pb-3">
            <Row label={t('jobs.lot')} value={<Figure value={t('jobs.lotValue', { n: formatInt(job.qty), tons: `${formatInt(Math.ceil(job.qty * job.bulk))} ${tonsWord(Math.ceil(job.qty * job.bulk))}` })} />} data-testid="job-tray-lot" />
            <Row label={t('jobs.pays')} value={<Figure value={job.total != null ? formatDucats(job.total) : ''} tone="success" size="figure" />} data-testid="job-tray-pays" />
            <Row label={t('jobs.bonus')} value={<Figure value={formatDucats(job.premium_ducats)} />} data-testid="job-tray-bonus">
              <span className="block text-t-caption text-ink-muted">{t('jobs.bonusEach', { price: formatPrice(job.premium_per_unit) })}</span>
            </Row>
            <Row label={t('jobs.clock')} value={<JobClock job={job} />} data-testid="job-tray-clock" />
            <Row label={t('jobs.partRule')} value={<span className="text-right text-t-label text-ink-muted">{t('jobs.partSays')}</span>} data-testid="job-tray-part" />
            <Row label={t('jobs.lateRule')} value={<span className="text-right text-t-label text-ink-muted">{t('jobs.lateSays')}</span>} hairline={false} data-testid="job-tray-late" />
            {(aboard[job.good] ?? 0) >= 1 &&
              (here ? (
                <Button variant="primary" className="mt-3 w-full" onClick={() => deliver(job)} disabled={busy !== null} busy={busy === job.id} busyLabel={t('jobs.delivering')} data-testid="job-tray-deliver">
                  {t('jobs.deliver')} · {formatUnits(Math.min(Math.floor(aboard[job.good] ?? 0), job.qty))}
                </Button>
              ) : (
                <Note tone="neutral" className="mt-3" data-testid="job-tray-bring">
                  {t('jobs.notHere', { city: cityName })}
                </Note>
              ))}
          </div>
        </Tray>
      )}
    </div>
  )
}

function JobClock({ job }: { job: TradeRequest }) {
  const { nowMs } = useShellState()
  return <Figure value={formatRealShort(Date.parse(job.expires_at) - nowMs)} />
}

/** SELL, WHERE SHE LIES WITH A JOB'S GOOD ON BOARD: the job stands over her hold with its one press, so a cargo fetched for a job is not
 *  sold at the plain price by "Sell all". Nothing is drawn where no job here wants what she carries. */
export function JobsHere({ fleet, city, portId, aboard, onSaid }: { fleet: FleetView; city: string; portId: string; aboard: Readonly<Record<string, number>>; onSaid: (words: string) => void }) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const { jobs } = useShipJobs(portId, fleet.version)
  const { busy, deliver } = useDeliver(fleet, onSaid)
  const mine = (jobs ?? []).filter((j) => (aboard[j.good] ?? 0) >= 1)
  if (mine.length === 0) return null
  return (
    <div className="flex min-w-0 flex-col gap-2" data-testid="jobs-here">
      {mine.map((j) => {
        const words = t('jobs.here', { city: portNameOf(portByCode, city), n: formatInt(j.qty), good: properName('good', j.good, j.name) })
        return (
          // the bill line's own paper (faceParts.tsx BillBar): a second line of the same kind, the job's
          <Paper key={j.id} label={words} className="min-h-14 flex-row! items-center gap-3! px-3! py-2!" data-testid="job-here" data-good={j.good} data-total={j.total ?? undefined}>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="min-w-0 text-t-label font-semibold break-words">{words}</span>
              <span className="text-t-caption tabular-nums">
                {t('jobs.pays')} <b>{j.total != null ? formatPriceFigure(j.total) : ''}</b>
              </span>
            </span>
            <Button variant="primary" size="sm" className="shrink-0" onClick={() => deliver(j)} disabled={busy !== null} busy={busy === j.id} busyLabel={t('jobs.delivering')} data-testid="job-here-deliver" data-confirm="">
              {t('jobs.deliver')}
            </Button>
          </Paper>
        )
      })}
    </div>
  )
}
