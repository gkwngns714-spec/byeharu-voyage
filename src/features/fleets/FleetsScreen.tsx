import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button, DetailFolds, DetailPage, FOLD, FoldArea, JETTY_CARD_CLASS, SHEET_COLUMN_CLASS, Sheet, Tray, TrayTitle, useBackLayer, useWide, type TrayDetent } from '../../components/ui'
import { gameTimeOfDayMs } from '../../lib/format'
import { useShellState } from '../../app/shellState'
import { useWorld } from '../../live/worldStore'
import { litWorkers, useWorkersRead } from '../../live/useWorkers'
import { MakeReady } from '../../live/MakeReady'
import { WorldFailed, WorldLoading } from '../../live/WorldGate'
import { FleetShipSheet } from '../../live/FleetShipSheet'
import { Armadas } from './Armadas'
import { FleetCard } from './FleetCard'
import { allBusy } from './fleetBerth'
import { useDeskGood } from '../../store/deskGood'
import { FleetFold } from './FleetFold'
import { useCommandDraft } from '../../domain/order'
import { StarterFleet } from '../../live/StarterFleet'
import { hasBuilding } from '../../domain/port'
import { FleetRoom } from './FleetRoom'
import { FleetShipPage } from './FleetShipPage'
import { NewFleet, NewFleetPage } from './NewFleet'
import { tabWord } from '../../app/navTabs'
import { useLocale, useT } from '../../lib/i18n'
import type { FleetView } from '../../lib/rpc'
import { shown } from '../../app/launchList'

// FLEETS, THE JETTY (renewal 2026-12-03; UX plan 2026-12-15, slice B8: docs/design/ux-review-2026-12-15/PLAN.md section 7, "Fleets: can she sail").
//
// ONE ROW A FLEET (components/fleet/FleetRow.tsx, fed by FleetCard.tsx): her picture with her name, where she is, when she arrives,
// Hold / Hull / Supplies and Send. Pressed, her picture opens her tray (the kit's Tray, over the page): her ships and Rename (FleetFold.tsx).
// Make ready stays at the top. After the rows stands the ONE door to a second fleet: the starter offer (live/StarterFleet.tsx).
// Gone from the page: the sort chips, the room card ("Buy Fleets", "Ships each"), the New fleet fold, the ship rows and income on a card.
//
// ── THE DESKTOP USES ITS WIDTH ────────────────────────────────────────────────────────────────
// A GRID of rows: one column on a phone, two from 768, three from 1,024, four from 1,400. The rows stand at their tops, so a tray in
// one row moves no row beside it. Nothing rides the scroll: there is no side column and nothing sticky.
//
// ── NOTHING MOVES WHEN SHE OPENS (the owner's laws 1 and 4) ───────────────────────────────────
// Her tray is the kit's Tray, fixed over the page (a bottom sheet on a phone, a side panel on a wide glass), so opening it moves no
// row and not the page's height. Back, Escape and its close are one step (useBackLayer). Make ready and the pages behind `fleetPages`
// still unfold through `DetailFolds`. Send opens the one Send (src/live/openSend.ts). A press only selects or opens.
//
// ── THE CAPTAINS ARE ON THE YOU TAB (owner row 181) and the numbers are the server's: every figure on a card is served or a fold
// of served figures in domain/fleet; her state is her served row of world.workers (fleetBerth.ts).

export function FleetsScreen() {
  // THE TITLE IS THE TAB'S OWN WORD (navTabs.tabWord) — one authority with the lit nav cell.
  const title = tabWord(useLocale(), '/fleets')
  // FIELDS, NOT THE STORE (worldStore.ts rule 4).
  const phase = useWorld((s) => s.phase)
  const fatal = useWorld((s) => s.fatal)
  const snapshot = useWorld((s) => s.snapshot)

  if (phase === 'failed') {
    return <WorldFailed title={title} refusal={fatal} />
  }
  if (phase !== 'ready' || !snapshot) {
    return <WorldLoading title={title} />
  }
  return <FleetsBody title={title} />
}

