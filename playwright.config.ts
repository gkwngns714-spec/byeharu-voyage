/// <reference types="node" />
// Node globals are granted to THIS FILE, not to the whole test project: tsconfig.test.json keeps
// `types: ["vite/client"]` so a spec is held to exactly the same rules as the source it imports.
// A config file that genuinely needs `process` asks for it here, where the need is.
import { defineConfig, devices } from '@playwright/test'

// Browser acceptance — runs against a local preview by default; point it at the deployed Pages
// site (or any build) with PLAYWRIGHT_BASE_URL. Test infrastructure only: no game code imports it.
// localhost, NOT the 127.0.0.1 literal: `vite preview` binds the IPv6 loopback [::1] only, so the
// v4 address answers 000 and Playwright SILENTLY SKIPS every browser spec — a green with a
// shrunken denominator, which is worse than a red. Cost three agents a wasted run on 2026-08-25.
const BASE = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:4173/byeharu-voyage/'

// CI's shards set PW_DIAGNOSTICS=off: no trace and no video while the suite runs. Measured on run
// 47736004565 (2026-12-07): recording both was about half of every browser test's time on a
// 4-core runner. No test reads either. A shard that goes red runs its failed tests a second time
// WITH both, for the report (.github/actions/acceptance-pool). A developer's run is unchanged.
const LEAN = process.env.PW_DIAGNOSTICS === 'off'

export default defineConfig({
  testDir: './tests',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE,
    // THE GAME SHIPS ONE SCHEME, DARK (the owner removed the light one on 2026-11-12), and reads no
    // system preference. Playwright's own default is to emulate a LIGHT system; this pins the
    // browser's own furniture (scrollbars, form controls) to the scheme the game declares.
    colorScheme: 'dark',
    // THE FIRST-RUN WELCOME HAS BEEN SEEN (src/app/WelcomeCard.tsx, 2026-11-22): every spec's fresh company would otherwise meet
    // the card over the Trade desk. tests/welcome.card.spec.ts starts without the mark.
    storageState: { cookies: [], origins: [{ origin: new URL(BASE).origin, localStorage: [{ name: 'bv:welcome-seen', value: '1' }] }] },
    screenshot: 'on',
    trace: LEAN ? 'off' : 'on',
    video: LEAN ? 'off' : 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
