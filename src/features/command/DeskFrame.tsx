import type { ReactNode } from 'react'

// A FACE'S PARTS, AND WHO LAYS THEM OUT. Invest and Report hand their parts (a list, a main, a side) to a layout and never choose a
// shape; HQ's sheets (app/HqSheet.tsx `stack`) lay them one under the other. The desk's own three-pane frame went with the Office
// (renewal slice 3, 2026-12-05).

export interface DeskParts {
  /** The face's test id (desk-plans, desk-city…), on its frame. */
  testid: string
  list: ReactNode
  main: ReactNode
  /** The right pane's own content; omitted → the slot, with `sideHint` until a tray stands in it. */
  side?: ReactNode
  sideHint?: string
  /** On a phone, the order the parts stand in (default list, main, side). */
  order?: readonly ('list' | 'main' | 'side')[]
  /** The centre pane scrolls by itself (default); the chart fills its pane instead. */
  mainScroll?: boolean
  /** ON A PHONE the centre part is a BOARD that takes the glass left under the list part (the City's building face): it stands on a flex column
   *  that gives it the rest of the scroll box and scrolls inside itself, instead of its own height under a fixed cap. The wide desk lays it out in its pane
   *  as always. */
  mainFill?: boolean
  /** `data-*` marks on the frame element, for a read the face makes that DRAWS NOTHING while pending. A spec waits on the mark;
   *  nothing is painted by it. */
  marks?: Record<`data-${string}`, string>
}

/** How the desk lays a face out — the one decision a face does not make. */
export type DeskLayout = (parts: DeskParts) => ReactNode
