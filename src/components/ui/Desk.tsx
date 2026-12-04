import type { ReactNode } from 'react'
import { Hairline } from './Hairline'
import { Icon } from './Icon'
import type { IconName } from './icons'
import { CARD_COLUMNS, CARD_ROWS, ListHeading } from './ListPanel'

// THE DESK (renewal 2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "the desk (dark, under or beside the picture): figures
// with no boxes around them, split by brass hairlines").
//
// What a record screen (Stats, Rank, History, Codex, Lanes) is laid out of, in place of the navy card: a BLOCK OF THE DESK is a
// short heading (its mark in brass, one or two words, a count) over a brass hairline, and its figures or its rows under it. No
// surface, no border, no padding of its own: the page is the desk. Two shapes, one head:
//   Desk       a block of figures (a `StatCell`, thick `Bar`s, a chart)
//   DeskRows   a list that stands on the page: `Row`s in as many columns as the block holds (`columns="fit"`), each ruled off by
//              the row's own hairline. The grid is DENSE, so a paper unfolded under a pressed row (`PaperFold`, a whole line of
//              the grid) moves no row that stood beside or before the pressed one.
//   DeskGroup  a HEADED GROUP of a DeskRows' rows (a day's entries, a kind's goods): its heading over ITS OWN dense grid. A group is
//              a grid of its own because a dense grid fills every earlier gap: in one grid, the first row under a heading would
//              climb into the gap a short group left above that heading.
// `data-card` / `data-list-panel` are the hooks the page laws measure a block by (tests/design.fixture.ts): a block is still a block.

type DataAttrs = { [K in `data-${string}`]?: string | number | boolean | undefined }

function Head({ title, icon, count, aside, controls }: { title?: ReactNode; icon?: IconName; count?: ReactNode; aside?: ReactNode; controls?: ReactNode }) {
  if (title === undefined && count === undefined && aside === undefined && controls === undefined) return null
  return (
    <header className="flex flex-col gap-2 pb-2" data-list-header="">
      {(title !== undefined || count !== undefined || aside !== undefined) && (
        <div className="flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1">
          {icon !== undefined && <Icon name={icon} size={18} className="shrink-0 text-accent" aria-hidden="true" />}
          <h2 className="flex min-w-32 flex-1 items-baseline gap-2 text-t-label font-semibold text-ink-muted">
            {title}
            {count !== undefined && (
              <span className="shrink-0 whitespace-nowrap font-normal tabular-nums text-ink-faint" data-list-count="">
                {count}
              </span>
            )}
          </h2>
          {aside !== undefined && <div className="flex shrink-0 items-center gap-2">{aside}</div>}
        </div>
      )}
      {controls !== undefined && <div className="flex min-w-0 flex-wrap items-center gap-2">{controls}</div>}
      <Hairline />
    </header>
  )
}

/** A BLOCK OF FIGURES on the desk. */
export function Desk({
  title,
  icon,
  aside,
  children,
  className = '',
  ...rest
}: {
  title?: ReactNode
  icon?: IconName
  /** Right of the heading: one word or one small control. */
  aside?: ReactNode
  children: ReactNode
  className?: string
} & DataAttrs) {
  return (
    <section data-card="" data-desk="" aria-label={typeof title === 'string' ? title : undefined} className={`min-w-0 ${className}`} {...rest}>
      <Head title={title} icon={icon} aside={aside} />
      {children}
    </section>
  )
}

/** A LIST ON THE DESK: rows of the page itself, never a box that scrolls. */
export function DeskRows({
  title,
  icon,
  count,
  trailing,
  controls,
  footer,
  columns = 'fit',
  children,
  className = '',
  ...rest
}: {
  title?: ReactNode
  icon?: IconName
  count?: ReactNode
  /** Right of the heading: the search, a quiet button. */
  trailing?: ReactNode
  /** Under the heading: the filters. They wrap; they never scroll sideways. */
  controls?: ReactNode
  footer?: ReactNode
  /** `fit`: as many 20-rem columns as the block holds; 1: one column. */
  columns?: 1 | 'fit'
  children: ReactNode
  className?: string
} & DataAttrs) {
  return (
    <section data-list-panel="" data-list-look="desk" data-desk="" aria-label={typeof title === 'string' ? title : undefined} className={`min-w-0 ${className}`} {...rest}>
      <Head title={title} icon={icon} count={count} aside={trailing} controls={controls} />
      <div className={`${CARD_ROWS} ${columns === 'fit' ? `${CARD_COLUMNS} grid-flow-row-dense` : '@container'}`} data-list-body="">
        {children}
      </div>
      {footer !== undefined && <div className="pt-3">{footer}</div>}
    </section>
  )
}

/** A HEADED GROUP OF ROWS inside a `DeskRows`: the heading, then the group's own columns. */
export function DeskGroup({ heading, children, ...rest }: { heading: ReactNode; children: ReactNode } & DataAttrs) {
  return (
    <div className="col-span-full min-w-0" data-desk-group="">
      <ListHeading {...rest}>{heading}</ListHeading>
      <div className={`${CARD_COLUMNS} grid-flow-row-dense`}>{children}</div>
    </div>
  )
}
