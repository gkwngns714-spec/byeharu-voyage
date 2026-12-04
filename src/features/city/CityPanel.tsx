import type { ReactNode } from 'react'

/** THE CITY PANEL: what a door of HQ holds, standing in that door's fold (app/HqSheet.tsx `place`). It is NOT a box: the fold is the
 *  box and says the place's name once (docs/design/ui-review-2026-12-03.md: "boxes inside boxes with one title said three times"), so
 *  this is the content's column alone. Rows pinned under the content (the Investors) go in `footer`. */
export function CityPanel({
  testId,
  scrollTestId,
  building,
  footer,
  contentClassName = '',
  children,
}: {
  testId: string
  /** The content region's testid, for the specs that measure it. */
  scrollTestId?: string
  /** The open building's id, read by the specs (`data-building`). */
  building?: string
  footer?: ReactNode
  /** Extra classes for the content region. */
  contentClassName?: string
  children: ReactNode
}) {
  return (
    <section data-testid={testId} data-building={building} className="min-w-0">
      {/* A QUERY CONTAINER (index.css, `narrow:`): every row in it asks THIS width how to stand */}
      <div data-testid={scrollTestId} className={`@container min-w-0 ${contentClassName}`}>
        {children}
      </div>
      {footer}
    </section>
  )
}
