import { Bar, Icon, KEEP_WORDS_CLASS } from '../../../components/ui'
import { formatInt } from '../../../lib/format'
import { properName, useLocale, useT } from '../../../lib/i18n'
import { worldLevels, type LevelsView } from '../../../lib/rpc'
import { levelName, nextOpening } from '../../../live/levelWords'
import { useServedRead } from '../../../live/useServedRead'
import { shown } from '../../../app/launchList'

// HER RANK, ON HQ'S DESK (docs/design/hq-corp-2026-11-24.md B5; 2026-12-03, the port's desk: no box, a thick brass bar):
//   RANK        the Title (`world.levels().title`, the one reader of public.title_level): its name in the name face, its step of the
//               ladder, and a bar to the next title (the lower of her Trading and Exploration levels against the level the next title
//               asks: the goal card's own share, GoalCard.tsx).
//   NEXT        what her next level opens, from the served `level_perks` steps (levelWords.nextOpening over Trading's and Exploration's
//               served benefits). With no step served, the next title's name.
// HQ's per-hour figure was this strip's; it is the desk's hero now (RateWhy.tsx), said once.
// ONE HEIGHT: each line stands in a slot of its own height, so the levels read landing late moves nothing.

type Lit = Extract<LevelsView, { company: true }>

export function Rank({ className = '' }: { className?: string }) {
  const t = useT()
  const locale = useLocale()
  // the levels read every levels reader shares (the goal card's, the You page's: one cached read)
  const read = useServedRead<LevelsView>(shown('levels') ? 'levels' : null, () => worldLevels(), { name: 'worldLevels' })
  const v: Lit | null = read.view && read.view.company ? read.view : null
  const title = v?.title ?? null
  const next = title?.next ?? null
  const name = title?.name ? properName('title', title.name, title.name) : null
  // the bar: the lower of the two tracks against the level the next title asks; the top title is full
  const pct = v && next ? (Math.min(v.tracks.trading.level, v.tracks.exploration.level) / Math.max(1, next.level)) * 100 : 100
  const opening = v ? nextStep(locale, v) : null
  const nextWord = opening
    ? t('command.goalOpens', { track: levelName(locale, opening.track), n: opening.level, what: opening.what })
    : next
      ? t('command.goalNext', { name: properName('title', next.name, next.name) })
      : title
        ? t('command.lvTitleTop')
        : null

  return (
    <section aria-label={t('hq.rank')} className={`flex min-w-0 flex-col gap-1.5 lg:gap-2 ${className}`} data-testid="hq-rank-block">
      <div className="flex min-h-7 min-w-0 items-center gap-x-2" data-testid="hq-rank" data-level={title?.level} data-next-level={next?.level}>
        {title && (
          <>
            <Icon name="coronet" size={20} className="shrink-0 text-accent" aria-hidden />
            <span className={`${KEEP_WORDS_CLASS} font-name text-t-body font-bold text-ink sm:text-t-heading`} data-testid="hq-rank-name">
              {name ?? t('hq.rank')}
            </span>
          </>
        )}
      </div>
      <Bar
        pct={pct}
        size="tall"
        label={title ? t('hq.rankStep', { n: formatInt(title.level), of: formatInt(title.max) }) : t('hq.rank')}
        // the figure's slot stands before the levels read lands, so the bar's line is one height (an empty slot would make it 10 px shorter)
        // the step said in words ("Rank 1 of 11", review 2026-12-06 desktop #12: a bare "1 / 11" said nothing)
        figure={<span className="whitespace-nowrap text-t-caption tabular-nums text-ink-muted" aria-hidden data-testid="hq-rank-step">{title ? t('hq.rankStep', { n: formatInt(title.level), of: formatInt(title.max) }) : ' '}</span>}
      />
      <span className="min-h-[1.125rem] break-words text-t-caption text-ink-muted" data-testid="hq-rank-next" data-level={opening?.level}>
        {nextWord}
      </span>
    </section>
  )
}

/** The first level above hers that opens something, over the two tracks the Rank is made of (the lower level first; Trading on a tie).
 *  A pick among served steps: nothing is counted. */
function nextStep(locale: ReturnType<typeof useLocale>, v: Lit): { track: string; level: number; what: string } | null {
  const steps = (['trading', 'exploration'] as const).flatMap((track) => {
    const skill = v.level_skills?.skills.find((s) => s.code === track)
    const open = skill ? nextOpening(locale, v.tracks[track].level, skill.benefits) : null
    return open ? [{ track, ...open }] : []
  })
  return steps.sort((a, b) => a.level - b.level)[0] ?? null
}
