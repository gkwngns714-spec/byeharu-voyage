import { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Chip, Note } from '../components/ui'
import { formatInt } from '../lib/format'
import { useT } from '../lib/i18n'
import { cmdSeaOrder, worldSeaOrders, type Refusal, type SeaOption, type SeaOrdersView } from '../lib/rpc'
import { seaOptionWord } from './seaChoiceOf'
import { stormTerms } from './stormWords'
import { portNameOf, useWorld } from './worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// STORM AHEAD, BEFORE SHE SAILS (0597, docs/design/worthy-2026-12-27.md slice 1): on the one Send sheet, under her stops, what a storm
// would cost THIS plan and her fleet's standing answer to it:
//
//     Storm · 1 trip in 7                                   (a short hop meets fewer: the server's chance by the trip's length)
//     Shelter −2,000 · Push on 75%: 0 · 25%: −8,000        one trip
//     to Malaga  Shelter −2,600 · Push on 68%: 0 · 32%: −10,400   several trips: the one with the most to lose, named
//     [ Shelter ]  [ Push on ]                              her last answer lit
//
// A PLAN IS ONE TRIP OR SEVERAL (`legs`), and each trip can meet its own storm, played for the cargo she carries on it and judged by
// the waters of its two harbours. The line says the trip that can lose the most, and names its harbour when the plan has more than
// one; a plan that can meet nothing (no cargo on any trip) draws NOTHING.
// THE SERVER JUDGES EVERYTHING. `world.sea_orders` answers one trip: whether a storm can meet her at all (`on`: dark, or a company
// still in her first sales, this draws nothing), how often a trip meets one, her answer and each answer's odds and coin. The level is
// the server's, by the rule her departure uses, so the figures are the ones the storm is settled by (proof 291). `cmd.sea_order`
// keeps a press. No answer is marked as the better one.
// HER ANSWER STANDS FOR A PLAYER WHO IS AWAY: a storm met at sea is settled by it at her arrival unless she changes it on her fleet's
// row first (live/StormAhead.tsx). It is kept per fleet, so the next Send opens on it.
// NOTHING MOVES UNDER A PRESS: the block is the same rows whatever is chosen, and a chip only lights. While a read is on its way the
// last answer of this session stands in its place with no answer lit (`last`).
// IT STANDS IN THE SEND TRAY'S FIXED FOOT (2026-12-27: at the end of the list of stops it lay under the fold at 390 with two fleets
// and two stops). Two rows of one height: the word, how often and the two chips; then the sentence, with room for two lines. Once the
// server has said storms can meet her (`stormsLit`, this session), THE ROOM IS HELD whatever her plan: a plan with nothing at risk says so
// in the same two rows, so the foot does not move when cargo comes into the plan or leaves it. A company storms cannot meet yet (her
// first sales, or the part dark) is given no room at all.
// ON A SHORT GLASS (under 800 px tall: measured at 390 x 667, the two rows left the list of stops 19 px) the foot holds the first row
// alone, the word, how often and the two chips, and the sentence stands at the end of the list of stops (`termsSlot`, the tray's own
// place for it): the choice is always on the glass, its stakes one scroll away, and the stops keep their rows.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** One trip of the plan. `from` null: her next trip (the server knows where she is, and adds what she holds to `cargo`, which is then
 *  what the plan buys where she lies); a harbour's code: a later trip, `cargo` the whole cargo she carries on it, at cost. */
export interface StormLeg {
  from: string | null
  to: string | null
  cargo: number
  /** The trip's real seconds as the server quoted them; null: not known (the line then says no "1 trip in N"). */
  secs?: number | null
}

type Lit = Extract<SeaOrdersView, { on: true }>
interface Told {
  key: string
  /** The trip that can lose the most, as the server answered it; null: dark, or no trip of the plan can meet a storm. */
  worst: { view: Lit; to: string | null; secs: number | null } | null
  /** How many trips of the plan can meet one. */
  trips: number
}

/** The last lit answer of this session, by anyone: the rows a read on its way holds open. */
let last: Told['worst'] = null
/** Whether storms can meet her at all, as the server last answered this session (null: not asked yet). */
let stormsLit: boolean | null = null

const stormOf = (v: Lit) => v.kinds.find((k) => k.kind === 'storm') ?? null
/** The most coin a trip's storm can take. */
const most = (v: Lit) => Math.max(0, ...(stormOf(v)?.options ?? []).map((o: SeaOption) => Math.max(-o.win, -o.lose)))

