import { goodIcon } from './goodIcons'
import { Icon } from './Icon'

// THE CRATE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "a good is a wooden crate with its drawn mark").
//
// A good, as a thing on the quay: planks, an iron-dark rim, and the good's own drawn mark burnt into the wood. The mark is the
// ONE mark that good has everywhere (`goodIcon`, goodIcons.ts): the crate adds the wood, never a second picture of the good.
// It carries no words; its name stands beside it (in the name face on its paper), and `label` names it when it stands alone.

export type CrateSize = 'sm' | 'md' | 'lg'

const BOX: Record<CrateSize, { box: string; px: number }> = {
  sm: { box: 'h-8 w-8', px: 32 },
  md: { box: 'h-11 w-11', px: 44 },
  lg: { box: 'h-16 w-16', px: 64 },
}

export function Crate({
  code,
  category,
  size = 'md',
  label,
  className = '',
  ...rest
}: {
  /** The good's code (`black-pepper`) and its category: what `goodIcon` picks the mark from. */
  code: string
  category: string
  size?: CrateSize
  /** What the crate says on its own; unset, it is decoration beside the good's name. */
  label?: string
  className?: string
} & { 'data-testid'?: string }) {
  const b = BOX[size]
  return (
    <span
      className={`bv-crate inline-flex shrink-0 items-center justify-center rounded-plate ${b.box} ${className}`}
      role={label === undefined ? undefined : 'img'}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      data-crate={size}
      {...rest}
    >
      <Icon name={goodIcon(code, category)} size={Math.round(b.px * 0.56)} strokeWidth={1.7} />
    </span>
  )
}
