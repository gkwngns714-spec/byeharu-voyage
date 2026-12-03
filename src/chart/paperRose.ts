// Where the paper chart's compass rose stands (./PaperSheet.tsx draws it; ./ChartCanvas.tsx keeps names off it).

/** Where the rose stands on a glass `w` × `h` px, and its radius: the lower right corner, clear of the border (the lower left is the
 *  pointer's place and the overview's). */
export function roseOf(w: number, h: number): { x: number; y: number; r: number } {
  const r = Math.round(Math.max(22, Math.min(44, Math.min(w, h) * 0.075)))
  return { x: w - 18 - r, y: h - 24 - r, r }
}
