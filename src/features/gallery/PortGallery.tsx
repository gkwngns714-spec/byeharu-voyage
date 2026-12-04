import { useState, type ReactNode } from 'react'
import {
  ActCell,
  ActPair,
  Bar,
  Button,
  Chip,
  ChoiceRows,
  CompassRose,
  Crate,
  FleetPicture,
  DetailFolds,
  Empty,
  FOLD,
  Figure,
  FigurePair,
  FoldArea,
  FoldMark,
  Hairline,
  InFold,
  MarketScene,
  Paper,
  PaperChartFrame,
  Plate,
  PortScene,
  Row,
  SheetSection,
  ShipMark,
  StateGlyph,
  Stepper,
  Tile,
  type BerthState,
  type FleetPictureShip,
  type ShipKind,
  type SkylineKind,
} from '../../components/ui'
import { registerHullClasses, SmallPaperChart } from '../../chart'
import { COIN } from '../../lib/format'

// THE PORT'S GALLERY (2026-12-03, docs/design/renewal-2026-12-03/b-port.md): every new primitive and every picture of the
// renewal, in every state, on the /ui page. The gallery is the proof a primitive can be measured before a screen is built from
// it (tests/primitives.geometry.spec.ts reads this page): each block carries a `data-testid` the spec finds.
// The words here are the gallery's own (it is a workshop page, English only, never shown to a player).

const SWATCHES: readonly (readonly [name: string, bg: string, ink: string])[] = [
  ['night', 'bg-night', 'text-ink'],
  ['night-deep', 'bg-night-deep', 'text-ink'],
  ['desk', 'bg-desk', 'text-ink'],
  ['desk-raised', 'bg-desk-raised', 'text-ink'],
  ['brass', 'bg-brass', 'text-brass-ink'],
  ['brass-light', 'bg-brass-light', 'text-brass-ink'],
  ['brass-dark', 'bg-brass-dark', 'text-night'],
  ['paper', 'bg-paper', 'text-paper-ink'],
  ['paper-ink', 'bg-paper-ink', 'text-paper'],
  ['gain', 'bg-gain', 'text-night'],
  ['loss', 'bg-loss', 'text-night'],
  ['paper-gain', 'bg-paper-gain', 'text-paper'],
  ['paper-loss', 'bg-paper-loss', 'text-paper'],
  ['at-sea', 'bg-at-sea', 'text-night'],
  ['chart-sea', 'bg-paper-chart-sea', 'text-paper-ink'],
  ['chart-land', 'bg-paper-chart-land', 'text-paper-ink'],
]

const TYPE: readonly (readonly [cls: string, sample: string])[] = [
  ['text-t-caption', '13 caption'],
  ['text-t-label', '14 label'],
  ['text-t-body', '16 body'],
  ['text-t-heading font-name', '20 Name face'],
  ['text-t-figure', '26 figure'],
  ['text-t-hero', '34 hero'],
  ['text-t-grand', '44 grand'],
]

const KINDS: readonly SkylineKind[] = ['latin', 'northern', 'islamic', 'tropical', 'indic', 'eastern']
const HOURS: readonly (readonly [hour: number, word: string])[] = [
  [6, 'dawn'],
  [12, 'day'],
  [18, 'dusk'],
  [23, 'night'],
]
const HULLS: readonly ShipKind[] = ['pinnace', 'caravel', 'nau']

// THE GALLERY'S FLEETS. A fleet's hulls are her served classes (FleetPicture `fleetHullsOf`, through the chart's `hullTierOf`), and a
// class is known once a snapshot has named it: the world store does that in the game, the gallery names the three it draws here
// (a barca is a sloop, a carlat a brig, a nau a frigate), so the page still reads no store.
registerHullClasses([
  { code: 'barca', rig: 'fore', tier: 1, size: 1 },
  { code: 'carlat', rig: 'fore', tier: 2, size: 2 },
  { code: 'nau', rig: 'square', tier: 3, size: 3 },
])
/** A served fleet's ships (`FleetView.ships`), the first her flagship. */
const shipsOf = (fleet: string, codes: readonly string[]): FleetPictureShip[] =>
  codes.map((class_code, i) => ({ id: `${fleet}-${i}`, class_code, is_flagship: i === 0 }))
