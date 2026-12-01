import { DetailPage, SheetSection } from '../../../components/ui'
import { formatClock, formatDucatsDelta, formatInt, instantMs } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import type { HqRate, HqRateCargo, HqRateLine } from '../../../lib/rpc'
import { useYourCaptains } from '../../../live/useYourCaptains'
import { CaptainRows, CaptainTray } from '../../../live/YourCaptains'
import { ShipList } from '../corp/ShipList'
import { WorkerList } from '../corp/WorkerList'
import { signed, toneOf, wordOf } from './rateLines'

// THE COMPANY PAGE: what the per-hour press opens (docs/design/hq-board-2026-12-01.md slice 1; the owner, 2026-12-01: "more info when
// clicked ... showing your incomes, your labor force, your captains at hand, your idle ships, crews etc. - so that i can assign them").
// One page over HQ, in the order of his sentence: MONEY (0493's lines, the plus ones under Income, the minus ones under Costs, then the
// server's Total), WORKERS (HQ's own list, drawn by the same component), CAPTAINS (the You screen's roster, with its own sheet) and
// SHIPS (a line a fleet, a row a ship). Every press stands its sheet OVER this page (HqSheet is mounted after it) and Back shows it as it
// was. EVERY FIGURE IS THE SERVER'S: this file formats and picks rows by their sign; it adds, divides and ranks nothing.

/** The page: the game's one pop-up page (components/ui DetailPage), over HQ. Its back arrow and Escape close it; the page behind is
 *  not re-flowed. The browser's back is DetailPage's own (useBackLayer), for every page at once. From lg it is two columns: Money on
 *  the left, Captains and Ships on the right, Workers under both. On a phone: Money, Workers, Captains, Ships. */
export function CompanyPage({ rate, lines, onClose }: { rate: HqRate; lines: HqRateLine[]; onClose: () => void }) {
  const t = useT()
  const face = useYourCaptains()
  const running = lines.filter((l) => !l.one_time)
  const once = lines.filter((l) => l.one_time)
  return (
    <DetailPage
      title={t('hq.company')}
      figure={
        <span className={toneOf(rate.per_hour)} data-testid="hq-rate-sheet-figure" data-per-hour={rate.per_hour}>
          {t('hq.perHour', { n: formatDucatsDelta(rate.per_hour) })}
        </span>
      }
      word={t('hq.rateLast')}
      onClose={onClose}
      data-testid="hq-rate-sheet"
    >
      <div className="lg:grid lg:grid-cols-2 lg:gap-x-6" data-testid="company-page">
        <div className="min-w-0" data-testid="company-money">
          <Group testid="hq-rate-running" heading={t('hq.money')} total={rate.net_24h} perHour={rate.per_hour} lines={running} split />
          {once.length > 0 && rate.one_time_24h !== undefined && (
            <Group testid="hq-rate-onetime" heading={t('hq.rateOnce')} total={rate.one_time_24h} perHour={null} lines={once} />
          )}
          {rate.cargo && rate.all_24h !== undefined && <Cargo cargo={rate.cargo} all={rate.all_24h} />}
        </div>
        <div className="min-w-0 lg:col-span-2 lg:row-start-2" data-testid="company-workers">
          <WorkerList />
        </div>
        <div className="min-w-0 lg:col-start-2 lg:row-start-1" data-testid="company-people">
          <SheetSection heading={t('hq.captains')} data-testid="company-captains">
            <div className="rounded-card bg-surface px-3">
              <CaptainRows face={face} />
            </div>
          </SheetSection>
          <ShipList captains={face.captains} />
        </div>
      </div>
      <CaptainTray face={face} over />
    </DetailPage>
  )
}

const ROW = 'grid grid-cols-[minmax(0,1fr)_5.5rem_6.5rem] items-baseline gap-x-2 py-1.5 tabular-nums'

/** 0501: HER CARGO AT COST, neutral (never red: goods she holds are not a loss), and the sum the page comes to. The server's
 *  figures: Running + One time + Cargo = All coin (her ledger's 24 hours). Lost cargo is recorded from 0501's deploy on: until the
 *  whole window lies after it, the page says from when. */
