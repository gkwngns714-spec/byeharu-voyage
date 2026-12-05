// chart.mjs: the drawn sea chart (night sea, portolan lines, lamp-lit harbours, your hulls in brass).
import { f } from './art.mjs'

// Coasts as lon/lat, hand-placed. Iberia runs north coast -> west -> south -> east, closed far inland.
const IBERIA = [
  [0.6, 44.6], [-1.8, 43.4], [-3.0, 43.42], [-3.8, 43.5], [-4.8, 43.44], [-5.7, 43.6], [-6.9, 43.57], [-7.7, 43.76], [-8.25, 43.5], [-9.0, 43.2], [-9.27, 42.9],
  [-9.05, 42.6], [-8.85, 42.3], [-8.9, 42.1], [-8.87, 41.87], [-8.8, 41.5], [-8.68, 41.15], [-8.7, 40.9], [-8.76, 40.64], [-8.86, 40.3], [-8.92, 40.14],
  [-9.03, 39.75], [-9.1, 39.55], [-9.4, 39.36], [-9.35, 39.15], [-9.44, 38.95], [-9.5, 38.78], [-9.42, 38.69], [-9.2, 38.69], [-9.08, 38.74], [-8.96, 38.86],
  [-8.98, 38.68], [-9.16, 38.61], [-9.26, 38.52], [-9.22, 38.41], [-9.05, 38.45], [-8.9, 38.51], [-8.77, 38.4], [-8.8, 38.2], [-8.87, 37.95], [-8.8, 37.7],
  [-8.8, 37.4], [-8.9, 37.2], [-9.0, 37.02], [-8.9, 37.0], [-8.67, 37.09], [-8.3, 37.08], [-7.95, 36.98], [-7.6, 37.12], [-7.4, 37.17], [-7.1, 37.2],
  [-6.9, 37.18], [-6.6, 37.0], [-6.42, 36.84], [-6.35, 36.76], [-6.3, 36.62], [-6.29, 36.52], [-6.15, 36.35], [-6.03, 36.18], [-5.8, 36.07], [-5.6, 36.0],
  [-5.43, 36.07], [-5.35, 36.13], [-5.2, 36.3], [-4.9, 36.5], [-4.42, 36.71], [-4.0, 36.74], [-3.5, 36.72], [-3.0, 36.75], [-2.46, 36.83], [-2.2, 36.72],
  [-1.9, 37.0], [-1.6, 37.35], [-0.98, 37.58], [-0.7, 37.75], [-0.6, 38.2], [0.2, 38.75], [0.6, 39.5],
]
const AFRICA = [
  [-10.4, 30.0], [-9.8, 31.5], [-9.24, 32.3], [-8.5, 33.25], [-7.6, 33.6], [-6.9, 33.95], [-6.5, 34.4], [-6.2, 35.0], [-6.05, 35.5], [-5.93, 35.79], [-5.8, 35.8],
  [-5.5, 35.92], [-5.3, 35.9], [-5.25, 35.6], [-4.9, 35.3], [-4.3, 35.2], [-3.9, 35.25], [-3.3, 35.2], [-2.94, 35.3], [-2.9, 35.45], [-2.6, 35.1], [-2.1, 35.1],
  [-1.3, 35.3], [-0.64, 35.72], [0.6, 36.0], [0.6, 30.0],
]
const RIVERS = [
  [[-8.96, 38.86], [-8.5, 39.3], [-7.5, 39.65], [-5.5, 39.8], [-3.5, 40.0]],
  [[-8.68, 41.15], [-7.5, 41.15], [-6.2, 41.5], [-4.5, 41.6]],
  [[-6.35, 36.78], [-6.2, 36.95], [-6.08, 37.15], [-5.99, 37.38], [-5.0, 37.75], [-3.8, 38.0]],
  [[-7.4, 37.17], [-7.5, 38.0], [-7.0, 38.8], [-5.5, 39.0]],
]
const HILLS = [
  [-7.6, 40.3], [-7.2, 40.45], [-7.9, 42.5], [-6.8, 42.8], [-6.0, 42.9], [-5.0, 43.0], [-4.6, 40.4], [-5.3, 40.3], [-3.8, 40.8], [-5.6, 38.2], [-4.6, 38.35], [-3.6, 38.4],
  [-3.4, 37.05], [-2.9, 37.1], [-4.9, 36.8], [-7.9, 37.35], [-6.5, 39.5], [-2.6, 38.3], [-3.0, 39.6], [-1.8, 38.6], [-7.7, 41.6], [-6.6, 41.0],
  [-5.3, 35.2], [-4.6, 34.9], [-3.8, 34.9], [-5.6, 34.6], [-2.6, 34.7], [-1.6, 34.9], [-6.9, 38.5], [-7.9, 39.2],
]
export const HARBOUR = {
  lisbon: { n: 'Lisbon', at: [-9.14, 38.71], fl: 'prt' },
  setubal: { n: 'Setubal', at: [-8.89, 38.52], fl: 'prt' },
  porto: { n: 'Porto', at: [-8.66, 41.15], fl: 'prt' },
  seville: { n: 'Seville', at: [-5.99, 37.38], fl: 'esp' },
  sanlucar: { n: 'Sanlucar', at: [-6.35, 36.78], fl: 'esp' },
  cadiz: { n: 'Cadiz', at: [-6.29, 36.53], fl: 'esp' },
  malaga: { n: 'Malaga', at: [-4.42, 36.72], fl: 'esp' },
  gibraltar: { n: 'Gibraltar', at: [-5.35, 36.14], fl: 'esp' },
  ceuta: { n: 'Ceuta', at: [-5.31, 35.89], fl: 'prt' },
  tangier: { n: 'Tangier', at: [-5.8, 35.78], fl: null },
}
export const ROUTE = {
  porto: [[-9.14, 38.71], [-9.3, 38.66], [-9.6, 38.74], [-9.68, 39.1], [-9.62, 39.42], [-9.32, 39.9], [-9.1, 40.5], [-8.95, 40.9], [-8.78, 41.12], [-8.66, 41.15]],
  seville: [[-9.14, 38.71], [-9.3, 38.66], [-9.47, 38.5], [-9.42, 38.2], [-9.22, 37.6], [-9.2, 37.0], [-8.95, 36.84], [-8.0, 36.8], [-7.0, 36.84], [-6.56, 36.72], [-6.37, 36.77], [-6.2, 36.95], [-6.08, 37.15], [-5.99, 37.38]],
}

