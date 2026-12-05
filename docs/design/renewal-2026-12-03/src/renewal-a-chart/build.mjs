// Builds mock.html (one self-contained file, eight artboards) for direction A, "the sea is the screen".
// Run from the repo root: node .review/renewal-a-chart/build.mjs <out dir>
import fs from 'node:fs'
import path from 'node:path'
import { chart, ico, flag, ship, skyline, DEFS, P, R, ANCHORAGE, along } from './art.mjs'

const OUT = process.argv[2]
if (!OUT) throw new Error('usage: node build.mjs <out dir>')

// ── the world this mock shows (one state, the same on all eight artboards) ───────────────────
const AND = along(R.lisPor, 0.62) // Andorinha, 62 % of the way to Porto
const FLEET = {
  g: { n: 1, name: 'Gaivota', lon: -9.3, lat: 38.66, hd: 250 },
  a: { n: 2, name: 'Andorinha', lon: AND.lon, lat: AND.lat, hd: AND.hd, sail: true },
  c: { n: 3, name: 'Cegonha', lon: -4.47, lat: 36.66, hd: 20 },
}
const NPC = [
  [-10.4, 39.6, 170], [-10.9, 37.4, 20], [-10.6, 36.7, 75], [-7.4, 36.45, 100], [-6.9, 35.5, 200], [-5.0, 36.0, 80], [-3.4, 36.3, 265],
  [-2.0, 36.5, 85], [-11.8, 38.4, 300], [-9.0, 35.2, 10], [-12.6, 40.6, 140], [-1.1, 37.4, 40], [-8.4, 34.6, 330], [-10.2, 41.3, 185], [-13.4, 36.0, 60], [-8.75, 36.52, 70, 'p'],
]
const GOODS = [
  ['Porcelain', 'goodPorcelain', '406', 'Middelburg', '+5,564', '22m', 5564],
  ['Raw Silk', 'goodSilkRaw', '457', 'Setubal', '+5,530', '1m', 5530],
  ['Black Pepper', 'goodBlackPepper', '154', 'Le Havre', '+4,749', '23m', 4749],
  ['Quicksilver', 'metal', '1,797', 'Setubal', '+3,243', '59s', 3243],
  ['Iron', 'goodIron', '56.5', 'Alexandria', '+3,189', '58m', 3189],
  ['Aniseed', 'spice', '81.7', 'Zakynthos', '+2,952', '44m', 2952],
  ['Cinnamon', 'goodCinnamon', '583', 'Setubal', '+1,617', '1m', 1617],
  ['Cork', 'raw', '50.0', 'Hoorn', '+1,471', '31m', 1471],
  ['Silk Cloth', 'goodSilkCloth', '559', 'Setubal', '+1,204', '1m', 1204],
  ['Woollen Cloth', 'goodWoolCloth', '75.6', 'Sale', '+986', '9m', 986],
]

// ── small parts ──────────────────────────────────────────────────────────────────────────────
const nb = (n, cls = '') => `<span class="nb ${cls}">${n}</span>`
const gtile = (icon, size = 44, cls = '') => `<span class="gtile ${cls}" style="width:${size}px;height:${size}px">${ico(icon, Math.round(size * 0.58), '', 1.5)}</span>`
const coin = (s = 14) => `<svg class="coin" viewBox="0 0 16 16" width="${s}" height="${s}" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="#e2b45c"/><circle cx="8" cy="8" r="4.6" fill="none" stroke="#7a5a1c" stroke-width="1.2"/></svg>`
const bar = (pct, cls = '', extra = '') => `<span class="bar ${cls}"><i style="width:${pct}%"></i>${extra}</span>`
const rbar = (pct, cls = '') => `<span class="rbar ${cls}"><i style="width:${pct}%"></i><svg class="knob" style="left:${pct}%" viewBox="-8 -15 16 30" width="14" height="26"><use href="#hull-top"/></svg></span>`
const fig = (label, value, cls = '') => `<div class="fig ${cls}"><span>${label}</span><b>${value}</b></div>`
const state = (k) =>
  ({
    idle: `<span class="st st-idle">${ico('anchor', 15)}Idle</span>`,
    sea: `<span class="st st-sea">${ico('sailing', 15)}At sea</span>`,
    trade: `<span class="st st-trade">${ico('scales', 15)}Trading</span>`,
  })[k]

