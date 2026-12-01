import { useCallback, useState } from 'react'
import { Icon } from '../../../components/ui'
import { formatDucatsDelta } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import { CompanyPage } from './CompanyPage'
import { signed, spent, toneOf, wordOf } from './rateLines'
import { useWorkers } from '../corp/workerRows'
import type { Board } from './useBoard'

// THE RATE SAYS WHY (owner, 2026-11-24: "i am -19.649 / hour. it should say why"; then "why investing causes les money? wtf?").
// 0493's one authority (public.company_rate_for, served as world.hq_board().rate) groups her last 24 hours of ledger into plain lines.
// The headline is her RUNNING income and costs only; a purchase made once (investing, a hull, hiring) stands under it in a neutral
// tone, never as an hourly loss. Under the figure: one fixed-height line naming the biggest causes (the server's `top`). A press on
// the figure opens, over HQ, the sheet of every line in two groups, Running and One time.
// EVERY FIGURE IS THE SERVER'S: this file formats and picks rows; it adds, divides and ranks nothing.
// v1's board (the switch dark) and a server before 0493 serve no lines: the plain figure, as before.

/** A slot one caption line high, held whether its words are here yet or not: nothing under the strip moves when they arrive. */
const HELD_LINE = 'flex h-[1.125rem] min-w-0 flex-wrap content-start gap-x-1 overflow-hidden text-t-caption tabular-nums text-ink-muted md:justify-end'

export function RateWhy({ board }: { board: Board }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const { rows } = useWorkers()
  if (board.perHour === null) return null
  // A FRESH RUN HAS NO RATE YET: what she put into her first cargo is not an hourly loss. Said while the figure is under nought and
  // every fleet at work is on her first runs (the server serves no rate for her: basis none).
  const working = rows.filter((r) => r.kind === 'fleet' && r.state === 'working')
  const fresh = board.perHour < 0 && working.length > 0 && working.every((r) => r.rates?.basis === 'none')
  const rate = board.rate
  const lines = rate?.lines
  if (!rate || !lines) {
    return (
      <span
        className={`flex min-h-11 items-center text-t-figure tabular-nums ${toneOf(board.perHour)}`}
        title={t(board.served ? 'hq.rateDay' : 'hq.rateToday')}
        data-testid="hq-bridge-rate"
        data-span={board.served ? '24h' : 'today'}
      >
        {t('hq.perHour', { n: formatDucatsDelta(board.perHour) })}
      </span>
    )
  }
  const byLine = new Map(lines.map((l) => [l.line, l]))
  const top = (rate.top ?? []).flatMap((code) => {
    const l = byLine.get(code)
    return l && !l.one_time ? [l] : []
  })
  const once = lines.filter((l) => l.one_time)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={t('hq.rateDay')}
        data-testid="hq-bridge-rate"
        data-span="24h"
        data-per-hour={rate.per_hour}
        className="-mx-1 flex min-h-11 min-w-0 flex-wrap items-center gap-x-2 rounded-control px-1 text-left tabular-nums transition hover:bg-surface-2"
      >
        <span className={`flex items-center gap-1 whitespace-nowrap text-t-figure ${fresh ? 'text-ink-muted' : toneOf(rate.per_hour)}`} data-testid="hq-rate-figure" data-fresh={fresh}>
          {fresh ? t('hq.measuring') : t('hq.perHour', { n: formatDucatsDelta(rate.per_hour) })}
          <Icon name="chevron" size={14} aria-hidden />
        </span>
        <span className="whitespace-nowrap text-t-caption text-ink-faint">{t('hq.rateLast')}</span>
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
    </>
  )
}
