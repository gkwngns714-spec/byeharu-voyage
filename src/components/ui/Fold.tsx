import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from './Icon'
import { KEEP_WORDS_CLASS } from './tileStyles'
import { DetailFoldContext, notePress } from './foldPlace'
import { useT } from '../../lib/i18n'

// HQ's folds (foldPlace.ts says why and where). Three pieces: the provider HQ mounts, an area with its slot, and the fold itself.

/** HQ's provider: pages under it unfold in place; every press under it is remembered (capture, so a press that opens a page is
 *  known before the page mounts). */
export function DetailFolds({ children }: { children: ReactNode }) {
  useEffect(() => {
    const note = (e: Event) => notePress(e.target)
    document.addEventListener('pointerdown', note, true)
    document.addEventListener('click', note, true)
    return () => {
      document.removeEventListener('pointerdown', note, true)
      document.removeEventListener('click', note, true)
    }
  }, [])
  return <DetailFoldContext.Provider value>{children}</DetailFoldContext.Provider>
}

/** A part of HQ that may open a page: its content, then the empty slot a page opened from it unfolds into. `top`: HQ's own slot, for
 *  a page opened from no area. */
export function FoldArea({ children, top = false, className }: { children?: ReactNode; top?: boolean; className?: string }) {
  return (
    <div data-fold-area="" className={className}>
      {children}
      <div data-fold-slot={top ? 'top' : ''} />
    </div>
  )
}

/** THE FOLD: a page's title, figure and word over its content, inline, with a close (the page's back: `data-detail-back`). It scrolls
 *  itself into view when it opens; what stands above it does not move. It is a fold area itself. */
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
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  return (
    <section
      ref={ref}
      role="region"
      aria-label={typeof title === 'string' ? title : undefined}
      data-detail-page=""
      data-detail-fold=""
      className="@container my-3 scroll-mt-3 rounded-card border border-accent/40 bg-surface text-ink shadow-sheet"
      {...rest}
    >
      <header className="flex min-h-12 items-center gap-2 border-b border-edge pl-3 pr-1">
        <h2 data-name="" className={`flex-1 ${KEEP_WORDS_CLASS} text-t-heading font-semibold`}>
          {title}
        </h2>
        {figure !== undefined && <span className="shrink-0 text-t-body font-semibold tabular-nums text-ink">{figure}</span>}
        {word !== undefined && <span className="shrink-0 text-t-caption text-ink-muted">{word}</span>}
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
