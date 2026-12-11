import { WelcomeCard } from '../../app/WelcomeCard'
import { AwayCard } from '../../app/AwayCard'
import { JobLine } from '../../app/JobLine'
import { NeedsWatch } from '../../app/NeedsWatch'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useKeptScroll } from '../../app/keptScroll'
import { BarPlace, DetailFolds, FOLD, FoldArea, FoldMark, Icon, LoadMeter, Note, Row, ScrollPane, useWide, type IconName, type LoadStep } from '../../components/ui'
import { ShellStateContext, useShellState } from '../../app/shellState'
import { ShellFrame } from '../../app/ShellFrame'
import { fleetPortCode, housePortCode, whereabouts, whereLine } from '../../domain/fleet'
import { useCommandDraft } from '../../domain/order'
import { PortFlag } from '../../live/PortFlag'
import { portNameOf, useWorld, useWorldBeat } from '../../live/worldStore'
import { worldLoadSteps } from '../../live/loadSteps'
import type { FleetView, SnapshotPort } from '../../lib/rpc'
import { FROM, useLevelGate } from '../../live/levelGate'
import { levelName } from '../../live/levelWords'
import { serverNow } from '../../lib/serverClock'
import { useLocale, useT, type TKey } from '../../lib/i18n'
import { HqCitiesPage, HqCityName } from './HqCities'
import { HqCompany } from './corp/HqCompany'
import { useMoney } from './corp/money'
import { useBoard } from './board/useBoard'
import { HqDesk } from './HqDesk'
import { MoreMoves } from './board/BestMovePaper'
import { HqPicture } from './HqPicture'
import { HqSheet } from '../../app/HqSheet'
import { RouteSheet } from '../../app/RouteSheet'
import { PricesPanel } from '../../live/prices/PricesPanel'
import { openHq, toggleHq, useHqPlace, type HqPlaceId } from '../../app/hqPlace'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ, THE HOME TAB: THE PORT IS A PLACE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md; the owner: "make this game like actual
// game in design ... change completely")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Three layers, one page that scrolls (nothing inside it does):
//   1. THE PICTURE   the city's quay (HqPicture.tsx): its doors are the city's places, each with a brass plate and its one figure; her
//                    fleets moor at the jetty. A door or a berth opens a FOLD DIRECTLY UNDER THE PICTURE, in the page.
//   2. THE DESK      figures with no boxes (HqDesk.tsx): the hero figure (her coin an hour), her fleets' rows with their income, her rank.
//   3. ONE PAPER     the best move, its route on a small chart inside it, and the one brass button (board/BestMovePaper.tsx).
// Under them, the company's books (corp/HqCompany.tsx): choices at sea, While away, Storage, Ledger, the race; and the two books' doors.
// The city's name and flag are the top bar's place (BarPlace): said once, on the bar.
//
// EVERY FOLD IS ONE OF HQ'S (app/HqSheet.tsx, opened through hqPlace.ts): one step on the browser's history, Back closes it, the open
// thing pressed again closes it, and it unfolds under what was pressed (components/ui/foldPlace.ts). Nothing covers the tab bar.
//
// ── WHY IT SITS OUTSIDE AppShell ──────────────────────────────────────────────────────────────
// It stands in the shell's own FRAME (app/ShellFrame.tsx: the top bar, the page, the one NavBar), inside `RequireAuth` but not inside
// `AppShell` (src/app/App.tsx), and provides the one thing the shell normally provides to a face: the clock (`ShellStateContext`). It
// opens the world itself, idempotently. `data-world` is on the root so the browser specs' one "is the world up" wait works here too.

/** THE LOADING METER'S STEPS (owner, 2026-10-31: "show percentage of its loading time") — the
 *  screen's REAL reads, each `done` at its own completion event and nothing else. The world's
 *  three boot completions are every screen's (live/loadSteps.ts, which the map composes too);
 *  the fourth is the city's own served read, the hall. Four equal steps until a caller knows a size. */
function loadStepsFor(t: ReturnType<typeof useT>, boot: number, hallDone: boolean): readonly LoadStep[] {
  return [...worldLoadSteps(t, boot), { id: 'hall', label: t('city.loadHall'), done: hallDone }]
}


