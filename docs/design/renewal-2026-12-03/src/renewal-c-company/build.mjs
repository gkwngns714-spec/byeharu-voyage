// build.mjs: writes mock.html (direction C, "The company board"): eight artboards, one self-contained file.
// usage: node .review/renewal-c-company/build.mjs <out dir>
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DEFS, icon, flag, coin, item, build, shipArt, skyline, crest } from './art.mjs'
import { chart } from './chart.mjs'

const OUT = process.argv[2]
if (!OUT) throw new Error('give the output folder')
mkdirSync(OUT, { recursive: true })

// ── the content (real names and prices from today's game) ───────────────────────────────────────
const COL = { sail: 'var(--sail)', trade: 'var(--gain)', idle: 'var(--brass)' }
const FLEETS = [
  { n: 'Gaivota', kind: 'chalupa', type: 'Chalupa', hold: 180, state: 'sail', word: 'Sailing', from: 'Lisbon', to: 'Porto', toFl: 'prt', pct: 34, time: '2:38', perh: '+2,950', share: 59, cargo: [{ k: 'cork', q: '320' }], used: 180, hull: 100, food: '14.8 d', foodPct: 98, crew: '8 / 20', crewPct: 40 },
  { n: 'Andorinha', kind: 'crayer', type: 'Crayer', hold: 165, state: 'trade', word: 'Selling', from: 'Cadiz', fromFl: 'esp', to: '+680', pct: 60, time: '0:42', perh: '+2,040', share: 41, cargo: [{ k: 'iron', q: '116' }], used: 66, hull: 92, food: '11.2 d', foodPct: 75, crew: '9 / 20', crewPct: 45 },
  { n: 'Cegonha', kind: 'hoy', type: 'Hoy', hold: 210, state: 'idle', word: 'Idle', from: 'Lisbon', pct: 0, perh: '0', share: 0, cargo: [], used: 0, hull: 100, food: '15.0 d', foodPct: 100, crew: '8 / 20', crewPct: 40 },
]
const GOODS = [
  { k: 'aniseed', n: 'Aniseed', cls: 'spice', p: '81.7', d: '+8.6%', up: true, profit: '+602', t: '1m' },
  { k: 'pepper', n: 'Black Pepper', cls: 'spice', p: '154', d: '-3.1%', up: false, profit: '+1,194', t: '4m', best: true },
  { k: 'cinnamon', n: 'Cinnamon', cls: 'spice', p: '583', d: '+1.2%', up: true, profit: '+212', t: '1m' },
  { k: 'cork', n: 'Cork', cls: 'raw', p: '50.0', d: '-6.0%', up: false, profit: '+1,471', t: '31m' },
  { k: 'iron', n: 'Iron', cls: 'metal', p: '56.5', d: '-1.4%', up: false, profit: '+3,189', t: '58m' },
  { k: 'porcelain', n: 'Porcelain', cls: 'luxury', p: '406', d: '+0.8%', up: true, profit: '+5,564', t: '22m' },
  { k: 'quicksilver', n: 'Quicksilver', cls: 'metal', p: '1,797', d: '+2.4%', up: true, profit: '+243', t: '59s' },
  { k: 'rawsilk', n: 'Raw Silk', cls: 'textile', p: '457', d: '-0.5%', up: false, profit: '+285', t: '1m' },
  { k: 'silkcloth', n: 'Silk Cloth', cls: 'textile', p: '559', d: '+4.0%', up: true, profit: '+190', t: '1m' },
  { k: 'wool', n: 'Woollen Cloth', cls: 'textile', p: '75.6', d: '-2.2%', up: false, profit: '+610', t: '9m' },
]
const DEST = [
  { n: 'Porto', fl: 'prt', profit: '+1,194', t: '4m', perh: '17.9k/h', on: true },
  { n: 'Calais', fl: 'eng', profit: '+6,953', t: '26m', perh: '16.0k/h' },
  { n: 'Zakynthos', fl: 'ven', profit: '+8,081', t: '44m', perh: '11.0k/h' },
]
const MOVES = [
  { k: 'pepper', n: 'Black Pepper', to: 'Porto', fl: 'prt', profit: '+1,194', t: '4m', perh: '17.9k/h', on: true },
  { k: 'porcelain', n: 'Porcelain', to: 'Middelburg', fl: 'nld', profit: '+5,564', t: '22m', perh: '15.2k/h' },
  { k: 'iron', n: 'Iron', to: 'Alexandria', fl: 'mam', profit: '+3,189', t: '58m', perh: '3.3k/h' },
]
const BLD = [
  { k: 'market', n: 'Market', v: '10' },
  { k: 'works', n: 'Works', v: '180 t' },
  { k: 'port', n: 'Port', v: '3' },
  { k: 'inn', n: 'Inn', v: '8' },
  { k: 'hall', n: 'Hall', v: '0' },
  { k: 'report', n: 'Report', v: '+18k' },
]
const LEVELS = [
  { n: 'Trading', ic: 'scales', lv: 3, pct: 70 },
  { n: 'Exploring', ic: 'compass', lv: 2, pct: 40 },
  { n: 'Sailing', ic: 'sailing', lv: 1, pct: 55 },
  { n: 'Command', ic: 'banner', lv: 1, pct: 20 },
  { n: 'Combat', ic: 'cutlass', lv: 1, pct: 0 },
  { n: 'Crafting', ic: 'mallet', lv: 1, pct: 35 },
]

// ── small parts ─────────────────────────────────────────────────────────────────────────────────
let uid = 0
const id = () => `u${++uid}`
const bar = (pct, c, cls = '', inner = '') => `<div class="bar ${cls}" style="--c:${c}"><i style="width:${pct}%"></i>${inner}</div>`
const ring = (size, pct, color, inner, sw = 6) => {
  const r = (size - sw) / 2
  const c = 2 * Math.PI * r
  return `<span class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="#09111b" stroke="#22324a" stroke-width="${sw}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${((c * pct) / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg><span class="ring-in">${inner}</span></span>`
}
const pill = (word, c) => `<span class="pill" style="--c:${c}"><i></i>${word}</span>`
const pips = (n, of, c = 'var(--brass)') => `<span class="pips">${Array.from({ length: of }, (_, i) => `<i${i < n ? ` class="f" style="--c:${c}"` : ''}></i>`).join('')}</span>`
const slot = (g, q, cls = '') => `<span class="slot ${cls}">${g ? item(g, 34) : ''}${q ? `<em class="fig">${q}</em>` : ''}</span>`
const cell = (label, value, cls = '') => `<div class="cell ${cls}"><span class="t13 mut">${label}</span><span class="fig t18">${value}</span></div>`

const pTop = () =>
  `<header class="top">${flag('prt', 24)}<b class="t15">Lisbon</b><span class="t13 fnt">19 Aug 1508</span><span class="sp"></span><span class="inc fig t13">+4,990<span>/h</span></span><span class="purse fig t18">${coin(20)}40,000</span></header>`
const TABS = [['HQ', 'fort'], ['Trade', 'scales'], ['Fleets', 'ship'], ['Map', 'chart'], ['Menu', 'menu']]
const pTabs = (on) =>
  `<nav class="tabs">${TABS.map(([n, ic]) => `<a class="tab${n === on ? ' on' : ''}" data-press${n === on ? ' aria-current="page"' : ''}>${icon(ic, 24)}<span>${n}</span>${n === 'Fleets' ? '<em class="dotn fig">1</em>' : ''}</a>`).join('')}</nav>`
const RAIL = [['HQ', 'fort'], ['Trade', 'scales'], ['Fleets', 'ship'], ['Map', 'chart'], ['You', 'person'], ['Stats', 'stats']]
const dShell = (on, body, cls = '') => `
  <aside class="rail"><span class="crest">${crest(30)}</span>${RAIL.map(([n, ic]) => `<a class="tab${n === on ? ' on' : ''}" data-press${n === on ? ' aria-current="page"' : ''}>${icon(ic, 24)}<span>${n}</span>${n === 'Fleets' ? '<em class="dotn fig">1</em>' : ''}</a>`).join('')}<span class="sp"></span><a class="tab" data-press>${icon('menu', 24)}<span>Menu</span></a></aside>
  <header class="dtop">${flag('prt', 27)}<b class="t18">Lisbon</b><span class="t15 mut">Casa de Aveiro</span><span class="t13 fnt">19 August 1508</span><span class="sp"></span>
    <span class="rankchip">${ring(30, 46, 'var(--brass)', '', 4)}<b class="t13">Apprentice</b></span><span class="inc fig t15">+4,990<span>/h</span></span><span class="purse fig t22">${coin(24)}40,000</span></header>
  <main class="board ${cls}">${body}</main>`

