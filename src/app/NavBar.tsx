import { useMemo, useState, type CSSProperties } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Hairline, MenuTile, NAV_TRAY_CEILING, Nav, TapAway, Tray, navTrayAnchorClass, useBackLayer, useWide, type NavItem, type TrayDetent } from '../components/ui'
import { litRoute, navCells, navWord, routeOfHref, tabHref, type LitSwitches, type ServedSwitch } from './navTabs'
import { useT, useLocale } from '../lib/i18n'
import { useWorld } from '../live/worldStore'
import { useNeeds } from '../live/useNeeds'
import { needCounts, type NeedTab } from '../domain/needs'
import { CARGO_TAB, landOnTab, takeGo } from './needGo'
import { useShellKeys } from './shellKeys'
import { QuestsPress } from './QuestsPress'
import { SignOutPress } from './SignOutPress'

// THE ONE navigation. Extracted from AppShell so it can be RENDERED AND MEASURED on its own at a
// phone viewport without booting the shell — a number in a comment is not a measurement, and
// `tests/nav.geometry.spec.ts` is where the bar's geometry is proved rather than asserted.
//
// ── SIX CELLS, NINE DESTINATIONS ────────────────────────────────────────────────────────────────
// The bar draws `NAV_CELLS`, not `NAV_TABS`. Four of the nine destinations are folded into ONE cell
// (see navTabs.ts for which four and why that grouping is the information architecture rather than
// an arithmetic split), because nine cells in one row at 390px is 43px each — under the reach floor
// — and the alternative the owner ruled out was a second row. Both lists come from the SAME table:
// `NAV_CELLS` is derived from it, so a tab cannot appear in the bar and in a group, or in neither.
//
// ── WHAT STEP 3 CHANGED, AND WHAT IT DID NOT ────────────────────────────────────────────────────
// docs/UI_DIRECTION.md §6: "the Nav keeps six cells; labels drop uppercase; Cabin opens a `Tray`
// of four rows." So this file is now COMPOSITION and routing and nothing else:
//   · the cell — a 22px icon over a 12px sentence-case label, no mono, no letter-spacing, no
//     `uppercase tracking-wider` — is the `Nav` primitive's, drawn once and never re-spelt here
//   · the revealed panel — which was 25 lines of hand-placed `absolute … bottom-full` markup with
//     its own border, its own surface and its own grid class — is a `Tray` (a grid of tiles since 2026-11-23), one per member
// The routing, the group table and the open/shut fact stay here, which is where they belong.
//
// ── A GROUP REVEALS. IT DOES NOT REPLACE THE BAR ────────────────────────────────────────────────
// The owner's rule, said four times and built backwards twice:
//
//   "Pressing a control SELECTS. It never collapses, re-flows, replaces or destroys the surface it
//    was pressed on, and nothing docks and follows the scroll."
//
// The tray is therefore ANCHORED ABOVE THE BAR and out of flow: not one cell moves, the bar's own
// box does not change height, the screen behind is overlaid rather than pushed — and the Cabin
// cell stays pressable, so the press that opened it also shuts it. `nav.geometry.spec.ts` compares
// every cell rectangle before and after the press and requires them identical to the pixel.
//
// That is also why the tray is `mode="inline"` inside an out-of-flow wrapper rather than
// `mode="docked"`: a docked tray is `fixed` to the bottom edge of the glass, which is exactly
// where this bar already is, so it would cover the control it was opened from. Both modes keep the
// owner's rule; only one of them leaves the rail reachable underneath.

/** The Menu's rows want the working detent, not the peek. `peek` is 104px — one row plus a reach
 *  floor — which is the right answer to "what did I just tap?" and the wrong one to "here are the
 *  places you keep in the cabin". The ladder still lets a drag take it anywhere. */
const CABIN_DETENT: TrayDetent = 'half'

