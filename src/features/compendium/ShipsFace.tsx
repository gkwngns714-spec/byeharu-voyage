import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { ALL, Desk, DeskRows, Facts, FactsLine, FilterBar, Figure, FigurePair, Hairline, Hint, PageSplit, PaperFold, RankBars, Row, ShipMark, hullOfTier, type IconName } from '../../components/ui'
import { CargoHull, NavyHull, PirateHull } from '../../live/CargoHull'
import { hullTierOf } from '../../chart'
import { ShipsKey } from '../../live/ShipsKey'
import { useServedRead } from '../../live/useServedRead'
import { formatFixed, formatInt, formatKnots, formatOfTotal, formatTons } from '../../lib/format'
import { worldStatsNow, type CrownHull, type SnapshotShipClass, type StatsNow } from '../../lib/rpc'
import { fold, foldedMatch } from '../../lib/text'
import { HullCountry } from '../../live/HullCountry'
import { CROWN_WORD } from '../../live/crownWord'
import { HullCrown } from '../../live/HullCrown'
import { HullTech } from '../../live/HullTech'
import { HullJob } from '../../live/HullJob'
import { hullJobOf, hullJobWord } from '../../live/hullJobWord'
import { HullFight } from '../../live/HullFight'
import type { HullJobCode } from '../../live/hullJobs.generated'
import { nationNameOf, useWorld } from '../../live/worldStore'
import { optionsOf } from './codexFilters'
import { NoAnswer } from './NoAnswer'
import { usePaperOpen } from './paperOpen'
import { useT, t as tNow, translateMaybe, getLocale } from '../../lib/i18n'

// THE SHIPS FACE — every class of hull, as the shipwright rates her, ON THE PAGE (renewal 2026-12-03: the desk, and every hull drawn
// as her side-view hull). MAIN | SIDE: MAIN is the list — a row a class, the filters one line of pickers in its header, the search on
// its title line, the rows in as many columns as the main holds; the SIDE holds the key to the ship pictures, the crowns' ships and
// the two figures a hull is chosen by AS GRAPHICS — the biggest holds and the fastest hulls among the classes the filters leave, five
// each, ranked bars. A press on a row unfolds the class's paper under it and moves nothing above or beside it.
//
// HOLD, SPEED, CREW, AND NOTHING ELSE ON THE ROW (docs/UI_DIRECTION.md §6). `build 40 h` and
// `cost 2,400 d.` described hulls no order can commission — domain/fleet/statGloss.ts says so in
// its own header — and guns arm a combat the game does not have. A stat the rules do not read is
// a stat the player cannot use. Hull IS read (repair reads condition), so it is on the paper with the
// tier. Draft is shown there as a fact of the hull only — 0139 removed the gate that read it.
//
// SERVED ORDER: the snapshot serves ship classes by tier (0009:97) — the catalogue's own ladder. The two boards are
// sorted on a served figure, which is presentation, not authorship.
//
// THE COUNTRY (0130): each class arrives with its line's flag nation; the row and the paper print
// it through the one renderer, HullCountry.
//
// A CROWN'S SHIP (0332): the cargo ship and the navy ship are classes of this list, named by the server (`crown`): a badge on the row, a filter, the
// search, a figure of the paper, and the two blocks at the side say which class to build.
//
// THE GRID (0135, Wave A: 55 hulls): four filters — country (line), size, role, tech — each a picker
// of the values the SERVED classes carry (`line`, `size`, `role`, `tech` on the snapshot), plus
// "All". Nothing is offered that no served hull has; the words for a size, a role and a tech are
// the ones below and nowhere else. 0366: a fifth, the JOB under the role (HullJob), for the classes that have one.

const EMPTY: readonly SnapshotShipClass[] = []
/** How many hulls a board ranks. */
const BOARD = 5

/** The words for the served size (`class_profile.size`), role and tech. */
// Keys in the codex dictionary (`size_3`, `role_trade`, `tech_F`); a value with no entry prints as served.
const word = (key: string, served: string) => translateMaybe(getLocale(), 'codex', key) ?? served
const sizeWord = (n: number | null | undefined) => (n == null ? null : word(`size_${n}`, String(n)))
const roleWord = (r: string | null | undefined) => (r == null ? null : word(`role_${r}`, r))
const familyWord = (f: string) => word(`family_${f.toLowerCase().replace(/[^a-z]+/g, '_')}`, f)
const rigWord = (r: string) => word(`rig_${r.toLowerCase().replace(/[^a-z]+/g, '_')}`, r)
const techWord = (t: string | null | undefined) => (t == null ? null : word(`tech_${t}`, t))
const crownWord = (c: CrownHull) => tNow(CROWN_WORD[c])
/** 0366: the word of a class's job, or nothing: for the search. */
const jobWordOf = (code: string) => {
  const job = hullJobOf(code)
  return job ? hullJobWord(job) : ''
}