// a fleet as a small worker tile (HQ)
const worker = (fl, w, h) => {
  const c = COL[fl.state]
  const where = fl.state === 'sail' ? `to ${fl.to}` : fl.state === 'trade' ? `${fl.from} · Sell` : 'Idle'
  return `<div class="tile wk" style="--c:${c}" data-press>
    <div class="wk-pic">${shipArt(fl.kind, fl.state, w, h, id())}</div>
    <div class="wk-in"><b class="t15">${fl.n}</b><span class="t13 st">${where}</span>
    ${fl.state === 'idle' ? `<button class="btn sm o">Send</button>` : `${bar(fl.pct, c, 'live')}<div class="row"><span class="fig t15">${fl.time}</span><span class="sp"></span><span class="fig t13 gain">${fl.perh}</span></div>`}
    </div></div>`
}
const goodTile = (g, big) =>
  `<div class="tile good ${g.best ? 'on' : ''} ${big ? 'big' : ''}" data-press>
    ${g.best ? '<em class="best">Best</em>' : ''}
    <div class="good-top"><span class="mark c-${g.cls}">${item(g.k, big ? 60 : 36)}</span>${big ? '' : `<span class="fig t18">${g.p}</span>`}</div>
    <b class="good-n">${g.n}</b>
    ${big ? `<div class="row"><span class="fig t22">${g.p}</span><span class="t15 fig ${g.up ? 'risk' : 'gain'}">${g.up ? '▲' : '▼'}</span></div>` : ''}
    <div class="row"><span class="badge fig">${g.profit}</span><span class="t13 mut fig">${g.t}</span></div>
  </div>`
const destTile = (d) =>
  `<div class="tile dest ${d.on ? 'on' : ''}" data-press><span class="row">${flag(d.fl, 21)}<b class="dn">${d.n}</b></span><span class="fig t18 gain">${d.profit}</span><span class="t13 mut fig">${d.t} · ${d.perh}</span></div>`
const meter = (ic, v, pct, c) => `<div class="meter"><span class="row">${ic}<b class="fig t13">${v}</b></span>${bar(pct, c, 'thin')}</div>`
const hullC = (p) => (p < 50 ? 'var(--risk)' : 'var(--steel)')

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 1. HQ
// ════════════════════════════════════════════════════════════════════════════════════════════════
const moveChart = (w, h, cid) =>
  chart({ id: cid, w, h, top: 41.75, bot: 37.95, lonC: -8.95, plan: 'porto', planMarks: [0.5], pick: 'porto', labels: [{ k: 'lisbon', side: 'r', nf: true }, { k: 'porto', side: 'r', nf: true }], fleets: [{ at: [-9.14, 38.71], ox: -13, oy: 9, k: 0.7, deg: 215 }] })

const phoneHQ = `
<div class="frame phone" id="phone-hq">${pTop()}
 <main class="page">
  <section class="tile hero">
    <div class="row hero-top">
      <div class="col"><span class="lab">Income</span><div class="row hero-fig">${coin(30)}<span class="fig t40">+4,990</span><span class="t15 mut">/ hour</span></div></div>
      <span class="sp"></span>
      <div class="col rank" data-press>${ring(54, 46, 'var(--brass)', icon('coronet', 24), 6)}<b class="t13">Apprentice</b></div>
    </div>
    <div class="bar thick stack"><i style="width:47%;--c:var(--sail)"></i><i style="left:47%;width:33%;--c:var(--gain)"></i><u style="left:80%;width:20%"></u></div>
    <div class="legend t13"><span><i style="background:var(--sail)"></i>Gaivota <b class="fig">2,950</b></span><span><i style="background:var(--gain)"></i>Andorinha <b class="fig">2,040</b></span><span><i class="o"></i>Cegonha <b class="fig">0</b></span></div>
  </section>
  <div class="sec"><b>Fleets</b>${pips(3, 4)}<span class="fig t13 mut">3 / 4</span></div>
  <section class="wks">${FLEETS.map((fl) => worker(fl, 116, 62)).join('')}</section>
  <div class="sec"><b>Best move</b><span class="sp"></span><span class="t13 mut">Cegonha</span></div>
  <section class="tile move" data-press>
    <div class="mv-map">${moveChart(132, 132, 'pm')}</div>
    <div class="mv-b">
      <div class="row"><span class="mark c-spice">${item('pepper', 34)}</span><div class="col"><b class="t15">Black Pepper</b><span class="row t13 mut">${flag('prt', 18)}Porto · 4m</span></div></div>
      <div class="row"><span class="fig t22 gain">+1,194</span><span class="chip fig t13">17.9k/h</span></div>
      <button class="btn">Send Cegonha</button>
    </div>
  </section>
  <section class="tile city">
    <div class="city-pic">${skyline('lisbon', 364, 72, 'ps', 0.66)}<span class="city-n">${flag('prt', 21)}<b class="t15">Lisbon</b></span></div>
    <div class="blds">${BLD.slice(0, 5).map((b) => `<div class="bld" data-press>${build(b.k, 34)}<span class="t13">${b.n}</span></div>`).join('')}</div>
  </section>
 </main>${pTabs('HQ')}
</div>`

const levelRing = (l) => `<div class="lv" data-press>${ring(66, l.pct, 'var(--brass)', icon(l.ic, 28), 6)}<em class="fig">${l.lv}</em><span class="t13">${l.n}</span></div>`
const moveRow = (m) =>
  `<div class="tile mrow ${m.on ? 'on' : ''}" data-press><span class="mark c-${GOODS.find((g) => g.k === m.k).cls}">${item(m.k, 40)}</span>
    <div class="col"><b class="t15">${m.n}</b><span class="row t13 mut">${flag(m.fl, 18)}${m.to}</span></div><span class="sp"></span>
    <div class="col end"><span class="fig t18 gain">${m.profit}</span><span class="fig t13 mut">${m.t} · ${m.perh}</span></div></div>`
