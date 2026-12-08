import type { HTMLAttributes } from 'react'

// Design-system Skeleton: the ONE loading placeholder. Size it via className (h-32, w-24, rounded-card, …); decorative
// (aria-hidden): keep a sr-only status line next to a skeleton group for screen readers.
//
// IT MOVES (owner row 406, Leg 6: "a moving placeholder for waits, not dashes"): a band of light crosses the block (`bv-wait`,
// index.css), so a wait reads as a wait and never as an empty value. Under `prefers-reduced-motion` the band is not drawn and the
// block stands still. The `animate-pulse` class stays on the BLOCK: the specs' "still drawing its first read" reads it
// (tests/appReady.fixture.ts); `bv-wait` is what animates.
//
// `Wait` is the same placeholder IN A LINE OF TEXT: where a figure is owed and has not landed (the bar's date, its purse, a leg's
// days), in place of the dash that used to stand there. It is as tall as its line and `ch` wide, so the figure that lands moves nothing
// much. It carries no `animate-pulse`: a line that waits is not a screen still opening.

export function Skeleton({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`animate-pulse bv-wait rounded bg-surface-2 ${className}`} aria-hidden="true" {...rest} />
}

/** A figure not landed yet, in a line: `ch` characters wide (default 4). Screen readers hear `label` ("Loading"). */
export function Wait({ ch = 4, label, className = '', ...rest }: { ch?: number; label: string; className?: string } & { 'data-testid'?: string }) {
  return (
    <span role="status" aria-label={label} data-wait="" className={`bv-wait inline-block h-[0.9em] rounded bg-surface-2 align-baseline ${className}`} style={{ width: `${ch}ch` }} {...rest} />
  )
}
