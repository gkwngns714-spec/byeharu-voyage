// render.mjs: renders every artboard of mock.html to a PNG (headless chromium, DPR 2) and asserts the laws a script can measure.
// usage (from the repo root): node .review/renewal-c-company/render.mjs <out dir>
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'

const OUT = process.argv[2]
if (!OUT) throw new Error('give the output folder')
const IDS = ['phone-hq', 'desk-hq', 'phone-trade', 'desk-trade', 'phone-map', 'desk-map', 'phone-fleets', 'desk-fleets']

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1560, height: 900 }, deviceScaleFactor: 2 })
await page.goto(pathToFileURL(join(OUT, 'mock.html')).href)
await page.waitForLoadState('load')

let bad = 0
for (const id of IDS) {
  const el = page.locator('#' + id)
  await el.screenshot({ path: join(OUT, id + '.png') })
  const r = await el.evaluate((frame) => {
    const F = frame.getBoundingClientRect()
    const out = { wide: [], small: [], short: [], cut: [], spill: [], contrast: [], counts: { nodes: 0, texts: 0, presses: 0 } }
    const name = (e) => `${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : ''} "${(e.textContent || '').trim().slice(0, 24)}"`
    const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }
    const rgb = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 } }
    const bgOf = (e) => { for (let n = e; n && n !== document.documentElement; n = n.parentElement) { const b = rgb(getComputedStyle(n).backgroundColor); if (b && b.a > 0.9) return b.c } return [10, 21, 34] }
    for (const e of frame.querySelectorAll('*')) {
      out.counts.nodes++
      const inSvg = e.namespaceURI === 'http://www.w3.org/2000/svg'
      const svgRoot = inSvg && e.tagName.toLowerCase() === 'svg' && !e.ownerSVGElement
      const R = e.getBoundingClientRect()
      const cs = getComputedStyle(e)
      // law 2 and "no element wider than its frame": every HTML box and every picture stays inside the frame's width
      if (!inSvg || svgRoot) {
        if (R.width > F.width + 0.5 || R.left < F.left - 0.5 || R.right > F.right + 0.5) out.wide.push(name(e) + ` ${Math.round(R.left - F.left)}..${Math.round(R.right - F.left)}`)
        if (!inSvg && e.scrollWidth > e.clientWidth + 1 && cs.overflowX !== 'visible') out.cut.push(name(e) + ` scroll ${e.scrollWidth} > ${e.clientWidth}`)
      }
      // text at least 13 px (SVG text is measured after the picture's own scale)
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
      if (own) {
        out.counts.texts++
        let px = parseFloat(cs.fontSize)
        if (inSvg) { const root = e.ownerSVGElement; const m = e.getScreenCTM(); px = px * Math.hypot(m.a, m.b); void root }
        if (px < 12.99) out.small.push(name(e) + ` ${px.toFixed(1)}px`)
        if (!inSvg) {
          const fg = rgb(cs.color)
          if (fg) { const a = lum(fg.c), b = lum(bgOf(e)); const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (ratio < 4.5) out.contrast.push(name(e) + ` ${ratio.toFixed(2)}`) }
          // a text box that pokes out of the tile that holds it is an overlap or a cut
          const t = e.closest('.tile,.cell,.top,.dtop,.tab,.btn,.seg')
          if (t && t !== e) { const T = t.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(e); const X = rg.getBoundingClientRect(); if (X.width && (X.left < T.left - 0.5 || X.right > T.right + 0.5 || X.top < T.top - 0.5 || X.bottom > T.bottom + 0.5)) out.spill.push(name(e) + ` out of ${t.className.split(' ').slice(0, 2).join('.')}`) }
        }
      }
      // touch targets at least 44 px
      if (e.matches('button,[data-press],a')) { out.counts.presses++; if (R.height < 43.99 || R.width < 43.99) out.short.push(name(e) + ` ${Math.round(R.width)}x${Math.round(R.height)}`) }
    }
    return out
  })
  const fails = r.wide.length + r.small.length + r.short.length + r.cut.length + r.spill.length + r.contrast.length
  bad += fails
  console.log(`${fails ? 'FAIL' : 'ok  '} ${id}  nodes ${r.counts.nodes} texts ${r.counts.texts} presses ${r.counts.presses}`)
  for (const k of ['wide', 'small', 'short', 'cut', 'spill', 'contrast']) for (const line of r[k]) console.log(`     ${k}: ${line}`)
}
await browser.close()
console.log(bad ? `${bad} failures` : 'ALL ASSERTS PASS: no element wider than its frame, no text under 13 px, no press target under 44 px, no cut or spilled text, text contrast >= 4.5')
process.exit(bad ? 1 : 0)
