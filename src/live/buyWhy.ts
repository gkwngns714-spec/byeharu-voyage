import type { TKey } from '../lib/i18n'

// WHY A BUY TOOK FEWER THAN PLANNED (0603). The server says which limit held it (public.buy_fit `bound_by`: hold, stock, daily cap,
// purse); these are that word's two readings and nothing else: a short reason for a line ("Bought 118 of 140 Wine · day limit") and
// the stepper's own caption for its ceiling ("Max 118: the limit for today."). No limit is worked out here.

type T = (key: TKey, vars?: Record<string, string | number>) => string

const SHORT: Readonly<Record<string, TKey>> = { hold: 'feed.whyHold', stock: 'feed.whyStock', 'daily cap': 'feed.whyDay', purse: 'feed.whyPurse' }
const CAP: Readonly<Record<string, TKey>> = { hold: 'ui.capHold', stock: 'ui.capStock', 'daily cap': 'ui.capDay', purse: 'ui.capPurse' }

/** The short reason, for a line; '' when the server named none this file knows. */
export function buyWhy(t: T, why: string | null | undefined): string {
  const key = why ? SHORT[why] : undefined
  return key ? t(key) : ''
}

/** The stepper's caption for a ceiling that limit sets; null: none. */
export function capWhy(t: T, why: string | null | undefined): string | null {
  const key = why ? CAP[why] : undefined
  return key ? t(key) : null
}

/** A line and its reason, the reason left out when there is none ("Bought 118 of 140 Wine · day limit"). */
export const withWhy = (line: string, why: string): string => (why ? `${line} · ${why}` : line)
