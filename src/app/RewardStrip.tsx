import { useEffect, useRef } from 'react'
import { Icon, KEEP_WORDS_CLASS, glassBesideRailClass, masteredTone } from '../components/ui'
import { formatInt } from '../lib/format'
import { str } from '../lib/json'
import { useLocale, useT } from '../lib/i18n'
import { worldLevels, type FirstVoyageCode, type LedgerEvent, type LevelsView, type MasterySale } from '../lib/rpc'
import { Mark } from '../live/LevelTiles'
import { levelName, levelOpens } from '../live/levelWords'
import { saleMasteryOf } from '../live/goodsMastery'
import { MasteryUpChip } from '../live/MasteryUp'
import { useServedRead } from '../live/useServedRead'
import { shown } from './launchList'
import { goodWordOf, useWorld } from '../live/worldStore'
import { useArrivalShown } from './arrivalShown'
import { levelLines, type LevelLine } from './levelLines'
import { pushReward, shiftReward, useRewardQueue } from './rewardQueue'

// THE REWARD STRIP (roadmap 2026-11-23 slices 10 and 11, rebuilt 2026-12-14). A level crossed and a good's mastery risen at the quay
// used to be a card over the glass's middle and a toast over its foot; both drew over whatever page she was on and ghosted through the
// Trade basket (the UI audit, 2026-12-14). Now both are one line of the TOP BAR, drawn over the bar's own place and nowhere else
// (the bar is chrome: its purse and clocks come back by themselves), one reward at a time from the one queue (rewardQueue.ts).
//
// IT READS FACTS THE SERVER ALREADY REPORTS, once: the events new since the first ready read of this page (the baseline: a page load
// announces nothing it already had). A LEVEL_UP event (0356) is a level; a SOLD event whose mastery rose, and which is not one of an
// arrival's sales (the arrival card says those), is a mastery. What a level opens is the cached levels read (`worldLevels`), asked
// only while its line is up.
//
// IT TAKES NO PRESS (pointer-events none) and goes by itself. THE SALE FIRST, THE LEVEL NEXT (play reviews of 2026-12-06): while the
// arrival card stands (arrivalShown.ts) the queue waits and its clock does not run.

const SHOWN_MS = 4_500

export function RewardStrip() {
  const seen = useRef<Set<string> | null>(null)
  const held = useArrivalShown((s) => s.shown)
  const front = useRewardQueue((s) => s.queue[0] ?? null)

  useEffect(() => {
    const read = (s: ReturnType<typeof useWorld.getState>) => {
      if (s.phase !== 'ready') return
      if (seen.current === null) {
        seen.current = new Set(s.events.map((e) => e.id))
        return
      }
      const fresh: LedgerEvent[] = s.events.filter((e) => !seen.current!.has(e.id))
      if (fresh.length === 0) return
      fresh.forEach((e) => seen.current!.add(e.id))
      const lines = levelLines(fresh)
      if (lines.length > 0) pushReward({ kind: 'level', lines })
      const arrived = fresh.filter((e) => e.kind === 'VOYAGE_REPORT')
      for (const e of fresh) {
        if (arrived.some((r) => str(r.payload, 'fleet') === str(e.payload, 'fleet') && str(r.payload, 'to') === str(e.payload, 'port'))) continue
        const m = saleMasteryOf(e)
        if (m && m.up) pushReward({ kind: 'mastery', m })
      }
    }
    read(useWorld.getState())
    return useWorld.subscribe(read)
  }, [])

  const id = front?.id ?? null
  useEffect(() => {
    if (id === null || held) return
    const timer = window.setTimeout(() => shiftReward(id), SHOWN_MS)
    return () => window.clearTimeout(timer)
  }, [id, held])

  if (front === null || held) return null
  return (
    <div
      className={`pointer-events-none ${glassBesideRailClass()} top-0 z-60 flex min-h-[var(--bar-row)] items-center bg-surface-2 px-4 shadow-float`}
      data-testid="reward-strip"
      role="status"
      aria-live="polite"
    >
      <div key={front.id} className="bv-fade-in flex min-w-0 flex-1 items-center gap-3">
        {front.kind === 'level' ? front.lines.map((l) => <LevelItem key={l.track} line={l} />) : front.kind === 'mastery' ? <MasteryItem m={front.m} /> : <CoinsItem ducats={front.ducats} steps={front.steps} />}
      </div>
    </div>
  )
}

function LevelItem({ line }: { line: LevelLine }) {
  const t = useT()
  const locale = useLocale()
  const read = useServedRead<LevelsView>(shown('levels') ? 'levels' : null, () => worldLevels(), { name: 'worldLevels' })
  const v = read.view
  const skill = v && v.company ? (v.level_skills.skills.find((s) => s.code === line.track) ?? null) : null
  const name = levelName(locale, line.track, skill?.word)
  const crossed = Array.from({ length: line.level - line.low + 1 }, (_, i) => line.low + i)
  const opened = skill ? [...new Set(crossed.flatMap((n) => levelOpens(locale, n, skill.benefits)))] : []
  const gift = line.reputation > 0 ? t('command.lvGiftAt', { n: formatInt(line.reputation) }) : null
  const said = [...opened, ...(gift ? [gift] : [])].join(' · ')
  return (
    <div className="flex min-w-0 items-center gap-2" data-testid="level-up-row" data-track={line.track} data-level={line.level}>
      <span className="bv-level-pop inline-flex shrink-0 text-accent" aria-label={t('books.levelRing', { track: name, n: formatInt(line.level) })}>
        <Mark code={line.track} size={28} />
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="flex items-baseline gap-1.5">
          <span className={`${KEEP_WORDS_CLASS} text-t-label text-ink`}>{name}</span>
          <span className="text-t-card font-semibold tabular-nums text-accent" data-testid="level-up-level">
            {formatInt(line.level)}
          </span>
          <Icon name="levelUp" size={14} className="shrink-0 self-center text-accent" />
        </span>
        {said !== '' && (
          <span className="truncate text-t-caption text-ink-muted" data-testid="level-up-opened">
            {said}
          </span>
        )}
      </span>
    </div>
  )
}

/** A starter step's coins (useStarterPay.ts). */
function CoinsItem({ ducats, steps }: { ducats: number; steps: readonly FirstVoyageCode[] }) {
  const t = useT()
  return (
    <div className="flex min-w-0 items-center gap-2" data-testid="starter-paid" data-ducats={ducats} data-steps={steps.join(' ')}>
      <Icon name="coin" size={18} className="shrink-0 text-accent" />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className={`${KEEP_WORDS_CLASS} text-t-label font-semibold text-success`}>{t('trade.fvPaid', { ducats: formatInt(ducats) })}</span>
        {/* what the coins were for: each step the read paid, in the server's order */}
        {steps.length > 0 && (
          <span className={`${KEEP_WORDS_CLASS} text-t-caption text-ink-muted`} data-testid="starter-paid-for">
            {steps.map((code) => t(`trade.fvFor_${code}`)).join(' · ')}
          </span>
        )}
      </span>
    </div>
  )
}

function MasteryItem({ m }: { m: MasterySale }) {
  return (
    <div className="flex min-w-0 items-center gap-2" data-testid="mastery-toast" data-good={m.good} data-level={m.level}>
      <MasteryUpChip m={m} className="text-t-label" />
      <span className={`${KEEP_WORDS_CLASS} text-t-label ${masteredTone(m.next === null, 'text-ink')}`}>{goodWordOf(m.good)}</span>
    </div>
  )
}
