import { useCallback, useContext, useState, type ReactNode } from 'react'
import { Hairline, PageSplit, useWide } from '../../components/ui'
import { LeadContext, PaperContext } from './statsFrame'

// THE STATS PAGE'S FRAME (renewal 2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "the picture, the desk, one paper").
//
// Every face of Stats stands in this frame, so the three layers are placed by ONE rule:
//   THE PICTURE   the roadstead with the tab's live plates (LiveNow.tsx), handed down by the screen. Across a phone it leads the
//                 page; on a wide glass it heads the side column (History's rule, LedgerScreen.tsx).
//   THE DESK      the face's own blocks (`main`, `side`).
//   ONE PAPER     a pressed row or chart unfolds its paper under itself; the screen holds ONE open paper at a time (`usePaper`), so
//                 opening another closes the first, and a change of face closes it.

/** The screen's frame state: its picture, and the key of the one paper standing. `face` closes the paper when it changes. */
export function StatsFrame({ lead, face, children }: { lead: ReactNode; face: string; children: ReactNode }) {
  const [paper, setPaper] = useState<{ face: string; key: string | null }>({ face, key: null })
  const open = paper.face === face ? paper.key : null
  const setOpen = useCallback((key: string | null) => setPaper({ face, key }), [face])
  return (
    <LeadContext.Provider value={lead}>
      <PaperContext.Provider value={{ open, setOpen }}>{children}</PaperContext.Provider>
    </LeadContext.Provider>
  )
}

/** A FACE ON THE PAGE: the picture first on a phone, at the head of the side column on a wide glass; `main` and `side` the desk. */
export function FacePage({
  main,
  side,
  sideFirst = false,
  ...rest
}: {
  main: ReactNode
  side?: ReactNode
  sideFirst?: boolean
} & { [K in `data-${string}`]?: string | number | undefined }) {
  const lead = useContext(LeadContext)
  const wide = useWide()
  return (
    <>
      {!wide && lead}
      <PageSplit
        sideFirst={sideFirst}
        main={main}
        side={
          <>
            {wide && lead}
            {side}
          </>
        }
        {...rest}
      />
    </>
  )
}

/** A PART OF A PAPER: a hairline, its one- or two-word heading, and the figures it names (a city's people, a fleet's ships). */
export function PaperPart({ title, children, ...rest }: { title: string; children: ReactNode } & { 'data-testid'?: string }) {
  return (
    <section className="flex min-w-0 flex-col gap-2" aria-label={title} {...rest}>
      <Hairline />
      <h3 className="text-t-label font-semibold text-ink">{title}</h3>
      {children}
    </section>
  )
}
