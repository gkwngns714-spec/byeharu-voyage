import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Bar, Crate, DeskBlock, Flag, Icon, KEEP_WORDS_CLASS, Segmented, ShipMark, Skeleton, categoryLabel, goodIcon, hullOfTier, Portrait, type IconName } from '../../components/ui'
import { useMasteryLevels } from '../../live/goodsMastery'
import { formatInt } from '../../lib/format'
import { properName, useLocale, useT, type Locale, type TKey } from '../../lib/i18n'
import type { LogbookView } from '../../lib/rpc'
import { nationWordOf, useWorld } from '../../live/worldStore'
import { tabWord } from '../../app/navTabs'
import { readyLogbook, useLogbook } from './useLogbook'

// THE LOGBOOK (0478, roadmap 2026-11-23 slice 9: "The logbook: discovery and collections"; redrawn 2026-12-04 in the port's
// language). A page of counts drawn as collections: six totals, each a mark, its figure and a thick bar, then one collection at a
// time, each set a block of the desk with its bar and a grid of slots. A slot she has is lit (a harbour by its country's flag, a
// good by its crate, a hull by her drawn hull under sail, a captain by his face); one she has not is its silhouette.
//
// ONE READ, NOTHING WORKED OUT: `world.logbook()` serves every count, every list in order and what she has seen. Dark it serves
// {on: false} and nothing here is drawn, the door on You included. Names come from the world the client already holds (ports,
// goods, ship classes) in the viewer's language; a code the client does not know is drawn by its code.

type Ready = Extract<LogbookView, { company: true }>
type Collection = 'harbours' | 'goods' | 'hulls' | 'captains'

/** The logbook page's route: the one spelling every door to it uses. */
export const LOGBOOK_ROUTE = '/logbook'

const TOTALS: readonly { key: keyof Ready['totals']; icon: IconName; word: TKey }[] = [
  { key: 'harbours', icon: 'anchor', word: 'logbook.harbours' },
  { key: 'goods', icon: 'crate', word: 'logbook.goods' },
  { key: 'seas', icon: 'waves', word: 'logbook.seas' },
  { key: 'hulls', icon: 'ship', word: 'logbook.hulls' },
  { key: 'captains', icon: 'person', word: 'logbook.captains' },
]

const fill = (n: number, of: number) => (of > 0 ? (100 * n) / of : 0)

/** The six totals (harbours, goods, seas, hulls, captains, sets done): a mark and its word, her count of the whole, and a bar.
 *  `door`: the compact form on You (thin bars, smaller figures). */
function Totals({ v, door = false }: { v: Ready; door?: boolean }) {
  const t = useT()
  const cells: { key: string; icon: IconName; word: string; n: number; of: number }[] = [
    ...TOTALS.map((x) => ({ key: x.key, icon: x.icon, word: t(x.word), n: v.totals[x.key].n, of: v.totals[x.key].of })),
    { key: 'sets', icon: 'laurel', word: t('logbook.sets'), n: v.sets.done, of: v.sets.of },
  ]
  return (
    <span className="@container block">
      <span className={`grid grid-cols-2 gap-x-4 gap-y-3 @sm:grid-cols-3 ${door ? '' : '@3xl:grid-cols-6'}`} data-testid="logbook-totals">
        {cells.map((c) => (
          <span key={c.key} className="flex min-w-0 flex-col gap-1" data-testid={`logbook-total-${c.key}`} data-n={c.n} data-of={c.of}>
            <span className="flex min-w-0 items-center gap-1.5">
              <Icon name={c.icon} size={18} className={`shrink-0 ${c.n > 0 ? 'text-accent' : 'text-ink-faint'}`} />
              <span className="min-w-0 flex-1 text-t-caption break-words text-ink-muted">{c.word}</span>
            </span>
            <span className="flex items-baseline gap-1 tabular-nums">
              <span className={`${door ? 'text-t-title' : 'text-t-figure'} leading-none font-bold text-ink`}>{formatInt(c.n)}</span>
              <span className="text-t-caption text-ink-muted">/ {formatInt(c.of)}</span>
            </span>
            <Bar pct={fill(c.n, c.of)} size={door ? 'thin' : 'md'} tone="accent" label={t('logbook.ring', { what: c.word, n: formatInt(c.n), of: formatInt(c.of) })} />
          </span>
        ))}
      </span>
    </span>
  )
}

/** THE DOOR ON YOU: the totals, compact; the block is one press to the page. Dark (or no company): nothing at all. */
export function LogbookDoor() {
  const t = useT()
  const locale = useLocale()
  const v = readyLogbook(useLogbook().view)
  if (!v) return null
  return (
    <DeskBlock icon="compass" title={t('logbook.title')} aside={<Icon name="chevron" size={16} className="text-ink-muted" />} data-testid="you-logbook">
      <Link to={LOGBOOK_ROUTE} className="-m-1 block min-h-11 rounded-control p-1 hover:bg-surface-2" aria-label={tabWord(locale, LOGBOOK_ROUTE)} data-testid="you-logbook-door">
        <Totals v={v} door />
      </Link>
    </DeskBlock>
  )
}