// ── chrome ───────────────────────────────────────────────────────────────────────────────────
const NAV = [['HQ', 'fort'], ['Trade', 'scales'], ['Fleets', 'ship'], ['Map', 'chart']]
const rail = (on) => `<nav class="rail" aria-label="Main">
  ${NAV.map(([t, i]) => `<button class="rcell${t === on ? ' on' : ''}"${t === on ? ' aria-current="page"' : ''}>${ico(i, 24)}<span>${t}</span></button>`).join('')}
  <span class="rgap"></span>
  ${[['You', 'person'], ['Stats', 'stats'], ['Menu', 'menu']].map(([t, i]) => `<button class="rcell">${ico(i, 24)}<span>${t}</span></button>`).join('')}
</nav>`
const dbar = () => `<header class="dbar">
  <span class="rank">${ico('coronet', 18)}<span>Apprentice</span>${bar(46, 'thin')}<span class="num mut">1 / 11</span></span>
  <span class="grow"></span>
  <span class="clock"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#f0c877" stroke-width="1.6" stroke-linecap="round"><path d="M4 17h16M7 17a5 5 0 0 1 10 0M12 6v3M5.6 9.6l2 2M18.4 9.6l-2 2M2.5 20.5h19"/></svg><span class="mut">19 Aug 1508</span><b class="num">07:48</b></span>
  <span class="inc">${ico('levelUp', 16)}<b class="num">+4,260</b><span class="mut">/ h</span></span>
  <span class="purse">${coin(18)}<b class="num">40,000</b></span>
</header>`
const pbar = () => `<header class="pbar">
  <span class="purse">${coin(18)}<b class="num">40,000</b></span>
  <span class="inc"><b class="num">+4,260</b><span class="mut">/ h</span></span>
  <span class="grow"></span>
  <span class="clock"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#f0c877" stroke-width="1.6" stroke-linecap="round"><path d="M4 17h16M7 17a5 5 0 0 1 10 0M12 6v3M5.6 9.6l2 2M18.4 9.6l-2 2M2.5 20.5h19"/></svg><span class="mut">19 Aug</span><b class="num">07:48</b></span>
</header>`
const pnav = (on) => `<nav class="pnav" aria-label="Main">${[...NAV, ['Menu', 'menu']].map(([t, i]) => `<button class="ncell${t === on ? ' on' : ''}"${t === on ? ' aria-current="page"' : ''}>${ico(i, 24)}<span>${t}</span></button>`).join('')}</nav>`
const cctl = (cls = '') => `<div class="cctl ${cls}"><button aria-label="Zoom out">${ico('minus', 20)}</button><button aria-label="Zoom in">${ico('plus', 20)}</button><button aria-label="My fleets">${ico('locate', 20)}</button></div>`
const scale = (px, label) => `<div class="scale"><i style="width:${px}px"></i><span>${label}</span></div>`

// ── shared blocks ────────────────────────────────────────────────────────────────────────────
function fleetRow(k, cls = '') {
  const f = FLEET[k]
  const body = {
    g: { st: state('idle'), where: 'Lisbon', right: `<b class="num">0 / 180 t</b>`, bar: bar(0, 'seg') },
    a: { st: state('sea'), where: 'Porto', right: `<b class="num">1m 31s</b>`, bar: rbar(62, 'sea') },
    c: { st: state('trade'), where: 'Malaga', right: `<b class="num pos">+2,140</b>`, bar: bar(67, 'seg') },
  }[k]
  return `<button class="frow ${cls}">${nb(f.n)}${ship(k === 'a', 60)}<span class="fmain"><b>${f.name}</b><span class="fsub">${body.st}<span class="mut">${k === 'a' ? '→ ' : ''}${body.where}</span></span></span><span class="fright">${body.right}</span><span class="fbar">${body.bar}</span></button>`
}
const bestMove = (compact) => `
  <div class="move">${gtile('goodSilkRaw', compact ? 48 : 52, 'hot')}
    <div class="mv-main">${compact ? '<span class="capt">Best move</span>' : ''}<b>Raw Silk</b><span class="mv-route">${flag('PRT', 18)}Lisbon<i>→</i>${flag('PRT', 18)}Setubal</span></div>
    <div class="mv-fig"><b class="num pos">+5,530</b><span class="num mut">1m</span></div>
  </div>
  <button class="btn gold">${nb(1, 'dark')}Send Gaivota</button>`
