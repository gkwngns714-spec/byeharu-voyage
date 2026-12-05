import type { ReactNode } from 'react'
import { Icon } from './Icon'
import type { IconName } from './icons'

// A BLOCK OF THE DESK (2026-12-04, docs/design/renewal-2026-12-03/b-port.md: "the desk: figures with no boxes around them, split
// by brass hairlines").
//
// What a navy card of rows was: a brass hairline above, one word saying what the block is (with its mark and one figure at the
// right), then its figures. NO BOX: the desk is the surface, and two blocks are parted by the line, never by a border each.
// It carries `data-card` because it is the page's block: the design specs read a page's blocks by that mark.

export function DeskBlock({
  icon,
  title,
  aside,
  children,
  className = '',
  ...rest
}: {
  icon?: IconName
  /** One or two plain words. */
  title?: ReactNode
  /** At the right of the word: one figure, or the one press. */
  aside?: ReactNode
  children?: ReactNode
  className?: string
} & { 'data-testid'?: string; 'data-held'?: string }) {
  return (
    <section className={`min-w-0 border-t border-hairline pt-3 ${className}`} data-card="" data-desk-block="" {...rest}>
      {(title !== undefined || aside !== undefined) && (
        <header className="mb-2 flex min-h-8 min-w-0 items-center gap-2">
          {icon && <Icon name={icon} size={18} className="shrink-0 text-accent" />}
          {title !== undefined && <h2 className="min-w-0 flex-1 break-words text-t-label font-semibold text-ink-muted">{title}</h2>}
          {aside !== undefined && <span className="ml-auto shrink-0">{aside}</span>}
        </header>
      )}
      {children}
    </section>
  )
}
