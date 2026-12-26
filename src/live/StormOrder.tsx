import { useEffect, useState } from 'react'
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

const stormOf = (v: Lit) => v.kinds.find((k) => k.kind === 'storm') ?? null
/** The most coin a trip's storm can take. */
const most = (v: Lit) => Math.max(0, ...(stormOf(v)?.options ?? []).map((o: SeaOption) => Math.max(-o.win, -o.lose)))

export function StormOrder({ fleetId, legs, className = '' }: { fleetId: string; legs: readonly StormLeg[]; className?: string }) {
  const t = useT()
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
  if (mine && mine.worst === null) return null
  const shown = mine?.worst ?? last
  const storm = shown ? stormOf(shown.view) : null
  if (!shown || !storm) return null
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

  return (
    <div
      className={`flex min-w-0 flex-col gap-1 py-2 ${className}`}
      data-testid={waiting ? 'storm-order-waiting' : 'storm-order'}
      data-order={waiting ? undefined : answer}
      data-stake={view.stake}
      data-trips={mine?.trips}
      data-to={named ? (shown.to ?? undefined) : undefined}
      aria-busy={waiting || undefined}
    >
      <p className="flex items-baseline justify-between gap-3 text-t-caption text-ink-muted">
        <span className="shrink-0 text-warning">{t('hq.seaStorm')}</span>
        {every !== null && <span className="whitespace-nowrap tabular-nums">{t('hq.stormEvery', { n: formatInt(every) })}</span>}
      </p>
      <p className="min-h-[1lh] break-words text-t-caption tabular-nums text-ink" data-testid="storm-order-terms">
        {named && shown.to && <span className="mr-2 text-ink-muted">{t('hq.stormTo', { city: portNameOf(portByCode, shown.to) })}</span>}
        {stormTerms(t, storm.options)}
      </p>
      <span className="mt-1 flex flex-wrap gap-2">
        {storm.options.map((o) => {
          const word = seaOptionWord(o.key)
          return (
            <Chip key={o.key} on={!waiting && answer === o.key} onClick={() => press(o.key)} className="shrink-0 whitespace-nowrap" data-testid={`storm-order-${o.key}`}>
              {word ? t(word) : o.key}
            </Chip>
          )
        })}
      </span>
      {refusal && (
        <Note tone="danger" code={refusal.code} data-testid="storm-order-refusal">
          {refusal.sentence}
        </Note>
      )}
    </div>
  )
}
