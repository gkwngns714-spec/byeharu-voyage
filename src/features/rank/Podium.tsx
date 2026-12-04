import type { ReactNode } from 'react'
import { Bar, Figure, Flag, FlagSlot, Icon, PageSplit, Plate, Row, useWide, type BarTone } from '../../components/ui'
import { formatInt } from '../../lib/format'
import { useT } from '../../lib/i18n'
import { nationNameOf, useWorld } from '../../live/worldStore'
import { PortLead } from '../../live/PortLead'

// THE RANK BOARDS' TWO PICTURES (2026-11-23, the visual overhaul's slice 8: docs/design/visual-overhaul-2026-11-23.md §3.8). The three
// boards (Week, Captains, Countries) read the same way: the top three stand on a PODIUM (the trophy over the first, each house's flag,
// its whole name, its figure, and a step whose height is its figure against the first's), your own line is pinned at the head of the
// list and lit, and every row is a mark, a figure and a bar — the place, the flag and the name, the figure at the right, and under them
// a bar measured against the board's first row. Nothing is ranked or summed here: the places, ties and figures are the server's, in the
// served order (rankFigures.ts says why), and a bar is only a served figure drawn against another served figure of the same list.

export interface PodiumStep {
  key: string
  /** The served place; null on a board that serves its order and no place (the countries'). */
  place: number | null
  name: string
  nation: string | null
  /** The served figure the step is measured by (its magnitude sets the height). */
  value: number
  /** How the figure reads. */
  text: string
  mine: boolean
}

/** The height of the shortest and the tallest step, px. */
const STEP_MIN = 14
const STEP_MAX = 56

/** THREE ON A PHONE: a third of a phone's picture cannot hold a name's longest word whole, so under 640 px the first stands alone
 *  on the upper tier and the second and third share the lower one (each half the picture); from 640 px, three abreast. */
const FIRST_OVER = 'order-first col-span-2 mx-auto w-1/2 sm:order-none sm:col-span-1 sm:mx-0 sm:w-auto'

/** A STEP OF THE PODIUM: stone with a brass tread, the served place cut into it. */
function Step({ height, place, mine }: { height: number; place: number | null; mine: boolean }) {
  return (
    <div className={`flex w-full items-start justify-center rounded-t-plate border-x border-t-2 border-x-edge bg-desk-raised ${mine ? 'border-t-brass' : 'border-t-plate-edge'}`} style={{ height }} aria-hidden="true">
      {place !== null && height >= 22 && <span className={`text-t-caption font-semibold tabular-nums ${mine ? 'text-accent' : 'text-ink-muted'}`}>{formatInt(place)}</span>}
    </div>
  )
}

/** THE PODIUM, THE BOARD'S PICTURE (renewal 2026-12-03: the picture leads, and a plate is the only word on it). The first three of a
 *  board stand on the roadstead under the hour's sky: second · first · third (on a phone the first over the other two), each a PLATE (flag, whole name, figure) on a step
 *  as tall as its figure against the first's. Yours is lit (the brass edge and halo). */
export function Podium({ steps, label }: { steps: readonly PodiumStep[]; label: string }) {
  const nationByCode = useWorld((s) => s.nationByCode)
  if (steps.length === 0) return null
  if (steps.every((s) => s.value === 0)) return <EmptyPodium label={label} />
  const widest = Math.max(...steps.map((s) => Math.abs(s.value))) || 1
  const order = steps.length === 1 ? [0] : steps.length === 2 ? [1, 0] : [1, 0, 2]
  return (
    <PortLead label={label} size="tall" data-testid="rank-lead">
      <div role="list" aria-label={label} className={`grid w-full items-end gap-1.5 ${steps.length === 1 ? 'grid-cols-1' : steps.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'}`} data-testid="rank-podium">
        {order.map((i) => {
          const s = steps[i]
          const height = STEP_MIN + Math.round((Math.abs(s.value) / widest) * (STEP_MAX - STEP_MIN))
          return (
            <div key={s.key} role="listitem" className={`flex min-w-0 flex-col items-stretch ${steps.length === 3 && i === 0 ? FIRST_OVER : ''}`} data-testid="rank-podium-step" data-place={s.place ?? undefined} data-mine={s.mine ? '' : undefined}>
              <Plate
                name
                className={`w-full ${s.mine ? 'border-brass! shadow-halo!' : ''}`}
                label={
                  <span className="flex items-center gap-1.5">
                    {i === 0 && <Icon name="trophy" size={16} className="shrink-0 text-accent" aria-hidden="true" />}
                    {s.nation === null ? <FlagSlot /> : <Flag code={s.nation} name={nationNameOf(nationByCode, s.nation)} />}
                    <span className={`font-bold tabular-nums ${s.mine ? 'text-accent' : 'text-ink'}`}>{s.text}</span>
                  </span>
                }
              >
                <span className="block [overflow-wrap:anywhere]" data-testid="rank-podium-name">
                  {s.name}
                </span>
              </Plate>
              <Step height={height} place={s.place} mine={s.mine} />
            </div>
          )
        })}
      </div>
    </PortLead>
  )
}

