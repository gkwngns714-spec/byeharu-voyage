import { Facts, MasteryRing, Row, masteredTone } from '../components/ui'
import { formatInt } from '../lib/format'
import { properName, useT } from '../lib/i18n'
import { masteryGives, useMasteryLevels } from './goodsMastery'
import { useWorld } from './worldStore'

// HER LEVEL OF A GOOD, ON ITS ROW (the worthy plan 2026-12-27, slice 4 "Your goods"; app/launchList.ts `mastery`). A small ring after the
// good's name on Trade and Cargo: the figure is her level (1 to 10, served: world.goods_mastery), the ring is her way to the next one
// (her units sold of it, between the level's own figure and the next's). A good she has never sold has none. A RING, NEVER A CARD: it
// stands in the name's line and the row is as high with it as without.

/** The ring's size on a row: under the name's line height, so the row does not grow. */
const ROW_RING = 24

/** The level ring of the good `code`, or nothing: she has not sold it, the ladder is dark, or the part is hidden. */
export function MasteryMark({ code, name }: { code: string; name: string }) {
  const t = useT()
  const levels = useMasteryLevels()
  const m = levels.of(code)
  if (!m) return null
  return (
    <MasteryRing
      level={m.level}
      top={levels.top}
      pct={m.next === null ? 100 : (100 * (m.units - m.at)) / (m.next - m.at)}
      size={ROW_RING}
      label={
        m.next === null
          ? t('mastery.ringTop', { good: name, n: m.level })
          : t('mastery.ringNext', { good: name, n: m.level, units: formatInt(Math.floor(m.units)), next: formatInt(m.next), to: m.level + 1 })
      }
      className="shrink-0"
      data-testid="good-mastery"
      data-level={m.level}
    />
  )
}

/** HER SPECIALTY, under her company's name (Account): her highest good (the served `specialty`: the highest level, then the most units
 *  sold), its name and its ring. Before her first sale, nothing. */
export function SpecialtyLine({ className = '' }: { className?: string }) {
  const t = useT()
  const levels = useMasteryLevels()
  const goodByCode = useWorld((s) => s.goodByCode)
  const s = levels.specialty
  if (!s) return null
  const name = properName('good', s.good, goodByCode[s.good]?.name ?? s.good)
  return (
    <p className={`flex min-w-0 flex-wrap items-center gap-x-1.5 text-t-caption text-ink-muted ${className}`} data-testid="house-specialty" data-good={s.good} data-level={s.level}>
      <span>{t('mastery.specialty')}</span>
      <b className={`min-w-0 break-words ${masteredTone(s.level >= levels.top, 'text-ink')}`}>{name}</b>
      <MasteryMark code={s.good} name={name} />
    </p>
  )
}

/** THE GOOD'S LEVEL IN ITS TRAY (Trade): the ring, "Mastery 4", how far to the next (her units sold of it against the next level's),
 *  and under them what the level gives her. One row, under the price; a good she has never sold has none. */
export function MasteryLine({ code, name }: { code: string; name: string }) {
  const t = useT()
  const levels = useMasteryLevels()
  const m = levels.of(code)
  if (!m) return null
  const units = formatInt(Math.floor(m.units))
  return (
    <Row
      label={
        <span className="flex min-w-0 items-center gap-2">
          <MasteryMark code={code} name={name} />
          <span className={masteredTone(m.next === null, 'text-ink')}>{t('mastery.up', { n: m.level })}</span>
        </span>
      }
      value={<span className="text-t-caption tabular-nums text-ink-muted">{m.next === null ? t('mastery.soldTop', { units }) : t('mastery.sold', { units, next: formatInt(m.next) })}</span>}
      data-testid="good-tray-mastery"
      data-level={m.level}
      data-units={Math.floor(m.units)}
    >
      <Facts className="block text-t-caption text-ink-muted" items={masteryGives(t, levels, m.level)} />
    </Row>
  )
}
