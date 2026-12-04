import { expect, type Page } from '@playwright/test'

// HQ'S MOVES, WHERE THEY STAND NOW (2026-12-03, HQ is a place: docs/design/renewal-2026-12-03/b-port.md). The board's first move is HQ's
// ONE paper (`hq-best`), its next few rows under the rank, and EVERY move as a card (`hq-moves` > `hq-move`, each with its harbour's
// number, its needs and its press) is More's fold, in place under the paper. A spec that reads or presses a card opens More first.

/** Open More (every move the board serves, folded in place), once; idempotent. */
export async function openMoves(page: Page): Promise<void> {
  const all = page.getByTestId('hq-moves-all')
  if (await all.isVisible()) return
  const more = page.getByTestId('hq-moves-more')
  await expect(more, 'the board serves no move to open').toBeEnabled({ timeout: 180_000 })
  await more.click()
  await expect(all).toBeVisible({ timeout: 60_000 })
}