const TILES = [['Market', 'scales', '3.0%'], ['Production', 'works', '0'], ['Port', 'anchor', '3'], ['Inn', 'crew', '8'], ['City hall', 'office', '0']]
const cityTiles = () => `<div class="ctiles">${TILES.map(([t, i, v]) => `<button class="ctile">${ico(i, 24, '', 1.5)}<span>${t}</span><em class="num">${v}</em></button>`).join('')}</div>`
const cityBand = (rank) => `<div class="band${rank ? '' : ' mid'}">${skyline('lisbon')}<span class="band-name">${flag('PRT', 24)}<b>Lisbon</b></span>${rank ? `<span class="band-rank">${ico('coronet', 16)}<span>Apprentice</span>${bar(46, 'thin')}<span class="num">1 / 11</span></span>` : ''}</div>`

const CHOSEN = ['Raw Silk', 'goodSilkRaw', '457', 'Seville', '+6,210', '6m', 5564]
const goodCell = (g0, sel, wide, g = sel ? CHOSEN : g0) => `<button class="good${sel ? ' sel' : ''}"${sel ? ' aria-pressed="true"' : ''}>${gtile(g[1], 40, sel ? 'hot' : '')}<span class="gmain"><b>${g[0]}</b><span class="num mut">${coin(13)}${g[2]}</span></span><span class="gfig"><b class="num pos">${g[4]}</b><span class="num mut">${wide ? g[3] + ' · ' : ''}${g[5]}</span></span><span class="gbar"><i style="width:${Math.round((g[6] / 5564) * 100)}%"></i></span></button>`

const sellAt = [['PRT', 'Setubal', '+5,530', '1m'], ['ESP', 'Seville', '+6,210', '6m', true], ['FRA', 'Le Havre', '+7,480', '23m']]
const sellChips = () => `<div class="sell">${sellAt.map(([f, n, p, t, on]) => `<button class="sopt${on ? ' on' : ''}"${on ? ' aria-pressed="true"' : ''}><span class="so-name">${flag(f, 18)}${n}</span><span class="so-fig"><b class="num pos">${p}</b><span class="num mut">${t}</span></span></button>`).join('')}</div>`
const amount = () => `<div class="amt">
    <button class="sq" aria-label="Less">${ico('minus', 20)}</button>
    <div class="amt-fig"><b class="num">84</b><span class="mut">of 180 t</span></div>
    <button class="sq" aria-label="More">${ico('plus', 20)}</button>
    <button class="sq wide">Max</button>
  </div>
  <div class="slider"><span class="bar seg"><i style="width:47%"></i></span><span class="thumb" style="left:47%"></span></div>`

// ── charts ───────────────────────────────────────────────────────────────────────────────────
const fl = (k, o = {}) => ({ ...FLEET[k], ...o })
const pt = (k, o = {}) => ({ k, ...o })
const river = { kind: 'river', pts: [ANCHORAGE, [-6.36, 36.86], [-6.22, 37.0], [-6.08, 37.2], [-5.99, 37.39]] }

const chartHq = (id, w, h, px, py, s, o = {}) =>
  chart({
    id, w, h, lon: P.lisbon[0], lat: P.lisbon[1], px, py, s, label: 'Home waters: Lisbon and your three fleets',
    rose: o.rose, names: o.names, npc: NPC, lands: o.lands,
    routes: [river, { kind: 'live', pts: R.lisPor, t: 0.62 }, { kind: 'ghost', pts: R.lisSet }],
    ports: o.ports,
    dests: [{ lon: -8.92, lat: 38.48 }],
    fleets: [fl('g', o.g), fl('a', o.a), fl('c', o.c)],
    tags: o.tags,
  })

// ── ARTBOARDS ────────────────────────────────────────────────────────────────────────────────
const ports = (base) => (extra = {}) => Object.entries(base).map(([k, v]) => pt(k, { ...v, ...extra[k] }))
const deskPorts = ports({
  lisbon: { home: true, dx: 14, dy: -12 }, setubal: { dx: 11, dy: 14 }, porto: { major: true, dx: 12, dy: 5 }, seville: { major: true, dx: 11, dy: -6 },
  cadiz: { dx: -10, dy: 16, a: 'end' }, malaga: { major: true, dx: 0, dy: 26, a: 'middle' }, gibraltar: { label: false }, ceuta: { dx: 10, dy: 12 }, tangier: { dx: -10, dy: 12, a: 'end' },
  sale: { dx: 11, dy: 5 }, safi: { dx: 11, dy: 5 }, valencia: { major: true, dx: -11, dy: 5, a: 'end' }, oran: { dx: 0, dy: -12, a: 'middle' }, vincent: { dx: -8, dy: 18, a: 'end' },
})

