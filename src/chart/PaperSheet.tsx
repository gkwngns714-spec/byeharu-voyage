import { memo, useMemo } from 'react'
import { compassRose, neatline, rhumbLines } from '../components/ui'
import { roseOf } from './paperRose'

// THE SHEET'S FURNITURE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md): the rhumb lines, the compass rose and the ticked
// border of the navigator's chart. They belong to the PAPER, not to the world, so they stand still on the glass while the chart
// pans under them, drawn in the glass's own pixels from the art kit's one drawing (components/ui/art/paperChartArt.ts).
// Only the big chart wears them (`ChartCanvas`'s `furniture`); a small chart on a paper is plain.

/** The rhumb lines: under the coast, so the land covers them and they cross only water. NOT A SHEET OF ITS OWN (2026-12-04): a
 *  glass-sized <svg> between the day water and the coast was one more compositor layer the size of the glass (tests/map.noblink
 *  `compositor layers`), so the lines are drawn INSIDE each water's own picture of the glass (`ChartCanvas`, the night sea and
 *  the day sea), whose unit square (`SEA_VIEWBOX`) this picture fills. */
export const PaperRhumbs = memo(function PaperRhumbs({ w, h }: { w: number; h: number }) {
  // ONE PICTURE, NOT 96 PATHS: drawn as live paths inside the waters' sheets, Chrome lifted some of the long lines into layers of
  // their own (measured: two each in the night and the day water); an <image> of them is one paint.
  const href = useMemo(() => {
    const rose = roseOf(w, h)
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${rhumbLines(rose.x, rose.y, rose.r, w, h, false)}</svg>`
    return `data:image/svg+xml,${encodeURIComponent(svg)}`
  }, [w, h])
  return (
    <image
      x={0}
      y={0}
      width={1}
      height={1}
      preserveAspectRatio="none"
      href={href}
      aria-hidden="true"
      // softer than the small sheet's: on a big glass the 96 lines would out-ink the coast
      opacity={0.6}
      data-testid="map-rhumbs"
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
