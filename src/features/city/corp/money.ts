import { translateMaybe, useLocale, useT, type TKey } from '../../../lib/i18n'
import { worldReport, type Report, type ReportSection } from '../../../lib/rpc'
import { useServedRead } from '../../../live/useServedRead'
import { useWorld } from '../../../live/worldStore'
import type { Board } from '../board/useBoard'
import { shown } from '../../../app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ'S ONE MONEY READING (2026-12-03, docs/design/ui-review-2026-12-03.md "Money disagrees": after one buy and its sale, HQ's Ledger
// card still said "Nothing yet" while History showed the profit; the card read only the hourly rate, or today's Report while a rate
// was served without lines, and a dark board serves no rate at all, so it read nothing).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// ONE reading, which the desk's hero figure and the Ledger's lines both draw, so they never disagree:
//   hour    the board's served rate (0493, `world.company_rate()`: her ledger's last 24 hours over 24) with its running lines;
//   today   otherwise (the board dark, or a server that serves no lines): `world.report('day')`, today's ledger by section, which is the
//           same ledger History lists, summed by the server. Its net is the Report's served total.
// Nothing is divided or ranked here.

const SECTION_WORD: Record<ReportSection['id'], TKey> = {
  trade: 'desk.secTrade',
  crew: 'desk.secCrew',
  supplies: 'desk.secSupplies',
  repairs: 'desk.secRepairs',
  insurance: 'desk.secInsurance',
  invest: 'desk.secInvest',
  ships: 'desk.secShips',
  other: 'desk.secOther',
}

/** How long today's Report is kept for HQ's return when nothing of hers has acted since (a beat re-asks it while HQ is up). */
const REPORT_KEPT_MS = 10 * 60_000

export interface MoneyLine {
  id: string
  word: string
  amount: number
}

export interface Money {
  /** `hour`: coin an hour (the board's rate); `today`: today's coin; null before either has answered. */
  span: 'hour' | 'today' | null
  /** The net in that span: the rate's per hour, or today's served total (the Report's own); null before it is known. */
  net: number | null
  /** Its lines, as served: the rate's running lines, or today's sections; none at nought. */
  lines: MoneyLine[]
  /** The first answer is still on the wire. */
  asking: boolean
}

export function useMoney(board: Board): Money {
  const t = useT()
  const locale = useLocale()
  const company = useWorld((s) => s.player?.id ?? null)
  const rate = board.rate
  // PER HOUR IS HIDDEN AT LAUNCH (`perHour`): hidden, the money is today's (the Report), never the rate's lines an hour, so the
  // Ledger's head cannot say "Per hour" beside a hidden per-hour figure (seen by B4's builder, 2026-12-18)
  const hourly = shown('perHour') ? (rate?.lines ?? null) : null
  // a rate line's word is the dictionary's own entry for its code (`hq.rate<Code>`, the entries RateWhy.tsx reads)
  const lineWord = (code: string) => translateMaybe(locale, 'hq', `rate${code.charAt(0).toUpperCase()}${code.slice(1)}`) ?? t('hq.rateOther')
  // today's Report whenever the board serves no lines (dark included), never beside them: the same money said once. KEPT ACROSS A TAB
  // SWITCH (row 250, tests/drive.nav.spec.ts): named, so HQ come back to draws its last answer at once (the Ledger's four slots were
  // skeletons on every return); a finite lifetime, so any act of hers drops it (resourceCache.ts invalidateLiveResources), and the
  // mounted page's beat re-asks it all the same
  const read = useServedRead<Report>(company && !board.asking && !hourly ? 'report:day' : null, () => worldReport('day'), {
    name: 'worldReport',
    freshMs: REPORT_KEPT_MS,
  })
  if (hourly && rate) {
    return {
      span: 'hour',
      net: rate.per_hour,
      lines: hourly.filter((l) => !l.one_time && l.per_hour !== 0).map((l) => ({ id: l.line, word: lineWord(l.line), amount: l.per_hour })),
      asking: false,
    }
  }
  const report = read.view
  if (!report) return { span: null, net: null, lines: [], asking: board.asking || read.loading }
  const lines = report.sections.filter((s) => s.ducats !== 0).map((s) => ({ id: s.id, word: t(SECTION_WORD[s.id]), amount: s.ducats }))
  return { span: 'today', net: report.total, lines, asking: false }
}
