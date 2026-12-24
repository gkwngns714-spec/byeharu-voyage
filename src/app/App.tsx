import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { RequireAuth } from './RequireAuth'
import { BootSkeleton } from './BootSkeleton'
import { AppShell } from './AppShell'
import { NewVersionToast } from './NewVersionToast'
import { HOME_TAB, TRADE_TAB, routeShown } from './navTabs'
import { LAUNCH_HOME } from './launchList'
import { pageVarsClass } from '../components/ui'
import { AuthPage } from '../features/auth/AuthPage'
import { FrontPage } from '../features/front/FrontPage'
import { CommandScreen } from '../features/command/CommandScreen'
import { FleetsScreen } from '../features/fleets/FleetsScreen'
import { CityScreen } from '../features/city/CityScreen'

// HQ, TRADE AND FLEETS ARE IN THE FIRST SCRIPT (a press between them never waits on the wire). Every other screen is its own script,
// fetched when the player goes there, and fetched in the background once the game has drawn, so a later press finds it ready (the
// review of 2026-12-03: "all 20 routes are one script, with no per-route loading"). The Map is the heaviest of them (the chart, the
// battle, the sea names). A route's screen is one import, named once here. (A screen another eager file imports, as AwayRecords
// imports the Ledger's entries, stays in the first script whatever this table says.)
// Keyed by the route each screen stands on, so the background fetch skips a part the launch list hides (app/launchList.ts).
const ON_DEMAND = {
  '/stats': () => import('../features/stats/StatsScreen').then((m) => ({ default: m.StatsScreen })),
  '/ledger': () => import('../features/ledger/LedgerScreen').then((m) => ({ default: m.LedgerScreen })),
  '/rank': () => import('../features/rank/RankScreen').then((m) => ({ default: m.RankScreen })),
  '/lanes': () => import('../features/routes/RoutesScreen').then((m) => ({ default: m.RoutesScreen })),
  '/compendium': () => import('../features/compendium/CompendiumScreen').then((m) => ({ default: m.CompendiumScreen })),
  '/you': () => import('../features/you/YouScreen').then((m) => ({ default: m.YouScreen })),
  '/levels': () => import('../features/you/LevelsScreen').then((m) => ({ default: m.LevelsScreen })),
  '/logbook': () => import('../features/you/LogbookScreen').then((m) => ({ default: m.LogbookScreen })),
  '/profile': () => import('../features/profile/ProfileScreen').then((m) => ({ default: m.ProfileScreen })),
  '/map': () => import('../features/map/MapScreen').then((m) => ({ default: m.MapScreen })),
  '/land': () => import('../features/land/LandScreen').then((m) => ({ default: m.LandScreen })),
  '/cargo': () => import('../features/cargo/CargoScreen').then((m) => ({ default: m.CargoScreen })),
}
const StatsScreen = lazy(ON_DEMAND['/stats'])
const LedgerScreen = lazy(ON_DEMAND['/ledger'])
const RankScreen = lazy(ON_DEMAND['/rank'])
const RoutesScreen = lazy(ON_DEMAND['/lanes'])
const CompendiumScreen = lazy(ON_DEMAND['/compendium'])
const YouScreen = lazy(ON_DEMAND['/you'])
const LevelsScreen = lazy(ON_DEMAND['/levels'])
const LogbookScreen = lazy(ON_DEMAND['/logbook'])
const ProfileScreen = lazy(ON_DEMAND['/profile'])
const LandScreen = lazy(ON_DEMAND['/land'])
const CargoScreen = lazy(ON_DEMAND['/cargo'])
const MapScreen = lazy(ON_DEMAND['/map'])

// THE DESIGN GALLERIES (/ui, /ui/page, /ui/battle, /ui/gates/:state) are test fixtures the specs measure against a served build, so
// their routes stand; their code is NOT in the player's script: each is its own script, fetched only when its route is opened, and
// never fetched in the background.
const GalleryScreen = lazy(() => import('../features/gallery/GalleryScreen').then((m) => ({ default: m.GalleryScreen })))
const PageGalleryScreen = lazy(() => import('../features/gallery/PageGalleryScreen').then((m) => ({ default: m.PageGalleryScreen })))
const BattleGalleryScreen = lazy(() => import('../features/gallery/BattleGalleryScreen').then((m) => ({ default: m.BattleGalleryScreen })))
const GatesGalleryScreen = lazy(() => import('../features/found/GatesGalleryScreen').then((m) => ({ default: m.GatesGalleryScreen })))

/** A screen fetched on demand: nothing is drawn in its place while its script is on the wire (the shell around it stands). */
function OnDemand({ children }: { children: ReactNode }) {
  return <Suspense fallback={null}>{children}</Suspense>
}

/** A screen fetched on demand, ON THE LAUNCH LIST (app/launchList.ts, read through the tab table's `routeShown`): a hidden part's address
 *  opens HQ, and its script is not fetched. */
function Part({ to, children }: { to: string; children: ReactNode }) {
  return routeShown(to) ? <OnDemand>{children}</OnDemand> : <Navigate to={LAUNCH_HOME} replace />
}

/** THE ROOT ADDRESS (2026-12-24): a signed-in player goes straight to HQ, a signed-out visitor reads the front page. While the store has
 *  not answered, the boot placeholder stands, so a signed-in player never sees the front page drawn. The same one gate field as RequireAuth. */
function FrontGate() {
  const authed = useAuthStore((s) => s.authed)
  const loading = useAuthStore((s) => s.loading)
  const navigate = useNavigate()
  if (loading) return <BootSkeleton />
  if (authed) return <Navigate to={HOME_TAB} replace />
  return <FrontPage go={navigate} />
}

