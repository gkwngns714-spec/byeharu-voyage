// THE PAPER CHART'S PIECES (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: the Map is "a paper chart on the desk").
//
// The mock's own chart art (`chart.mjs`), ported: the vellum and its stains and folds, the RHUMB LINES fanning from the rose
// (and from two centres off the sheet), the COMPASS ROSE, and the NEATLINE (the ticked border). What is NOT here is the land:
// the mock drew a hand-made Iberia, and the game draws its REAL coast from the one projection (src/chart/SmallPaperChart.tsx
// lays `CoastlineData` between these pieces). Markup from numbers only, like portArt.ts.

const f = (n: number) => String(Math.round(n * 10) / 10)
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

/** The chart's inks (index.css names them as tokens for the HTML around a chart; a picture carries its own). */
export const CHART_INK = { coast: '#3b2a1c', land: '#d8bb7e', wash: '#8fb3ad', washDeep: '#6f9b98', plan: '#a3271c', sail: '#1c3a66', vellum: '#f6ecd2' } as const

/** The sheet's ground: the <defs> it needs and the vellum, with the old stains and the folds of a full sheet (`mini`: plain). */
export function paperGround(id: string, w: number, h: number, mini: boolean): string {
  let s = `<defs>
<radialGradient id="${id}v" cx=".42" cy=".4" r=".8"><stop offset="0" stop-color="#f6ecd2"/><stop offset=".6" stop-color="#efe2c3"/><stop offset="1" stop-color="#dfcea6"/></radialGradient>
<radialGradient id="${id}st" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#a98850" stop-opacity=".2"/><stop offset=".7" stop-color="#a98850" stop-opacity=".08"/><stop offset="1" stop-color="#a98850" stop-opacity="0"/></radialGradient>
</defs>`
  s += `<rect width="${w}" height="${h}" fill="${mini ? '#f4ead0' : `url(#${id}v)`}"/>`
  if (!mini) {
    const r = rng(5)
    for (let i = 0; i < 7; i++) s += `<circle cx="${f(r() * w)}" cy="${f(r() * h)}" r="${f(50 + r() * 110)}" fill="url(#${id}st)"/>`
    for (const fx of [0.335, 0.668]) s += `<path d="M${f(w * fx)},0V${h}" stroke="#fff8e2" stroke-width="1.4" opacity=".5"/><path d="M${f(w * fx + 1.6)},0V${h}" stroke="#8d7446" stroke-width="1" opacity=".28"/>`
    s += `<path d="M0,${f(h * 0.5)}H${w}" stroke="#fff8e2" stroke-width="1.4" opacity=".5"/><path d="M0,${f(h * 0.5 + 1.6)}H${w}" stroke="#8d7446" stroke-width="1" opacity=".28"/>`
  }
  return s
}

/** The rhumb lines: from the rose at (rx, ry), and on a full sheet from two more centres off it. */
export function rhumbLines(rx: number, ry: number, R: number, w: number, h: number, mini: boolean): string {
  const far = Math.max(w, h) * 2
  const centres: (readonly [number, number])[] = mini
    ? [[rx, ry]]
    : [
        [rx, ry],
        [rx + R * 9.4, ry - R * 4.2],
        [rx + R * 5.2, ry + R * 6.1],
      ]
  let s = ''
  centres.forEach(([cx, cy], ci) => {
    const n = mini ? 16 : 32
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const main = i % (n / 8) === 0
      const col = main ? '#4a3524' : i % (n / 16) === 0 ? '#3f6b5a' : '#a3271c'
      s += `<path d="M${f(cx)},${f(cy)}L${f(cx + Math.cos(a) * far)},${f(cy + Math.sin(a) * far)}" stroke="${col}" stroke-width="${main ? 0.7 : 0.5}" opacity="${ci === 0 ? (main ? 0.42 : 0.26) : main ? 0.26 : 0.15}"/>`
    }
  })
  return s
}

