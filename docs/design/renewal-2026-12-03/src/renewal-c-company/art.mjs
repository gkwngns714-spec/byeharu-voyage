// art.mjs: every drawn thing in direction C's mock (inline SVG strings). No external image, no font file.
export const f = (n) => Math.round(n * 10) / 10

// ── glyphs: the game's own line icons (paths copied from src/components/ui/icons.ts) ─────────────
const ICON = {
  fort: ['M3.5 20.5h17', 'M5 20.5V9.5h14v11', 'M5 9.5V5h2.6v2h2.2V5h4.4v2h2.2V5H19v4.5', 'M10 20.5v-3.8a2 2 0 0 1 4 0v3.8'],
  scales: ['M12 4v16', 'M8 20h8', 'M5 7.5h14', 'M5 7.5 2.6 13a2.4 2.4 0 0 0 4.8 0L5 7.5', 'M19 7.5 16.6 13a2.4 2.4 0 0 0 4.8 0L19 7.5'],
  ship: ['M3 17.5h18l-2 3.5H5l-2-3.5Z', 'M12 3v14.5', 'M12 5c3 1 5 2.5 6 4.5h-6', 'M12 8c-2 .8-3.5 1.5-4.5 3H12'],
  chart: ['M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z', 'M9 4v14', 'M15 6v14'],
  menu: ['M4.5 4.5h6v6h-6z', 'M13.5 4.5h6v6h-6z', 'M4.5 13.5h6v6h-6z', 'M13.5 13.5h6v6h-6z'],
  person: ['M12 3.8a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2Z', 'M4.8 20.2a7.2 7.2 0 0 1 14.4 0'],
  stats: ['M3.5 20.5h17', 'M6 17v-5', 'M12 17V7', 'M18 17v-8'],
  anchor: ['M12 7.5V21', 'M12 2.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z', 'M5 13H2a10 10 0 0 0 20 0h-3', 'M8.5 10.5h7'],
  crate: ['M4 8 12 4l8 4v8.5L12 20.5 4 16.5V8Z', 'M4 8l8 4 8-4', 'M12 12v8.5'],
  cask: ['M7.5 4.5h9', 'M7.5 19.5h9', 'M7.5 4.5C5.5 8 5.5 16 7.5 19.5', 'M16.5 4.5c2 3.5 2 11.5 0 15', 'M4.8 9h14.4', 'M4.8 15h14.4'],
  crew: ['M8.5 4.2a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2Z', 'M2.8 19a5.7 5.7 0 0 1 11.4 0', 'M16 5.2a2.4 2.4 0 1 1 0 4.8', 'M16.6 13.6A5.7 5.7 0 0 1 21.2 19'],
  hull: ['M2.5 9.5h19l-2.6 7.2a2 2 0 0 1-1.9 1.3H7a2 2 0 0 1-1.9-1.3L2.5 9.5Z', 'M3.9 13.4h16.2', 'M12 18v2.5'],
  compass: ['M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Z', 'm15.5 8.5-2 5-5 2 2-5 5-2Z'],
  sailing: ['M7 3.5v13', 'M7 3.5c5 1.6 8.2 5.3 8.8 10.5H7', 'M3 20c2-1.3 4-1.3 6 0s4 1.3 6 0 4-1.3 6 0'],
  banner: ['M6 21V3.5', 'M6 4.5h12l-3 4 3 4H6'],
  cutlass: ['M5 19 17 5.5c1.6 1.4 2 3.2 1.2 5L8 20.5', 'M3.5 16.5l4 4', 'M4.5 19.5 3 21'],
  mallet: ['M13.5 3.2 20.8 10.5l-3 3-7.3-7.3 3-3Z', 'M10.8 8.9 3.4 16.3a2.2 2.2 0 0 0 3.1 3.1l7.4-7.4'],
  coronet: ['M5 17 3.8 8.5l4.4 3.6L12 5.5l3.8 6.6 4.4-3.6L19 17Z', 'M5 20h14', 'M12 13.2a1 1 0 1 0 0 2a1 1 0 1 0 0-2Z'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  chevron: ['m9 5 7 7-7 7'],
  locate: ['M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z', 'M12 2.5V5', 'M12 19v2.5', 'M2.5 12H5', 'M19 12h2.5', 'M12 10.8a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Z'],
  pirate: ['M12 3.5a6 6 0 0 0-6 6c0 2 1 3.4 2.2 4.3V16h7.6v-2.2C17 12.9 18 11.5 18 9.5a6 6 0 0 0-6-6Z', 'M9.8 9.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z', 'M14.2 9.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z', 'M5 17.5 19 21', 'M19 17.5 5 21'],
  lock: ['M6 11h12v9.5H6z', 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3'],
  clock: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z', 'M12 7.5V12l3 2'],
  route: ['M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z', 'M18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z', 'M7.6 16.8c2.4-1.6 1-4.8 4.4-5.8s4.6-1.6 4.8-3.8'],
  shield: ['M12 3 19.5 6v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6L12 3Z'],
  up: ['m6 14 6-6 6 6'],
}
export const icon = (name, size = 24, extra = '') =>
  `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${ICON[name].map((d) => `<path d="${d}"/>`).join('')}</svg>`

export const use = (id, w, h = w, extra = '') => `<svg class="art" width="${w}" height="${h}" aria-hidden="true" ${extra}><use href="#${id}"/></svg>`

// ── item marks: one drawn picture per good, 48 x 48 ─────────────────────────────────────────────
const star8 = [0, 45, 90, 135, 180, 225, 270, 315]
  .map((a) => `<g transform="rotate(${a})"><path d="M0 -3.5C5.5 -8 5.5 -16 0 -20C-5.5 -16 -5.5 -8 0 -3.5Z" fill="#9a5a28" stroke="#5c3113" stroke-width="1.2"/><ellipse cx="0" cy="-11.5" rx="1.7" ry="2.6" fill="#f0c56a"/></g>`)
  .join('')
const ITEMS = {
  aniseed: `<g transform="translate(24 24)">${star8}<circle r="3.6" fill="#5c3113"/><circle r="1.4" fill="#c98a3e"/></g>`,
  pepper: `<path d="M24 6c-1 5-4 7-8 9" stroke="#6da35a" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M25 7c6-2 11 0 13 5-6 2-11 0-13-5Z" fill="#5f9a4e" stroke="#35662c" stroke-width="1"/>
    ${[[15, 21, 6.5], [27, 19, 6.5], [36, 26, 6], [20, 32, 7], [31, 34, 7], [11, 34, 5.5], [24, 42, 4.6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#2b2523" stroke="#0f0c0b" stroke-width="1.2"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.28}" fill="#8b7f78"/>`).join('')}`,
  cinnamon: `<g transform="rotate(-24 24 24)">${[[14, 0], [22, 1], [30, 0]].map(([y, dx]) => `<rect x="${5 + dx}" y="${y}" width="38" height="8" rx="4" fill="#b96a2e" stroke="#6f3a14" stroke-width="1.2"/><path d="M${9 + dx} ${y + 4}h30" stroke="#e09a56" stroke-width="1.4" stroke-linecap="round"/><circle cx="${40 + dx}" cy="${y + 4}" r="2.1" fill="none" stroke="#6f3a14" stroke-width="1.2"/>`).join('')}<rect x="21" y="11" width="6" height="30" rx="2" fill="#efe3c8" stroke="#a89a78" stroke-width="1"/></g>`,
  cork: `<path d="M6 16c2-6 8-9 15-8l16 3c5 1 6 6 4 12l-3 12c-1 5-6 7-11 6l-15-3c-6-1-9-6-7-12Z" fill="#c9a26b" stroke="#7d5c2f" stroke-width="1.3"/>
    ${[[14, 18], [22, 15], [30, 19], [18, 26], [27, 27], [35, 25], [14, 33], [24, 35], [32, 34]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="1.3" fill="#9a7645"/>`).join('')}
    <g transform="translate(30 30)"><rect x="-6" y="-9" width="14" height="18" rx="3" fill="#e2c08a" stroke="#7d5c2f" stroke-width="1.3"/><path d="M-6 -3h14M-6 3h14" stroke="#b08a52" stroke-width="1.2"/></g>`,
  iron: `${[[6, 28], [24, 28], [15, 15]].map(([x, y]) => `<path d="M${x + 3} ${y}h14l3 5v8H${x}v-8Z" fill="#6f8294" stroke="#27323d" stroke-width="1.2"/><path d="M${x + 3} ${y}h14l3 5H${x}Z" fill="#b3c2d0"/><path d="M${x} ${y + 5}h20" stroke="#27323d" stroke-width="1"/><path d="M${x + 4} ${y + 9}h8" stroke="#465666" stroke-width="1.6" stroke-linecap="round"/>`).join('')}`,
  porcelain: `<path d="M18 5h12v4c0 3 8 8 8 17 0 8-5 14-14 14S10 34 10 26c0-9 8-14 8-17Z" fill="#f4f7fb" stroke="#8fa3bd" stroke-width="1.3"/><path d="M18 9h12" stroke="#3b6fd0" stroke-width="2"/><path d="M11.5 22h25M11 30h26" stroke="#3b6fd0" stroke-width="1.6"/>
    <path d="M24 22.5c3 2 3 5 0 7-3-2-3-5 0-7Z" fill="#3b6fd0"/><circle cx="17" cy="26" r="1.5" fill="#3b6fd0"/><circle cx="31" cy="26" r="1.5" fill="#3b6fd0"/><path d="M17 40h14l1 3H16Z" fill="#c9d5e4" stroke="#8fa3bd" stroke-width="1"/>`,
  quicksilver: `<path d="M20 5h8v11c7 3 11 8 11 14 0 7-6 12-15 12S9 37 9 30c0-6 4-11 11-14Z" fill="#17324a" stroke="#9fd0e8" stroke-width="1.5"/><path d="M11 30c2-3 7-3 13-1s10 2 13-1c0 7-5 12-13 12s-13-4-13-10Z" fill="#c9d3dc"/><path d="M14 33c3 3 8 4 12 3" stroke="#f3f7fa" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <rect x="19" y="2.5" width="10" height="5" rx="1.5" fill="#c9a26b" stroke="#7d5c2f" stroke-width="1"/><circle cx="39" cy="12" r="3" fill="#dfe6ec" stroke="#7d8a96" stroke-width="1"/><circle cx="42.5" cy="19" r="1.8" fill="#dfe6ec" stroke="#7d8a96" stroke-width="1"/>`,
  rawsilk: `<path d="M12 8c8-4 18-4 24 2 4 5-2 9-8 12-7 3-13 6-9 11 4 4 12 3 17 0-4 7-16 10-23 5-6-5-2-12 6-16 6-3 11-5 8-9-3-3-10-3-15-5Z" fill="#f3e6c4" stroke="#a8946a" stroke-width="1.3"/>
    <path d="M14 9c7-2 15-1 20 3M17 34c5 3 12 2 16-1M15 22c4-3 9-4 12-7" stroke="#cdb98a" stroke-width="1.3" fill="none" stroke-linecap="round"/><ellipse cx="38" cy="28" rx="4.5" ry="6.5" transform="rotate(25 38 28)" fill="#fbf4de" stroke="#a8946a" stroke-width="1.2"/>`,
  silkcloth: `<path d="M12 12h20c6 0 10 5 10 12v14c-5-3-9 3-14 0s-8 2-12 0V20Z" fill="#c2386b" stroke="#6e1638" stroke-width="1.3"/><path d="M22 14c8 2 12 8 12 22" stroke="#ee86aa" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M16 22v14M28 24v14" stroke="#8f2550" stroke-width="1.3"/>
    <ellipse cx="12" cy="18" rx="6" ry="8" fill="#e15a8a" stroke="#6e1638" stroke-width="1.3"/><ellipse cx="12" cy="18" rx="2.2" ry="3.2" fill="#6e1638"/>`,
  wool: `${[[30, '#46678c'], [21, '#5b7fa6'], [12, '#7d9cc0']].map(([y, c]) => `<path d="M7 ${y}h30c3 0 5 2 5 5s-2 5-5 5H7Z" fill="${c}" stroke="#223850" stroke-width="1.3"/><path d="M11 ${y + 5}h22" stroke="#223850" stroke-width="1" stroke-dasharray="3 3"/>`).join('')}
    <path d="M7 12v28" stroke="#dfe8f2" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 4"/>`,
}

// ── building marks: one drawn picture per building, 48 x 48 ─────────────────────────────────────
const BUILD = {
  market: `<path d="M5 14 9 6h30l4 8Z" fill="#c0392b" stroke="#5e1a12" stroke-width="1.2"/><path d="M15 6l-2 8M24 6v8M33 6l2 8" stroke="#f3e6c4" stroke-width="5"/>
    <path d="M5 14a4.75 4.75 0 0 0 9.5 0 4.75 4.75 0 0 0 9.5 0 4.75 4.75 0 0 0 9.5 0 4.75 4.75 0 0 0 9.5 0Z" fill="#e2b45c" stroke="#5e1a12" stroke-width="1.2"/>
    <path d="M9 19v23M39 19v23" stroke="#8a5a2b" stroke-width="2.6"/><rect x="6" y="30" width="36" height="12" rx="2" fill="#8a5a2b" stroke="#3f2710" stroke-width="1.2"/><path d="M6 35h36" stroke="#3f2710" stroke-width="1"/>
    <circle cx="16" cy="27" r="3.2" fill="#e2733a"/><circle cx="22" cy="27.4" r="3" fill="#d9a441"/><circle cx="19" cy="23.6" r="2.8" fill="#c0392b"/><rect x="28" y="22" width="9" height="8" rx="1" fill="#c9a26b" stroke="#7d5c2f" stroke-width="1"/>`,
  works: `<path d="M5 42V24l10-7v7l10-7v7l10-7v25Z" fill="#4d5d6d" stroke="#1d2731" stroke-width="1.2"/><rect x="34" y="6" width="7" height="36" fill="#6f8294" stroke="#1d2731" stroke-width="1.2"/>
    <circle cx="33" cy="6" r="3.4" fill="#aab6c2" opacity=".85"/><circle cx="28" cy="3.6" r="2.4" fill="#aab6c2" opacity=".6"/>
    <rect x="9" y="29" width="7" height="7" fill="#ffb347"/><rect x="20" y="29" width="7" height="7" fill="#ffb347"/><path d="M4 42h40" stroke="#1d2731" stroke-width="2"/>
    <g transform="translate(37 34)"><circle r="6.5" fill="#e2b45c" stroke="#6f4e12" stroke-width="1.2"/><circle r="2.2" fill="#6f4e12"/>${[0, 60, 120, 180, 240, 300].map((a) => `<rect x="-1.6" y="-9" width="3.2" height="3.4" fill="#e2b45c" stroke="#6f4e12" stroke-width="1" transform="rotate(${a})"/>`).join('')}</g>`,
  port: `<path d="M12 42V8" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/><path d="M12 10 38 4" stroke="#8a5a2b" stroke-width="3.4" stroke-linecap="round"/><path d="M12 24 26 7" stroke="#6b4420" stroke-width="2.2"/>
    <path d="M35 5v16" stroke="#efe3c8" stroke-width="1.4"/><rect x="28" y="21" width="14" height="11" rx="1.5" fill="#c9a26b" stroke="#6b4420" stroke-width="1.2"/><path d="M28 26.5h14M35 21v11" stroke="#6b4420" stroke-width="1"/>
    <circle cx="12" cy="30" r="6" fill="#6b4420" stroke="#3f2710" stroke-width="1.2"/><circle cx="12" cy="30" r="2" fill="#e2b45c"/>
    <path d="M3 42h26v-4H3Z" fill="#4d5d6d" stroke="#1d2731" stroke-width="1.2"/><path d="M30 44c3-2 5-2 8 0s5 2 8 0" stroke="#55a8ff" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  inn: `<path d="M6 42V22L20 9l14 13v20Z" fill="#7b4f27" stroke="#3f2710" stroke-width="1.2"/><path d="M3 23 20 7l17 16" stroke="#c0392b" stroke-width="3.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="16" y="30" width="8" height="12" rx="4" fill="#3f2710"/><rect x="9" y="24" width="6" height="6" fill="#ffd27a"/><rect x="25" y="24" width="6" height="6" fill="#ffd27a"/>
    <path d="M34 15h10" stroke="#27323d" stroke-width="2"/><path d="M41 15v4" stroke="#27323d" stroke-width="1.4"/><rect x="36" y="19" width="10" height="11" rx="2" fill="#e2b45c" stroke="#6f4e12" stroke-width="1.2"/><path d="M39 22v5h3.4v-5Z" fill="#fbf4de" stroke="#6f4e12" stroke-width="1"/><path d="M42.4 23.2h1.6v2.6h-1.6" stroke="#6f4e12" stroke-width="1" fill="none"/>`,
  hall: `<path d="M24 3v8" stroke="#efe3c8" stroke-width="1.6"/><path d="M24 3h9l-2.4 2.5L33 8h-9Z" fill="#c0392b"/><path d="M5 20 24 9l19 11Z" fill="#dfe6ec" stroke="#5d6b7a" stroke-width="1.2"/><circle cx="24" cy="16" r="2.4" fill="#e2b45c"/>
    <rect x="6" y="20" width="36" height="3.5" fill="#c9d3dc" stroke="#5d6b7a" stroke-width="1"/>${[9, 17.5, 26, 34.5].map((x) => `<rect x="${x}" y="23.5" width="4.5" height="14" fill="#f3f7fa" stroke="#5d6b7a" stroke-width="1"/>`).join('')}
    <rect x="5" y="37.5" width="38" height="3" fill="#c9d3dc" stroke="#5d6b7a" stroke-width="1"/><rect x="3" y="40.5" width="42" height="3" fill="#aab6c2" stroke="#5d6b7a" stroke-width="1"/>`,
  report: `<path d="M5 12c6-3 12-3 19 1 7-4 13-4 19-1v27c-6-3-12-3-19 1-7-4-13-4-19-1Z" fill="#f3e6c4" stroke="#7d5c2f" stroke-width="1.3"/><path d="M24 13v27" stroke="#7d5c2f" stroke-width="1.3"/>
    <path d="M9 19c4-1.4 8-1 11 .6M9 25c4-1.4 8-1 11 .6M9 31c4-1.4 8-1 11 .6" stroke="#a8946a" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <path d="M28 30l3-4 3 3 5-8" stroke="#2f9c66" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M43 3c-5 3-8 8-9 15l3-1c3-3 5-8 6-14Z" fill="#dfe6ec" stroke="#5d6b7a" stroke-width="1"/>`,
}

// ── flags, 30 x 20 ──────────────────────────────────────────────────────────────────────────────
const FLAGS = {
  prt: `<rect width="30" height="20" fill="#f7f8fa"/><path d="M10.5 5h9v6.5c0 3-2 4.6-4.5 5.6-2.5-1-4.5-2.6-4.5-5.6Z" fill="#c8102e"/><path d="M12.3 6.6h5.4v4.9c0 1.8-1.2 2.8-2.7 3.5-1.5-.7-2.7-1.7-2.7-3.5Z" fill="#f7f8fa"/>
    <circle cx="15" cy="8.6" r=".95" fill="#1f4fb5"/><circle cx="15" cy="12.6" r=".95" fill="#1f4fb5"/><circle cx="13.4" cy="10.6" r=".95" fill="#1f4fb5"/><circle cx="16.6" cy="10.6" r=".95" fill="#1f4fb5"/><circle cx="15" cy="10.6" r=".95" fill="#1f4fb5"/>
    <path d="M11.6 4.4 12.4 2l1.3 1.4L15 1.6l1.3 1.8L17.6 2l.8 2.4Z" fill="#e2b45c"/>`,
  esp: `<rect width="30" height="20" fill="#f7f8fa"/><path d="M3 2 27 18M27 2 3 18" stroke="#c8102e" stroke-width="3"/><path d="M8 3.6l-1.6 2M14 7.4l-1.6 2M20 11.6l-1.6 2M22 3.6l1.6 2M16 7.4l1.6 2M10 11.6l1.6 2" stroke="#c8102e" stroke-width="1.6"/>`,
  eng: `<rect width="30" height="20" fill="#f7f8fa"/><path d="M15 0v20M0 10h30" stroke="#c8102e" stroke-width="4.4"/>`,
  nld: `<rect width="30" height="20" fill="#f7f8fa"/><rect width="30" height="6.7" fill="#f28c28"/><rect y="13.3" width="30" height="6.7" fill="#2f5fc4"/>`,
  mam: `<rect width="30" height="20" fill="#c8102e"/><path d="M17 5a5.4 5.4 0 1 0 0 10 4.4 4.4 0 1 1 0-10Z" fill="#f7f8fa"/>`,
  ven: `<rect width="30" height="20" fill="#9b1c2c"/><rect x="1.5" y="1.5" width="27" height="17" fill="none" stroke="#e2b45c" stroke-width="1.4"/><path d="M8 13c0-4 3-6 7-6 2 0 3-2 5-2-1 2 0 3 1 4-1 4-4 5-7 5h-6Z" fill="#e2b45c"/><path d="M10 9c1-3 4-4 7-4" stroke="#e2b45c" stroke-width="1.4" fill="none"/>`,
}
export const flag = (k, w = 24) => `<svg class="flag" width="${w}" height="${f((w * 2) / 3)}" viewBox="0 0 30 20" aria-hidden="true"><use href="#fl-${k}"/></svg>`

export const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <radialGradient id="gCoin" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#ffe59a"/><stop offset=".55" stop-color="#eebb45"/><stop offset="1" stop-color="#c88f22"/></radialGradient>
  <symbol id="coin" viewBox="0 0 24 24"><circle cx="12" cy="13" r="10.4" fill="#8c6212"/><circle cx="12" cy="11.4" r="10.4" fill="url(#gCoin)"/><circle cx="12" cy="11.4" r="7" fill="none" stroke="#a8741a" stroke-width="1.3"/><path d="M12 6.6v9.6M7.6 11.4h8.8" stroke="#a8741a" stroke-width="2.4" stroke-linecap="round"/></symbol>
  ${Object.entries(ITEMS).map(([k, v]) => `<symbol id="it-${k}" viewBox="0 0 48 48">${v}</symbol>`).join('\n')}
  ${Object.entries(BUILD).map(([k, v]) => `<symbol id="bd-${k}" viewBox="0 0 48 48">${v}</symbol>`).join('\n')}
  ${Object.entries(FLAGS).map(([k, v]) => `<symbol id="fl-${k}" viewBox="0 0 30 20"><clipPath id="flc-${k}"><rect width="30" height="20" rx="2.5"/></clipPath><g clip-path="url(#flc-${k})">${v}</g><rect x=".5" y=".5" width="29" height="19" rx="2.5" fill="none" stroke="#05090f" stroke-opacity=".55"/></symbol>`).join('\n')}
  <symbol id="crest" viewBox="0 0 40 44"><path d="M4 3h32v19c0 10-7 16-16 20C11 38 4 32 4 22Z" fill="#f3e6c4" stroke="#a7761c" stroke-width="2.5"/><path d="M17.6 9h4.8l-1 8.4 9-1.6v6.4l-9-1.6 1 10.4h-4.8l1-10.4-9 1.6v-6.4l9 1.6Z" fill="#c0392b"/></symbol>
  <symbol id="hulltop" viewBox="-18 -9 36 18"><path d="M-15 0-9-6.5H7L16 0 7 6.5H-9Z" fill="#f1c255" stroke="#3a2807" stroke-width="1.6" stroke-linejoin="round"/><path d="M-8 -3.2H5L10 0 5 3.2H-8Z" fill="#a8741a"/><path d="M0 -8.5V8.5" stroke="#fff3d0" stroke-width="2.2" stroke-linecap="round"/></symbol>
</defs></svg>`
export const coin = (s = 18) => `<svg class="art coin" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><use href="#coin"/></svg>`
export const item = (k, s = 40) => `<svg class="art" width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true"><use href="#it-${k}"/></svg>`
export const build = (k, s = 44) => `<svg class="art" width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true"><use href="#bd-${k}"/></svg>`

// ── a ship, seen from the side: the worker's picture ────────────────────────────────────────────
const rnd = (seed) => {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647), (s - 1) / 2147483646)
}
const CANVAS = '#efe3c8'
const CANVAS_D = '#cbbb96'
const WOOD = '#8a5a2b'
const WOOD_D = '#54341a'
const TRIM = '#e9b949'
const cross = (x, y, s) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-1.4-6h2.8l-.6 4.6L6-2.4v4.8L.8 1.4 1.4 6h-2.8l.6-4.6L-6 2.4v-4.8l5.2 1Z" fill="#c0392b"/></g>`
const SHIPS = {
  chalupa: {
    hull: 'M28 58H46L48 64H112L131 55C130 68 120 80 104 80H50C38 80 30 71 28 58Z',
    rail: 'M28 58H46L48 64H112L131 55',
    extra: '<rect x="32.5" y="62" width="4" height="4" fill="#ffe9c2"/><rect x="39.5" y="62" width="4" height="4" fill="#ffe9c2"/>',
    masts: [[86, 64, 11], [50, 58, 25]],
    set: `<path d="M62 48 112 10Q117 40 102 60 82 58 62 48Z" fill="${CANVAS}" stroke="#8d7d5c" stroke-width="1"/><path d="M78 36Q94 44 106 34M70 42Q88 52 104 47" stroke="${CANVAS_D}" stroke-width="1" fill="none"/>${cross(95, 38, 1.5)}
      <path d="M36 46 64 22Q67 42 58 55 46 53 36 46Z" fill="${CANVAS}" stroke="#8d7d5c" stroke-width="1"/><path d="M62 48 112 10M36 46 64 22" stroke="${WOOD_D}" stroke-width="2.2" stroke-linecap="round"/>`,
    furl: `<path d="M64 40 110 22M38 42 62 30" stroke="${CANVAS}" stroke-width="4.6" stroke-linecap="round"/><path d="M64 40 110 22M38 42 62 30" stroke="${WOOD_D}" stroke-width="1.6" stroke-linecap="round"/>`,
  },
  hoy: {
    hull: 'M34 62H122C122 74 114 80 102 80H54C43 80 34 74 34 62Z',
    rail: 'M34 62H122',
    extra: `<path d="M120 62 142 54" stroke="${WOOD_D}" stroke-width="2.4" stroke-linecap="round"/><rect x="38" y="53" width="15" height="9" rx="1.5" fill="${WOOD}" stroke="${WOOD_D}" stroke-width="1.2"/><rect x="42" y="56" width="4" height="3.4" fill="#ffe9c2"/><ellipse cx="80" cy="71" rx="9" ry="4.4" fill="${WOOD_D}"/>`,
    masts: [[76, 62, 9]],
    set: `<path d="M79 22 108 13 113 58 79 59Z" fill="${CANVAS}" stroke="#8d7d5c" stroke-width="1"/><path d="M79 34 110 30M79 46 112 44" stroke="${CANVAS_D}" stroke-width="1" fill="none"/>${cross(95, 38, 1.4)}
      <path d="M78 12 141 54 116 57Z" fill="${CANVAS}" stroke="#8d7d5c" stroke-width="1"/><path d="M76 59H114M77 23 108 13" stroke="${WOOD_D}" stroke-width="2.2" stroke-linecap="round"/>`,
    furl: `<path d="M77 10 141 54" stroke="${WOOD_D}" stroke-width="1"/><path d="M77 56H114" stroke="${CANVAS}" stroke-width="5" stroke-linecap="round"/><path d="M76 59H116M77 52 110 50" stroke="${WOOD_D}" stroke-width="1.8" stroke-linecap="round"/>`,
  },
  crayer: {
    hull: 'M28 60H44L46 64H110L112 58H131C129 70 120 80 104 80H52C40 80 30 72 28 60Z',
    rail: 'M28 60H44L46 64H110L112 58H131',
    extra: '<rect x="32" y="64" width="4" height="4" fill="#ffe9c2"/><rect x="118" y="62" width="4" height="4" fill="#ffe9c2"/>',
    masts: [[66, 64, 11], [100, 64, 19]],
    set: `<path d="M46 22H86Q91 38 86 54H46Q51 38 46 22Z" fill="${CANVAS}" stroke="#8d7d5c" stroke-width="1"/><path d="M56 23Q60 38 56 53M76 23Q80 38 76 53" stroke="${CANVAS_D}" stroke-width="1" fill="none"/>${cross(66, 38, 1.5)}
      <path d="M88 28H114Q118 41 114 54H88Q92 41 88 28Z" fill="${CANVAS}" stroke="#8d7d5c" stroke-width="1"/><path d="M44 22H88M86 28H116" stroke="${WOOD_D}" stroke-width="2.2" stroke-linecap="round"/>`,
    furl: `<path d="M46 25H86M88 31H114" stroke="${CANVAS}" stroke-width="5" stroke-linecap="round"/><path d="M44 22H88M86 28H116" stroke="${WOOD_D}" stroke-width="2" stroke-linecap="round"/>`,
  },
}
/** kind: chalupa | hoy | crayer. state: sail | idle | trade. */
export function shipArt(kind, state, w, h, id) {
  const S = SHIPS[kind]
  const sky = { sail: ['#0a1830', '#1d4c80'], idle: ['#0d1524', '#3f3550'], trade: ['#131829', '#6b452b'] }[state]
  const sea = { sail: ['#1b5c98', '#0a2545'], idle: ['#18324f', '#0a1829'], trade: ['#22384f', '#0b1a2c'] }[state]
  const r = rnd(kind.length * 31 + state.length * 7)
  const stars = Array.from({ length: 14 }, () => `<circle cx="${f(r() * 160)}" cy="${f(r() * 44 + 4)}" r="${f(0.5 + r() * 0.7)}" fill="#dfe9f5" opacity="${f(0.35 + r() * 0.5)}"/>`).join('')
  const scallop = (y, amp, step, off) => {
    let d = `M${-step + off} ${y}`
    for (let x = -step + off; x < 170; x += step) d += `q${step / 2} ${-amp} ${step} 0`
    return d + 'V100H-10Z'
  }
  const sailing = state === 'sail'
  const quay =
    state === 'sail'
      ? `<path d="M0 62 C14 56 26 60 38 57 50 54 58 60 70 61H0Z" fill="#0b1e36" opacity=".9"/>`
      : `<path d="M150 34v30" stroke="#232c38" stroke-width="2"/><circle cx="150" cy="32" r="13" fill="#ffcf7a" opacity=".16"/><circle cx="150" cy="32" r="6.5" fill="#ffcf7a" opacity=".3"/><circle cx="150" cy="32" r="2.6" fill="#ffe9c2"/>
         <path d="M134 64h30v40h-30Z" fill="#1c232e"/><path d="M134 64h30" stroke="#3a4656" stroke-width="2"/><path d="M138 64v-5h4v5" fill="#2d3846"/>
         ${state === 'trade' ? `<rect x="143" y="52" width="11" height="11" fill="#b8843f" stroke="#54341a" stroke-width="1.2"/><path d="M143 57.5h11M148.5 52v11" stroke="#54341a" stroke-width="1"/><rect x="152" y="43" width="9" height="9" fill="#c9a26b" stroke="#54341a" stroke-width="1.2"/><path d="M122 62 135 64" stroke="${WOOD}" stroke-width="2.4"/>` : ''}`
  const deck = state === 'trade' ? `<rect x="92" y="57" width="8" height="7" fill="#c9a26b" stroke="${WOOD_D}" stroke-width="1"/><rect x="100" y="59" width="6" height="5" fill="#b8843f" stroke="${WOOD_D}" stroke-width="1"/>` : ''
  const ship = `<g ${sailing ? 'transform="rotate(-2.5 80 72)"' : ''}>
      ${S.masts.map(([x, y0, y1]) => `<path d="M${x} ${y0}V${y1}" stroke="${WOOD_D}" stroke-width="2.6" stroke-linecap="round"/>`).join('')}
      <path d="M${S.masts[0][0]} ${S.masts[0][2]}l13 3.4-13 3.4Z" fill="#c0392b"/>
      ${sailing ? S.set : S.furl}
      <path d="${S.hull}" fill="${WOOD}" stroke="#2a180a" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M32 70H124" stroke="${WOOD_D}" stroke-width="2.4"/><path d="${S.rail}" stroke="${TRIM}" stroke-width="2" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
      ${S.extra}${deck}
      ${state === 'idle' ? `<path d="M126 60 133 84" stroke="#aab6c2" stroke-width="1" stroke-dasharray="2 2"/>` : ''}
    </g>`
  const wake = sailing
    ? `<path d="M30 78C20 76 10 78 0 76M34 82C22 81 12 84 2 82" stroke="#dff0ff" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".8"/><path d="M128 74q7-7 12-1-6-1-8 4Z" fill="#dff0ff" opacity=".9"/>`
    : ''
  return `<svg class="art" width="${w}" height="${h}" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="${id}k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>
    <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sea[0]}"/><stop offset="1" stop-color="${sea[1]}"/></linearGradient></defs>
    <rect width="160" height="100" fill="url(#${id}k)"/>${stars}
    <circle cx="${state === 'sail' ? 134 : 22}" cy="20" r="7" fill="#f3ecd2" opacity=".9"/><circle cx="${state === 'sail' ? 137 : 25}" cy="18" r="6" fill="${sky[0]}" opacity=".85"/>
    <path d="${scallop(66, 2.2, 14, 3)}" fill="url(#${id}s)" opacity=".75"/>${quay}${ship}${wake}
    <path d="${scallop(76, 3, 16, 0)}" fill="url(#${id}s)"/><path d="${scallop(86, 2.6, 20, 7)}" fill="${sea[1]}" opacity=".7"/>
    ${state === 'trade' ? `<path d="M132 78h20M136 84h12" stroke="#ffcf7a" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>` : ''}
  </svg>`
}

