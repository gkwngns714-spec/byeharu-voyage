// Where the paper chart's compass rose stands (./PaperSheet.tsx draws it; ./ChartCanvas.tsx keeps names off it).

/** Where the rose stands on a glass `w` × `h` px, and its radius: the lower LEFT corner, clear of the border, with the scale bar
 *  (src/features/map/ScaleBar.tsx) standing under it, as the mock has it (the pointer's place and the overview's are the lower right). */
export function roseOf(w: number, h: number): { x: number; y: number; r: number } {
  const r = Math.round(Math.max(22, Math.min(44, Math.min(w, h) * 0.075)))
  return { x: 22 + r, y: h - 58 - r, r }
}