function FleetsBody({ title }: { title: string }) {
  const t = useT()
  const fleets = useWorld((s) => s.fleets)
  const { nowMs } = useShellState()
  const wide = useWide()
  // THE GAME'S HOUR, whole (the sky changes four times a day; a fraction would redraw every picture every second)
  const hour = Math.floor(gameTimeOfDayMs(nowMs) / 3_600_000)
  // THE CITY THE STARTER OFFER IS ASKED AT: her HQ city (world.player().hq, 0509), and only one with a build yard (the server's offer
  // is sold at a harbour with a yard; where there is none, nothing is asked and nothing is drawn)
  const hqCode = useWorld((s) => s.player?.hq?.at ?? null)
  const hqPort = useWorld((s) => (hqCode ? (s.portByCode[hqCode] ?? null) : null))
  const yardPortId = hqPort && hasBuilding(hqPort, 'building_yard') ? hqPort.id : null
  // HER SERVED ROW (0496): her state, her bar's stamps and her coin an hour. Asked once when the tab opens, kept `ask_s`.
  const workers = litWorkers(useWorkersRead().view)
  const workerOf = (id: string) => workers?.workers.find((w) => w.kind === 'fleet' && w.fleet === id) ?? null
  // WHICH FOLDS ARE OPEN, BY ID (the store hands out a new FleetView every half minute; an open fold survives a read)
  const [openFleetId, setOpenFleetId] = useState<string | null>(null)
  const openFleet = fleets.find((f) => f.id === openFleetId) ?? null
  const [openShipId, setOpenShipId] = useState<string | null>(null)
  const [statsOpen, setStatsOpen] = useState(false)
  const [newOpen, setNewOpen] = useState(false)
  // MAKE READY, all in port (owner row 406, Leg 4): the one bill opens on a press, so the tab asks nothing until she wants it
  const [readyOpen, setReadyOpen] = useState(false)
  // WHILE EVERY FLEET IS BUSY (2026-12-27, the play-test: "a 16 minute Repeat leaves nothing to decide"): nothing new is built for it.
  // What she can do meanwhile already exists (a city's Jobs and the prices on Trade, tomorrow's event on HQ, a second fleet here), and
  // this tab, where she waits, pointed to none of it. One line under the list opens the one with a clock on it, Trade's Jobs.
  const navigate = useNavigate()
  const waiting = shown('shipJobs') && allBusy(fleets, workerOf)
  const inPort = fleets.some((f) => f.status === 'DOCKED' && f.ships.length > 0)
  const closeShip = () => {
    setStatsOpen(false)
    setOpenShipId(null)
  }
  const closeFleet = () => {
    closeShip()
    setOpenFleetId(null)
  }
  // her picture opens her ships; a press again closes them (the fold's own back: one history step)
  const toggleShips = (id: string) => (openFleetId === id ? window.history.back() : setOpenFleetId(id))

  // A FLEET ASKED FOR BY A LINK (`/fleets?fleet=<id>`: the search's landing, owner row 406 Leg 6): she is the fleet in hand and her
  // page opens; the field is then taken off the address, so a reload or Back does not open her again.
  const [params, setParams] = useSearchParams()
  const asked = params.get('fleet')
  const askedKnown = asked !== null && fleets.some((f) => f.id === asked)
  const [askedSeen, setAskedSeen] = useState<string | null>(null)
  if (asked !== askedSeen && (asked === null || askedKnown)) {
    setAskedSeen(asked)
    if (asked !== null) {
      setOpenShipId(null)
      setStatsOpen(false)
      setOpenFleetId(asked)
    }
  }
  useEffect(() => {
    if (asked === null || !askedKnown) return
    useCommandDraft.getState().selectFleet(asked)
    setParams({}, { replace: true })
  }, [asked, askedKnown, setParams])

  return (
    <Sheet title={title} layout="page" data-testid="fleets">
      <DetailFolds>
        <FoldArea top className="min-w-0">
          {inPort && (
            <FoldArea name="ready" className="mb-3 min-w-0">
              <Button variant="secondary" onClick={() => setReadyOpen(true)} {...FOLD} aria-expanded={readyOpen} data-testid="fleets-ready-open">
                {t('fleets.ready')}
              </Button>
            </FoldArea>
          )}
          <div className="grid grid-cols-1 items-start gap-3 md:max-lg:grid-cols-2 md:max-lg:gap-4 lg:max-[1400px]:grid-cols-3 lg:max-[1400px]:gap-5 min-[1400px]:grid-cols-4 min-[1400px]:gap-6" data-testid="fleets-list">
            {fleets.length === 0 && <p className="text-t-body text-ink-muted">{t('fleets.noFleets')}</p>}
            {fleets.map((fleet) => (
              <FleetCard
                key={fleet.id}
                fleet={fleet}
                worker={workerOf(fleet.id)}
                hour={hour}
                wide={wide}
                nowMs={nowMs}
                open={openFleetId === fleet.id}
                onOpen={() => toggleShips(fleet.id)}
              />
            ))}
            {/* B8: the ONE door to a second fleet, the starter offer ("New fleet · Barca · 8 crew · price · Buy"): drawn only while the server offers it here */}
            <StarterFleet portId={yardPortId} className={`${JETTY_CARD_CLASS} p-3 lg:p-4`} />
            {/* the room card (0354) and the New fleet door in it are `room`: FleetRoom draws nothing while the launch list hides it */}
            <FleetRoom>{fleets.length > 0 ? <NewFleet open={newOpen} onOpen={() => setNewOpen(true)} /> : undefined}</FleetRoom>
          </div>
          {/* under everything the list holds, so it moves nothing when the read that decides it lands */}
          {waiting && (
            <p className="mt-4 flex min-w-0 items-center gap-3 text-t-label text-ink-muted" data-testid="fleets-meanwhile">
              <span className="min-w-0 break-words">{t('fleets.meanwhile')}</span>
              <Button
                variant="secondary"
                size="sm"
                className="shrink-0 whitespace-nowrap"
                onClick={() => {
                  useDeskGood.getState().seeJobs()
                  navigate('/command')
                }}
                data-testid="fleets-meanwhile-jobs"
              >
                {t('fleets.meanwhileJobs')}
              </Button>
            </p>
          )}
          {/* 0367: her armadas, and the door to form one. Nothing is drawn while armadas are switched off. */}
          {/* hidden by the launch list (app/launchList.ts, owner row 410) */}
          {shown('armadas') && (
            <FoldArea name="armadas" className="min-w-0">
              <Armadas />
            </FoldArea>
          )}
        </FoldArea>
        {newOpen && <NewFleetPage onClose={() => setNewOpen(false)} />}
        {readyOpen && (
          <DetailPage title={t('fleets.ready')} onClose={() => setReadyOpen(false)} data-testid="fleets-ready">
            <div className={SHEET_COLUMN_CLASS}>
              <MakeReady fleetId={null} />
            </div>
          </DetailPage>
        )}
        {openFleet !== null && openShipId !== null && <FleetShipPage fleet={openFleet} shipId={openShipId} onOpenStats={() => setStatsOpen(true)} onClose={closeShip} />}
        {openFleet !== null && openShipId !== null && statsOpen && <FleetShipSheet fleet={openFleet} shipId={openShipId} onClose={() => setStatsOpen(false)} />}
      </DetailFolds>
      {/* HER TRAY (UX plan B8, PLAN section 7 "Fleet tray"): the kit's Tray over the page, so opening it moves nothing (tests/fleets.design.spec.ts law h) */}
      {openFleet !== null && <FleetTray fleet={openFleet} openShipId={openShipId} onOpenShip={setOpenShipId} onClose={closeFleet} />}
    </Sheet>
  )
}

/** HER TRAY: her name as the title (once: her plate drops it while the tray is open), her ships and Rename. Back, Escape and its close
 *  are one step (useBackLayer). The title is the kit's tray head (TrayTitle): a NAME, printed whole and marked as one, so
 *  tests/names.whole.spec.ts reads it (a bare string in the tray's title is not marked). */
function FleetTray({ fleet, openShipId, onOpenShip, onClose }: { fleet: FleetView; openShipId: string | null; onOpenShip: (shipId: string) => void; onClose: () => void }) {
  const [detent, setDetent] = useState<TrayDetent>('half')
  const back = useBackLayer(onClose)
  return (
    <Tray detent={detent} onDetentChange={(next) => (next === 'closed' ? back() : setDetent(next))} title={<TrayTitle name={fleet.name} testId="fleet-page-name" />} mode="docked" data-testid="fleet-page">
      <FleetFold fleet={fleet} openShipId={openShipId} onOpenShip={onOpenShip} />
    </Tray>
  )
}