// ── THE MENU STANDS AS TALL AS ITS ROWS, AT LEAST (2026-11-02, the layout sweep, row 11) ───────────
// `half` is half the glass, and the Menu has SIX members: six 52-px rows under the 52-px handle row
// and the 34-px title is 406 px (the Tray's own chrome: its `pt-2` + `h-11` handle row, its `t-title`
// head with `pb-2`, the `pb-2` under its scroll). Half of 844 is 422 and held them; half of 800 is
// 400 (6 px of scroll under the last row) and half of 640 is 320 (the body 234 px: "You" cut, "Profile"
// behind an 86-px scroll). `half` was chosen when the Menu had four.
//
// The Tray has no stop that is "as tall as its rows" (Tray.tsx `HEIGHT`: peek · half · full), so the
// floor is this caller's, said once here and in nobody else's file: `min-height` beats the Tray's
// `height`, so the tray is `half` wherever `half` is enough and its rows' height wherever it is not.
// The rows are counted from the table (`--cabin-floor` on the wrapper below carries the member
// count), never typed. The floor is `min()`ed with the glass between the status strip (`top-8`) and
// the bar (`--nav-h` and its 1-px edge — screenLayout.ts `NAV_TRAY_CEILING`), so a glass too short
// for six rows lifts nothing off the top and falls back to the inner scroll it always had. It applies
// at `half` only: a drag down to `peek` must still be a peek.
const CABIN_FLOOR = 'min-h-[var(--cabin-floor)]'

/** The Menu grid's tiles to a line, and one line's height with the gap under it (a 5.5-rem tile and the 0.5-rem gap). */
const CABIN_COLS = 3
const CABIN_LINE_REM = 6
/** The foot under the tiles: the hairline's 0.75-rem gap, its 0.75-rem air, then TWO lines of 2.75-rem presses with 0.5 rem between
 *  (the quests flag of 0571, then Log out of row 409 on a line of its own: side by side they wrapped Cancel and Confirm out of the tray at 320 px). */
const CABIN_FOOT_REM = 7.5

/** `--cabin-floor` for a tray of `members` tiles: its lines of tiles (the last line's gap stands for the grid's 0.25-rem top), the
 *  Log out line under them, plus the Tray's 5.875rem of chrome (3.25 handle row + 2.125 head + 0.5 foot), capped at the free glass. */
const cabinFloor = (members: number) =>
  ({
    '--cabin-floor': `min(calc(${Math.ceil(members / CABIN_COLS) * CABIN_LINE_REM + CABIN_FOOT_REM}rem + 5.875rem), ${NAV_TRAY_CEILING})`,
  }) as CSSProperties

