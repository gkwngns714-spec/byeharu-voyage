import { FigurePair, Hairline, NAME_HEAD_CLASS, Note, Segmented, type SegmentSpec } from '../components/ui'
import { formatCountdown, formatDucats, formatInt } from '../lib/format'
import type { BattleRead, BattleStanceWord, Refusal } from '../lib/rpc'
import { useT } from '../lib/i18n'
import { FightLog } from './FightLog'
import { parseFightLog } from './fightLines'

// THE BATTLE CARD'S FACE (0357; src/live/BattleCard.tsx says the whole of it). No clock, no network and no store of
// its own: it draws one read at one instant of the server's clock, so tests/battle.card.spec.ts can render it in Node.
// The log is the one `FightLog`. Nothing here computes a round, a chance or an outcome.
// 0364: A WATCHER'S READ (`world.fight`, `read.watch`) is drawn by this same face: the clock and the log, no stance
// (none is served), no loot and no hands (they are hers alone), and the two sides named, not You and Them.
// 0395: AN ARMADA'S BATTLE (`read.armada`, `read.fleets`): her name, every fleet of hers on her side by its whole name,
// the stance said to act for all of them (the server keeps one stance a side) and, once it is over, each fleet's share
// as the server counted it. A fleet that fights alone serves none of it and the card is what it was.
// IN THE PORT'S LANGUAGE (renewal slice 2, 2026-12-04; b-port.md "the desk: figures with no boxes, brass hairlines"): no label-and-
// figure rows. The head is the foe's name (the name face) under its word, and the word the server judged her odds by; while it is
// fought, the next round's clock is the card's one big figure, the navy's clock beside it, and the stance one set of faces (a press
// only selects: the faces never move, the server's answer lights one); once over, Loot and Crew lost stand as figures, side by side.
// Brass hairlines part the blocks; every block keeps its place whatever the read says, so a late read moves nothing above it.

const STANCES: readonly BattleStanceWord[] = ['FIGHT', 'FLEE', 'PAY']
const RANGE_KEY = { LONG: 'fight.rangeL', MEDIUM: 'fight.rangeM', CLOSE: 'fight.rangeC' } as const
// THE NAVY'S LINE of a finished battle is one of four server sentences (public.navy_close, 0333), English only. Each has its word here, so a Korean card does not end in
// an English sentence; a sentence this bundle does not know is printed as the server wrote it.
const NAVY_LINE = {
  'The navy came up before it ended.': 'fight.navyCame',
  'The navy came too late.': 'fight.navyLate',
  "Her country's ship fought alone.": 'fight.navyAlone',
  'No navy came.': 'fight.navyNone',
} as const

