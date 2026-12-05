// Direction B: the navigator's chart. Ink coast on vellum, rhumb lines, a compass rose,
// brass dividers. Geometry only: every name is an HTML label placed with proj().
import { f, rng, uid, ship } from './art.mjs'

const EUROPE = [
  [12, 54], [9, 54], [8.6, 53.6], [7, 53.5], [5, 53.3], [4.6, 52.5], [4, 51.9], [3.5, 51.5], [2.5, 51.1], [1.6, 50.9], [1.5, 50.2], [0.2, 49.7], [0.1, 49.4],
  [-1.1, 49.3], [-1.3, 49.7], [-1.9, 49.7], [-1.6, 48.7], [-2, 48.6], [-3, 48.8], [-4.6, 48.6], [-4.8, 48.3], [-4.3, 47.8], [-3, 47.6], [-2.2, 47.2], [-2, 46.7],
  [-1.2, 46.1], [-1.1, 45.5], [-0.8, 45], [-1.2, 44.6], [-1.4, 43.6], [-1.8, 43.4], [-2.9, 43.4], [-3.8, 43.5], [-4.8, 43.4], [-5.7, 43.6], [-7, 43.6], [-7.7, 43.8],
  [-8.3, 43.4], [-9.2, 43.1], [-9.3, 42.9], [-8.9, 42.5], [-8.8, 42.1], [-8.8, 41.7], [-8.7, 41.15], [-8.7, 40.6], [-8.9, 40.1], [-9.4, 39.4], [-9.5, 38.8],
  [-9.2, 38.7], [-8.95, 38.86], [-9.02, 38.64], [-9.2, 38.6], [-9.2, 38.4], [-8.9, 38.5], [-8.8, 38.4], [-8.8, 37.9], [-8.8, 37.5], [-9, 37], [-8.6, 37.1], [-7.9, 37],
  [-7.4, 37.2], [-6.9, 37.2], [-6.4, 36.8], [-6.3, 36.5], [-6, 36.2], [-5.6, 36], [-5.35, 36.15], [-4.4, 36.7], [-3.5, 36.7], [-2.2, 36.7], [-1.6, 37.4], [-0.7, 37.6],
  [-0.5, 38.3], [0.2, 38.8], [-0.3, 39.5], [0.5, 40.5], [0.9, 40.8], [2, 41.3], [3.2, 42], [3.2, 42.4], [3, 43.2], [4.5, 43.4], [6, 43.1], [7.5, 43.8], [9, 44.4], [12, 44],
]
const BRITAIN = [
  [-5.7, 50.05], [-5, 50], [-4.1, 50.35], [-3.5, 50.5], [-3, 50.7], [-2, 50.6], [-1.3, 50.75], [0, 50.8], [1, 51], [1.4, 51.2], [1, 51.5], [0.7, 51.5], [1.6, 52.3],
  [1.7, 52.7], [0.4, 53], [0.2, 53.6], [-0.2, 55], [-3.2, 55], [-3, 53.4], [-4.5, 53.3], [-4.3, 52.8], [-4.1, 52.3], [-5.2, 51.9], [-4.9, 51.6], [-3.2, 51.5],
  [-2.8, 51.6], [-3.1, 51.2], [-4.2, 51.2], [-4.6, 50.8],
]
const IRELAND = [[-6, 55], [-6.1, 53.3], [-6.2, 52.2], [-7, 52.1], [-8.3, 51.8], [-9.8, 51.5], [-10.3, 52.1], [-9.4, 52.6], [-9.9, 53.4], [-9, 55]]
const AFRICA = [
  [12, 35], [10.3, 37.2], [9, 37.1], [5, 36.8], [3, 36.8], [0, 35.8], [-1, 35.2], [-2.9, 35.3], [-3.9, 35.2], [-4.7, 35.2], [-5.3, 35.9], [-5.8, 35.8], [-5.95, 35.75],
  [-6.1, 35.2], [-6.8, 34.05], [-7.6, 33.6], [-8.5, 33.25], [-9.25, 32.3], [-9.8, 31.5], [-9.85, 30.6], [-9.6, 30.4], [-10.1, 29.4], [-11.5, 28], [-13, 27.5], [-13, 24], [12, 24],
]
const ISLES = [
  [1.4, 38.95, 0.28, 0.16], [3, 39.6, 0.5, 0.26], [4.1, 39.95, 0.28, 0.12], [-16.95, 32.75, 0.36, 0.14], [-16.3, 33.06, 0.1, 0.06],
]
const RIVERS = [
  [[-8.95, 38.86], [-8.4, 39.3], [-7.4, 39.65], [-5.5, 39.8], [-3.6, 40.1]],
  [[-6.38, 36.8], [-6.12, 37.1], [-5.99, 37.39], [-5.3, 37.7], [-4, 37.95]],
  [[-8.68, 41.15], [-7.6, 41.2], [-6.2, 41.5], [-4.6, 41.65]],
  [[0.85, 40.75], [-0.4, 41.4], [-1.8, 42.2]],
  [[-0.8, 45], [0.3, 44.5], [1.4, 43.7]],
  [[-2.1, 47.25], [-0.5, 47.4], [1.2, 47.7]],
]
const HILLS = [
  [-3.3, 37.05], [-2.8, 37.1], [-0.6, 42.6], [0.4, 42.6], [1.4, 42.5], [-7.6, 40.3], [-5.2, 40.3], [-4.2, 40.8], [-5.4, 43.1], [-6.4, 43], [-5, 33.2], [-4.2, 33.6], [-6, 32.4],
  [-7.4, 31.4], [-3, 34.6], [-2.4, 39.9], [-1.6, 40.6], [2.8, 45.2], [3.4, 44.6],
]

