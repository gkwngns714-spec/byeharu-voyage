/// <reference types="node" />
// THE FRONT PAGE'S PICTURES (tests/frontShots.take.ts) — not a spec, a camera.
//
// Its own config so the camera is never a test: playwright.config.ts's default testMatch does not match tests/frontShots.take.ts, so
// `playwright test --list` (the verdict's denominator) never counts it and no CI shard runs it. Run by hand against a preview of a
// build made WITHOUT .env.local (the file's header says how).
import { defineConfig } from '@playwright/test'
import base from './playwright.config'

export default defineConfig({
  ...base,
  testMatch: 'frontShots.take.ts',
  workers: 1,
  reporter: [['list']],
  use: { ...base.use, screenshot: 'off', trace: 'off', video: 'off' },
})
