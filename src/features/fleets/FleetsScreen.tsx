import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button, DetailFolds, DetailPage, FOLD, FoldArea, SHEET_COLUMN_CLASS, Sheet, SortChips, useSortChoice, useWide } from '../../components/ui'
import { gameTimeOfDayMs } from '../../lib/format'
import { useShellState } from '../../app/shellState'
import { useWorld } from '../../live/worldStore'
import { litWorkers, useWorkersRead } from '../../live/useWorkers'
import { MakeReady } from '../../live/MakeReady'
import { WorldFailed, WorldLoading } from '../../live/WorldGate'
import { FleetShipSheet } from '../../live/FleetShipSheet'
import { Armadas } from './Armadas'
import { FleetCard } from './FleetCard'
import { FleetFold } from './FleetFold'
import { berthOf } from './fleetBerth'
import { whereabouts } from '../../domain/fleet'
import { useCommandDraft } from '../../domain/order'
import { portNameOf } from '../../live/worldStore'
import { FleetRoom } from './FleetRoom'
import { FleetShipPage } from './FleetShipPage'
import { NewFleet, NewFleetPage } from './NewFleet'
import { tabWord } from '../../app/navTabs'
import { useLocale, useT } from '../../lib/i18n'
import { shown } from '../../app/launchList'

// FLEETS, THE JETTY (renewal 2026-12-03, docs/design/renewal-2026-12-03/b-port.md "Fleets"; the owner: "it is fleet - multiple ships").
//
// ── EVERY FLEET IS A PICTURE OF HER SHIPS ─────────────────────────────────────────────────────
// One card a fleet (FleetCard.tsx): `FleetPicture` (her flagship in front, the rest astern, her count and state on her plate), her task
// line, her three thick bars (Hold brass, Hull and Supplies green, a voyage blue) and her coin an hour as served (world.workers).
// The Room card (FleetRoom.tsx) stands after them with the New fleet press; the armadas (Armadas.tsx) under all of them.
//
// ── THE DESKTOP USES ITS WIDTH ────────────────────────────────────────────────────────────────
// The review of 2026-12-03 found this page a phone layout stretched to 1,440. It is a GRID of cards: one column on a phone, two from
// 768, three from 1,024, four from 1,400 (the mock's three fleets and the Room across 1,440; at 1,280 four cards were too narrow for a fold). The cards stand at their tops, so a fold
// in one card moves no card beside it. Nothing rides the scroll: there is no side column and nothing sticky.
//
// ── EVERYTHING OPENS IN PLACE (the owner's laws 1 and 4) ──────────────────────────────────────
// The page mounts `DetailFolds`, so every page it opens (her ships, a ship, her whole fleet, New fleet, an armada) unfolds under the card
// it was opened from, in that card's slot, not over the glass: the tab bar stays pressable and Back closes the last fold
// (useBackLayer: one history step a fold). Send opens the one Send sheet (src/app/RouteSheet.tsx, owner row 406). A press only selects or opens below itself.
//
// ── THE CAPTAINS ARE ON THE YOU TAB (owner row 181) and the numbers are the server's: every figure on a card is served or a fold
// of served figures in domain/fleet; her state is her served row of world.workers (fleetBerth.ts).