type Filters = { line: string; size: string; role: string; job: string; tech: string; crown: string }
const NO_FILTER: Filters = { line: ALL, size: ALL, role: ALL, job: ALL, tech: ALL, crown: ALL }

/** ONE CROWN'S SHIP, as a block of the desk: her drawn hull, how many sail, what she is for, and which class builds her. */
function CrownBlock({ title, icon, hull, count, note, buildAs, ...rest }: { title: string; icon: IconName; hull: ReactNode; count: number; note: string; buildAs?: ReactNode } & { 'data-testid': string }) {
  return (
    <Desk icon={icon} title={title} {...rest}>
      <div className="flex items-center gap-3">
        {hull}
        <div className="min-w-0">
          <Figure value={formatInt(count)} />
          <Hint>{note}</Hint>
          {buildAs}
        </div>
      </div>
    </Desk>
  )
}

/** 0310: THE CARGO SHIP, ONCE ONE EXISTS. The crown's fleet is no row of the list; asked once, on the face's mount. 0332: a company can build her class, and the block says which. */
function CargoShipEntry({ classes }: { classes: readonly SnapshotShipClass[] }) {
  const t = useT()
  const buildAs = (crown: CrownHull) => {
    const names = classes.filter((c) => c.crown === crown).map((c) => c.name)
    return names.length > 0 ? <Hint data-testid="codex-build-as">{t('codex.buildAs', { names: names.join(', ') })}</Hint> : null
  }
  const view = useServedRead<StatsNow>('codex-cargo', worldStatsNow, { name: 'worldStatsNow', trigger: 0 }).view
  return (
    <>
      {view?.cargo_ships ? (
        <CrownBlock title={t('map.cargoShip')} icon="ship" hull={<CargoHull size={64} />} count={view.cargo_ships} note={t('codex.cargoNote')} buildAs={buildAs('CARGO')} data-testid="codex-cargo-ship" />
      ) : null}
      {view?.navy_ships ? (
        <CrownBlock title={t('map.navyShip')} icon="navy" hull={<NavyHull size={64} />} count={view.navy_ships} note={t('codex.navyNote')} buildAs={buildAs('NAVY')} data-testid="codex-navy-ship" />
      ) : null}
      {view?.pirate_ships ? (
        // 0339: the pirate ship, served only while one is at work. Nobody builds her: no "build as" line.
        <CrownBlock title={t('map.pirateShip')} icon="pirate" hull={<PirateHull size={64} />} count={view.pirate_ships} note={t('codex.pirateNote')} data-testid="codex-pirate-ship" />
      ) : null}
    </>
  )
}

/** HER DRAWN HULL: the side view FleetPicture draws a ship of her class with, by the chart's one rule from a served class to her tier
 *  (`hullTierOf`, off her served size) and the art's one rule from a tier to a hull (`hullOfTier`). */
const hullOf = (code: string) => hullOfTier(hullTierOf(code))
/** A row's hull is as LARGE AS HER TIER, px, so a sloop reads small beside a flagship before a figure is read; each stands on the
 *  foot of one box, so the names beside them start on one line. */
const ROW_HULL = { 1: 48, 2: 60, 3: 72, 4: 84 } as const
function RowHull({ code }: { code: string }) {
  return (
    <span className="flex w-[5.25rem] shrink-0 items-end justify-center" data-testid="ship-hull" data-tier={hullTierOf(code) ?? undefined}>
      <ShipMark hull={hullOf(code)} size={ROW_HULL[hullTierOf(code) ?? 1]} />
    </span>
  )
}

