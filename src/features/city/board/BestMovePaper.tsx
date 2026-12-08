import { useMemo } from 'react'
import { SmallPaperChart } from '../../../chart'
import { Button, Crate, DEAD_INK_CLASS, FOLD, FoldMark, FigurePair, Icon, Note, Paper, Skeleton, Wait, useWide, type IconName } from '../../../components/ui'
import { planLines } from '../../../domain/plan'
import { formatInt, formatRealShort } from '../../../lib/format'
import { signed } from './rateLines'
import type { LatLon } from '../../../lib/geo'
import { properName, useT } from '../../../lib/i18n'
import type { FleetView, HqMove, HqUnfit } from '../../../lib/rpc'
import { useFleetNav } from '../../../live/useFleetNav'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { toggleHq } from '../../../app/hqPlace'
import { RunBill } from '../corp/RunBill'
import { billOfMove, billOfSale, type Bill } from '../corp/billOf'
import { useWorkers } from '../corp/workerRows'
import { useBestSend, useSendPress, type BestSend } from './bestSend'
import { KIND_ICON } from './jobMarks'
import { useMoveTitle } from './moveTitle'
import { courseOf } from './harbourMarks'
import { useServedPress } from './servedPress'
import { mendFirst, type Board, type MoveData } from './useBoard'
import { useMovePress } from './useMovePress'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE ONE PAPER ON HQ: THE BEST MOVE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "one paper: the deal, with its route on a
// small chart inside the paper, one brass button")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// What HQ asks her to decide, said once, as figures: the good on its crate, where it goes, the profit (the paper's one large figure),
// the time and the cost; its course on a small paper chart; ONE brass button under the paper that does it.
//   the board serves moves   its first move (world.hq_board, 0480, in the server's order); the button is its own press (useMovePress:
//                            a trade she buys for opens Assign filled in, any other commits its act or opens its sheet in place)
//   no move served           (the board dark, or none today) her first idle fleet's best paying sale from where she lies (bestSend.ts:
//                            the Trade desk's own served read); the button sends her (the trade sheet on that trip, in place)
//   nothing to send          what to do next, in figures: her purse and her idle fleet's free hold, and the button opens the Market
// COIN A REAL HOUR, WHAT IT LOCKS, AND NEVER A TRIP SHE CANNOT SAIL (owner row 402, 2026-12-07; the server's rule is 0552):
//   the hour      the board's first move is the one that pays most a real hour (its `score`: the trip's profit over the trip's whole real
//                 time); a trade says it in its bill's Profit line, any other move beside its time
//   the lock      a contract to take says the collateral it holds until delivered, over her purse
//   cannot sail   a fleet the server calls unfit (`unfit`: the sail's own refusal, her crew or her flagship's hull) is offered no trip: the
//                 board serves her none. While it serves no trip to anyone (useBoard.ts `mendFirst`), the paper says that fleet, the
//                 refusal and its one press (Hire crew, Repair) before any other move, and the second source is not asked
// A NEW COMPANY NEVER OPENS ON EMPTY BOXES (docs/design/ui-review-2026-12-03.md: "HQ opens on empty boxes for a new company, with the
// developer word Board off"): one of the three always stands, and none says why another does not.
// The paper is one fixed shape at each width whichever it holds (its least height holds the tallest it draws: a trade with its bill
// under the chart, corp/RunBill.tsx), so a read landing late moves nothing under it.
// Its route is the served course (a move's own SAIL lines, 0482), or the one course author's for a sale (domain/plan `planLines`);
// with none, the two harbours are marked and no line is drawn (never a straight line over the land).

/** What the paper holds, whichever source it came from. */
interface Deal {
  source: 'served' | 'sale' | 'next'
  kind: string
  good: string | null
  icon: IconName
  name: string
  from: string | null
  to: string | null
  profit: number | null
  seconds: number | null
  cost: number | null
  /** Coin a real hour, as served (the board's `score`); null where none is served. Said beside the time where the deal has no bill. */
  perHour: number | null
  /** A contract to take: the collateral it holds until delivered; null for any other move. */
  locks: number | null
  /** A trade's bill (corp/RunBill.tsx): bought where at what price, sold where at what price, what it leaves. Null for any other move. */
  bill: Bill | null
  course: readonly LatLon[] | undefined
  go: { word: string; icon: IconName; press: () => void; busy?: boolean; folds: boolean }
  attrs: Record<string, string | number | undefined>
}

