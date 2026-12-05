import { Link } from 'react-router-dom'
import { HullCountry } from '../../live/HullCountry'
import { Bar, Clip, DeskBlock, GroupHeading, Icon, MarkRow, Note, Row, Skeleton } from '../../components/ui'
import { regardBandWord } from '../../domain/port'
import { formatInt } from '../../lib/format'
import { useLocale, useT } from '../../lib/i18n'
import type { LevelsView } from '../../lib/rpc'
import { LevelTiles, LevelTray, Mark } from '../../live/LevelTiles'
import { levelFill, levelName } from '../../live/levelWords'
import { tabWord } from '../../app/navTabs'
import { useLevels } from '../../live/useLevels'

// THE COMPANY'S LEVELS (roadmap 2026-11-23, slice 10: one Skills page; redrawn 2026-12-04 in the port's language).
//
// They have ONE page (`/levels`, LevelsScreen.tsx), lit under You, and You keeps a DOOR: every level as its mark, its figure and
// a bar filled toward the next, the whole block one press to the page.
//   · the tiles are live/LevelTiles.tsx's, each with what its next level opens and its fastest way (one press to the act);
//   · seamanship and the countries' regard stand beside them; the title stays on You's desk;
//   · each hull's level stands on her row on Fleets, each captain's in her own tray.
//
// ONE READ, NO SUM: `world.levels()` (0325). Nothing here works out a level, a threshold or a room: the bars are fills of
// served figures.

type Ready = Extract<LevelsView, { company: true }>

/** The levels page's route: the one spelling every door to it uses. */
export const LEVELS_ROUTE = '/levels'

/** THE DOOR ON YOU: every level as its mark, the level under it and a bar to the next; the block is one press to the page. */
export function YouLevelsDoor() {
  const t = useT()
  const locale = useLocale()
  const read = useLevels()
  const v = read.view
  return (
    <DeskBlock
      icon="levelUp"
      title={t('you.levels')}
      aside={v && v.company ? <Icon name="chevron" size={16} className="text-ink-muted" /> : undefined}
      data-testid="levels"
    >
      {!v ? (
        read.loading ? <Skeleton className="h-[120px] w-full" /> : <Note tone="danger">{t('command.lvFailed')}</Note>
      ) : !v.company ? (
        <Note tone="neutral">{t('command.lvNoCompany')}</Note>
      ) : (
        <Link to={LEVELS_ROUTE} className="-m-1 block min-h-11 rounded-control p-1 hover:bg-surface-2" aria-label={tabWord(locale, LEVELS_ROUTE)} data-testid="you-levels">
          <span className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-x-2 gap-y-3">
            {v.level_skills.skills.map((s) => {
              const name = levelName(locale, s.code, s.word)
              return (
                <span key={s.code} className="flex min-w-0 flex-col items-center gap-1" title={name} data-testid={`you-level-${s.code}`} data-level={s.level}>
                  <span className={s.counted ? 'text-accent' : 'text-ink-faint'}>
                    <Mark code={s.code} size={22} />
                  </span>
                  <span className="text-t-title leading-none tabular-nums text-ink">{formatInt(s.level)}</span>
                  {/* its name under it (review 2026-12-06, phone #21: twelve marks with numbers and no names) */}
                  <span className="max-w-full text-center text-t-caption text-ink-muted" data-testid="you-level-name">{name}</span>
                  <Bar pct={levelFill(s)} size="thin" tone={s.counted ? 'accent' : 'neutral'} label={t('books.levelRing', { track: name, n: formatInt(s.level) })} className="w-full" />
                </span>
              )
            })}
          </span>
        </Link>
      )}
    </DeskBlock>
  )
}

/** THE PAGE'S TILES: every level, Sea and Land. The level pressed is the page's (`picked`); its tray is a sibling of the page's
 *  split, never inside a column. */
export function LevelsCard({ picked, onPick }: { picked: string | null; onPick: (code: string) => void }) {
  const t = useT()
  const read = useLevels()
  const v = read.view
  // no title of its own: the page's title is the same word (one word, said once)
  return (
    <section className="min-w-0" data-card="" data-testid="levels">
      {!v ? (
        read.loading ? <Skeleton className="h-[200px] w-full" /> : <Note tone="danger">{t('command.lvFailed')}</Note>
      ) : !v.company ? (
        <Note tone="neutral">{t('command.lvNoCompany')}</Note>
      ) : (
        <div data-testid="skills-levels">
          <LevelTiles card={v.level_skills} selected={picked} onSelect={onPick} />
        </div>
      )}
    </section>
  )
}

/** A pressed level, in the tray over the page (her experience, what raises it, what levels give, the table). */
export function LevelsTray({ picked, onClose }: { picked: string | null; onClose: () => void }) {
  const v = useLevels().view
  if (!v || !v.company) return null
  return <LevelTray card={v.level_skills} code={picked} onClose={onClose} />
}

/** Seamanship and the countries' regard: the levels' other two blocks. */
export function LevelsSide() {
  const v = useLevels().view
  if (!v || !v.company) return null
  return (
    <DeskBlock data-testid="levels-more">
      <Company v={v} />
      <Countries v={v} />
    </DeskBlock>
  )
}

function Company({ v }: { v: Ready }) {
  const t = useT()
  const sea = v.skills.seamanship
  return (
    <MarkRow
      icon="sailing"
      label={t('command.lvSeamanship')}
      figure={<span className="text-t-body font-bold tabular-nums text-ink">{`${formatInt(sea.level)} ${t('command.lvOf', { max: sea.max })}`}</span>}
      pct={sea.max > 0 ? (sea.level / sea.max) * 100 : 0}
      tone="accent"
      data-testid="levels-seamanship"
    />
  )
}

function Countries({ v }: { v: Ready }) {
  const t = useT()
  const rows = v.regard
  return (
    <section data-testid="levels-regard">
      <GroupHeading className="mt-3">{t('command.lvRegard')}</GroupHeading>
      {rows === null ? (
        <span className="block text-t-caption text-ink-faint">{t('command.lvRegardDark')}</span>
      ) : (
        rows.map((r, i) => (
          <Row
            key={r.code}
            // the country's flag and its name in her language, by the game's one nation-flag renderer (HullCountry)
            label={<Clip><HullCountry nation={r.code} /></Clip>}
            value={`${regardBandWord(r.band)} ${formatInt(r.score)}`}
            hairline={i < rows.length - 1}
            data-testid="levels-country"
          />
        ))
      )}
    </section>
  )
}