/** The fleets' orders (SortChips). */
const FLEET_SORTS = ['idle', 'name', 'place'] as const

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

  // THE ORDER SHE CHOSE (SortChips, kept across reloads): idle first (as her card draws her: idle, loading, at sea), by name, or by
  // place. THE ORDER IS TAKEN WHEN IT IS CHOSEN and kept while she stays on the tab: a fleet that docks or sails changes her card,
  // never where her card stands (nothing moves by itself). A fleet made later stands after the ordered ones.
  const [sort, setSort] = useSortChoice('fleets', FLEET_SORTS, 'idle')
  const portByCode = useWorld((s) => s.portByCode)
  const workersKnown = workers !== null
  const [order, setOrder] = useState<{ key: string; ids: readonly string[] } | null>(null)
  // "idle first" reads her jobs, so it waits for them (a read that never lands leaves the served order)
  const orderKey = `${sort}:${sort === 'idle' && workersKnown}`
  if (order?.key !== orderKey && fleets.length > 0) {
    const rank = (id: string) => ({ idle: 0, loading: 1, sea: 2 })[berthOf(workerOf(id))]
    // by place: the ones in port by their city's name, then the ones bound for a city by its name, then the rest
    const place = (f: (typeof fleets)[number]): [number, string] => {
      const w = whereabouts(f)
      return w.kind === 'docked' ? [0, portNameOf(portByCode, w.port)] : w.kind === 'sailing' && w.to ? [1, portNameOf(portByCode, w.to)] : [2, '']
    }
    const byPlace = (a: [number, string], b: [number, string]) => a[0] - b[0] || a[1].localeCompare(b[1])
    const ids = fleets
      .map((f, i) => ({ f, i }))
      .sort((a, b) =>
        sort === 'name'
          ? a.f.name.localeCompare(b.f.name) || a.i - b.i
          : sort === 'place'
            ? byPlace(place(a.f), place(b.f)) || a.i - b.i
            : rank(a.f.id) - rank(b.f.id) || a.i - b.i,
      )
      .map((x) => x.f.id)
    setOrder({ key: orderKey, ids })
  }
  const listed = useMemo(() => {
    if (!order) return fleets
    const at = new Map(order.ids.map((id, i) => [id, i]))
    return fleets.map((f, i) => ({ f, k: at.get(f.id) ?? order.ids.length + i })).sort((a, b) => a.k - b.k).map((x) => x.f)
  }, [fleets, order])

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
          {/* the order, as chips: only where there is something to order */}
          {fleets.length > 1 && (
            <SortChips
              className="pb-3"
              data-testid="fleets-sort"
              label={t('ui.sort')}
              options={FLEET_SORTS.map((id) => ({ id, label: t(id === 'idle' ? 'ui.sortIdle' : id === 'name' ? 'ui.sortName' : 'ui.sortPlace') }))}
              value={sort}
              onChange={setSort}
            />
          )}
          <div className="grid grid-cols-1 items-start gap-3 md:max-lg:grid-cols-2 md:max-lg:gap-4 lg:max-[1400px]:grid-cols-3 lg:max-[1400px]:gap-5 min-[1400px]:grid-cols-4 min-[1400px]:gap-6" data-testid="fleets-list">
            {fleets.length === 0 && <p className="text-t-body text-ink-muted">{t('fleets.noFleets')}</p>}
            {listed.map((fleet) => (
              <FleetCard
                key={fleet.id}
                fleet={fleet}
                worker={workerOf(fleet.id)}
                hour={hour}
                wide={wide}
                nowMs={nowMs}
                shipsOpen={openFleetId === fleet.id}
                onShips={() => toggleShips(fleet.id)}
                onShip={setOpenShipId}
                openShipId={openFleetId === fleet.id ? openShipId : null}
              />
            ))}
            {/* 0354: the room she has and how more opens; F5: a new fleet is made from here */}
            <FleetRoom>{fleets.length > 0 ? <NewFleet open={newOpen} onOpen={() => setNewOpen(true)} /> : undefined}</FleetRoom>
          </div>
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
        {openFleet !== null && (
          <DetailPage title={openFleet.name} onClose={closeFleet} data-testid="fleet-page">
            <FleetFold fleet={openFleet} openShipId={openShipId} onOpenShip={setOpenShipId} />
          </DetailPage>
        )}
        {openFleet !== null && openShipId !== null && <FleetShipPage fleet={openFleet} shipId={openShipId} onOpenStats={() => setStatsOpen(true)} onClose={closeShip} />}
        {openFleet !== null && openShipId !== null && statsOpen && <FleetShipSheet fleet={openFleet} shipId={openShipId} onClose={() => setStatsOpen(false)} />}
      </DetailFolds>
    </Sheet>
  )
}
