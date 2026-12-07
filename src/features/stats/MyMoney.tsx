import { useState } from 'react'
import { Bar, Card, Empty, Figure, GroupHeading, Icon, type IconName, Note, Row, Segmented, SignedBars, Skeleton } from '../../components/ui'
import { useServedRead } from '../../live/useServedRead'
import { formatDucatsDelta, formatRealDay } from '../../lib/format'
import { worldReport, type Report as ReportView, type ReportLine, type ReportPlace, type ReportSection } from '../../lib/rpc'
import { t as tNow, useLocale, useT, type TKey } from '../../lib/i18n'
import { moneyKindWord } from '../../live/moneyWords'
import { reportBars } from '../../live/reportBars'
import { portNameOf, useWorld } from '../../live/worldStore'

// MY MONEY — every earning and loss by SECTION and by POINT (0286, docs/COMMAND_REDESIGN.md §4–5; owner rows 192, 244), on Stats > Me.
//
// IT STOOD AS HQ's REPORT UNTIL 2026-12-07 (owner row 405: *"also for report, i don't want statistics, save it for statistics. I want
// report - like a log"*). The Report is now the voyage log (features/command/report/Report.tsx); these figures are kept here, whole.
//
// ONE READ: world.report(span). The ledger is the record every coin moves through; the server cuts it by the design's fixed sections
// (Trade · Crew · Supplies · Repairs · Insurance · Invest · Ships · Other) and by point (port, else voyage, else Earlier last), over
// real days. Nothing here computes money: the figures are the served sums, and the bars are the served days.
//
// A CARD OF THE PAGE, NOTHING BEHIND A PRESS (Stats' law, owner row 260): the span chips, the total and the bars stand; every section
// and every place is a block with its figure, its share as a bar and its lines under it. On HQ each block was a summary row with a
// page behind it, to keep that face one glass tall; this page scrolls, so the lines stand. The record by day, week and month is the
// card above this one on Me (HistoryChart), not a door here.

type Span = ReportView['span']

const SPANS = [
  { id: 'day' as const, get label() { return tNow('desk.spanDay') } },
  { id: 'week' as const, get label() { return tNow('desk.spanWeek') } },
  { id: 'all' as const, get label() { return tNow('desk.spanAll') } },
]

const SECTION_KEYS: Record<ReportSection['id'], TKey> = {
  trade: 'desk.secTrade',
  crew: 'desk.secCrew',
  supplies: 'desk.secSupplies',
  repairs: 'desk.secRepairs',
  insurance: 'desk.secInsurance',
  invest: 'desk.secInvest',
  ships: 'desk.secShips',
  other: 'desk.secOther',
}

/** Each section's glyph (visual pass 2, 2026-11-23): the list is found by its marks, the same ones those facts wear elsewhere. */
const SECTION_ICONS: Record<ReportSection['id'], IconName> = {
  trade: 'scales',
  crew: 'crew',
  supplies: 'cask',
  repairs: 'wrench',
  insurance: 'shield',
  invest: 'invest',
  ships: 'ship',
  other: 'coin',
}

const tone = (n: number): 'success' | 'danger' | 'muted' => (n > 0 ? 'success' : n < 0 ? 'danger' : 'muted')