/** THE PAGE'S BODY: the totals, the choice of collection, and its sets. Choosing a collection changes the sets listed under the
 *  choice; the totals and the choice itself stay where they are. */
export function LogbookBody() {
  const t = useT()
  const read = useLogbook()
  const v = readyLogbook(read.view)
  const [shown, setShown] = useState<Collection>('harbours')
  if (!v) {
    return <div data-testid="logbook">{read.loading ? <Skeleton className="h-[200px] w-full" /> : null}</div>
  }
  return (
    <div className="flex min-w-0 flex-col gap-4" data-testid="logbook">
      <Totals v={v} />
      <Segmented<Collection>
        label={t('logbook.title')}
        fill
        value={shown}
        onChange={setShown}
        segments={[
          { id: 'harbours', label: t('logbook.harbours') },
          { id: 'goods', label: t('logbook.goods') },
          { id: 'hulls', label: t('logbook.hulls') },
          { id: 'captains', label: t('logbook.captains') },
        ]}
      />
      {shown === 'harbours' && <HarbourSets v={v} />}
      {shown === 'goods' && <GoodSets v={v} />}
      {shown === 'hulls' && <HullSets v={v} />}
      {shown === 'captains' && <CaptainSet v={v} />}
    </div>
  )
}

/** One set: its name, her count of it and Done (or what finishing it pays), a thick bar, then its slots. */
function SetBlock({
  code,
  name,
  n,
  of,
  done,
  reward,
  children,
}: {
  code: string
  name: string
  n: number
  of: number
  done?: boolean
  reward?: string | null
  children: ReactNode
}) {
  const t = useT()
  return (
    <section className="min-w-0 border-t border-hairline pt-3" data-card="" data-testid="logbook-set" data-code={code} data-n={n} data-of={of} data-done={done ? 'true' : 'false'}>
      <div className="mb-1.5 flex min-w-0 flex-wrap items-baseline gap-x-3">
        <p className={`${KEEP_WORDS_CLASS} min-w-0 flex-1 text-t-body font-semibold text-ink`}>{name}</p>
        {done ? (
          <span className="bv-level-pop inline-flex shrink-0 items-center gap-1 text-t-label font-semibold text-accent">
            <Icon name="laurel" size={16} />
            {t('logbook.done')}
          </span>
        ) : null}
        <span className="shrink-0 text-t-body font-bold tabular-nums text-ink">{t('logbook.of', { n: formatInt(n), of: formatInt(of) })}</span>
      </div>
      <Bar pct={fill(n, of)} tone="accent" label={t('logbook.ring', { what: name, n: formatInt(n), of: formatInt(of) })} />
      {!done && reward ? <p className="mt-1 text-t-caption text-ink-faint">{reward}</p> : null}
      <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">{children}</div>
    </section>
  )
}

/** One slot: lit when she has it, a silhouette when not. Its name is its tooltip and its accessible name. 0479: a good she has
 *  sold carries its mastery level (`data-level`). */
function Slot({ seen, name, level, children }: { seen: boolean; name: string; level?: number; children: ReactNode }) {
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      data-testid="logbook-slot"
      data-seen={seen ? 'true' : 'false'}
      data-level={level}
      className={`relative flex aspect-square items-center justify-center overflow-hidden rounded-plate ring-1 ring-inset ${
        seen ? 'bg-surface-2 text-accent ring-plate-edge' : 'bg-night-deep text-ink-faint ring-edge'
      }`}
    >
      <span className={seen ? 'flex' : 'flex opacity-45 grayscale'} aria-hidden="true">
        {children}
      </span>
      {level !== undefined && (
        <span className="absolute right-0 bottom-0 rounded-tl-plate bg-night-deep px-1 text-t-caption leading-4 font-bold tabular-nums text-accent" aria-hidden="true">
          {formatInt(level)}
        </span>
      )}
    </span>
  )
}

const pctWord = (share: number) => formatInt(Math.round(share * 100))

