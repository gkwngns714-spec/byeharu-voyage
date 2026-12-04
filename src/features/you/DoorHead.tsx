import type { ReactNode } from 'react'
import { Icon, type IconName } from '../../components/ui'

/** THE HEAD OF A DOOR OR A BLOCK ON YOU'S DESK (renewal 2026-12-03: no card round it): its brass mark and its word, and, on a door,
 *  the chevron at the right that says the block is one press to its page. One spelling for the You page's levels and logbook doors,
 *  and the Levels page's blocks. */
export function DoorHead({ icon, title, door = false, aside }: { icon: IconName; title: string; door?: boolean; aside?: ReactNode }) {
  return (
    <span className="mb-2 flex min-h-11 min-w-0 items-center gap-2">
      <Icon name={icon} size={18} className="shrink-0 text-accent" aria-hidden />
      <span className="min-w-0 flex-1 text-t-body font-semibold text-ink group-hover:text-accent">{title}</span>
      {aside}
      {door && <Icon name="chevron" size={16} className="shrink-0 text-ink-muted" aria-hidden />}
    </span>
  )
}