function deskHq() {
  const c = chartHq('dhq', 1440, 731, 612, 350, 80, {
    rose: [-11.55, 36.45, 34], names: [[-11.3, 37.75, 'Atlantic Ocean', 15, 6], [-7.75, 36.2, 'Gulf of Cadiz', 13, 3]],
    ports: deskPorts({ sale: { dy: -8 } }),
    g: { tx: -128, ty: -8 }, a: { tx: -136, ty: -12 }, c: { tx: -120, ty: -44 },
    tags: [{ lon: -8.92, lat: 38.48, text: '+5,530', dx: 52, dy: 26 }],
  })
  return `<div class="frame desk" id="desk-hq">${c}${rail('HQ')}${dbar()}
  <section class="panel" style="left:84px;top:56px;width:372px">
    <h3 class="ph"><i></i>Fleets<span class="num">3 / 4</span></h3>
    <div class="rows">${fleetRow('g')}${fleetRow('a')}${fleetRow('c')}</div>
  </section>
  <section class="panel" style="right:12px;top:56px;width:376px">
    <h3 class="ph"><i></i>Best move</h3>
    <div class="pad">${bestMove()}</div>
    <div class="mrows">
      <button class="mrow">${gtile('goodPorcelain', 36)}<span class="gmain"><b>Porcelain</b><span class="mut">Middelburg</span></span><span class="gfig"><b class="num pos">+5,564</b><span class="num mut">22m</span></span></button>
      <button class="mrow">${gtile('goodBlackPepper', 36)}<span class="gmain"><b>Black Pepper</b><span class="mut">Le Havre</span></span><span class="gfig"><b class="num pos">+4,749</b><span class="num mut">23m</span></span></button>
    </div>
  </section>
  <section class="panel" style="right:12px;top:412px;width:376px">
    ${cityBand(false)}
    <div class="pad">${cityTiles()}</div>
  </section>
  ${cctl('at-bl')}<div class="sc-bl">${scale(80, '60 mi')}</div>
</div>`
}

function deskTrade() {
  const c = chart({
    id: 'dtr', w: 1440, h: 731, lon: P.lisbon[0], lat: P.lisbon[1], px: 640, py: 286, s: 92, lands: ['Portugal', 'Castile', 'Granada'], label: 'Lisbon and where Raw Silk sells',
    rose: [-10.6, 35.0, 34], names: [[-9.3, 36.0, 'Atlantic Ocean', 15, 6]], npc: NPC,
    routes: [river, { kind: 'plan', pts: R.lisSev }],
    ports: deskPorts({ lisbon: { dx: 16, dy: -14 }, setubal: { dx: 12, dy: 4 }, malaga: { label: false }, valencia: { label: false }, oran: { label: false }, vincent: { dx: -10, dy: 5 } }),
    dests: [{ lon: -8.92, lat: 38.48 }, { lon: ANCHORAGE[0], lat: ANCHORAGE[1], sel: true }],
    fleets: [fl('g', { tx: -128, ty: -8, sel: true }), fl('a', { tx: -136, ty: -12 })],
    tags: [{ lon: -8.92, lat: 38.48, text: '+5,530', dx: 56, dy: 22 }, { lon: ANCHORAGE[0], lat: ANCHORAGE[1], text: '+6,210 · 6m', dx: -4, dy: 30, sel: true, col: '#f0c877' }],
    extra: () => `<g><path d="M770 76V58M764 64l6-7 6 7" stroke="#4fcb8b" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="786" y="56" width="162" height="24" fill="rgba(5,12,22,.9)" stroke="#4fcb8b" stroke-opacity=".55"/><text x="796" y="73" font-size="13" font-weight="600" fill="#dfe6ee">Le Havre</text><text x="938" y="73" text-anchor="end" font-size="13" font-weight="700" fill="#4fcb8b">+7,480</text></g>`,
  })
  const g = GOODS[1]
  return `<div class="frame desk" id="desk-trade">${c}${rail('Trade')}${dbar()}
  <section class="panel" style="left:84px;top:56px;width:340px">
    <h3 class="ph"><i></i>${flag('PRT', 20)}<b class="ink">Lisbon</b><span class="num">${ico('history', 15)}46:01</span></h3>
    <div class="who">${nb(1)}<b>Gaivota</b><span class="bar seg hold plan"><i style="width:47%"></i></span><span class="num mut">84 / 180 t</span></div>
    <div class="goods">${GOODS.map((x, i) => goodCell(x, i === 1, true)).join('')}</div>
  </section>
  <section class="panel sel" style="right:12px;top:56px;width:400px">
    <div class="shead">${gtile(g[1], 56, 'hot')}<div class="sh-main"><b>Raw Silk</b><span class="mut">${coin(13)}<span class="num">457</span><span class="dear">▲ 2.1%</span></span></div>
      <svg class="spark" viewBox="0 0 96 36" width="96" height="36" aria-hidden="true"><path d="M2 26l9-3 9 4 10-9 9 2 10-7 9 3 10-8 9 2 9-5 8 2" fill="none" stroke="#8fd8ff" stroke-width="1.6" stroke-linejoin="round"/><circle cx="94" cy="9" r="2.6" fill="#8fd8ff"/></svg>
      <button class="sq x" aria-label="Close">${ico('close', 20)}</button></div>
    <div class="pad">
      ${amount()}
      <h4 class="lab">Sell at</h4>
      ${sellChips()}
      <div class="figs three">${fig('Cost', coin(15) + '<span class="num">39,540</span>')}${fig('Time', '<span class="num">6m</span>')}${fig('Profit', '<span class="num">+6,210</span>', 'hero')}</div>
      <div class="acts"><button class="btn line">Buy</button><button class="btn gold grow">${nb(1, 'dark')}Buy &amp; sell</button></div>
    </div>
  </section>
  ${cctl('at-bc')}<div class="sc-bc">${scale(92, '60 mi')}</div>
</div>`
}

