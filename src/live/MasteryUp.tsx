import { Facts, Icon, MasteryRing, goodIcon, masteredTone } from '../components/ui'
import { useT } from '../lib/i18n'
import type { MasterySale } from '../lib/rpc'
import { useWorld } from './worldStore'
import { masteryGives, useMasteryLevels } from './goodsMastery'

// A GOOD'S MASTERY ROSE (0479, roadmap 2026-11-23 slice 11). The server says it on the SOLD event (`mastery.up`); this draws it:
//   THE CHIP under an arrival card's sale line (ArrivalCard.tsx): the good's mark in its level ring, popping, and "Mastery 3";
//   THE REWARD STRIP's line for a sale with no arrival card (a press of Sell at the quay): src/app/RewardStrip.tsx, in the top bar.
// Nothing is worked out here: the level is the server's. Dark the event carries no mastery and nothing is drawn.

/** The ring's top: the served ladder's, else (the read not yet landed) the level itself at the top, or one past it. */
function topOf(levelsTop: number, m: MasterySale): number {
  if (levelsTop > 0) return levelsTop
  return m.next === null ? m.level : m.level + 1
}

/** A sale that raised a good's mastery: its mark in the level ring (popping), and the level's word. */
export function MasteryUpChip({ m, className = '' }: { m: MasterySale; className?: string }) {
  const t = useT()
  const levels = useMasteryLevels()
  const goodByCode = useWorld((s) => s.goodByCode)
  const g = goodByCode[m.good]
  const name = g?.name ?? m.good
  const top = topOf(levels.top, m)
  const at = m.next === null
  return (
    <span className={`inline-flex items-center gap-1.5 text-t-caption text-accent ${className}`} data-testid="mastery-up" data-good={m.good} data-level={m.level}>
      <MasteryRing level={m.level} top={top} size={26} label={t('mastery.ring', { good: name, n: m.level, top })} className="bv-level-pop">
        <Icon name={goodIcon(m.good, g?.category ?? '')} size={14} />
      </MasteryRing>
      <span className="min-w-0">
        <span className={`font-semibold ${masteredTone(at, '')}`}>{t('mastery.up', { n: m.level })}</span>
        {/* what the level won gives her (the served steps; nothing while the read has not landed) */}
        <Facts className="block font-normal text-ink-muted" items={masteryGives(t, levels, m.level)} />
      </span>
    </span>
  )
}
