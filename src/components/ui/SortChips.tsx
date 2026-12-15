import { Chip } from './Chip'

// THE SORT OF A LIST, AS CHIPS (owner row 406, Leg 6; docs/design/ux-convenience-2026-12-07/PLAN.md "Find, sort, remember").
//
// One row of chips over a long list: the lit one is the order the list stands in. A press only changes the order (it is her press;
// nothing sorts itself afterwards). THE CHIPS WRAP: a row too long for the glass goes to a second line, it never scrolls sideways.
// The choice is the caller's (`useSortChoice`, filterState.ts, which keeps it across reloads). One recipe for every sorted list:
// Trade's goods, Fleets, Stats > Markets and the Cargo tab.

export interface SortOption<T extends string = string> {
  id: T
  /** One or two plain words, already translated. */
  label: string
}

export function SortChips<T extends string>({
  label,
  options,
  value,
  onChange,
  className = '',
  tight = false,
  ...rest
}: {
  /** Names the row for assistive tech ("Sort"). Not painted. */
  label: string
  options: readonly SortOption<T>[]
  value: T
  onChange: (id: T) => void
  className?: string
  /** Narrower chips (10 px of side room, not 14), still 44 px tall: Trade's phone row holds the prices' clock beside them even when the clock
   *  reads hours ("New prices in 1:11:32"), so the row never wraps as the clock's figure grows. */
  tight?: boolean
} & { 'data-testid'?: string }) {
  return (
    <div role="group" aria-label={label} data-sort={value} className={`flex min-w-0 flex-wrap items-center gap-2 ${className}`} data-testid={rest['data-testid'] ?? 'sort-chips'}>
      {options.map((o) => (
        <Chip key={o.id} on={o.id === value} className={tight ? 'px-2.5!' : ''} onClick={() => onChange(o.id)} data-testid={`sort-${o.id}`}>
          {o.label}
        </Chip>
      ))}
    </div>
  )
}
