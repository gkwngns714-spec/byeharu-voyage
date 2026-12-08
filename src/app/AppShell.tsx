import { useEffect, useMemo, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useKeptScroll } from './keptScroll'
import { ShellStateContext } from './shellState'
import { ShellFrame } from './ShellFrame'
import { RebuildNotice } from './RebuildNotice'
import { ArrivalCard } from './ArrivalCard'
import { LevelUpCard } from './LevelUpCard'
import { MasteryToast } from '../live/MasteryUp'
import { WelcomeCard } from './WelcomeCard'
import { RouteSheet } from './RouteSheet'
import { PricesPanel } from '../live/prices/PricesPanel'
import { AwayCard } from './AwayCard'
import { JobLine } from './JobLine'
import { NeedsWatch } from './NeedsWatch'
import { LaunchOffer } from './LaunchOffer'
import { SignTheBook } from '../features/found/SignTheBook'
import { useWorld } from '../live/worldStore'
import { readIntervalMs } from '../domain/readClock'
import { serverNow } from '../lib/serverClock'
import { useGoTo } from '../chart'
import { useLocale } from '../lib/i18n'

// THE PERSISTENT SHELL: a slim header, the tab content, and the ONE tab bar. Mounted once for the
// whole authenticated app; the shared data layer (see shellState.ts) mounts HERE and nowhere else.

/** THE READ CADENCE lives in src/app/readClock.ts now — one authority for "how often the world is
 *  read", shared with the resource cache's default lifetime (worldStore.readEveryMs). The rule is
 *  unchanged: the served clock decides it. */