/** The compass rose, centred on (cx, cy), radius R. `mini`: the four cardinal and four ordinal points only. */
export function compassRose(cx: number, cy: number, R: number, mini: boolean): string {
  let g = `<g transform="translate(${f(cx)},${f(cy)})">`
  g += `<circle r="${f(R)}" fill="#eadcbb" opacity=".8"/><circle r="${f(R)}" fill="none" stroke="#3b2a1c" stroke-width="1"/><circle r="${f(R * 0.86)}" fill="none" stroke="#3b2a1c" stroke-width=".5"/>`
  if (!mini) for (let i = 0; i < 32; i++) g += `<path transform="rotate(${i * 11.25})" d="M0,${f(-R * 0.86)}V${f(-R)}" stroke="#3b2a1c" stroke-width=".6"/>`
  const kite = (len: number, wid: number, a: number, c1: string, c2: string) =>
    `<g transform="rotate(${a})"><path d="M0,${f(-len)} L${f(wid)},0 L0,0Z" fill="${c1}"/><path d="M0,${f(-len)} L${f(-wid)},0 L0,0Z" fill="${c2}"/><path d="M0,${f(-len)} L${f(wid)},0 L0,0 L${f(-wid)},0Z" fill="none" stroke="#3b2a1c" stroke-width=".6"/></g>`
  if (!mini) for (let i = 0; i < 8; i++) g += kite(R * 0.52, R * 0.07, 22.5 + i * 45, '#3f6b5a', '#eadcbb')
  for (let i = 0; i < 4; i++) g += kite(R * 0.7, R * 0.1, 45 + i * 90, '#a3271c', '#eadcbb')
  for (let i = 0; i < 4; i++) g += kite(R * 0.98, R * 0.13, i * 90, '#1c2a47', '#d2a554')
  g += `<circle r="${f(R * 0.09)}" fill="#d2a554" stroke="#3b2a1c" stroke-width=".7"/>`
  // the north mark
  g += `<path d="M0,${f(-R * 1.34)} l${f(R * 0.09)},${f(R * 0.2)} h${f(-R * 0.18)}Z M${f(-R * 0.13)},${f(-R * 1.1)} h${f(R * 0.26)}" fill="#1c2a47" stroke="#1c2a47" stroke-width="1"/>`
  return g + '</g>'
}

/** The neatline: a full sheet's ticked double border, or a small chart's double rule. */
export function neatline(w: number, h: number, mini: boolean): string {
  if (mini) return `<rect x=".75" y=".75" width="${w - 1.5}" height="${h - 1.5}" fill="none" stroke="#3b2a1c" stroke-width="1.5"/><rect x="3.5" y="3.5" width="${w - 7}" height="${h - 7}" fill="none" stroke="#3b2a1c" stroke-width=".6"/>`
  const b = 9
  let s = `<rect x="${b / 2}" y="${b / 2}" width="${w - b}" height="${h - b}" fill="none" stroke="#eadcbb" stroke-width="${b}"/>`
  const seg = 26
  for (let x = b; x < w - b; x += seg * 2) s += `<rect x="${x}" y="2.5" width="${Math.min(seg, w - b - x)}" height="4" fill="#3b2a1c"/><rect x="${x}" y="${h - 6.5}" width="${Math.min(seg, w - b - x)}" height="4" fill="#3b2a1c"/>`
  for (let y = b; y < h - b; y += seg * 2) s += `<rect x="2.5" y="${y}" width="4" height="${Math.min(seg, h - b - y)}" fill="#3b2a1c"/><rect x="${w - 6.5}" y="${y}" width="4" height="${Math.min(seg, h - b - y)}" fill="#3b2a1c"/>`
  s += `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" fill="none" stroke="#3b2a1c" stroke-width="1.4"/><rect x="${b}" y="${b}" width="${w - 2 * b}" height="${h - 2 * b}" fill="none" stroke="#3b2a1c" stroke-width="1"/>`
  return s
}