const deskHQ = `
<div class="frame desk" id="desk-hq">${dShell('HQ', `
  <div class="zone">
    <section class="tile hero d">
      <span class="lab">Income</span>
      <div class="row hero-fig">${coin(40)}<span class="fig t52">+4,990</span><span class="t18 mut">/ hour</span></div>
      <div class="bar thick stack"><i style="width:47%;--c:var(--sail)"></i><i style="left:47%;width:33%;--c:var(--gain)"></i><u style="left:80%;width:20%"></u></div>
      <div class="why">${FLEETS.map((fl) => `<div class="row">${icon('ship', 20)}<b class="t15">${fl.n}</b>${bar(fl.share, COL[fl.state], 'grow')}<span class="fig t15 ${fl.share ? '' : 'brass'}">${fl.share ? fl.perh : 'Idle'}</span></div>`).join('')}</div>
    </section>
    <section class="tile rankt">
      <div class="row">${ring(84, 46, 'var(--brass)', icon('coronet', 34), 8)}<div class="col"><span class="lab">Rank 1 / 11</span><b class="t22">Apprentice</b><span class="row t13 mut">Next ${pill('Mate', 'var(--brass)')}</span></div></div>
      <div class="needs"><span class="need ok">${icon('scales', 18)}Trading <b class="fig">3 / 3</b></span><span class="need">${icon('compass', 18)}Exploring <b class="fig">2 / 3</b></span></div>
      <div class="lvs">${LEVELS.map(levelRing).join('')}</div>
    </section>
  </div>
  <div class="zone">
    <div class="sec"><b>Fleets</b>${pips(3, 4)}<span class="fig t13 mut">3 / 4</span></div>
    <section class="wks d">${FLEETS.map((fl) => worker(fl, 134, 78)).join('')}
      <div class="tile wk ghost" data-press><div class="wk-pic">${icon('lock', 28)}</div><div class="wk-in"><b class="t15">New fleet</b><span class="t13 mut">Trading 5</span>${bar(60, 'var(--brass)', '')}<div class="row"><span class="fig t15">3 / 5</span></div></div></div>
    </section>
    <div class="sec"><b>Best moves</b><span class="sp"></span><span class="t13 mut">for Cegonha</span></div>
    <section class="moves">
      <div class="col mlist">${MOVES.map(moveRow).join('')}</div>
      <div class="tile mopen">
        <div class="mo-map">${chart({ id: 'dm', w: 240, h: 214, top: 41.75, bot: 37.95, lonC: -8.7, plan: 'porto', planMarks: [0.5], pick: 'porto', rose: [36, 96, 18], labels: [{ k: 'lisbon', side: 'r' }, { k: 'porto', side: 'r' }], fleets: [{ at: [-9.14, 38.71], k: 0.8, deg: 215, ox: -14, oy: 10 }] })}<span class="plate r fig t13">168 mi</span></div>
        <div class="row mo-figs">${cell('Profit', '+1,194', 'gainc')}${cell('Time', '4m')}</div>
        <button class="btn">Send Cegonha</button>
      </div>
    </section>
  </div>
  <div class="zone">
    <section class="tile city d">
      <div class="city-pic">${skyline('lisbon', 354, 248, 'ds', 1.75)}<span class="city-n">${flag('prt', 27)}<b class="t22">Lisbon</b><span class="chip t13">Capital</span></span></div>
    </section>
    <section class="blds d">${BLD.map((b) => `<div class="tile bld" data-press>${build(b.k, 46)}<span class="t13">${b.n}</span><b class="fig t15">${b.v}</b></div>`).join('')}</section>
    <section class="tile store" data-press>
      <div class="row"><b class="t15">Storage</b><span class="sp"></span><span class="fig t13 mut">96 / 750 t</span></div>
      ${bar(13, 'var(--brass)', '')}
      <div class="slots l">${slot('cork', '120')}${slot('iron', '60')}${slot()}${slot()}${slot()}</div>
    </section>
  </div>`, 'b-hq')}
</div>`

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 2. TRADE
// ════════════════════════════════════════════════════════════════════════════════════════════════
const amount = `<div class="amt"><button class="sq" aria-label="Less">${icon('minus', 22)}</button>
  <div class="amt-mid"><div class="row"><b class="fig t22">260</b><span class="t13 mut">of 260</span><span class="sp"></span><span class="chip on t13" data-press>Max</span></div><div class="bar slide" style="--c:var(--brass)"><i style="width:100%"></i><em></em></div></div>
  <button class="sq" aria-label="More">${icon('plus', 22)}</button></div>`
const routeChart = (w, h, cid, rose) =>
  chart({ id: cid, w, h, top: 41.75, bot: 37.95, lonC: -8.95, plan: 'porto', planMarks: [0.5], pick: 'porto', rose, labels: [{ k: 'lisbon', side: 'r', nf: true }, { k: 'porto', side: 'r', nf: true }], fleets: [{ at: [-9.14, 38.71], ox: -13, oy: 9, k: 0.7, deg: 215 }] })

const phoneTrade = `
<div class="frame phone" id="phone-trade">${pTop()}
 <main class="page">
  <section class="tile trader" data-press>
    <div class="tr-pic">${shipArt('hoy', 'idle', 84, 52, id())}</div>
    <div class="col"><b class="t15">Cegonha</b><span class="row t13 mut">${flag('prt', 18)}Lisbon</span></div><span class="sp"></span>
    <div class="col hold"><span class="row t13">${icon('crate', 18)}<b class="fig">180 / 210 t</b></span><div class="bar" style="--c:var(--brass)"><i class="ghost" style="width:86%"></i></div></div>
  </section>
  <div class="sec tall"><b class="t18">Market</b><span class="sp"></span><div class="seg"><span class="on" data-press>Buy</span><span data-press>Sell</span></div></div>
  <section class="goods">${GOODS.slice(0, 3).map((g) => goodTile(g)).join('')}</section>
  <section class="tile fold"><i class="notch" style="left:171px"></i>
    <div class="row"><span class="lab">Sell at</span></div>
    <div class="dests">${DEST.map(destTile).join('')}</div>
    <div class="fold-mid">
      <div class="f-map">${routeChart(132, 134, 'pt')}<span class="plate tl fig t13">168 mi</span></div>
      <div class="cells">${cell(`Cost`, `38,600`)}${cell('Sells', '39,802')}${cell('Profit', '+1,194', 'gainc')}${cell('Time', '4m')}</div>
    </div>
    ${amount}
    <button class="btn big">Buy &amp; sell</button>
  </section>
  <section class="goods">${GOODS.slice(3, 6).map((g) => goodTile(g)).join('')}</section>
 </main>${pTabs('Trade')}
</div>`

const CITIES = [['Lisbon', 'prt', 1], ['Setubal', 'prt'], ['Porto', 'prt'], ['Seville', 'esp'], ['Sanlucar', 'esp'], ['Cadiz', 'esp'], ['Malaga', 'esp'], ['Ceuta', 'prt']]
const deskTrade = `
<div class="frame desk" id="desk-trade">${dShell('Trade', `
  <div class="zone">
    <section class="tile trader d" data-press>
      <div class="tr-pic">${shipArt('hoy', 'idle', 274, 104, id())}</div>
      <div class="row"><b class="t22">Cegonha</b><span class="sp"></span>${pill('Idle', 'var(--brass)')}</div>
      <div class="row t13"><span class="row mut">${icon('crate', 18)}Hold</span><span class="sp"></span><b class="fig t15">180 / 210 t</b></div>
      <div class="bar thick" style="--c:var(--brass)"><i class="ghost" style="width:86%"></i></div>
      <div class="row trio">${meter(icon('hull', 18), '100%', 100, 'var(--steel)')}${meter(icon('cask', 18), '15.0 d', 100, 'var(--steel)')}${meter(icon('crew', 18), '8 / 20', 40, 'var(--steel)')}</div>
    </section>
    <section class="tile mk">
      <div class="row"><b class="t15">Markets</b><span class="sp"></span><span class="t13 mut fig">8</span></div>
      <div class="mk-map">${chart({ id: 'dtm', w: 274, h: 108, top: 41.6, bot: 35.6, lonC: -6.6, pick: 'lisbon', labels: [{ k: 'lisbon', bare: true }, { k: 'setubal', bare: true }, { k: 'porto', bare: true }, { k: 'seville', bare: true }, { k: 'sanlucar', bare: true }, { k: 'cadiz', bare: true }, { k: 'malaga', bare: true }, { k: 'ceuta', bare: true }] })}</div>
      <div class="cities">${CITIES.map(([n, fl, on]) => `<span class="chip city-c${on ? ' on' : ''}" data-press>${flag(fl, 21)}${n}</span>`).join('')}</div>
    </section>
  </div>
  <div class="zone">
    <div class="sec tall">${flag('prt', 27)}<b class="t22">Lisbon</b><span class="t15 mut">Market</span><span class="sp"></span><div class="seg"><span class="on" data-press>Buy</span><span data-press>Sell</span></div></div>
    <section class="goods d">${GOODS.map((g) => goodTile(g, true)).join('')}</section>
    <section class="bins">
      <div class="tile bin"><div class="row"><b class="t15">Hold</b><span class="t13 mut">Cegonha</span><span class="sp"></span><span class="fig t13">180 / 210 t</span></div>
        <div class="bar" style="--c:var(--brass)"><i class="ghost" style="width:86%"></i></div><div class="slots l">${slot('pepper', '260', 'new')}${slot()}${slot()}${slot()}</div></div>
      <div class="tile bin" data-press><div class="row"><b class="t15">Storage</b><span class="t13 mut">Lisbon</span><span class="sp"></span><span class="fig t13">96 / 750 t</span></div>
        ${bar(13, 'var(--brass)', '')}<div class="slots l">${slot('cork', '120')}${slot('iron', '60')}${slot()}${slot()}</div></div>
    </section>
  </div>
  <div class="zone">
    <section class="tile order">
      <div class="row order-h"><span class="mark xl c-spice">${item('pepper', 56)}</span><div class="col"><b class="t22">Black Pepper</b><span class="row t13 mut">Spice<span class="fig ink t18">154</span><span class="fig gain">▼ 3.1%</span></span></div></div>
      <span class="lab">Sell at</span>
      <div class="dests">${DEST.map(destTile).join('')}</div>
      <div class="o-map">${chart({ id: 'dto', w: 366, h: 232, top: 41.75, bot: 37.95, lonC: -8.4, plan: 'porto', planMarks: [0.5], pick: 'porto', rose: [58, 150, 26], seas: [{ t: 'ATLANTIC', at: [-10.9, 40.75], size: 13 }], labels: [{ k: 'lisbon', side: 'r' }, { k: 'porto', side: 'r' }, { k: 'setubal', bare: true }], fleets: [{ at: [-9.14, 38.71], n: 'Cegonha', on: true, k: 0.85, deg: 215, ox: -16, oy: 12, pl: true, px: -24, py: -13 }] })}<span class="plate r fig t13">168 mi</span></div>
      ${amount}
      <div class="cells four">${cell('Cost', '38,600')}${cell('Sells', '39,802')}${cell('Profit', '+1,194', 'gainc')}${cell('Time', '4m')}</div>
      <button class="btn big">Buy &amp; sell</button>
    </section>
  </div>`, 'b-trade')}
</div>`

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 3. MAP
// ════════════════════════════════════════════════════════════════════════════════════════════════
const pickFleet = (fl, on) =>
  `<div class="tile pf ${on ? 'on' : ''} ${fl.state !== 'idle' ? 'busy' : ''}" style="--c:${COL[fl.state]}" data-press><div class="pf-pic">${shipArt(fl.kind, fl.state, 114, 40, id())}</div>
    <div class="row"><b class="t13">${fl.n}</b><span class="sp"></span>${fl.state === 'idle' ? `<span class="t13 st">Idle</span>` : `<span class="t13 st fig">${fl.time}</span>`}</div></div>`