export function ShipsFace({ query, search }: { query: string; search: ReactNode }) {
  const t = useT()
  const snapshot = useWorld((s) => s.snapshot)
  const nationByCode = useWorld((s) => s.nationByCode)
  const classes = snapshot?.ship_classes ?? EMPTY
  const paper = usePaperOpen()

  const [filters, setFilters] = useState<Filters>(NO_FILTER)

  const facets = useMemo(
    () => ({
      line: optionsOf(tNow('codex.country'), classes, (s) => s.line ?? null, (v, s) => (s.line_nation ? nationNameOf(nationByCode, s.line_nation) : v)),
      size: optionsOf(tNow('codex.size'), classes, (s) => (s.size == null ? null : String(s.size)), (v) => sizeWord(Number(v)) ?? v, (a, b) => Number(a) - Number(b)),
      role: optionsOf(tNow('codex.role'), classes, (s) => s.role ?? null, (v) => roleWord(v) ?? v, (a, b) => a.localeCompare(b)),
      // 0366: the job under the role (Raider, Gunship, Boarder, Line ship, Escort, Armed trader, Cargo), of the classes that have one
      job: optionsOf(tNow('codex.hullJob'), classes, (s) => hullJobOf(s.code), (v) => hullJobWord(v as HullJobCode), (a, b) => a.localeCompare(b)),
      tech: optionsOf(tNow('codex.tech'), classes, (s) => s.tech ?? null, (v) => techWord(v) ?? v, (a, b) => a.localeCompare(b)),
      crown: optionsOf(tNow('codex.type'), classes, (s) => s.crown ?? null, (v) => crownWord(v as CrownHull), (a, b) => a.localeCompare(b)),
    }),
    [classes, nationByCode],
  )

  const rows = useMemo(() => {
    const needle = fold(query.trim())
    return classes.filter(
      (s) =>
        foldedMatch(needle, s.name, s.code, s.family, s.rig, s.crown ? crownWord(s.crown) : '', jobWordOf(s.code)) &&
        (filters.line === ALL || s.line === filters.line) &&
        (filters.size === ALL || String(s.size) === filters.size) &&
        (filters.role === ALL || s.role === filters.role) &&
        (filters.job === ALL || hullJobOf(s.code) === filters.job) &&
        (filters.tech === ALL || s.tech === filters.tech) &&
        (filters.crown === ALL || s.crown === filters.crown),
    )
  }, [classes, query, filters])

  // THE TWO BOARDS: the biggest holds and the fastest hulls among the rows on the face, the name breaking a tie
  const byHold = useMemo(() => [...rows].sort((a, b) => b.hold - a.hold || a.name.localeCompare(b.name)).slice(0, BOARD), [rows])
  const bySpeed = useMemo(() => [...rows].sort((a, b) => b.speed_kn - a.speed_kn || a.name.localeCompare(b.name)).slice(0, BOARD), [rows])

  const picks = (['line', 'size', 'role', 'job', 'tech', 'crown'] as const)
    .filter((k) => facets[k].length > 2)
    .map((k) => ({
      id: k,
      label: t(({ line: 'codex.country', size: 'codex.size', role: 'codex.role', job: 'codex.hullJob', tech: 'codex.tech', crown: 'codex.type' } as const)[k]),
      options: facets[k],
      value: filters[k],
      onChange: (v: string) => setFilters((f) => ({ ...f, [k]: v })),
    }))

  return (
    <>
      <PageSplit
        data-testid="codex-ships"
        // no `sideFirst`: on a phone the boards stand AFTER the list — the Codex's purpose is the list, and its first rows are on the first glass
        main={
          <DeskRows
            icon="ship"
            title={t('codex.ships')}
            count={formatInt(rows.length)}
            trailing={search}
            controls={picks.length > 0 ? <FilterBar compact data-testid="ship-filters" picks={picks} /> : undefined}
            data-testid="codex-list"
          >
            {rows.length === 0 ? (
              <NoAnswer />
            ) : (
              rows.map((s) => (
                <Fragment key={s.code}>
                  <Row
                    mark={<RowHull code={s.code} />}
                    // THE NAME IS NEVER CUT: the row's first line is the name and the hold; the speed leads the facts line under it
                    label={s.name}
                    value={<Figure value={formatInt(s.hold)} unit={t('trade.tonsUnit')} />}
                    chevron
                    folds={paper.isOpen(s.code)}
                    // at 320 px "Spiegelretourschip" had 101 px beside the hold and was turned inside the word: there the hold
                    // goes under the name (Row, `wholeName`)
                    wholeName
                    hairline={false}
                    onClick={() => paper.press(s.code)}
                    data-testid="ship-tile"
                  >
                    <FactsLine>
                      <Figure value={formatFixed(s.speed_kn, 1)} unit={t('trade.knotsUnit')} />
                      {s.line_nation && <HullCountry nation={s.line_nation} compact />}
                      <HullTech tech={s.tech} />
                      <HullCrown crown={s.crown} />
                      <HullJob code={s.code} />
                      <Facts items={[sizeWord(s.size), roleWord(s.role), familyWord(s.family), rigWord(s.rig)]} />
                      <span className="whitespace-nowrap">{t('codex.crewOf', { n: formatOfTotal(s.crew_required, s.crew_max) })}</span>
                    </FactsLine>
                  </Row>
                  {paper.isOpen(s.code) && <ShipPaper cls={s} onClose={paper.close} />}
                </Fragment>
              ))
            )}
          </DeskRows>
        }
        side={
          <>
            <ShipsKey />
            <CargoShipEntry classes={classes} />
            <Desk icon="hold" title={t('codex.biggestCargo')} data-testid="codex-ships-cargo">
              <RankBars
                rules={false}
                format={formatInt}
                empty={t('codex.noMatches')}
                rows={byHold.map((s) => ({ id: s.code, label: s.name, value: s.hold, text: formatTons(s.hold) }))}
              />
            </Desk>
            <Desk icon="speed" title={t('codex.fastest')} data-testid="codex-ships-speed">
              <RankBars
                rules={false}
                format={formatInt}
                empty={t('codex.noMatches')}
                rows={bySpeed.map((s) => ({ id: s.code, label: s.name, value: s.speed_kn, text: formatKnots(s.speed_kn) }))}
              />
            </Desk>
          </>
        }
      />
    </>
  )
}