/** One fleet of hers lying idle in port, the first in her worker order (the one the paper offers to send). */
function useIdleFleet(): FleetView | null {
  const fleets = useWorld((s) => s.fleets)
  const { rows } = useWorkers()
  const idle = rows.find((r) => r.kind === 'fleet' && r.berth === 'idle' && r.state === 'idle')
  const f = idle ? fleets.find((x) => x.id === idle.id) : fleets.find((x) => x.status === 'DOCKED' && x.queue.length === 0)
  return f && f.status === 'DOCKED' ? f : null
}

/** A sale's course: the one course author's, from where she lies to where it sells (no line when it has none). */
function useSaleCourse(send: BestSend | null | undefined): readonly LatLon[] | undefined {
  const nav = useFleetNav()(send?.fleet.id)
  const portByCode = useWorld((s) => s.portByCode)
  return useMemo(() => {
    if (!send || !nav || !send.sale.port) return undefined
    const plan = { good: send.sale.good, buyAt: send.at, sellAt: send.sale.port, units: send.sale.units, max: null, min: null, insure: false }
    const text = planLines(plan, send.fleet, nav, portByCode)
    return text.ok ? text.legs.flatMap((l) => l.path.map(([lat, lon]) => ({ lat, lon }))) : undefined
  }, [send, nav, portByCode])
}

/** The board's first served move, as the paper draws it. */
function useServedDeal(m: HqMove | null, data: MoveData | null): Deal | null {
  const t = useT()
  const title = useMoveTitle()
  const press = useMovePress()
  const pending = useServedPress((s) => (m ? s.pending === m.id : false))
  if (!m || !data) return null
  const course = courseOf(m).flat()
  const word: Record<HqMove['kind'], string> = {
    trade: m.fleet_name ? t('hq.sendShip', { name: m.fleet_name }) : t('hq.send'),
    contract: m.fleet_name ? t('hq.sendShip', { name: m.fleet_name }) : t('hq.send'),
    request: t('hq.fulfil', { good: '' }).trim(),
    yard: t('hq.doBuild'),
    role: t('hq.doSet'),
    land: t('hq.doCollect'),
    crew: t('hq.doHire'),
    invest: t('hq.invest'),
  }
  return {
    source: 'served',
    kind: m.kind,
    good: m.needs.good ?? null,
    icon: KIND_ICON[m.kind],
    name: title(m),
    from: m.at,
    to: m.needs.to ?? null,
    profit: m.kind === 'yard' ? null : m.profit,
    seconds: m.seconds,
    cost: m.needs.cost ?? null,
    perHour: m.score,
    locks: m.act.rpc === 'cmd.take_contract' ? (m.needs.collateral ?? null) : null,
    bill: billOfMove(m),
    course: course.length > 1 ? course : undefined,
    go: { word: word[m.kind], icon: m.kind === 'trade' || m.kind === 'contract' ? 'sailing' : KIND_ICON[m.kind], press: () => press(data), busy: pending, folds: true },
    attrs: { 'data-act': m.act.rpc, 'data-fleet': m.fleet ?? undefined, 'data-profit': m.profit ?? undefined },
  }
}