const riskCell = `<div class="cell riskc"><span class="t13 mut">Risk</span><span class="row">${icon('pirate', 20)}<span class="pips r">${'<i class="f" style="--c:var(--risk)"></i>'.repeat(3)}</span></span></div>`
const stance = `<div class="row stance"><span class="t13 mut">If raided</span><div class="seg grow"><span class="on" data-press>Fight</span><span data-press>Flee</span><span data-press>Pay</span></div></div>`
const mapCtl = `<div class="ctl"><button class="sq" aria-label="Closer">${icon('plus', 22)}</button><button class="sq" aria-label="Wider">${icon('minus', 22)}</button><button class="sq" aria-label="My fleets">${icon('locate', 22)}</button></div>`

const phoneMap = `
<div class="frame phone" id="phone-map">${pTop()}
 <main class="page flush">
  <div class="mapbox">${chart({
    id: 'pmap', w: 390, h: 374, top: 41.75, bot: 35.15, lonC: -8.43, plan: 'seville', pick: 'seville', danger: [-8.72, 36.74], rose: [50, 306, 24],
    seas: [{ t: 'ATLANTIC', at: [-11.35, 40.1], size: 14 }],
    own: [{ route: 'porto', t: 0.34 }],
    labels: [{ k: 'porto', side: 'r' }, { k: 'lisbon', side: 'r', dy: -4 }, { k: 'setubal', bare: true }, { k: 'seville', side: 'l', size: 15 }, { k: 'sanlucar', bare: true }, { k: 'cadiz', side: 'r', dy: 6 }, { k: 'gibraltar', bare: true }, { k: 'ceuta', bare: true }, { k: 'tangier', bare: true }],
    fleets: [
      { n: 'Gaivota', time: '2:38', route: 'porto', t: 0.34, px: 26, py: -13 },
      { n: 'Andorinha', time: '0:42', tc: '#7be0a8', at: [-6.29, 36.53], ox: -24, oy: 16, deg: 30, pl: true, px: -8, py: 20 },
      { n: 'Cegonha', on: true, at: [-9.14, 38.71], ox: -20, oy: 14, deg: 215, pl: true, px: -26, py: -13 },
    ],
  })}${mapCtl}</div>
  <section class="send">
    <div class="tile hb"><div class="hb-pic">${skyline('seville', 96, 50, 'psv', 0.48)}</div><div class="col"><span class="row">${flag('esp', 24)}<b class="t18">Seville</b></span><span class="t13 mut">Castile</span></div><span class="sp"></span><button class="sq q" aria-label="Close">${icon('close', 22)}</button></div>
    <div class="pfs">${pickFleet(FLEETS[2], true)}${pickFleet(FLEETS[0])}${pickFleet(FLEETS[1])}</div>
    <div class="cells four">${cell('Miles', '246')}${cell('Time', '6m')}${cell('Cost', `8`)}${riskCell}</div>
    ${stance}
    <button class="btn big">Send Cegonha</button>
  </section>
 </main>${pTabs('Map')}
</div>`

const pickRow = (fl, on) =>
  `<div class="tile pr ${on ? 'on' : ''} ${fl.state !== 'idle' ? 'busy' : ''}" style="--c:${COL[fl.state]}" data-press><div class="pf-pic">${shipArt(fl.kind, fl.state, 76, 48, id())}</div>
    <div class="col grow"><div class="row"><b class="t15">${fl.n}</b><span class="sp"></span>${fl.state === 'idle' ? pill('Idle', COL.idle) : `<span class="fig t15">${fl.time}</span>`}</div>
    ${fl.state === 'idle' ? `<span class="row t13 mut">${icon('crate', 16)}<span class="fig">0 / 210 t</span></span>` : `${bar(fl.pct, COL[fl.state], 'live')}`}</div></div>`
const deskMap = `
<div class="frame desk" id="desk-map">${dShell('Map', `
  <div class="mapbox">${chart({
    id: 'dmap', w: 956, h: 683, top: 41.72, bot: 35.86, lonC: -7.45, plan: 'seville', pick: 'seville', danger: [-8.72, 36.74], dangerLabel: true, rose: [150, 500, 46], scale: [40, 650],
    planMarks: [0.2, 0.45, 0.72],
    seas: [{ t: 'ATLANTIC OCEAN', at: [-11.0, 40.2], size: 18, sp: 6 }, { t: 'Gulf of Cadiz', at: [-7.75, 35.99], size: 14, sp: 2 }],
    own: [{ route: 'porto', t: 0.34 }],
    labels: [{ k: 'porto', side: 'r', size: 15 }, { k: 'lisbon', side: 'r', size: 15, dy: -6 }, { k: 'setubal', side: 'r', dy: 10 }, { k: 'seville', side: 'r', size: 18 }, { k: 'sanlucar', side: 'l', dy: 17, dx: 4 }, { k: 'cadiz', side: 'r', dy: 4 }, { k: 'malaga', side: 'r', dy: -12, dx: -6 }, { k: 'gibraltar', side: 'r', dy: -2 }, { k: 'ceuta', side: 'r', dy: 8 }],
    fleets: [
      { n: 'Gaivota', time: '2:38', route: 'porto', t: 0.34, k: 1.3, px: -34, py: -14, pl: true },
      { n: 'Andorinha', time: '0:42', tc: '#7be0a8', at: [-6.29, 36.53], ox: -30, oy: 34, deg: 30, k: 1.3, pl: true, px: -34, py: -13 },
      { n: 'Cegonha', on: true, at: [-9.14, 38.71], ox: -34, oy: 22, deg: 215, k: 1.3, pl: true, px: -34, py: -14 },
    ],
  })}${mapCtl}</div>
  <div class="zone send d">
    <section class="tile hb d"><div class="hb-pic">${skyline('seville', 366, 132, 'dsv', 1.3)}</div>
      <div class="hb-n"><span class="row">${flag('esp', 30)}<b class="t22">Seville</b><span class="t15 mut">Castile</span></span><button class="sq q" aria-label="Close">${icon('close', 22)}</button></div></section>
    <div class="sec"><b>Send</b><span class="sp"></span><span class="t13 mut">1 idle</span></div>
    <div class="prs">${pickRow(FLEETS[2], true)}${pickRow(FLEETS[0])}${pickRow(FLEETS[1])}</div>
    <div class="cells four">${cell('Miles', '246')}${cell('Time', '6m')}${cell('Cost', '8')}${riskCell}</div>
    ${stance}
    <span class="sp"></span>
    <button class="btn big">Send Cegonha</button>
  </div>`, 'b-map')}
</div>`

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 4. FLEETS
// ════════════════════════════════════════════════════════════════════════════════════════════════
const run = (fl, thick = '') => {
  const c = COL[fl.state]
  if (fl.state === 'idle')
    return `<div class="fl-run idle"><span class="mark c-spice sm">${item('pepper', 28)}</span><div class="col"><span class="row t13 mut">${flag('prt', 18)}Porto · 4m</span><b class="fig t15 gain">+1,194</b></div><span class="sp"></span><button class="btn sm">Send</button></div>`
  return `<div class="fl-run"><div class="row t13"><span class="row">${fl.state === 'sail' ? flag('prt', 18) : flag(fl.fromFl, 18)}${fl.from}</span><span class="sp"></span><b class="fig t15">${fl.time}</b><span class="sp"></span>${fl.state === 'sail' ? `<span class="row">${flag(fl.toFl, 18)}${fl.to}</span>` : `<b class="fig gain">${fl.to}</b>`}</div>${bar(fl.pct, c, `thick live ${thick}`)}</div>`
}
const meters = (fl) =>
  `<div class="fl-meters">${meter(fl.cargo[0] ? item(fl.cargo[0].k, 20) : icon('crate', 18), `${fl.used} / ${fl.hold}`, (fl.used / fl.hold) * 100, 'var(--brass)')}${meter(icon('hull', 18), `${fl.hull}%`, fl.hull, hullC(fl.hull))}${meter(icon('cask', 18), fl.food, fl.foodPct, 'var(--steel)')}${meter(icon('crew', 18), fl.crew, fl.crewPct, 'var(--steel)')}</div>`