// ── a city across the water at dusk ─────────────────────────────────────────────────────────────
/** city: lisbon | seville. Drawn in a 360-wide unit space, scaled to w; building heights times `s`. */
export function skyline(city, w, h, id, s = 1) {
  const G = Math.round(h * 0.7) // the quay
  const X = (x) => f((x * w) / 360)
  const Y = (u) => f(G - u * s)
  const boxp = (x, bw, bh) => `M${X(x)} ${G}V${Y(bh)}H${X(x + bw)}V${G}Z`
  const gable = (x, bw, bh, roof) => `M${X(x)} ${G}V${Y(bh)}L${X(x + bw / 2)} ${Y(bh + roof)}L${X(x + bw)} ${Y(bh)}V${G}Z`
  const cren = (x, bw, bh, n = 3) => {
    let d = `M${X(x)} ${G}V${Y(bh)}`
    const step = bw / (2 * n - 1)
    for (let i = 0; i < n; i++) d += `H${X(x + step * (2 * i + 1))}${i < n - 1 ? `V${Y(bh - 2.4)}H${X(x + step * (2 * i + 2))}V${Y(bh)}` : ''}`
    return d + `V${G}Z`
  }
  const win = []
  const lit = (x, u, ww = 1.6, hh = 2.4) => win.push(`<rect x="${X(x)}" y="${Y(u)}" width="${f((ww * w) / 360)}" height="${f(hh * s)}" fill="#ffd98a"/>`)
  const r = rnd(city.length * 97)
  let far = ''
  let near = ''
  let extra = ''
  if (city === 'lisbon') {
    far = `<path d="M${X(96)} ${G}C${X(140)} ${Y(14)} ${X(190)} ${Y(40)} ${X(250)} ${Y(42)}S${X(330)} ${Y(20)} ${X(360)} ${Y(16)}V${G}Z"/>` +
      // the castle on its hill
      `<path d="${cren(214, 70, 46, 6)}${cren(206, 14, 54, 2)}${cren(246, 12, 58, 2)}${cren(278, 14, 53, 2)}"/>`
    extra += `<path d="M${X(252)} ${Y(58)}V${Y(70)}" stroke="#0a0f17" stroke-width="1.2"/><path d="M${X(252)} ${Y(70)}h${f((9 * w) / 360)}l-2 ${f(2.2 * s)} 2 ${f(2.2 * s)}h-${f((9 * w) / 360)}Z" fill="#c0392b"/>`
    // Belem tower, out in the water
    near += `${cren(10, 34, 13, 5)}${cren(22, 20, 34, 4)}${boxp(26, 12, 42)}M${X(26)} ${Y(42)}L${X(32)} ${Y(50)}L${X(38)} ${Y(42)}Z`
    near += `M${X(20)} ${Y(34)}a${f((3 * w) / 360)} ${f(3 * s)} 0 0 1 ${f((6 * w) / 360)} 0ZM${X(38)} ${Y(34)}a${f((3 * w) / 360)} ${f(3 * s)} 0 0 1 ${f((6 * w) / 360)} 0Z`
    lit(30, 30); lit(34, 22); lit(16, 8)
    // the quay houses
    let x = 62
    while (x < 352) {
      const bw = 12 + Math.floor(r() * 12)
      const bh = 13 + Math.floor(r() * 12)
      if (x > 146 && x < 198) { x += bw; continue }
      near += r() > 0.35 ? gable(x, bw, bh, 5 + r() * 4) : boxp(x, bw, bh + 3)
      for (let k = 0; k < 2; k++) if (r() > 0.3) lit(x + 3 + r() * (bw - 7), 5 + r() * (bh - 7))
      x += bw + (r() > 0.7 ? 3 : 0)
    }
    // the cathedral: two towers and a rose window
    near += `${cren(148, 14, 38, 3)}${cren(182, 14, 38, 3)}${gable(160, 24, 26, 9)}`
    extra += `<circle cx="${X(172)}" cy="${Y(22)}" r="${f(3.2 * s)}" fill="#ffd98a"/><circle cx="${X(172)}" cy="${Y(22)}" r="${f(3.2 * s)}" fill="none" stroke="#0a0f17" stroke-width="1"/>`
    lit(154, 28, 1.6, 4); lit(188, 28, 1.6, 4)
  } else {
    far = `<path d="M0 ${G}V${Y(10)}C${X(80)} ${Y(16)} ${X(150)} ${Y(8)} ${X(230)} ${Y(14)}S${X(330)} ${Y(9)} ${X(360)} ${Y(12)}V${G}Z"/>`
    // the cathedral and its pinnacles, the Giralda beside it
    near += boxp(214, 96, 26)
    for (let x = 216; x < 308; x += 9) near += `M${X(x)} ${Y(26)}L${X(x + 2)} ${Y(36)}L${X(x + 4)} ${Y(26)}Z`
    near += gable(250, 30, 30, 8)
    near += `${boxp(190, 16, 56)}${boxp(192, 12, 66)}${boxp(194.5, 7, 74)}M${X(194.5)} ${Y(74)}L${X(198)} ${Y(84)}L${X(201.5)} ${Y(74)}Z`
    lit(196, 60, 1.6, 4); lit(196, 46, 1.6, 3); lit(196, 34, 1.6, 3); lit(240, 12, 2, 5); lit(262, 14, 2.4, 6); lit(290, 12, 2, 5)
    // the Torre del Oro at the river
    near += `${cren(52, 26, 26, 5)}${boxp(58, 14, 36)}M${X(61)} ${Y(36)}a${f((4 * w) / 360)} ${f(5 * s)} 0 0 1 ${f((8 * w) / 360)} 0Z`
    lit(63, 16, 2.2, 4); lit(64, 30)
    let x = 88
    while (x < 186) {
      const bw = 12 + Math.floor(r() * 10)
      const bh = 11 + Math.floor(r() * 9)
      near += r() > 0.5 ? gable(x, bw, bh, 4 + r() * 3) : boxp(x, bw, bh + 2)
      if (r() > 0.3) lit(x + 3 + r() * (bw - 7), 4 + r() * (bh - 6))
      x += bw
    }
    x = 312
    while (x < 356) { const bw = 12 + Math.floor(r() * 8); near += gable(x, bw, 12 + r() * 6, 5); lit(x + 4, 6); x += bw }
    for (const px of [8, 26, 40, 330]) {
      extra += `<path d="M${X(px)} ${G}C${X(px - 1)} ${Y(8)} ${X(px + 1)} ${Y(14)} ${X(px)} ${Y(20)}" stroke="#0a0f17" stroke-width="${f(1.6 * s)}" fill="none"/>` +
        [-150, -115, -65, -30, -90].map((a) => `<path d="M${X(px)} ${Y(20)}q${f(Math.cos((a * Math.PI) / 180) * 5 * s)} ${f(Math.sin((a * Math.PI) / 180) * 7 * s)} ${f(Math.cos((a * Math.PI) / 180) * 9 * s)} ${f(Math.sin((a * Math.PI) / 180) * 3 * s + 2 * s)}" stroke="#0a0f17" stroke-width="${f(1.5 * s)}" fill="none" stroke-linecap="round"/>`).join('')
    }
  }
  // ships moored at the quay
  const boat = (bx, sc) =>
    `<g transform="translate(${X(bx)} ${G + 3 * s}) scale(${f(sc * s)})"><path d="M-12 -4H12L8 2H-9Z" fill="#06090e"/><path d="M0 -4V-26M-6 -4V-18" stroke="#06090e" stroke-width="1.3"/><path d="M-9 -12 6 -24M-11 -9-1 -16" stroke="#06090e" stroke-width="1.2"/></g>`
  const boats = city === 'lisbon' ? boat(84, 1) + boat(118, 0.8) + boat(300, 1.1) : boat(120, 0.9) + boat(160, 0.7)
  const stars = Array.from({ length: Math.round(w / 12) }, () => `<circle cx="${f(r() * w)}" cy="${f(r() * G * 0.6)}" r="${f(0.5 + r() * 0.6)}" fill="#dfe9f5" opacity="${f(0.3 + r() * 0.5)}"/>`).join('')
  const ripples = Array.from({ length: Math.round(w / 26) }, () => {
    const x = r() * w
    const y = G + 4 + r() * (h - G - 6)
    return `<path d="M${f(x)} ${f(y)}h${f(8 + r() * 16)}" stroke="#ffcf7a" stroke-width="1.2" stroke-linecap="round" opacity="${f(0.2 + r() * 0.35)}"/>`
  }).join('')
  return `<svg class="art" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
    <defs><linearGradient id="${id}k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1424"/><stop offset=".55" stop-color="#1b2944"/><stop offset=".86" stop-color="#6d4a3c"/><stop offset="1" stop-color="#e09a4a"/></linearGradient>
    <linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a36"/><stop offset=".25" stop-color="#1d3654"/><stop offset="1" stop-color="#0a1626"/></linearGradient></defs>
    <rect width="${w}" height="${G}" fill="url(#${id}k)"/>${stars}
    <circle cx="${f(w * 0.86)}" cy="${f(G * 0.26)}" r="${f(6 * Math.max(1, s * 0.8))}" fill="#f6efd6"/><circle cx="${f(w * 0.86)}" cy="${f(G * 0.26)}" r="${f(15 * Math.max(1, s * 0.8))}" fill="#f6efd6" opacity=".1"/>
    <g fill="#27334a">${far}</g><path fill="#0a0f17" d="${near}"/>${extra}${win.join('')}
    <rect y="${G}" width="${w}" height="${h - G}" fill="url(#${id}w)"/><path d="M0 ${G}H${w}" stroke="#e9b949" stroke-width="1.4" opacity=".8"/>${boats}${ripples}
  </svg>`
}

export const crest = (s = 34) => `<svg class="art" width="${s}" height="${f(s * 1.1)}" viewBox="0 0 40 44" aria-hidden="true"><use href="#crest"/></svg>`
