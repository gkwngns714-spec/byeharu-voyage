// Shared art for the "sea is the screen" mock: the coast (decoded from the repo's own Natural Earth
// tiles), the chart painter, the ship and skyline drawings, icons and flags. Pure string builders.
import fs from 'node:fs'
import path from 'node:path'
import { SKY } from './sky.mjs'

const ROOT = process.cwd()

// ── icons: the repo's own 24x24 line set (src/components/ui/icons.ts), read as data ────────────
const iconSrc = fs.readFileSync(path.join(ROOT, 'src/components/ui/icons.ts'), 'utf8')
const iconBody = iconSrc.slice(iconSrc.indexOf('export const ICON_PATHS'))
const ICON_PATHS = new Function('return ' + iconBody.slice(iconBody.indexOf('{'), iconBody.lastIndexOf('}') + 1))()
export function ico(name, size = 20, cls = '', sw = 1.6) {
  const p = ICON_PATHS[name]
  if (!p) throw new Error('no icon ' + name)
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p.map((d) => `<path d="${d}"/>`).join('')}</svg>`
}

// ── flags, drawn small (1508: Portugal's white with the shield, Castile's Burgundy cross) ─────
export function flag(code, w = 22) {
  const h = Math.round((w * 14) / 20)
  const body = {
    PRT: `<rect width="20" height="14" fill="#f4f1e6"/><path d="M7 3.2h6v4.2c0 2-1.4 3.2-3 3.9-1.6-.7-3-1.9-3-3.9Z" fill="#c8283a"/><path d="M8.3 4.4h3.4v2.9c0 1.1-.8 1.9-1.7 2.3-.9-.4-1.7-1.2-1.7-2.3Z" fill="#f4f1e6"/><circle cx="10" cy="6.4" r=".9" fill="#2a4fa0"/>`,
    ESP: `<rect width="20" height="14" fill="#f4f1e6"/><path d="M2 1.5 18 12.5M18 1.5 2 12.5" stroke="#d2222d" stroke-width="2.2" stroke-linecap="square"/>`,
    FRA: `<rect width="20" height="14" fill="#2b4a9b"/><circle cx="6" cy="5" r="1.3" fill="#e9c35b"/><circle cx="14" cy="5" r="1.3" fill="#e9c35b"/><circle cx="10" cy="9.6" r="1.3" fill="#e9c35b"/>`,
    MAR: `<rect width="20" height="14" fill="#b3232c"/>`,
  }[code]
  return `<svg class="flag" viewBox="0 0 20 14" width="${w}" height="${h}" aria-hidden="true">${body}<rect x=".5" y=".5" width="19" height="13" fill="none" stroke="rgba(0,0,0,.45)"/></svg>`
}

// ── the coast: public/coast/mid tiles (20 degrees, quantum 0.004), rings of lon / lat ─────────
const Q = 0.004
const TILE = 20
const SIDE = Math.round(TILE / Q)
function loadTile(ix, iy) {
  const west = -180 + ix * TILE
  const north = -90 + (iy + 1) * TILE
  const json = JSON.parse(fs.readFileSync(path.join(ROOT, `public/coast/mid/${ix}_${iy}.json`), 'utf8'))
  return json.map((ring) => {
    const pts = []
    let x = 0
    let y = 0
    for (let i = 0; i < ring.length; i += 2) {
      x += ring[i]
      y += ring[i + 1]
      pts.push({ lon: west + x * Q, lat: north - y * Q, edge: x <= 0 || x >= SIDE || y <= 0 || y >= SIDE, ex: x <= 0 || x >= SIDE, ey: y <= 0 || y >= SIDE })
    }
    return pts
  })
}
const square = (w, n) => [
  { lon: w, lat: n, edge: true, ex: true, ey: true },
  { lon: w + TILE, lat: n, edge: true, ex: true, ey: true },
  { lon: w + TILE, lat: n - TILE, edge: true, ex: true, ey: true },
  { lon: w, lat: n - TILE, edge: true, ex: true, ey: true },
]
const RINGS = [...loadTile(8, 6), ...loadTile(9, 6), ...loadTile(8, 5), square(0, 30), ...loadTile(8, 7), ...loadTile(9, 7)]

// ── the harbours (real names from the game; positions are the real places) ────────────────────
export const P = {
  lisbon: [-9.14, 38.71, 'Lisbon', 'PRT'],
  setubal: [-8.89, 38.52, 'Setubal', 'PRT'],
  porto: [-8.62, 41.15, 'Porto', 'PRT'],
  seville: [-5.99, 37.39, 'Seville', 'ESP'],
  sanlucar: [-6.35, 36.78, 'Sanlucar', 'ESP'],
  cadiz: [-6.29, 36.53, 'Cadiz', 'ESP'],
  malaga: [-4.42, 36.72, 'Malaga', 'ESP'],
  gibraltar: [-5.35, 36.14, 'Gibraltar', 'ESP'],
  ceuta: [-5.31, 35.89, 'Ceuta', 'PRT'],
  tangier: [-5.8, 35.78, 'Tangier', 'PRT'],
  sale: [-6.8, 34.04, 'Sale', 'MAR'],
  safi: [-9.24, 32.3, 'Safi', 'MAR'],
  valencia: [-0.38, 39.47, 'Valencia', 'ESP'],
  oran: [-0.64, 35.7, 'Oran', 'MAR'],
  vincent: [-9.0, 37.02, 'Cape St Vincent', ''],
}
export const ANCHORAGE = [-6.52, 36.9] // Seville's anchorage, at the river mouth

// ── sea routes, as lon / lat waypoints kept off the drawn land ───────────────────────────────
export const R = {
  lisPor: [[-9.2, 38.68], [-9.4, 38.64], [-9.64, 38.78], [-9.62, 39.36], [-9.25, 40.2], [-8.92, 40.95], [-8.72, 41.14]],
  lisSev: [[-9.2, 38.68], [-9.4, 38.62], [-9.46, 38.38], [-9.2, 37.6], [-9.17, 36.96], [-8.9, 36.84], [-7.9, 36.8], [-7.0, 36.86], [-6.52, 36.9]],
  lisSet: [[-9.2, 38.68], [-9.4, 38.62], [-9.36, 38.36], [-9.05, 38.4], [-8.92, 38.48]],
  malIn: [[-5.6, 35.96], [-5.2, 36.05], [-4.7, 36.4], [-4.44, 36.68]],
}
export function along(pts, t) {
  const seg = []
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    seg.push(d)
    total += d
  }
  let want = total * t
  for (let i = 0; i < seg.length; i++) {
    if (want <= seg[i] || i === seg.length - 1) {
      const k = seg[i] ? Math.min(1, want / seg[i]) : 0
      const a = pts[i]
      const b = pts[i + 1]
      const lon = a[0] + (b[0] - a[0]) * k
      const lat = a[1] + (b[1] - a[1]) * k
      const hd = (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI
      return { lon, lat, hd, done: [...pts.slice(0, i + 1), [lon, lat]], rest: [[lon, lat], ...pts.slice(i + 1)] }
    }
    want -= seg[i]
  }
}

const RIVERS = [
  [[-9.1, 38.75], [-8.9, 38.98], [-8.45, 39.4], [-7.9, 39.5], [-7.4, 39.68], [-6.7, 39.7], [-6.0, 39.84], [-5.2, 39.78], [-4.4, 39.9], [-3.6, 39.86], [-3.0, 40.1], [-2.3, 40.3], [-2.0, 40.55]],
  [[-8.65, 41.14], [-8.1, 41.05], [-7.6, 41.2], [-7.0, 41.02], [-6.5, 41.3], [-5.8, 41.5], [-5.0, 41.48], [-4.2, 41.62], [-3.5, 41.6], [-2.9, 41.8]],
  [[-5.99, 37.39], [-5.6, 37.62], [-5.2, 37.7], [-4.8, 37.9], [-4.2, 37.95], [-3.6, 38.02], [-3.0, 37.95]],
  [[-7.4, 37.18], [-7.52, 37.6], [-7.42, 38.1], [-7.2, 38.5], [-7.0, 38.86], [-6.4, 38.9], [-5.8, 39.0], [-5.0, 39.02], [-4.3, 39.14], [-3.5, 39.08]],
  [[0.7, 40.7], [-0.9, 41.65], [-2.0, 42.2], [-3.0, 42.7]],
  [[-6.8, 34.04], [-6.0, 34.2], [-5.0, 34.0], [-4.2, 33.6]],
]
const LANDS = [[-7.9, 39.72, 'Portugal', 14], [-5.6, 40.3, 'Castile', 19], [-5.0, 34.6, 'Morocco', 18]]

const f1 = (n) => (Math.round(n * 10) / 10).toString()

/**
 * THE CHART. One painter for every artboard: sea, shoal bands, rhumb lines and rose, land with
 * relief, coast, sea names, dawn light, other traffic, harbours as lamps, routes, your fleets.
 * The svg's viewBox is its pixel size, so every font-size in it is a real px.
 */
export function chart(o) {
  const { id, w, h, s } = o
  const X = (lon) => o.px + (lon - o.lon) * s
  const Y = (lat) => o.py - (lat - o.lat) * s
  const xy = (p) => `${f1(X(p[0]))} ${f1(Y(p[1]))}`
  const line = (pts) => 'M' + pts.map(xy).join('L')
  const smooth = (pts) => {
    const q = pts.map((p) => [X(p[0]), Y(p[1])])
    let d = 'M' + f1(q[0][0]) + ' ' + f1(q[0][1])
    for (let i = 0; i < q.length - 1; i++) {
      const p0 = q[i - 1] || q[i], p1 = q[i], p2 = q[i + 1], p3 = q[i + 2] || p2
      d += 'C' + f1(p1[0] + (p2[0] - p0[0]) / 5) + ' ' + f1(p1[1] + (p2[1] - p0[1]) / 5) + ' ' + f1(p2[0] - (p3[0] - p1[0]) / 5) + ' ' + f1(p2[1] - (p3[1] - p1[1]) / 5) + ' ' + f1(p2[0]) + ' ' + f1(p2[1])
    }
    return d
  }
  const m = 60
  let land = ''
  let coast = ''
  for (const ring of RINGS) {
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9
    for (const p of ring) {
      const x = X(p.lon), y = Y(p.lat)
      if (x < minx) minx = x
      if (x > maxx) maxx = x
      if (y < miny) miny = y
      if (y > maxy) maxy = y
    }
    if (maxx < -m || minx > w + m || maxy < -m || miny > h + m) continue
    land += 'M' + ring.map((p) => `${f1(X(p.lon))} ${f1(Y(p.lat))}`).join('L') + 'Z'
    let pen = false
    for (let i = 0; i <= ring.length; i++) {
      const a = ring[(i + ring.length - 1) % ring.length]
      const b = ring[i % ring.length]
      const cut = (a.ex && b.ex && Math.abs(a.lon - b.lon) < 1e-9) || (a.ey && b.ey && Math.abs(a.lat - b.lat) < 1e-9)
      if (i === 0) continue
      if (cut) { pen = false; continue }
      coast += (pen ? 'L' : `M${f1(X(a.lon))} ${f1(Y(a.lat))}L`) + `${f1(X(b.lon))} ${f1(Y(b.lat))}`
      pen = true
    }
  }

  // graticule
  let grid = ''
  for (let lon = Math.ceil(o.lon - o.px / s); X(lon) < w; lon++) grid += `M${f1(X(lon))} 0V${h}`
  for (let lat = Math.floor(o.lat + o.py / s); Y(lat) < h; lat--) grid += `M0 ${f1(Y(lat))}H${w}`

  // the rose and its rhumb lines
  let rose = ''
  if (o.rose) {
    const rx = X(o.rose[0]), ry = Y(o.rose[1]), rr = o.rose[2] || 30
    let rh = ''
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      rh += `M${f1(rx)} ${f1(ry)}L${f1(rx + Math.sin(a) * 2600)} ${f1(ry - Math.cos(a) * 2600)}`
    }
    const star = (r1, r2, off) => {
      let d = ''
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + off
        const r = i % 2 ? r2 : r1
        d += (i ? 'L' : 'M') + f1(rx + Math.sin(a) * r) + ' ' + f1(ry - Math.cos(a) * r)
      }
      return d + 'Z'
    }
    rose = `<path d="${rh}" stroke="#e2b45c" stroke-opacity=".075" stroke-width="1" fill="none"/>
      <g opacity=".8"><circle cx="${f1(rx)}" cy="${f1(ry)}" r="${rr}" fill="rgba(5,13,26,.5)" stroke="#e2b45c" stroke-opacity=".5"/>
      <circle cx="${f1(rx)}" cy="${f1(ry)}" r="${rr - 5}" fill="none" stroke="#e2b45c" stroke-opacity=".25" stroke-dasharray="1 4"/>
      <path d="${star(rr - 8, (rr - 8) * 0.36, Math.PI / 4)}" fill="#8b97a5" fill-opacity=".35"/>
      <path d="${star(rr - 2, (rr - 2) * 0.24, 0)}" fill="#e2b45c" fill-opacity=".8"/>
      <path d="M${f1(rx)} ${f1(ry - rr + 2)}L${f1(rx + (rr - 2) * 0.17)} ${f1(ry)}L${f1(rx)} ${f1(ry)}Z" fill="#0a1420" fill-opacity=".6"/>
      <text x="${f1(rx)}" y="${f1(ry - rr - 6)}" text-anchor="middle" font-size="13" font-weight="700" fill="#e2b45c">N</text></g>`
  }

  // sea names
  const names = (o.names || []).map((n) => `<text x="${f1(X(n[0]))}" y="${f1(Y(n[1]))}" text-anchor="middle" font-size="${n[3] || 14}" font-style="italic" letter-spacing="${n[4] ?? 5}" fill="#7f9bb8" fill-opacity=".6"${n[5] ? ` transform="rotate(${n[5]} ${f1(X(n[0]))} ${f1(Y(n[1]))})"` : ''}>${n[2]}</text>`).join('')

  // other traffic: cold lights with a short wake
  const npc = (o.npc || []).map(([lon, lat, hd, kind]) => {
    const c = kind === 'p' ? '#ff9d9d' : '#8fd8ff'
    return `<g transform="translate(${f1(X(lon))} ${f1(Y(lat))}) rotate(${hd})"><path d="M0 4V15" stroke="${c}" stroke-opacity=".28" stroke-width="1.2"/><circle r="5.5" fill="${c}" fill-opacity=".14"/><path d="M0 -4.5C2.2 -2 2.4 2 1.6 4.2H-1.6C-2.4 2 -2.2 -2 0 -4.5Z" fill="${c}" fill-opacity=".9"/></g>`
  }).join('')

  // risk water
  const risk = (o.risk || []).map(([lon, lat, rx, ry, label, lx, ly]) => `<g><ellipse cx="${f1(X(lon))}" cy="${f1(Y(lat))}" rx="${rx}" ry="${ry}" fill="url(#hatch-${id})" stroke="#f0655a" stroke-opacity=".55" stroke-dasharray="3 5"/>${label ? `<g transform="translate(${f1(X(lon) + (lx || 0))} ${f1(Y(lat) + (ly || 0))})"><rect x="-38" y="-12" width="76" height="22" fill="rgba(30,8,10,.82)" stroke="#f0655a" stroke-opacity=".6"/><text x="0" y="4" text-anchor="middle" font-size="13" font-weight="700" fill="#ff8f86">${label}</text></g>` : ''}</g>`).join('')

  // harbours
  const ports = (o.ports || []).map((q) => {
    const [lon, lat, name] = P[q.k]
    const x = X(lon), y = Y(lat)
    const dx = q.dx ?? 9, dy = q.dy ?? 4
    if (q.k === 'vincent') return `<g><path d="M${f1(x - 3)} ${f1(y)}h6M${f1(x)} ${f1(y - 3)}v6" stroke="#8b97a5" stroke-width="1.2"/>${q.label === false ? '' : `<text x="${f1(x + dx)}" y="${f1(y + dy)}" text-anchor="${q.a || 'start'}" font-size="13" font-style="italic" fill="#8b97a5" class="halo">${name}</text>`}</g>`
    const home = q.home
    const r = home ? 20 : q.major ? 13 : 9
    return `<g><circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="url(#lamp-${id})"/>
      ${home ? `<circle cx="${f1(x)}" cy="${f1(y)}" r="8" fill="none" stroke="#e2b45c" stroke-width="1.6"/><circle cx="${f1(x)}" cy="${f1(y)}" r="12.5" fill="none" stroke="#e2b45c" stroke-opacity=".35"/>` : ''}
      <circle cx="${f1(x)}" cy="${f1(y)}" r="${home ? 3.2 : q.major ? 2.6 : 2}" fill="#fff4dc"/>
      ${q.label === false ? '' : `<text x="${f1(x + dx)}" y="${f1(y + dy)}" text-anchor="${q.a || 'start'}" font-size="${home ? 15 : 13}" font-weight="${home ? 700 : q.major ? 600 : 500}" fill="${home ? '#f3f5f8' : q.major ? '#dfe6ee' : '#b6c0cc'}" class="halo">${name}</text>`}</g>`
  }).join('')

  // routes
  const routes = (o.routes || []).map((r) => {
    if (r.kind === 'ghost') return `<path d="${line(r.pts)}" fill="none" stroke="#e2b45c" stroke-opacity=".75" stroke-width="2" stroke-dasharray="1 6" stroke-linecap="round" stroke-linejoin="round"/>`
    if (r.kind === 'plan') return `<path d="${line(r.pts)}" fill="none" stroke="#e2b45c" stroke-opacity=".16" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="${line(r.pts)}" fill="none" stroke="#f0c877" stroke-width="2.6" stroke-dasharray="9 6" stroke-linecap="round" stroke-linejoin="round"/>`
    if (r.kind === 'river') return `<path d="${line(r.pts)}" fill="none" stroke="#3f77ad" stroke-opacity=".9" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`
    const a = along(r.pts, r.t)
    return `<path d="${line(a.done)}" fill="none" stroke="#e2b45c" stroke-opacity=".5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="${line(a.rest)}" fill="none" stroke="#e2b45c" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round" stroke-linejoin="round"/>`
  }).join('')

  // a chosen place: EVE-style corner brackets
  const bracket = (x, y, r, c = '#e2b45c') => {
    const k = r * 0.45
    return `<path d="M${f1(x - r)} ${f1(y - r + k)}V${f1(y - r)}H${f1(x - r + k)}M${f1(x + r - k)} ${f1(y - r)}H${f1(x + r)}V${f1(y - r + k)}M${f1(x + r)} ${f1(y + r - k)}V${f1(y + r)}H${f1(x + r - k)}M${f1(x - r + k)} ${f1(y + r)}H${f1(x - r)}V${f1(y + r - k)}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="square"/>`
  }
  const dests = (o.dests || []).map((d) => {
    const x = X(d.lon), y = Y(d.lat)
    return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${d.sel ? 9 : 7}" fill="rgba(226,180,92,.14)" stroke="${d.sel ? '#f0c877' : '#4fcb8b'}" stroke-width="${d.sel ? 2 : 1.6}"/>${d.sel ? bracket(x, y, 17) : ''}`
  }).join('')

  // small figure tags pinned to a place
  const tags = (o.tags || []).map((t) => {
    const x = X(t.lon), y = Y(t.lat)
    const tw = t.w || Math.round(t.text.length * 8 + 16)
    const bx = x + (t.dx || 0), by = y + (t.dy || -30)
    const col = t.col || '#4fcb8b'
    return `<g><path d="M${f1(x)} ${f1(y)}L${f1(bx)} ${f1(by + 11)}" stroke="${col}" stroke-opacity=".6"/><rect x="${f1(bx - tw / 2)}" y="${f1(by)}" width="${tw}" height="22" fill="rgba(5,12,22,.9)" stroke="${col}" stroke-opacity="${t.sel ? 1 : 0.55}" stroke-width="${t.sel ? 1.5 : 1}"/><text x="${f1(bx)}" y="${f1(by + 16)}" text-anchor="middle" font-size="13" font-weight="700" fill="${col}">${t.text}</text></g>`
  }).join('')

  // your fleets: a lit gold hull, a wake, a number, a name
  const fleets = (o.fleets || []).map((f) => {
    const x = X(f.lon), y = Y(f.lat)
    const k = f.big ? 1.25 : 1
    const tx = f.tx ?? 26, ty = f.ty ?? -26
    const tw = Math.round(f.name.length * 7.6 + 36)
    const tagX = x + tx, tagY = y + ty
    const ax = tx >= 0 ? tagX : tagX + tw
    return `<g>
      ${f.sel ? bracket(x, y, 25 * k) : ''}
      <circle cx="${f1(x)}" cy="${f1(y)}" r="${17 * k}" fill="url(#halo-${id})"/>
      <circle cx="${f1(x)}" cy="${f1(y)}" r="${15 * k}" fill="none" stroke="#e2b45c" stroke-opacity=".7" stroke-width="1.2"/>
      <g transform="translate(${f1(x)} ${f1(y)}) rotate(${f.hd || 0}) scale(${k})">
        ${f.sail ? `<path d="M-3 12C-5 22 -7 30 -10 40M3 12C5 22 7 30 10 40M0 13V34" stroke="#cfe6ff" stroke-opacity=".5" stroke-width="1.2" fill="none" stroke-linecap="round"/>` : ''}
        <path d="M0 -13C5.2 -8 6.2 4 4.2 11H-4.2C-6.2 4 -5.2 -8 0 -13Z" fill="#e2b45c" stroke="#1a1204" stroke-width="1.2"/>
        <path d="M-7 -1.5Q0 ${f.sail ? -6.5 : -2.5} 7 -1.5" stroke="#fff4dc" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <circle r="1.3" cy="-1.5" fill="#1a1204"/>
      </g>
      <path d="M${f1(x + (tx >= 0 ? 12 : -12) * k)} ${f1(y + (ty >= 0 ? 10 : -10) * k)}L${f1(ax)} ${f1(tagY + 12)}" stroke="#e2b45c" stroke-opacity=".7"/>
      <g transform="translate(${f1(tagX)} ${f1(tagY)})"><rect width="${tw}" height="24" fill="rgba(5,12,22,.92)" stroke="#e2b45c" stroke-opacity=".8"/><rect width="22" height="24" fill="#e2b45c"/><text x="11" y="17" text-anchor="middle" font-size="14" font-weight="800" fill="#1a1204">${f.n}</text><text x="29" y="17" font-size="13" font-weight="700" fill="#f3f5f8">${f.name}</text></g>
    </g>`
  }).join('')

  return `<svg class="chart" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${o.label || 'Sea chart'}">
  <defs>
    <radialGradient id="sea-${id}" cx="${f1((o.glowX ?? X(P.lisbon[0])) / w * 100)}%" cy="${f1((o.glowY ?? Y(P.lisbon[1])) / h * 100)}%" r="85%"><stop offset="0" stop-color="#143258"/><stop offset=".45" stop-color="#0b1f3b"/><stop offset="1" stop-color="#061223"/></radialGradient>
    <linearGradient id="land-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a4739"/><stop offset="1" stop-color="#1c3229"/></linearGradient>
    <radialGradient id="lamp-${id}"><stop offset="0" stop-color="#ffe9c2" stop-opacity=".85"/><stop offset=".35" stop-color="#ffd99a" stop-opacity=".32"/><stop offset="1" stop-color="#ffd99a" stop-opacity="0"/></radialGradient>
    <radialGradient id="halo-${id}"><stop offset="0" stop-color="#e2b45c" stop-opacity=".1"/><stop offset=".7" stop-color="#e2b45c" stop-opacity=".22"/><stop offset="1" stop-color="#e2b45c" stop-opacity=".05"/></radialGradient>
    <linearGradient id="dawn-${id}" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="#02050c" stop-opacity=".46"/><stop offset=".5" stop-color="#02050c" stop-opacity=".08"/><stop offset="1" stop-color="#ffc488" stop-opacity=".1"/></linearGradient>
    <radialGradient id="vig-${id}" cx="50%" cy="50%" r="75%"><stop offset=".55" stop-color="#02050a" stop-opacity="0"/><stop offset="1" stop-color="#02050a" stop-opacity=".6"/></radialGradient>
    <pattern id="hill-${id}" width="118" height="92" patternUnits="userSpaceOnUse"><path d="M8 30l7-10 7 10M19 30l5-7 5 7M70 18l5-7 5 7M52 62l8-11 8 11M64 62l5-7 5 7M98 80l6-8 6 8M24 78l4-6 4 6" fill="none" stroke="#a9c7b6" stroke-opacity=".16" stroke-width="1.1" stroke-linejoin="round"/></pattern>
    <pattern id="hatch-${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#f0655a" fill-opacity=".06"/><path d="M0 0V8" stroke="#f0655a" stroke-opacity=".3" stroke-width="1.4"/></pattern>
    <clipPath id="clip-${id}"><path d="${land}"/></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#sea-${id})"/>
  <path d="${grid}" stroke="#8fb4d8" stroke-opacity=".06" fill="none"/>
  <g fill="none" stroke-linejoin="round"><path d="${coast}" stroke="#2a6aa8" stroke-opacity=".12" stroke-width="${Math.round(s * 0.62)}"/><path d="${coast}" stroke="#3a86c8" stroke-opacity=".13" stroke-width="${Math.round(s * 0.32)}"/><path d="${coast}" stroke="#6fb6e8" stroke-opacity=".16" stroke-width="${Math.round(s * 0.12)}"/></g>
  ${rose}
  <path d="${land}" fill="url(#land-${id})" stroke="#22382f" stroke-width=".8"/>
  <path d="${land}" fill="url(#hill-${id})"/>
  <g clip-path="url(#clip-${id})">${RIVERS.map((r) => `<path d="${smooth(r)}" fill="none" stroke="#4d8fc9" stroke-opacity=".36" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}</g>
  ${LANDS.filter((n) => !o.lands || o.lands.includes(n[2])).map((n) => `<text x="${f1(X(n[0]))}" y="${f1(Y(n[1]))}" text-anchor="middle" font-size="${Math.max(13, Math.round(n[3] * Math.min(1, s / 80)))}" letter-spacing="${Math.round(s / 16)}" fill="#b9d3c2" fill-opacity=".28" font-weight="600">${n[2].toUpperCase()}</text>`).join('')}
  <g clip-path="url(#clip-${id})"><path d="${coast}" fill="none" stroke="#071623" stroke-opacity=".55" stroke-width="${Math.max(10, Math.round(s * 0.22))}" stroke-linejoin="round"/><path d="${coast}" fill="none" stroke="#7fd0a8" stroke-opacity=".16" stroke-width="3"/></g>
  <path d="${coast}" fill="none" stroke="#a9c4cc" stroke-opacity=".9" stroke-width="1.15" stroke-linejoin="round"/>
  ${names}
  <rect width="${w}" height="${h}" fill="url(#dawn-${id})"/>
  ${risk}${npc}${routes}${ports}${dests}${tags}${fleets}
  ${o.extra ? o.extra({ X, Y, bracket }) : ''}
  <rect width="${w}" height="${h}" fill="url(#vig-${id})" pointer-events="none"/>