const fleetCard = (fl) => `<article class="tile fl" style="--c:${COL[fl.state]}" data-press>
    <div class="fl-top"><div class="fl-pic">${shipArt(fl.kind, fl.state, 124, 74, id())}</div>
      <div class="col grow"><div class="row"><b class="t18">${fl.n}</b><span class="sp"></span>${pill(fl.word, COL[fl.state])}</div><span class="t13 mut">${fl.type} · ${fl.hold} t</span>
      <div class="row earn"><span class="fig t22 ${fl.share ? 'gain' : 'mut'}">${fl.perh}</span><span class="t13 mut">/ hour</span></div></div></div>
    ${run(fl)}${meters(fl)}</article>`
const counters = `<div class="counts"><span class="cnt" style="--c:var(--brass)"><b class="fig t22">1</b><span class="t13">Idle</span></span><span class="cnt" style="--c:var(--sail)"><b class="fig t22">1</b><span class="t13">Sailing</span></span><span class="cnt" style="--c:var(--gain)"><b class="fig t22">1</b><span class="t13">Selling</span></span></div>`

const phoneFleets = `
<div class="frame phone" id="phone-fleets">${pTop()}
 <main class="page">
  <div class="row">${counters}<span class="sp"></span><div class="col end">${pips(3, 4)}<span class="fig t13 mut">3 / 4</span></div></div>
  ${FLEETS.map(fleetCard).join('')}
  <div class="tile newf" data-press>${icon('plus', 22)}<b class="t15">New fleet</b><span class="sp"></span><span class="t13 mut">Trading 5</span></div>
 </main>${pTabs('Fleets')}
</div>`

const legChart = (fl, cid) =>
  fl.state === 'sail'
    ? chart({ id: cid, w: 290, h: 176, top: 41.75, bot: 37.9, lonC: -8.9, own: [{ route: 'porto', t: 0.34 }], labels: [{ k: 'lisbon', side: 'r' }, { k: 'porto', side: 'r' }], fleets: [{ route: 'porto', t: 0.34, k: 0.9 }] })
    : fl.state === 'trade'
      ? chart({ id: cid, w: 290, h: 176, top: 38.4, bot: 35.2, lonC: -6.5, labels: [{ k: 'cadiz', side: 'r', dy: 4 }, { k: 'seville', side: 'r' }, { k: 'sanlucar', bare: true }, { k: 'gibraltar', bare: true }, { k: 'ceuta', bare: true }], fleets: [{ at: [-6.29, 36.53], ox: -22, oy: 12, deg: 30, k: 0.9 }] })
      : chart({ id: cid, w: 290, h: 176, top: 41.75, bot: 37.9, lonC: -8.9, plan: 'porto', planMarks: [0.5], pick: 'porto', labels: [{ k: 'lisbon', side: 'r' }, { k: 'porto', side: 'r' }], fleets: [{ at: [-9.14, 38.71], ox: -14, oy: 10, deg: 215, k: 0.9 }] })
const fleetBoard = (fl, i) => `<article class="tile fl d" style="--c:${COL[fl.state]}" data-press>
    <div class="fl-pic">${shipArt(fl.kind, fl.state, 290, 164, id())}<span class="fl-pill">${pill(fl.word, COL[fl.state])}</span></div>
    <div class="row"><div class="col"><b class="t22">${fl.n}</b><span class="t13 mut">${fl.type} · ${fl.hold} t</span></div><span class="sp"></span><div class="col end"><span class="fig t22 ${fl.share ? 'gain' : 'mut'}">${fl.perh}</span><span class="t13 mut">/ hour</span></div></div>
    ${run(fl, 'x')}
    <div class="fl-map">${legChart(fl, `fm${i}`)}</div>
    <div class="row t13"><span class="row mut">${icon('crate', 18)}Cargo</span><span class="sp"></span><b class="fig t15">${fl.used} / ${fl.hold} t</b></div>
    ${bar((fl.used / fl.hold) * 100, 'var(--brass)', '')}
    <div class="slots">${fl.cargo.map((c) => slot(c.k, c.q)).join('')}${Array.from({ length: 5 - fl.cargo.length }, () => slot()).join('')}</div>
    <div class="row trio">${meter(icon('hull', 18), `${fl.hull}%`, fl.hull, hullC(fl.hull))}${meter(icon('cask', 18), fl.food, fl.foodPct, 'var(--steel)')}${meter(icon('crew', 18), fl.crew, fl.crewPct, 'var(--steel)')}</div>
  </article>`
const deskFleets = `
<div class="frame desk" id="desk-fleets">${dShell('Fleets', `
  ${FLEETS.map(fleetBoard).join('')}
  <div class="zone">
    ${counters}
    <section class="tile room">
      <b class="t18">Room</b>
      <div class="room-r"><div class="row">${icon('ship', 22)}<b class="t15">Fleets</b><span class="sp"></span><b class="fig t18">3 / 4</b></div>${pips(3, 4)}
        <div class="row"><span class="need">${icon('scales', 18)}Trading <b class="fig">3 / 5</b></span><span class="sp"></span><span class="row fig t15">${coin(18)}60,000</span></div></div>
      <div class="room-r"><div class="row">${icon('hull', 22)}<b class="t15">Ships each</b><span class="sp"></span><b class="fig t18">1 / 2</b></div>${pips(1, 2)}
        <div class="row"><span class="need ok">${icon('sailing', 18)}Sailing <b class="fig">1 / 1</b></span><span class="sp"></span><span class="row fig t15">${coin(18)}10,000</span></div>
        <button class="btn">Buy</button></div>
    </section>
    <section class="tile newf d" data-press><div class="nf-pic">${shipArt('chalupa', 'idle', 132, 150, id())}</div><div class="col grow"><b class="t18">New fleet</b><span class="t13 mut">Slot 4</span><button class="btn q">Build</button></div></section>
  </div>`, 'b-fleets')}
</div>`