export function MyMoney() {
  const t = useT()
  const locale = useLocale()
  const [span, setSpan] = useState<Span>('week')
  const read = useServedRead<ReportView>(`report:${span}`, () => worldReport(span))
  const r = read.view
  const portByCode = useWorld((s) => s.portByCode)

  if (read.loading && !r) {
    return (
      <Card title={t('stats.myMoney')} icon="coin" data-testid="stats-money">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="mt-3 h-[120px] w-full" />
      </Card>
    )
  }
  if (!r) {
    return (
      <Card title={t('stats.myMoney')} icon="coin" data-testid="stats-money">
        <Note tone="danger">{t('desk.reportFailed')}</Note>
      </Card>
    )
  }

  const nothing = r.sections.every((s) => s.lines.length === 0) && r.places.length === 0
  // the bars are the days that are over; today stands in the total (reportBars: owner, 2026-11-07, no right edge that goes down)
  const bars = reportBars(r.days)
  // a known kind is the one money word list's (live/moneyWords.ts); an unlisted one keeps the server's own word.
  const lineWord = (l: ReportLine) => moneyKindWord(locale, l.kind, l.word)
  // A BLOCK'S LINES STAND UNDER IT (Stats' law, owner row 260: nothing is behind a press). A block with no line has none.
  const lines = (list: ReportLine[], testid: string) =>
    list.length === 0 ? null : (
      <div className="pl-7" data-testid={testid}>
        {list.map((l) => (
          <Row
            key={l.kind}
            hairline={false}
            label={<span className="text-t-label text-ink-muted">{lineWord(l)}</span>}
            value={<Figure value={formatDucatsDelta(l.ducats)} tone={tone(l.ducats)} />}
          />
        ))}
      </div>
    )
  // A PLACE BY ITS NAME IN HER LANGUAGE (2026-11-22 play-test: "Lisbon", "Setubal" on a Korean Report): the store's named port by its
  // served CODE (portNameOf, the one reading of a port's name), else the served English name, else the code.
  const placeName = (code: string | null, served: string | null) => (code && portByCode[code] ? portNameOf(portByCode, code) : (served ?? code))
  const placeTitle = (p: ReportPlace) =>
    p.kind === 'port'
      ? (placeName(p.code, p.name) ?? t('desk.byPlace'))
      : p.kind === 'voyage'
        ? `${t('desk.voyageWord')} ${placeName(p.from, p.from_name) ?? '—'}→${placeName(p.to, p.to_name) ?? '—'}${p.day === null ? '' : ` ${formatRealDay(p.day)}`}`
        : t('desk.earlier')

  // EACH ROW'S SHARE AS A BAR (2026-11-23, slice 7): a section's or a place's served sum against the largest of its list, green in and red out,
  // so the list is read by its bars before its figures. Drawn from the served sums; nothing is added up here.
  const share = (d: number, all: readonly { ducats: number }[]) => {
    const most = Math.max(0, ...all.map((x) => Math.abs(x.ducats)))
    return <Bar pct={most > 0 ? (Math.abs(d) / most) * 100 : 0} tone={d > 0 ? 'success' : d < 0 ? 'danger' : 'neutral'} />
  }
  /** One block: its mark and word, its figure, its share as a bar, and its lines under it. */
  const block = (key: string, testid: string, title: string, icon: IconName | undefined, ducats: number, all: readonly { ducats: number }[], list: ReportLine[]) => (
    <div key={key} className="min-w-0 border-t border-hairline pt-2 first:border-t-0 first:pt-0">
      <div className="flex min-h-8 min-w-0 items-center gap-2" data-testid={testid}>
        {icon && <Icon name={icon} size={18} className="shrink-0 text-accent" />}
        <span className="min-w-0 flex-1 break-words text-t-body text-ink">{title}</span>
        <span className="shrink-0">
          <Figure value={formatDucatsDelta(ducats)} tone={tone(ducats)} />
        </span>
      </div>
      {share(ducats, all)}
      {lines(list, `${testid}-lines`)}
    </div>
  )
  const section = (s: ReportSection) => block(s.id, `report-section-${s.id}`, t(SECTION_KEYS[s.id]), SECTION_ICONS[s.id], s.ducats, r.sections, s.lines)
  const place = (p: ReportPlace, i: number) => block(`${p.kind}-${i}`, `report-place-${p.kind}-${i}`, placeTitle(p), undefined, p.ducats, r.places, p.lines)

  return (
    <Card title={t('stats.myMoney')} icon="coin" data-testid="stats-money">
      <div data-testid="report-spans">
        <Segmented<Span> segments={SPANS} value={span} onChange={setSpan} label={t('desk.reportSpans')} fill />
      </div>
      <div className="mt-3 flex min-w-0 items-baseline justify-between gap-3">
        <span className="text-t-caption text-ink-faint">{t('desk.profit')}</span>
        <span data-testid="report-total">
          <Figure value={formatDucatsDelta(r.total)} tone={tone(r.total)} size="hero" />
        </span>
      </div>
      <div className="mt-3 grid min-w-0 gap-x-8 gap-y-3 lg:grid-cols-2">
        <div className="min-w-0">
          <GroupHeading>{t('desk.bySection')}</GroupHeading>
          <div className="flex flex-col gap-2" data-testid="report-sections">
            {r.sections.map(section)}
          </div>
        </div>
        <div className="min-w-0">
          <GroupHeading>{t('desk.byPlace')}</GroupHeading>
          <div data-testid="report-places">
            {nothing ? <Empty>{t('desk.reportNothing')}</Empty> : <div className="flex flex-col gap-2">{r.places.map(place)}</div>}
          </div>
          {bars.length > 0 && <SignedBars bars={bars} label={t('desk.reportByDay')} className="mt-3" data-testid="report-bars" />}
        </div>
      </div>
    </Card>
  )
}
