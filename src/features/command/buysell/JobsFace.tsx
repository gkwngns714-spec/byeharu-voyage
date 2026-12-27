import { useState } from 'react'
import { Button, Facts, Figure, Hint, Note, Paper, Row, Skeleton, Tray, refusalWords } from '../../../components/ui'
import { GoodRow } from '../../../components/goods'
import { useShellState } from '../../../app/shellState'
import { formatDucats, formatInt, formatPrice, formatPriceFigure, formatRealShort, formatUnits, tonsWord } from '../../../lib/format'
import { properName, useLocale, useT } from '../../../lib/i18n'
import { cmdPreviewFulfil, type FleetView, type TradeRequest } from '../../../lib/rpc'
import { usePreviewRead, type PreviewRead } from '../../../live/usePreviewRead'
import { purseMove } from './billRules'
import { useShipJobs } from '../../../live/useShipJobs'
import { soldAt } from '../../../domain/market'
import { usePins } from '../../../live/pins'
import { PricesCell } from '../../../live/prices/PricesCell'
import { useNearRule } from '../../../live/prices/useNearPrices'
import { useGoodPrices } from '../../../live/useGoodPrices'
import { portNameOf, useWorld } from '../../../live/worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// JOBS: TRADE'S THIRD FACE (the worthy plan 2026-12-27, slice 2 "Ship jobs: a cargo with a clock"; app/launchList.ts `shipJobs`)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// A city wants a cargo: "60 Salt · pays 23,580 · 3h 10m left". At most two a city (the server's cap), hold-sized only. The city in
// hand is Trade's own (the chips), so she reads any city's board from where she lies or from sea.
//
// THE ROW DOES NOT SAY WHERE TO BUY (owner row 411: planning is hers). The server keeps a seller near by for every job it posts (0598:
// ten minutes of sailing at the most, in a square and a sea a new company may enter), so a job can be done. The served `from` is drawn
// nowhere here.
// THE JOB'S SHEET SAYS WHERE ITS GOOD IS SOLD, AS FAR AS SHE KNOWS (the play-test of 2026-12-28: "a job's sheet does not say where the
// good is sold; I matched by memory"): one line, the nearest city SHE KNOWS a price of that sells it, its price and how far, or that
// no city she knows sells it; and the good's Prices press. It is her own knowledge (the Prices table's rows, domain/market/nearPrice.ts),
// not the server's `from`: a seller she has never seen is still hers to find.
//
// WHAT HAPPENS WITH PART OF A LOT, AND LATE, IS SAID BEFORE SHE COMMITS: one line under the faces, and again in the job's tray.
//   part   she is paid for what she brings (the sale and the bonus a unit); the job stays open for the rest (cmd.run_fulfil, 0311)
//   late   the job is gone; nothing is taken, and the goods are hers to sell at the city's price
//
// DELIVER IS ONE PRESS, WHERE HER FLEET LIES with the good on board: on the job's row here, and on the Sell face (JobsHere below), where
// Trade opens after an arrival. The press is the delivery (`cmd.fulfil`); its answer is the toast, in the server's own figure.
//
// EVERY FIGURE IS SERVED: the units the job still wants, the lot's pay (0598: world.quote's total plus the bonus), the clock.
//
// "PAYS" IS THE CITY'S FIGURE FOR THE WHOLE LOT, before what the sale costs HER (the profit tax, her crew's wages, a dock fee): those
// depend on what she paid for the goods, which no board knows. WHERE SHE LIES WITH THE GOOD ON BOARD the row says instead what her
// purse would get for what she carries, "You get": the delivery's own dry run (`cmd.preview_fulfil`, the purse the server read before
// and after: the Sell bill's own "You get", billRules.ts `purseMove`), asked once for her fleet as it stands, never on the beat. The
// toast after the press is the same reading of the real delivery. A city whose purse cannot pay says so on the row (0598 `city_short`).

/** One press: deliver what she carries of the job's good. The toast says what her purse got (the server's reading of it before and
 *  after), or the refusal; a refusal asks the board again at once (`again`: the job may be gone). */
function useDeliver(fleet: FleetView, onSaid: (words: string) => void, again: () => void) {
  const t = useT()
  const locale = useLocale()
  const fulfil = useWorld((s) => s.fulfil)
  const [busy, setBusy] = useState<string | null>(null)
  const deliver = (job: TradeRequest) => {
    if (busy !== null) return
    setBusy(job.id)
    void fulfil(fleet.id, job.id).then((r) => {
      setBusy(null)
      if (r) {
        onSaid(t('jobs.delivered', { n: formatInt(r.contract?.qty ?? r.lines[0]?.qty ?? 0), good: properName('good', job.good, job.name), total: formatDucats(purseMove(r)) }))
        return
      }
      const refusal = useWorld.getState().refusal
      onSaid(refusal ? refusalWords(locale, refusal.code, refusal.figures, refusal.sentence) || refusal.sentence : '')
      again()
    })
  }
  return { busy, deliver }
}

