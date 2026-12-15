import { useEffect } from 'react'
import { CargoRows } from '../../../components/goods'
import { CargoBar, Figure, Icon, Row, SheetSection, SkillTile } from '../../../components/ui'
import { fleetCargo, fleetCrew, fleetHoldBreakdown, fleetHoldTotal, fleetHoldUsed } from '../../../domain/fleet'
import { formatFixed, formatInt, formatPrice } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import type { FleetView, SkillEffect } from '../../../lib/rpc'
import { useCrewCost } from '../../../live/useCrewCost'
import { useWorld } from '../../../live/worldStore'
import { CrewHint } from '../../../live/CrewHint'
import { shown } from '../../../app/launchList'

// THE SHIP, UNDER THE ORDERS ON BUY (owner row 233, 2026-10-27: *"in command buy, below orders i want there to be a
// ship info - cargo. crews, provision, buying related skills?"*).
//
// NOTHING HERE IS NEW: every row is a reading the game already serves, drawn by the primitive that draws it elsewhere.
//   CARGO     FleetView.free_hold over the hulls' hold (CargoBar), the goods aboard (CargoRows) — as FLEETS draws them
//   CREW      fleetCrew (domain/fleet), the same fold the Inn and FLEETS read
//   WAGES     world.crew_cost for the crew aboard (useCrewCost) — the server's sum, never a rate times a count
//   STORES    FleetView.endurance_days; PROVISIONS the water and food tuns (fleetHoldBreakdown) — they share the hold
//   SKILLS    world.skills(): the skills whose served effect prices a purchase — SPREAD (Haggling: a cut off the port's
//             spread) and TRADE_CAP (Accounting: the daily buying cap) — that a rule reads (takes_effect). None → no row.
const BUYING: readonly SkillEffect[] = ['SPREAD', 'TRADE_CAP']

//
// IN THE WIDE DESK'S IDLE RIGHT PANE (`aside`, 2026-11-13) the block is the same readings, set to fit the pane without scrolling
// at 1,280 × 800 (it was 892 px in a 626-px pane):
//   · NO HOLD BAR: the desk's top bar, on the same glass, already prints "Cargo 4 / 180 tons" with the same bar;
//   · NO "No cargo." LINE: an empty hold is said by that figure. Goods aboard are listed as before;
//   · THE SKILLS STAND TWO TO A LINE at the block's own edges (they were one to a line, 32 px in from each side). A tile is never
//     narrower than its name's longest word (`min-w-min`, `break-keep`), so a long name takes a line of its own and is not cut.
// EACH ROW LEADS WITH ITS MARK (visual pass 2, 2026-11-23): crew, coin, cask and hold, the glyphs the desk's top strip and the Fleets tab
// already give these facts, so the block is found by its marks.
export function ShipInfo({ fleet, aside = false }: { fleet: FleetView; aside?: boolean }) {
  const t = useT()
  const goodByCode = useWorld((s) => s.goodByCode)
  const book = useWorld((s) => s.skills)
  const loadSkills = useWorld((s) => s.loadSkills)
  useEffect(() => {
    // the skills read is asked only while the launch list shows `skills` (B1)
    if (!book && shown('skills')) void loadSkills()
  }, [book, loadSkills])

  const crew = fleetCrew(fleet)
  const wages = useCrewCost(fleet.id, null).cost
  const hold = fleetHoldBreakdown(fleet)
  const skills = book && shown('skills') ? book.skills.filter((s) => BUYING.includes(s.effect) && s.takes_effect) : []
  const cargo = fleetCargo(fleet)

  return (
    <SheetSection heading={t('desk.ship')} surface data-testid="buy-ship">
      {!aside && (
        <div className="px-4 py-3">
          <CargoBar used={fleetHoldUsed(fleet)} total={fleetHoldTotal(fleet)} free={fleet.free_hold} />
        </div>
      )}
      {(!aside || cargo.length > 0) && (
        <CargoRows
          rows={cargo.map((line) => ({
            code: line.code,
            name: goodByCode[line.code]?.name ?? line.code,
            category: goodByCode[line.code]?.category ?? '',
            class: goodByCode[line.code]?.class,
            qty: line.qty,
          }))}
          totalTons={hold.goodsT}
          testId="buy-ship-cargo"
        />
      )}
      <Row
        mark={<Icon name="crew" size={20} className="text-accent" />}
        label={t('fleets.crew')}
        // ONE READING OF THE CREW (2026-11-23, finding 15): "Crew 8/20" here beside the sheet's "Crew needed 8 / 8" read as two counts.
        // Here: who is aboard and the room for more; the sheet says what the voyage needs.
        value={<Figure value={t('desk.crewRoom', { n: formatInt(crew.aboard), max: formatInt(crew.max) })} tone={crew.short > 0 ? 'danger' : 'ink'} />}
        data-testid="buy-ship-crew"
      />
      {/* the red crew line's next step: the hands she lacks and the one press that hires them (2026-11-23, finding 26) */}
      <CrewHint fleet={fleet} className="px-4" />
      {wages !== null && (
        <Row mark={<Icon name="coin" size={20} className="text-accent" />} label={t('desk.wages')} value={<Figure value={formatPrice(wages.per_day)} unit={t('desk.perDay')} />} data-testid="buy-ship-wages" />
      )}
      <Row
        mark={<Icon name="cask" size={20} className="text-accent" />}
        label={t('desk.stores')}
        value={<Figure value={formatFixed(fleet.endurance_days, 1)} unit={t('fleets.unitDays')} />}
        data-testid="buy-ship-stores"
      />
      <Row
        mark={<Icon name="hold" size={20} className="text-accent" />}
        label={t('desk.provisions')}
        value={<Figure value={formatFixed(hold.provisionsT, 1)} unit={t('fleets.unitTons')} />}
        hairline={skills.length > 0}
        data-testid="buy-ship-provisions"
      />
      {book && skills.length > 0 && (
        // TWO TILES A LINE ONLY WHERE THE BLOCK ITSELF HAS THE ROOM (28 rem), asked of the block and not of the glass: in the wide
        // desk's right pane (2026-11-13) the block is 318 px on a 1,280-px glass, and two tiles there were 97 px each, a long
        // name standing past its tile (tests/names.whole.spec.ts).
        <div className={aside ? 'py-3' : '@container px-4 pb-3'} data-testid="buy-ship-skills" aria-label={t('port.skills')}>
          <div className={aside ? 'flex flex-wrap gap-2 break-keep *:min-w-min *:flex-[1_1_7rem]' : 'grid grid-cols-1 gap-2 @md:grid-cols-2'}>
            {skills.map((sk) => (
              <SkillTile key={sk.code} code={sk.code} name={sk.name} level={sk.level} max={book.max_level} />
            ))}
          </div>
        </div>
      )}
    </SheetSection>
  )
}