const sendBody = (phone) => `
  <div class="chips">
    <button class="chip on" aria-pressed="true">${nb(1)}<b>Gaivota</b>${phone ? '' : '<span class="mut">Lisbon</span>'}</button>
    <button class="chip">${nb(3)}<b>Cegonha</b>${phone ? '' : '<span class="mut">Malaga</span>'}</button>
    <button class="chip off" disabled>${nb(2)}<b>Andorinha</b>${phone ? '' : '<span class="mut">At sea</span>'}</button>
  </div>
  <div class="figs four">${fig('Distance', '<span class="num">268</span><small>mi</small>')}${fig('Time', '<span class="num">6m</span>')}${fig('Cost', coin(15) + '<span class="num">8</span>')}${fig('Risk', `<span class="riskm"><i class="on"></i><i class="on"></i><i class="on"></i></span><span class="neg">High</span>`, 'risk')}</div>
  <div class="segrow"><span class="lab">If attacked</span><div class="seg3"><button class="on" aria-pressed="true">${ico('cutlass', 18)}Fight</button><button>${ico('sailing', 18)}Flee</button><button>${ico('coin', 18)}Pay</button></div></div>
  <button class="btn gold${phone ? '' : ' tall'}">${nb(1, 'dark')}Send Gaivota</button>`