export function BestMovePaper({ board, port }: { board: Board; port: string }) {
  const t = useT()
  const wide = useWide()
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const ducats = useWorld((s) => s.player?.ducats ?? null)
  // 0552: no trip is served and a fleet of hers cannot sail now: she is mended first (the paper says why, its button is the fix)
  const mend = mendFirst(board)
  const first = mend ? undefined : board.moves[0]
  const served = first && first.data.kind === 'served' ? first.data.move : null
  const servedDeal = useServedDeal(served, first?.data ?? null)
  const idle = useIdleFleet()
  // the sale is asked only while the board offers no move (it is the paper's second source, never a second ranking beside the board's)
  const sendRead = useBestSend(servedDeal || board.asking || mend ? null : idle)
  const send = useSendPress()
  const saleCourse = useSaleCourse(sendRead)

  const goodName = (code: string) => properName('good', code, goodByCode[code]?.name ?? code)
  const deal: Deal | null | undefined = servedDeal
    ? servedDeal
    : board.asking || sendRead === undefined
      ? undefined
      : sendRead
        ? {
            source: 'sale',
            kind: 'trade',
            good: sendRead.sale.good,
            icon: 'crate',
            name: goodName(sendRead.sale.good),
            from: sendRead.at,
            to: sendRead.sale.port,
            profit: sendRead.sale.profit,
            seconds: sendRead.sale.seconds ?? null,
            cost: sendRead.sale.cost ?? null,
            perHour: null,
            locks: null,
            bill: billOfSale(sendRead.sale, sendRead.at),
            course: saleCourse,
            go: { word: t('hq.sendShip', { name: sendRead.fleet.name }), icon: 'sailing', press: () => send(sendRead), folds: true },
            attrs: { 'data-fleet': sendRead.fleet.id, 'data-profit': sendRead.sale.profit ?? undefined },
          }
        : null

  // More: every move the board serves, the paper's own among them (folded in place, with their map and their filters)
  const more = board.moves.length > 0
  const head = (
    <div className="flex min-h-8 items-center justify-between gap-2">
      <span className="text-t-label font-semibold text-ink-muted">{deal === null ? t('hq.next') : t('hq.bestMove')}</span>
      {/* More: every move the board serves, folded in place (the old Best moves' More) */}
      <button
        type="button"
        disabled={!more}
        onClick={() => toggleHq({ sheet: 'moves' })}
        {...(more ? FOLD : {})}
        className={`-my-1.5 flex min-h-11 min-w-11 items-center justify-end gap-1 text-t-label font-semibold text-ink underline underline-offset-4 ${more ? '' : 'invisible'} ${DEAD_INK_CLASS}`}
        data-testid="hq-moves-more"
      >
        {t('hq.more')}
        <FoldMark size={14} />
      </button>
    </div>
  )

  return (
    <div className="flex min-w-0 flex-col gap-3 lg:gap-2" data-testid="hq-board" data-source={board.source ?? undefined} data-paper-source={deal?.source ?? (deal === null ? 'next' : 'asking')}>
      {/* its least height: what it held before the bill (14.5 rem; 14 on a desk) and the bill's own room under it with its gap
          (corp/RunBill.tsx BILL_ROOM_CLASS: 101 px, 152 px under 360 px, and 12 px) */}
      <Paper className="min-h-[21.625rem] max-[359px]:min-h-[24.75rem] lg:min-h-[21.125rem]" data-testid="hq-best" label={t('hq.bestMove')}>
        {deal === undefined ? (
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-4" aria-busy>
            <Skeleton className="aspect-[150/190] w-full rounded-paper lg:aspect-[30/19]" />
            <div className="flex flex-col gap-3">
              {head}
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-10 w-2/3" />
            </div>
          </div>
        ) : deal === null ? (
          <NextStep head={head} ducats={ducats} idle={idle} port={port} unfit={mend} />
        ) : (
          <div className="flex flex-col gap-3" data-kind={deal.kind} data-good={deal.good ?? undefined} data-port={deal.to ?? undefined} {...deal.attrs}>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] items-start gap-4">
            <DealChart deal={deal} portByCode={portByCode} />
            <div className="flex min-w-0 flex-col gap-1.5">
              {head}
              <div className="flex min-w-0 items-center gap-3">
                {/* under 360 px the crate gives its room to the good's name (which must not break inside the word) */}
                <span className="contents max-[359px]:hidden">
                  {deal.good ? <Crate code={deal.good} category={goodByCode[deal.good]?.category ?? ''} /> : <span className="bv-crate flex h-11 w-11 shrink-0 items-center justify-center rounded-plate"><Icon name={deal.icon} size={24} /></span>}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="break-words font-name text-t-heading font-bold leading-tight text-ink max-[359px]:text-t-body" data-testid="hq-best-name">
                    {deal.good && deal.source === 'served' && deal.kind === 'trade' ? goodName(deal.good) : deal.name}
                  </span>
                  {deal.to && <span className="text-t-caption text-ink-muted">{t('hq.toPort', { port: portNameOf(portByCode, deal.to) })}</span>}
                </span>
              </div>
              {/* the profit, the paper's one large figure, with the time and the cost beside it (under it where the paper is narrow) */}
              <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
                {deal.profit !== null && (
                  <span className={`text-t-figure font-bold tabular-nums lg:text-t-hero ${deal.profit < 0 ? 'text-danger' : 'text-success'}`} data-testid="hq-best-profit">
                    {signed(deal.profit)}
                  </span>
                )}
                <span className="flex flex-wrap gap-x-5 gap-y-2">
                  {deal.seconds !== null && <FigurePair label={t('hq.time')} value={formatRealShort(deal.seconds * 1000)} size={wide ? 'figure' : 'body'} />}
                  {/* a trade says what it is bought for in its bill, under; any other move's cost stands here */}
                  {deal.cost !== null && !deal.bill && <FigurePair label={t('corp.cost')} value={formatInt(deal.cost)} size={wide ? 'figure' : 'body'} />}
                  {/* coin a real hour, as served (a trade's bill says it in its Profit line) */}
                  {deal.perHour !== null && !deal.bill && (
                    <FigurePair label={t('hq.hourWord')} value={signed(Math.round(deal.perHour))} size={wide ? 'figure' : 'body'} data-testid="hq-best-rate" />
                  )}
                  {/* what a contract locks until it is delivered, over her purse */}
                  {deal.locks !== null && deal.locks > 0 && (
                    <FigurePair
                      label={t('hq.locks')}
                      value={ducats === null ? formatInt(deal.locks) : `${formatInt(deal.locks)} / ${formatInt(ducats)}`}
                      tone="warning"
                      size={wide ? 'figure' : 'body'}
                      data-testid="hq-best-locks"
                    />
                  )}
                </span>
              </div>
            </div>
          </div>
          {/* THE DEAL'S BILL (owner 2026-12-07), across the paper under its chart: what she buys, where and at what price, what it
              sells for and where, the upkeep and the profit, as served. The paper's least height holds it, so it moves nothing. */}
          {deal.bill && <RunBill bill={deal.bill} steady testid="hq-best-bill" />}
          </div>
        )}
      </Paper>
      {/* THE ONE BRASS BUTTON of HQ: it does what the paper says */}
      {deal ? (
        <Button
          variant="primary"
          size="lg"
          busy={deal.go.busy}
          onClick={deal.go.press}
          {...(deal.go.folds ? FOLD : {})}
          className="w-full"
          data-testid="hq-best-go"
        >
          <Icon name={deal.go.icon} size={20} />
          {deal.go.word}
          {deal.go.folds && <FoldMark size={16} />}
        </Button>
      ) : deal === null && mend ? (
        // she cannot sail: the one press is the fix where she lies (crew at the Inn, a hull at the yard)
        <Button
          variant="primary"
          size="lg"
          onClick={() => toggleHq(mend.code === 'E_CREW_SHORT' ? { sheet: 'inn', port: mend.at, fleet: mend.fleet } : { sheet: 'yard', port: mend.at })}
          {...FOLD}
          className="w-full"
          data-testid="hq-best-go"
          data-fix={mend.code === 'E_CREW_SHORT' ? 'hire' : 'repair'}
        >
          <Icon name={mend.code === 'E_CREW_SHORT' ? 'crew' : 'anchor'} size={20} />
          {t(mend.code === 'E_CREW_SHORT' ? 'corp.hire' : 'corp.repair')}
          <FoldMark size={16} />
        </Button>
      ) : deal === null ? (
        <Button variant="primary" size="lg" onClick={() => toggleHq({ sheet: 'place', place: 'market', port })} {...FOLD} className="w-full" data-testid="hq-best-go">
          <Icon name="scales" size={20} />
          {t('city.market')}
          <FoldMark size={16} />
        </Button>
      ) : (
        <Skeleton className="h-12 w-full rounded-control" />
      )}
    </div>
  )
}

