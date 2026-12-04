import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { LatLon } from '../../lib/geo'
import { ChartCanvas, clampView, type ChromeBox, fitView, GoToMarker, Minimap, minimapChosen, useMinimapPrefs, ViewControls, type MapSelection, type PathStop, type ZonesOnChart } from '../../chart'
import { useT } from '../../lib/i18n'
import { PointerCoords } from './PointerCoords'
import { ScaleBar } from './ScaleBar'
import { viewLeftFrame } from './frame'
import type { MapModel } from './useMapModel'

// THE CHART ON THE PAGE — the paper chart and the few controls that stand on it: the zoom column, the layers, the pointer's
// place, the overview. It draws; it decides nothing. A press on it reaches the surface's one tap (useChartTap.ts).
// Nothing ever covers it: the order stands under it on a phone and beside it on a desktop (MapScreen.tsx `ORDER_AREA`).

export function ChartStage({
  chartRef,
  chart,
  selection,
  zones,
  regions,
  portFlags,
  plannedD,
  pathStops,
  race,
  mark,
  keepOut,
  plates,
}: {
  chartRef: RefObject<HTMLDivElement | null>
  chart: MapModel
  selection: MapSelection
  zones: ZonesOnChart | null
  regions: boolean
  portFlags: ReadonlyMap<string, string> | null
  plannedD: string | null
  pathStops: readonly PathStop[]
  race: boolean
  mark: { at: LatLon; seq: number } | null
  /** Every box no harbour's name may be set under: the controls (`chromeBoxes`) and her fleets' plates. */
  keepOut: readonly ChromeBox[]
  /** Her fleets' named marks (FleetPlates.tsx), laid over the chart. */
  plates: ReactNode
}) {
  const t = useT()
  const { surface, shore, backdrop, model, ports, fights, events, inFight, fog, frameBounds } = chart
  const box = surface.viewBox

  // THE MINIMAP ONLY WHEN THE PLAYER HAS LEFT THE OPENING FRAME (./frame.ts says why), UNLESS THE PLAYER HAS RESIZED, FOLDED OR
  // UNFOLDED IT ON PURPOSE (owner, 2026-11-14). None under the fog: it would draw the whole world's coast.
  const minimapPrefs = useMinimapPrefs()
  const aspect = surface.width > 0 && surface.height > 0 ? surface.width / surface.height : null
  const controlsRef = useRef<HTMLDivElement>(null)
  const controls = useControlsBox(controlsRef)
  const zoomed = aspect !== null && surface.view !== null && viewLeftFrame(surface.view, clampView(fitView(frameBounds(aspect), aspect), aspect))

  return (
    <div
      ref={chartRef}
      {...surface.handlers}
      // `touchClass` is the hook's (posture and `touch-action` are ONE fact).
      className={`relative h-full w-full ${surface.touchClass} select-none overflow-hidden bg-paper-chart-sea`}
      data-testid="map-chart"
    >
      {box && (
        <ChartCanvas
          model={model}
          ports={ports}
          box={box}
          unitsPerPx={surface.unitsPerPx}
          coast={shore.coast}
          seas={backdrop.seas}
          regions={regions ? backdrop.regions : null}
          zones={zones}
          portFlags={portFlags}
          islets={shore.islets}
          fights={fights}
          events={events}
          inFight={inFight}
          fog={fog}
          selection={selection}
          plannedD={plannedD}
          pathStops={pathStops}
          keepOut={keepOut}
          furniture
          fleetNames={false}
          ariaLabel={t('map.chartLabel')}
          className="absolute inset-0 h-full w-full"
        />
      )}

      {plates}

      {mark && box && <GoToMarker key={mark.seq} at={mark.at} box={box} width={surface.width} height={surface.height} />}

      {/* THE CONTROLS — pointer-transparent as a layer so it never swallows a pan; each control turns pointer events back on. */}
      <div className="pointer-events-none absolute inset-0 z-10">
        <ViewControls surface={surface} findAriaLabel={t('map.findFleets')} findTestId="map-find" testId="map-view-controls" seas race={race} boxRef={controlsRef} />
        {/* the lower left is the paper's: the rose (PaperSheet) with the scale bar under it; the overview, when open, stands over the rose */}
        <div className="pointer-events-auto absolute bottom-3 left-3 flex flex-col items-start gap-1">
          {backdrop.error && <p className="text-t-caption text-paper-ink-muted">{t('map.noCoast')}</p>}
          {!fog && (zoomed || minimapChosen(minimapPrefs)) && surface.width > 0 && (
            <Minimap
              model={model}
              ports={ports}
              coast={backdrop.coast}
              viewport={box}
              onJump={surface.centreOn}
              ariaLabel={t('map.overview')}
              glass={{ width: surface.width, height: surface.height, controls }}
              words={{ fold: t('map.miniFold'), open: t('map.miniOpen'), size: t('map.miniSize') }}
            />
          )}
          <div className="flex items-end gap-3">
            <ScaleBar box={box} unitsPerPx={surface.unitsPerPx} />
            {/* the pointer's place (owner 2026-11-14): a quiet pill beside the scale, on the paper's own corner */}
            <PointerCoords chart={chartRef} box={box} />
          </div>
        </div>
      </div>
    </div>
  )
}

/** The zoom column's left edge and foot on the chart, measured (it wraps into a second column on a short glass): the minimap stays clear of it. */
function useControlsBox(ref: RefObject<HTMLDivElement | null>) {
  const [box, setBox] = useState<{ left: number; bottom: number } | null>(null)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () =>
      setBox((was) => {
        const left = element.offsetLeft
        const bottom = element.offsetTop + element.offsetHeight
        return was && was.left === left && was.bottom === bottom ? was : { left, bottom }
      })
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    if (element.offsetParent) observer.observe(element.offsetParent)
    measure()
    return () => observer.disconnect()
  }, [ref])
  return box
}