/** THE DELIVERY'S DRY RUN, where she lies with the good on board (null subject elsewhere: nothing is asked): what her purse would get,
 *  or why the server would refuse. Asked once for her fleet as it stands (its version), not on the beat. */
function useJobDryRun(fleet: FleetView, job: TradeRequest, can: boolean): PreviewRead {
  return usePreviewRead(can ? `${fleet.id}:job:${job.id}` : null, () => cmdPreviewFulfil(fleet.id, job.id), fleet.version)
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
        job.city_short === true && (
          <span className="text-danger" data-testid="job-short">
            {t('jobs.cityShort')}
          </span>
        ),
        <span data-testid="job-left">{t('jobs.left', { time: formatRealShort(Date.parse(job.expires_at) - nowMs) })}</span>,
        have >= 1 && <span className="text-accent">{t('jobs.onBoard', { n: formatInt(Math.floor(have)) })}</span>,
      ]}
    />
  )
}

/** What the lot pays (the city's figure, "Pays"), or, with her dry run in hand, what her purse would get for what she carries ("You
 *  get"): the word over the figure, as the bill line's cells are. */
function JobPays({ job, dry }: { job: TradeRequest; dry: PreviewRead | null }) {
  const t = useT()
  const get = dry?.estimate ? purseMove(dry.estimate) : null
  const figure = get ?? job.total ?? null
  return (
    <span className="flex flex-col items-end text-right" data-testid="job-pays" data-total={job.total ?? undefined} data-get={get ?? undefined}>
      <span className="text-t-caption leading-4 text-ink-muted">{t(get !== null ? 'jobs.youGet' : 'jobs.pays')}</span>
      <b className="text-t-body leading-6 tabular-nums text-success">{figure !== null ? formatPriceFigure(figure) : ''}</b>
    </span>
  )
}

/** ONE JOB'S ROW: the good, how many, the time left, what it pays; where she lies with it on board, her own figure and Deliver. A
 *  delivery the server would refuse says why in the row's second line, and has no press. */
