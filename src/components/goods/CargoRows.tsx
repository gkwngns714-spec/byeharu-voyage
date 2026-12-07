import { Figure, Row } from '../ui'
import { formatFixed, formatInt } from '../../lib/format'
import { useT } from '../../lib/i18n'
import { GoodRow } from './GoodRow'

// WHAT A FLEET CARRIES, AS ROWS: your fleet and a merchant's print one shape (docs/NPC_TRADERS.md §8.3). It stood in
// components/ui until 2026-12-07; each line is the one good row now (GoodRow.tsx; owner row 406, Leg 2). PURE PROPS: the caller
// resolves each good's name, category and class, and hands the served total tons.
//
// THE FIGURE IS A COUNT, NOT A TONNAGE: a good is counted as the market counts it, and the served tons are the one closing row.
// `onOpen` (her own fleet only): a line's press opens the good panel. A merchant's or the navy's cargo has no press.
export function CargoRows({
  rows,
  totalTons,
  testId = 'fleet-cargo-row',
  onOpen,
}: {
  rows: readonly { code: string; name: string; category: string; qty: number; class?: number }[]
  totalTons: number
  testId?: string
  onOpen?: (code: string) => void
}) {
  const t = useT()
  if (rows.length === 0) {
    return <Row label={t('ui.noCargo')} tone="muted" hairline={false} />
  }
  return (
    <>
      {rows.map((line) => (
        <GoodRow
          key={line.code}
          good={{ code: line.code, name: line.name, category: line.category, goodClass: line.class }}
          value={<Figure value={formatInt(line.qty)} />}
          onPress={onOpen ? () => onOpen(line.code) : undefined}
          data-testid={testId}
        />
      ))}
      <Row label={t('ui.total')} tone="muted" value={<Figure value={formatFixed(totalTons, 1)} unit={t('ui.unitTons')} />} hairline={false} />
    </>
  )
}
