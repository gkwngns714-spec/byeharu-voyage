import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { Icon } from './Icon'
import { KEEP_WORDS_CLASS } from './tileStyles'
import { TRAIL_FIGURE_CLASS } from './typography'
import { DetailFoldContext, notePress, ownScrollCount, pressedTrigger, revealOpened, scrollAtPress, scrollerOf } from './foldPlace'
import { useT } from '../../lib/i18n'

// HQ's folds (foldPlace.ts says why and where). Three pieces: the provider HQ mounts, an area with its slot, and the fold itself.

/** HQ's provider: pages under it unfold in place; every press under it is remembered (capture, so a press that opens a page is
 *  known before the page mounts). */
export function DetailFolds({ children }: { children: ReactNode }) {
  useEffect(() => {
    const note = (e: Event) => notePress(e)
    const kinds = ['pointerdown', 'keydown', 'click', 'wheel', 'touchmove'] as const
    for (const k of kinds) document.addEventListener(k, note, { capture: true, passive: true })
    return () => {
      for (const k of kinds) document.removeEventListener(k, note, { capture: true })
    }
  }, [])
  return <DetailFoldContext.Provider value>{children}</DetailFoldContext.Provider>
}

/** A part of HQ that may open a page: its content, then the empty slot a page opened from it unfolds into. `top`: HQ's own slot, for
 *  a page opened from no area. */
export function FoldArea({ children, top = false, name, className }: { children?: ReactNode; top?: boolean; name?: string; className?: string }) {
  // `name`: the area's own name, so a page open in it finds it again when it is drawn anew (foldPlace.ts useFoldSlot)
  return (
    <div data-fold-area="" className={className}>
      {children}
      <div data-fold-slot={top ? 'top' : (name ?? '')} />
    </div>
  )
}

/** THE FOLD MARK (owner 2026-12-02: *"i can't distinguish which to fold"*): the one small chevron every control that opens a fold wears
 *  (with `FOLD`, foldPlace.ts): right while it is closed, down while its fold stands (index.css turns it by `aria-expanded`). The only
 *  place the mark is drawn; a control that does not fold wears none. */
export function FoldMark({ size = 16, className = '' }: { size?: number; className?: string }) {
  return <Icon name="chevron" size={size} className={`fold-mark shrink-0 ${className}`} />
}

/** WHILE A FOLD STANDS, THE CONTROL THAT OPENED IT IS OPEN: `aria-expanded` true (index.css lights it), false again when the fold
 *  goes, however it goes. The one place this is set, for every fold at once. */
function useTriggerLit() {
  useLayoutEffect(() => {
    const trigger = pressedTrigger()
    trigger?.setAttribute('aria-expanded', 'true')
    return () => trigger?.setAttribute('aria-expanded', 'false')
  }, [])
}

/** OPENED OUT OF SIGHT, A FOLD IS BROUGHT ONTO THE GLASS (2026-12-06, the play reviews: desktop 11, phone 10), by the least scroll that
 *  shows its head and never so far that the control pressed leaves the glass (foldPlace.ts `revealOpened`, which says the rule). Opened
 *  where she can see it, it scrolls nothing (the law below). Read on the frame after it is laid out. The control is the one pressed
 *  (HQ's and Fleets' provider notes it), else the fold trigger standing right before it (Trade's Orders). */
function useRevealOpened(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const before = el.previousElementSibling
    const trigger = pressedTrigger() ?? (before instanceof HTMLElement && before.hasAttribute('data-fold-trigger') ? before : null)
    const frame = requestAnimationFrame(() => revealOpened(el, trigger))
    return () => cancelAnimationFrame(frame)
  }, [ref])
}

/** A fold's content shown under its own control, outside HQ's provider (Trade's Orders): it is brought onto the glass when it opens out
 *  of sight, as every fold is, and nothing else. */
