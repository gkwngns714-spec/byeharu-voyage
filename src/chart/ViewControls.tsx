import { useRef, useState } from 'react'
import { Button, cornerSlotClass, Icon, useDismiss, type IconName } from '../components/ui'
import { zoomPercent } from './chartView'
import { MAP_LAYERS, setMapLayer, useMapLayer, type MapLayer } from './regionsFilter'
import { CHART_CHROME, type ChartSurface } from './useChartSurface'
import { useT } from '../lib/i18n'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE VIEW CONTROLS — the one +/−/find column every chart surface wears.
//
// Two callers on day one (§7B: that is the definition of a shared authority, so it lives in the
// chart layer, not in either screen): the Map tab, whose column this was, and `SmallChart`, which
// grew gestures on 2026-08-23 and needs the SAME three buttons — on an embedded chart they are the
// whole of zoom, because the wheel there belongs to the page (see useChartSurface's header). One
// component, so the buttons, their 44 px size, their corner, and their chrome marker can never
// drift between the two surfaces.
//
// ── FIND, NOT FIT — AND NOW A GLYPH, NOT A WORD ────────────────────────────────────────────────
// The third control is not new. It first read `fit`, a chart programmer's word for an act the
// player thinks of as "where is my ship" — renamed under the owner's no-insider-jargon map rule —
// and then the owner cut the word itself (2026-08-23: *"find button on map, sail, it is not
// correct. have a symbol instead"*): it now wears the `locate` crosshair, with the full sentence
// kept as its accessible name. It returns to the opening frame by FORGETTING the player's moves
// (useChartSurface's `fit`), so there is only ever one definition of where a chart opens; what
// that frame HOLDS differs by surface (the tab: your fleets; SmallChart: her berth and the
// harbours of the order), which is why the aria sentence is the caller's to say.
//
// ── THE FOURTH BUTTON: REGIONS (row 93, 2026-09-14) ────────────────────────────────────────────
// The owner: *"make filter so that i can choose to apply color, or return to the current state."*
// One toggle, under the three, right-aligned in the same column, 44 px tall: the `regions` glyph
// and the one word "Regions" — the owner's map rule allows an icon and a short word, and a
// filter with no word is a button nobody can name. Pressed = on: `aria-pressed`, and the accent
// on its border and ink (brass means "yours/on" everywhere on this chart). It reads and writes the ONE store
// in ./regionsFilter.ts, so both surfaces flip together and a reload finds it where it was left.
// It is here, not on a screen, for the reason the other three are: two surfaces wear this
// column, and a switch that lived on one of them would be a second switch on the other.
//
// ── 2026-11-15: THE FOURTH BUTTON IS A FILTER OF THREE ───────────────────────────────────────────
// The owner: *"also in map, make filter, like regions, no in regions, have option to see seas, showing
// waves, requirement to pass etc."* The same button, in the same place, now opens a short list: Off,
// Regions, Seas — one at a time (./regionsFilter.ts keeps the choice). It reads the layer that is on
// ("Regions", "Seas") or "Filter" when none is, and is pressed (brass) while one is. The list hangs
// under it, right-aligned to the column's edge, out of the flow, gone on a pick, a press outside or
// Escape. A surface that draws no seas (`SmallChart`) offers Off and Regions only (`seas` false).
//
// ── 2026-11-23: THE FILTER IS A GLYPH AND ITS CHOICES ARE CHIPS (docs/design/visual-overhaul-2026-11-23.md, slice 4) ──────
// The button lost its word: it is a 44-px square like the three above it, wearing the glyph of the layer that is on
// (`LAYER_GLYPH`: stacked sheets for the plain chart, the parted globe for Regions, swells for Seas), its word kept as its
// accessible name. The list is a column of chips, each a glyph on a disc and one word, the lit one in brass.
//
// ── WHY IT IS SAFE TO SIT ON THE GLASS ─────────────────────────────────────────────────────────
// `CHART_CHROME` makes it invisible to every gesture (a press here never pans), the corner is
// `cornerSlotClass`'s — the same table every `Corner` reads, never a hand-written inset — and being
// chrome, `useChromeBoxes` measures it into `surface.chromeBoxes`, so a port's name is never
// printed underneath it (the Saint-Malo defect, ./useChartSurface.ts). A corner slot cannot be
// panned, scrolled or clipped away, which is what lets a control live on a pannable picture at all
// (docs/CORE_REUSE.md §1.5).
// ═══════════════════════════════════════════════════════════════════════════════════════════════