// ── the sheet ───────────────────────────────────────────────────────────────────────────────────
const CSS = `
:root{--ink:#f2f5f9;--mut:#b4bfcd;--fnt:#93a0b0;--brass:#e9b949;--brass2:#f6cf6b;--sail:#55a8ff;--gain:#49cc8a;--risk:#f0655a;--steel:#9fb2c6;--well:#09111b;--edge:#2a3a52}
*{box-sizing:border-box;margin:0;padding:0}
html{background:#030609}
body{font-family:Inter,"Segoe UI",system-ui,-apple-system,Roboto,"Helvetica Neue",Arial,sans-serif;color:var(--ink);padding:40px;display:flex;flex-direction:column;gap:56px;align-items:flex-start;-webkit-font-smoothing:antialiased}
h1{font-size:28px;font-weight:700} .intro{font-size:15px;color:#9fb0c4;max-width:900px;line-height:1.5;margin-top:8px}
.cap{font-size:15px;color:#9fb0c4;margin-bottom:12px;font-weight:600}
.frame{position:relative;overflow:hidden;font-size:15px;line-height:1.2;background:#0a1522;background-image:radial-gradient(140% 90% at 50% -10%,#14304d 0%,#0a1522 44%,#060c14 100%);outline:1px solid #1e2c40}
.phone{width:390px;height:844px} .desk{width:1440px;height:731px}
svg{display:block;flex:none} button{font:inherit;color:inherit;cursor:pointer}
b{font-weight:700} em,i,u{font-style:normal;text-decoration:none}
.row{display:flex;align-items:center;gap:8px;min-width:0} .col{display:flex;flex-direction:column;gap:3px;min-width:0} .col.end{align-items:flex-end} .sp{flex:1} .grow{flex:1;min-width:0}
.mut{color:var(--mut)} .fnt{color:var(--fnt)} .gain{color:var(--gain)} .risk{color:var(--risk)} .brass{color:var(--brass2)} .ink{color:var(--ink)}
.fig{font-variant-numeric:tabular-nums;font-weight:700;letter-spacing:-.01em;white-space:nowrap}
.t13{font-size:13px} .t15{font-size:15px} .t18{font-size:18px} .t22{font-size:22px;letter-spacing:-.01em} .t40{font-size:40px;letter-spacing:-.03em;line-height:1} .t52{font-size:54px;letter-spacing:-.03em;line-height:1}
.lab{font-size:13px;font-weight:700;color:var(--mut)}

/* the shell */
.top{position:absolute;left:0;right:0;top:0;height:48px;display:flex;align-items:center;gap:8px;padding:0 12px;background:#0b1623;border-bottom:1px solid #22324a;z-index:3}
.dtop{position:absolute;left:84px;right:0;top:0;height:48px;display:flex;align-items:center;gap:12px;padding:0 20px 0 16px;background:#0b1623;border-bottom:1px solid #22324a;z-index:3}
.inc{display:inline-flex;align-items:baseline;height:26px;line-height:26px;padding:0 9px;border-radius:13px;background:#0f2a22;border:1px solid #1f6a4a;color:var(--gain)} .inc span{font-weight:700;color:#8fdcb6}
.purse{display:inline-flex;align-items:center;gap:6px}
.rankchip{display:inline-flex;align-items:center;gap:8px}
.tabs{position:absolute;left:0;right:0;bottom:0;height:64px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));background:#0b1623;border-top:1px solid #22324a;z-index:3}
.tab{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:13px;font-weight:700;color:var(--mut)}
.tab.on{color:var(--brass2)} .tabs .tab.on:before{content:"";position:absolute;top:-1px;left:50%;width:44px;margin-left:-22px;height:4px;border-radius:0 0 4px 4px;background:var(--brass)}
.tabs .tab.on .ic{filter:drop-shadow(0 0 8px rgba(233,185,73,.55))}
.dotn{position:absolute;top:7px;left:50%;margin-left:8px;min-width:19px;height:19px;border-radius:10px;background:var(--brass);color:#1c1303;font-size:13px;line-height:19px;text-align:center}
.rail{position:absolute;left:0;top:0;bottom:0;width:84px;background:#0b1623;border-right:1px solid #22324a;display:flex;flex-direction:column;align-items:center;padding:7px 0 10px;gap:6px;z-index:4}
.crest{display:flex;align-items:center;justify-content:center;width:84px;height:40px;margin-bottom:5px}
.rail .tab{width:68px;height:62px;border-radius:12px;border:1px solid transparent}
.rail .tab.on{background:linear-gradient(180deg,#2b2616,#1b1a14);border-color:var(--brass);box-shadow:0 3px 0 #6f4e12}
.rail .dotn{top:5px;margin-left:10px}
.page{position:absolute;left:0;right:0;top:48px;bottom:64px;padding:12px;display:flex;flex-direction:column;gap:10px;overflow:hidden}
.page.flush{padding:0;gap:0}
.board{position:absolute;left:84px;right:0;top:48px;bottom:0;padding:16px;display:grid;gap:14px}
.zone{display:flex;flex-direction:column;gap:14px;min-width:0;min-height:0}

/* the pieces: a raised tile, a sunk well, a thick bar, a brass button */
.tile{position:relative;background:linear-gradient(180deg,#1b2a3e 0%,#142031 100%);background-color:#172536;border:1px solid var(--edge);border-radius:14px;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 3px 0 #04080e,0 10px 18px rgba(0,0,0,.3)}
.tile.on{border-color:var(--brass);background:linear-gradient(180deg,#2a2a26 0%,#1a2230 100%);background-color:#22262b;box-shadow:inset 0 0 0 1px var(--brass),0 3px 0 #6f4e12,0 0 0 4px rgba(233,185,73,.13)}
.bar{position:relative;height:14px;border-radius:7px;background:var(--well);border:1px solid #22324a;box-shadow:inset 0 2px 2px rgba(0,0,0,.65);overflow:hidden;flex:none}
.bar.grow{flex:1} .bar.thin{height:8px;border-radius:4px} .bar.thick{height:18px;border-radius:9px} .bar.thick.x{height:22px;border-radius:11px}
.bar>i{position:absolute;left:0;top:0;bottom:0;border-radius:inherit;background-color:var(--c);box-shadow:inset 0 2px 0 rgba(255,255,255,.4),inset 0 -3px 0 rgba(0,0,0,.28)}
.bar.thin>i{box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}
.bar.live>i{background-image:repeating-linear-gradient(115deg,rgba(255,255,255,.2) 0 7px,transparent 7px 14px)}
.bar.live>i:after{content:"";position:absolute;right:0;top:0;bottom:0;width:4px;background:#fff;opacity:.85;border-radius:2px}
.bar>i.ghost{background-color:transparent;background-image:repeating-linear-gradient(115deg,rgba(233,185,73,.75) 0 6px,rgba(233,185,73,.25) 6px 12px);box-shadow:inset 0 0 0 1px var(--brass)}
.bar.stack>i{border-radius:0} .bar.stack>i+i{box-shadow:inset 2px 0 0 #09111b,inset 0 2px 0 rgba(255,255,255,.4),inset 0 -3px 0 rgba(0,0,0,.28)}
.bar.stack>u{position:absolute;top:0;bottom:0;border-left:2px solid #09111b;background-image:repeating-linear-gradient(115deg,rgba(233,185,73,.4) 0 3px,transparent 3px 9px)}
.btn{display:flex;align-items:center;justify-content:center;gap:8px;height:46px;padding:0 16px;border-radius:12px;border:0;font-weight:700;font-size:16px;color:#1c1303;background:linear-gradient(180deg,#f8d576,#e3ae3b);background-color:#e9b949;box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 4px 0 #8c6212,0 9px 14px rgba(0,0,0,.35);margin-bottom:4px;white-space:nowrap;flex:none}
.btn.sm{height:44px;font-size:15px;padding:0 14px} .btn.big{height:52px;font-size:18px}
.btn.o{color:var(--brass2);background:#231e10;border:1.5px solid var(--brass);box-shadow:0 3px 0 #6f4e12}
.btn.q{color:var(--ink);background:linear-gradient(180deg,#2a3b53,#1f2d41);background-color:#24344a;border:1px solid #3a4e69;box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 4px 0 #04080e}
.sq{display:flex;align-items:center;justify-content:center;width:46px;height:46px;border-radius:12px;color:var(--ink);background:linear-gradient(180deg,#2a3b53,#1f2d41);background-color:#24344a;border:1px solid #3a4e69;box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 3px 0 #04080e;flex:none}
.sq.q{background:#0e1826;background-color:#0e1826}
.pill{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 10px 0 8px;border-radius:12px;font-size:13px;font-weight:700;color:var(--c);background:#0c1622;border:1px solid var(--c);white-space:nowrap}
.pill i{width:8px;height:8px;border-radius:4px;background:var(--c)}
.chip{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 9px;border-radius:12px;background:#0c1622;border:1px solid #2a3a52;color:var(--mut);font-weight:700;white-space:nowrap}
.chip.on{color:var(--brass2);border-color:var(--brass);background:#231e10}
.badge{display:inline-flex;align-items:center;height:24px;padding:0 8px;border-radius:7px;background:#0f2a22;border:1px solid #1f6a4a;color:var(--gain);font-size:13px}
.pips{display:inline-flex;gap:4px} .pips i{width:20px;height:10px;border-radius:4px;background:var(--well);border:1px solid #22324a;box-shadow:inset 0 2px 2px rgba(0,0,0,.6)}
.pips i.f{background:var(--c);border-color:transparent;box-shadow:inset 0 2px 0 rgba(255,255,255,.4),inset 0 -2px 0 rgba(0,0,0,.25)} .pips.r i{width:12px}
.ring{position:relative;display:inline-flex;flex:none} .ring-in{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--brass2)}
.mark{display:flex;align-items:center;justify-content:center;width:46px;height:46px;border-radius:10px;border:1px solid rgba(255,255,255,.14);box-shadow:inset 0 2px 4px rgba(0,0,0,.5);flex:none}
.mark.sm{width:40px;height:40px} .mark.xl{width:72px;height:72px;border-radius:14px}
.c-spice{background:radial-gradient(circle at 50% 35%,#7d3a26,#3b1a12)} .c-raw{background:radial-gradient(circle at 50% 35%,#5c6230,#2a2f16)} .c-metal{background:radial-gradient(circle at 50% 35%,#3f5670,#1a2636)}
.c-luxury{background:radial-gradient(circle at 50% 35%,#236a72,#0e3238)} .c-textile{background:radial-gradient(circle at 50% 35%,#5f3d7c,#2a1a3c)}
.slot{position:relative;display:flex;align-items:center;justify-content:center;width:48px;height:48px;border-radius:10px;background:var(--well);border:1px solid #22324a;box-shadow:inset 0 2px 3px rgba(0,0,0,.6);flex:none}
.slot em{position:absolute;right:-4px;bottom:-5px;height:19px;padding:0 5px;border-radius:6px;background:#04080e;border:1px solid #33465f;font-size:13px;line-height:17px;color:var(--ink)}
.slot.new{border:2px dashed var(--brass);background:#231e10} .slot.new em{border-color:var(--brass);color:var(--brass2)}
.slots{display:flex;gap:10px;flex-wrap:wrap} .slots.l .slot{width:56px;height:56px}
.cell{display:flex;flex-direction:column;gap:3px;justify-content:center;padding:7px 10px;border-radius:10px;background:var(--well);border:1px solid #22324a;box-shadow:inset 0 2px 3px rgba(0,0,0,.5);min-width:0}
.cell.gainc{background:#0f2a22;border-color:#1f6a4a} .cell.gainc .fig{color:var(--gain)}
.cells{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px} .cells.four{grid-template-columns:repeat(4,minmax(0,1fr))}
.seg{display:flex;gap:4px;padding:3px;border-radius:13px;background:var(--well);border:1px solid #22324a;box-shadow:inset 0 2px 3px rgba(0,0,0,.6)}
.seg span{display:flex;align-items:center;justify-content:center;flex:1;min-width:62px;height:44px;border-radius:10px;font-weight:700;color:var(--mut)}
.seg span.on{color:var(--brass2);background:linear-gradient(180deg,#2f4059,#223147);background-color:#283950;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),inset 0 0 0 1px #4a5f7d,0 2px 0 #04080e}
.sec{display:flex;align-items:center;gap:10px;height:22px;padding:0 2px;flex:none} .sec.tall{height:52px}
.plate.r{left:auto;right:8px} .plate.tl{bottom:auto;top:8px}
.plate{position:absolute;left:8px;bottom:8px;height:24px;line-height:22px;padding:0 9px;border-radius:12px;background:#0a1420;border:1px solid #a7761c;color:var(--brass2)}
.art.chart{border-radius:10px}

/* HQ */
.hero{padding:12px 12px 11px;display:flex;flex-direction:column;gap:9px;flex:none}
.hero-fig{gap:8px;margin-top:4px;align-items:baseline} .hero-fig .coin{align-self:center}
.rank{align-items:center;gap:4px;min-height:44px}
.legend{display:flex;gap:6px 14px;flex-wrap:wrap;color:var(--mut)} .legend span{display:inline-flex;align-items:center;gap:6px} .legend b{color:var(--ink)}
.legend i{width:10px;height:10px;border-radius:3px} .legend i.o{border:2px dashed var(--brass)}
.wks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;flex:none} .wks.d{grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.wk{overflow:hidden;display:flex;flex-direction:column}
.wk-pic{border-bottom:3px solid var(--c);flex:none}
.wk-in{display:flex;flex-direction:column;gap:5px;padding:7px 8px 8px}
.wk .st{color:var(--c);font-weight:700} .wk .bar{margin-top:2px} .wk .btn{margin-top:2px}
.wk.ghost{border-style:dashed;background:#0e1826;box-shadow:none} .wk.ghost .wk-pic{height:78px;display:flex;align-items:center;justify-content:center;color:var(--fnt);border-bottom:3px dashed #2a3a52;background:#0a131e}
.move{display:flex;gap:10px;padding:8px;flex:none}
.mv-map,.f-map,.mo-map,.o-map,.fl-map,.mk-map{position:relative;flex:none;border-radius:10px;overflow:hidden;box-shadow:0 0 0 1px #2c4263}
.mv-b{display:flex;flex-direction:column;gap:8px;flex:1;min-width:0;justify-content:space-between;padding:2px 2px 0 0}
.city{overflow:hidden;flex:none} .city-pic{position:relative} .city-n{position:absolute;left:10px;top:8px;display:flex;align-items:center;gap:8px;text-shadow:0 1px 3px #000}
.blds{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));padding:6px 4px 7px} .bld{display:flex;flex-direction:column;align-items:center;gap:3px;font-weight:700;min-height:44px}
.b-hq{grid-template-columns:372px minmax(0,1fr) 356px}
.hero.d{padding:16px 18px;gap:12px;flex:none} .why{display:flex;flex-direction:column;gap:2px} .why .row{height:30px;gap:10px;color:var(--mut)} .why b{width:86px;color:var(--ink)} .why .fig{width:62px;text-align:right}
.rankt{padding:16px 18px;display:flex;flex-direction:column;gap:14px;flex:1} .rankt>.row{gap:16px}
.needs{display:flex;gap:8px;flex-wrap:wrap} .need{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 10px;border-radius:9px;background:var(--well);border:1px solid #22324a;font-size:13px;font-weight:700;color:var(--mut)} .need b{color:var(--ink)} .need.ok{border-color:#1f6a4a;background:#0f2a22;color:#8fdcb6} .need.ok b{color:var(--gain)}
.lvs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 8px;flex:1;align-content:space-evenly} .lv{position:relative;display:flex;flex-direction:column;align-items:center;gap:5px;font-weight:700;color:var(--mut)}
.lv em{position:absolute;top:44px;left:50%;margin-left:14px;min-width:22px;height:22px;border-radius:11px;background:var(--brass);color:#1c1303;font-size:13px;line-height:22px;text-align:center;box-shadow:0 2px 0 #6f4e12}
.moves{display:grid;grid-template-columns:minmax(0,1fr) 262px;gap:12px;flex:1;min-height:0} .mlist{gap:10px}
.mrow{display:flex;align-items:center;gap:12px;padding:0 14px 0 12px;flex:1}
.mopen{padding:10px;display:flex;flex-direction:column;gap:10px} .mo-figs{gap:8px} .mo-figs .cell{flex:1}
.city.d{height:250px;flex:none} .blds.d{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;padding:0} .blds.d .bld{padding:10px 0 9px;gap:4px;color:var(--mut)} .blds.d .bld b{color:var(--ink)}
.store{padding:12px 14px;display:flex;flex-direction:column;gap:10px;flex:1}

/* Trade */
.trader{display:flex;align-items:center;gap:10px;padding:6px 12px 6px 6px;flex:none} .tr-pic{border-radius:9px;overflow:hidden;flex:none;box-shadow:0 0 0 1px #2c4263}
.hold{width:128px;gap:5px} .hold .row{justify-content:flex-end;gap:6px}
.goods{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;flex:none}
.good{display:flex;flex-direction:column;gap:5px;padding:8px}
.good-top{display:flex;align-items:flex-start;justify-content:space-between} .good-n{font-size:13px;white-space:nowrap}
.good .row{justify-content:space-between}
.best{position:absolute;left:-1px;top:-1px;height:22px;line-height:22px;padding:0 9px;border-radius:13px 0 10px 0;z-index:1;background:var(--brass);color:#1c1303;font-size:13px;font-weight:700}
.fold{padding:12px;display:flex;flex-direction:column;gap:10px;border-color:var(--brass);box-shadow:inset 0 0 0 1px var(--brass),0 3px 0 #6f4e12;flex:none}
.notch{position:absolute;top:-9px;width:16px;height:16px;margin-left:-8px;transform:rotate(45deg);background:#1b2a3e;border-left:2px solid var(--brass);border-top:2px solid var(--brass)}
.dests{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px} .dest{display:flex;flex-direction:column;gap:4px;padding:8px 7px 9px;min-width:0} .dest .row{gap:5px} .dn{font-size:14px;white-space:nowrap}
.fold-mid{display:flex;gap:10px} .fold-mid .cells{flex:1}
.amt{display:flex;align-items:center;gap:10px} .amt-mid{flex:1;display:flex;flex-direction:column;gap:5px;min-width:0} .amt .chip{height:44px;border-radius:10px;padding:0 12px}
.slide{overflow:visible;height:12px} .slide em{position:absolute;right:-3px;top:-7px;width:24px;height:24px;border-radius:12px;background:linear-gradient(180deg,#f8d576,#e3ae3b);box-shadow:0 2px 0 #8c6212,0 0 0 3px #142031}
.b-trade{grid-template-columns:300px minmax(0,1fr) 396px}
.trader.d{flex-direction:column;align-items:stretch;padding:12px;gap:10px} .trio{gap:10px} .trio .meter{flex:1}
.meter{display:flex;flex-direction:column;gap:5px;min-width:0} .meter .row{gap:5px;color:var(--mut)} .meter b{color:var(--ink)}
.mk{padding:12px;display:flex;flex-direction:column;gap:9px;flex:1} .cities{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px} .city-c{height:44px;border-radius:10px;font-size:15px;color:var(--ink);background:#101b2a}
.goods.d{grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;flex:1;grid-auto-rows:minmax(0,1fr)} .good.big{padding:8px;gap:6px} .good.big .good-top{justify-content:center;flex:1;min-height:0} .good.big .mark{width:100%;height:100%} .good.big .good-n{font-size:14px}
.bins{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;flex:none} .bin{padding:12px 14px;display:flex;flex-direction:column;gap:10px}
.order{padding:14px;display:flex;flex-direction:column;gap:10px;flex:1} .order-h{gap:14px} .order-h .col{gap:6px} .order-h .t13{gap:10px}

/* Map */
.mapbox{position:relative;flex:none} .mapbox .art.chart{border-radius:0}
.ctl{position:absolute;right:10px;top:10px;display:flex;flex-direction:column;gap:8px}
.send{padding:10px 12px 0;display:flex;flex-direction:column;gap:8px}
.hb{display:flex;align-items:center;gap:10px;padding:6px 8px 6px 6px} .hb-pic{border-radius:9px;overflow:hidden;flex:none;box-shadow:0 0 0 1px #2c4263}
.pfs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px} .pf{display:flex;flex-direction:column;min-width:0;overflow:hidden} .pf .row{padding:5px 8px 6px;gap:4px} .pf-pic{border-radius:8px;overflow:hidden;flex:none} .pf .pf-pic{border-radius:0;border-bottom:3px solid var(--c)}
.pf .st,.pr .st{color:var(--c);font-weight:700} .busy{background:#0f1927;box-shadow:none;border-style:dashed}
.stance{gap:12px} .stance .seg span{min-width:0}
.riskc{background:#2a1215;border-color:#7a2f2b} .riskc .row{height:22px;color:#ff9d9d;gap:6px}
.b-map{grid-template-columns:956px minmax(0,1fr);padding:0;gap:0} .send.d{padding:16px;gap:12px;background:#0b1623;border-left:1px solid #22324a}
.hb.d{display:block;padding:0;overflow:hidden;flex:none} .hb.d .hb-pic{box-shadow:none;border-radius:0} .hb-n{display:flex;align-items:center;justify-content:space-between;padding:8px 8px 8px 12px}
.prs{display:flex;flex-direction:column;gap:8px} .pr{display:flex;align-items:center;gap:12px;padding:6px 12px 6px 6px} .pr .col{gap:7px}

/* Fleets */
.counts{display:flex;gap:8px} .cnt{display:inline-flex;align-items:center;gap:7px;height:44px;padding:0 12px 0 10px;border-radius:12px;background:#0c1622;border:1px solid var(--c);font-weight:700;color:var(--c)} .cnt b{color:var(--ink)}
.fl{padding:9px;display:flex;flex-direction:column;gap:8px;flex:none}
.fl-top{display:flex;gap:10px} .fl-pic{position:relative;border-radius:9px;overflow:hidden;flex:none;border-bottom:3px solid var(--c)} .earn{align-items:baseline;gap:5px;margin-top:auto}
.fl-run{display:flex;flex-direction:column;gap:5px;justify-content:center;min-height:46px} .fl-run.idle{flex-direction:row;align-items:center;gap:10px} .fl-run.idle .col{gap:2px}
.fl-meters{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.newf{display:flex;align-items:center;gap:10px;height:50px;padding:0 14px;border-style:dashed;background:#0e1826;box-shadow:none;color:var(--mut);flex:none}
.b-fleets{grid-template-columns:repeat(3,314px) minmax(0,1fr)}
.fl.d{padding:11px;gap:9px} .fl.d .fl-pic{border-radius:10px} .fl-pill{position:absolute;left:8px;top:8px}
.room{padding:14px;display:flex;flex-direction:column;gap:12px;flex:none} .room-r{display:flex;flex-direction:column;gap:9px;padding:11px;border-radius:12px;background:var(--well);border:1px solid #22324a} .room-r .pips i{flex:1;height:14px} .room-r .pips{display:flex}
.b-fleets .counts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))} .b-fleets .cnt{height:56px;flex-direction:column;gap:1px;justify-content:center;padding:0}
.newf.d{height:auto;padding:10px;gap:12px;align-items:stretch;flex:1} .nf-pic{border-radius:9px;overflow:hidden;opacity:.55;flex:none} .newf.d .col{gap:4px;color:var(--ink)} .newf.d .btn{margin-top:auto}
`