const GAIVOTA = shipsOf('gaivota', ['carlat'])
const ANDORINHA = shipsOf('andorinha', ['nau', 'barca'])
const CEGONHA = shipsOf('cegonha', ['carlat', 'nau', 'barca', 'carlat'])
const ARMADA = shipsOf('armada', ['nau', 'nau', 'carlat', 'barca', 'carlat', 'barca', 'nau', 'barca', 'carlat'])
const FLEETS: readonly (readonly [name: string, ships: FleetPictureShip[], state: BerthState])[] = [
  ['Gaivota', GAIVOTA, 'idle'],
  ['Andorinha', ANDORINHA, 'loading'],
  ['Cegonha', CEGONHA, 'sea'],
  ['Armada de Santa Maria', ARMADA, 'idle'],
]

// Lisbon to Seville by sea: down the coast, round Cape St Vincent, along the Algarve and up the Guadalquivir. A gallery's
// fixture (in the game the course is the served one).
const LISBON = { name: 'Lisbon', lat: 38.71, lon: -9.14 }
const SEVILLE = { name: 'Seville', lat: 37.38, lon: -5.99 }
// the longest harbour names the world is seeded with (data/ports.json), on the bill's own sheet: none may be cut or leave the sheet
const LONG_NAMES = [
  [
    { name: 'Santa Cruz de Tenerife', lat: 28.47, lon: -16.25 },
    { name: 'Sanlucar de Barrameda', lat: 36.78, lon: -6.35 },
  ],
  [
    { name: 'Lisbon', lat: 38.71, lon: -9.14 },
    { name: 'Machilipatnam', lat: 16.17, lon: 81.13 },
  ],
  [
    { name: 'Kingston upon Hull', lat: 53.74, lon: -0.33 },
    { name: 'Longyearbyen', lat: 78.22, lon: 15.63 },
  ],
] as const
const COURSE = [
  { lat: 38.71, lon: -9.14 },
  { lat: 38.6, lon: -9.5 },
  { lat: 37.9, lon: -9.3 },
  { lat: 37.0, lon: -9.2 },
  { lat: 36.85, lon: -8.6 },
  { lat: 36.8, lon: -7.4 },
  { lat: 36.75, lon: -6.5 },
  { lat: 36.95, lon: -6.25 },
  { lat: 37.38, lon: -5.99 },
]

function Block({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-t-caption text-ink-muted">{name}</span>
      {children}
    </div>
  )
}

