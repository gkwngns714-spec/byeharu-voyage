// Design-system layout logic — pure (no React) so the width contract is testable and
// react-refresh keeps Sheet.tsx and Tray.tsx component-only.
//
// ONE SHAPE FOR A WIDE GLASS: THE PAGE below. (The "wide glass" it replaced — a 48-rem column with a 27.5-rem strip kept clear at
// its right for a tray, `sheetColumnClass`, the pair arithmetic and `trayDockWideClass` — was retired 2026-11-05, the last
// screen having moved to the page or off the Sheet.)

/** The one media query the wide glass turns on. `lg` in Tailwind's scale; `useWide()` mirrors it. */
export const WIDE_QUERY = '(min-width: 1024px)'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE SHELL — a bottom bar on a phone, a left rail from `lg` (2026-11-11, the remaster's S9)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner's remaster: *"change the UI … so that it is much more simpler, easy to handle"*, *"visually appealing too"*. The
// playtest at 1280: five cells spread along a 1,280-px footer read as a footer, not a control, and every page stood over it.
// From `lg` (WIDE_QUERY) the SAME NavBar stands as a RAIL down the window's left edge, RAIL_REM wide, and everything else — the
// status strip, the page, a tray, a slide-in panel, the arrival card, a detail page — stands on the glass to its right. Below
// `lg` the shell is exactly what it was: the strip on top, the page, the 56-px bar at the foot.
//
// Two variables carry it, set once (`pageVarsClass` for every route; the rail's width by the frame), so no screen and no tray spells the bar's height
// or the rail's width a second time:
//   --nav-h    what the bar takes off the glass's FOOT: 3.5 rem (56 px) on a phone, 0 from `lg` (the rail is at the side)
//   --bar-h    what the top bar takes off the glass's HEAD: 3.25 rem (52 px) under 640 px, where the purse stands over the date and a name may take two
//              lines; 2.25 rem (36 px) from `sm`, where the bar is one line. A phone on its side (844 × 390) is a `sm` glass: with the
//              52-px bar its chart was 282 px tall and the world view lost three harbours off its foot (tests/map.marks.spec.ts). (MEASURED 2026-12-03: at 44 px the Trade
//              desk's centre pane at 1,280 × 800 was 622 px and its one-line sales 668, 6 px over the 40-px slack of
//              tests/small.screens.spec.ts; at 36 the pane is 630)
//              (2026-12-03, the port's one bar; it was a 2-rem strip, written as `top-8` and `2rem` in four places)
//              Its one line is `--bar-row`; where the quest line is the bar's second line (a phone held upright, while the guided
//              first week runs: app/questLine.ts) the frame adds its 2.75 rem (44 px) to `--bar-h`, so every layer that stands under
//              the bar stands under both lines
//   --rail-w   what the rail takes off the glass's LEFT: 0 on a phone, RAIL_REM from `lg` — inside the shell's frame only
//              (`shellFrameClass`); a route outside the shell (the /ui gallery) has no rail and reads 0
// The NavBar stays AFTER the content in the DOM (a phone's reading order, and the order every spec walks) and is drawn first
// from `lg` (`railSlotClass`'s `lg:order-first`): one rendering, two places, decided here. AppShell and the HQ (which stands
// outside AppShell for its own clock and world beat) both draw this frame through ONE component, src/app/ShellFrame.tsx.

/** The rail's width from `lg`, in rem: 6 rem = 96 px (a 22-px icon over a 13-px word, with air). */
export const RAIL_REM = 6

/** The shell's root: one column on a phone (strip · page · bar), a row from `lg` (rail | strip over page). */
export function shellFrameClass(questRow = false): string {
  // 6rem = RAIL_REM: the rail's width exists only inside the frame that draws the rail (pageVarsClass sets 0 for every route)
  // 2.75rem = the quest line's row (app/QuestBar.tsx, h-11)
  return `flex h-[100dvh] flex-col overflow-hidden lg:flex-row lg:[--rail-w:6rem] ${questRow ? '[--bar-h:calc(var(--bar-row)+2.75rem)]' : ''}`
}

/** The column beside the rail: the status strip over the page. It takes what the rail leaves. */
export function shellColumnClass(): string {
  return 'flex min-h-0 min-w-0 flex-1 flex-col'
}

/** The nav's slot: the foot of the column on a phone; the window's left edge, full height, from `lg` — on the detail page's
 *  layer (z-50) and later in the DOM, so the rail stays pressable while a detail page is open. */
export function railSlotClass(): string {
  // 6rem = RAIL_REM (the width is `--rail-w`, set in pageVarsClass)
  return 'shrink-0 lg:z-50 lg:order-first lg:w-[var(--rail-w)]'
}

/** THE GLASS BESIDE THE RAIL: a fixed layer across the window on a phone, across all but the rail from `lg`. The detail page and
 *  the arrival card stand on it, so neither covers the rail nor centres on the window's middle instead of the page's. */
export function glassBesideRailClass(): string {
  return 'fixed inset-x-0 lg:left-[var(--rail-w)]'
}

/** A LINE SAID OVER THE GLASS (the trade's toast, the job's line): centred on the glass beside the rail, UNDER THE TOP BAR, taking no
 *  press. `--bar-h` is the whole bar, the quest line's row with it, so the line covers nothing the bar says: at `top-10` it stood
 *  over the quest line on a phone for its three seconds (2026-12-18). ONE place for every such line, on every screen and glass. */
export function floatLineWrapClass(): string {
  return `pointer-events-none ${glassBesideRailClass()} top-[calc(var(--bar-h)+0.5rem)] flex justify-center px-4`
}

/** The Menu's tray, anchored to the nav: on a phone it stands on the bar's top edge across the glass (as it always has); from
 *  `lg` it stands beside the rail, `--page-side` wide, on the window's bottom edge — flush with the rail and the glass's foot. */
export function navTrayAnchorClass(): string {
  return 'absolute inset-x-0 bottom-full z-20 lg:inset-x-auto lg:bottom-0 lg:left-full lg:w-[var(--page-side)]'
}

/** The tap-away plane under an open Menu tray: the glass above the bar on a phone, the glass beside the rail from `lg` — never
 *  over the nav itself, so the cell that opened the tray still shuts it. */
export function navTapAwayClass(): string {
  return 'absolute inset-x-0 bottom-full h-screen lg:fixed lg:inset-y-0 lg:left-[var(--rail-w)] lg:right-0 lg:h-auto'
}

/** The Menu tray's ceiling: the glass under the status strip (2 rem) and above the bar (`--nav-h`), less the bar's 1-px edge. */
export const NAV_TRAY_CEILING = 'calc(100dvh - var(--bar-h) - var(--nav-h) - 1px)'

/** A DETAIL PAGE's column (a fleet's page, the yard's, the inn's): its header and its body stand in one centred column at most
 *  DETAIL_REM wide, so a three-section page reads as one block in the middle of a laptop, not three islands across it. */
export const DETAIL_REM = 64
export function detailColumnClass(): string {
  // 64rem = DETAIL_REM (1,024 px)
  return 'mx-auto w-full max-w-[64rem]'
}

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE PAGE — main and side on the whole glass (2026-11-02, owner row 267)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// *"i want you to redesign the looks of the game. for example stats, it looks so wrong. The past was better.
// right now everything is on left, too packed. this was a mistake."* The wide glass before it reserved the right
// 27.5 rem of every sheet for a tray that is shut almost always, and the unfold slice packed what was left.
// docs/dev-log/2026-11-02-design-past-vs-now.md measured why the past (before #413) felt better: it DOCKED real
// content in that tray column (the Stats Overview's Money log at x=908..1324) and set its figures at 24 and 34 px.
//
// THE PAGE is the shape every screen takes in its turn (Stats first; docs/dev-log/2026-11-02-stats-design.md has the
// measured numbers and what the next screen copies). It is `Sheet layout="page"`; a screen that is not a Sheet
// (the Command desk, the map) docks its trays on the same page-level variables.
//
//   container   centred, the content at most PAGE_REM (80 rem = 1,280 px); side margins 16 px (phone), 24 (768),
//               32 (1,024), 40 (1,280), and past 1,360 px centred — 80 px each side at 1,440
//   gutter      12 px (phone), 16 (768), 20 (1,024), 24 (1,280): between cards, and between main and side
//   split       from `lg` (1,024) the page is MAIN | SIDE: the side column is exactly the tray's width — 352 px at
//               1,024, 384 at 1,280, 416 (26 rem) from 1,440 — so main is 584 · 792 · 840. Below `lg` the page is
//               one column and the side stacks with main (a screen says whether it stands first or last)
//   side        THE TRAY COLUMN, AND IT IS USED: closed, it carries the screen's second block (Overview: the Money
//               log; Markets: the day's figures and the movers); a tray opened from a row slides OVER it — the same x,
//               the same width (`trayDockPageClass`, which reads the same `--page-side` the split does) — so nothing
//               under it moves and the page never has an empty band at its right
//
// The literal strings are for Tailwind's scanner (it cannot see a class built from a number); the numbers they encode
// are stated once, here, and tests/wide.layout.spec.ts parses them.

/** The page's content, at its widest, in rem. 80 rem = 1,280 px. */
export const PAGE_REM = 80
/** The side column at `lg`, `xl` and from 90 rem (1,440), in rem: 22 = 352 px, 24 = 384, 26 = 416 (the tray's width). */
export const SIDE_REM = { lg: 22, xl: 24, wide: 26 } as const

/** THE GUTTER: 12 · 16 · 20 · 24 px at phone · 768 · 1,024 · 1,280. */
export const PAGE_GAP = 'gap-3 md:gap-4 lg:gap-5 xl:gap-6'

/** THE ONE SCROLLING REGION of a titled surface: the Tray's body and the phone desk's. It fills what the title leaves and scrolls itself. */
export const scrollRegionClass = 'bv-scroll min-h-0 flex-1 overflow-y-auto px-gutter pb-2'

/** The page's two custom properties, set ONCE for the whole app (App.tsx) and read by BOTH the split and the docked tray, so the tray's
 *  x and width cannot drift from the side column's: `--page-pad` is the margin at each glass, `--page-side` the side. */
export function pageVarsClass(): string {
  // pad: 1rem = 16 · md 1.5rem = 24 · lg 2rem = 32 · xl 2.5rem = 40. side: 22rem · xl 24rem · 90rem (1,440) 26rem = SIDE_REM
  // the shell (THE SHELL above): the bar's 3.5 rem at the foot on a phone and none from `lg`; NO rail here — a route outside the
  // shell (the /ui gallery) has none, so its tray stands where the page's side column is. The shell's frame sets the rail's width.
  return '[--page-pad:1rem] md:[--page-pad:1.5rem] lg:[--page-pad:2rem] xl:[--page-pad:2.5rem] [--page-side:22rem] xl:[--page-side:24rem] min-[90rem]:[--page-side:26rem] [--nav-h:3.5rem] lg:[--nav-h:0rem] [--rail-w:0rem] [--bar-row:3.25rem] sm:[--bar-row:2.25rem] [--bar-h:var(--bar-row)]'
}

/** The page container: centred, content at most PAGE_REM, margins 16 · 24 · 32 · 40 (`--page-pad`). */
export function pageColumnClass(): string {
  // 85rem = PAGE_REM + 2 × the widest margin (2.5rem): the margin is part of the box, the 80 rem is not
  return 'mx-auto w-full max-w-[85rem] px-4 md:px-6 lg:px-8 xl:px-10'
}

/** The page's body under its title: the container, a column of its blocks one gutter apart, air under the last. */
export function pageBodyClass(): string {
  return `${pageColumnClass()} ${PAGE_GAP} flex flex-col pb-8 pt-2 lg:pb-12`
}

/** MAIN | SIDE from `lg`: one column below it. The side is `--page-side` wide (the tray's width). */
export function pageSplitClass(): string {
  return `grid grid-cols-1 ${PAGE_GAP} lg:grid-cols-[minmax(0,1fr)_var(--page-side)] lg:items-start`
}

/** THREE COLUMNS ACROSS from `lg`: one column below it (the HQ's Production: storage, cargo, recipes). */
export function pageThreeClass(): string {
  return `grid grid-cols-1 ${PAGE_GAP} lg:grid-cols-3 lg:items-start`
}

/** The docked Tray over a PAGE, from `lg`: the side column's own x and width, from under the status strip (top-8) down to the
 *  window's bottom edge (from `lg` the nav is a rail at the side, THE SHELL above), rounded at its top. Its right edge is the
 *  page's right margin — `max(--page-pad, (glass − rail)/2 − PAGE_REM/2)` from the glass's right, the page being centred on what
 *  the rail leaves — and its width is `--page-side`. */
export function trayDockPageClass(): string {
  // 40rem = PAGE_REM / 2
  return 'lg:inset-auto lg:top-[var(--bar-h)] lg:bottom-0 lg:right-[max(var(--page-pad),calc(50%-var(--rail-w)/2-40rem))] lg:w-[var(--page-side)] lg:h-auto'
}

/** THE SLIDE-IN PANEL (owner, 2026-10-15: *"when i click location or a ship, i don't want a
 *  page to pop up randomly. instead i want the page to slide on the right side, and show info"*).
 *  Pinned to the glass's right edge, between the top bar (top-8) and the bar (`--nav-h`; the window's foot from `lg`), and it
 *  slides in (index.css `bv-slide-in-right`). `Tray mode="side"` is its one user: the map's panel,
 *  and since 2026-11-08 the HQ's Investors drawer (row 247, *"a list slides to the right where you
 *  can close"*; the drive audit's D2/D3: the page dock above neither slides nor reaches the edge).
 *
 *  ── NARROW: THE PANEL IS THE GLASS (2026-10-16) ──────────────────────────────────────────────
 *  From `lg` (WIDE_QUERY, the one breakpoint this file turns on) it is `--page-side` × 1.5
 *  wide and the chart's corner chrome steps left to stand beside it (`chromeAsideSideTrayClass`).
 *  Below `lg` there is no room for a panel AND a usable chart beside it: at 390 px the old 92vw
 *  panel left the corner chrome a 31 px strip, and the fleets list rendered invisible inside it.
 *  So below `lg` the panel covers the whole width, over the map, with its ✕ at the top right, and
 *  the chrome underneath keeps its full width — closing the panel gives the corners back intact,
 *  never squeezed. The same break `traySideNextClass` already used for "no room for two". */
export function traySideEdgeClass(): string {
  // 39rem = 1.5 × the tray width (owner, 2026-10-15: "give more room, about 50% more")
  // 2026-11-04 (Map redesign, row 267): from `lg` it is `--page-side` wide (the Map's root sets the page vars, `pageVarsClass`).
  // 2026-11-05 (owner: "slide from the edge of the page"): its right edge is the WINDOW's edge (`right-0`, fixed), not the page's
  // right margin — that margin (up to 80 px at 1,440) was the gap. Rounded on the left only. Below `lg` it is the glass, as it was.
  return 'fixed top-[var(--bar-h)] bottom-[var(--nav-h)] right-0 w-full lg:w-[var(--page-side)] lg:rounded-l-sheet bv-slide-in-right'
}

/** THE SEND TRAY OVER THE LIVE MAP (UX plan 2026-12-15 §3: "bottom on a phone, at the side on wide"). On a phone it stands on the bar and
 *  takes under half the glass, so the chart above it is still seen and tapped; on a phone held sideways it is the right half. From `lg`
 *  it is the side panel's own place and width. ITS HEIGHT NEVER FOLLOWS WHAT IT HOLDS: its list scrolls inside, its foot stays put. */
export function trayOverMapClass(): string {
  return [
    'fixed inset-x-0 bottom-[var(--nav-h)] h-[46dvh] min-h-[19rem] max-lg:landscape:top-[var(--bar-h)] max-lg:landscape:left-1/2 max-lg:landscape:h-auto max-lg:landscape:min-h-0',
    'lg:left-auto lg:right-0 lg:top-[var(--bar-h)] lg:h-auto lg:min-h-0 lg:w-[var(--page-side)] lg:rounded-l-sheet bv-slide-in-right',
  ].join(' ')
}

/** A TAPPED PLACE'S SHORT STRIP over the map: its name and its one press, on the bar on a phone and at the foot of the side from `lg`. It
 *  slides in from the window's edge, as every panel of the map does (owner, 2026-11-05). */
export function trayStripClass(): string {
  return 'fixed inset-x-0 bottom-[var(--nav-h)] lg:left-auto lg:right-0 lg:w-[var(--page-side)] lg:rounded-l-sheet bv-slide-in-right'
}

/** THE SECOND PANEL, SLID OUT FROM THE FIRST (owner, 2026-10-15: *"i want it to show by sliding
 *  further, a new slide from the sliding panel"*): a ship opened from a fleet's or a merchant's
 *  panel stands to that panel's LEFT, `--page-side` wide, one layer below it so it comes out
 *  from under its edge. Below `lg` there is no room for two side by side, so it covers the first
 *  — the whole width, as the first does there (`traySideEdgeClass`). */
export function traySideNextClass(): string {
  // 39rem = traySideEdgeClass's width · `--page-side`
  // 2026-11-04: from `lg` its right edge is the first panel's left edge — the window's edge + `--page-side` + a 1-rem gap.
  return 'fixed top-[var(--bar-h)] bottom-[var(--nav-h)] right-0 w-full lg:right-[calc(var(--page-side)+1rem)] lg:w-[var(--page-side)] bv-slide-in-right lg:bv-slide-out-left'
}

/** The chart's corner chrome beside that panel — its right edge where the panel's left edge is.
 *  Only from `lg`: below it the panel covers the glass (`traySideEdgeClass`) and the chrome stays
 *  full width underneath rather than being squeezed into nothing. */
export function chromeAsideSideTrayClass(): string {
  // 39rem, as traySideEdgeClass · 65rem = 39rem + the second panel's 26rem (traySideNextClass),
  // while one stands — read off the page, since the second panel is opened inside the first.
  // 2026-11-04: the panel's left edge = `--page-side` + 1 rem from the window's edge (a second panel: + `--page-side` + 1 rem more).
  return 'lg:right-[calc(var(--page-side)+1rem)] lg:[body:has([data-testid=map-ship-panel])_&]:right-[calc(2*var(--page-side)+2rem)]'
}

/** THE TOP BAR'S FACE (2026-12-03): the night, a brass hairline under it, the bar's own height. One shape on every tab (app/TopBar.tsx). */
export const TOP_BAR_CLASS = 'flex h-[var(--bar-h)] shrink-0 flex-col border-b border-hairline bg-night'
/** Its first line: the place, the date, the purse, the search. */
export const TOP_BAR_ROW_CLASS = 'flex min-h-0 flex-1 items-center gap-3 px-gutter'
