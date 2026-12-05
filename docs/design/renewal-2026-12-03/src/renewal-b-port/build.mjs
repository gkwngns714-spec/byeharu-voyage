// Direction B "The port is a place": builds ONE self-contained mock.html (eight artboards).
// usage: node .review/renewal-b-port/build.mjs <out dir>
import fs from 'node:fs'
import path from 'node:path'
import { lisbon, market, seville, roadstead, ship, f } from './art.mjs'
import { chart, chartShip, along } from './chart.mjs'

const OUT = process.argv[2]
if (!OUT) throw new Error('usage: build.mjs <out dir>')

/* ------------------------------------------------------------------ glyphs */
const I = {
  hq: 'M4 21V9l3-2V4h2v2h2V4h2v2h2V4h2v3l3 2v12M9 21v-5a3 3 0 0 1 6 0v5M3 21h18',
  trade: 'M12 4v16M7 20h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0L5 7zM19 7l-3 7a3 3 0 0 0 6 0l-3-7z',
  fleets: 'M3 17l2 4h14l2-4H3zM12 3v14M12 5l6 9h-6M12 8l-4 6h4',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6zM9 4v14M15 6v14',
  menu: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  crown: 'M4 19h16M4 16L3 7l5 4 4-7 4 7 5-4-1 9H4z',
  anchor: 'M12 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 7v14M5 13a7 7 0 0 0 14 0M8 11h8',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  crate: 'M4 8l8-4 8 4v8l-8 4-8-4V8zM4 8l8 4 8-4M12 12v8',
  hull: 'M3 10h18l-2 7a3 3 0 0 1-3 2H8a3 3 0 0 1-3-2l-2-7zM8 10V5h8v5M12 5v5',
  barrel: 'M7 4h10c1.6 3 1.6 13 0 16H7C5.4 17 5.4 7 7 4zM6 9h12M6 15h12',
  risk: 'M12 3l8 3v6c0 4.5-3.3 8-8 9-4.7-1-8-4.5-8-9V6l8-3zM12 8v5M12 16v.6',
  dist: 'M12 3a1.6 1.6 0 1 0 0 3.2A1.6 1.6 0 0 0 12 3zM11 6L6 21M13 6l5 15M8.6 14h6.8',
  sail: 'M2 19c2.5 2 4.5 2 7 0s4.5-2 7 0 4 2 6 0M6 15l1-9 9 7-10 2zM7 6V3',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  right: 'M9 6l6 6-6 6',
  crew: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.5a6.5 6.5 0 0 1 3.5 5.5',
  // goods
  Porcelain: 'M9 3h6M10 3c0 3-4 5-4 10a6 6 0 0 0 12 0c0-5-4-7-4-10M7 12h10',
  'Raw Silk': 'M6 7c4-3 8-3 12 0M6 12c4-3 8-3 12 0M6 17c4-3 8-3 12 0M6 7v10M18 7v10',
  'Black Pepper': 'M8 9a2.6 2.6 0 1 0 0 5.2A2.6 2.6 0 0 0 8 9zM15.5 6.5a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2zM14 14.5a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2zM11.5 3c.5 2-.5 3.5-2 5',
  Quicksilver: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9.5 14a2.5 2.5 0 0 0 2.5 2.5',
  Iron: 'M7 9h10l3 7H4l3-7zM9 9l-1 7M15 9l1 7',
  Aniseed: 'M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4',
  Cinnamon: 'M5 8l12-3 2 3-12 3-2-3zM5 15l12-3 2 3-12 3-2-3z',
  Cork: 'M8 5h8l1 14H7L8 5zM8 10h8M7.5 15h9',
  'Silk Cloth': 'M4 8c3-2 5 2 8 0s5-2 8 0v8c-3-2-5 2-8 0s-5-2-8 0V8z',
  'Woollen Cloth': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5 9c5 0 10 3 13 8M4 13c4 0 8 2 10 7M9 4c4 2 8 6 10 11',
}
const ic = (n, z = 20, w = 1.8) =>
  `<svg class="ic" width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[n]}"/></svg>`
const coin = (z = 16) =>
  `<svg class="ic" width="${z}" height="${z}" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="#e2b45c" stroke="#8a6420" stroke-width="1"/><circle cx="8" cy="8" r="4.3" fill="none" stroke="#8a6420" stroke-width="1"/></svg>`
const flag = (n, z = 22) => {
  const h = Math.round(z * 0.68)
  const body =
    n === 'prt'
      ? `<rect width="22" height="15" fill="#f4efe4"/><path d="M8,3.5h6v4.5a3,3 0 0 1-6,0z" fill="#b8322a"/><path d="M9.6,5h2.8v3a1.4,1.4 0 0 1-2.8,0z" fill="#f4efe4"/><rect x="10.4" y="5.6" width="1.2" height="1.8" fill="#27508f"/>`
      : n === 'esp'
        ? `<rect width="22" height="15" fill="#f4efe4"/><path d="M1,1L21,14M21,1L1,14" stroke="#b8322a" stroke-width="2.6"/>`
        : `<rect width="22" height="5" fill="#d9742c"/><rect y="5" width="22" height="5" fill="#f4efe4"/><rect y="10" width="22" height="5" fill="#27508f"/>`
  return `<svg class="flag" width="${z}" height="${h}" viewBox="0 0 22 15" aria-hidden="true">${body}<rect x=".5" y=".5" width="21" height="14" fill="none" stroke="rgba(0,0,0,.45)"/></svg>`
}
const hullIcon = (kind, sails, w = 54) =>
  `<svg class="hi" width="${w}" height="${f(w * 0.82)}" viewBox="-60 -104 132 110" aria-hidden="true">${ship(kind, { sails })}<path d="M-58,3 q5,-2.4 10,0 t10,0 t10,0 t10,0 t10,0 t10,0 t10,0 t10,0 t10,0 t10,0 t10,0 t10,0" stroke="#7db4f0" stroke-width="2" fill="none" opacity=".8"/></svg>`