export function PortGallery() {
  const [door, setDoor] = useState('market')
  const [sell, setSell] = useState<string | null>('seville')
  const [qty, setQty] = useState(96)
  const [chip, setChip] = useState('Lisbon')
  const [berth, setBerth] = useState<string | null>(null)
  const [fold, setFold] = useState(false)

  return (
    <>
      <SheetSection heading="Palette" data-testid="gallery-palette">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
          {SWATCHES.map(([name, bg, ink]) => (
            <span key={name} className={`flex min-h-11 items-center rounded-plate border border-edge px-2 text-t-caption ${bg} ${ink}`} data-swatch={name}>
              {name}
            </span>
          ))}
        </div>
      </SheetSection>

      <SheetSection heading="Type" data-testid="gallery-type">
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
          {TYPE.map(([cls, sample]) => (
            <span key={cls} className={`${cls} text-ink`} data-type-step={cls.split(' ')[0]}>
              {sample}
            </span>
          ))}
        </div>
      </SheetSection>

      <SheetSection heading="Plate" data-testid="gallery-plate">
        <div className="flex flex-wrap items-end gap-3">
          <Plate label="Market" data-testid="gallery-plate-still">
            12 goods
          </Plate>
          <Plate label="Idle" name>
            Gaivota
          </Plate>
          <Plate>1,240</Plate>
          <Plate label="Market" on={door === 'market'} onClick={() => setDoor('market')} aria-pressed={door === 'market'} data-testid="gallery-plate-press">
            12
          </Plate>
          <Plate label="Inn" on={door === 'inn'} onClick={() => setDoor('inn')} aria-pressed={door === 'inn'} data-testid="gallery-plate-press-2">
            3
          </Plate>
        </div>
      </SheetSection>

      <SheetSection heading="Figure pair and Hairline" data-testid="gallery-figures">
        <div className="flex flex-wrap items-stretch gap-x-5 gap-y-3" data-testid="gallery-figure-row">
          <FigurePair label="Income" value="+4,820" unit="/ hour" size="grand" tone="success" data-testid="gallery-figure-grand" />
          <Hairline upright />
          <FigurePair label="Purse" value="128,400" unit={COIN} size="hero" />
          <Hairline upright />
          <FigurePair label="Cargo" value="120 / 400" size="figure" />
          <Hairline upright />
          <FigurePair label="Buy" value="1,240" />
          <FigurePair label="Sell" value="1,610" tone="success" align="end" />
        </div>
        <Hairline className="my-3" />
        <div className="flex flex-wrap items-center gap-4">
          <StateGlyph state="idle" />
          <StateGlyph state="loading" />
          <StateGlyph state="sea" />
          <StateGlyph state="sea" wordless />
        </div>
      </SheetSection>

      <SheetSection heading="Brass button" data-testid="gallery-brass">
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="primary" size="lg" data-testid="gallery-brass-lg">
            Sail
          </Button>
          <Button variant="primary">Buy</Button>
          <Button variant="primary" size="sm" data-testid="gallery-brass-sm">
            Start
          </Button>
          <Button variant="primary" size="lg" disabled data-testid="gallery-brass-dead">
            Sail
          </Button>
          <Button variant="primary" busy busyLabel="Sailing">
            Sail
          </Button>
          <Button data-testid="gallery-line">Routes</Button>
          <Button disabled data-testid="gallery-line-dead">
            Routes
          </Button>
          <Button variant="tonal">Assign</Button>
          <Button variant="quiet">Cancel</Button>
          <Button variant="destructive">Scrap</Button>
        </div>
      </SheetSection>

      {/* DEAD IS READABLE AND LOOKS DEAD (dead.ts): the one recipe on every primitive that can be disabled */}
      <SheetSection heading="Dead" data-testid="gallery-dead">
        <div className="flex max-w-md flex-col gap-3">
          <ActPair>
            <ActCell label="buy" figure={<Figure value="1,240" tone="success" />} onPress={() => {}} dead={null} />
            <ActCell label="sell" figure={<Figure value="1,610" tone="success" />} onPress={() => {}} dead="none on board" data-testid="gallery-dead-cell" />
          </ActPair>
          <Row label="Seville" value={<Figure value="1,610" tone="success" />} onClick={() => {}} disabled data-testid="gallery-dead-row">
            Too far
          </Row>
          <Tile name="Raw Silk" meta="textile" tap="whole" onClick={() => {}} disabled figure={<Figure value="1,240" tone="accent" />} data-testid="gallery-dead-tile" />
        </div>
      </SheetSection>

      {/* A FOLD OPENS UNDER WHAT WAS PRESSED AND SCROLLS NOTHING (Fold.tsx): the press stays under the finger; closed, the page is where it was */}
      <SheetSection heading="Fold" data-testid="gallery-fold-section">
        <DetailFolds>
          <FoldArea name="gallery">
            <Button {...FOLD} onClick={() => setFold((v) => !v)} data-testid="gallery-fold-press">
              Report
              <FoldMark />
            </Button>
            {fold && (
              <InFold className="mt-2" data-testid="gallery-fold">
                <div className="flex min-h-[40rem] flex-col gap-3 py-2">
                  <FigurePair label="Income" value="+4,820" tone="success" size="figure" />
                  <Hairline />
                  <FigurePair label="Cost" value="1,240" />
                </div>
              </InFold>
            )}
          </FoldArea>
        </DetailFolds>
      </SheetSection>

      <SheetSection heading="Thick bars" data-testid="gallery-bars">
        <div className="flex max-w-md flex-col gap-3">
          <Bar pct={64} tone="accent" label="work" figure={<Figure value="64" unit="%" />} figureCol="sm" />
          <Bar pct={58} tone="info" label="voyage" figure={<Figure value="3" unit="min" />} figureCol="sm" />
          <Bar pct={82} tone="success" label="gain" figure={<Figure value="+820" tone="success" />} figureCol="sm" />
          <Bar pct={30} tone="neutral" label="hold" figure={<Figure value="120" unit="t" />} figureCol="sm" />
          <Bar pct={40} pending={25} tone="neutral" label="hold, staged" figure={<Figure value="260" unit="t" />} figureCol="sm" />
          <Bar pct={70} tone="warning" label="warning" />
          <Bar pct={20} tone="danger" label="danger" />
          <Bar value={3} of={8} tone="accent" label="segments" />
          <Bar value={0} of={5} tone="accent" label="segments, none filled" data-testid="gallery-bar-empty" />
          <Bar pct={36} tone="accent" size="thin" label="thin" data-testid="gallery-bar-thin" />
          <Bar pct={36} tone="accent" size="tall" label="tall" />
        </div>
      </SheetSection>

      <SheetSection heading="Crate, chips, empty" data-testid="gallery-crates">
        <div className="flex flex-wrap items-center gap-3">
          <Crate code="black-pepper" category="spice" size="sm" label="Black Pepper" />
          <Crate code="raw-silk" category="textile" label="Raw Silk" data-testid="gallery-crate" />
          <Crate code="wine" category="drink" size="lg" label="Wine" />
          <span className="font-name text-t-heading font-bold">Raw Silk</span>
        </div>
        {/* chips WRAP: six cities in a 358-px line stand on two lines, never a sideways scroll */}
        <div className="mt-3 flex flex-wrap gap-2" data-testid="gallery-chips">
          {['Lisbon', 'Setubal', 'Porto', 'Seville', 'Sanlucar de Barrameda', 'Cadiz'].map((c) => (
            <Chip key={c} on={chip === c} onClick={() => setChip(c)}>
              {c}
            </Chip>
          ))}
        </div>
        <Empty className="mt-3">Nothing yet</Empty>
      </SheetSection>

      <SheetSection heading="Paper" data-testid="gallery-paper-section">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Paper
            data-testid="gallery-paper"
            name="Raw Silk"
            lead={<Crate code="raw-silk" category="textile" />}
            trailing={<Figure value="+35,520" tone="success" size="figure" />}
            chart={<SmallPaperChart from={LISBON} to={SEVILLE} course={COURSE} label="Course, Lisbon to Seville" data-testid="gallery-small-chart" />}
            foot={
              <Button variant="primary" size="lg" className="w-full">
                Buy {qty}
              </Button>
            }
          >
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <FigurePair label="Buy" value="1,240" />
              <FigurePair label="Sell" value="1,610" tone="success" />
              <FigurePair label="Days" value="3" />
              <FigurePair label="Loss" value="−120" tone="danger" />
            </div>
            <Bar pct={53} tone="accent" label="hold" figure={<Figure value="96 / 180" />} />
            <ChoiceRows
              label="Sell at"
              value={sell}
              onChange={setSell}
              data-testid="gallery-choices"
              rows={[
                { value: 'seville', label: 'Seville', hint: '3 days', figure: '1,610' },
                { value: 'porto', label: 'Porto', hint: '2 days', figure: '1,480' },
                { value: 'cadiz', label: 'Cadiz', hint: '4 days', figure: '1,590' },
                { value: 'genoa', label: 'Genoa', hint: 'Too far', figure: '1,900', disabled: true },
              ]}
            />
            <Stepper label="units of raw silk" value={qty} onChange={setQty} max={180} data-testid="gallery-paper-stepper" />
          </Paper>
          <div className="flex flex-col gap-3">
            <Block name="Choice rows on the desk">
              <ChoiceRows
                label="Hull"
                value={sell}
                onChange={setSell}
                rows={[
                  { value: 'seville', label: 'Caravel', figure: '35,000' },
                  { value: 'porto', label: 'Nau', figure: '90,000' },
                ]}
              />
            </Block>
            <Block name="Stepper on the desk: Max, and a caller's own presses">
              <Stepper label="tuns" value={qty} onChange={setQty} max={180} cap={120} unit="t" data-testid="gallery-stepper" />
              <Stepper
                label="tuns, kept"
                value={qty}
                onChange={setQty}
                max={180}
                presets={[
                  { label: 'Half', value: 90 },
                  { label: 'All', value: 180 },
                ]}
              />
            </Block>
            <Block name="Small paper chart, a voyage under way, and one with no course">
              <div className="grid grid-cols-2 gap-3">
                <SmallPaperChart from={LISBON} to={SEVILLE} course={COURSE} kind="sail" label="Voyage, Lisbon to Seville" />
                <SmallPaperChart from={LISBON} to={SEVILLE} label="Lisbon and Seville" />
              </div>
            </Block>
            <Block name="Small paper chart, the longest harbour names">
              <div className="grid grid-cols-3 gap-3" data-testid="gallery-long-charts">
                {LONG_NAMES.map(([a, b]) => (
                  <SmallPaperChart key={a.name} from={a} to={b} w={160} h={186} label={`${a.name} and ${b.name}`} data-testid="gallery-long-chart" />
                ))}
              </div>
            </Block>
          </div>
        </div>
      </SheetSection>

      <SheetSection heading="Port" data-testid="gallery-quay-section">
        <div className="mx-auto w-full max-w-[390px]">
          <PortScene
            data-testid="gallery-quay"
            kind="latin"
            hour={6}
            label="Lisbon port at dawn"
            doors={[
              { kind: 'hall', plate: <Plate label="Hall" onClick={() => setDoor('hall')} on={door === 'hall'} aria-pressed={door === 'hall'}>4</Plate> },
              { kind: 'market', plate: <Plate label="Market" onClick={() => setDoor('market')} on={door === 'market'} aria-pressed={door === 'market'}>12</Plate> },
              { kind: 'production', plate: <Plate label="Works" onClick={() => setDoor('works')} on={door === 'works'} aria-pressed={door === 'works'}>2</Plate> },
              { kind: 'port', plate: <Plate label="Port" onClick={() => setDoor('port')} on={door === 'port'} aria-pressed={door === 'port'}>3</Plate> },
              { kind: 'inn', plate: <Plate label="Inn" onClick={() => setDoor('inn')} on={door === 'inn'} aria-pressed={door === 'inn'}>6</Plate> },
            ]}
            berths={FLEETS.slice(0, 3).map(([name, ships, state]) => ({ id: name, name, ships, state, onClick: () => setBerth(name), on: berth === name }))}
          />
        </div>
        <div className="mt-4 hidden lg:block">
          <PortScene
            data-testid="gallery-quay-wide"
            wide
            kind="latin"
            hour={18}
            label="Lisbon port at dusk"
            doors={[
              { kind: 'hall', plate: <Plate label="City hall">4 seats</Plate> },
              { kind: 'market', plate: <Plate label="Market">12 goods</Plate> },
              { kind: 'production', plate: <Plate label="Production">2 works</Plate> },
              { kind: 'port', plate: <Plate label="Port">3 ships</Plate> },
              { kind: 'inn', plate: <Plate label="Inn">6 hands</Plate> },
            ]}
            berths={FLEETS.map(([name, ships, state]) => ({ id: name, name, ships, state }))}
          />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="gallery-quay-hours">
          {HOURS.map(([hour, word]) => (
            <Block key={word} name={word}>
              <PortScene kind="latin" hour={hour} label={`Lisbon port, ${word}`} doors={[{ kind: 'hall' }, { kind: 'market' }, { kind: 'inn' }]} berths={[{ id: 'g', name: 'Gaivota', ships: ANDORINHA, state: 'idle' }]} />
            </Block>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="gallery-quay-regions">
          {KINDS.map((kind) => (
            <Block key={kind} name={kind}>
              <PortScene
                kind={kind}
                hour={18}
                label={`A ${kind} port at dusk`}
                doors={[{ kind: 'hall' }, { kind: 'market' }, { kind: 'production' }, { kind: 'port' }, { kind: 'inn' }]}
                berths={[
                  { id: 'c', name: 'Cegonha', ships: CEGONHA, state: 'loading' },
                  { id: 'g', name: 'Gaivota', ships: GAIVOTA, state: 'sea' },
                ]}
              />
            </Block>
          ))}
        </div>
      </SheetSection>

      <SheetSection heading="Market" data-testid="gallery-market-section">
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,390px)_minmax(0,400px)_minmax(0,390px)]">
          <Block name="band, a fleet of one buying">
            <MarketScene hour={6} fleet={{ name: 'Gaivota', ships: GAIVOTA, state: 'loading' }} label="Lisbon market at dawn" data-testid="gallery-market">
              <Plate label="Hold" className="absolute bottom-2 left-2">
                0 / 180
              </Plate>
            </MarketScene>
          </Block>
          <Block name="tall, night, a fleet of four">
            <MarketScene hour={23} fleet={{ name: 'Cegonha', ships: CEGONHA, state: 'loading' }} label="Lisbon market at night" tall />
          </Block>
          <Block name="band, no ship, day">
            <MarketScene hour={12} label="Lisbon market by day" />
          </Block>
        </div>
      </SheetSection>

      {/* A FLEET IS NEVER ONE SHIP (FleetPicture.tsx): her flagship in front, the rest astern, ×count on her plate. 1, 2, 4 and 9 ships. */}
      <SheetSection heading="Fleets" data-testid="gallery-fleets-section">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="gallery-fleet-cards">
          {FLEETS.map(([name, ships, state]) => (
            <Block key={name} name={`card, ${ships.length === 1 ? '1 ship' : `${ships.length} ships`}, ${state}`}>
              <FleetPicture place="card" name={name} ships={ships} state={state} hour={state === 'sea' ? 12 : 18} className="rounded-sheet" data-testid="gallery-fleet-card" />
            </Block>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3" data-testid="gallery-fleet-states">
          {(['idle', 'loading', 'sea'] as const).map((state) => (
            <Block key={state} name={`card, 4 ships, ${state}, night`}>
              <FleetPicture place="card" name="Cegonha" ships={CEGONHA} state={state} hour={23} className="rounded-sheet" />
            </Block>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="gallery-fleet-talls">
          {FLEETS.map(([name, ships], i) => (
            <Block key={name} name={`tall, ${ships.length === 1 ? '1 ship' : `${ships.length} ships`}`}>
              <FleetPicture place="card" size="tall" name={name} ships={ships} state={(['loading', 'sea', 'idle', 'idle'] as const)[i]} hour={6} className="rounded-sheet" data-testid="gallery-fleet-tall" />
            </Block>
          ))}
          <Block name="tall, no ship yet">
            <FleetPicture place="card" size="tall" name="Nova" ships={[]} state="idle" hour={6} className="rounded-sheet" />
          </Block>
        </div>
        <div className="mt-4 mx-auto w-full max-w-[390px]">
          <Block name="quay: fleets of 2, 4 and 9 at their berths">
            <PortScene
              data-testid="gallery-fleet-quay"
              kind="latin"
              hour={12}
              label="Lisbon port by day"
              doors={[{ kind: 'hall' }, { kind: 'market' }, { kind: 'inn' }]}
              berths={FLEETS.slice(1).map(([name, ships]) => ({ id: name, name, ships, state: 'idle' as const }))}
            />
          </Block>
        </div>
        <div className="mt-4 bv-paper flex flex-wrap items-start gap-3 p-3" data-testid="gallery-fleet-marks">
          {FLEETS.map(([name, ships, state]) => (
            <FleetPicture key={name} place="map" name={name} ships={ships} state={state} data-testid="gallery-fleet-mark" />
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-4" data-testid="gallery-ship-marks">
          {HULLS.map((hull) => (
            <ShipMark key={hull} hull={hull} label={`${hull}, moored`} />
          ))}
          {HULLS.map((hull) => (
            <ShipMark key={`${hull}-set`} hull={hull} sails="set" size={64} label={`${hull}, under sail`} />
          ))}
          <span className="bv-paper flex items-end gap-3 p-3">
            <ShipMark hull="nau" sails="set" ink size={56} label="nau, on paper" />
            <CompassRose size={56} mini label="north" />
          </span>
          <CompassRose size={96} label="compass rose" />
        </div>
      </SheetSection>

      <SheetSection heading="Paper chart" data-testid="gallery-chart-section">
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
          <Block name="the full sheet: frame, rhumb lines, rose">
            <PaperChartFrame w={640} h={360} rose={{ x: 110, y: 250, r: 44 }} label="An empty chart sheet" data-testid="gallery-chart-frame" />
          </Block>
          <Block name="the small sheet">
            <div className="max-w-[320px]">
              <PaperChartFrame w={320} h={180} mini rose={{ x: 52, y: 130, r: 20 }} label="A small empty chart" />
            </div>
          </Block>
        </div>
      </SheetSection>
    </>
  )
}
