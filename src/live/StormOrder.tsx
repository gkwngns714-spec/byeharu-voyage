import { useEffect, useState } from 'react'
import { Chip, Note } from '../components/ui'
import { formatInt } from '../lib/format'
import { useT } from '../lib/i18n'
import { cmdSeaOrder, worldSeaOrders, type Refusal, type SeaOrdersView } from '../lib/rpc'
import { seaOptionWord } from './seaChoiceOf'
import { stormTerms } from './stormWords'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// STORM AHEAD, BEFORE SHE SAILS (0597, docs/design/worthy-2026-12-27.md slice 1): on the one Send sheet, under her stops, what a storm
// would cost THIS cargo and her fleet's standing answer to it:
//
//     Storm · 1 trip in 6
//     Shelter −1,900 · Push on 82%: 0 · 18%: −6,100
//     [ Shelter ]  [ Push on ]                       her last answer lit
//
// THE SERVER JUDGES EVERYTHING. `world.sea_orders` says whether a storm can meet her at all (`on`: dark, or a company still in her
// first quests, this draws NOTHING), how often a trip meets one, her answer and each answer's odds and coin at the stake this cargo
// sets; `cmd.sea_order` keeps a press. The odds follow the waters of the harbour she leaves and the harbour she sails for (`to`): the
// server works them out, by the rule her departure uses, so they are the figures the storm is settled by (proof 291). No answer is
// marked as the better one.
// HER ANSWER STANDS FOR A PLAYER WHO IS AWAY: a storm met at sea is settled by it at her arrival unless she changes it on her fleet's
// row first (live/StormAhead.tsx). It is kept per fleet, so the next Send opens on it.
// NOTHING MOVES UNDER A PRESS: the block is the same three rows whatever is chosen, and a chip only lights. While a read is on its way
// the last answer of this session stands in its place with no answer lit (`last`).
// ═══════════════════════════════════════════════════════════════════════════════════════════════

type Lit = Extract<SeaOrdersView, { on: true }>

/** The last lit answer of this session, by anyone: the rows a read on its way holds open. */
let last: Lit | null = null

export function StormOrder({ fleetId, cargo = 0, to = null, className = '' }: { fleetId: string; cargo?: number; /** The code of the harbour she sails for; null: none chosen yet. */ to?: string | null; className?: string }) {
  const t = useT()
  const [read, setRead] = useState<{ fleet: string; value: SeaOrdersView } | null>(null)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    // the plan's cargo moves as she steps a count: one read once it rests
    const id = window.setTimeout(() => {
      void worldSeaOrders(fleetId, cargo, to).then((r) => {
        if (!r.ok) return
        if (r.value.on) last = r.value
        if (live) setRead({ fleet: fleetId, value: r.value })
      })
    }, 300)
    return () => {
      live = false
      window.clearTimeout(id)
    }
  }, [fleetId, cargo, to])

  const mine = read?.fleet === fleetId ? read.value : null
  if (mine && !mine.on) return null
  const view = mine ?? last
  const storm = view?.kinds.find((k) => k.kind === 'storm') ?? null
  if (!view || !storm) return null
  const waiting = mine === null
  const every = view.chance > 0 ? Math.max(1, Math.round(1 / view.chance)) : null

  const press = (option: string) => {
    if (busy || waiting) return
    setBusy(true)
    setRefusal(null)
    void cmdSeaOrder(fleetId, 'storm', option).then((r) => {
      if (r.ok) {
        setRead((now) =>
          now && now.fleet === fleetId && now.value.on
            ? { fleet: fleetId, value: { ...now.value, kinds: now.value.kinds.map((k) => (k.kind === 'storm' ? { ...k, order: option } : k)) } }
            : now,
        )
      } else {
        setRefusal(r.refusal)
      }
      setBusy(false)
    })
  }

  return (
    <div
      className={`flex min-w-0 flex-col gap-1 py-2 ${className}`}
      data-testid={waiting ? 'storm-order-waiting' : 'storm-order'}
      data-order={waiting ? undefined : storm.order}
      data-stake={view.stake}
      aria-busy={waiting || undefined}
    >
      <p className="flex items-baseline justify-between gap-3 text-t-caption text-ink-muted">
        <span className="shrink-0 text-warning">{t('hq.seaStorm')}</span>
        {every !== null && <span className="whitespace-nowrap tabular-nums">{t('hq.stormEvery', { n: formatInt(every) })}</span>}
      </p>
      <p className="min-h-[1lh] break-words text-t-caption tabular-nums text-ink" data-testid="storm-order-terms">
        {stormTerms(t, storm.options)}
      </p>
      <span className="mt-1 flex flex-wrap gap-2">
        {storm.options.map((o) => {
          const word = seaOptionWord(o.key)
          return (
            <Chip key={o.key} on={!waiting && storm.order === o.key} onClick={() => press(o.key)} className="shrink-0 whitespace-nowrap" data-testid={`storm-order-${o.key}`}>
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
