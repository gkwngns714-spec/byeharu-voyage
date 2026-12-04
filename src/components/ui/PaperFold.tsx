import type { ReactNode } from 'react'
import { InFold } from './Fold'
import { Paper } from './Paper'
import { useBackLayer } from './useBackLayer'

// THE PAPER, UNFOLDED IN PLACE (renewal 2026-12-03, b-port.md "Where things open": "a row unfolds in place into its paper";
// "every fold puts one entry in the browser history: Back closes the last thing opened; pressing the open thing again closes it").
//
// What a pressed row of a record screen opens: ITS ONE PAPER, in the page, right under the row (a whole line of the list's grid),
// in place of the docked sheet that covered the tab bar. One per screen at a time: the caller keeps one open id.
//   · it is a back layer (`useBackLayer`): the browser's back and Escape close it, and so does the row pressed again (`close`);
//   · it scrolls nothing when it opens, and gives the page's scroll back when it closes (`InFold`, the fold's own law);
//   · the row above it is lit by the row itself (`Row folds`), so nothing here reaches for the DOM.
// The slots are the Paper's own (Paper.tsx): lead · name · trailing, a chart, the body, the foot.

export function PaperFold({
  onClose,
  children,
  className = '',
  ...paper
}: {
  /** Called when the fold is closed by Back or Escape: the caller forgets its open id. */
  onClose: () => void
  name?: ReactNode
  lead?: ReactNode
  trailing?: ReactNode
  chart?: ReactNode
  foot?: ReactNode
  children?: ReactNode
  label?: string
  className?: string
  'data-testid'?: string
}) {
  useBackLayer(onClose)
  return (
    <InFold className={`col-span-full my-2 ${className}`} data-detail-fold="">
      <Paper {...paper}>{children}</Paper>
    </InFold>
  )
}
