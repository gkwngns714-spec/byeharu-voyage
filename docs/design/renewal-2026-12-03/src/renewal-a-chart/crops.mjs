// Look closer: clip regions of the artboards at DPR 3, into <out dir>/_crops. Not a deliverable.
// node .review/renewal-a-chart/crops.mjs <out dir> id:x,y,w,h [id:x,y,w,h ...]
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
const [OUT, ...specs] = process.argv.slice(2)
const dir = path.join(OUT, '_crops')
fs.mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1520, height: 900 }, deviceScaleFactor: 3 })
await page.goto(pathToFileURL(path.join(OUT, 'mock.html')).href)
let i = 0
for (const spec of specs) {
  const [id, box] = spec.split(':')
  const [x, y, w, h] = box.split(',').map(Number)
  const f = await page.locator('#' + id).boundingBox()
  await page.screenshot({ path: path.join(dir, `${++i}-${id}.png`), fullPage: true, clip: { x: f.x + x, y: f.y + y, width: w, height: h } })
}
await browser.close()
console.log('crops', i)
