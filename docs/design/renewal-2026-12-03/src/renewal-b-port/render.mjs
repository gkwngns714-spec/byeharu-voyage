// Renders every artboard of mock.html to PNG (headless, DPR 2) and asserts the laws a still can show.
// usage (from the repo root): node .review/renewal-b-port/render.mjs <dir holding mock.html>
import { chromium } from 'playwright'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const DIR = process.argv[2]
if (!DIR) throw new Error('usage: render.mjs <dir>')
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1560, height: 900 }, deviceScaleFactor: 2 })
await page.goto(pathToFileURL(path.join(DIR, 'mock.html')).href)
await page.waitForLoadState('load')

const ids = ['phone-hq', 'phone-trade', 'phone-map', 'phone-fleets', 'desk-hq', 'desk-trade', 'desk-map', 'desk-fleets']
let bad = 0
for (const id of ids) {
  const el = page.locator('#' + id)
  await el.screenshot({ path: path.join(DIR, id + '.png') })
  const r = await el.evaluate((board) => {
    const B = board.getBoundingClientRect()
    const out = { size: [B.width, B.height], wide: [], small: [], low: [], clipped: [], texts: 0, buttons: 0 }
    const name = (e) => `${e.tagName.toLowerCase()}.${String(e.className.baseVal ?? e.className).split(' ').join('.')} "${(e.textContent || '').trim().slice(0, 24)}"`
    for (const e of board.querySelectorAll('*')) {
      if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') continue // the inside of a drawing is clipped by its own frame
      const b = e.getBoundingClientRect()
      if (!b.width || !b.height) continue
      // 1. nothing wider than the frame, nothing hanging out of it sideways
      if (b.width > B.width + 0.5 || b.left < B.left - 0.5 || b.right > B.right + 0.5) out.wide.push(name(e) + ` ${Math.round(b.left - B.left)}..${Math.round(b.right - B.left)}`)
      // 2. no text under 13 px
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
      if (own) {
        out.texts++
        const fs = parseFloat(getComputedStyle(e).fontSize)
        if (fs < 13) out.small.push(name(e) + ' ' + fs)
        // text cut by its own box
        if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') out.clipped.push(name(e))
      }
      // 3. no button under 44 px tall
      if (e.matches('button,a[href],[role=button]')) {
        out.buttons++
        if (b.height < 43.5) out.low.push(name(e) + ' ' + b.height)
      }
    }
    // no scroll box inside the page
    out.scrollers = [...board.querySelectorAll('*')].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY + getComputedStyle(e).overflowX)).length
    return out
  })
  const want = id.startsWith('phone') ? [390, 844] : [1440, 731]
  const ok = r.size[0] === want[0] && r.size[1] === want[1] && !r.wide.length && !r.small.length && !r.low.length && !r.clipped.length && !r.scrollers
  if (!ok) bad++
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${r.size.join('x')} · ${r.texts} texts >= 13px · ${r.buttons} buttons >= 44px · wide ${r.wide.length} · small ${r.small.length} · low ${r.low.length} · clipped ${r.clipped.length} · scroll boxes ${r.scrollers}`)
  for (const k of ['wide', 'small', 'low', 'clipped']) for (const x of r[k]) console.log(`   ${k}: ${x}`)
}
await browser.close()
if (bad) {
  console.log(`${bad} artboard(s) failed`)
  process.exit(1)
}
console.log('all 8 artboards pass')