export function ViewControls({
  surface,
  findAriaLabel,
  findTestId,
  testId,
  seas = false,
  race = false,
  prices = false,
  layers = true,
  filterMenu = true,
}: {
  /** The surface these buttons steer — `zoomIn`, `zoomOut` and `fit`— plus `view`, which they only
   *  READ, to put how far in the chart is on the column as a data attribute (never printed). */
  surface: Pick<ChartSurface, 'zoomIn' | 'zoomOut' | 'fit' | 'view'>
  /** What "find" finds ON THIS SURFACE — e.g. "Find your fleets". The frame is the surface's own. */
  findAriaLabel: string
  findTestId?: string
  testId?: string
  /** Whether this surface draws the sea zones (the Map tab): the filter then offers Seas too. */
  seas?: boolean
  /** 0484: whether this surface draws the country race (the Map tab, the race lit): the filter then offers Race too. */
  race?: boolean
  /** Whether the column carries the layer button at all. */
  layers?: boolean
  /** 0563: whether this surface colours cities by her pinned good's price (the Map tab, a good pinned): the filter then offers Prices too. */
  prices?: boolean
  /** Whether the filter MENU is offered (launch list `mapTools`, the caller's to say). Off, only the Prices layer stays, as one press. */
  filterMenu?: boolean
}) {
  const t = useT()
  // NO ZOOM FIGURE ON THE GLASS (owner, before launch 2026-12-14: an unexplained "58%" in the corner). The measure stays as a
  // data attribute on the column, for the specs that drive the zoom; the player sees only + − find and the filter.
  const zoom = surface.view ? zoomPercent(surface.view.spanX) : 0
  return (
    <div
      {...CHART_CHROME}
      // ON A SHORT GLASS the column turns (a second one to its left): past the box's foot it was cut, and the box could be scrolled
      // inside itself, so a press named the neighbour (Cadiz, Seville at 390x667, 2026-11-25).
      // ONE RIGHT EDGE (2026-11-14): everything in the column ends on the glass's own inset.
      className={`pointer-events-auto absolute z-10 ${cornerSlotClass('top-right')} flex max-h-[calc(100%-1rem)] flex-col flex-wrap-reverse content-start items-end gap-1`}
      data-testid={testId}
      data-zoom-percent={zoom}
    >
      <Button
        variant="secondary"
        size="icon"
        aria-label={t('chart.zoomIn')}
        onClick={surface.zoomIn}
        className="bg-surface/90 backdrop-blur"
      >
        +
      </Button>
      <Button
        variant="secondary"
        size="icon"
        aria-label={t('chart.zoomOut')}
        onClick={surface.zoomOut}
        className="bg-surface/90 backdrop-blur"
      >
        −
      </Button>
      {/* A GLYPH, NOT A WORD (the owner, 2026-08-23: "find button on map, sail, it is not
          correct. have a symbol instead"). + and − are symbols; a word in their column sat
          oddly among them. The crosshair is `locate` (icons.ts), drawn for this control; the
          accessible NAME stays the caller's full sentence — an icon nobody can name is worse
          than a word, so the aria-label is not optional here. */}
      <Button
        variant="secondary"
        size="icon"
        aria-label={findAriaLabel}
        onClick={surface.fit}
        className="bg-surface/90 backdrop-blur"
        data-testid={findTestId}
      >
        <Icon name="locate" size={16} />
      </Button>
      {/* THE FILTER MENU IS A MAP TOOL (`mapTools`, launch list B1): hidden, only the Prices layer stays, one press, while a good is pinned */}
      {layers && (filterMenu ? <LayerFilter seas={seas} race={race} prices={prices} /> : prices ? <PricesToggle /> : null)}
    </div>
  )
}