/** The deal's small chart: its two harbours, and its course where there is one. A move that goes nowhere marks where it is done. */
function DealChart({ deal, portByCode }: { deal: Deal; portByCode: ReturnType<typeof useWorld.getState>['portByCode'] }) {
  const t = useT()
  const wide = useWide()
  const a = deal.from ? portByCode[deal.from] : undefined
  const b = deal.to ? portByCode[deal.to] : undefined
  const from = a ?? b
  const to = b ?? a
  if (!from || !to) return <span className="aspect-[150/190] w-full lg:aspect-[30/19]" />
  return (
    <SmallPaperChart
      from={{ name: from.name, lat: from.lat, lon: from.lon }}
      to={{ name: to.name, lat: to.lat, lon: to.lon }}
      course={deal.course}
      w={wide ? 300 : 150}
      h={190}
      label={t('hq.toPort', { port: to.name })}
      data-testid="hq-best-chart"
    />
  )
}

/** NOTHING TO SEND YET: what she has to go on, as figures (her purse, her idle fleet's free hold), and the button opens the Market. */
function NextStep({ head, ducats, idle, port, unfit }: { head: React.ReactNode; ducats: number | null; idle: FleetView | null; port: string; unfit: HqUnfit | null }) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const here = portByCode[port]
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] items-start gap-4" data-testid="hq-best-next">
      {here ? (
        <SmallPaperChart from={{ name: here.name, lat: here.lat, lon: here.lon }} to={{ name: here.name, lat: here.lat, lon: here.lon }} w={150} h={190} label={here.name} />
      ) : (
        <span />
      )}
      <div className="flex min-w-0 flex-col gap-3">
        {head}
        <FigurePair label={t('hq.purse')} value={ducats === null ? <Wait ch={6} label={t('ui.waiting')} /> : formatInt(ducats)} size="figure" />
        {idle && <FigurePair label={t('hq.hold')} value={`${Math.round(idle.free_hold)}`} unit={t('ui.unitTons')} size="figure" />}
        {/* 0552: why no trip is offered her: the sail's own refusal, as the server serves it (her crew aboard over what they need) */}
        {unfit && (
          <span className="flex min-w-0 flex-col" data-testid="hq-best-unfit" data-code={unfit.code} data-fleet={unfit.fleet}>
            <span className="break-words font-name text-t-body font-bold text-ink">{unfit.fleet_name}</span>
            <Note tone="danger" code={unfit.code} figures={unfit.figures} data-testid="hq-best-unfit-why">
              {unfit.sentence}
            </Note>
          </span>
        )}
      </div>
    </div>
  )
}

