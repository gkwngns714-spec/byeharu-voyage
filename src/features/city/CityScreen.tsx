import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BarPlace, Clip, DetailFolds, FOLD, FoldArea, FoldMark, Icon, LoadMeter, Note, ScrollPane, type IconName, type LoadStep } from '../../components/ui'
import { useShellState } from '../../app/shellState'
import { fleetLine, fleetPortCode, housePortCode } from '../../domain/fleet'
import { FleetRow } from '../../components/fleet'
import { useCommandDraft } from '../../domain/order'
import { PortFlag } from '../../live/PortFlag'
import { portNameOf, useWorld } from '../../live/worldStore'
import { worldLoadSteps } from '../../live/loadSteps'
import type { FleetView, SnapshotPort } from '../../lib/rpc'
import { FROM, useLevelGate } from '../../live/levelGate'
import { levelName } from '../../live/levelWords'
import { useLocale, useT, type TKey } from '../../lib/i18n'
import { HqCitiesPage, HqCityName } from './HqCities'
import { HqCompany } from './corp/HqCompany'
import { useMoney } from './corp/money'
import { useBoard } from './board/useBoard'
import { HqDesk } from './HqDesk'
import { HqPicture } from './HqPicture'
import { HqWeek } from './route/MyRoute'
import { HqSheet } from '../../app/HqSheet'
import { openHq, toggleHq, useHqPlace, type HqPlaceId } from '../../app/hqPlace'
import { shown } from '../../app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ, THE ONE HOME: THE WEEK (UX plan 2026-12-15, slice B6: docs/design/ux-review-2026-12-15/PLAN.md section 7 "HQ: the week")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// One page that scrolls, four things on it:
//   1. THE PICTURE     the city's quay (HqPicture.tsx), with a ship drawn only when she really lies here. No plates.
//   2. THIS WEEK       one paper: the time left and the week's two news lines (route/MyRoute.tsx).
//   3. HER FLEETS      one row a fleet: her name, where she is and when she arrives, her stops, Earned beside Planned, and Send.
//   4. LAST WEEK       one row; a press opens last week's result, any time.
// The city's name and flag are the top bar's place (BarPlace): said once, on the bar.
//
// WHAT THE LAUNCH LIST HIDES (app/launchList.ts; nothing is deleted, one `true` puts each back): the building plates and their sheets
// (`plates`, `townHall`), and HQ's old desk and books (`hqBooks`: the worker rows, the choices at sea, the While away block, Storage,
// Ledger and Report, the HQ cities). The per-hour figure is `perHour`, the rank `rank`.
//
// HQ STANDS INSIDE THE SHARED SHELL (app/AppShell.tsx) like every other tab: the shell opens the world, keeps the one clock and the
// one beat, keeps the page's place, shows the founding door to a captain with no house, and draws the overlays once (the arrival
// card, While away, the reward strip). HQ used to stand outside it with its own copy of all of those, so an arrival was announced on
// four tabs and not on HQ.

/** THE LOADING METER'S STEPS (owner, 2026-10-31: "show percentage of its loading time"): the world's three boot completions
 *  (live/loadSteps.ts, which the map composes too) and the city's own step. */
function loadStepsFor(t: ReturnType<typeof useT>, boot: number, hallDone: boolean): readonly LoadStep[] {
  return [...worldLoadSteps(t, boot), { id: 'hall', label: t('city.loadHall'), done: hallDone }]
}

export function CityScreen() {
  const t = useT()
  const [params] = useSearchParams()
  const phase = useWorld((s) => s.phase)
  // THE BOOT'S REAL STEPS, for the loading meter (worldStore's own completion counts).
  const boot = useWorld((s) => s.boot)
  const fleets = useWorld((s) => s.fleets)
  const portByCode = useWorld((s) => s.portByCode)
  const draftFleetId = useCommandDraft((s) => s.fleetId)

  // THE CITY HQ SHOWS: an explicit `?port=` (the Map's "HQ here"), else HER HQ CITY as the server serves it (0509: `world.player().hq`,
  // slot 1) and never a fleet's place. Only where the server names none the old answer stands: the port of the fleet in hand (docked,
  // or where she is bound), else the house's (domain/fleet's `housePortCode`).
  const hqNow = useWorld((s) => s.player?.hq?.at ?? null)
  // a house read that failed leaves `player` null until the next beat: HQ keeps the city it showed, and does not move by itself
  const [hqAt, setHqAt] = useState(hqNow)
  if (hqNow !== null && hqNow !== hqAt) setHqAt(hqNow)
  const explicit = params.get('port')
  const draftPort = fleets.find((f) => f.id === draftFleetId)
  const code = explicit ?? hqAt ?? (draftPort ? fleetPortCode(draftPort) : null) ?? housePortCode(fleets)
  const port = code ? (portByCode[code] ?? null) : null

  // every state draws inside the shell's frame (the bar above, the nav beside), so none is a dead end
  const body =
    phase === 'failed' ? (
      <div className="flex-1 p-gutter">
        <Note tone="danger" code={useWorld.getState().fatal?.code} figures={useWorld.getState().fatal?.figures}>
          {useWorld.getState().fatal?.sentence ?? t('city.failed')}
        </Note>
      </div>
    ) : phase !== 'ready' ? (
      <div className="flex-1 p-gutter">
        <LoadMeter steps={loadStepsFor(t, boot, false)} data-testid="city-load" />
      </div>
    ) : !port || port.kind !== 'HARBOUR' ? (
      <>
        <NoCity fleets={fleets} inHand={draftPort ?? null} />
        <HqSheet />
      </>
    ) : (
      <>
        <CityBody port={port} />
        <HqSheet />
      </>
    )
  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="city-screen">
      {/* a sheet a link asks for (another screen's door to HQ: hqPlace.ts) unfolds in place (components/ui/foldPlace.ts) */}
      <DetailFolds>{body}</DetailFolds>
    </div>
  )
}

