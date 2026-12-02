import type { Page } from '@playwright/test'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// THE WORLD WITHOUT THE BOUNDARY (0541's knob `seas_open_rung` at 8: every sea judged as before 0541), for a spec that proves something about legs and
// harbours beyond Europe (a far city's "Via N", a long run) and not the boundary itself (tests/seas.europeOnly.spec.ts and proof 247 prove that).
export function noBoundary(): Promise<Buffer> {
  return patchedWorldImage('no-boundary', async (pg) => {
    const r = await pg.query(`update public.world_config set value = '8'::jsonb where key = 'seas_open_rung' returning key`)
    if (r.rows.length !== 1) throw new Error('world_config has no seas_open_rung row')
  })
}

/** Serve the world without the boundary to `page` in place of the shipped image. */
export async function serveNoBoundary(page: Page): Promise<void> {
  await serveWorldImage(page, await noBoundary())
}