/** `founding`: the door a captain with no house meets (App.tsx hands it in: no screen imports another). */
export function CityScreen({ founding }: { founding: ReactNode }) {
  const t = useT()
  const [params] = useSearchParams()
  const phase = useWorld((s) => s.phase)
  // THE BOOT'S REAL STEPS, for the loading meter (worldStore's own completion counts).
  const boot = useWorld((s) => s.boot)

  // THE WORLD OPENS HERE, once, exactly as AppShell opens it for the tabs (open() is idempotent).
  useEffect(() => {
    void useWorld.getState().open()
  }, [])
  // AND THE SAME BEAT the shell arms: this page stands outside AppShell, so without it the city's
  // served reads (the hall, the market, the requests) were asked once and frozen while the player
  // stood here. One spelling (live/worldStore.ts's useWorldBeat).
  useWorldBeat()

  // THE ONE CLOCK, for the faces composed inside a building (the shell's own contract, shellState.ts).
  // This route is outside AppShell, so it is the shell for the length of this page.
  const [nowMs, setNowMs] = useState(() => serverNow())
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(serverNow()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const shell = useMemo(() => ({ nowMs }), [nowMs])

  const fleets = useWorld((s) => s.fleets)
  const portByCode = useWorld((s) => s.portByCode)
  const draftFleetId = useCommandDraft((s) => s.fleetId)

  // THE CITY HQ SHOWS: an explicit `?port=` (the HQ city chosen, or the Map's "HQ here"), else HER HQ CITY as the server serves it
  // (0509: `world.player().hq`, slot 1) and never a fleet's place. Only where the server names none (before 0509) the old answer
  // stands: the port of the fleet in hand (docked, or where she is bound), else the house's (domain/fleet's `housePortCode`).
  const hqNow = useWorld((s) => s.player?.hq?.at ?? null)
  // a house read that failed leaves `player` null until the next beat: HQ keeps the city it showed, and does not move by itself
  const [hqAt, setHqAt] = useState(hqNow)
  if (hqNow !== null && hqNow !== hqAt) setHqAt(hqNow)
  const explicit = params.get('port')
  const draftPort = fleets.find((f) => f.id === draftFleetId)
  const code = explicit ?? hqAt ?? (draftPort ? fleetPortCode(draftPort) : null) ?? housePortCode(fleets)
  const port = code ? (portByCode[code] ?? null) : null

  // A SIGNED-IN CAPTAIN WITH NO HOUSE gets the founding door here too (2026-11-25): this route stands outside AppShell, whose register
  // gate it never met, so a new account that opened HQ saw an empty company and no way to found one.
  const unfounded = phase === 'ready' && fleets.length === 0
  const gate = (body: ReactNode) => (
    <ShellStateContext.Provider value={shell}>
      {/* THE SHELL'S FRAME (2026-11-11, S9): the same status strip every tab has over the page, and the nav — a bar on a phone,
          the rail from `lg` — in its slot, named `city-rail`. Every state below draws inside it, so none is a dead end. */}
      {/* the first-run welcome stands here too (2026-12-06, phone review 24): HQ is the app's landing screen, outside AppShell, so a
          new player who landed here never met it (src/app/WelcomeCard.tsx) */}
      <ShellFrame data-world={phase} data-testid="city-screen" navTestId="city-rail" nav={!unfounded} overlay={
          <>
            <WelcomeCard />
            {/* owner row 406, Leg 5: While away on any tab, HQ too; what needs her is asked here as in the shell; a job's one line */}
            <AwayCard />
            <NeedsWatch />
            <JobLine />
          </>
        }
      >
        {/* ON HQ A PAGE UNFOLDS IN PLACE, under what was pressed (owner 2026-12-01: "no new page/tab"; components/ui/foldPlace.ts) */}
        <DetailFolds>{body}</DetailFolds>
      </ShellFrame>
    </ShellStateContext.Provider>
  )

  // A page that cannot draw its city still keeps its RAIL: since this route is the app's landing
  // screen, a failure or a fleet with no harbour must never be a dead end — map, stats, the menu and
  // the way back to the desk stay one press away.
  if (phase === 'failed') {
    const fatal = useWorld.getState().fatal
    return gate(
      <>
        <div className="flex-1 p-gutter">
          <Note tone="danger" code={fatal?.code} figures={fatal?.figures}>
            {fatal?.sentence ?? t('city.failed')}
          </Note>
        </div>
      </>,
    )
  }
  if (unfounded)
    return gate(
      <main className="min-h-0 flex-1 overflow-hidden">
        {founding}
      </main>,
    )
  if (phase !== 'ready')
    return gate(
      <>
        <div className="flex-1 p-gutter">
          <LoadMeter steps={loadStepsFor(t, boot, false)} data-testid="city-load" />
        </div>
      </>,
    )
  if (!port || port.kind !== 'HARBOUR')
    return gate(
      <>
        <NoCity fleets={fleets} inHand={draftPort ?? null} />
        <HqSheet />
        {/* HQ stands outside the shell: a trip planned here is drawn here (RouteSheet.tsx, owner 2026-12-01) */}
        <RouteSheet />
        {/* and "Prices" pressed on a good here opens here (live/prices/PricesPanel.tsx) */}
        <PricesPanel />
      </>,
    )

  return gate(
    <>
      <CityBody port={port} />
      <HqSheet />
      <RouteSheet />
    </>,
  )
}

/** THE HQ WITH NO CITY IN HAND (2026-11-02, the HQ-on-a-phone slice; the sweep's row 8). The fleet in hand is bound for a cape or open water, so there is no harbour to
 *  stand in — and the page was ONE line ("No city in hand.") over 740 px of nothing at 390, with no way to pick another fleet. It says what it can: that line, and YOUR
 *  FLEETS — each with what she is doing now (the one where-rule, `whereLine`, her countdown on the page's clock), the one in hand in gold — and a press on a fleet
 *  SELECTS her (the command draft's one selection, the same the desk's picker and the Map write): bring one that lies in a harbour into hand and the page is that
 *  harbour. The picker's own component belongs to another screen (`features/command`), which this one may not import (tests/sections.spec.ts); the list is the picker
 *  here, as rows, and it needs no popover because the glass has the room. The rail stays as it was. */
function NoCity({ fleets, inHand }: { fleets: readonly FleetView[]; inHand: FleetView | null }) {
  const t = useT()
  const { nowMs } = useShellState()
  const portByCode = useWorld((s) => s.portByCode)
  const selectFleet = useCommandDraft((s) => s.selectFleet)
  const money = useMoney(useBoard())
  return (
    <div className="flex min-h-0 flex-1 flex-col px-gutter pb-1.5 pt-1.5" data-testid="city-nocity">
      <div className="mb-4">
        <HqCompany port={null} money={money} />
      </div>
      <Note tone="neutral">{t('city.noCity')}</Note>
      {fleets.length > 0 && (
        <section className="mt-2 flex min-h-0 flex-col rounded-tile bg-surface px-gutter pt-1" data-testid="city-nocity-fleets">
          <h2 className="pb-1 text-t-caption text-ink-faint">{t('command.fleets')}</h2>
          <ScrollPane className="min-h-0">
            {fleets.map((f) => (
              <Row
                key={f.id}
                label={f.name}
                chevron
                tone={f.id === inHand?.id ? 'accent' : 'default'}
                onClick={() => selectFleet(f.id)}
                data-testid="city-nocity-fleet"
              >
                <span className="block text-t-caption text-ink-faint">{whereLine(whereabouts(f), (code) => portNameOf(portByCode, code), nowMs)}</span>
              </Row>
            ))}
          </ScrollPane>
        </section>
      )}
    </div>
  )
}


/** HQ'S BOOKS' DOOR (slice 2, X2: the Office's faces; 2026-11-24, simplify S1): Invest folds open in place. The Report's door is the
 *  Ledger's own (corp/LedgerArea.tsx): one door per book. X6 (live/levelGate.ts): a door the gate holds stands dimmed, the level that
 *  opens it on it. */
const HQ_DOORS: readonly { id: 'invest'; icon: IconName; label: TKey }[] = [{ id: 'invest', icon: 'invest', label: 'command.f_invest' }]

/** Everything that reads served city data — mounted only once the world is up. */
function CityBody({ port }: { port: SnapshotPort }) {
  const [params] = useSearchParams()
  // `?place=port` (and the other doors): the door a link asks for (cityFaces.ts yardHref), opened once when the link lands, on arrival
  // or from a press on HQ itself (a sheet's link to the Gear); the link stays the URL (Back from the fold leaves it shut)
  const asked = params.get('place')
  useEffect(() => {
    if (asked === 'hall' || asked === 'market' || asked === 'production' || asked === 'port' || asked === 'inn') openHq({ sheet: 'place', place: asked as HqPlaceId, port: port.code })
  }, [asked, port.code])
  // 0499: HQ ASKED FOR ITS STORAGE (hqPlace.ts `openStorage`: a job that stopped on a full shed): the Production door opens. A count,
  // followed here, so a second ask opens it again.
  const storageAsks = useHqPlace((s) => s.storageAsks)
  useEffect(() => {
    if (storageAsks > 0) openHq({ sheet: 'place', place: 'production', port: port.code })
  }, [storageAsks, port.code])
  return <CityFrame port={port} />
}

/** The page: the bar's place, the picture (its folds at its foot), the desk and its paper, then the books. */
function CityFrame({ port }: { port: SnapshotPort }) {
  const t = useT()
  const locale = useLocale()
  const gate = useLevelGate()
  const doors = HQ_DOORS.filter((d) => gate.offers(d.id))
  // THE BOARD IS READ ONCE (useBoard: one world.hq_board question) and handed to the desk, the paper and the books; the money once
  const board = useBoard()
  const money = useMoney(board)
  const wide = useWide()
  const [hqList, setHqList] = useState(false)
  // HQ keeps its place while she is on another tab (app/keptScroll.ts; HQ stands in its own shell, so it asks for itself)
  const [main, setMain] = useState<HTMLElement | null>(null)
  const [asked] = useSearchParams()
  useKeptScroll(main, '/city', asked.toString() !== '')

  return (
    <>
      {hqList && <HqCitiesPage here={port.code} onClose={() => setHqList(false)} />}
      {/* THE PLACE, ON THE BAR: her city's flag and name, said once (the switch to her other HQ cities when she has some) */}
      <BarPlace>
        <span className="flex min-w-0 items-center gap-2" data-testid="city-header">
          <PortFlag code={port.code} size="title" />
          <HqCityName port={port} onOpen={() => setHqList(true)} />
        </span>
      </BarPlace>
      <main ref={setMain} className="min-h-0 flex-1">
        {/* NO SCROLL ANCHORING (2026-12-04): the browser moved HQ's scroll by itself when a fold went in or out under her (16 px at 390,
            hq.inplace on CI); HQ's page stands where she put it, and a fold's close gives back the pixel of the press (Fold.tsx) */}
        <div className="bv-scroll h-full overflow-y-auto [overflow-anchor:none]" data-sheet="" data-sheet-layout="page" data-testid="city-page">
          <div className="mx-auto flex w-full max-w-[100rem] flex-col gap-3 px-gutter pb-10 lg:gap-4">
            {/* HQ's top slot: a fold opened from no part of HQ (a link's sheet, an arrival) unfolds here, at the picture's foot too */}
            <div>
              <HqPicture port={port} />
              <div data-fold-slot="top" />
            </div>
            <HqDesk port={port} board={board} money={money} />
            <HqCompany port={port} money={money} />
            {/* THE BOOKS' DOOR: Invest, a line button that folds open under this row (the Report's is the Ledger's) */}
            {/* a door the launch list hides is not drawn (live/levelGate.ts `offers`); with none left, the row is not drawn */}
            {doors.length > 0 && (
            <FoldArea>
              <nav aria-label={t('city.books')} className="grid grid-cols-1 gap-3 border-t border-hairline pt-4 sm:max-w-xs" data-testid="city-office">
                {doors.map((d) =>
                  gate.shut(d.id) ? (
                    <span key={d.id} data-testid={`city-office-${d.id}-held`} className="flex min-h-11 items-center justify-center gap-2 rounded-control text-t-label text-ink-faint">
                      <Icon name="levelUp" size={16} />
                      {t(d.label)} · {levelName(locale, FROM.track)} {FROM.level}
                    </span>
                  ) : (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleHq({ sheet: d.id })}
                      {...FOLD}
                      data-testid={`city-office-${d.id}`}
                      className="flex min-h-11 items-center justify-center gap-2 rounded-control border border-plate-edge text-t-label font-semibold text-accent transition hover:bg-accent/10"
                    >
                      <Icon name={d.icon} size={18} />
                      {t(d.label)}
                      <FoldMark size={14} />
                    </button>
                  ),
                )}
              </nav>
            </FoldArea>
            )}
            {/* a phone's More: the board's next moves at the foot of the page (the wide desk has them in its third column, HqDesk.tsx) */}
            {!wide && (
              <FoldArea>
                <MoreMoves board={board} />
              </FoldArea>
            )}
          </div>
        </div>
      </main>
    </>
  )
}