/** A glass too short for the two rows in the tray's foot (the header's measure). */
const SHORT_QUERY = '(max-height: 799px)'
const onShort = (onChange: () => void) => {
  const mq = window.matchMedia(SHORT_QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

export function StormOrder({
  fleetId,
  legs,
  termsSlot = null,
  className = '',
}: {
  fleetId: string
  legs: readonly StormLeg[]
  /** Where the sentence stands on a short glass: an element of the tray's list of stops. */
  termsSlot?: HTMLElement | null
  className?: string
}) {
  const t = useT()
  const short = useSyncExternalStore(onShort, () => window.matchMedia(SHORT_QUERY).matches, () => false)
  const portByCode = useWorld((s) => s.portByCode)
  const [told, setTold] = useState<Told | null>(null)
  const [order, setOrder] = useState<{ key: string; option: string } | null>(null)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [busy, setBusy] = useState(false)
  const key = `${fleetId}|${legs.map((l) => `${l.from ?? ''}>${l.to ?? ''}:${Math.round(l.cargo)}:${l.secs == null ? '' : Math.round(l.secs)}`).join('|')}`

  useEffect(() => {
    let live = true
    // the plan moves as she steps a count or taps a stop: its trips are asked once it rests
    const id = window.setTimeout(() => {
      void Promise.all(legs.map((l) => worldSeaOrders(fleetId, l.cargo, l.to, l.from))).then((answers) => {
        if (!live || answers.some((r) => !r.ok)) return
        if (answers.length > 0) stormsLit = answers.some((r) => r.ok && r.value.on)
        const lit = answers.flatMap((r, i) => (r.ok && r.value.on && stormOf(r.value) && r.value.stake > 0 ? [{ view: r.value, to: legs[i].to, secs: legs[i].secs ?? null }] : []))
        const worst = lit.reduce<Told['worst']>((best, x) => (best === null || most(x.view) > most(best.view) ? x : best), null)
        if (worst) last = worst
        setTold({ key, worst, trips: lit.length })
      })
    }, 300)
    return () => {
      live = false
      window.clearTimeout(id)
    }
    // `key` says the fleet and every trip of the plan
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const mine = told?.key === key ? told : null
  // her plan as it stands can meet no storm (no stop yet, or nothing aboard on any trip): the same two rows, saying so, once storms
  // are known to be lit for her; before that, and for a company they cannot meet, nothing and no room
  const none = legs.length === 0 || (mine !== null && mine.worst === null)
  const shown = none ? null : (mine?.worst ?? last)
  const storm = shown ? stormOf(shown.view) : null
  if (!shown || !storm) {
    if (stormsLit !== true) return null
    return (
      <div className={`flex min-w-0 flex-col gap-1 ${className}`} data-testid="storm-order-none">
        <p className="flex h-11 items-center text-t-caption">
          <span className="shrink-0 text-ink-muted">{t('hq.seaStorm')}</span>
          {short && <span className="ml-2 min-w-0 break-words text-ink-muted">{t('hq.stormNone')}</span>}
        </p>
        {!short && <p className="min-h-[2lh] break-words text-t-caption text-ink-muted">{t('hq.stormNone')}</p>}
      </div>
    )
  }
  const waiting = mine === null
  const view = shown.view
  // HOW OFTEN: the server's chance for a trip of `full_s` seconds or more, and in proportion for a shorter one (its own rule, at the
  // seconds it quoted for this trip). A trip whose length is not known says nothing rather than the full chance.
  const full = view.full_s ?? 0
  const chance = full <= 0 ? view.chance : shown.secs == null ? 0 : view.chance * Math.min(1, shown.secs / full)
  const every = chance > 0 ? Math.max(1, Math.round(1 / chance)) : null
  const answer = order?.key === fleetId ? order.option : storm.order
  const named = !waiting && (mine?.trips ?? 0) > 1 && shown.to !== null

  const press = (option: string) => {
    if (busy || waiting) return
    setBusy(true)
    setRefusal(null)
    void cmdSeaOrder(fleetId, 'storm', option).then((r) => {
      if (r.ok) setOrder({ key: fleetId, option })
      else setRefusal(r.refusal)
      setBusy(false)
    })
  }

  const terms = (
    <p className={`${short ? '' : 'min-h-[2lh] '}break-words text-t-caption tabular-nums text-ink`} data-testid="storm-order-terms">
      {named && shown.to && <span className="mr-2 text-ink-muted">{t('hq.stormTo', { city: portNameOf(portByCode, shown.to) })}</span>}
      {stormTerms(t, storm.options)}
    </p>
  )
  return (
    <div
      className={`flex min-w-0 flex-col gap-1 ${className}`}
      data-testid={waiting ? 'storm-order-waiting' : 'storm-order'}
      data-order={waiting ? undefined : answer}
      data-stake={view.stake}
      data-trips={mine?.trips}
      data-to={named ? (shown.to ?? undefined) : undefined}
      aria-busy={waiting || undefined}
    >
      <p className="flex h-11 items-center justify-between gap-2 text-t-caption text-ink-muted">
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <span className="shrink-0 text-warning">{t('hq.seaStorm')}</span>
          {every !== null && <span className="whitespace-nowrap tabular-nums">{t('hq.stormEvery', { n: formatInt(every) })}</span>}
        </span>
        <span className="flex shrink-0 gap-2">
          {storm.options.map((o) => {
            const word = seaOptionWord(o.key)
            return (
              <Chip key={o.key} on={!waiting && answer === o.key} onClick={() => press(o.key)} className="shrink-0 whitespace-nowrap" data-testid={`storm-order-${o.key}`}>
                {word ? t(word) : o.key}
              </Chip>
            )
          })}
        </span>
      </p>
      {short ? termsSlot && createPortal(<div className="border-t border-hairline py-2">{terms}</div>, termsSlot) : terms}
      {refusal && (
        <Note tone="danger" code={refusal.code} data-testid="storm-order-refusal">
          {refusal.sentence}
        </Note>
      )}
    </div>
  )
}
