import { useState } from 'react'
import { togglePaperFold } from '../../components/ui'

// WHICH ITEM'S PAPER STANDS (renewal 2026-12-03): a Codex face keeps its ONE open paper by the item's code, never by the row read
// (a re-read hands out new rows; an open paper survives it). `press` is the row's press: it opens the item's paper, or (pressed
// while it stands) takes the history step back, which closes it. `close` is what Back and Escape call. One authority for the four
// faces that open a paper (Goods, Ships, Captains, Seas).
export function usePaperOpen() {
  const [openId, setOpenId] = useState<string | null>(null)
  return {
    openId,
    isOpen: (id: string) => openId === id,
    press: (id: string) => togglePaperFold(openId === id, () => setOpenId(id)),
    close: () => setOpenId(null),
  }
}