// THE ROUTE TABLE. One destination per tab (src/app/navTabs.ts is the tab table; these are the
// routes it names) under the ONE persistent shell. Everything authenticated sits inside
// RequireAuth + AppShell. Outside it: the root (the front page for a signed-out visitor, FrontGate), /auth, HQ (/city, full-screen), and the galleries (/ui...), which read nothing from the world.
// Any other path (an old /office, /port or /routes link among them) opens HOME_TAB.

export function App() {
  const init = useAuthStore((s) => s.init)

  useEffect(() => {
    // Subscribe to Supabase auth once for the app's lifetime.
    const unsubscribe = init()
    return unsubscribe
  }, [init])

  useEffect(() => {
    // the other screens' scripts, fetched once the first screen has drawn and the wire is quiet, so a later press finds them ready
    // a hidden part's script (the launch list) is not fetched
    const fetchAll = () =>
      Object.entries(ON_DEMAND).forEach(([to, load]) => {
        if (routeShown(to)) void load().catch(() => undefined)
      })
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(fetchAll, { timeout: 5000 })
      return () => cancelIdleCallback(id)
    }
    const id = setTimeout(fetchAll, 2000)
    return () => clearTimeout(id)
  }, [])

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      {/* A NEWER BUILD IS LIVE — one fixed corner toast, over every route: the sign-in page and the
          gallery as much as the shell, because a stale tab is stale wherever it is parked. It is
          outside RequireAuth and AppShell on purpose, and it reads nothing from the world
          (src/app/NewVersionToast.tsx). */}
      <NewVersionToast />
      {/* THE PAGE'S TWO VARIABLES, SET ONCE FOR EVERY ROUTE (screenLayout.ts "THE PAGE"): the split and the docked tray read them, so a tray
          stands over the side column on any screen — page, desk, map, gallery. `contents` adds no box. */}
      <div className={`contents ${pageVarsClass()}`}>
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        {/* THE DESIGN-SYSTEM GALLERY (docs/UI_DIRECTION.md §7 step 2). Outside RequireAuth and
            outside AppShell on purpose: it reads nothing from the world, so it renders instantly
            and tests/primitives.geometry.spec.ts can measure the twelve primitives without paying
            the cold chain — and without skipping on a cloud build. It is not in the tab table and
            nothing links to it. See features/gallery/GalleryScreen.tsx. */}
        <Route path="/ui" element={<OnDemand><GalleryScreen /></OnDemand>} />
        {/* THE PAGE PATTERN (2026-11-02, owner row 267): the gallery's second page — a stat strip, MAIN | SIDE, cards, a card list, a tray over the side. */}
        <Route path="/ui/page" element={<OnDemand><PageGalleryScreen /></OnDemand>} />
        {/* THE BATTLE SCREEN, FED A FIXTURE (0435): read by tests/battle.screen.spec.ts. Reads nothing from the world. */}
        <Route path="/ui/battle" element={<OnDemand><BattleGalleryScreen /></OnDemand>} />
        {/* THE THREE DOORS (2026-11-05): the book a new captain signs, the world opening, the world refusing — read by tests/gates.design.spec.ts. */}
        <Route
          path="/ui/gates/:state"
          element={
            <RequireAuth>
              <OnDemand>
                <GatesGalleryScreen />
              </OnDemand>
            </RequireAuth>
          }
        />
        <Route
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          {/* HQ, THE ONE HOME (UX plan 2026-12-15, slice B6): inside the shared shell like every tab, so the shell's one clock, beat,
              founding door and overlays (the arrival card among them) are HQ's too */}
          <Route path="/city" element={<CityScreen />} />
          <Route path="/command" element={<CommandScreen />} />
          {/* Owner row 406, Leg 2: the Cargo tab (everything she holds, and what it is worth). */}
          <Route path="/cargo" element={<Part to="/cargo"><CargoScreen /></Part>} />
          <Route path="/fleets" element={<FleetsScreen />} />
          <Route path="/map" element={<Part to="/map"><MapScreen /></Part>} />
          {/* 0455: the Land tab. Its cell is on the bar only while the world serves land_enabled; dark, this route prints "Not open yet." */}
          <Route path="/land" element={<Part to="/land"><LandScreen /></Part>} />
          <Route path="/stats" element={<Part to="/stats"><StatsScreen /></Part>} />
          <Route path="/ledger" element={<Part to="/ledger"><LedgerScreen /></Part>} />
          <Route path="/rank" element={<Part to="/rank"><RankScreen /></Part>} />
          {/* X3 (2026-11-23): the world's lanes moved to /lanes (a door on Stats > Markets); an old /routes link opens the Trade
              desk, whose "From here" line names what to sell where from her harbour. */}
          <Route path="/lanes" element={<Part to="/lanes"><RoutesScreen /></Part>} />
          <Route path="/routes" element={<Navigate to={TRADE_TAB} replace />} />
          <Route path="/compendium" element={<Part to="/compendium"><CompendiumScreen /></Part>} />
          <Route path="/you" element={<Part to="/you"><YouScreen /></Part>} />
          <Route path="/levels" element={<Part to="/levels"><LevelsScreen /></Part>} />
          {/* 0478: the logbook (roadmap slice 9). Its door is You's logbook card, drawn only while the server serves it on. */}
          <Route path="/logbook" element={<Part to="/logbook"><LogbookScreen /></Part>} />
          <Route path="/profile" element={<Part to="/profile"><ProfileScreen /></Part>} />
        </Route>
        <Route path="/" element={<FrontGate />} />
        <Route path="*" element={<Navigate to={HOME_TAB} replace />} />
      </Routes>
      </div>
    </BrowserRouter>
  )
}