function deskMap() {
  const c = chart({
    id: 'dmp', w: 1440, h: 731, lon: P.lisbon[0], lat: P.lisbon[1], px: 540, py: 318, s: 96, label: 'Gaivota’s course from Lisbon to Seville',
    rose: [-12.0, 36.0, 38], names: [[-12.2, 38.3, 'Atlantic Ocean', 16, 7], [-7.3, 35.9, 'Gulf of Cadiz', 13, 3]], npc: NPC,
    risk: [[-8.15, 36.56, 104, 40, 'Raiders', 0, 34]],
    routes: [river, { kind: 'live', pts: R.lisPor, t: 0.62 }, { kind: 'plan', pts: R.lisSev }],
    ports: deskPorts({ lisbon: { dx: 34, dy: -22 }, setubal: { dx: 12, dy: 5 }, seville: { dx: 12, dy: -8 }, malaga: { dx: -12, dy: 22, a: 'end' }, vincent: { dx: -12, dy: 22, a: 'end' }, cadiz: { dx: 10, dy: 14, a: 'start' } }),
    dests: [{ lon: ANCHORAGE[0], lat: ANCHORAGE[1], sel: true }],
    fleets: [fl('g', { tx: -132, ty: -34, sel: true, big: true }), fl('a', { tx: -136, ty: -12 }), fl('c', { tx: -118, ty: -46 })],
    tags: [{ lon: -9.45, lat: 38.0, text: '268 mi · 6m', dx: -84, dy: -4, col: '#f0c877' }],
  })
  return `<div class="frame desk" id="desk-map">${c}${rail('Map')}${dbar()}
  <div class="finder">${['g', 'a', 'c'].map((k) => `<button class="chip${k === 'g' ? ' on' : ''}"${k === 'g' ? ' aria-pressed="true"' : ''}>${nb(FLEET[k].n)}<b>${FLEET[k].name}</b></button>`).join('')}</div>
  <section class="panel sel" style="right:12px;top:56px;width:392px">
    <div class="band tall">${skyline('seville')}<span class="band-name">${flag('ESP', 24)}<b>Seville</b><span class="mut">Castile</span></span><button class="sq x" aria-label="Close">${ico('close', 20)}</button></div>
    <div class="pad">
      <h4 class="lab">Fleet</h4>
      ${sendBody(false)}
    </div>
    <div class="buys"><h4 class="lab">Buys</h4><div class="btiles">
      <span class="btile">${gtile('goodSilkRaw', 36)}<b class="num">545</b></span><span class="btile">${gtile('goodPorcelain', 36)}<b class="num">431</b></span><span class="btile">${gtile('goodBlackPepper', 36)}<b class="num">171</b></span><span class="btile">${gtile('goodIron', 36)}<b class="num">63.0</b></span>
    </div></div>
  </section>
  ${cctl('at-bl')}<div class="sc-bl">${scale(96, '60 mi')}</div>
</div>`
}

// one fleet as a worker: picture, what she is doing, progress, cargo, condition
function fleetCard(k, phone) {
  const f = FLEET[k]
  const d = {
    g: { st: state('idle'), fromTo: `<span>${flag('PRT', 18)}Lisbon</span>`, time: '', prog: `<span class="rbar idle"><i style="width:0%"></i></span>`, cargo: ['hold', 'Empty', 0, '0 / 180 t'] },
    a: { st: state('sea'), fromTo: `<span>${flag('PRT', 18)}Lisbon</span><i>→</i><span>${flag('PRT', 18)}Porto</span>`, time: '1m 31s', prog: rbar(62, 'sea'), cargo: ['goodBlackPepper', 'Black Pepper', 100, '180 / 180 t'] },
    c: { st: state('trade'), fromTo: `<span>${flag('ESP', 18)}Malaga</span>`, time: '+2,140', prog: bar(67, 'seg tall'), cargo: ['goodIron', 'Iron', 33, '60 / 180 t'] },
  }[k]
  return `<button class="fcard${k === 'a' && !phone ? ' sel' : ''}">
    <span class="fc-art">${ship(k === 'a', phone ? 76 : 100)}</span>
    <span class="fc-head">${nb(f.n)}<b>${f.name}</b>${d.st}</span>
    <span class="fc-route">${d.fromTo}<span class="grow"></span><b class="num${k === 'c' ? ' pos' : ''}">${d.time}</b></span>
    <span class="fc-prog">${d.prog}</span>
    <span class="fc-cargo">${gtile(d.cargo[0], 28)}<span class="cn">${d.cargo[1]}</span>${bar(d.cargo[2], 'seg hold')}<span class="num mut">${d.cargo[3]}</span></span>
    <span class="fc-cond"><span title="Hull">${ico('hull', 16)}<b class="num">100%</b></span><span title="Supplies">${ico('cask', 16)}<b class="num">15.0 d</b></span><span title="Crew">${ico('crew', 16)}<b class="num">8 / 20</b></span></span>
  </button>`
}
const newFleet = () => `<button class="fcard new">
    <span class="nf-plus">${ico('plus', 30)}</span>
    <span class="fc-head"><b>New fleet</b><span class="num gold-t">${coin(15)}60,000</span></span>
    <span class="nf-row">${ico('ship', 16)}<span class="cn">Fleets</span>${bar(75, 'seg four')}<span class="num mut">3 / 4</span></span>
    <span class="nf-row">${ico('levelUp', 16)}<span class="cn">Trading</span>${bar(67, 'seg three')}<span class="num mut">2 / 3</span></span>
  </button>`

