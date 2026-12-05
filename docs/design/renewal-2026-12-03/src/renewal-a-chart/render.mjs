// Renders the eight artboards of mock.html to PNG (headless chromium, DPR 2) and asserts the laws a
// still picture can prove. Run from the repo root: node .review/renewal-a-chart/render.mjs <out dir>
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const OUT = process.argv[2]
if (!OUT) throw new Error('usage: node render.mjs <out dir>')
const NAMES = { 'phone-hq': 'phone-hq', 'phone-trade': 'phone-trade', 'phone-map': 'phone-map', 'phone-fleets': 'phone-fleets', 'desk-hq': 'desk-hq', 'desk-trade': 'desk-trade', 'desk-map': 'desk-map', 'desk-fleets': 'desk-fleets' }

// ── contrast of the palette, on the darkest-to-lightest ground a panel can sit over ───────────
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const over = (top, a, under) => top.map((c, i) => c * a + under[i] * (1 - a))
const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]) }
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const LIGHTEST_GROUND = hex('#3a86c8') // the palest water band the chart paints, lighter than any land
const glass = over([6, 13, 23], 0.9, LIGHTEST_GROUND)
const grounds = {
  glass,
  cell: over([16, 29, 46], 0.78, glass),
  chosen: over([52, 40, 16], 0.92, glass),
  fold: over([40, 31, 13], 0.55, hex('#081527')),
  hero: over([79, 203, 139], 0.13, over([16, 29, 46], 0.78, glass)),
  bar: over([4, 9, 17], 0.92, LIGHTEST_GROUND),
}
const inks = { ink: '#f3f5f8', mut: '#b6c0cc', faint: '#8b97a5', gold: '#f0c877', green: '#4fcb8b', red: '#f0655a', cyan: '#8fd8ff', lamp: '#ffe9c2' }
const usedOn = { glass: ['ink', 'mut', 'gold', 'green', 'red', 'cyan', 'lamp'], cell: ['ink', 'mut', 'green', 'red'], chosen: ['ink', 'mut', 'green', 'gold'], fold: ['ink', 'mut', 'green'], hero: ['green', 'mut'], bar: ['ink', 'mut', 'faint', 'gold', 'green'] }
const fails = []
const contrast = []
for (const [g, list] of Object.entries(usedOn)) for (const k of list) {
  const r = ratio(hex(inks[k]), grounds[g])
  contrast.push(`${k}/${g} ${r.toFixed(2)}`)
  if (r < 4.5) fails.push(`contrast ${k} on ${g}: ${r.toFixed(2)}`)
}
const goldBtn = ratio(hex('#1a1204'), hex('#d6a548'))
contrast.push(`button label/gold ${goldBtn.toFixed(2)}`)
if (goldBtn < 4.5) fails.push('contrast gold button ' + goldBtn.toFixed(2))

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1520, height: 900 }, deviceScaleFactor: 2 })
await page.goto(pathToFileURL(path.join(OUT, 'mock.html')).href)
await page.evaluate(() => document.fonts.ready)

const report = await page.evaluate(() => {
  const out = {}
  for (const frame of document.querySelectorAll('.frame')) {
    const F = frame.getBoundingClientRect()
    const phone = frame.classList.contains('phone')
    const bad = []
    const notes = []
    const name = (el) => `${el.tagName.toLowerCase()}${el.className && el.className.baseVal === undefined ? '.' + String(el.className).trim().split(/\s+/).join('.') : ''} "${(el.textContent || '').trim().slice(0, 28)}"`
    const pageBox = phone ? frame.querySelector('.page').getBoundingClientRect() : F
    let texts = 0, buttons = 0, minFont = 99, minBtn = 999
    for (const el of frame.querySelectorAll('*')) {
      const svgRoot = el.closest('svg')
      const inSvg = !!svgRoot && el !== svgRoot
      const r = el.getBoundingClientRect()
      const isSvgText = inSvg && (el.tagName === 'text' || el.tagName === 'tspan')
      if (inSvg && !isSvgText) continue
      if (r.width === 0 && r.height === 0) continue
      // 1. nothing wider than, or outside, its frame
      if (isSvgText) {
        const meets = r.right > F.left && r.left < F.right && r.bottom > F.top && r.top < F.bottom
        if (meets && (r.left < F.left - 0.5 || r.right > F.right + 0.5 || r.top < F.top - 0.5 || r.bottom > F.bottom + 0.5)) bad.push('chart text cut by the frame: ' + name(el))
      } else {
        if (r.width > F.width + 0.5) bad.push('wider than the frame: ' + name(el))
        if (r.left < F.left - 0.5 || r.right > F.right + 0.5) bad.push('outside the frame sideways: ' + name(el))
        if (!phone && (r.top < F.top - 0.5 || r.bottom > F.bottom + 0.5)) bad.push('outside the frame (desktop must fit 731): ' + name(el))
        if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) bad.push(`content wider than its box (${el.scrollWidth} > ${el.clientWidth}): ` + name(el))
        const cs = getComputedStyle(el)
        if (/(auto|scroll)/.test(cs.overflowX + cs.overflowY)) bad.push('a scroll box inside the page: ' + name(el))
        if (cs.position === 'sticky') bad.push('sticky: ' + name(el))
      }
      // 2. no text under 13 px (as drawn: an svg's own scale counts)
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
      if (own) {
        let px = parseFloat(getComputedStyle(el).fontSize)
        if (svgRoot) { const vb = svgRoot.viewBox.baseVal; if (vb && vb.width) px *= svgRoot.getBoundingClientRect().width / vb.width }
        texts++
        if (px < minFont) minFont = px
        if (px < 12.99) bad.push(`text ${px.toFixed(1)}px: ` + name(el))
      }
      // 3. no control under 44 px
      if (el.matches('button,a,[role=button],input,select')) {
        buttons++
        if (r.height < minBtn) minBtn = r.height
        if (r.height < 43.99 || r.width < 43.99) bad.push(`control ${r.width.toFixed(0)}x${r.height.toFixed(0)}: ` + name(el))
        if (phone && r.top < pageBox.bottom && r.bottom > pageBox.bottom + 0.5 && el.closest('.page')) notes.push('cut by the first screen (scroll): ' + name(el))
      }
    }
    // 4. desktop panels keep clear of each other
    if (!phone) {
      const ps = [...frame.querySelectorAll('.panel,.rack,.cctl,.finder,.rail,.dbar')].map((e) => [e, e.getBoundingClientRect()])
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i][1], b = ps[j][1]
        if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) bad.push('panels overlap: ' + name(ps[i][0]) + ' / ' + name(ps[j][0]))
      }
    }
    out[frame.id] = { bad, notes, texts, buttons, minFont, minBtn: Math.round(minBtn), w: F.width, h: F.height }
  }
  return out
})

for (const [id, r] of Object.entries(report)) {
  await page.locator('#' + id).screenshot({ path: path.join(OUT, NAMES[id] + '.png') })
  console.log(`${id}: ${r.w}x${r.h} · ${r.texts} texts, smallest ${r.minFont}px · ${r.buttons} controls, shortest ${r.minBtn}px · ${r.bad.length ? 'FAIL' : 'ok'}`)
  for (const b of r.bad) { console.log('   ✗ ' + b); fails.push(id + ': ' + b) }
  for (const n of r.notes) console.log('   · ' + n)
}
console.log('contrast: ' + contrast.join(' · '))
await browser.close()
if (fails.length) { console.log(`\n${fails.length} FAILED`); process.exit(1) }
console.log('\nALL ASSERTS PASS')
