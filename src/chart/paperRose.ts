// Where the paper chart's compass rose stands (./PaperSheet.tsx draws it; ./ChartCanvas.tsx keeps names off it).

/** Where the rose stands on a glass `w` × `h` px, and its radius: the lower LEFT corner, clear of the border, with the scale bar
 *  (src/features/map/ScaleBar.tsx) standing under it, as the mock has it (the pointer's place and the overview's are the lower right). */
export function roseOf(w: number, h: number): { x: number; y: number; r: number } {
  const r = Math.round(Math.max(22, Math.min(44, Math.min(w, h) * 0.075)))
  return { x: 22 + r, y: h - 58 - r, r }
}

/** The paper inside the ticked border (src/components/ui/art/paperChartArt.ts `neatline`: the border is 9 px): nothing set on the chart
 *  (a name, a tag, the route's pill) stands closer than this to the glass's edge, so the frame never cuts it. */
export const PAPER_EDGE = 14