/** The Prices layer as one press (the filter's menu is hidden): lit while the pinned good colours the map. */
function PricesToggle() {
  const t = useT()
  const on = useMapLayer() === 'prices'
  return (
    <Button
      variant="secondary"
      size="icon"
      aria-label={t('chart.prices')}
      aria-pressed={on}
      onClick={() => setMapLayer(on ? 'off' : 'prices')}
      className={`bg-surface/90 backdrop-blur ${on ? 'border-accent text-accent' : ''}`}
      data-testid="map-layer-prices-toggle"
    >
      <Icon name={LAYER_GLYPH.prices} size={18} />
    </Button>
  )
}

const LAYER_WORD: Record<MapLayer, 'chart.filter' | 'chart.regions' | 'chart.seas' | 'chart.race' | 'chart.prices'> = {
  off: 'chart.filter',
  regions: 'chart.regions',
  seas: 'chart.seas',
  race: 'chart.race',
  prices: 'chart.prices',
}
const CHOICE_WORD: Record<MapLayer, 'chart.layerOff' | 'chart.regions' | 'chart.seas' | 'chart.race' | 'chart.prices'> = {
  off: 'chart.layerOff',
  regions: 'chart.regions',
  seas: 'chart.seas',
  race: 'chart.race',
  prices: 'chart.prices',
}
/** ONE GLYPH A LAYER (2026-11-23, the visual overhaul's slice 4: "filters are glyph chips"): the plain chart is the stacked
 *  sheets, Regions the parted globe, Seas the swells. The button wears the glyph of the layer that is on. */
const LAYER_GLYPH: Record<MapLayer, IconName> = {
  off: 'layers',
  regions: 'regions',
  seas: 'waves',
  race: 'banner',
  prices: 'tag',
}

/** The filter's one button and its chips — its own component so the store subscription re-renders
 *  the button alone, not the column.
 *
 *  2026-11-23 (slice 4): A GLYPH, NOT A WORD, ON THE GLASS. The button is the column's fourth 44-px square, wearing the glyph of the
 *  layer that is on (brass while one is), with its word as the accessible name, as the find button does. The choices hang under it
 *  as chips: each layer's glyph on a disc and its one word, the one that is on lit in brass and pressed. */
function LayerFilter({ seas, race, prices }: { seas: boolean; race: boolean; prices: boolean }) {
  const t = useT()
  const stored = useMapLayer()
  // a surface that draws no seas reads a kept "Seas" as off; one that draws no race (or the race dark), a kept "Race"
  const layer: MapLayer = (stored === 'seas' && !seas) || (stored === 'race' && !race) || (stored === 'prices' && !prices) ? 'off' : stored
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement | null>(null)
  useDismiss(open, box, () => setOpen(false))
  const choices = MAP_LAYERS.filter((l) => (seas || l !== 'seas') && (race || l !== 'race') && (prices || l !== 'prices'))
  const on = layer !== 'off'
  return (
    <div ref={box} className="relative self-end">
      <Button
        variant="secondary"
        size="icon"
        aria-label={t(LAYER_WORD[layer])}
        aria-pressed={on}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`bg-surface/90 backdrop-blur ${on ? 'border-accent text-accent' : ''}`}
        data-testid="map-layer-filter"
        data-layer={layer}
      >
        <Icon name={LAYER_GLYPH[layer]} size={18} />
      </Button>
      {open && (
        <div
          role="menu"
          aria-label={t('chart.filter')}
          className="absolute right-0 top-full z-40 mt-1 flex flex-col items-stretch gap-1 rounded-tile bg-surface-2 p-1 shadow-float"
          data-testid="map-layer-menu"
        >
          {choices.map((l) => {
            const lit = l === layer
            return (
              <button
                key={l}
                type="button"
                role="menuitemradio"
                aria-checked={lit}
                onClick={() => {
                  setMapLayer(l)
                  setOpen(false)
                }}
                className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-chip border py-1 pl-1 pr-3 text-left text-t-body ${
                  lit ? 'border-accent bg-accent-soft text-accent' : 'border-transparent text-ink hover:bg-surface'
                }`}
                data-testid={`map-layer-${l}`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-chip ${lit ? 'bg-accent text-bg' : 'bg-surface text-ink-muted'}`}
                >
                  <Icon name={LAYER_GLYPH[l]} size={18} />
                </span>
                {t(CHOICE_WORD[l])}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
