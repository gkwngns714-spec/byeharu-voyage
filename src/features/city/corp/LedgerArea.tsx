import { Bar, FOLD, FoldMark, SheetSection, Skeleton } from '../../../components/ui'
import { toggleHq } from '../../../app/hqPlace'
import { formatDucatsDelta } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import type { Money } from './money'

// THE LEDGER (docs/design/hq-corp-2026-11-24.md B4, C1; 2026-12-03, the port's desk): the company's money by line, as bars, on the desk
// with no box. THE LINES ARE HQ'S ONE MONEY READING (money.ts), the same the desk's hero figure draws (board/RateWhy.tsx): the board's
// running lines an hour, or today's Report by section while the board serves none (dark included: it used to read nothing then, and
// said "Nothing yet" beside History's profit, docs/design/ui-review-2026-12-03.md). NO CLIENT DIVISION and no net here: the net is the
// hero's. A lone line is the net again, said as one line; with none, one line says so. While the reads are asked, the slots stand.
// One press: the Report's fold (Today / Week / All, by line), and pressed again it closes.

/** How many lines stand on HQ: the largest, in the server's order. */
const LINES = 4

export function LedgerArea({ money }: { money: Money }) {
  const t = useT()
  const waiting = money.asking
  const lines = money.lines
  // ONE LINE IS THE NET AGAIN (the hero's figure): the lines are drawn from two up
  const many = lines.length > 1 ? lines : []
  // the largest LINES of them, standing in the order they were served
  const kept = new Set([...many].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, LINES).map((l) => l.id))
  const drawn = many.filter((l) => kept.has(l.id))
  const top = Math.max(1, ...lines.map((l) => Math.abs(l.amount)))
  const span = money.span
  return (
    <SheetSection
      heading={t('corp.ledger')}
      trailing={<span className="text-t-caption text-ink-muted">{span === null ? ' ' : t(span === 'hour' ? 'corp.hourly' : 'corp.today')}</span>}
      data-testid="corp-ledger"
      data-span={span ?? undefined}
      data-state={waiting ? 'asking' : span === null ? 'none' : 'lines'}
    >
      {/* figures on the desk, no box: a line each, parted by nothing, and the Report's door at the foot */}
      <button
        type="button"
        onClick={() => toggleHq({ sheet: 'report' })}
        {...FOLD}
        className="flex w-full flex-col gap-2 border-t border-hairline pt-3 text-left"
        data-testid="corp-ledger-open"
      >
        {/* the lines' slots stand while the read is asked and when there are lines; with none, one line says so */}
        {Array.from({ length: waiting || drawn.length > 0 ? LINES : 1 }, (_, i) => {
          const l = drawn[i]
          return (
            <span key={i} className="flex h-5 items-center gap-3">
              {waiting ? (
                <Skeleton className="h-3 w-full" />
              ) : l ? (
                <span className="flex min-w-0 flex-1 items-center gap-3" data-testid="corp-ledger-line" data-line={l.id}>
                  <span className="w-24 shrink-0 whitespace-nowrap text-t-caption text-ink-muted">{l.word}</span>
                  <Bar className="min-w-0 flex-1" pct={(Math.abs(l.amount) / top) * 100} tone={l.amount < 0 ? 'danger' : 'success'} label={l.word} />
                  <span className="w-24 shrink-0 text-right text-t-caption tabular-nums text-ink">{formatDucatsDelta(l.amount)}</span>
                </span>
              ) : (
                i === 0 && drawn.length === 0 && <span className="text-t-caption text-ink-faint">{lines.length === 1 ? `${lines[0].word} ${formatDucatsDelta(lines[0].amount)}` : t('corp.noLines')}</span>
              )}
            </span>
          )
        })}
        <span className="flex min-h-11 items-center gap-1 self-end text-t-label text-accent">
          {t('corp.report')}
          <FoldMark size={14} />
        </span>
      </button>
    </SheetSection>
  )
}
