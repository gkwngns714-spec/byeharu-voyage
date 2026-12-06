import { useCallback, useState } from 'react'
import { FOLD, FoldMark } from '../../../components/ui'
import { useT } from '../../../lib/i18n'
import { CompanyPage } from './CompanyPage'
import { signed, spent, toneOf, wordOf } from './rateLines'
import { useWorkers } from '../corp/workerRows'
import type { Board } from './useBoard'
import type { Money } from '../corp/money'

// THE RATE SAYS WHY (owner, 2026-11-24: "i am -19.649 / hour. it should say why"; then "why investing causes les money? wtf?").
// 0493's one authority (public.company_rate_for, served as world.hq_board().rate) groups her last 24 hours of ledger into plain lines.
// The headline is her RUNNING income and costs only; a purchase made once (investing, a hull, hiring) stands under it in a neutral
// tone, never as an hourly loss. Under the figure: one fixed-height line naming the biggest causes (the server's `top`). A press on
// the figure opens, over HQ, the sheet of every line in two groups, Running and One time.
// EVERY FIGURE IS THE SERVER'S: this file formats and picks rows; it adds, divides and ranks nothing.
// v1's board (the switch dark) and a server before 0493 serve no lines: the plain figure, as before.

// 2026-12-03 (docs/design/renewal-2026-12-03/b-port.md): THE DESK'S ONE HERO FIGURE (44 px), HQ's ONE money reading (corp/money.ts):
// the served rate an hour when the board serves it, else TODAY's coin from the Report (the same ledger History lists), never nothing.

/** A slot one caption line high, held whether its words are here yet or not: nothing under the figure moves when they arrive. */
const HELD_LINE = 'flex h-[1.125rem] min-w-0 flex-wrap content-start gap-x-1 overflow-hidden text-t-caption tabular-nums text-ink-muted'

/** The figure, signed, with the coin mark before it (review 2026-12-06, desktop #12: "0 today" said no money), and its span's word
 *  beside it. Nought reads "+0": a day with no coin yet is not a loss. */
function Grand({ n, unit, muted = false }: { n: number | null; unit: string; muted?: boolean }) {
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 whitespace-nowrap">
      {/* no coin mark on the grand figure (CI 2026-12-06, pages.standStill): with it, "+1,310 / hour" wrapped in the 182-px strip when
          the read landed and the strip grew a line; the money is said by the per-hour/today word and the Company page's coin */}
      <span className={`text-t-grand font-bold tabular-nums ${n === null || muted ? 'text-ink-muted' : toneOf(n)}`}>
        {n === null ? '—' : n === 0 ? '+0' : signed(n)}
      </span>
      <span className="text-t-body text-ink-muted">{unit}</span>
    </span>
  )
}

export function RateWhy({ board, money }: { board: Board; money: Money }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const { rows } = useWorkers()
  const unit = t(money.span === 'today' ? 'hq.todayUnit' : 'hq.hourUnit')
  const rate = board.rate
  const lines = rate?.lines
  if (money.span !== 'hour' || !rate || !lines) {
    return (
      <span className="flex min-h-14 flex-col justify-center" title={t(money.span === 'today' ? 'corp.today' : 'hq.rateDay')} data-testid="hq-bridge-rate" data-span={money.span === 'hour' ? '24h' : 'today'} data-net={money.net ?? undefined}>
        <Grand n={money.net} unit={unit} />
      </span>
    )
  }
  // A FRESH RUN HAS NO RATE YET: what she put into her first cargo is not an hourly loss. Said while the figure is under nought and
  // every fleet at work is on her first runs (the server serves no rate for her: basis none).
  const working = rows.filter((r) => r.kind === 'fleet' && r.state === 'working')
  const fresh = rate.per_hour < 0 && working.length > 0 && working.every((r) => r.rates?.basis === 'none')
  const byLine = new Map(lines.map((l) => [l.line, l]))
  const top = (rate.top ?? []).flatMap((code) => {
    const l = byLine.get(code)
    return l && !l.one_time ? [l] : []
  })
  const once = lines.filter((l) => l.one_time)
  return (
    <span className="flex min-w-0 flex-col">
      <button
        type="button"
        onClick={() => setOpen(true)}
        {...FOLD}
        title={t('hq.rateDay')}
        data-testid="hq-bridge-rate"
        data-span="24h"
        data-per-hour={rate.per_hour}
        className="-mx-1 flex min-h-14 min-w-0 flex-wrap items-center gap-x-2 rounded-control px-1 text-left tabular-nums transition hover:bg-desk-raised"
      >
        <span className="flex items-center gap-1 whitespace-nowrap" data-testid="hq-rate-figure" data-fresh={fresh}>
          {fresh ? <span className="text-t-figure text-ink-muted">{t('hq.measuring')}</span> : <Grand n={rate.per_hour} unit={unit} />}
          <FoldMark size={16} />
        </span>
      </button>
      <span className={HELD_LINE} data-testid="hq-rate-causes">
        {(fresh ? [] : top).map((l, i) => (
          <span key={l.line} className="whitespace-nowrap" data-line={l.line}>
            {`${t(wordOf(l.line))} ${signed(l.total_24h)}${i < top.length - 1 ? ' ·' : ''}`}
          </span>
        ))}
      </span>
      {/* her biggest purchase of the day (the server's order: the largest first), neutral; the rest are in the sheet */}
      {once.length > 0 && (
        <span className={HELD_LINE} data-testid="hq-rate-once" data-line={once[0].line}>
          <span className="whitespace-nowrap">{`${t(wordOf(once[0].line))} ${spent(once[0].total_24h)}`}</span>
          <span className="whitespace-nowrap">{`· ${t('hq.rateOnceLow')}`}</span>
        </span>
      )}
      {open && <CompanyPage rate={rate} lines={lines} onClose={close} />}
    </span>
  )
}
