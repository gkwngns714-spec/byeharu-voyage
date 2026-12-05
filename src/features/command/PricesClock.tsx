import { Countdown } from '../../components/ui'
import { useShellState } from '../../app/shellState'
import { useWorld } from '../../live/worldStore'
import { instantMs } from '../../lib/format'
import { useT } from '../../lib/i18n'

// WHEN THE PRICES NEXT MOVE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "ONE clock in the bar; the prices'
// countdown is Trade's own content").
//
// It stood in the top bar, on the two price screens only, so the bar changed shape between tabs and carried two clocks. It is a
// fact about the decision being made HERE, so it stands on the desk's own title line: the word, and the time left.
//
// The quay's prices stand until the LATEST `next_change_at` of the markets the client holds: once that edge passes, everything
// on screen is as fresh as the world. It is the time until that edge, and `null` (nothing drawn) until a market has been read,
// because a countdown with no market behind it would be a made-up number. The `Countdown` is pure display: it prints "now" at
// zero and STAYS there until the re-asked payload replaces it. It never decides what moved.

export function PricesClock({ className = '', plate = false }: { className?: string; /** On the picture: a dark plate with a brass edge. */ plate?: boolean }) {
  const t = useT()
  const { nowMs } = useShellState()
  // Derived inline as ONE primitive (a number or null): a selector that returned a fresh object would re-render every screen each tick.
  const edgeMs = useWorld((s) => {
    let latest: number | null = null
    for (const view of Object.values(s.markets)) {
      const at = instantMs(view.clock.next_change_at)
      if (at !== null && (latest === null || at > latest)) latest = at
    }
    return latest
  })
  if (edgeMs === null) return null
  return (
    <span
      className={`inline-flex items-baseline gap-1.5 text-t-caption text-ink-muted ${plate ? 'bv-plate-face rounded-plate border border-plate-edge px-2 py-1 shadow-plate' : ''} ${className}`}
      data-testid="prices-clock"
    >
      {t('desk.prices')}
      <Countdown untilMs={edgeMs} nowMs={nowMs} dueText={t('shell.now')} className="text-t-label font-semibold tabular-nums text-ink" />
    </span>
  )
}