function Cargo({ cargo, all }: { cargo: HqRateCargo; all: number }) {
  const t = useT()
  const since = instantMs(cargo.exact_since)
  return (
    <section className="pt-3" data-testid="hq-rate-cargo" data-total={cargo.net_24h} data-at-cost={cargo.at_cost}>
      <div className={`${ROW} border-b border-edge text-t-caption text-ink-muted`}>
        <h2 className="text-t-label font-semibold text-ink">{t('hq.rateCargo')}</h2>
        <span />
        <span className="text-right">{t('hq.rateColDay')}</span>
      </div>
      <div className={`${ROW} text-t-caption`} data-testid="hq-rate-cargo-line">
        <span className="text-t-body text-ink">{`${t('hq.rateCargo')} ${formatInt(cargo.at_cost)}`}</span>
        <span className="text-right text-ink-muted">{t('hq.rateAtCost')}</span>
        <span className="text-right text-ink">{signed(cargo.net_24h)}</span>
      </div>
      {!cargo.exact && since !== null && (
        <p className="pb-1 text-t-caption text-ink-faint" data-testid="hq-rate-cargo-since">
          {t('hq.rateCargoSince', { t: formatClock(since) })}
        </p>
      )}
      <div className={`${ROW} border-t border-edge text-t-caption font-semibold`} data-testid="hq-rate-all" data-total={all}>
        <span className="text-ink">{t('hq.rateAll')}</span>
        <span />
        <span className="text-right text-ink">{signed(all)}</span>
      </div>
    </section>
  )
}

/** One group: its heading, then every line (its word and count, per hour or the One time tag, its total over the 24 hours), then the
 *  group's own figures, the server's. A purchase is neutral, never red. `split`: the lines stand under Income (the plus ones, a line at
 *  nought too) and Costs (the minus ones), by the sign the server served; no sum is made of either. */
function Group({ testid, heading, total, perHour, lines, split = false }: { testid: string; heading: string; total: number; perHour: number | null; lines: HqRateLine[]; split?: boolean }) {
  const t = useT()
  const tone = (n: number) => (perHour === null ? 'text-ink' : toneOf(n))
  const one = (l: HqRateLine) => (
    <div key={l.line} className={`${ROW} text-t-caption`} data-testid="hq-rate-line" data-line={l.line} data-total={l.total_24h} data-per-hour={l.per_hour} data-one-time={l.one_time}>
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-t-body text-ink">
        {t(wordOf(l.line))}
        <span className="text-t-caption text-ink-faint">{t('hq.rateTimes', { n: formatInt(l.count) })}</span>
      </span>
      {l.one_time ? (
        <span className="text-right text-ink-muted" data-testid="hq-rate-tag">
          {t('hq.rateOnce')}
        </span>
      ) : (
        <span className={`text-right ${tone(l.per_hour)}`}>{signed(l.per_hour)}</span>
      )}
      <span className={`text-right ${tone(l.total_24h)}`}>{signed(l.total_24h)}</span>
    </div>
  )
  const sub = (key: string, word: string, list: HqRateLine[]) =>
    list.length > 0 && (
      <div key={key} data-testid={`hq-rate-${key}`}>
        <h3 className="pt-1.5 text-t-caption text-ink-faint">{word}</h3>
        {list.map(one)}
      </div>
    )
  return (
    <section className="pt-3" data-testid={testid} data-total={total}>
      <div className={`${ROW} border-b border-edge text-t-caption text-ink-muted`}>
        <h2 className="text-t-label font-semibold text-ink">{heading}</h2>
        <span className="text-right">{perHour === null ? '' : t('hq.rateColHour')}</span>
        <span className="text-right">{t('hq.rateColDay')}</span>
      </div>
      {lines.length === 0 && <p className="py-2 text-t-caption text-ink-faint">{t('hq.rateNone')}</p>}
      {split ? (
        <>
          {sub('income', t('hq.income'), lines.filter((l) => l.total_24h >= 0))}
          {sub('costs', t('hq.costs'), lines.filter((l) => l.total_24h < 0))}
        </>
      ) : (
        lines.map(one)
      )}
      <div className={`${ROW} border-t border-edge text-t-caption font-semibold`} data-testid={`${testid}-sum`}>
        {/* the group's sum says what it is (an unnamed row of figures stood under the lines) */}
        <span className="text-ink">{t('desk.total')}</span>
        <span className={`text-right ${perHour === null ? '' : tone(perHour)}`}>{perHour === null ? '' : signed(perHour)}</span>
        <span className={`text-right ${tone(total)}`}>{signed(total)}</span>
      </div>
    </section>
  )
}