export function NavBar() {
  const t = useT()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  // AN OPEN TRAY BELONGS TO THE ROUTE IT WAS OPENED ON. Arriving somewhere closes it: it revealed
  // a choice and the choice was made. That is stored as a fact — which group, opened from where —
  // rather than synchronised by an effect that resets state after the route has already changed.
  // (`react-hooks/set-state-in-effect` forbids the effect spelling, and it is right to: the effect
  // renders the stale tray once, then renders again to remove it.) Pressing the member you are
  // ALREADY on does not change the pathname, so those rows close it explicitly too.
  //
  // "THE ROUTE IT WAS OPENED ON" IS THE ROUTE THE ADDRESS IS ON, TOO (2026-12-06, the intermittent red of nav.geometry.spec.ts's
  // shell test, tests/nav.menuPendingRoute.spec.ts). The router moves `useLocation()` inside a React transition (react-router's
  // BrowserRouter wraps every location change in `startTransition`): a tile pressed sets the address at once, but `pathname`
  // keeps the old route until the new screen is ready to draw — the Codex's 629 rows, a script still on the wire, a slow phone.
  // A Menu opened in that gap was stored on the OLD route, and when the new screen landed the tray decided it belonged elsewhere
  // and shut under the finger. So an open tray holds both: the route on the glass and the route in the address bar. Arriving
  // anywhere else still closes it.
  const [opened, setOpened] = useState<{ on: readonly string[]; group: string; detent: TrayDetent } | null>(null)
  const open = opened && opened.on.includes(pathname) ? opened : null
  const openGroup = open?.group ?? null
  const trayDetent = open?.detent ?? CABIN_DETENT
  const closeGroup = () => setOpened(null)
  /** Where a tray opened now stands: the route drawn, and the one the address has already moved to (read at the press, not in render). */
  const openedOn = () => [pathname, routeOfHref(window.location.pathname)]

  // THE OPEN MENU IS A LAYER (components/ui/useBackLayer.ts; 2026-12-03, the review of the port's shell: with the Menu open the
  // browser's back LEFT THE SCREEN, and the Menu went with it). Open, it holds one step of the history: the browser's back, a
  // phone's back gesture and Escape close it and the screen under it stays. Its own closes (the Menu cell pressed again, a tap
  // outside, its ✕, the tile or the cell of the screen you are on) take that same step (`back`), so nothing is left in the history to undo.
  // A tile that goes somewhere else replaces the step with the new screen's (useBackLayer.ts `arm`).
  const back = useBackLayer(closeGroup, openGroup !== null)

  // THE BAR'S CELLS OR THE RAIL'S (navTabs.ts `navCells`): from `lg` You and Stats are their own cells on the rail
  // and leave the Menu; on a phone the bar keeps its five and they stay in it. One table, read for this glass.
  // 0455: a tab behind a served switch (the Land: `land_enabled`) is on the bar only while the world serves it true.
  const landLit = useWorld((s) => s.snapshot?.config.land_enabled === true)
  const lit = useMemo<LitSwitches>(() => new Set<ServedSwitch>(landLit ? ['land_enabled'] : []), [landLit])
  const cells = navCells(useWide(), lit)

  // WHAT NEEDS HER, ON THE TABS (owner row 406, Leg 5: "badges on tabs: only what can be acted on now, cleared when done, the press
  // lands on the thing"). THE ONE READ (world.needs_me, 0567; live/useNeeds.ts asks it, never on the beat), counted a tab by the one
  // table (domain/needs): a figure on the tab's glyph, out of the flow, so a badge that comes or goes moves no cell. A tab inside the
  // Menu badges its tile and the Menu cell (the sum of its members). This is also the Land's dot (a collect waiting), wherever the
  // Land stands: its own cell, or a tile of the Menu.
  const needs = useNeeds((s) => s.items)
  const waiting = useMemo(() => needCounts(needs, CARGO_TAB), [needs])
  const countOf = (to: string) => waiting[to as NeedTab] ?? 0
  const badgeOf = (n: number) => (n > 0 ? { badge: t('needs.badge', { n, count: n }), count: n } : {})

  const cell = cells.find((c) => c.kind === 'group' && c.id === openGroup)
  const openMembers = cell?.kind === 'group' ? cell : null

  // THE LIT CELL ANSWERS "WHERE AM I", and an open tray is not an answer to that. A group cell is
  // lit while you are STANDING ON one of its members — it keeps its own name in every state, since
  // a cell whose word changes with the route is not a name, and the screen prints its own title.
  // A switched-off tab whose route still stands lights the cell it lives under (navTabs `litRoute`: the Office HQ, the Account You).
  const at = litRoute(pathname)
  const here = cells.find((c) => (c.kind === 'tab' ? c.to === at : c.members.some((m) => m.to === at)))
  const currentId = here === undefined ? undefined : here.kind === 'tab' ? here.to : here.id

  // A TAB'S CELL ID IS ITS ROUTE, which is what lets `onNavigate` hand back an item and this file
  // route on it without translating an href back into a path.
  // A tab is named in navTabs.ts in English; its word on screen is the shell dictionary's.
  const locale = useLocale()
  // THE WORD COMES FROM THE TABLE (navTabs.ts `navWord`), never a second spelling here.
  const word = (label: string) => navWord(locale, label)
  const items: NavItem[] = cells.map((c) =>
    c.kind === 'tab'
      ? { id: c.to, label: word(c.label), icon: c.icon, href: tabHref(c.to), ...badgeOf(countOf(c.to)) }
      : { id: c.id, label: word(c.label), icon: c.icon, ...badgeOf(c.members.reduce((n, m) => n + countOf(m.to), 0)) },
  )

  /** One spelling of "go there, and shut the tray on the way out" — for the cells and the Menu's
   *  rows alike. The anchors keep their real hrefs; this is only what answers a plain left-click. */
  const go = (to: string) => {
    // the screen you are on, with the Menu open: the Menu shuts by its own step back, and no second entry of this screen is pushed
    if (openGroup !== null && to === pathname) {
      back()
      return
    }
    closeGroup()
    // A BADGED TAB LANDS ON THE THING: the first thing waiting behind it is taken in hand or brought onto the glass (needGo.ts)
    const land = landOnTab(needs, to)
    if (land) takeGo(land, pathname, navigate)
    else navigate(to)
  }

  /** A group's cell pressed: its tray opens, or shuts when it is the one open. */
  const pressGroup = (id: string) => {
    if (openGroup === id) back()
    else setOpened({ on: openedOn(), group: id, detent: CABIN_DETENT })
  }
  // THE KEYS (shellKeys.ts): 1 to 6 press the first six cells as they stand here, a tab or the Menu alike
  useShellKeys((i) => {
    const c = cells[i]
    if (c === undefined) return
    if (c.kind === 'tab') go(c.to)
    else pressGroup(c.id)
  })

  return (
    <div data-testid="app-nav" className="relative shrink-0 lg:h-full">
      {openMembers && (
        <>
          {/* Tap anywhere else to dismiss (TapAway: the one recipe, shared with the City page's rail). */}
          <TapAway label={t('shell.closeGroup', { name: word(openMembers.label) })} onClick={back} />
          {/* ON THE BAR'S TOP EDGE on a phone; BESIDE THE RAIL, on the window's foot, from `lg` (screenLayout.ts THE SHELL). */}
          <div className={navTrayAnchorClass()} style={cabinFloor(openMembers.members.length)}>
            <Tray
              data-testid="nav-group-panel"
              mode="inline"
              detent={trayDetent}
              className={trayDetent === 'half' ? CABIN_FLOOR : ''}
              onDetentChange={(next) => {
                if (next === 'closed') back()
                else setOpened((was) => was && { ...was, detent: next })
              }}
              title={word(openMembers.label)}
            >
              {/* THE MENU IS A GRID OF PLACES (2026-11-23, docs/design/visual-overhaul-2026-11-23.md, slice 1): three tiles to a
                  line, each its own glyph on a disc over a one-word name, the way a game's menu lays out its screens. Each stays
                  an `<a href>` the router answers on a plain click, as the rows were. */}
              <div className="grid grid-cols-3 gap-2 pt-1" data-testid="nav-group-grid">
                {openMembers.members.map((m) => {
                  const here = m.to === pathname
                  return (
                    <MenuTile
                      key={m.to}
                      href={tabHref(m.to)}
                      icon={m.icon}
                      label={word(m.label)}
                      here={here}
                      {...badgeOf(countOf(m.to))}
                      onClick={(e) => {
                        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                        e.preventDefault()
                        go(m.to)
                      }}
                    />
                  )
                })}
              </div>
              {/* LOG OUT, UNDER THE PLACES (owner row 409, 2026-12-08: "i want a log out button on menu too"). The SAME press as
                  Profile's (SignOutPress.tsx): one condition, one confirm step, one way out to the sign-in page. */}
              <Hairline className="mt-3" />
              <div className="flex flex-col items-end gap-2 pt-3" data-testid="nav-menu-account">
                {/* the guided first week's one flag (0571): hide the quests, or bring them back */}
                <QuestsPress />
                <SignOutPress testid="menu-sign-out" />
              </div>
            </Tray>
          </div>
        </>
      )}

      {/* THE BAR. Rendered identically whether the tray is open or shut — this markup reads
          `openGroup` for the chevron's direction and for `aria-expanded`, and for nothing else. */}
      <Nav
        data-testid="nav-bar"
        items={items}
        current={currentId}
        openGroup={openGroup ?? undefined}
        onGroup={pressGroup}
        onNavigate={(item) => go(item.id)}
      />
    </div>
  )
}