function deskFleets() {
  const c = chartHq('dfl', 1440, 731, 600, 252, 78, {
    rose: [-12.6, 37.6, 36], names: [[-12.4, 39.7, 'Atlantic Ocean', 15, 6]],
    ports: deskPorts({ porto: { dx: 12, dy: 16 }, malaga: { dx: 14, dy: 20, a: 'start' } }),
    g: { tx: -128, ty: -8 }, a: { tx: -136, ty: -12, sel: true }, c: { tx: -120, ty: -44 },
  })
  return `<div class="frame desk" id="desk-fleets">${c}${rail('Fleets')}${dbar()}
  <section class="rack">${fleetCard('g')}${fleetCard('a')}${fleetCard('c')}${newFleet()}</section>
  ${cctl('at-tr')}
</div>`
}

// ── phone ────────────────────────────────────────────────────────────────────────────────────
const phonePorts = ports({
  lisbon: { home: true, dx: 13, dy: -10 }, setubal: { label: false }, porto: { major: true, dx: 10, dy: 5 }, seville: { major: true, dx: 10, dy: -6 }, cadiz: { label: false },
  malaga: { major: true, label: false }, gibraltar: { label: false }, ceuta: { label: false }, tangier: { label: false }, sale: { dx: 10, dy: 5 }, vincent: { label: false },
})

function phoneHq() {
  const c = chartHq('phq', 390, 208, 148, 96, 44, {
    rose: [-11.6, 37.0, 24], names: [], lands: [],
    ports: phonePorts({ porto: { label: false }, seville: { dx: 9, dy: -7 } }),
    g: { tx: -114, ty: -6 }, a: { tx: 22, ty: -30 }, c: { tx: -116, ty: -14 },
  })
  return `<div class="frame phone" id="phone-hq">${pbar()}<main class="page">
    <div class="pchart">${c}</div>
    <section class="blk"><div class="pad">${bestMove(true)}</div></section>
    <section class="blk rows">${fleetRow('g')}${fleetRow('a')}${fleetRow('c')}</section>
    <section class="blk">${cityBand(true)}<div class="pad">${cityTiles()}</div></section>
  </main>${pnav('HQ')}</div>`
}

function phoneTrade() {
  const c = chart({
    id: 'ptr', w: 390, h: 196, lon: P.lisbon[0], lat: P.lisbon[1], px: 118, py: 62, s: 58, lands: [], label: 'Lisbon and where Raw Silk sells', npc: NPC,
    routes: [river, { kind: 'plan', pts: R.lisSev }],
    ports: phonePorts({ lisbon: { dx: 14, dy: -10 }, seville: { dx: 10, dy: -8 }, }),
    dests: [{ lon: -8.92, lat: 38.48 }, { lon: ANCHORAGE[0], lat: ANCHORAGE[1], sel: true }],
    fleets: [fl('g', { tx: -80, ty: -58 })],
    tags: [{ lon: -8.92, lat: 38.48, text: '+5,530', dx: 52, dy: 2 }, { lon: ANCHORAGE[0], lat: ANCHORAGE[1], text: '+6,210 · 6m', dx: 58, dy: -4, sel: true, col: '#f0c877' }],
    extra: () => `<g><rect x="232" y="8" width="150" height="24" fill="rgba(5,12,22,.9)" stroke="#4fcb8b" stroke-opacity=".55"/><path d="M243 26V14M239 18l4-5 4 5" stroke="#4fcb8b" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="254" y="25" font-size="13" font-weight="600" fill="#dfe6ee">Le Havre</text><text x="375" y="25" text-anchor="end" font-size="13" font-weight="700" fill="#4fcb8b">+7,480</text></g>`,
  })
  return `<div class="frame phone" id="phone-trade">${pbar()}<main class="page">
    <div class="pchart">${c}</div>
    <div class="who p">${flag('PRT', 22)}<b>Lisbon</b><span class="sep"></span>${nb(1)}<b>Gaivota</b><span class="bar seg hold plan"><i style="width:47%"></i></span><span class="num mut">84 / 180 t</span></div>
    <section class="goods one">
      ${goodCell(GOODS[0], false, true)}
      ${goodCell(GOODS[1], true, true)}
      <div class="fold">
        ${amount()}
        <h4 class="lab">Sell at</h4>
        ${sellChips()}
        <div class="figs three">${fig('Cost', coin(15) + '<span class="num">39,540</span>')}${fig('Time', '<span class="num">6m</span>')}${fig('Profit', '<span class="num">+6,210</span>', 'hero')}</div>
        <div class="acts"><button class="btn line">Buy</button><button class="btn gold grow">${nb(1, 'dark')}Buy &amp; sell</button></div>
      </div>
      ${goodCell(GOODS[2], false, true)}
      ${goodCell(GOODS[3], false, true)}
    </section>
  </main>${pnav('Trade')}</div>`
}