/** THE HQ WITH NO CITY IN HAND (2026-11-02): the fleet in hand is bound for a cape or open water and the server names no HQ city, so
 *  there is no harbour to stand in. It says so, and lists YOUR FLEETS, each with what she is doing now (the one fleet row and its
 *  one line, domain/fleet `fleetLine`), the one in hand in gold; a press on a fleet SELECTS her (the command draft's one
 *  selection): bring one that lies in a harbour into hand and the page is that harbour. */
function NoCity({ fleets, inHand }: { fleets: readonly FleetView[]; inHand: FleetView | null }) {
  const t = useT()
  const { nowMs } = useShellState()
  const portByCode = useWorld((s) => s.portByCode)
  const selectFleet = useCommandDraft((s) => s.selectFleet)
  return (
    <div className="flex min-h-0 flex-1 flex-col px-gutter pb-1.5 pt-1.5" data-testid="city-nocity">
      <Note tone="neutral">{t('city.noCity')}</Note>
      {fleets.length > 0 && (
        <section className="mt-2 flex min-h-0 flex-col rounded-tile bg-surface px-gutter pt-1" data-testid="city-nocity-fleets">
          <h2 className="pb-1 text-t-caption text-ink-faint">{t('command.fleets')}</h2>
          <ScrollPane className="min-h-0">
            {fleets.map((f) => {
              const line = fleetLine(f, (code) => portNameOf(portByCode, code), nowMs)
              return (
                <FleetRow
                  key={f.id}
                  size="compact"
                  fleetId={f.id}
                  name={f.name}
                  line={line.text}
                  battle={line.battle} notes={line.notes}
                  chevron
                  tone={f.id === inHand?.id ? 'accent' : 'default'}
                  onPress={() => selectFleet(f.id)}
                  data-testid="city-nocity-fleet"
                />
              )
            })}
          </ScrollPane>
        </section>
      )}
    </div>
  )
}

/** Everything that reads served city data, mounted only once the world is up. */
function CityBody({ port }: { port: SnapshotPort }) {
  const [params] = useSearchParams()
  // `?place=port` (and the other doors): the door a link asks for (cityFaces.ts yardHref), opened once when the link lands. An ask
  // for a hidden door opens nothing (hqPlace.ts `sheetShown`, the one line that holds every sheet): while the launch list hides the
  // plates an address that names a place opens HQ itself, as a hidden part's route does.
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

/** The page: the bar's place, the picture, the week. */
function CityFrame({ port }: { port: SnapshotPort }) {
  return (
    <>
      {/* THE PLACE, ON THE BAR: her city's flag and name, said once */}
      <BarPlace>
        <span className="flex min-w-0 items-center gap-2" data-testid="city-header">
          <PortFlag code={port.code} size="title" />
          {shown('hqBooks') ? (
            <HqCitySwitch port={port} />
          ) : (
            <Clip data-testid="city-name">{port.name}</Clip>
          )}
        </span>
      </BarPlace>
      {/* NO SCROLL ANCHORING (2026-12-04): HQ's page stands where she put it */}
      <div className="bv-scroll h-full min-h-0 flex-1 overflow-y-auto [overflow-anchor:none]" data-sheet="" data-sheet-layout="page" data-testid="city-page">
        <div className="mx-auto flex w-full max-w-[100rem] flex-col gap-3 px-gutter pb-10 lg:gap-4">
          {/* HQ's top slot: a fold opened from no part of HQ (a link's sheet) unfolds here, at the picture's foot */}
          <div>
            <HqPicture port={port} />
            <div data-fold-slot="top" />
          </div>
          <HqWeek />
          {shown('hqBooks') && <HqBooks port={port} />}
        </div>
      </div>
    </>
  )
}

/** Her city's name as the switch to her other HQ cities (hidden with `hqBooks`). */
function HqCitySwitch({ port }: { port: SnapshotPort }) {
  const [hqList, setHqList] = useState(false)
  return (
    <>
      {hqList && <HqCitiesPage here={port.code} onClose={() => setHqList(false)} />}
      <HqCityName port={port} onOpen={() => setHqList(true)} />
    </>
  )
}

/** HQ'S BOOKS' DOOR (slice 2, X2): Invest folds open in place. X6 (live/levelGate.ts): a door the gate holds stands dimmed. */
const HQ_DOORS: readonly { id: 'invest'; icon: IconName; label: TKey }[] = [{ id: 'invest', icon: 'invest', label: 'command.f_invest' }]

/** HQ'S OLD DESK AND BOOKS, hidden with `hqBooks` (their reads are asked only here, so hidden they are not asked): the hero figure,
 *  her rank and the worker rows (HqDesk.tsx), the company's books (corp/HqCompany.tsx) and the books' door. */
function HqBooks({ port }: { port: SnapshotPort }) {
  const t = useT()
  const locale = useLocale()
  const gate = useLevelGate()
  const doors = HQ_DOORS.filter((d) => gate.offers(d.id))
  // THE BOARD IS READ ONCE (useBoard: one world.company_rate question) and handed to the desk and the books; the money once
  const board = useBoard()
  const money = useMoney(board)
  return (
    <>
      <HqDesk board={board} money={money} />
      <HqCompany port={port} money={money} />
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
    </>
  )
}