function chaikin(pts, closed, it = 1) {
  let p = pts
  for (let k = 0; k < it; k++) {
    const q = []
    const n = p.length
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = p[i]
      const b = p[(i + 1) % n]
      if (!closed && i === 0) q.push(a)
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75])
      if (!closed && i === n - 2) q.push(b)
    }
    p = q
  }
  return p
}
const dOf = (pts, closed) => 'M' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L') + (closed ? 'Z' : '')
/** The point a share `t` of the way along a line, its heading in degrees, and the line up to it. */
function along(pts, t) {
  const seg = []
  let total = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
    seg.push(l)
    total += l
  }
  let want = total * t
  const done = [pts[0]]
  for (let i = 0; i < seg.length; i++) {
    if (want <= seg[i]) {
      const k = want / seg[i]
      const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k
      const y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k
      done.push([x, y])
      return { at: [x, y], deg: (Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]) * 180) / Math.PI, done }
    }
    want -= seg[i]
    done.push(pts[i + 1])
  }
  const n = pts.length
  return { at: pts[n - 1], deg: (Math.atan2(pts[n - 1][1] - pts[n - 2][1], pts[n - 1][0] - pts[n - 2][0]) * 180) / Math.PI, done }
}

const HALO = 'paint-order="stroke" stroke="#050d18" stroke-width="3.6" stroke-linejoin="round"'
const PIRATE = ['M12 3.5a6 6 0 0 0-6 6c0 2 1 3.4 2.2 4.3V16h7.6v-2.2C17 12.9 18 11.5 18 9.5a6 6 0 0 0-6-6Z', 'M9.8 9.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z', 'M14.2 9.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z', 'M5 17.5 19 21', 'M19 17.5 5 21']

/**
 * o: id, w, h, top, bot (latitudes), lonC (centre longitude),
 *    labels [{k, side:'r'|'l', dx, dy, size}], pick (harbour key), plan (route key), own [{route, t}],
 *    fleets [{n, time, at:[lon,lat] | route + t, deg, px, py}], danger, rose [x, y, r], seas [{t, at, size, rot}], scale
 */
