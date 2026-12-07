import { useEffect, useState } from 'react'
import { Chip, Note } from '../components/ui'
import { formatDucatsDelta, formatInt } from '../lib/format'
import { useT } from '../lib/i18n'
import { cmdSeaOrder, worldSeaOrders, type Refusal, type SeaChoiceKind, type SeaOption, type SeaOrdersView } from '../lib/rpc'
import { SEA_KIND_WORD, seaOptionWord } from './seaChoiceOf'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HER FLEET'S STANDING ANSWERS AT SEA, ON THE GO SHEET (0554, owner row 402: "Answer sea choices before leaving. One standing answer per
// fleet per kind, shown on the Go sheet with its cost"). Two mounts: the Buy & sell sheet (under "If attacked") and the map's Send tray.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE SERVER JUDGES EVERYTHING. `world.sea_orders` says whether standing answers are in use (`on`: dark this draws NOTHING), her answer to
// each kind (a storm, a wreck, a strange sail) and each option's odds and coin at the stake this trip would set; `cmd.sea_order` keeps a
// press. Nothing here computes a chance or an end: the line beside a kind prints the chosen option's own coin (a sure end as one figure;
// otherwise the odds of the good end, its coin, and the coin of the bad end). An answer takes hold at her next departure.
// NOTHING MOVES UNDER A PRESS: every kind's line has the same two rows whatever is chosen, and a chip only lights. While a read is on its
// way the last answer of this session stands in its place with no answer lit (`last`), so the rows are held; only the first read of a
// session, or a dark world, has nothing to hold.

type Lit = Extract<SeaOrdersView, { on: true }>

/** The last lit answer of this session, by anyone: the rows a read on its way holds open. */
let last: Lit | null = null

/** The chosen option's coin, as the line says it. */
function coinOf(o: SeaOption): { text: string; tone: string } {
  if (o.p >= 1 || o.win === o.lose) return { text: formatDucatsDelta(o.win), tone: o.win < 0 ? 'text-danger' : o.win > 0 ? 'text-success' : 'text-ink-muted' }
  return { text: `${formatInt(Math.round(o.p * 100))}% ${formatDucatsDelta(o.win)} · ${formatDucatsDelta(o.lose)}`, tone: 'text-ink-muted' }
}

export function SeaOrders({ fleetId, cargo = 0, danger = null, className = '' }: { fleetId: string; cargo?: number; danger?: number | null; className?: string }) {
  const t = useT()
  const [read, setRead] = useState<{ fleet: string; value: SeaOrdersView } | null>(null)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    // the plan's count moves as she types: one read once it rests
    const id = window.setTimeout(() => {
      void worldSeaOrders(fleetId, cargo, danger).then((r) => {
        if (!r.ok) return
        if (r.value.on) last = r.value
        if (live) setRead({ fleet: fleetId, value: r.value })
      })
    }, 300)
    return () => {
      live = false
      window.clearTimeout(id)
    }
  }, [fleetId, cargo, danger])

  const mine = read?.fleet === fleetId ? read.value : null
  if (mine && !mine.on) return null
  const view = mine ?? last
  if (!view) return null
  const waiting = mine === null

  const press = (kind: SeaChoiceKind, option: string) => {
    if (busy || waiting) return
    setBusy(true)
    setRefusal(null)
    void cmdSeaOrder(fleetId, kind, option).then((r) => {
      if (r.ok) {
        setRead((now) =>
          now && now.fleet === fleetId && now.value.on
            ? { fleet: fleetId, value: { ...now.value, kinds: now.value.kinds.map((k) => (k.kind === kind ? { ...k, order: option } : k)) } }
            : now,
        )
      } else {
        setRefusal(r.refusal)
      }
      setBusy(false)
    })
  }

  return (
    <div className={`mt-2 ${className}`} data-testid={waiting ? 'sea-orders-waiting' : 'sea-orders'} aria-busy={waiting || undefined}>
      {view.kinds.map((k) => {
        const chosen = waiting ? null : (k.options.find((o) => o.key === k.order) ?? null)
        const coin = chosen ? coinOf(chosen) : null
        return (
          <div key={k.kind} className="mt-2" data-testid="sea-order" data-kind={k.kind} data-order={waiting ? undefined : k.order}>
            <p className="flex items-baseline justify-between gap-3 text-t-caption">
              <span className="shrink-0 text-ink-muted">{t(SEA_KIND_WORD[k.kind])}</span>
              <span className={`min-w-0 whitespace-nowrap tabular-nums ${coin?.tone ?? ''}`} data-testid="sea-order-coin">
                {coin ? coin.text : ' '}
              </span>
            </p>
            <span className="mt-1 flex flex-wrap gap-2">
              {k.options.map((o) => {
                const word = seaOptionWord(o.key)
                return (
                  <Chip key={o.key} on={chosen?.key === o.key} onClick={() => press(k.kind, o.key)} className="shrink-0 whitespace-nowrap" data-testid={`sea-order-${k.kind}-${o.key}`}>
                    {word ? t(word) : o.key}
                  </Chip>
                )
              })}
            </span>
          </div>
        )
      })}
      {refusal && (
        <Note tone="danger" code={refusal.code} data-testid="sea-orders-refusal">
          {refusal.sentence}
        </Note>
      )}
    </div>
  )
}