</svg>`
}

// ── the drawings every artboard shares: ships seen from the side, two skylines ───────────────

export const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <linearGradient id="g-sail" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf1d8"/><stop offset="1" stop-color="#bfae88"/></linearGradient>
  <linearGradient id="g-hull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6630"/><stop offset="1" stop-color="#3d2a12"/></linearGradient>

  <symbol id="ship-sail" viewBox="0 0 120 84">
    <path d="M2 74q7-4 14 0t14 0 14 0 14 0 14 0 14 0 14 0 14 0" fill="none" stroke="#6aa9f5" stroke-opacity=".7" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M0 68h10M-2 62h8" stroke="#cfe6ff" stroke-opacity=".45" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M62 60V6M30 58V22M92 58V28" stroke="#caa15a" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M40 54 86 5c2 18-2 34-10 50Z" fill="url(#g-sail)" stroke="#fff7e2" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M14 55 43 19c1 14-1 26-6 37Z" fill="url(#g-sail)" stroke="#fff7e2" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M80 55l25-28c1 11-1 20-5 29Z" fill="url(#g-sail)" stroke="#fff7e2" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M62 6l13 3.2L62 12.5Z" fill="#f0655a"/>
    <path d="M5 54l3-9 20 3v8h64l9-6 16-3-8 15c-2 5-7 8-14 8H24C13 70 8 64 5 54Z" fill="url(#g-hull)" stroke="#e2b45c" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M10 60h98" stroke="#e2b45c" stroke-opacity=".55"/><path d="M12 51h3M18 52h3" stroke="#ffd99a" stroke-width="1.6"/>
    <path d="M110 49l9-8" stroke="#caa15a" stroke-width="1.6" stroke-linecap="round"/>
  </symbol>
  <symbol id="ship-furl" viewBox="0 0 120 84">
    <path d="M2 74q7-2 14 0t14 0 14 0 14 0 14 0 14 0 14 0 14 0" fill="none" stroke="#6aa9f5" stroke-opacity=".5" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M62 60V6M30 58V22M92 58V28" stroke="#caa15a" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M40 54 86 5M14 55 43 19M80 55l25-28" stroke="#e9dcc0" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M40 54 86 5M14 55 43 19M80 55l25-28" stroke="#8d7c5a" stroke-width="1" stroke-dasharray="1 5" stroke-linecap="round"/>
    <path d="M62 6l13 3.2L62 12.5Z" fill="#f0655a"/>
    <path d="M5 54l3-9 20 3v8h64l9-6 16-3-8 15c-2 5-7 8-14 8H24C13 70 8 64 5 54Z" fill="url(#g-hull)" stroke="#e2b45c" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M10 60h98" stroke="#e2b45c" stroke-opacity=".55"/><path d="M12 51h3M18 52h3" stroke="#ffd99a" stroke-width="1.6"/>
    <path d="M110 49l9-8" stroke="#caa15a" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M104 58v20" stroke="#8b97a5" stroke-width="1.2" stroke-dasharray="2 2"/>
  </symbol>
  <symbol id="hull-top" viewBox="-8 -15 16 30"><path d="M0-13C5.2-8 6.2 4 4.2 11h-8.4C-6.2 4-5.2-8 0-13Z" fill="#e2b45c" stroke="#1a1204" stroke-width="1.2"/><path d="M-7-1.5Q0-6.5 7-1.5" stroke="#fff4dc" stroke-width="2.2" fill="none" stroke-linecap="round"/></symbol>

${SKY}
</defs></svg>`

export const ship = (sail, w = 64, cls = '') => `<svg class="shipart ${cls}" viewBox="0 0 120 84" width="${w}" height="${Math.round((w * 84) / 120)}" aria-hidden="true"><use href="#ship-${sail ? 'sail' : 'furl'}"/></svg>`
export const skyline = (k, cls = '') => `<svg class="skyline ${cls}" viewBox="0 0 400 100" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><use href="#sky-${k}"/></svg>`