const crateT = (good, z = 44) => `<span class="crate" style="width:${z}px;height:${z}px">${ic(good, Math.round(z * 0.56), 1.7)}</span>`
const pips = (n, of = 3) => `<span class="pips">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`
const box = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`

/* -------------------------------------------------------------------- data */
const GOODS = [
  ['Porcelain', '406', '+5,564', 'Middelburg', '22m'],
  ['Raw Silk', '457', '+5,530', 'Setubal', '1m'],
  ['Black Pepper', '154', '+4,749', 'Le Havre', '23m'],
  ['Quicksilver', '1,797', '+3,243', 'Setubal', '59s'],
  ['Iron', '56.5', '+3,189', 'Alexandria', '58m'],
  ['Aniseed', '81.7', '+2,952', 'Zakynthos', '44m'],
  ['Cinnamon', '583', '+1,617', 'Setubal', '1m'],
  ['Cork', '50.0', '+1,471', 'Hoorn', '31m'],
  ['Silk Cloth', '559', '+1,204', 'Setubal', '1m'],
  ['Woollen Cloth', '75.6', '+688', 'Sale', '9m'],
]
const R_SEVILLE = [[-9.2, 38.66], [-9.5, 38.5], [-9.42, 37.8], [-9.3, 37.05], [-8.9, 36.78], [-7.8, 36.72], [-6.75, 36.7], [-6.4, 36.8], [-6.12, 37.1], [-5.99, 37.39]]
const R_PORTO = [[-9.2, 38.72], [-9.7, 38.95], [-9.95, 39.5], [-9.55, 40.3], [-9.05, 40.9], [-8.72, 41.15]]
const R_MIDDELBURG = [[-9.3, 38.7], [-9.9, 39.5], [-9.95, 42.6], [-9.3, 44], [-6.6, 46.6], [-5.7, 48.6], [-4, 49.7], [0, 50.3], [1.5, 51], [3.3, 51.6]]

/* -------------------------------------------------------------- the chrome */
const TABS = [
  ['hq', 'HQ'],
  ['trade', 'Trade'],
  ['fleets', 'Fleets'],
  ['map', 'Map'],
  ['menu', 'Menu'],
]
const pNav = (on) => `<nav class="nav" aria-label="Main">${TABS.map(([k, l]) => `<button class="navc${k === on ? ' on' : ''}"${k === on ? ' aria-current="page"' : ''}>${ic(k, 24)}<span>${l}</span></button>`).join('')}</nav>`
const dRail = (on) =>
  `<nav class="rail" aria-label="Main">${TABS.map(([k, l]) => `<button class="railc${k === on ? ' on' : ''}${k === 'menu' ? ' last' : ''}"${k === on ? ' aria-current="page"' : ''}>${ic(k, 24)}<span>${l}</span></button>`).join('')}</nav>`
const top = (place, withFlag, desk) =>
  `<header class="top${desk ? ' dtop' : ''}"><span class="place">${withFlag ? flag('prt', 24) : ''}<b class="serif">${place}</b></span><span class="date">19 Aug 1508 · 07:48</span><span class="purse">${coin(18)}<b class="num">40,000</b></span></header>`

/* ------------------------------------------------------------- shared bits */
const DOORS = [
  ['hall', 'City hall', `${ic('crown', 14, 2)}<b class="num">1 / 11</b>`],
  ['market', 'Market', `<b class="num gain">+5,564</b>`],
  ['production', 'Production', `${ic('clock', 14, 2)}<b class="num">14m</b>`],
  ['port', 'Port', `${ic('hull', 14, 2)}<b class="num">3 / 4</b>`],
  ['inn', 'Inn', `${ic('crew', 14, 2)}<b class="num">2</b>`],
]
const stIdle = `<span class="st idle">${ic('anchor', 14, 2)}Idle</span>`
const stLoad = `<span class="st load">${ic('crate', 14, 2)}Loading</span>`
const stSea = `<span class="st sea">${ic('sail', 14, 2)}At sea</span>`

function miniChart(w, h, k, lonC, latC, labels = true) {
  const c = chart({ w, h, lonC, latC, k, mini: true, rose: [lonC - (w / k) * 0.3, latC + (h / (k * 1.3)) * 0.02, Math.min(w, h) * 0.11], routes: [{ pts: R_MIDDELBURG, kind: 'plan' }] })
  const a = c.proj(-9.14, 38.71)
  const b = c.proj(3.5, 51.5)
  return `<div class="mchart" style="width:${w}px;height:${h}px">${c.svg}<i class="pt hq" style="left:${f(a[0])}px;top:${f(a[1])}px"></i><i class="pt pick" style="left:${f(b[0])}px;top:${f(b[1])}px"></i>${
    labels ? `<span class="lbl b" style="left:${f(a[0] + 9)}px;top:${f(a[1] - 9)}px">Lisbon</span><span class="lbl b" style="left:${f(b[0] - 4)}px;top:${f(b[1] + 6)}px;transform:translateX(-100%)">Middelburg</span>` : ''
  }</div>`
}

const sellChoices = (cls = '') =>
  `<div class="choices ${cls}" role="radiogroup" aria-label="Sell at">${[
    ['Middelburg', '+5,564', '22m', 1],
    ['Hoorn', '+5,102', '31m', 0],
    ['Setubal', '+1,480', '1m', 0],
  ]
    .map(([n, p, t, on]) => `<button class="choice${on ? ' on' : ''}" role="radio" aria-checked="${on ? 'true' : 'false'}"><i class="radio"></i><span><b>${n}</b><span class="sub"><b class="num pgain">${p}</b> · ${t}</span></span></button>`)
    .join('')}</div>`

const stepper = `<div class="stepper"><button class="sq" aria-label="Less">${ic('minus', 20, 2.2)}</button><b class="qty num">96</b><button class="sq" aria-label="More">${ic('plus', 20, 2.2)}</button><button class="sq max">Max</button></div>`
const fig = (l, v, cls = '') => `<div class="fig"><span class="fl">${l}</span><b class="num ${cls}">${v}</b></div>`

/* ============================================================ 1. phone HQ */
function phoneHQ() {
  const W = 390
  const sy = 52
  const Q = 150
  const cx = [39, 117, 195, 273, 351]
  const berths = [
    { cx: 68, y: 296, kind: 'caravel', state: 'idle', s: 0.88 },
    { cx: 198, y: 296, kind: 'nau', state: 'loading', s: 0.8 },
    { cx: 326, y: 296, kind: 'pinnace', state: 'sea', s: 0.85 },
  ]
  let s = top('Lisbon', true)
  s += `<div class="scene" style="${box(0, sy, W, 372)}">${lisbon({ w: W, h: 372, Q, wallH: 46, sunX: 300, skyEnd: 112, doors: DOORS.map((d, i) => ({ k: d[0], cx: cx[i], s: 0.9 })), berths })}</div>`
  DOORS.forEach((d, i) => {
    s += `<button class="door" style="${box(cx[i] - 38, sy + 22, 76, 172)}" aria-label="${d[1]}"><span class="plate"><span class="pl">${d[1]}</span><span class="pf">${d[2]}</span></span></button>`
  })
  const bp = [
    ['Gaivota', stIdle, ''],
    ['Andorinha', `<span class="st load">${ic('crate', 14, 2)}64%</span>`, `<i class="bar thin"><i style="width:64%"></i></i>`],
    ['Cegonha', `<span class="st sea">${ic('sail', 14, 2)}3m</span>`, `<i class="bar thin sea"><i style="width:58%"></i></i>`],
  ]
  berths.forEach((b, i) => {
    const x = [8, 135, 262][i]
    s += `<button class="berth" style="${box(x, sy + 204, 120, 164)}" aria-label="${bp[i][0]}"><span class="bplate"><b class="serif">${bp[i][0]}</b><span class="bl">${bp[i][1]}${bp[i][2]}</span></span></button>`
  })
  // income and rank: two figures on the desk, no boxes
  s += `<button class="inc" style="${box(16, 430, 190, 56)}" aria-label="Income"><b class="num gain">+4,820</b><span class="u">/ hour</span></button>`
  s += `<i class="vr" style="left:212px;top:438px;height:40px"></i>`
  s += `<button class="rank" style="${box(222, 430, 152, 56)}" aria-label="Rank"><span class="rh">${ic('crown', 18, 2)}<b>Apprentice</b><span class="num rn">1 / 11</span></span><i class="bar"><i style="width:36%"></i></i></button>`
  // the best move: the one paper on this screen
  s += `<div class="paper" style="${box(16, 494, 358, 218)}"><div class="abs" style="left:12px;top:12px">${miniChart(150, 194, 8.8, -3.9, 45.2)}</div>
  <div class="abs pcol" style="${box(174, 8, 172, 202)}">
    <div class="prow"><span class="pk">Best move</span><button class="more">More</button></div>
    <div class="good">${crateT('Porcelain', 40)}<span><b class="serif gname">Porcelain</b><span class="sub">to Middelburg</span></span></div>
    <b class="num pgain hero">+5,564</b>
    <div class="pfigs">${fig('Time', '22m')}${fig('Cost', '38,976')}</div>
  </div></div>`
  s += `<button class="btn" style="${box(16, 722, 358, 48)}">${ic('sail', 20, 2)}Send Gaivota</button>`
  return s + pNav('hq')
}

/* ========================================================= 2. phone Trade */
function goodRow(g, y, open) {
  return `<button class="grow${open ? ' open' : ''}" style="${box(16, y, 358, 60)}" aria-expanded="${open ? 'true' : 'false'}">${crateT(g[0], 44)}<span class="gn"><b>${g[0]}</b><span class="sub">Buy <b class="num">${g[1]}</b></span></span><span class="gp"><b class="num gain">${g[2]}</b><span class="sub">${g[3]} · ${g[4]}</span></span>${ic(open ? 'up' : 'down', 18, 2)}</button>`
}
function phoneTrade() {
  const W = 390
  let s = top('Lisbon', true)
  s += `<div class="scene" style="${box(0, 52, W, 134)}">${market({
    w: W, h: 134, Q: 88, wallH: 12, z: 1, sunX: 250, arcX: 14, arcW: 176, arches: 5,
    goods: [['c', 198, 11], ['c', 210, 11], ['c', 204, 10, 11], ['b', 226, 9], ['s', 238, 0.9], ['b', 252, 8]],
    ship: { kind: 'caravel', x: 322, y: 116, s: 0.86 },
  })}</div>`
  s += `<div class="hold" style="left:12px;top:${52 + 104}px">${ic('fleets', 16, 2)}<b>Gaivota</b><span class="num">0 / 180</span></div>`
  s += `<div class="chips" style="${box(16, 194, 358, 44)}"><button class="chip on" aria-pressed="true">${ic('anchor', 16, 2)}Lisbon</button><button class="chip">Setubal</button><button class="chip">Porto</button><button class="chip">Seville</button></div>`
  // the chosen good, unfolded in place
  s += `<div class="unfold" style="${box(8, 244, 374, 398)}"></div>`
  s += goodRow(GOODS[0], 246, true)
  s += `<div class="paper" style="${box(16, 306, 358, 272)}">
    <div class="abs" style="left:12px;top:12px">${miniChart(146, 134, 6.6, -3.6, 45.1)}</div>
    <div class="abs" style="${box(166, 12, 180, 134)}">${sellChoices()}</div>
    <div class="abs" style="${box(12, 156, 334, 48)}"><div class="steprow">${stepper}<div class="holdm"><span class="num">96 / 180</span><i class="bar ink"><i style="width:53%"></i></i></div></div></div>
    <div class="abs figs4" style="${box(12, 214, 334, 48)}">${fig('Cost', '38,976')}${fig('Sells', '44,540')}${fig('Profit', '+5,564', 'pgain')}${fig('Time', '22m')}</div>
  </div>`
  s += `<button class="btn" style="${box(16, 586, 358, 48)}">Buy &amp; sell</button>`
  s += goodRow(GOODS[1], 648, false) + goodRow(GOODS[2], 710, false)
  return s + pNav('trade')
}

/* =========================================================== 3. phone Map */
const fleetPick = (name, kind, sails, sub, on, dis) =>
  `<button class="fpick${on ? ' on' : ''}${dis ? ' dis' : ''}" aria-pressed="${on ? 'true' : 'false'}"${dis ? ' aria-disabled="true"' : ''}>${hullIcon(kind, sails, 58)}<b>${name}</b><span class="sub">${sub}</span>${on ? `<i class="tick">${ic('check', 14, 3)}</i>` : ''}</button>`

function chartLabels(c, list) {
  return list
    .map(([n, lo, la, dx, dy, cls = '', al = 'l']) => {
      const [x, y] = c.proj(lo, la)
      return `<span class="lbl ${cls}" style="left:${f(x + dx)}px;top:${f(y + dy)}px${al === 'r' ? ';transform:translateX(-100%)' : al === 'c' ? ';transform:translateX(-50%)' : ''}">${n}</span>`
    })
    .join('')
}
const pts = (c, list) =>
  list
    .map(([lo, la, cls = '']) => {
      const [x, y] = c.proj(lo, la)
      return `<i class="pt ${cls}" style="left:${f(x)}px;top:${f(y)}px"></i>`
    })
    .join('')

function phoneMap() {
  const W = 390
  const H = 440
  const c = chart({ w: W, h: H, lonC: -7.9, latC: 38.5, k: 54, rose: [-10.72, 36.02, 30], routes: [{ pts: R_PORTO, kind: 'sail' }, { pts: R_SEVILLE, kind: 'plan' }] })
  let s = top('Map', false)
  s += `<div class="chartbox" style="${box(0, 52, W, H)}">${c.svg}`
  s += pts(c, [[-9.14, 38.71, 'hq'], [-8.89, 38.52, 'prt'], [-8.62, 41.15, 'prt'], [-5.99, 37.39, 'pick'], [-6.29, 36.53], [-5.35, 36.14], [-5.8, 35.77], [-7.93, 37.02, 'prt'], [-6.35, 36.78]])
  s += chartLabels(c, [
    ['Lisbon', -9.14, 38.71, 10, -36, 'b big'],
    ['Setubal', -8.89, 38.52, 10, 6],
    ['Porto', -8.62, 41.15, 10, -9],
    ['Seville', -5.99, 37.39, 12, -26, 'pick'],
    ['Cadiz', -6.29, 36.53, -9, -2, '', 'r'],
    ['Gibraltar', -5.35, 36.14, 2, -24, '', 'c'],
    ['Tangier', -5.8, 35.77, -9, -6, '', 'r'],
    ['Faro', -7.93, 37.02, 0, -23, '', 'c'],
    ['Atlantic', -11.25, 37.75, 0, 0, 'seaname sm'],
  ])
  // own ships: the subject of the chart
  const g = c.proj(-9.78, 38.5)
  const ce = along(R_PORTO.map((p) => c.proj(p[0], p[1])), 0.52)
  const mid = c.proj(-8.05, 36.72)
  const li = c.proj(-9.14, 38.71)
  s += chartShip('caravel', g[0], g[1] + 4, 0.56, 'furled')
  s += chartShip('pinnace', ce[0], ce[1] + 6, 0.56, 'set', true)
  s += `<span class="tag on" style="left:${f(g[0] - 12)}px;top:${f(g[1] + 12)}px;transform:translateX(-100%)">Gaivota</span>`
  s += `<span class="tag" style="left:${f(ce[0])}px;top:${f(ce[1] + 14)}px;transform:translateX(-50%)">${ic('sail', 13, 2.2)}Cegonha · 3m</span>`
  s += `<span class="tag" style="left:${f(li[0] + 13)}px;top:${f(li[1] - 13)}px">${ic('crate', 13, 2.2)}Andorinha</span>`
  s += `<span class="rlabel" style="left:${f(mid[0])}px;top:${f(mid[1] + 10)}px">248 mi · 6m</span>`
  s += `<button class="zoom" style="${box(334, 14, 44, 44)}" aria-label="Zoom in">${ic('plus', 20, 2.2)}</button><button class="zoom" style="${box(334, 64, 44, 44)}" aria-label="Zoom out">${ic('minus', 20, 2.2)}</button>`
  s += `</div>`
  // the order: on the desk under the chart, in the page, not a sheet
  s += `<div class="ohead" style="${box(16, 500, 358, 36)}">${flag('esp', 26)}<b class="serif">Seville</b><span class="sub">Castile</span></div>`
  s += `<div class="fpicks" style="${box(16, 542, 358, 92)}">${fleetPick('Gaivota', 'caravel', 'furled', 'Lisbon', true)}${fleetPick('Andorinha', 'nau', 'furled', 'Loading', false, true)}${fleetPick('Cegonha', 'pinnace', 'set', 'At sea', false, true)}</div>`
  s += `<div class="figs4 dark" style="${box(16, 644, 358, 50)}">${fig('Distance', '248 mi')}${fig('Time', '6m')}<div class="fig"><span class="fl">Risk</span><b>Low ${pips(1)}</b></div>${fig('Cost', '8')}</div>`
  s += `<button class="btn" style="${box(16, 708, 358, 48)}">${ic('sail', 20, 2)}Send Gaivota</button>`
  return s + pNav('map')
}

/* ======================================================== 4. phone Fleets */
const meter = (icon, val, pct, cls = '', label = '') =>
  `<div class="meter" aria-label="${label}"><span class="mh">${ic(icon, 16, 2)}${label ? `<span class="ml">${label}</span>` : ''}<b class="num">${val}</b></span><i class="bar ${cls}"><i style="width:${pct}%"></i></i></div>`
const FLEETS = [
  { n: 'Gaivota', kind: 'caravel', mode: 'idle', st: stIdle, cargo: ['0 / 180', 0], hull: ['100%', 100], sup: ['15.0 days', 100], type: 'Caravel' },
  { n: 'Andorinha', kind: 'nau', mode: 'loading', st: stLoad, cargo: ['134 / 210', 64], hull: ['92%', 92], sup: ['11.5 days', 77], type: 'Hoy' },
  { n: 'Cegonha', kind: 'pinnace', mode: 'sea', st: stSea, cargo: ['96 / 96', 100], hull: ['81%', 81], sup: ['8.0 days', 53], type: 'Pinnace' },
]
const taskRow = (fl) =>
  fl.mode === 'idle'
    ? `<div class="task"><span class="where">${flag('prt', 20)}Lisbon</span><button class="btn sm">${ic('sail', 18, 2)}Send</button></div>`
    : fl.mode === 'loading'
      ? `<div class="task">${crateT('Raw Silk', 30)}<span class="tl">Raw Silk</span><i class="bar grow1"><i style="width:64%"></i></i><b class="num">64%</b></div>`
      : `<div class="task"><span class="tl">Lisbon</span><i class="bar sea grow1"><i style="width:58%"></i></i><span class="tl">Porto</span><b class="num seac">3m</b></div>`

function phoneFleets() {
  let s = top('Fleets', false)
  FLEETS.forEach((fl, i) => {
    const y = 62 + i * 218
    const z = fl.kind === 'nau' ? 0.9 : 0.98
    const sx = fl.mode === 'loading' ? 232 : fl.mode === 'sea' ? 170 : 196
    s += `<div class="band" style="${box(16, y, 358, 208)}"><div class="scene" style="${box(0, 0, 358, 112)}">${roadstead({ w: 358, h: 112, mode: fl.mode, kind: fl.kind, s: z, sx, wl: 98 })}</div>
    <b class="serif bname" style="left:12px;top:8px">${fl.n}</b><span class="bst" style="right:10px;top:10px">${fl.st}</span>
    <div class="abs" style="${box(12, 114, 334, 44)}">${taskRow(fl)}</div>
    <div class="abs meters" style="${box(12, 160, 334, 42)}">${meter('crate', fl.cargo[0], fl.cargo[1], '', '')}${meter('hull', fl.hull[0], fl.hull[1], 'ok', '')}${meter('barrel', fl.sup[0], fl.sup[1], 'ok', '')}</div></div>`
  })
  s += `<button class="newfleet" style="${box(16, 718, 358, 50)}">${ic('plus', 20, 2.2)}<b>New fleet</b><span class="nf">${coin(16)}<b class="num">60,000</b></span></button>`
  return s + pNav('fleets')
}

/* ============================================================ 5. desk HQ */
function deskHQ() {
  const X = 76
  const sy = 44
  const W = 1364
  const SH = 404
  const Q = 214
  const cx = [130, 318, 506, 694, 882]
  const berths = [
    { cx: 232, y: 386, kind: 'caravel', state: 'idle', s: 1.18 },
    { cx: 612, y: 386, kind: 'nau', state: 'loading', s: 1.08 },
    { cx: 992, y: 386, kind: 'pinnace', state: 'sea', s: 1.12 },
  ]
  let s = dRail('hq') + top('Lisbon', true, true)
  s += `<div class="scene" style="${box(X, sy, W, SH)}">${lisbon({ w: W, h: SH, Q, wallH: 50, sunX: 1130, skyEnd: 196, jetty: [0, 1150], hillX: 600, hillW: 250, hillAmp: 1.55, belemX: 1262, belemS: 1.5, doors: DOORS.map((d, i) => ({ k: d[0], cx: cx[i], s: 1.45 })), berths })}</div>`
  DOORS.forEach((d, i) => {
    s += `<button class="door wide" style="${box(X + cx[i] - 62, sy + 20, 124, 242)}" aria-label="${d[1]}"><span class="plate"><span class="pl">${d[1]}</span><span class="pf">${d[2]}</span></span></button>`
  })
  const bp = [
    ['Gaivota', stIdle, `<i class="bar thin"><i style="width:0"></i></i>`, 'Lisbon'],
    ['Andorinha', stLoad, `<i class="bar thin"><i style="width:64%"></i></i>`, '64%'],
    ['Cegonha', stSea, `<i class="bar thin sea"><i style="width:58%"></i></i>`, 'Porto · 3m'],
  ]
  berths.forEach((b, i) => {
    s += `<button class="berth wide" style="${box(X + b.cx - 96, sy + 268, 350, 132)}" aria-label="${bp[i][0]}"><span class="bplate"><b class="serif">${bp[i][0]}</b><span class="bl">${bp[i][1]}<span class="num sub r">${bp[i][3]}</span></span>${bp[i][2]}</span></button>`
  })
  // the desk under the picture: income, the best move (paper), rank and the next moves
  const dy = 448
  s += `<div class="deskband" style="${box(X, dy, W, 731 - dy)}"></div>`
  s += `<button class="inc big" style="${box(100, dy + 16, 300, 56)}" aria-label="Income"><b class="num gain">+4,820</b><span class="u">/ hour</span></button>`
  const inc = [
    ['Gaivota', 'caravel', 'furled', 'Idle', 0, 'idle'],
    ['Andorinha', 'nau', 'furled', '+2,310', 48, ''],
    ['Cegonha', 'pinnace', 'set', '+2,510', 52, ''],
  ]
  inc.forEach(([n, k, sl, v, p, cls], i) => {
    s += `<button class="incrow" style="${box(100, dy + 82 + i * 58, 316, 52)}">${hullIcon(k, sl, 46)}<span class="in"><b>${n}</b><i class="bar ${cls ? '' : 'ok'}"><i style="width:${p}%"></i></i></span><b class="num ${cls ? 'idlec' : 'gain'}">${v}</b></button>`
  })
  s += `<i class="vr" style="left:436px;top:${dy + 20}px;height:${731 - dy - 40}px"></i>`
  s += `<div class="paper" style="${box(456, dy + 16, 556, 196)}"><div class="abs" style="left:12px;top:12px">${miniChart(250, 172, 8.0, -3.0, 45.1)}</div>
  <div class="abs pcol" style="${box(280, 10, 262, 176)}">
    <div class="prow"><span class="pk">Best move</span></div>
    <div class="good">${crateT('Porcelain', 44)}<span><b class="serif gname">Porcelain</b><span class="sub">to Middelburg</span></span></div>
    <div class="herorow"><b class="num pgain hero">+5,564</b><div class="pfigs">${fig('Time', '22m')}${fig('Cost', '38,976')}</div></div>
  </div></div>`
  s += `<button class="btn" style="${box(456, dy + 222, 556, 48)}">${ic('sail', 20, 2)}Send Gaivota</button>`
  s += `<i class="vr" style="left:1032px;top:${dy + 20}px;height:${731 - dy - 40}px"></i>`
  s += `<button class="rank big" style="${box(1052, dy + 16, 364, 76)}" aria-label="Rank"><span class="rh">${ic('crown', 22, 2)}<b class="serif">Apprentice</b><span class="num rn">1 / 11</span></span><i class="bar tall"><i style="width:36%"></i></i><span class="sub next">Trading 3 ${ic('right', 14, 2.4)} +1 fleet</span></button>`
  s += `<span class="zl" style="left:1052px;top:${dy + 112}px">More</span>`
  ;[GOODS[1], GOODS[2]].forEach((g, i) => {
    s += `<button class="grow dk" style="${box(1052, dy + 138 + i * 66, 364, 60)}">${crateT(g[0], 44)}<span class="gn"><b>${g[0]}</b><span class="sub">${g[3]} · ${g[4]}</span></span><span class="gp"><b class="num gain">${g[2]}</b></span>${ic('down', 18, 2)}</button>`
  })
  return s
}

/* ========================================================= 6. desk Trade */
function deskTrade() {
  let s = dRail('trade') + top('Lisbon', true, true)
  // left: the place, and the ship that is buying
  s += `<div class="scene round" style="${box(92, 60, 400, 262)}">${market({
    w: 400, h: 262, Q: 180, wallH: 18, z: 1.7, sunX: 262, arcX: 14, arcW: 226, arches: 5,
    goods: [['c', 246, 15], ['c', 262, 15], ['c', 254, 14, 15], ['b', 282, 12], ['s', 298, 1.3]],
    ship: { kind: 'caravel', x: 322, y: 238, s: 1.12 },
  })}<b class="serif scname">Market</b></div>`
  s += `<div class="chips" style="${box(92, 334, 400, 94)}"><button class="chip on" aria-pressed="true">${ic('anchor', 16, 2)}Lisbon</button><button class="chip">Setubal</button><button class="chip">Porto</button><button class="chip">Seville</button><button class="chip">Sanlucar de Barrameda</button><button class="chip">Cadiz</button></div>`
  s += `<div class="shiphead" style="${box(92, 440, 400, 44)}">${hullIcon('caravel', 'furled', 50)}<b class="serif">Gaivota</b><span class="sub">Caravel</span>${stIdle}</div>`
  s += `<div class="abs mcol" style="${box(92, 492, 400, 156)}">${meter('crate', '0 / 180', 0, '', 'Hold')}${meter('barrel', '15.0 days', 100, 'ok', 'Supplies')}${meter('crew', '8 / 20', 40, 'ok', 'Crew')}</div>`
  s += `<div class="prices" style="left:92px;top:672px">${ic('clock', 16, 2)}Prices <b class="num">46:03</b></div>`
  // middle: the stalls. A press only selects; the bill on the right is always there.
  const tw = 121
  const th = 206
  GOODS.forEach((g, i) => {
    const x = 508 + (i % 4) * (tw + 12)
    const y = 60 + Math.floor(i / 4) * (th + 12)
    s += `<button class="gtile${i === 0 ? ' on' : ''}" style="${box(x, y, tw, th)}" aria-pressed="${i === 0 ? 'true' : 'false'}">${crateT(g[0], 64)}<b class="gt">${g[0]}</b><span class="sub">Buy <b class="num">${g[1]}</b></span><b class="num gain gprof">${g[2]}</b><span class="sub">${g[3]}</span><span class="sub">${g[4]}</span></button>`
  })
  s += `<button class="gtile sell" style="${box(508 + 2 * (tw + 12), 60 + 2 * (th + 12), tw * 2 + 12, th)}">${ic('crate', 40, 1.4)}<b class="gt">Sell</b><span class="sub">Hold <b class="num">0 / 180</b></span></button>`
  // right: the bill of lading (paper)
  s += `<div class="paper" style="${box(1044, 60, 380, 508)}">
    <div class="abs bhead" style="${box(16, 14, 348, 48)}">${crateT('Porcelain', 48)}<span><b class="serif gname">Porcelain</b><span class="sub">Buy <b class="num">406</b></span></span></div>
    <div class="abs" style="left:16px;top:76px">${miniChart(180, 198, 9.0, -3.4, 45.2)}</div>
    <div class="abs" style="${box(206, 76, 158, 198)}">${sellChoices('tall')}</div>
    <div class="abs" style="${box(16, 288, 348, 48)}"><div class="steprow">${stepper}<div class="holdm"><span class="num">96 / 180</span><i class="bar ink"><i style="width:53%"></i></i></div></div></div>
    <div class="abs figs22" style="${box(16, 352, 348, 140)}">${fig('Cost', '38,976')}${fig('Sells', '44,540')}${fig('Profit', '+5,564', 'pgain')}${fig('Time', '22m')}</div>
  </div>`
  s += `<button class="btn" style="${box(1044, 582, 380, 52)}">Buy &amp; sell</button>`
  s += `<button class="btn q" style="${box(1044, 646, 380, 48)}">Buy</button>`
  return s
}

/* =========================================================== 7. desk Map */
function deskMap() {
  const X = 76
  const W = 964
  const H = 687
  const c = chart({ w: W, h: H, lonC: -7.15, latC: 38.7, k: 71.4, rose: [-12.1, 36.3, 54], scale: [40, 650], dividers: [62, 58, 138, -60], routes: [{ pts: R_PORTO, kind: 'sail' }, { pts: R_SEVILLE, kind: 'plan' }] })
  let s = dRail('map') + top('Map', false, true)
  s += `<div class="chartbox" style="${box(X, 44, W, H)}">${c.svg}`
  s += pts(c, [[-9.14, 38.71, 'hq'], [-8.89, 38.52, 'prt'], [-8.62, 41.15, 'prt'], [-5.99, 37.39, 'pick'], [-6.29, 36.53], [-5.35, 36.14], [-5.8, 35.77], [-4.42, 36.72], [-7.93, 37.02, 'prt'], [-6.35, 36.78], [-5.31, 35.89], [-8.75, 42.2]])
  s += chartLabels(c, [
    ['Lisbon', -9.14, 38.71, 14, -40, 'b big'],
    ['Setubal', -8.89, 38.52, 12, 8],
    ['Porto', -8.62, 41.15, 11, -9],
    ['Vigo', -8.75, 42.2, 11, -9],
    ['Seville', -5.99, 37.39, 14, -26, 'pick'],
    ['Sanlucar de Barrameda', -6.35, 36.78, 10, -20],
    ['Cadiz', -6.29, 36.53, -10, 0, '', 'r'],
    ['Gibraltar', -5.35, 36.14, 9, -18],
    ['Ceuta', -5.31, 35.89, 10, 0],
    ['Tangier', -5.8, 35.77, -10, 2, '', 'r'],
    ['Malaga', -4.42, 36.72, 10, 3],
    ['Faro', -7.93, 37.02, 0, -24, '', 'c'],
    ['Cape St Vincent', -9.0, 37.02, -40, 22, 'cape', 'r'],
    ['Atlantic Ocean', -12.9, 39.2, 0, 0, 'seaname'],
    ['Gulf of Cadiz', -8.3, 36.0, 0, 0, 'seaname sm'],
  ])
  const g = c.proj(-9.72, 38.52)
  const ce = along(R_PORTO.map((p) => c.proj(p[0], p[1])), 0.52)
  const mid = c.proj(-8.3, 36.72)
  const li = c.proj(-9.14, 38.71)
  s += chartShip('caravel', g[0], g[1] + 6, 0.8, 'furled')
  s += chartShip('pinnace', ce[0], ce[1] + 8, 0.8, 'set', true)
  s += `<span class="tag on" style="left:${f(g[0] - 40)}px;top:${f(g[1] - 22)}px;transform:translateX(-100%)">Gaivota</span>`
  s += `<span class="tag" style="left:${f(ce[0] - 42)}px;top:${f(ce[1] - 26)}px;transform:translateX(-100%)">${ic('sail', 13, 2.2)}Cegonha · 3m</span>`
  s += `<span class="tag" style="left:${f(li[0] + 16)}px;top:${f(li[1] - 12)}px">${ic('crate', 13, 2.2)}Andorinha</span>`
  s += `<span class="lbl cape" style="left:44px;top:626px">200 mi</span>`
  s += `<span class="rlabel" style="left:${f(mid[0])}px;top:${f(mid[1] + 14)}px">248 mi · 6m</span>`
  s += `<button class="zoom" style="${box(W - 62, 18, 44, 44)}" aria-label="Zoom in">${ic('plus', 20, 2.2)}</button><button class="zoom" style="${box(W - 62, 68, 44, 44)}" aria-label="Zoom out">${ic('minus', 20, 2.2)}</button>`
  s += `</div>`
  // right: the harbour and the order. Always there; a press on the chart only changes what it names.
  const rx = 1060
  s += `<div class="scene round" style="${box(rx, 60, 360, 206)}">${seville({ w: 360, h: 206, Q: 158, wallH: 10, ship: { kind: 'pinnace', x: 286, y: 190, s: 0.62 } })}<span class="schead">${flag('esp', 28)}<b class="serif">Seville</b><span class="sub">Castile</span></span></div>`
  s += `<div class="fpicks tall" style="${box(rx, 280, 360, 116)}">${fleetPick('Gaivota', 'caravel', 'furled', 'Lisbon', true)}${fleetPick('Andorinha', 'nau', 'furled', 'Loading', false, true)}${fleetPick('Cegonha', 'pinnace', 'set', 'At sea', false, true)}</div>`
  s += `<div class="figs22 dark" style="${box(rx, 410, 360, 140)}">${fig('Distance', '248 mi')}${fig('Time', '6m')}<div class="fig"><span class="fl">Risk</span><b>Low ${pips(1)}</b></div>${fig('Cost', '8')}</div>`
  s += `<button class="btn" style="${box(rx, 566, 360, 52)}">${ic('sail', 20, 2)}Send Gaivota</button>`
  s += `<button class="btn q" style="${box(rx, 630, 360, 48)}">HQ here</button>`
  return s
}

/* ======================================================== 8. desk Fleets */
function deskFleets() {
  let s = dRail('fleets') + top('Fleets', false, true)
  FLEETS.forEach((fl, i) => {
    const x = 92 + i * 356
    const z = fl.kind === 'nau' ? 2.15 : fl.kind === 'caravel' ? 2.35 : 2.5
    const sx = fl.mode === 'loading' ? 214 : fl.mode === 'sea' ? 160 : 176
    s += `<div class="band tallb" style="${box(x, 60, 340, 655)}"><div class="scene" style="${box(0, 0, 340, 300)}">${roadstead({ w: 340, h: 300, mode: fl.mode, kind: fl.kind, s: z, sx, wl: 266 })}</div>
    <b class="serif bname big" style="left:16px;top:12px">${fl.n}</b><span class="bst" style="right:12px;top:14px">${fl.st}</span><span class="btype" style="left:16px;top:44px">${fl.type}</span>
    <div class="abs" style="${box(16, 312, 308, 52)}">${taskRow(fl)}</div>
    <div class="abs mcol" style="${box(16, 376, 308, 170)}">${meter('crate', fl.cargo[0], fl.cargo[1], '', 'Cargo')}${meter('hull', fl.hull[0], fl.hull[1], 'ok', 'Hull')}${meter('barrel', fl.sup[0], fl.sup[1], 'ok', 'Supplies')}</div>
    <div class="abs cargoline" style="${box(16, 566, 308, 64)}">${
      fl.mode === 'idle'
        ? `<span class="sub">Hold empty</span>`
        : fl.mode === 'loading'
          ? `${crateT('Raw Silk', 44)}<span><b>Raw Silk</b><span class="sub num">134</span></span>`
          : `${crateT('Black Pepper', 44)}<span><b>Black Pepper</b><span class="sub num">96</span></span><b class="num gain right">+2,510</b>`
    }</div></div>`
  })
  // room: a fourth mooring, empty
  const x = 1160
  s += `<div class="band tallb empty" style="${box(x, 60, 264, 655)}"><div class="scene" style="${box(0, 0, 264, 300)}">${roadstead({ w: 264, h: 300, mode: 'idle', kind: 'caravel', s: 2.2, sx: 132, wl: 262, empty: true })}</div>
  <b class="serif bname big" style="left:16px;top:12px">Room</b>
  <div class="abs mcol" style="${box(16, 316, 232, 120)}"><div class="meter"><span class="mh">${ic('fleets', 16, 2)}<span class="ml">Fleets</span><b class="num">3 / 4</b></span><span class="segs">${[1, 1, 1, 0].map((o) => `<i class="${o ? 'on' : ''}"></i>`).join('')}</span></div><div class="meter"><span class="mh">${ic('hull', 16, 2)}<span class="ml">Ships each</span><b class="num">1 / 2</b></span><span class="segs">${[1, 0].map((o) => `<i class="${o ? 'on' : ''}"></i>`).join('')}</span></div></div>
  <button class="btn q abs" style="${box(16, 452, 232, 52)}">${ic('plus', 18, 2.2)}New fleet<span class="nf">${coin(16)}<b class="num">60,000</b></span></button>
  <button class="btn q abs" style="${box(16, 516, 232, 52)}">${ic('plus', 18, 2.2)}Ship<span class="nf">${coin(16)}<b class="num">10,000</b></span></button>
  </div>`
  return s
}

/* --------------------------------------------------------------------- css */
const CSS = `
:root{--night:#0a1220;--deep:#060b14;--desk:#101b2b;--desk2:#17263a;--line:rgba(226,180,92,.26);
--ink:#f4efe4;--ink2:#c6beac;--ink3:#9c9482;--brass:#e2b45c;--brass-hi:#f6d990;--brass-lo:#a87a2c;
--paper:#eddfc0;--pink:#2b2015;--pink2:#5c4b35;--gain:#5fd39a;--loss:#f0655a;--pgain:#1c6a3f;--ploss:#a3271c;--sea:#8cc0f7;--lamp:#ffd58a}
*{box-sizing:border-box;margin:0;padding:0}
html{background:#17191d}
body{font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);padding:32px 32px 80px;font-size:16px;line-height:1.25;-webkit-font-smoothing:antialiased}
h1{font-size:22px;line-height:28px;margin-bottom:6px;color:#e8e8ea}
.note{font-size:14px;line-height:20px;color:#a9adb6;max-width:900px;margin-bottom:8px}
.cap{font-size:15px;line-height:20px;font-weight:600;color:#d0d3da;margin:44px 0 12px}
.cap small{font-weight:400;color:#9aa0ab;font-size:14px}
.serif{font-family:"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif}
.num{font-variant-numeric:tabular-nums}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;text-align:left}
.board{position:relative;overflow:hidden;background:radial-gradient(120% 80% at 50% 0,#13233a 0,#0a1220 60%,#070d17 100%);color:var(--ink);box-shadow:0 0 0 1px #000,0 18px 50px rgba(0,0,0,.6)}
.board>*,.abs,.band>*,.scene>*,.chartbox>*{position:absolute}
svg.art{display:block;position:absolute;left:0;top:0}
svg.ic,svg.flag,svg.hi{display:block;flex:none}
.sub{font-size:13px;line-height:16px;color:var(--ink2);display:block}
.gain{color:var(--gain)}.pgain{color:var(--pgain)}.seac{color:var(--sea)}.idlec{color:var(--brass)}

/* chrome */
.top{left:0;top:0;right:0;height:52px;display:flex;align-items:center;gap:10px;padding:0 16px;background:#0a1220;border-bottom:1px solid var(--line);z-index:5}
.top.dtop{left:76px;height:44px;padding:0 24px}
.place{display:flex;align-items:center;gap:9px}.place b{font-size:22px;font-weight:700;letter-spacing:.2px}
.date{font-size:13px;color:var(--ink2);margin-left:auto}
.purse{display:flex;align-items:center;gap:6px;margin-left:12px}.purse b{font-size:17px}
.nav{left:0;right:0;bottom:0;height:64px;display:flex;background:#0a1220;border-top:1px solid var(--line);z-index:5}
.navc{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:13px;color:var(--ink2);position:relative}
.navc.on{color:var(--brass);font-weight:700}
.navc.on::before{content:"";position:absolute;top:-1px;left:20px;right:20px;height:3px;background:var(--brass);border-radius:0 0 3px 3px}
.rail{left:0;top:0;bottom:0;width:76px;background:#080f1b;border-right:1px solid var(--line);display:flex;flex-direction:column;align-items:stretch;padding:8px 0;z-index:6}
.railc{height:64px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;font-size:13px;color:var(--ink2);position:relative}
.railc.on{color:var(--brass);font-weight:700}
.railc.on::before{content:"";position:absolute;left:-1px;top:12px;bottom:12px;width:3px;background:var(--brass);border-radius:0 3px 3px 0}
.railc.last{margin-top:auto}

/* the picture and what hangs on it */
.scene{overflow:hidden}.scene.round{border-radius:8px;box-shadow:0 0 0 1px var(--line)}
.door{display:flex;align-items:flex-end;justify-content:center}
.plate{display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;height:42px;border-radius:5px;background:linear-gradient(#1a2940,#0e1828);border:1px solid rgba(226,180,92,.7);box-shadow:0 2px 0 rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.08)}
.pl{font-size:13px;line-height:16px;color:var(--ink2)}
.pf{display:flex;align-items:center;gap:4px;color:var(--brass)}.pf b{font-size:15px;line-height:18px;color:var(--ink)}.pf b.gain{color:var(--gain)}
.door.wide .plate{height:46px}.door.wide .pl{font-size:14px;line-height:18px}.door.wide .pf b{font-size:17px;line-height:20px}
.berth{display:flex;align-items:flex-end}
.bplate{display:flex;flex-direction:column;justify-content:center;gap:4px;width:100%;height:52px;padding:0 9px;border-radius:5px;background:linear-gradient(rgba(20,32,52,.94),rgba(10,18,32,.96));border:1px solid rgba(226,180,92,.55);box-shadow:0 2px 0 rgba(0,0,0,.4)}
.bplate>b{font-size:16px;line-height:19px}.bl{display:flex;align-items:center;gap:7px}.bl .bar{flex:1}.bl .r{margin-left:auto}
.st{display:inline-flex;align-items:center;gap:3px;font-size:13px;line-height:16px;font-weight:600;white-space:nowrap}
.st.idle{color:var(--brass)}.st.load{color:var(--ink)}.st.sea{color:var(--sea)}
.berth.wide{align-items:flex-end;justify-content:flex-end}
.berth.wide .bplate{width:176px;height:76px;margin-bottom:8px;padding:0 12px;gap:6px}.berth.wide .bplate>b{font-size:19px;line-height:22px}
.zl{font-size:13px;font-weight:600;color:var(--ink3)}

/* bars */
.bar{display:block;height:10px;border-radius:5px;background:#050a13;box-shadow:inset 0 1px 2px rgba(0,0,0,.9),0 1px 0 rgba(255,255,255,.08);position:relative;overflow:hidden}
.bar>i{display:block;height:100%;border-radius:5px;background:linear-gradient(#f6d990,#dba94e 55%,#a87a2c);box-shadow:inset 0 1px 0 rgba(255,255,255,.55)}
.bar.sea>i{background:linear-gradient(#bcdcff,#6aa9f5 55%,#3f79c4)}
.bar.ok>i{background:linear-gradient(#a6edca,#4fcb8b 55%,#2f9763)}
.bar::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 calc(10% - 1px),rgba(5,10,19,.55) calc(10% - 1px) 10%)}
.bar.thin{height:6px}.bar.tall{height:14px;border-radius:7px}.bar.grow1{flex:1}
.bar.ink{background:rgba(43,32,21,.2);box-shadow:inset 0 0 0 1px rgba(43,32,21,.5)}.bar.ink>i{background:#2b2015;box-shadow:none}.bar.ink::after{display:none}

/* desk figures */
.inc{display:flex;align-items:baseline;gap:8px}.inc b{font-size:32px;line-height:56px;font-weight:800;letter-spacing:-.5px}.inc .u{font-size:14px;color:var(--ink2)}
.inc.big b{font-size:44px}.inc.big .u{font-size:16px}
.vr{width:1px;background:var(--line)}
.rank{display:flex;flex-direction:column;justify-content:center;gap:8px}
.rh{display:flex;align-items:center;gap:6px;color:var(--brass)}.rh b{font-size:15px;color:var(--ink)}.rn{margin-left:auto;font-size:14px;color:var(--ink2)}
.rank.big .rh b{font-size:22px}.rank.big .rn{font-size:16px}.rank .next{display:flex;align-items:center;gap:4px;font-size:14px}
.incrow{display:flex;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.07)}
.incrow .in{flex:1;display:flex;flex-direction:column;gap:6px}.incrow .in b{font-size:14px}.incrow>b{font-size:17px;min-width:64px;text-align:right}
.deskband{background:linear-gradient(#0e1929,#0a1220);border-top:1px solid var(--line)}

/* paper: the one thing you are deciding */
.paper{background:linear-gradient(135deg,#f3e8cc,#e7d7b3);color:var(--pink);border-radius:3px;box-shadow:0 10px 24px rgba(0,0,0,.55),inset 0 0 0 1px #b79f6e}
.paper::after{content:"";position:absolute;inset:4px;border:1px solid rgba(43,32,21,.25);pointer-events:none}
.paper .sub{color:var(--pink2)}
.mchart{position:relative;overflow:hidden;box-shadow:0 1px 3px rgba(43,32,21,.4)}
.pcol{display:flex;flex-direction:column}
.prow{display:flex;align-items:center;justify-content:space-between;height:44px}
.pk{font-size:13px;color:var(--pink2);font-weight:600}
.more{height:44px;padding:0 4px 0 14px;font-size:14px;font-weight:600;color:var(--pink);text-decoration:underline;text-underline-offset:3px}
.good{display:flex;align-items:center;gap:10px}.gname{font-size:20px;line-height:24px;display:block}
.hero{font-size:34px;line-height:40px;font-weight:800;letter-spacing:-.5px;margin-top:8px;display:block}
.herorow{display:flex;align-items:flex-end;gap:18px}.herorow .pfigs{flex:1;margin-bottom:4px}
.pfigs{display:flex;gap:18px;margin-top:6px}
.fig{display:flex;flex-direction:column;gap:2px}.fl{font-size:13px;line-height:16px;color:var(--ink2)}.paper .fl{color:var(--pink2)}
.fig b{font-size:17px;line-height:22px;display:flex;align-items:center;gap:6px;white-space:nowrap}
.figs4{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}
.figs4.dark{border-top:1px solid var(--line);border-bottom:1px solid var(--line);align-items:center;padding:0 4px}
.figs22{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr}
.figs22 .fig{justify-content:center;padding:0 2px}.figs22 .fig b{font-size:26px;line-height:32px}
.figs22 .fig:nth-child(n+3){border-top:1px solid rgba(43,32,21,.25)}
.figs22.dark .fig:nth-child(n+3){border-top:1px solid var(--line)}.figs22.dark{border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.pips{display:inline-flex;gap:3px}.pips i{width:9px;height:9px;border-radius:50%;border:1.5px solid var(--gain)}.pips i.on{background:var(--gain)}

/* crate tiles, goods */
.crate{display:grid;place-items:center;flex:none;border-radius:5px;color:#fbeecb;background:repeating-linear-gradient(0deg,#93673a 0 10px,#7c5530 10px 11px);box-shadow:inset 0 0 0 2px #5a3b21,inset 0 0 0 4px #a97c49,inset 0 0 0 5px rgba(60,38,20,.8),0 2px 0 rgba(0,0,0,.35)}
.grow{display:flex;align-items:center;gap:12px;padding:0 4px;border-bottom:1px solid rgba(255,255,255,.08)}
.grow.open{border-bottom:0}
.gn{flex:1}.gn>b{font-size:16px;font-weight:600;display:block;line-height:20px}.gn .sub b{color:var(--ink)}
.gp{text-align:right}.gp>b{font-size:17px;line-height:20px;display:block}
.grow .ic{color:var(--ink3)}.grow .crate .ic{color:#fbeecb}
.grow.dk{border:0;border-top:1px solid rgba(255,255,255,.08)}
.unfold{border:1px solid var(--line);border-radius:10px;background:rgba(16,27,43,.75)}
.gtile{display:flex;flex-direction:column;align-items:center;padding:14px 6px 0;gap:2px;border-radius:8px;background:linear-gradient(#152337,#0f1a2a);border:1px solid rgba(255,255,255,.09);text-align:center}
.gtile.on{border:2px solid var(--brass);padding-top:13px;background:linear-gradient(#22324a,#15233a);box-shadow:0 0 0 4px rgba(226,180,92,.16)}
.gt{font-size:14px;line-height:18px;font-weight:600;margin-top:10px}.gtile .sub b{color:var(--ink)}
.gprof{font-size:19px;line-height:24px;margin-top:10px}
.gtile.sell{justify-content:center;padding:0;border-style:dashed;border-color:rgba(226,180,92,.4);background:none;color:var(--ink2)}.gtile.sell .gt{font-size:16px;color:var(--ink)}
.chips{display:flex;flex-wrap:wrap;gap:6px;align-content:flex-start}
.chip{height:44px;padding:0 14px;border-radius:22px;border:1px solid rgba(255,255,255,.18);display:inline-flex;align-items:center;gap:7px;font-size:14px;color:var(--ink2);background:rgba(16,27,43,.9)}
.chip.on{border-color:var(--brass);color:var(--ink);background:rgba(226,180,92,.16);font-weight:600}.chip.on .ic{color:var(--brass)}
.hold{display:flex;align-items:center;gap:7px;height:26px;padding:0 9px;border-radius:5px;background:rgba(10,18,32,.86);border:1px solid rgba(226,180,92,.55);font-size:13px}.hold .ic{color:var(--brass)}
.scname{left:14px;top:10px;font-size:24px;text-shadow:0 1px 6px rgba(0,0,0,.7)}
.shiphead{display:flex;align-items:center;gap:10px}.shiphead b{font-size:20px}.shiphead .st{margin-left:auto}
.prices{display:flex;align-items:center;gap:7px;font-size:14px;color:var(--ink2)}.prices b{color:var(--ink)}

/* the bill */
.choices{display:flex;flex-direction:column;height:100%}
.choice{flex:1;min-height:44px;display:flex;align-items:center;gap:8px;padding:0 6px;border-bottom:1px solid rgba(43,32,21,.22)}
.choice:last-child{border-bottom:0}
.choice>span>b{font-size:14px;line-height:17px;display:block}.choice .sub{font-size:13px}.choice .sub b{font-size:13px}
.choice.on{background:rgba(43,32,21,.09);box-shadow:inset 3px 0 0 var(--pink)}
.radio{width:14px;height:14px;border-radius:50%;border:1.5px solid var(--pink);flex:none}.choice.on .radio{background:radial-gradient(var(--pink) 0 45%,transparent 50%)}
.choices.tall .choice>span>b{font-size:16px;line-height:20px}
.steprow{display:flex;align-items:center;gap:12px;height:100%}
.stepper{display:flex;align-items:center;gap:6px}
.sq{width:44px;height:44px;border-radius:6px;border:1.5px solid var(--pink);display:grid;place-items:center;color:var(--pink)}
.sq.max{width:54px;font-size:14px;font-weight:700;text-align:center}
.qty{font-size:26px;min-width:52px;text-align:center}
.holdm{flex:1;display:flex;flex-direction:column;gap:5px;align-items:flex-end;font-size:13px;font-weight:600}.holdm .bar{width:100%;height:8px}
.bhead{display:flex;align-items:center;gap:12px}.bhead .gname{font-size:24px;line-height:28px}.bhead .sub b{color:var(--pink)}

/* buttons */
.btn{height:48px;border-radius:8px;display:flex;align-items:center;justify-content:center;gap:8px;font-size:17px;font-weight:700;color:#1d1406;background:linear-gradient(#f8dc97,#e2b45c 45%,#bf8e38);box-shadow:inset 0 1px 0 rgba(255,255,255,.65),inset 0 -2px 0 rgba(90,60,10,.35),0 3px 0 #6b4c15,0 8px 16px rgba(0,0,0,.45)}
.btn.q{background:rgba(226,180,92,.06);color:var(--brass);border:1px solid rgba(226,180,92,.6);box-shadow:none;font-weight:600;font-size:16px}
.btn.sm{height:44px;padding:0 18px;font-size:15px;margin-left:auto;box-shadow:inset 0 1px 0 rgba(255,255,255,.65),0 2px 0 #6b4c15}
.nf{display:flex;align-items:center;gap:5px;margin-left:auto;color:var(--ink)}.btn.q .nf{padding-right:14px}.btn.q{padding-left:14px;justify-content:flex-start}
.btn.q:not(:has(.nf)){justify-content:center;padding-left:0}

/* the chart */
.chartbox{overflow:hidden;background:#eadcbb}
.pt{position:absolute;width:9px;height:9px;border-radius:50%;background:#a3271c;border:1.5px solid #2b2015;transform:translate(-50%,-50%)}
.pt.prt{background:#2f6a4a}
.pt.hq{width:15px;height:15px;background:#e2b45c;border:2px solid #2b2015;box-shadow:0 0 0 3px rgba(226,180,92,.4)}
.pt.pick{width:13px;height:13px;background:#a3271c;border:2px solid #2b2015;box-shadow:0 0 0 3px #f3e8cc,0 0 0 5px #a3271c}
.lbl{position:absolute;font-family:"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif;font-size:14px;line-height:18px;color:#2b2015;white-space:nowrap;text-shadow:0 0 2px #f3e8cc,0 0 2px #f3e8cc,0 0 4px #f3e8cc,1px 1px 0 #f3e8cc,-1px -1px 0 #f3e8cc,1px -1px 0 #f3e8cc,-1px 1px 0 #f3e8cc}
.lbl.b{font-weight:700;font-size:15px}.lbl.big{font-size:18px;line-height:22px}
.lbl.pick{font-weight:700;font-size:18px;line-height:22px;color:#8c1f15}
.lbl.cape{font-style:italic;color:#5c4b35;font-size:13px}
.lbl.seaname{font-style:italic;letter-spacing:5px;color:#6a5638;font-size:16px;text-shadow:none}.lbl.seaname.sm{font-size:14px;letter-spacing:2px}
.mchart .lbl{font-size:13px;line-height:16px}
.cship{filter:drop-shadow(0 1px 1px rgba(43,32,21,.5))}
.tag{position:absolute;height:24px;padding:0 8px;border-radius:4px;background:#101b2b;border:1px solid var(--brass);color:var(--brass);font-size:13px;font-weight:700;display:flex;align-items:center;gap:5px;white-space:nowrap;box-shadow:0 2px 5px rgba(0,0,0,.4)}
.tag.on{background:linear-gradient(#f8dc97,#d9aa50);color:#1d1406;border-color:#5c421a}
.rlabel{position:absolute;transform:translateX(-50%);height:24px;padding:0 9px;border-radius:12px;background:#a3271c;color:#fff6e6;font-size:13px;font-weight:700;display:flex;align-items:center;white-space:nowrap;box-shadow:0 2px 5px rgba(0,0,0,.35)}
.zoom{position:absolute;border-radius:50%;background:#101b2b;border:1.5px solid var(--brass);color:var(--brass);display:grid;place-items:center;box-shadow:0 3px 8px rgba(0,0,0,.45)}
.ohead{display:flex;align-items:center;gap:10px}.ohead b{font-size:24px}.ohead .sub{margin-top:5px}
.schead{left:14px;top:10px;display:flex;align-items:center;gap:10px;text-shadow:0 1px 6px rgba(0,0,0,.8)}.schead b{font-size:28px}.schead .sub{margin-top:8px;color:var(--ink)}
.fpicks{display:flex;gap:8px}
.fpick{flex:1;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:linear-gradient(#152337,#0f1a2a);text-align:center}
.fpick b{font-size:14px;line-height:17px}.fpick.on{border:2px solid var(--brass);background:linear-gradient(#22324a,#15233a);box-shadow:0 0 0 4px rgba(226,180,92,.16)}
.fpick.dis .hi{opacity:.55}.fpick.dis b{color:var(--ink2)}.fpick.dis{border-style:dashed}
.tick{position:absolute;right:6px;top:6px;width:20px;height:20px;border-radius:50%;background:var(--brass);color:#1d1406;display:grid;place-items:center}
.fpicks.tall .hi{width:74px;height:60px}

/* fleets */
.band{border-radius:10px;overflow:hidden;background:linear-gradient(#132136,#0d1726);box-shadow:0 0 0 1px var(--line),0 8px 18px rgba(0,0,0,.4)}
.bname{font-size:20px;text-shadow:0 1px 6px rgba(0,0,0,.8)}.bname.big{font-size:26px}
.btype{font-size:14px;color:var(--ink);text-shadow:0 1px 5px rgba(0,0,0,.8)}
.bst{display:flex;align-items:center;height:26px;padding:0 9px;border-radius:13px;background:rgba(8,14,26,.82);border:1px solid rgba(255,255,255,.16)}
.task{display:flex;align-items:center;gap:9px;height:100%}.task>b{font-size:16px;min-width:34px;text-align:right}
.tl{font-size:14px;color:var(--ink)}.where{display:flex;align-items:center;gap:8px;font-size:15px}
.meters{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;align-items:center;border-top:1px solid rgba(255,255,255,.08)}
.meter{display:flex;flex-direction:column;gap:6px}.mh{display:flex;align-items:center;gap:6px;color:var(--ink3)}.mh b{font-size:14px;color:var(--ink);white-space:nowrap}
.ml{font-size:14px;color:var(--ink2)}.mh .ml+b{margin-left:auto;font-size:16px}
.mcol{display:flex;flex-direction:column;justify-content:space-between}.mcol .bar{height:12px;border-radius:6px}
.segs{display:flex;gap:4px}.segs i{flex:1;height:12px;border-radius:3px;background:#050a13;box-shadow:inset 0 1px 2px rgba(0,0,0,.9),0 1px 0 rgba(255,255,255,.08)}.segs i.on{background:linear-gradient(#f6d990,#dba94e 55%,#a87a2c)}
.cargoline{display:flex;align-items:center;gap:12px;border-top:1px solid rgba(255,255,255,.08)}.cargoline b{font-size:15px}.cargoline .right{margin-left:auto;font-size:18px}
.newfleet{display:flex;align-items:center;gap:10px;padding:0 14px;border-radius:10px;border:1px dashed rgba(226,180,92,.55);color:var(--brass)}.newfleet>b{font-size:16px;color:var(--ink)}
`

/* -------------------------------------------------------------------- page */
const boards = [
  ['phone-hq', 390, 844, '1 · HQ, phone 390 × 844', phoneHQ],
  ['desk-hq', 1440, 731, '1 · HQ, desktop 1440 × 731', deskHQ],
  ['phone-trade', 390, 844, '2 · Trade, phone 390 × 844 (Porcelain unfolded)', phoneTrade],
  ['desk-trade', 1440, 731, '2 · Trade, desktop 1440 × 731', deskTrade],
  ['phone-map', 390, 844, '3 · Map, phone 390 × 844 (Seville chosen, Gaivota about to sail)', phoneMap],
  ['desk-map', 1440, 731, '3 · Map, desktop 1440 × 731', deskMap],
  ['phone-fleets', 390, 844, '4 · Fleets, phone 390 × 844', phoneFleets],
  ['desk-fleets', 1440, 731, '4 · Fleets, desktop 1440 × 731', deskFleets],
]
let html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>byeharu-voyage renewal · B · The port is a place</title><style>${CSS}</style></head><body>
<h1>B · The port is a place</h1><p class="note">Every screen is a place drawn as a picture. The picture's own things are the controls (doors, berths, hulls); brass plates carry the one live figure; the one sheet of paper on a screen is what you are deciding. Eight artboards, exact size.</p>`
for (const [id, w, h, cap, fn] of boards) html += `\n<p class="cap">${cap}</p>\n<section class="board" id="${id}" style="width:${w}px;height:${h}px">${fn()}</section>`
html += '\n</body></html>'
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'mock.html'), html)
console.log('mock.html', (html.length / 1024).toFixed(0) + ' KB')
