import { memo, useMemo } from 'react'
import { compassRose, neatline, rhumbLines } from '../components/ui'
import { roseOf } from './paperRose'

// THE SHEET'S FURNITURE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md): the rhumb lines, the compass rose and the ticked
// border of the navigator's chart. They belong to the PAPER, not to the world, so they stand still on the glass while the chart
// pans under them, drawn in the glass's own pixels from the art kit's one drawing (components/ui/art/paperChartArt.ts).
// Only the big chart wears them (`ChartCanvas`'s `furniture`); a small chart on a paper is plain.

/** The rhumb lines: under the coast, so the land covers them and they cross only water. */
export const PaperRhumbs = memo(function PaperRhumbs({ w, h }: { w: number; h: number }) {
  const html = useMemo(() => {
    const rose = roseOf(w, h)
    return rhumbLines(rose.x, rose.y, rose.r, w, h, false)
  }, [w, h])
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
      // softer than the small sheet's: on a big glass the 96 lines would out-ink the coast
      opacity={0.6}
      data-testid="map-rhumbs"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
})

/** The rose and the ticked border: over everything on the chart, the fog included (a frame is on top of what it frames). */
export const PaperFrame = memo(function PaperFrame({ w, h }: { w: number; h: number }) {
  const html = useMemo(() => {
    const rose = roseOf(w, h)
    return compassRose(rose.x, rose.y, rose.r, false) + neatline(w, h, false)
  }, [w, h])
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
      data-testid="map-paper-frame"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
})
