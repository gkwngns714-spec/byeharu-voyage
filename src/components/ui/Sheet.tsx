import { useContext, type ReactNode } from 'react'
import { BarPlace } from './BarPlace'
import { BarPlaceContext } from './barPlaceContext'
import { Clip } from './Clip'
import { pageBodyClass, pageColumnClass } from './screenLayout'
import { useInTray } from './trayContext'

// THE SHEET — the one scrolling surface of a tab, and the end of the admin document.
//
// docs/UI_DIRECTION.md §3 rule 1 named the shape this replaces: every screen in this game is
//     Screen → PageHeader(eyebrow, title, ⓘ, actions) → N × Card(head: CardHeader(eyebrow, title,
//     ⓘ, aside Badge)) → SectionLabel → dl of StatRow/DetailRow → fine-print footer
// — thirty-three `<Card>`s and nine `PageHeader`s of it, boxes inside boxes five borders deep on
// one tap target. That is the Bootstrap-era "page with panels" template, and it is what the owner
// meant by *"old fashioned component structure."*
//
// A SHEET IS ONE SURFACE. Sections are separated by 24px of space and a heading — never
// by a box, never by a border, never by a header bar. §4.3 states the rule this enforces: "never a
// surface inside a surface". `Tile` and `Row` are the one level of nesting allowed, and they sit
// ON the sheet rather than in a card on it.
//
// ── THE TITLE IS IN THE TOP BAR, AND NOTHING PINS (2026-12-03, "the port is a place") ─────────────────────────────────────
// The title once started large in the page and PINNED small on scroll: a bar that appeared, changed size and rode the scroll,
// which broke the owner's law that nothing follows the scroll and nothing fixed changes shape
// (docs/design/ui-review-2026-12-03.md breach 5). The pin, its scroll handler, its measured spacer and its two skins are DELETED.
// Inside the shell the title is the screen's name in the TOP BAR (`BarPlace`: the one <h1>, in the name face), so the page's
// first line is content. The page keeps a head line only for the ONE trailing control, and that line goes up with the page.
// `ownTitle` keeps the title at the head of the page instead (the HQ's title is a control of its own, with a picture behind
// it), and so does a sheet outside the shell (the /ui gallery), where there is no bar. Either way it scrolls with the page.
//
// NO EYEBROW. The nine `ORDERS` / `ASSETS` / `HARBOUR` / `TRADE` / `RECORD` / `STANDINGS` /
// `REFERENCE` / `ACCOUNT` micro-designators are 31 of the 31 uppercase letter-spaced labels §2
// item 15 counts, and the strongest single "2008 dashboard" signal on the screen. The tab you are
// on is named in the nav; naming it twice is the document talking about itself.
//
// NO ⓘ ON A TITLE. §5's `Hint` budget: one per section, none on titles.