/** A HULL CLASS, ON HER PAPER: her large drawn hull, her name, her hold, and every figure the shipwright rates her by. */
function ShipPaper({ cls, onClose }: { cls: SnapshotShipClass; onClose: () => void }) {
  const t = useT()
  return (
    <PaperFold
      name={cls.name}
      lead={<ShipMark hull={hullOf(cls.code)} size={88} ink />}
      trailing={<FigurePair label={t('codex.cargo')} value={formatInt(cls.hold)} unit={t('codex.tons')} size="figure" align="end" />}
      onClose={onClose}
      data-testid="ship-tray"
    >
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        {cls.crown && <FigurePair label={t('codex.type')} value={<HullCrown crown={cls.crown} />} />}
        {cls.line_nation && <FigurePair label={t('codex.country')} value={<HullCountry nation={cls.line_nation} />} />}
        {cls.size != null && <FigurePair label={t('codex.size')} value={sizeWord(cls.size)} />}
        {cls.role && <FigurePair label={t('codex.role')} value={roleWord(cls.role)} />}
        {hullJobOf(cls.code) && <FigurePair label={t('codex.hullJob')} value={<HullJob code={cls.code} />} data-testid="codex-ship-job" />}
        {cls.tech && <FigurePair label={t('codex.tech')} value={techWord(cls.tech)} />}
      </div>
      <Hairline />
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        <FigurePair label={t('codex.speed')} value={formatFixed(cls.speed_kn, 1)} unit={t('codex.knots')} size="figure" />
        {/* crew she must have / berths she carries — two served figures, one pair. */}
        <FigurePair label={t('codex.crewNeeded')} value={formatOfTotal(cls.crew_required, cls.crew_max)} size="figure" />
        <FigurePair label={t('codex.draft')} value={formatInt(cls.draft)} size="figure" />
        <FigurePair label={t('codex.hull')} value={formatInt(cls.durability)} size="figure" />
        {/* 0215: what the sea conditions read of her. A fleet's figure is the average of her ships' (the Seas face). */}
        {cls.wave != null && <FigurePair label={t('desk.waveResistance')} value={formatInt(cls.wave)} size="figure" data-testid="codex-ship-wave" />}
        <FigurePair label={t('codex.class')} value={formatInt(cls.tier)} size="figure" />
      </div>
      {/* 0366: the five figures the fight reads, as the class has them */}
      <div className="max-w-sm">
        <HullFight cls={cls} />
      </div>
      {cls.crown && <Hint data-testid="codex-crown-build">{t('codex.crownBuild')}</Hint>}
      <Hint>{t('codex.baseFigures')}</Hint>
    </PaperFold>
  )
}