function rough(pts, amp, seed) {
  const r = rng(seed)
  const out = []
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    const n = Math.max(1, Math.round(len / 7))
    const nx = -(b[1] - a[1]) / (len || 1)
    const ny = (b[0] - a[0]) / (len || 1)
    for (let j = 0; j < n; j++) {
      const t = j / n
      const d = j === 0 ? 0 : (r() - 0.5) * 2 * amp
      out.push([a[0] + (b[0] - a[0]) * t + nx * d, a[1] + (b[1] - a[1]) * t + ny * d])
    }
  }
  return out
}
const poly = (pts) => 'M' + pts.map((p) => `${f(p[0])},${f(p[1])}`).join('L') + 'Z'

/** A smooth line through points (Catmull-Rom as cubic Beziers). */
export function smooth(p) {
  let d = `M${f(p[0][0])},${f(p[0][1])}`
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)]
    const p1 = p[i]
    const p2 = p[i + 1]
    const p3 = p[Math.min(p.length - 1, i + 2)]
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`
  }
  return d
}
/** The point a share t (0..1) along a polyline, and the heading there. */
export function along(p, t) {
  const seg = []
  let total = 0
  for (let i = 0; i < p.length - 1; i++) {
    const l = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1])
    seg.push(l)
    total += l
  }
  let want = total * t
  for (let i = 0; i < seg.length; i++) {
    if (want <= seg[i]) {
      const k = want / seg[i]
      return [p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k, p[i + 1][0] - p[i][0]]
    }
    want -= seg[i]
  }
  return [...p[p.length - 1], 1]
}

function rose(cx, cy, R, mini) {
  let g = `<g transform="translate(${f(cx)},${f(cy)})">`
  g += `<circle r="${f(R)}" fill="#eadcbb" opacity=".8"/><circle r="${f(R)}" fill="none" stroke="#3b2a1c" stroke-width="1"/><circle r="${f(R * 0.86)}" fill="none" stroke="#3b2a1c" stroke-width=".5"/>`
  if (!mini) for (let i = 0; i < 32; i++) g += `<path transform="rotate(${i * 11.25})" d="M0,${f(-R * 0.86)}V${f(-R)}" stroke="#3b2a1c" stroke-width=".6"/>`
  const kite = (len, wid, a, c1, c2) =>
    `<g transform="rotate(${a})"><path d="M0,${f(-len)} L${f(wid)},0 L0,0Z" fill="${c1}"/><path d="M0,${f(-len)} L${f(-wid)},0 L0,0Z" fill="${c2}"/><path d="M0,${f(-len)} L${f(wid)},0 L0,0 L${f(-wid)},0Z" fill="none" stroke="#3b2a1c" stroke-width=".6"/></g>`
  if (!mini) for (let i = 0; i < 8; i++) g += kite(R * 0.52, R * 0.07, 22.5 + i * 45, '#3f6b5a', '#eadcbb')
  for (let i = 0; i < 4; i++) g += kite(R * 0.7, R * 0.1, 45 + i * 90, '#a3271c', '#eadcbb')
  for (let i = 0; i < 4; i++) g += kite(R * 0.98, R * 0.13, i * 90, '#1c2a47', '#d2a554')
  g += `<circle r="${f(R * 0.09)}" fill="#d2a554" stroke="#3b2a1c" stroke-width=".7"/>`
  // the north mark
  g += `<path d="M0,${f(-R * 1.34)} l${f(R * 0.09)},${f(R * 0.2)} h${f(-R * 0.18)}Z M${f(-R * 0.13)},${f(-R * 1.1)} h${f(R * 0.26)}" fill="#1c2a47" stroke="#1c2a47" stroke-width="1"/>`
  return g + '</g>'
}

function dividers(x, y, len, rot) {
  const leg = (a) =>
    `<g transform="rotate(${a})"><path d="M-3.4,6 L3.4,6 L1.2,${len} L0,${len + 9} L-1.2,${len}Z" fill="url(#brassLeg)" stroke="#5c421a" stroke-width=".7"/><path d="M-1,10 L-.4,${len - 4}" stroke="#fff3c4" stroke-width=".9" opacity=".7"/></g>`
  return `<g transform="translate(${x},${y}) rotate(${rot})"><g transform="translate(5,7)" opacity=".28">${leg(-11).replace(/url\(#brassLeg\)/g, '#000').replace(/#5c421a|#fff3c4/g, '#000')}${leg(11).replace(/url\(#brassLeg\)/g, '#000').replace(/#5c421a|#fff3c4/g, '#000')}</g>${leg(-11)}${leg(11)}<circle r="9.5" fill="url(#brassHead)" stroke="#5c421a" stroke-width=".9"/><circle r="3.4" fill="#5c421a"/><circle cx="-3" cy="-3.4" r="2" fill="#fff6d2" opacity=".8"/><rect x="-2.6" y="-24" width="5.2" height="16" rx="2.4" fill="url(#brassLeg)" stroke="#5c421a" stroke-width=".7"/></g>`
}

/**
 * o: {w,h,lonC,latC,k (px per degree of longitude), rose:[lon,lat,R], routes:[{pts:[[lon,lat]..],kind}], mini, dividers:[x,y,len,rot]}
 * returns {svg, proj}
 */
export function chart(o) {
  const { w, h, lonC, latC, k, mini = false } = o
  const id = uid('C')
  const proj = (lon, lat) => [(lon - lonC) * k + w / 2, (latC - lat) * k * 1.3 + h / 2]
  const P = (pts) => pts.map(([a, b]) => proj(a, b))
  const amp = mini ? 0.7 : 1.9
  const lands = [EUROPE, BRITAIN, IRELAND, AFRICA].map((L, i) => poly(rough(P(L), amp, 100 + i)))
  let land = lands.join(' ')
  for (const [lo, la, rx, ry] of ISLES) {
    const [x, y] = proj(lo, la)
    const pts = []
    for (let a = 0; a < 12; a++) pts.push([x + Math.cos((a / 12) * 6.283) * rx * k, y + Math.sin((a / 12) * 6.283) * ry * k * 1.3])
    land += ' ' + poly(rough(pts, amp * 0.5, 300 + Math.round(lo * 10)))
  }
  let s = `<svg class="art" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs>
<radialGradient id="${id}v" cx=".42" cy=".4" r=".8"><stop offset="0" stop-color="#f6ecd2"/><stop offset=".6" stop-color="#efe2c3"/><stop offset="1" stop-color="#dfcea6"/></radialGradient>
<radialGradient id="${id}st" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#a98850" stop-opacity=".2"/><stop offset=".7" stop-color="#a98850" stop-opacity=".08"/><stop offset="1" stop-color="#a98850" stop-opacity="0"/></radialGradient>
<linearGradient id="brassLeg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a6420"/><stop offset=".45" stop-color="#f1d083"/><stop offset="1" stop-color="#a87a2c"/></linearGradient>
<radialGradient id="brassHead" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fbe6a6"/><stop offset=".6" stop-color="#d2a554"/><stop offset="1" stop-color="#8a6420"/></radialGradient>
<clipPath id="${id}c"><rect x="0" y="0" width="${w}" height="${h}"/></clipPath></defs>`
  s += `<g clip-path="url(#${id}c)"><rect width="${w}" height="${h}" fill="${mini ? '#f4ead0' : `url(#${id}v)`}"/>`
  // old stains and the folds of the sheet
  if (!mini) {
    const r = rng(5)
    for (let i = 0; i < 7; i++) s += `<circle cx="${f(r() * w)}" cy="${f(r() * h)}" r="${f(50 + r() * 110)}" fill="url(#${id}st)"/>`
    for (const fx of [0.335, 0.668]) s += `<path d="M${f(w * fx)},0V${h}" stroke="#fff8e2" stroke-width="1.4" opacity=".5"/><path d="M${f(w * fx + 1.6)},0V${h}" stroke="#8d7446" stroke-width="1" opacity=".28"/>`
    s += `<path d="M0,${f(h * 0.5)}H${w}" stroke="#fff8e2" stroke-width="1.4" opacity=".5"/><path d="M0,${f(h * 0.5 + 1.6)}H${w}" stroke="#8d7446" stroke-width="1" opacity=".28"/>`
  }
  // rhumb lines from the rose and from a second centre off the sheet
  const [rx, ry] = proj(o.rose[0], o.rose[1])
  const R = o.rose[2]
  const far = Math.max(w, h) * 2
  const centres = mini ? [[rx, ry]] : [[rx, ry], [rx + R * 9.4, ry - R * 4.2], [rx + R * 5.2, ry + R * 6.1]]
  centres.forEach(([cx, cy], ci) => {
    const n = mini ? 16 : 32
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const main = i % (n / 8) === 0
      const col = main ? '#4a3524' : i % (n / 16) === 0 ? '#3f6b5a' : '#a3271c'
      s += `<path d="M${f(cx)},${f(cy)}L${f(cx + Math.cos(a) * far)},${f(cy + Math.sin(a) * far)}" stroke="${col}" stroke-width="${main ? 0.7 : 0.5}" opacity="${ci === 0 ? (main ? 0.42 : 0.26) : main ? 0.26 : 0.15}"/>`
    }
  })
  // land: a pale sea wash along the coast, the land, then the ink line
  s += `<path d="${land}" fill="none" stroke="#8fb3ad" stroke-width="${mini ? 7 : 13}" stroke-linejoin="round" opacity=".5"/>`
  s += `<path d="${land}" fill="none" stroke="#6f9b98" stroke-width="${mini ? 3 : 5}" stroke-linejoin="round" opacity=".5"/>`
  s += `<path d="${land}" fill="#d8bb7e"/>`
  if (!mini) {
    s += `<clipPath id="${id}l"><path d="${land}"/></clipPath><path d="${land}" fill="none" stroke="#b9975a" stroke-width="12" opacity=".4" clip-path="url(#${id}l)"/>`
    for (const rv of RIVERS) s += `<path d="${smooth(P(rv))}" fill="none" stroke="#5f8790" stroke-width="1.3" opacity=".8"/>`
    for (const [lo, la] of HILLS) {
      const [x, y] = proj(lo, la)
      s += `<path d="M${f(x - 8)},${f(y)} q4,-10 8,-1 q3,-7 7,1" fill="none" stroke="#7a5d36" stroke-width="1.1" opacity=".75"/><path d="M${f(x - 3)},${f(y - 4)} l2,4 M${f(x + 3)},${f(y - 3)} l1.6,3" stroke="#7a5d36" stroke-width=".7" opacity=".6"/>`
    }
  }
  s += `<path d="${land}" fill="none" stroke="#3b2a1c" stroke-width="${mini ? 0.9 : 1.3}" stroke-linejoin="round"/>`
  s += rose(rx, ry, R, mini)
  // routes
  for (const rt of o.routes || []) {
    const pp = P(rt.pts)
    const d = smooth(pp)
    if (rt.kind === 'plan') {
      s += `<path d="${d}" fill="none" stroke="#f6ecd2" stroke-width="${mini ? 4.5 : 7}" stroke-linecap="round" opacity=".9"/>`
      s += `<path d="${d}" fill="none" stroke="#a3271c" stroke-width="${mini ? 2 : 2.8}" stroke-dasharray="${mini ? '5 3.5' : '9 6'}" stroke-linecap="round"/>`
      const a = pp[pp.length - 2]
      const b = pp[pp.length - 1]
      const ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
      if (!mini) s += `<path transform="translate(${f(b[0])},${f(b[1])}) rotate(${f(ang)})" d="M-15,-6 L-3,0 L-15,6" fill="none" stroke="#a3271c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
    } else {
      s += `<path d="${d}" fill="none" stroke="#f6ecd2" stroke-width="5" stroke-linecap="round" opacity=".8"/>`
      s += `<path d="${d}" fill="none" stroke="#1c3a66" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/>`
    }
  }
  // scale bar
  if (!mini && o.scale) {
    const [sx, sy] = o.scale
    const u = (100 / 60) * k * 1.3 // 100 nautical miles on the latitude scale
    for (let i = 0; i < 4; i++) s += `<rect x="${f(sx + (i * u) / 2)}" y="${sy}" width="${f(u / 2)}" height="5" fill="${i % 2 ? '#eadcbb' : '#3b2a1c'}" stroke="#3b2a1c" stroke-width=".8"/>`
  }
  // neatline
  if (!mini) {
    const b = 9
    s += `<rect x="${b / 2}" y="${b / 2}" width="${w - b}" height="${h - b}" fill="none" stroke="#eadcbb" stroke-width="${b}"/>`
    const seg = 26
    for (let x = b; x < w - b; x += seg * 2) s += `<rect x="${x}" y="2.5" width="${Math.min(seg, w - b - x)}" height="4" fill="#3b2a1c"/><rect x="${x}" y="${h - 6.5}" width="${Math.min(seg, w - b - x)}" height="4" fill="#3b2a1c"/>`
    for (let y = b; y < h - b; y += seg * 2) s += `<rect x="2.5" y="${y}" width="4" height="${Math.min(seg, h - b - y)}" fill="#3b2a1c"/><rect x="${w - 6.5}" y="${y}" width="4" height="${Math.min(seg, h - b - y)}" fill="#3b2a1c"/>`
    s += `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" fill="none" stroke="#3b2a1c" stroke-width="1.4"/><rect x="${b}" y="${b}" width="${w - 2 * b}" height="${h - 2 * b}" fill="none" stroke="#3b2a1c" stroke-width="1"/>`
  } else {
    s += `<rect x=".75" y=".75" width="${w - 1.5}" height="${h - 1.5}" fill="none" stroke="#3b2a1c" stroke-width="1.5"/><rect x="3.5" y="3.5" width="${w - 7}" height="${h - 7}" fill="none" stroke="#3b2a1c" stroke-width=".6"/>`
  }
  // lamp light from the upper left, shadow to the lower right
  if (!mini) s += `<rect width="${w}" height="${h}" fill="url(#${id}v)" opacity="0"/>`
  s += '</g>'
  if (o.dividers) s += dividers(...o.dividers)
  s += '</svg>'
  return { svg: s, proj }
}

/** A small own-ship mark for the chart: the same hull drawing, inked. */
export function chartShip(kind, x, y, s, sails, flip) {
  return `<svg class="art cship" style="left:${f(x - 44 * s)}px;top:${f(y - 62 * s)}px" width="${f(88 * s)}" height="${f(70 * s)}" viewBox="-44 -62 88 70" aria-hidden="true"><g transform="scale(${flip ? -1 : 1},1)">${ship(kind, { s: 0.62, sails, ink: true })}<path d="M-34,3 q4,-2.4 8,0 t8,0 t8,0 t8,0 t8,0 t8,0 t8,0 t8,0" stroke="#1c3a66" stroke-width="1.6" fill="none"/></g></svg>`
}