export function Unfolded({ children, ...rest }: { children: ReactNode } & { 'data-testid'?: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useRevealOpened(ref)
  return (
    <div ref={ref} {...rest}>
      {children}
    </div>
  )
}

/** OPENED WHERE SHE CAN SEE IT, A FOLD SCROLLS NOTHING (2026-12-03, the review of the port's foundation; the owner's law: a press never moves what is
 *  under the finger). It used to bring itself into view (`scrollIntoView`): measured on HQ at 390x844, pressing Report moved Report
 *  209 px up the glass, Invest 121, a ledger row 252. That is deleted: the control lit above the fold (`aria-expanded`, the turned
 *  chevron) says it is open, and the page is the player's to scroll.
 *  CLOSED, HQ IS BACK WHERE SHE LEFT IT (the owner's S1 law, 2026-11-24: after the close, HQ's scroll is exactly as it was at the
 *  press), however it was closed: she may have scrolled down a long fold before closing it (tests/hq.inplace.spec.ts,
 *  tests/hq.away.spec.ts). */
function useScrollBack(ref: RefObject<HTMLElement | null>) {
  // a LAYOUT effect: the scroll is given back in the same commit that takes the fold away (a frame later, a read of HQ between the two
  // saw it moved: hq.away on CI, 2026-12-02); the scroll she had is still in range while the fold stands, and after it goes
  useLayoutEffect(() => {
    const el = ref.current
    const scroller = el ? scrollerOf(el) : null
    // where the page stood at the press that opened it (foldPlace.ts scrollAtPress), else where it stands now
    const was = scroller ? (scrollAtPress(scroller) ?? scroller.scrollTop) : null
    return () => {
      if (!scroller || was === null) return
      scroller.scrollTop = was
      // and once more on the next frame, after the close has committed and laid out (a box under her that shrank with the fold may
      // have clamped the scroll for that frame); never over a scroll of her own made since
      const own = ownScrollCount()
      requestAnimationFrame(() => {
        if (ownScrollCount() === own && scroller.scrollTop !== was) scroller.scrollTop = was
      })
    }
  }, [ref])
}

/** The fold's left edge: the accent line that ties an open fold to the control lit above it. */
const FOLD_EDGE = 'border-l-2 border-accent pl-2'

/** A tray unfolded in place (HQ's trade): in flow, under what was pressed, and HQ's scroll given back when it closes, as a fold's. */
export function InFold({ children, ...rest }: { children: ReactNode } & { 'data-testid'?: string; 'data-detail-fold'?: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useScrollBack(ref)
  useTriggerLit()
  useRevealOpened(ref)
  return (
    <div ref={ref} {...rest} className={`${FOLD_EDGE} ${rest.className ?? ''}`}>
      {children}
    </div>
  )
}

/** THE FOLD: a page's title, figure and word over its content, inline, with a close (the page's back: `data-detail-back`). It opens
 *  under what was pressed and scrolls nothing (unless it opened out of sight: useRevealOpened); closed, HQ's scroll is as it was at the press. It is a fold area itself. */
export function DetailFold({
  title,
  figure,
  word,
  onBack,
  children,
  ...rest
}: {
  title: ReactNode
  figure?: ReactNode
  word?: ReactNode
  onBack: () => void
  children: ReactNode
} & { 'data-testid'?: string }) {
  const t = useT()
  const ref = useRef<HTMLElement>(null)
  useScrollBack(ref)
  useTriggerLit()
  useRevealOpened(ref)
  return (
    <section
      ref={ref}
      role="region"
      aria-label={typeof title === 'string' ? title : undefined}
      data-detail-page=""
      data-detail-fold=""
      className="@container my-3 rounded-sheet border border-l-[3px] border-hairline border-l-accent bg-surface text-ink"
      {...rest}
    >
      {/* the title, its figure and word turn onto a second line before the close is pushed off a 320-px glass */}
      <header className="flex min-h-12 items-center gap-2 border-b border-hairline pl-3 pr-1">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5 py-1">
          <h2 data-name="" className={`min-w-0 flex-1 ${KEEP_WORDS_CLASS} text-t-heading font-semibold`}>
            {title}
          </h2>
          {figure !== undefined && <span className={TRAIL_FIGURE_CLASS}>{figure}</span>}
          {word !== undefined && <span className="shrink-0 text-t-caption text-ink-muted">{word}</span>}
        </div>
        <button
          type="button"
          onClick={onBack}
          aria-label={t('common.close')}
          data-detail-back=""
          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-control text-ink-muted transition hover:text-ink"
        >
          <Icon name="chevron" size={20} className="-rotate-90" />
        </button>
      </header>
      <div data-fold-area="" className="px-3 pb-4 pt-3">
        {children}
        <div data-fold-slot="" />
      </div>
    </section>
  )
}