export function BattleView({
  read,
  nowMs,
  refusal = null,
  onStance,
  navyAt = null,
  className = '',
}: {
  read: BattleRead
  /** The server's clock now, in ms. */
  nowMs: number
  /** 0333: when the first ship of the other side's country reaches the battle (her fleet's own `navy_at`, served by world.fleets). Null: none is coming, or none in time. */
  navyAt?: string | null
  refusal?: Refusal | null
  onStance?: (stance: BattleStanceWord) => void
  className?: string
}) {
  const t = useT()
  if (!read.on || !read.battle) return null
  const fighting = read.status === 'FIGHTING'
  const watch = read.watch === true
  const log = parseFightLog(read.log, { open: true })
  const may = STANCES.filter((s) => (read.may ?? []).includes(s))
  const segments: SegmentSpec<BattleStanceWord>[] = may.map((id) => ({
    id,
    label: <span data-testid={`battle-stance-${id}`}>{t(id === 'FLEE' ? 'fight.orderFlee' : id === 'PAY' ? 'fight.orderPay' : 'fight.orderFight')}</span>,
  }))
  const nextMs = read.next_at ? Date.parse(read.next_at) : NaN
  const range = read.next_range === 'LONG' || read.next_range === 'MEDIUM' || read.next_range === 'CLOSE' ? read.next_range : null
  const next = range ? `${t('fight.round')} ${formatInt((read.rounds_done ?? 0) + 1)} · ${t(RANGE_KEY[range])}` : t('fight.boarding')
  const navyMs = navyAt ? Date.parse(navyAt) : NaN
  const fleets = !watch && read.armada ? (read.fleets ?? []) : []
  const shareOf = (id: string) => (fighting ? undefined : (read.shares ?? []).find((s) => s.fleet === id))

  return (
    <div className={`flex flex-col gap-3 pb-2 ${className}`} data-testid="battle-card" data-status={read.status} data-stance={read.stance} data-rounds-done={read.rounds_done ?? 0} data-watch={watch || undefined}>
      {(!watch || read.word) && (
        <div className="flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-2">
          {!watch && (
            <span className="flex min-w-0 flex-col">
              <span className="text-t-caption text-ink-muted">{t('fight.battle')}</span>
              <span className={NAME_HEAD_CLASS} data-name="" data-testid="battle-foe">
                {read.foe ?? ''}
              </span>
            </span>
          )}
          {read.word && <FigurePair label={t('map.attackFoe')} value={<span data-testid="battle-word" data-word={read.word}>{t(`map.attackWord_${read.word}`)}</span>} align="end" />}
        </div>
      )}
      {fleets.length > 0 && (
        <div className="flex flex-col gap-2" data-testid="battle-armada" data-fleets={fleets.length}>
          <Hairline />
          <FigurePair label={t('fight.armada')} value={<span className="font-name break-words whitespace-normal" data-name="" data-testid="battle-armada-name">{read.armada}</span>} />
          {fleets.map((f) => {
            const share = shareOf(f.id)
            return (
              <div key={f.id} className="flex min-w-0 items-start justify-between gap-3" data-testid="battle-armada-row" data-lead={f.lead || undefined}>
                <span className="flex min-w-0 flex-col">
                  <span className="font-name text-t-body font-bold break-words" data-name="" data-testid="battle-armada-fleet">
                    {f.name}
                  </span>
                  <span className="break-words text-t-caption text-ink-muted">
                    {t('fight.shipsN', { n: formatInt(f.ships) })}
                    {share && (
                      <span data-testid="battle-armada-share">
                        {' · '}
                        {t('fight.crewLost')} {formatInt(share.crew_lost)} · {t('fight.hullLost')} {formatInt(Math.round(share.hull_lost))}
                      </span>
                    )}
                  </span>
                </span>
                {share && <FigurePair label={t('fight.loot')} value={<span data-testid="battle-armada-loot">{formatDucats(share.loot)}</span>} align="end" />}
              </div>
            )
          })}
        </div>
      )}
      {fighting && (
        <>
          <Hairline />
          <div className="flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <FigurePair label={next} value={<span data-testid="battle-clock">{formatCountdown(nextMs - nowMs)}</span>} size="figure" data-testid="battle-next" />
            {/* the navy she was told of before the press is still on its way: its own clock, until it is there (then the log says "Navy joined") */}
            {!watch && navyMs > nowMs && (
              <FigurePair label={t('map.attackNavy')} value={<span data-testid="battle-navy-clock">{formatCountdown(navyMs - nowMs)}</span>} size="figure" align="end" data-testid="battle-navy-coming" />
            )}
          </div>
          {read.stance && segments.length > 1 && (
            <div className="flex flex-col gap-2">
              <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-t-caption">
                <span className="text-ink-muted">{t('fight.stance')}</span>
                <span className="text-ink-faint">
                  {fleets.length > 0 && <span data-testid="battle-stance-all">{t('fight.stanceAll')} · </span>}
                  {t('fight.nextRound')}
                </span>
              </p>
              <Segmented segments={segments} value={read.stance} onChange={(s) => onStance?.(s)} label={t('fight.stance')} fill columns={segments.length === 3 ? 3 : 2} />
            </div>
          )}
        </>
      )}
      {refusal && (
        <Note tone="danger" code={refusal.code} data-testid="battle-refusal">
          {refusal.sentence}
        </Note>
      )}
      {log && <FightLog log={log} loss={null} watch={watch} />}
      {!fighting && !watch && (
        <>
          <Hairline />
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-6 gap-y-2">
            {/* 0374: the loot follows the share of her own hull she lost in the fight (the log's Lost line, just above): said here, where the figure is read */}
            <span className="flex min-w-0 flex-col">
              <FigurePair label={t('fight.loot')} value={<span data-testid="battle-loot">{formatDucats(read.loot ?? 0)}</span>} size="figure" />
              <span className="text-t-caption text-ink-faint" data-testid="battle-loot-rule">
                {t('fight.lootRule')}
              </span>
            </span>
            <FigurePair label={t('fight.crewLost')} value={<span data-testid="battle-crew-lost">{formatInt(read.crew_lost ?? 0)}</span>} size="figure" align="end" />
          </div>
          {read.navy && (
            <p className="text-t-caption text-ink-muted" data-testid="battle-navy">
              {read.navy in NAVY_LINE ? t(NAVY_LINE[read.navy as keyof typeof NAVY_LINE]) : read.navy}
            </p>
          )}
        </>
      )}
    </div>
  )
}
