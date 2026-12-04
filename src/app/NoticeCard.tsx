import { useEffect, type ReactNode } from 'react'
import { FLOAT_CARD_CLASS, NAME_HEAD_CLASS, glassBesideRailClass } from '../components/ui'

// THE NOTICE CARD (renewal slice 2, 2026-12-04; docs/design/renewal-2026-12-03/b-port.md): the ONE frame of every card the game
// raises on its own over whatever tab is open: the welcome, an arrival, While away, a hull launched. It was written out in each of
// them (the wrap, its place, the card's look); it is said once here.
//
//   WHERE    `foot`: the glass's foot, clear of the tab bar on a phone (the arrival, the welcome); `head`: under the top bar (While
//            away, a launch: clear of the bar), so a foot card and a head card never cover each other. Fixed, beside the rail from `lg`, centred on
//            the page: never in the flow, so nothing under it moves, and it scrolls nothing sideways.
//   LOOK     the raised desk with the plate's brass edge (`FLOAT_CARD_CLASS`, the design system's).
//   CLOSE    `onClose` is what Escape does too (docs/design/ui-review-2026-12-03.md: Escape closed some layers and not others).
//   HEAD     `NoticeHead`: the picture (a fleet's hulls) at the left, a word over a NAME in the name face, one figure at the right.

export function NoticeCard({
  at,
  onClose,
  wrapTestId,
  children,
  ...card
}: {
  at: 'head' | 'foot'
  onClose?: () => void
  wrapTestId: string
  children: ReactNode
  role: 'dialog' | 'status'
  'aria-live'?: 'polite'
  'aria-label'?: string
  'aria-labelledby'?: string
  'data-testid': string
} & Record<`data-${string}`, string | number | undefined>) {
  useEffect(() => {
    if (!onClose) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  // a head card stands UNDER the top bar (`--bar-h`, screenLayout.ts): the bar's place, date and purse are never covered
  const where = at === 'foot' ? 'bottom-24 lg:bottom-10' : 'top-[calc(var(--bar-h)+0.5rem)]'
  return (
    <div className={`pointer-events-none ${glassBesideRailClass()} ${where} z-60 flex justify-center px-4`} data-testid={wrapTestId}>
      <div className={`${FLOAT_CARD_CLASS} flex flex-col gap-3`} {...card}>
        {children}
      </div>
    </div>
  )
}

/** The card's head: `lead` (a picture), a WORD (13 px, muted) over a NAME (the name face, whole), and `trailing` (one figure). */
export function NoticeHead({ word, name, lead, trailing, id, ...rest }: { word: ReactNode; name?: ReactNode; lead?: ReactNode; trailing?: ReactNode; id?: string } & { 'data-testid'?: string }) {
  return (
    <div className="flex min-w-0 items-end gap-3" id={id} {...rest}>
      {lead}
      <p className="flex min-w-0 flex-1 flex-col">
        <span className="text-t-caption text-ink-muted">{word}</span>
        {name !== undefined && (
          <span className={NAME_HEAD_CLASS} data-name="">
            {name}
          </span>
        )}
      </p>
      {trailing !== undefined && <span className="shrink-0">{trailing}</span>}
    </div>
  )
}
