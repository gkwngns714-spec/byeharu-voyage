import { useCallback, useState } from 'react'
import { FOLD, FoldMark } from '../../../components/ui'
import { useT } from '../../../lib/i18n'
import { CompanyPage } from './CompanyPage'
import { signed, toneOf } from './rateLines'
import { useWorkers } from '../corp/workerRows'
import type { Board } from './useBoard'
import type { Money } from '../corp/money'

// THE RATE SAYS WHY (owner, 2026-11-24: "i am -19.649 / hour. it should say why"; then "why investing causes les money? wtf?").
// 0493's one authority (public.company_rate_for, served as world.hq_board().rate) groups her last 24 hours of ledger into plain lines.
// The headline is her RUNNING income and costs only; a purchase made once (investing, a hull, hiring) stands under it in a neutral
// tone, never as an hourly loss. NOTHING stands under the figure (2026-12-04, the mock: the desk's rows start right under it, and no empty
// lines are held): the causes are in the fold the figure opens, over HQ, the sheet of every line in two groups, Running and One time.
// EVERY FIGURE IS THE SERVER'S: this file formats and picks rows; it adds, divides and ranks nothing.
// v1's board (the switch dark) and a server before 0493 serve no lines: the plain figure, as before.

// 2026-12-03 (docs/design/renewal-2026-12-03/b-port.md): THE DESK'S ONE HERO FIGURE (44 px), HQ's ONE money reading (corp/money.ts):
// the served rate an hour when the board serves it, else TODAY's coin from the Report (the same ledger History lists), never nothing.

/** The figure's size on a phone follows its LENGTH only (the data, never a press): the rate is the biggest thing on the desk, and a long
 *  one steps down so it still stands in the left column at 390. Up to 6 characters (+8,670) 31 px; 7 (+16,667) 28 px; 8 or more
 *  (+248,087) 26 px, and only there may "/ hour" stand under the figure. From `sm` up the one hero size (t-grand). */
const phoneSize = (len: number) => (len <= 6 ? 'text-[1.9375rem] leading-9' : len === 7 ? 'text-[1.75rem] leading-8' : 'text-[1.625rem] leading-8')

/** The figure, signed, and its span's word beside it. */
function Grand({ n, unit, muted = false }: { n: number | null; unit: string; muted?: boolean }) {
  const text = n === null ? '—' : signed(n)
  return (
    <span className={`flex items-baseline gap-x-2 whitespace-nowrap ${text.length >= 8 ? 'max-sm:flex-wrap' : ''}`}>
      <span className={`${phoneSize(text.length)} sm:text-t-grand sm:leading-[3rem] font-bold tabular-nums ${n === null || muted ? 'text-ink-muted' : toneOf(n)}`} data-len={text.length}>{text}</span>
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
        className="-mx-1 flex min-h-14 min-w-0 items-center gap-x-2 rounded-control px-1 text-left tabular-nums transition hover:bg-desk-raised"
      >
        <span className="flex items-center gap-1 whitespace-nowrap" data-testid="hq-rate-figure" data-fresh={fresh}>
          {fresh ? <span className="text-t-figure text-ink-muted">{t('hq.measuring')}</span> : <Grand n={rate.per_hour} unit={unit} />}
          <FoldMark size={16} />
        </span>
      </button>
      {open && <CompanyPage rate={rate} lines={lines} onClose={close} />}
    </span>
  )
}
