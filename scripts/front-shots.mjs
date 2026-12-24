// THE FRONT PAGE'S PICTURES (src/features/front/FrontPage.tsx; the share picture index.html names).
//
// Real screens of the game, taken headless from a LOCAL build's own world (PGlite in the tab: one ship at Lisbon, no account, no other
// player), so no real company or email can be in them. Run against a preview of a build made WITHOUT .env.local:
//
//   npm run build && npx vite preview --port 4391 --strictPort
//   node scripts/front-shots.mjs http://localhost:4391/byeharu-voyage/            (all seven)
//   node scripts/front-shots.mjs http://localhost:4391/byeharu-voyage/ hq-wide    (only the files named: hq-wide, map-phone, share, ...)
//
// It refuses a cloud build (one that sends the visitor to /auth): that would be the live game. Each screen is cut twice, for a wide glass
// and for a phone, and written as WebP by the browser's own encoder (no image library is installed); the share picture is a JPEG,
// which every link preview reads.
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const base = process.argv[2]
const only = process.argv.slice(3)
const wanted = (file) => only.length === 0 || only.includes(file)
if (!base) throw new Error('usage: node scripts/front-shots.mjs <preview url>')
const out = path.resolve('public', 'front')
mkdirSync(out, { recursive: true })

const SCREENS = { hq: 'city', trade: 'command', map: 'map' }
const CUTS = [
  // HQ's page is short on a wide glass: its cut stops under its last line (FrontPage.tsx names each cut's size)
  { name: 'wide', width: 1120, height: 700, heights: { hq: 540 }, scale: 1.5 },
  { name: 'phone', width: 390, height: 600, scale: 2 },
]
const SHARE = { width: 1200, height: 630, scale: 1 }

const browser = await chromium.launch({ headless: true })

async function open(cut) {
  const context = await browser.newContext({ viewport: { width: cut.width, height: cut.height }, deviceScaleFactor: cut.scale, colorScheme: 'dark' })
  const page = await context.newPage()
  return { context, page }
}

async function settle(page, route) {
  await page.goto(new URL(route, base).href)
  const phase = await page.waitForFunction(
    () => {
      if (/\/auth$/.test(location.pathname)) return 'auth'
      const world = document.querySelector('[data-world]')?.getAttribute('data-world')
      return world === 'ready' && document.querySelectorAll('.animate-pulse').length === 0 ? 'ready' : false
    },
    undefined,
    { timeout: 300_000 },
  )
  if ((await phase.jsonValue()) === 'auth') throw new Error('this is a CLOUD build (it opened /auth): the pictures are taken from a local build only')
  // the quest line and the chart's names land a moment after the world's first read
  await page.getByText(/Quest \d/).first().waitFor({ timeout: 60_000 }).catch(() => undefined)
  await page.waitForTimeout(route === 'map' ? 6000 : 2500)
}

/** PNG bytes re-encoded by the browser (WebP or JPEG), so the repository carries no image library. */
async function encode(page, png, type, quality) {
  const b64 = await page.evaluate(
    async ([data, type, quality]) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
      canvas.getContext('2d').drawImage(bitmap, 0, 0)
      const blob = await canvas.convertToBlob({ type, quality })
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let s = ''
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
      return btoa(s)
    },
    [png.toString('base64'), type, quality],
  )
  return Buffer.from(b64, 'base64')
}

for (const cut of CUTS) {
  const screens = Object.entries(SCREENS).filter(([name]) => wanted(`${name}-${cut.name}`))
  if (screens.length === 0) continue
  const { context, page } = await open(cut)
  for (const [name, route] of screens) {
    const height = cut.heights?.[name] ?? cut.height
    await page.setViewportSize({ width: cut.width, height })
    await settle(page, route)
    const bytes = await encode(page, await page.screenshot({ type: 'png' }), 'image/webp', 0.82)
    writeFileSync(path.join(out, `${name}-${cut.name}.webp`), bytes)
    console.log(`${name}-${cut.name}.webp  ${cut.width * cut.scale}x${height * cut.scale}  ${(bytes.length / 1024).toFixed(0)} KB`)
  }
  await context.close()
}

if (wanted('share')) {
  const { context, page } = await open(SHARE)
  await settle(page, SCREENS.hq)
  const bytes = await encode(page, await page.screenshot({ type: 'png' }), 'image/jpeg', 0.86)
  writeFileSync(path.join(out, 'share.jpg'), bytes)
  console.log(`share.jpg  ${SHARE.width}x${SHARE.height}  ${(bytes.length / 1024).toFixed(0)} KB`)
  await context.close()
}

await browser.close()