function HarbourSets({ v }: { v: Ready }) {
  const t = useT()
  const locale = useLocale()
  const portByCode = useWorld((s) => s.portByCode)
  const seen = new Set(v.seen.harbours)
  const seas = new Set(v.seen.seas)
  const reward = t('logbook.reward', { rep: formatInt(v.reward.rep), pct: pctWord(v.reward.region_cut) })
  return (
    <>
      {/* the seas she has sailed: one dot a sea, no set and no reward */}
      <DeskBlock
        icon="waves"
        title={t('logbook.seas')}
        aside={<span className="text-t-body font-bold tabular-nums text-ink">{t('logbook.of', { n: formatInt(v.totals.seas.n), of: formatInt(v.totals.seas.of) })}</span>}
        data-testid="logbook-seas"
      >
        <div className="flex flex-wrap gap-1.5" data-n={v.totals.seas.n} data-of={v.totals.seas.of}>
          {v.seas.map((s) => {
            const name = properName('sea', s.name, s.name, locale)
            const lit = seas.has(s.code)
            return (
              <span
                key={s.code}
                role="img"
                aria-label={name}
                title={name}
                data-testid="logbook-sea"
                data-seen={lit ? 'true' : 'false'}
                className={`h-3 w-3 rounded-full ${lit ? 'bg-info' : 'bg-night-deep ring-1 ring-ink-faint/40'}`}
              />
            )
          })}
        </div>
      </DeskBlock>
      {v.regions.map((r) => (
        <SetBlock key={r.code} code={r.code} name={properName('region', r.code, r.name, locale)} n={r.n} of={r.of} done={r.done} reward={reward}>
          {r.harbours.map((code) => {
            const p = portByCode[code]
            const lit = seen.has(code)
            const name = p?.name ?? code
            return (
              <Slot key={code} seen={lit} name={name}>
                {lit && p?.nation ? <Flag code={p.nation} name={nationWordOf(p.nation)} size="title" /> : <Icon name="anchor" size={20} />}
              </Slot>
            )
          })}
        </SetBlock>
      ))}
    </>
  )
}

function GoodSets({ v }: { v: Ready }) {
  const t = useT()
  const goodByCode = useWorld((s) => s.goodByCode)
  const mastery = useMasteryLevels()
  const seen = new Set(v.seen.goods)
  const reward = t('logbook.rewardKind', { rep: formatInt(v.reward.rep), pct: pctWord(v.reward.kind_cut) })
  return (
    <>
      {v.kinds.map((k) => (
        <SetBlock key={k.code} code={k.code} name={categoryLabel(k.code)} n={k.n} of={k.of} done={k.done} reward={reward}>
          {k.goods.map((code) => {
            const name = goodByCode[code]?.name ?? code
            const lit = seen.has(code)
            // 0479: a good she has sold carries its mastery level on its crate
            const m = lit ? mastery.of(code) : null
            return (
              <Slot key={code} seen={lit} name={m ? `${name} · ${t('mastery.up', { n: m.level })}` : name} level={m ? m.level : undefined}>
                {lit ? <Crate code={code} category={k.code} size="sm" /> : <Icon name={goodIcon(code, k.code)} size={22} />}
              </Slot>
            )
          })}
        </SetBlock>
      ))}
    </>
  )
}

/** The served family names (ship_classes.family) in her language; a family this build does not know is printed as served. */
const FAMILY_WORD: Readonly<Record<string, TKey>> = {
  Western: 'logbook.famWestern',
  'East Asian': 'logbook.famEastAsian',
  'Indian Ocean': 'logbook.famIndian',
  Mediterranean: 'logbook.famMed',
}

function familyWord(t: ReturnType<typeof useT>, family: string): string {
  const k = FAMILY_WORD[family]
  return k ? t(k) : family
}

function hullName(locale: Locale, name: string): string {
  return properName('hull', name, name, locale)
}

function HullSets({ v }: { v: Ready }) {
  const t = useT()
  const locale = useLocale()
  const classes = useWorld((s) => s.snapshot?.ship_classes)
  const byCode = new Map((classes ?? []).map((c) => [c.code, c]))
  const seen = new Set(v.seen.hulls)
  return (
    <>
      {v.families.map((f) => (
        <SetBlock key={f.code} code={f.code} name={familyWord(t, f.code)} n={f.n} of={f.of}>
          {f.hulls.map((code) => {
            const c = byCode.get(code)
            const lit = seen.has(code)
            const tier = c?.tier
            return (
              <Slot key={code} seen={lit} name={c ? hullName(locale, c.name) : code}>
                <ShipMark hull={hullOfTier(tier === 1 || tier === 2 || tier === 3 || tier === 4 ? tier : null)} sails={lit ? 'set' : 'furled'} size={38} />
              </Slot>
            )
          })}
        </SetBlock>
      ))}
    </>
  )
}

function CaptainSet({ v }: { v: Ready }) {
  const t = useT()
  const seen = new Set(v.seen.captains)
  return (
    <SetBlock code="captains" name={t('logbook.captains')} n={v.totals.captains.n} of={v.totals.captains.of}>
      {v.captains.map((c) => {
        const lit = seen.has(c.code)
        return (
          <Slot key={c.code} seen={lit} name={c.name}>
            <Portrait role={null} tint={lit ? 'var(--color-accent)' : 'var(--color-ink-faint)'} seed={c.code} size={34} label={c.name} />
          </Slot>
        )
      })}
    </SetBlock>
  )
}