/** How many of the board's next moves stand under the rank; the rest are behind More. */
const NEXT_MOVES = 3

/** ONE ROW'S HEIGHT AND THE ROOM OF THREE, ONE AUTHORITY (hq.moves.spec.ts "the same box before the board answers and after", #907's
 *  last run). A row is its name over where and how long: 8 + 22 + 18 + 8 px, under its 64-px floor. But "where" is a harbour's whole
 *  name (never cut): "Sanlucar de Barrameda · 5m" takes the caption's second line in the 186-px column at 1,280, the row is 74 px, and
 *  three of them were 229 px in a room held at 224 (14 rem): the desk grew 4 px when the board answered, and everything under it moved.
 *  So a row is built for the two-line caption it may need (8 + 22 + 36 + 8 = 74 px), and the room is the heading (20 + 4) and three such
 *  rows with their 1-px rules: 24 + 3 x 75 = 249 px. Literal classes: Tailwind cannot see a built one. */
const NEXT_ROW_CLASS = 'min-h-[4.625rem]'
export const NEXT_ROOM_CLASS = 'min-h-[15.5625rem]'

/** MORE: the board's next moves after the paper's, a row each (her crate, the move, where and how long, its profit). A row is the move's
 *  own press (useMovePress), as the paper's button is; More opens every move in place. Nothing is drawn while the board has none. */
export function MoreMoves({ board }: { board: Board }) {
  const t = useT()
  const title = useMoveTitle()
  const press = useMovePress()
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  // the paper holds the first move, unless it holds a fleet to mend (0552, `mendFirst`): then the board's moves start here
  const from = mendFirst(board) ? 0 : 1
  const next = board.moves.slice(from, from + NEXT_MOVES)
  if (next.length === 0) return null
  return (
    <section aria-label={t('hq.more')} data-testid="hq-moves-next">
      <h2 className="pb-1 text-t-label font-semibold text-ink-muted">{t('hq.more')}</h2>
      <ol className="flex flex-col" data-testid="hq-moves-next-list">
        {next.map((mv) => {
          const d = mv.data
          if (d.kind !== 'served') return null
          const m = d.move
          const where = [m.needs.to ? portNameOf(portByCode, m.needs.to) : null, m.seconds !== null ? formatRealShort(m.seconds * 1000) : null].filter(Boolean).join(' · ')
          return (
            <li key={mv.id} className="border-t border-hairline">
              <button
                type="button"
                onClick={() => press(d)}
                {...FOLD}
                className={`grid ${NEXT_ROW_CLASS} w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-3 py-2 text-left transition hover:bg-desk-raised`}
                data-testid="hq-next-move"
                data-kind={mv.kind}
                data-served="true"
                data-act={m.act.rpc}
                data-fleet={mv.fleet ?? undefined}
                data-good={m.needs.good}
                data-port={m.needs.to ?? undefined}
                data-profit={m.profit ?? undefined}
              >
                {m.needs.good ? (
                  <Crate code={m.needs.good} category={goodByCode[m.needs.good]?.category ?? ''} />
                ) : (
                  <span className="bv-crate flex h-11 w-11 shrink-0 items-center justify-center rounded-plate">
                    <Icon name={KIND_ICON[m.kind]} size={24} />
                  </span>
                )}
                <span className="flex min-w-0 flex-col">
                  <span className="break-words font-name text-t-body font-bold text-ink">
                    {m.kind === 'trade' && m.needs.good ? properName('good', m.needs.good, goodByCode[m.needs.good]?.name ?? m.needs.good) : title(m)}
                  </span>
                  {where && <span className="text-t-caption text-ink-muted">{where}</span>}
                </span>
                <span className={`text-t-body font-semibold tabular-nums ${m.profit !== null && m.profit < 0 ? 'text-danger' : 'text-success'}`}>
                  {m.kind === 'yard' ? formatInt(m.needs.cost ?? 0) : m.profit !== null ? signed(m.profit) : ''}
                </span>
                <FoldMark />
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