function JobRow({ fleet, job, here, have, open, onOpen, busy, deliver }: { fleet: FleetView; job: TradeRequest; here: boolean; have: number; open: boolean; onOpen: () => void; busy: string | null; deliver: (job: TradeRequest) => void }) {
  const t = useT()
  const locale = useLocale()
  const catalogue = useWorld((s) => s.goodByCode)
  const can = here && have >= 1
  const dry = useJobDryRun(fleet, job, can)
  const refusal = can ? dry.refusal : null
  return (
    <GoodRow
      good={{ code: job.good, name: properName('good', job.good, job.name), category: job.category, goodClass: catalogue[job.good]?.class }}
      crate
      end
      selected={open}
      onPress={onOpen}
      sub={
        refusal ? (
          <span className="block truncate text-t-caption text-danger" title={refusal.sentence} data-testid="job-refusal" data-code={refusal.code}>
            {refusalWords(locale, refusal.code, refusal.figures, refusal.sentence) || refusal.sentence}
          </span>
        ) : (
          <JobFacts job={job} have={here ? 0 : have} />
        )
      }
      value={<JobPays job={job} dry={can ? dry : null} />}
      beside={
        can && !refusal ? (
          <Button variant="primary" size="sm" className="shrink-0" onClick={() => deliver(job)} disabled={busy !== null} busy={busy === job.id} busyLabel={t('jobs.delivering')} data-testid="job-deliver" data-confirm="">
            {t('jobs.deliver')}
          </Button>
        ) : undefined
      }
      data-testid="job-row"
      data-units={job.qty}
      data-total={job.total ?? undefined}
      data-have={Math.floor(have)}
    />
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
  const { jobs, loading, again } = useShipJobs(portId, fleet.version)
  const { busy, deliver } = useDeliver(fleet, onSaid, again)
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
          {jobs.map((j) => (
            <JobRow key={j.id} fleet={fleet} job={j} here={here} have={aboard[j.good] ?? 0} open={open === j.id} onOpen={() => setOpen(open === j.id ? null : j.id)} busy={busy} deliver={deliver} />
          ))}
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
            <JobSoldAt job={job} fleet={fleet} />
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

/** WHERE THE JOB'S GOOD IS SOLD: the nearest city she knows a price of that sells it ("Seville · Buy 1,126 · 5m"), or that none she
 *  knows does. The Prices table's own rows for her fleet in hand, asked when the sheet opens; the line keeps its place while it is
 *  asked. Dark (seen prices off), no line. */
function JobSoldAt({ job, fleet }: { job: TradeRequest; fleet: FleetView }) {
  const t = useT()
  const { on } = usePins()
  const goodId = useWorld((s) => s.goodByCode[job.good]?.id ?? null)
  const portByCode = useWorld((s) => s.portByCode)
  const read = useGoodPrices(on ? goodId : null, fleet.id, fleet.version)
  const rule = useNearRule()
  if (!on || goodId === null) return null
  const rows = read.view && read.view.on ? read.view.rows : null
  const at = rows ? soldAt(rows, rule) : null
  const here = at !== null && fleet.status === 'DOCKED' && fleet.port === at.port
  const words =
    rows === null ? (
      <span className="text-t-label text-ink-faint">{read.loading ? '' : t('jobs.soldNowhere')}</span>
    ) : at === null ? (
      <span className="text-right text-t-label text-ink-muted">{t('jobs.soldNowhere')}</span>
    ) : (
      <span className="text-right text-t-label tabular-nums text-ink">
        <span data-name="">{portNameOf(portByCode, at.port)}</span> · {t('desk.buy')} {formatPriceFigure(at.buy as number)} · {here ? t('desk.here') : formatRealShort((at.seconds as number) * 1000)}
      </span>
    )
  return (
    <Row
      label={t('jobs.soldIn')}
      value={
        <span className="flex min-w-0 items-center justify-end gap-2">
          {words}
          <PricesCell good={goodId} fleet={fleet.id} data-testid="job-tray-prices" />
        </span>
      }
      data-testid="job-tray-sold"
      data-port={at?.port}
      data-none={rows !== null && at === null ? '' : undefined}
    />
  )
}

function JobClock({ job }: { job: TradeRequest }) {
  const { nowMs } = useShellState()
  return <Figure value={formatRealShort(Date.parse(job.expires_at) - nowMs)} />
}

/** SELL, WHERE SHE LIES WITH A JOB'S GOOD ON BOARD: the job stands over her hold with its one press, so a cargo fetched for a job is not
 *  sold at the plain price by "Sell all". Nothing is drawn where no job here wants what she carries. */
export function JobsHere({ fleet, city, portId, aboard, onSaid }: { fleet: FleetView; city: string; portId: string; aboard: Readonly<Record<string, number>>; onSaid: (words: string) => void }) {
  const { jobs, again } = useShipJobs(portId, fleet.version)
  const { busy, deliver } = useDeliver(fleet, onSaid, again)
  const mine = (jobs ?? []).filter((j) => (aboard[j.good] ?? 0) >= 1)
  if (mine.length === 0) return null
  return (
    <div className="flex min-w-0 flex-col gap-2" data-testid="jobs-here">
      {mine.map((j) => (
        <JobHere key={j.id} fleet={fleet} city={city} job={j} busy={busy} deliver={deliver} />
      ))}
    </div>
  )
}

/** One job over her hold: "Lisbon wants 40 Cardamom", what she would get for what she carries, and the press. */
function JobHere({ fleet, city, job, busy, deliver }: { fleet: FleetView; city: string; job: TradeRequest; busy: string | null; deliver: (job: TradeRequest) => void }) {
  const t = useT()
  const locale = useLocale()
  const portByCode = useWorld((s) => s.portByCode)
  const dry = useJobDryRun(fleet, job, true)
  const get = dry.estimate ? purseMove(dry.estimate) : null
  const words = t('jobs.here', { city: portNameOf(portByCode, city), n: formatInt(job.qty), good: properName('good', job.good, job.name) })
  return (
    // the bill line's own paper (faceParts.tsx BillBar): a second line of the same kind, the job's
    <Paper label={words} className="min-h-14 flex-row! items-center gap-3! px-3! py-2!" data-testid="job-here" data-good={job.good} data-total={job.total ?? undefined} data-get={get ?? undefined}>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="min-w-0 text-t-label font-semibold break-words">{words}</span>
        {dry.refusal ? (
          <span className="text-t-caption text-danger" data-testid="job-here-refusal">
            {refusalWords(locale, dry.refusal.code, dry.refusal.figures, dry.refusal.sentence) || dry.refusal.sentence}
          </span>
        ) : (
          <span className="text-t-caption tabular-nums">
            {t(get !== null ? 'jobs.youGet' : 'jobs.pays')} <b>{get !== null ? formatPriceFigure(get) : job.total != null ? formatPriceFigure(job.total) : ''}</b>
          </span>
        )}
      </span>
      {!dry.refusal && (
        <Button variant="primary" size="sm" className="shrink-0" onClick={() => deliver(job)} disabled={busy !== null} busy={busy === job.id} busyLabel={t('jobs.delivering')} data-testid="job-here-deliver" data-confirm="">
          {t('jobs.deliver')}
        </Button>
      )}
    </Paper>
  )
}
