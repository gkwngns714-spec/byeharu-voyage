import type { TKey } from '../../../lib/i18n'
import { formatInt } from '../../../lib/format'

// THE WORDS AND TONES OF THE RATE'S LINES (0493's `line` codes), shared by the strip (RateWhy.tsx) and the Company page (CompanyPage.tsx).

const LINE_WORD: Record<string, TKey> = {
  trade: 'hq.rateTrade',
  contracts: 'hq.rateContracts',
  dividends: 'hq.rateDividends',
  rewards: 'hq.rateRewards',
  sea: 'hq.rateSea',
  wages: 'hq.rateWages',
  tax: 'hq.rateTax',
  dock: 'hq.rateDock',
  stores: 'hq.rateStores',
  repairs: 'hq.rateRepairs',
  tow: 'hq.rateTow',
  insurance: 'hq.rateInsurance',
  fines: 'hq.rateFines',
  other: 'hq.rateOther',
  invest: 'hq.rateInvest',
  ships: 'hq.rateShips',
  hiring: 'hq.rateHiring',
  training: 'hq.rateTraining',
  gear: 'hq.rateGear',
  room: 'hq.rateRoom',
  gifts: 'hq.rateGifts',
  cargo_lost: 'hq.rateCargoLost',
}
/** A line's word; a line the server names later reads as Other until it has its own. */
export const wordOf = (line: string): TKey => LINE_WORD[line] ?? 'hq.rateOther'

/** A signed figure with no coin mark, for the short lines: 2400 -> "+2,400", -6932 -> "−6,932". */
export const signed = (n: number) => (n > 0 ? `+${formatInt(n)}` : formatInt(n))
/** What a purchase took, as a plain amount ("Invested 461,384"); coin that came in keeps its plus. */
export const spent = (n: number) => (n < 0 ? formatInt(-n) : signed(n))
export const toneOf = (n: number) => (n < 0 ? 'text-danger' : n > 0 ? 'text-success' : 'text-ink-muted')