const boards = [
  ['HQ, the home. Phone 390 x 844', phoneHQ],
  ['HQ, the home. Desktop 1440 x 731', deskHQ],
  ['Trade: a good chosen, its row unfolded. Phone 390 x 844', phoneTrade],
  ['Trade: a good chosen, the order zone filled. Desktop 1440 x 731', deskTrade],
  ['Map: Seville chosen, Cegonha about to be sent. Phone 390 x 844', phoneMap],
  ['Map: Seville chosen, Cegonha about to be sent. Desktop 1440 x 731', deskMap],
  ['Fleets: the ships as workers. Phone 390 x 844', phoneFleets],
  ['Fleets: the ships as workers. Desktop 1440 x 731', deskFleets],
]
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>byeharu-voyage renewal: direction C, the company board</title><style>${CSS}</style></head>
<body>${DEFS}
<div><h1>Direction C: the company board</h1><p class="intro">Icon-led tiles, bars that fill, one glance. Eight artboards: HQ, Trade, Map and Fleets, each at phone 390 x 844 and desktop 1440 x 731. All art is drawn inline.</p></div>
${boards.map(([cap, b]) => `<section><p class="cap">${cap}</p>${b}</section>`).join('\n')}
</body></html>`
writeFileSync(join(OUT, 'mock.html'), html, 'utf8')
console.log('mock.html', (html.length / 1024).toFixed(0), 'KB')
