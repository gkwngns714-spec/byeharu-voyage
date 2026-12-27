import type { ReactNode } from 'react'
import { ActCell, Clip, Crate, Figure, GoodKind, Icon, Row, goodClassRow, goodIcon } from '../ui'
import { formatPriceFigure, formatUnits } from '../../lib/format'
import { useT } from '../../lib/i18n'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE ONE GOOD ROW (owner row 406, Leg 2; PLAN.md "Where each new concept lives": src/components/goods/)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// A good looks the same wherever it lies: its mark, its name and kind, a second line (how many, what it cost), and at the right
// either a figure (what it is worth) or the one act that opens its panel. It replaces the three rows that drew a good before:
// the Production page's own GoodRow (live/PortProduction.tsx), the cargo list's row (ui/CargoRows.tsx) and, with the Cargo tab,
// the storage rows. A press opens the good panel (live/GoodPanel.tsx); the row itself moves nothing.
//
// TWO PRESSES, ONE ROW. With `act` the right cell is the press (a word over the units, as the Production page has always drawn
// it, so a list of them makes one straight column); with `onPress` alone the whole row is the press and the right cell is `value`.

export interface GoodLook {
  /** The good's code. */
  code: string
  name: string
  category: string
  /** The good's class (1-5), where the catalogue serves one. */
  goodClass?: number
}

/** "80 units · paid 53.2": how many, and what a unit cost her where that is known and was not nothing (a Land haul cost 0 and no
 *  "paid" says it did: owner row 399). */
export function GoodCount({ qty, paid }: { qty: number; paid?: number | null }) {
  const t = useT()
  return (
    <span className="block text-t-caption text-ink-faint" data-good-count={Math.floor(qty)}>
      {formatUnits(Math.floor(qty))}
      {paid != null && paid > 0 ? ` · ${t('cargo.paid', { price: formatPriceFigure(paid) })}` : ''}
    </span>
  )
}

export function GoodRow({
  good,
  sub,
  value,
  act,
  onPress,
  selected = false,
  hairline = true,
  mark = true,
  crate = false,
  nameClass = '',
  nameTestid,
  ring,
  before,
  beside,
  below,
  end,
  'data-testid': testid,
  ...rest
}: {
  good: GoodLook
  /** The second line, under the name (GoodCount, a place, the tons). */
  sub?: ReactNode
  /** The right cell: a figure. Ignored when `act` is given. */
  value?: ReactNode
  /** The right cell as the press: a word over the units. */
  act?: { label: string; units: number; dead?: string | null; testid?: string }
  /** The row's press (the whole row when there is no `act`). */
  onPress?: () => void
  selected?: boolean
  hairline?: boolean
  /** The good's glyph before its name. Off in a column too narrow for it. */
  mark?: boolean
  /** The good's mark on its wooden crate (Trade: a thing on the quay), in the glyph's place. */
  crate?: boolean
  /** The name's own tone, and its test id. */
  nameClass?: string
  nameTestid?: string
  /** Her level of the good, as a small ring after its name (live/MasteryMark.tsx). It stands in the name's own line: the row is as high. */
  ring?: ReactNode
  /** A press of its own before the row (Sell's tick) and one after it (Buy's Add): they stand beside the row's press, never inside it. */
  before?: ReactNode
  beside?: ReactNode
  /** One line of words under the row and its presses, in the row's own box (where the good sells: live/prices/PricesCell.tsx). It is
   *  no press, and the caller keeps it as high empty, so what fills it moves nothing. */
  below?: ReactNode
  /** The right cell stands at the row's right edge, so a list's figures make one straight column. Always so for an `act`. */
  end?: boolean
  'data-testid'?: string
} & Record<`data-${string}`, string | number | undefined>) {
  const label = (
    <span className="flex min-w-0 items-center gap-x-1.5">
      <Clip className={`text-t-body ${nameClass}`} data-testid={nameTestid}>
        {good.name}
      </Clip>
      <GoodKind compact goodClass={good.goodClass} />
      {ring}
    </span>
  )
  const flanked = before !== undefined || beside !== undefined || below !== undefined
  const row = (
    <Row
      {...goodClassRow(good.goodClass)}
      mark={crate ? <Crate code={good.code} category={good.category} size="sm" /> : mark ? <Icon name={goodIcon(good.code, good.category)} size={20} /> : undefined}
      label={label}
      value={
        act ? (
          <ActCell
            label={act.label}
            figure={<Figure value={formatUnits(Math.floor(act.units))} />}
            onPress={onPress ?? (() => undefined)}
            dead={act.dead ?? null}
            selected={selected}
            data-testid={act.testid}
          />
        ) : (
          value
        )
      }
      onClick={act ? undefined : onPress}
      hairline={hairline && !flanked}
      under={act ? 'label' : 'row'}
      end={end ?? act !== undefined}
      data-testid={testid}
      data-good={good.code}
      aria-pressed={act || !onPress ? undefined : selected}
      {...rest}
    >
      {sub}
    </Row>
  )
  if (!flanked) return row
  return (
    <div className={`min-w-0 ${hairline ? 'border-b border-edge' : ''} ${selected ? 'bg-accent-soft' : ''}`} data-good-line="">
      <div className="flex min-w-0 items-center gap-2">
        {before}
        <div className="min-w-0 flex-1">{row}</div>
        {beside}
      </div>
      {below}
    </div>
  )
}