export function AppShell() {
  // THE LANGUAGE (src/lib/i18n): read here so a switch re-renders the whole tree in place — no
  // reload, no remount; a screen's own `useT()` then hands it the new words.
  useLocale()
  // THE ONE CLOCK (shellState.ts explains why it is here and not in the countdowns themselves).
  // One second is the coarsest tick that still lets a "12s" readout look alive.
  // On the SERVER's time (lib/serverClock.ts), so every player's clock and countdowns agree.
  const [nowMs, setNowMs] = useState(() => serverNow())
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(serverNow()), 1000)
    return () => window.clearInterval(id)
  }, [])

  // THE WORLD OPENS HERE, ONCE, and reaches every tab through the store. That is shellState.ts's
  // own rule — "shared server state is polled ONCE, in AppShell; a tab never mounts its own
  // poller" — applied to the real chain instead of to a stand-in.
  useEffect(() => {
    void useWorld.getState().open()
  }, [])

  // GO TO (src/chart/goTo.ts): a place named on any tab brings the Map tab up — the one navigator
  // the request uses, registered here because this is the shell, inside the router.
  const navigate = useNavigate()
  // each tab's page keeps its place while she is on another (keptScroll.ts)
  // (the element itself, in state: the shell draws its <main> only once the world is open, and the memory starts with it)
  const [main, setMain] = useState<HTMLElement | null>(null)
  const { pathname, search } = useLocation()
  useKeptScroll(main, pathname, search !== '')
  useEffect(() => {
    useGoTo.setState({ openMap: () => navigate('/map') })
    return () => useGoTo.setState({ openMap: null })
  }, [navigate])

  // The cadence follows the SERVED clock, so it is right for whatever the world's compression is —
  // and it re-arms if that knob ever changes under a running tab. The shell's own dedupe on the
  // read flag lives HERE (tests/flicker.spec.ts: only the shell and the store may read it); the
  // City page, which stands outside this shell, arms the same beat through worldStore's
  // `useWorldBeat` (the store's `beat()` carries the same guard).
  const compression = useWorld((w) => w.snapshot?.config.time_compression)
  useEffect(() => {
    const every = readIntervalMs(compression)
    // THE BEAT IS ALSO THE CACHE'S DEFAULT LIFETIME: a served read is kept for exactly one beat,
    // so a remount inside it downloads nothing and the beat's own read still refreshes the world.
    useWorld.setState({ readEveryMs: every })
    const id = window.setInterval(() => {
      const world = useWorld.getState()
      // Only when the world is up, and never on top of a read already in flight: a second read
      // would settle the same voyages twice for nothing and race the first one's answer.
      if (world.phase === 'ready' && !world.reading) void world.refresh()
    }, every)
    return () => window.clearInterval(id)
  }, [compression])

  // A tab regaining focus is a player coming back, and coming back is exactly the moment the
  // ledger should have moved. Reading here is what makes "it moved while I was away" true.
  useEffect(() => {
    const onVisible = () => {
      const world = useWorld.getState()
      if (document.visibilityState === 'visible' && world.phase === 'ready' && !world.reading) {
        void world.refresh()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  // The register gate's two inputs, selected as PRIMITIVES and not as one object: a selector
  // returning `{phase, fleets}` builds a fresh object every render, and zustand compares with
  // Object.is — so it would re-render the whole shell on every market fetch, which is the opposite
  // of what selecting is for.
  const worldPhase = useWorld((s) => s.phase)
  const houseUnfounded = useWorld((s) => s.fleets.length === 0)

  const shell = useMemo(() => ({ nowMs }), [nowMs])

  return (
    <ShellStateContext.Provider value={shell}>
      {/* THE WORLD IS BEHIND THE GLASS (docs/UI_DIRECTION.md rule 6). The shell root is a lit sea
          rather than a flat colour, and it does NOT scroll — each screen scrolls its own panels
          over it, so the horizon stays put the way it would from a deck. The bar and the tab rail
          paint their own opaque material on top.
          `data-world` IS THE STORE'S LOAD PHASE, said on the shell (2026-10-18). Each screen draws
          its own "not yet" — COMMAND a "Loading…" row, the map its loading percentage, the other tabs
          WorldLoading's skeleton — so nothing screen-shaped can say "the world is up" for every
          route. The phase can: it is the one authority every screen gates on. The browser specs'
          ready() (tests/appReady.fixture.ts) waits on it; nothing in the app reads it. */}
      {/* THE FRAME — the status strip, the page and the nav (a bar on a phone, a rail from `lg`) — is ShellFrame.tsx's, shared
          with the HQ. A captain with no house has nothing to navigate to, so the register door draws no nav. */}
      <ShellFrame
        data-world={worldPhase}
        nav={!(worldPhase === 'ready' && houseUnfounded)}
        overlay={
          /* THE ARRIVAL CARD at the glass's foot and, on a return, the WHILE AWAY card at its head (src/app/ArrivalCard.tsx,
             AwayCard.tsx): overlays over any tab, never in the flow. */
          <>
            <ArrivalCard />
            {/* a level crossed: its own loud card over the glass's middle, which takes no press (LevelUpCard.tsx, roadmap slice 10) */}
            <LevelUpCard />
            {/* a sale raised a good's mastery, with no arrival card to say it (src/live/MasteryUp.tsx, roadmap slice 11) */}
            <MasteryToast />
            <AwayCard />
            {/* what needs her: the one asker of the read the badges and the While away card draw (NeedsWatch.tsx), and a job's one line (JobLine.tsx) */}
            <NeedsWatch />
            <JobLine />
            {/* a hull joined her fleet: its own fleet on her best route, or stay (LaunchOffer.tsx, the roadmap's slice 6) */}
            <LaunchOffer />
            <WelcomeCard />
            {/* a trip planned off the map, drawn on a small map where it was chosen (RouteSheet.tsx; owner 2026-12-01: no tab change) */}
            <RouteSheet />
            {/* "Prices" pressed on a good: the one Prices table, in from the right (live/prices/PricesPanel.tsx; owner row 406, Leg 3) */}
            <PricesPanel />
          </>
        }
      >
        {/* A world that was demolished and rebuilt says so, once, above everything — one `Note`,
            see RebuildNotice.tsx. It renders nothing on an ordinary boot. */}
        <RebuildNotice />

        {/* A SIGNED-IN CAPTAIN WITH NO HOUSE GETS ONE DOOR, NOT EIGHT TABS.
            On a real project `public.new_house()` is revoked from every client role, so a new
            account arrives owning nothing — and every tab would be an empty shell of a screen. The
            register replaces the whole tab content until the book is signed, so there is nothing to
            navigate around and nothing to misread as broken.

            `fleets.length === 0` is only meaningful once the world is READY: while it is opening or
            after it has failed the list is empty too, and those are not the same state. Local mode
            founds its captain during boot, so this never appears there. */
        }
        {worldPhase === 'ready' && houseUnfounded ? (
          <main className="min-h-0 flex-1 overflow-hidden">
            <SignTheBook />
          </main>
        ) : (
          /* Tab content gets the glass the strip and the nav leave; each screen owns its own
             scroll (see the Screen primitive), so the page itself never scrolls. */
          <main ref={setMain} className="min-h-0 flex-1 overflow-hidden">
            <Outlet />
          </main>
        )}
      </ShellFrame>
    </ShellStateContext.Provider>
  )
}
