import { num, str } from '../lib/json'
import type { T } from '../lib/i18n'
import type { LedgerEvent } from '../lib/rpc'
import { buyWhy, withWhy } from './buyWhy'

// WHAT A PLAN DID NOT DO, SAID IN ONE LINE (0603). The server writes it down as it happens; this is the one reading of those events,
// for the arrival card and History:
//   BOUGHT {qty, planned, why}       a planned buy (`BUY <good> UPTO <n>`) that took fewer: "Bought 118 of 140 Wine · day limit"
//   NOT_BOUGHT {planned, why}        one that took none: "Bought no Wine · coin"
//   NOT_SOLD {good, code, sentence}  a planned sale the quay refused (she sailed on): "Not sold: Wine · the day's allowance ... is spent"
//   NOT_SOLD {.., after_job}         0605: a planned delivery went through and the rest was refused: "Delivered, rest not sold: Wine · ..."
//   SOLD {good, job_missed}          0605: a planned delivery whose job was gone when she landed: "Job gone: Wine sold without bonus"
//                                    (any other SOLD says nothing here: the sale is the arrival card's own figure)
//   PLAN_STOPPED {code, sentence}    a refusal that cancelled the rest of her route: "Route stopped · ..."
// Every figure and every reason is the event's own. `reason`: the words of a refusal (its code's short words where the dictionary has
// them, else the server's sentence).

export const PLAN_SAID_KINDS: readonly string[] = ['BOUGHT', 'NOT_BOUGHT', 'NOT_SOLD', 'SOLD', 'PLAN_STOPPED']

export function planSaid(
  e: LedgerEvent,
  t: T,
  goodName: (served: string) => string,
  reason: (code: string | null, sentence: string | null) => string,
  int: (n: number) => string = String,
): string | null {
  const p = e.payload
  const good = goodName(str(p, 'good') ?? '')
  switch (e.kind) {
    case 'BOUGHT': {
      const qty = num(p, 'qty')
      const planned = num(p, 'planned')
      if (qty === null || planned === null || qty >= planned) return null
      return withWhy(t('feed.buyShort', { n: int(qty), of: int(planned), good }), buyWhy(t, str(p, 'why')))
    }
    case 'NOT_BOUGHT':
      return withWhy(t('feed.buyNone', { good }), buyWhy(t, str(p, 'why')))
    case 'NOT_SOLD':
      return withWhy(t(p.after_job === true ? 'feed.jobRest' : 'feed.notSold', { good }), reason(str(p, 'code'), str(p, 'sentence')))
    case 'SOLD':
      return str(p, 'job_missed') === null ? null : t('feed.jobMissed', { good })
    case 'PLAN_STOPPED':
      return withWhy(t('feed.planStopped'), reason(str(p, 'code'), str(p, 'sentence')))
    default:
      return null
  }
}