export function chart(o) {
  const { id, w, h, top, bot, lonC } = o
  const ky = h / (top - bot)
  const kx = ky * 0.788
  const lon0 = lonC - w / (2 * kx)
  const P = ([lon, lat]) => [(lon - lon0) * kx, (top - lat) * ky]
  const land1 = dOf(chaikin(IBERIA.map(P), true), true)
  const land2 = dOf(chaikin(AFRICA.map(P), true), true)
  const land = land1 + land2
  let s = ''
  // the water, its lines
  s += `<rect width="${w}" height="${h}" fill="url(#${id}sea)"/>`
  for (let lon = Math.ceil(lon0); lon < lon0 + w / kx; lon++) s += `<path d="M${f((lon - lon0) * kx)} 0V${h}" stroke="#8fa6c4" stroke-opacity=".1"/>`
  for (let lat = Math.ceil(bot); lat < top; lat++) s += `<path d="M0 ${f((top - lat) * ky)}H${w}" stroke="#8fa6c4" stroke-opacity=".1"/>`
  if (o.rose) {
    const [rx, ry] = o.rose
    for (let a = 0; a < 16; a++) {
      const t = (a * Math.PI) / 8
      s += `<path d="M${rx} ${ry}L${f(rx + Math.cos(t) * 2400)} ${f(ry + Math.sin(t) * 2400)}" stroke="#e9b949" stroke-opacity="${a % 2 ? 0.05 : 0.09}"/>`
    }
  }
  // the land
  s += `<path d="${land}" fill="none" stroke="#5aa0e6" stroke-opacity=".09" stroke-width="${f(Math.max(10, ky * 0.34))}" stroke-linejoin="round"/>`
  s += `<path d="${land}" fill="none" stroke="#7fbcf0" stroke-opacity=".13" stroke-width="${f(Math.max(5, ky * 0.15))}" stroke-linejoin="round"/>`
  s += `<path d="${land1}" fill="url(#${id}land)"/><path d="${land2}" fill="#4a4a34"/>`
  s += `<g clip-path="url(#${id}clip)"><path d="${land}" fill="none" stroke="#101c15" stroke-opacity=".55" stroke-width="${f(Math.max(7, ky * 0.2))}" stroke-linejoin="round"/>`
  for (const r of RIVERS) s += `<path d="${dOf(chaikin(r.map(P), false, 2))}" fill="none" stroke="#1b3f6b" stroke-opacity=".85" stroke-width="${f(Math.min(2.4, Math.max(1.3, ky * 0.02)))}" stroke-linecap="round"/>`
  const hs = Math.max(0.7, Math.min(1.5, ky / 70))
  for (const hp of HILLS) {
    const [x, y] = P(hp)
    if (x < -20 || x > w + 20 || y < -20 || y > h + 20) continue
    s += `<path d="M${f(x - 9 * hs)} ${f(y + 3 * hs)}l${f(5 * hs)} ${f(-7 * hs)}l${f(4 * hs)} ${f(5 * hs)}l${f(4 * hs)} ${f(-8 * hs)}l${f(6 * hs)} ${f(10 * hs)}" fill="none" stroke="#1d3024" stroke-width="${f(1.5 * hs)}" stroke-linejoin="round" stroke-linecap="round"/>`
    s += `<path d="M${f(x - 4 * hs)} ${f(y - 4 * hs)}l${f(4 * hs)} ${f(5 * hs)}M${f(x + 4 * hs)} ${f(y - 7 * hs)}l${f(6 * hs)} ${f(10 * hs)}" fill="none" stroke="#6f8f6a" stroke-opacity=".5" stroke-width="${f(1 * hs)}" stroke-linecap="round"/>`
  }
  s += `</g><path d="${land}" fill="none" stroke="#b3c5d3" stroke-width="1.3" stroke-linejoin="round"/>`
  // sea names
  for (const n of o.seas || []) {
    const [x, y] = P(n.at)
    s += `<text x="${f(x)}" y="${f(y)}" font-size="${n.size || 14}" font-style="italic" letter-spacing="${n.sp ?? 3}" fill="#7f9cc0" text-anchor="middle" ${n.rot ? `transform="rotate(${n.rot} ${f(x)} ${f(y)})"` : ''}>${n.t}</text>`
  }
  if (o.rose) {
    const [rx, ry, rr] = o.rose
    const pt = (a, len) => `${f(rx + Math.cos(a) * len)} ${f(ry + Math.sin(a) * len)}`
    s += `<circle cx="${rx}" cy="${ry}" r="${rr}" fill="#07111e" fill-opacity=".55" stroke="#e9b949" stroke-opacity=".5"/><circle cx="${rx}" cy="${ry}" r="${f(rr * 0.72)}" fill="none" stroke="#e9b949" stroke-opacity=".3"/>`
    for (let a = 0; a < 8; a++) {
      const t = (a * Math.PI) / 4 - Math.PI / 2
      const len = a % 2 ? rr * 0.62 : rr * 1.18
      s += `<path d="M${pt(t, len)}L${pt(t + 0.5, rr * 0.2)}L${rx} ${ry}Z" fill="${a === 0 ? '#e9b949' : '#d7e2ee'}" fill-opacity="${a % 2 ? 0.55 : 0.95}"/><path d="M${pt(t, len)}L${pt(t - 0.5, rr * 0.2)}L${rx} ${ry}Z" fill="#33475f"/>`
    }
    s += `<text x="${rx}" y="${f(ry - rr * 1.18 - 5)}" font-size="13" font-weight="700" fill="#e9b949" text-anchor="middle" ${HALO}>N</text>`
  }
  // raiders' water
  if (o.danger) {
    const [x, y] = P(o.danger)
    const rx = 1.05 * kx
    const ry = 0.33 * ky
    s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#${id}hatch)" stroke="#f0655a" stroke-width="1.4" stroke-dasharray="5 5" stroke-opacity=".85"/>`
    s += `<g transform="translate(${f(x - 12)} ${f(y - 12 + ry * 0.9)})"><circle cx="12" cy="12" r="15" fill="#2a0f12" stroke="#f0655a" stroke-width="1.6"/>${PIRATE.map((d) => `<path d="${d}" fill="none" stroke="#ff9d9d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</g>`
    if (o.dangerLabel) s += `<text x="${f(x - 22)}" y="${f(y + ry * 0.9 + 5)}" font-size="13" font-weight="700" fill="#ff9d9d" text-anchor="end" ${HALO}>Raiders</text>`
  }
  // courses: your fleets under way (blue), the course being chosen (brass)
  for (const c of o.own || []) {
    const pts = chaikin(ROUTE[c.route].map(P), false, 2)
    const a = along(pts, c.t)
    s += `<path d="${dOf(pts)}" fill="none" stroke="#55a8ff" stroke-opacity=".6" stroke-width="2.2" stroke-dasharray="2 7" stroke-linecap="round"/><path d="${dOf(a.done)}" fill="none" stroke="#55a8ff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`
  }
  if (o.plan) {
    const pts = chaikin(ROUTE[o.plan].map(P), false, 2)
    s += `<path d="${dOf(pts)}" fill="none" stroke="#e9b949" stroke-opacity=".2" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`
    s += `<path d="${dOf(pts)}" fill="none" stroke="#f6cf6b" stroke-width="3" stroke-dasharray="9 7" stroke-linecap="round" stroke-linejoin="round"/>`
    for (const t of o.planMarks || [0.3, 0.62]) {
      const a = along(pts, t)
      s += `<path transform="translate(${f(a.at[0])} ${f(a.at[1])}) rotate(${f(a.deg)})" d="M-6 -6 5 0-6 6Z" fill="#f6cf6b" stroke="#050d18" stroke-width="1.2"/>`
    }
  }
  // harbours: a lamp, a flag, a name
  for (const l of o.labels || []) {
    const hb = HARBOUR[l.k]
    const [x, y] = P(hb.at)
    const picked = o.pick === l.k
    const size = l.size || 13
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${picked ? 15 : 11}" fill="url(#${id}lamp)"/>`
    if (picked) s += `<circle cx="${f(x)}" cy="${f(y)}" r="12" fill="none" stroke="#f6cf6b" stroke-width="2.6"/><circle cx="${f(x)}" cy="${f(y)}" r="18.5" fill="none" stroke="#f6cf6b" stroke-opacity=".45" stroke-width="1.6"/>`
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="3.4" fill="#ffe9c2" stroke="#050d18" stroke-width="1"/>`
    if (l.bare) continue
    const left = l.side === 'l'
    const lx = x + (l.dx || 0) + (left ? -(picked ? 20 : 10) : picked ? 20 : 10)
    const ly = y + (l.dy || 0)
    const hasFlag = hb.fl && !l.nf
    const fw = hasFlag ? 20 : 0
    const tx = left ? lx - (hasFlag ? fw + 5 : 0) : lx + (hasFlag ? fw + 5 : 0)
    if (hasFlag) s += `<svg x="${f(left ? lx - fw : lx)}" y="${f(ly - 7)}" width="${fw}" height="${f((fw * 2) / 3)}" viewBox="0 0 30 20"><use href="#fl-${hb.fl}"/></svg>`
    s += `<text x="${f(tx)}" y="${f(ly + size * 0.36)}" font-size="${size}" font-weight="700" fill="${picked ? '#ffe2a0' : '#f2f5f9'}" text-anchor="${left ? 'end' : 'start'}" ${HALO}>${hb.n}</text>`
  }
  // your fleets: the subject of the chart
  for (const fl of o.fleets || []) {
    let at
    let deg = fl.deg || 0
    if (fl.route) {
      const a = along(chaikin(ROUTE[fl.route].map(P), false, 2), fl.t)
      at = a.at
      deg = a.deg
    } else at = P(fl.at)
    const [x, y] = [at[0] + (fl.ox || 0), at[1] + (fl.oy || 0)]
    const k = fl.k || 1
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(21 * k)}" fill="#e9b949" fill-opacity=".16" stroke="#e9b949" stroke-opacity=".7" stroke-width="1.5"/>`
    s += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${k})"><use href="#hulltop" x="-18" y="-9" width="36" height="18"/></g>`
    if (fl.n) {
      const tw = fl.n.length * 8 + (fl.time ? fl.time.length * 7.6 + 10 : 0) + 22
      const px = x + (fl.px ?? 26)
      const py = y + (fl.py ?? -13)
      const rx0 = fl.pl ? px - tw : px
      s += `<rect x="${f(rx0)}" y="${f(py)}" width="${f(tw)}" height="26" rx="13" fill="#0a1420" stroke="${fl.on ? '#f6cf6b' : '#a7761c'}" stroke-width="${fl.on ? 2.2 : 1.5}"/>`
      s += `<text x="${f(rx0 + 11)}" y="${f(py + 17.5)}" font-size="13" font-weight="700" fill="#f6cf6b">${fl.n}${fl.time ? `<tspan dx="8" fill="${fl.tc || '#8fc6ff'}">${fl.time}</tspan>` : ''}</text>`
    }
  }
  if (o.scale) {
    const px = f((50 / 69) * ky)
    s += `<g transform="translate(${o.scale[0]} ${o.scale[1]})"><path d="M0 0v6h${px}v-6" fill="none" stroke="#d7e2ee" stroke-width="1.6"/><text x="${f(px / 2)}" y="-2" font-size="13" font-weight="700" fill="#d7e2ee" text-anchor="middle" ${HALO}>50 mi</text></g>`
  }
  return `<svg class="art chart" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Sea chart">
    <defs>
      <radialGradient id="${id}sea" cx="42%" cy="46%" r="78%"><stop offset="0" stop-color="#15375f"/><stop offset=".6" stop-color="#0c2140"/><stop offset="1" stop-color="#061223"/></radialGradient>
      <linearGradient id="${id}land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c5f47"/><stop offset=".7" stop-color="#3a5740"/><stop offset="1" stop-color="#4b5637"/></linearGradient>
      <radialGradient id="${id}lamp"><stop offset="0" stop-color="#ffd98a" stop-opacity=".75"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
      <pattern id="${id}hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="8" height="8" fill="#f0655a" fill-opacity=".1"/><path d="M0 0V8" stroke="#f0655a" stroke-opacity=".5" stroke-width="2"/></pattern>
      <clipPath id="${id}clip"><path d="${land}"/></clipPath>
    </defs>${s}
  </svg>`
}