export function Sheet({
  title,
  trailing,
  layout = 'column',
  backdrop,
  ownTitle = false,
  children,
  className = '',
  ...rest
}: {
  /** The tab's name, in the player's words. One or two words. Inside the shell it is drawn in the TOP BAR. */
  title: ReactNode
  /** ONE control, on the title's line — a `Segmented`, a `Chip`, a `Button`. Never two.
   *  NOT YET (`null`) IS NOT NONE (`undefined`). Inside the shell the title is in the top bar, so this line exists only for
   *  the control: a screen whose control arrives with a read (Stats' "Updated", Rank's "Settled") passes `null` until it
   *  does, and the line holds its room, empty. With `undefined` there the line appeared a second after the page was drawn
   *  and pushed everything under it down (measured 2026-12-03: 26 px on a phone, 22 at 1,280; tests/stats.watchHold.spec.ts). */
  trailing?: ReactNode
  /** THE SHAPE OF THE SHEET (2026-11-02, owner row 267). `column` (the default) is the phone's plain column: the glass, padded to the gutter. `page` is the pattern the owner asked
   *  for — *"everything is on left, too packed"* — a centred container of at most 80 rem, MAIN | SIDE from 1,024 px
   *  (the side is the tray's column and carries the screen's second block; a tray slides over it), its blocks `Card`s,
   *  the title at 30 px, the page scrolling (never an inner scroll). Screens take it one at a time;
   *  screenLayout.ts "THE PAGE" is its law and Card.tsx its pieces. */
  layout?: 'column' | 'page'
  /** A PICTURE BEHIND THE PAGE'S TITLE (2026-11-23, the visual overhaul's slice 7: HQ's city skyline). `page` only: it fills the
   *  title's line, across the glass, under the title's words, and takes no room of its own. Decoration: the caller hands an `aria-hidden` drawing. */
  backdrop?: ReactNode
  /** THE TITLE STAYS AT THE HEAD OF THE PAGE (it is a control, or stands over a picture), and the top bar prints the tab's word.
   *  One caller: the HQ, until its screen is rebuilt as a place. */
  ownTitle?: boolean
  children: ReactNode
  className?: string
} & { 'data-testid'?: string }) {
  const inShell = useContext(BarPlaceContext) !== null
  const inBar = inShell && !ownTitle
  // THE PAGE'S ONE <h1> IS IN THE TOP BAR whenever there is a bar (this screen's name, or the tab's word): a title kept at the
  // head of the page inside the shell (`ownTitle`) is the heading under it. Outside the shell this is the <h1>.
  const Name = inShell ? 'h2' : 'h1'
  const page = layout === 'page'
  const head = !inBar || trailing !== undefined
  // the control's place; `null` holds one caption line of it
  const control =
    trailing === undefined ? null : (
      <div className={inBar ? 'ml-auto min-w-0' : 'shrink-0'}>{trailing ?? <span className="block text-t-caption" aria-hidden>{' '}</span>}</div>
    )
  const name = inBar ? null : (
    <Name className={`min-w-0 font-name font-bold ${page ? 'text-t-figure md:text-t-page' : 'text-t-title'}`} data-testid={inShell ? 'sheet-title' : 'page-title'}>
      <Clip>{title}</Clip>
    </Name>
  )

  return (
    <div className={`bv-scroll h-full overflow-y-auto ${page ? 'relative' : ''} ${className}`} data-sheet="" data-sheet-layout={page ? 'page' : undefined} {...rest}>
      {inBar && <BarPlace>{title}</BarPlace>}
      {head &&
        (page ? (
          <header data-testid="sheet-header" className="relative z-10">
            {backdrop !== undefined && (
              <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" data-sheet-backdrop="">
                {backdrop}
              </div>
            )}
            {/* flex-wrap (2026-11-23): a title too long to share its line with the trailing block keeps the whole line and the
                block drops under it, so a name is never squeezed out of its own heading */}
            <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 ${inBar ? 'pb-1 pt-3 lg:pt-4' : 'pb-3 pt-5 lg:pb-4 lg:pt-8'} ${pageColumnClass()}`}>
              {name}
              {control}
            </div>
          </header>
        ) : (
          <header data-testid="sheet-header" className="relative z-10 flex items-center justify-between gap-3 px-gutter pb-2 pt-3">
            {name}
            {control}
          </header>
        ))}
      {/* THE COLUMN is the glass, padded. THE PAGE (`layout="page"`) is the container of screenLayout.ts "THE PAGE":
          main | side, the side being the tray's own column. */}
      {page ? <div className={`${pageBodyClass()} ${head ? '' : 'pt-4 lg:pt-6'}`}>{children}</div> : <div className={`px-gutter pb-6 ${head ? '' : 'pt-3'}`}>{children}</div>}
    </div>
  )
}

/** A section of a sheet: 24px of air above it and a heading, and no BORDER of any kind.
 *  `heading` is optional — an unnamed section is the commonest kind, and a label nobody needs is
 *  §2 item 15 growing back.
 *
 *  THE HEADING IS A HEADING (2026-10-01, owner: "it is like a text game"). It was `t-label` in
 *  `ink-muted` — 14px grey, the same voice as a row's own label — so a section's name read as one
 *  more line of the list under it, and every sheet was a single column of same-weight text. It is
 *  now `t-body` at 600 in `ink`: below the sheet's `t-title`, above every row label, which is the
 *  three-step ladder §4.1 draws (title → section heading → row) and the screen did not show.
 *
 *  `surface` GROUPS A LIST OF ROWS ON ONE TONE STEP (same date, same complaint). Rows standing
 *  straight on the sea with only a hairline between them are what made History, Rank and Command
 *  read as a printout. §4.3 already names the answer — "separation is by tone step (`surface` on
 *  `bg`)" — so a section of ROWS may sit on one `surface` rectangle at the tile radius, padded to
 *  the gutter, its last hairline dropped. ROWS ONLY: a section holding `Tile`s must not ask for it,
 *  because a tile is itself `surface` and §4.3 forbids a surface inside a surface. It adds no
 *  vertical padding — a row brings its own — so a list moves nothing by being grouped. */
export function SheetSection({
  heading,
  trailing,
  surface = false,
  inline = false,
  children,
  className = '',
  ...rest
}: {
  heading?: ReactNode
  /** One control belonging to this section — a filter chip, a count. */
  trailing?: ReactNode
  /** Seat the section's rows on one `surface` panel. Rows only — never tiles (see above). */
  surface?: boolean
  /** THE SECTION IS ONE SMALL CONTROL (a switch of two or three words), so its heading and the control stand on ONE line, the control right behind
   *  the word, and drop under it only when the two do not fit (2026-11-02, the Profile at 320×640: Language and Appearance were 92 px each for a
   *  44-px control and a 24-px word — 80 px that pushed the sign-out card onto the rail). One caller now: Language (Appearance went with the light scheme, 2026-11-12). */
  inline?: boolean
  children: ReactNode
  className?: string
} & { 'data-testid'?: string }) {
  // IN A TRAY the panel steps up to `surface-2` (trayContext.ts): a tray is itself `surface`.
  const panel = useInTray() ? 'bg-surface-2' : 'bg-surface'
  return (
    <section className={`mt-4 first:mt-2 ${inline ? 'flex flex-wrap items-center gap-x-3 gap-y-2' : ''} ${className}`} {...rest}>
      {(heading !== undefined || trailing !== undefined) && (
        <div className={`${inline ? '' : 'mb-2'} flex min-h-8 items-center justify-between gap-3`}>
          {heading !== undefined && <h2 className="text-t-body font-semibold text-ink">{heading}</h2>}
          {trailing !== undefined && <div className="shrink-0">{trailing}</div>}
        </div>
      )}
      {surface ? <div className={`rounded-tile ${panel} px-4 [&>*:last-child]:border-b-0`}>{children}</div> : children}
    </section>
  )
}

/** SECTIONS SIDE BY SIDE (2026-10-25, owner rows 196 / 198: risers, fallers and most traded; best
 *  and worst day — "not in the same line"). A `SheetSection` brings its own top air (`mt-6`, and
 *  `mt-2` when it is the first child), which is right in a column and wrong in a row: three sections
 *  in a grid started at two heights, 16px apart, because only the first one was a first child. Each
 *  screen patched it its own way — a `mt-0 first:mt-0` that lost to the section's own class, a `div`
 *  around every section so each one was "first". This is the one place sections stand side by side:
 *  the group is spaced like one section, the gap between its members is the grid's, every member's
 *  own top margin is zeroed, and the headings start on one line at every width.
 *  tests/align.spec.ts measures it (PAIR). */
export function SectionColumns({
  count,
  className = '',
  children,
}: {
  /** How many stand side by side from the `lg` breakpoint; below it they stack. */
  count: 2 | 3
  className?: string
  children: ReactNode
}) {
  const cols = count === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
  return <div className={`mt-4 grid grid-cols-1 gap-4 first:mt-2 ${cols} [&>section]:mt-0! ${className}`}>{children}</div>
}