function phoneMap() {
  const c = chart({
    id: 'pmp', w: 390, h: 416, lon: P.lisbon[0], lat: P.lisbon[1], px: 92, py: 176, s: 58, lands: [], label: 'Gaivota’s course from Lisbon to Seville',
    rose: [-9.95, 35.75, 24], names: [], npc: NPC,
    risk: [[-8.1, 36.5, 60, 24, 'Raiders', 0, 30]],
    routes: [river, { kind: 'live', pts: R.lisPor, t: 0.62 }, { kind: 'plan', pts: R.lisSev }],
    ports: phonePorts({ lisbon: { dx: -36, dy: -26, a: 'end' }, seville: { dx: 10, dy: -8 }, setubal: { label: true, dx: 10, dy: 12 }, tangier: { label: true, dx: -9, dy: 14, a: 'end' }, cadiz: { label: true, dx: 9, dy: 14 } }),
    dests: [{ lon: ANCHORAGE[0], lat: ANCHORAGE[1], sel: true }],
    fleets: [fl('g', { tx: 30, ty: -56, sel: true }), fl('a', { tx: 24, ty: -34 }), fl('c', { tx: -100, ty: 26 })],
    tags: [{ lon: -9.2, lat: 37.3, text: '268 mi · 6m', dx: 74, dy: -10, col: '#f0c877' }],
  })
  return `<div class="frame phone" id="phone-map">${pbar()}<main class="page">
    <div class="pchart map">${c}${cctl('col')}</div>
    <section class="blk selslot">
      <div class="band">${skyline('seville')}<span class="band-name">${flag('ESP', 24)}<b>Seville</b><span class="mut">Castile</span></span><button class="sq x" aria-label="Close">${ico('close', 20)}</button></div>
      <div class="pad">${sendBody(true)}</div>
    </section>
  </main>${pnav('Map')}</div>`
}

function phoneFleets() {
  const c = chartHq('pfl', 390, 164, 140, 70, 34, {
    names: [], lands: [], ports: phonePorts({ lisbon: { dx: 16, dy: 21 }, seville: { label: false }, porto: { label: false } }),
    g: { tx: -114, ty: -6 }, a: { tx: 22, ty: -22 }, c: { tx: -112, ty: -40 },
  })
  return `<div class="frame phone" id="phone-fleets">${pbar()}<main class="page">
    <div class="pchart">${c}</div>
    <section class="stack">${fleetCard('g', true)}${fleetCard('a', true)}${fleetCard('c', true)}${newFleet()}</section>
  </main>${pnav('Fleets')}</div>`
}

// ── the sheet ────────────────────────────────────────────────────────────────────────────────
const CSS = fs.readFileSync(new URL('./mock.css', import.meta.url), 'utf8')
const boards = [
  ['1 · HQ · phone 390 × 844', phoneHq()], ['1 · HQ · desktop 1440 × 731', deskHq()],
  ['2 · Trade, a good open · phone 390 × 844', phoneTrade()], ['2 · Trade, a good chosen · desktop 1440 × 731', deskTrade()],
  ['3 · Map, a harbour chosen, a fleet about to sail · phone 390 × 844', phoneMap()], ['3 · Map, a harbour chosen, a fleet about to sail · desktop 1440 × 731', deskMap()],
  ['4 · Fleets · phone 390 × 844', phoneFleets()], ['4 · Fleets · desktop 1440 × 731', deskFleets()],
]
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>byeharu-voyage renewal · A · The sea is the screen</title>
<style>${CSS}</style></head>
<body>
${DEFS}
<h1 class="sheet-title">A · The sea is the screen</h1>
<p class="sheet-note">One world, four views. The chart is the ground of every screen; the HUD is a rail, a company bar and a few glass panels. Your fleets wear the same number on the sea and in every list.</p>
${boards.map(([cap, b]) => `<section class="ab"><h2 class="cap">${cap}</h2>${b}</section>`).join('\n')}
</body></html>`
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'mock.html'), html)
console.log('mock.html', (html.length / 1024).toFixed(0) + ' KB')