/** The step heights of a bare podium (second · first · third), px: the classic shape, no figure behind it. */
const BARE = [36, 56, 24] as const

/** THE BARE PODIUM: three empty steps on the roadstead in the podium's shape, and one plate that says no one leads. No place, no name. */
function EmptyPodium({ label }: { label: string }) {
  const t = useT()
  return (
    <PortLead label={`${label}: ${t('rank.podiumEmpty')}`} size="tall" data-testid="rank-lead">
      <div className="flex w-full flex-col items-center gap-1.5" data-testid="rank-podium" data-empty="">
        <Plate label={<Icon name="trophy" size={16} className="text-ink-faint" aria-hidden="true" />}>{t('rank.podiumEmpty')}</Plate>
        <div className="grid w-full max-w-xs grid-cols-3 items-end gap-1.5" aria-hidden="true">
          {BARE.map((h, i) => (
            <Step key={i} height={h} place={null} mine={false} />
          ))}
        </div>
      </div>
    </PortLead>
  )
}

/** YOUR LINE, PINNED: the first thing under the podium, a whole line of the list (no wider than a row may be). */
export function Pinned({ children }: { children: ReactNode }) {
  return (
    <div className="col-span-full mb-2 max-w-[36rem]" data-testid="rank-pinned">
      {children}
    </div>
  )
}

/** ONE LINE OF A BOARD: the place, the flag and the whole name, the figure, and under them a bar against the board's first row. */
export function BoardRow({
  place,
  name,
  nation,
  value,
  text,
  widest,
  mine,
  tone,
  caption,
  pinned = false,
  folds,
  onClick,
  ...rest
}: {
  place: number | null
  name: ReactNode
  nation: string | null
  value: number
  text: string
  /** The magnitude the bar is measured against (the board's first row). */
  widest: number
  mine: boolean
  /** The bar's meaning (`accent` for yours by default; `success`/`danger` for a gain or a loss). */
  tone?: BarTone
  /** A short caption beside the bar (a country's home and won, the cities a company is mayor of). */
  caption?: ReactNode
  /** Your line at the head of the list: a gold edge as well as the gold wash. */
  pinned?: boolean
  /** The row opens its paper under itself: whether that paper stands now (`Row folds`). */
  folds?: boolean
  onClick?: () => void
} & { 'data-testid'?: string }) {
  const nationByCode = useWorld((s) => s.nationByCode)
  const pct = widest > 0 ? (Math.abs(value) / widest) * 100 : 0
  return (
    <Row
      mark={place === null ? undefined : <Figure value={formatInt(place)} tone={mine ? 'accent' : 'faint'} className="w-7 justify-end" />}
      label={
        <span className="flex min-w-0 items-center gap-2">
          {nation === null ? <FlagSlot /> : <Flag code={nation} name={nationNameOf(nationByCode, nation)} />}
          <span className="min-w-0">{name}</span>
        </span>
      }
      value={<Figure value={text} tone={mine ? 'accent' : 'ink'} />}
      tone={mine ? 'accent' : 'default'}
      chevron={onClick !== undefined}
      // ONE FIGURE COLUMN (owner, 2026-11-12): a row without the chevron keeps the chevron's room
      className={`${onClick === undefined ? 'pr-8' : ''} ${pinned ? 'ring-1 ring-accent/50 ring-inset' : ''}`}
      wholeName
      hairline={false}
      folds={folds}
      onClick={onClick}
      {...rest}
    >
      {caption !== undefined && caption !== null && <span className="block text-t-caption text-ink-faint">{caption}</span>}
      <Bar pct={pct} tone={tone ?? (mine ? 'accent' : 'neutral')} className="mt-1" />
    </Row>
  )
}

/** A BOARD'S PAGE (renewal 2026-12-03): its picture (the podium) leads across a phone and heads the desk's column on a wide glass;
 *  the list is the page's main column, the desk's blocks its side. One layout for the four boards. */
export function BoardPage({ picture, main, side, ...rest }: { picture?: ReactNode; main: ReactNode; side: ReactNode } & { 'data-testid'?: string }) {
  const wide = useWide()
  return (
    <>
      {!wide && picture}
      <PageSplit
        main={main}
        side={
          <>
            {wide && picture}
            {side}
          </>
        }
        {...rest}
      />
    </>
  )
}
