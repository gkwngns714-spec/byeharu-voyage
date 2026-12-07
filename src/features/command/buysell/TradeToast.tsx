import { useEffect } from 'react'
import { glassBesideRailClass } from '../../../components/ui'

// THE TRADE'S TOAST (owner row 229: "make it like a true game") — one short line after a trade or a trip queued
// ("Bought 10 Pepper −1,230 🪙"), at the top of the glass, gone by itself. No sound. It says what the server already
// did; it never stands in for the cargo or the purse, which change in place. Reduced motion: the global rule in
// index.css collapses its fade to nothing.
//
// It is centred on THE GLASS BESIDE THE RAIL (screenLayout.ts `glassBesideRailClass`, THE SHELL): the whole window on a phone,
// what the rail leaves from `lg` — the page's middle, not the window's (it stood half a rail left of the page at 1280).
//
// AT THE TOP (2026-11-25): low on the glass it stood over the price rows of a place's sheet. On a phone it stands on the page's title
// line, over the fleet's name; on a wide glass on the header line.

// A TOAST'S HOUR ENDS ONLY THAT TOAST (2026-12-07, owner row 406 Leg 1; seen in a served build at 1440: a hold sold about three seconds
// after a buy said nothing). The timer of the toast before can come due in the moment between the next toast being set and this
// effect clearing it (the read-back after a trade keeps the tab busy just then); it then cleared the NEW words. So `onGone` is told
// which words have had their time, and the caller clears only those (`setToast((now) => (now === was ? null : now))`).

const SHOWN_MS = 3200

export function TradeToast({ text, onGone }: { text: string | null; /** These words have had their time: clear them, and only them. */ onGone: (was: string) => void }) {
  useEffect(() => {
    if (text === null) return
    const id = window.setTimeout(() => onGone(text), SHOWN_MS)
    return () => window.clearTimeout(id)
  }, [text, onGone])
  return (
    <div className={`pointer-events-none ${glassBesideRailClass()} top-10 z-60 flex lg:top-3 justify-center px-4`} aria-live="polite" role="status">
      {text !== null && (
        <span
          className="bv-fade-in max-w-full break-words rounded-control bg-surface-2 px-4 py-2 text-t-label font-semibold text-ink shadow-float"
          data-testid="trade-toast"
        >
          {text}
        </span>
      )}
    </div>
  )
}
