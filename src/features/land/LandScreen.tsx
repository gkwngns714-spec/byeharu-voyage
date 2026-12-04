import { useState } from 'react'
import { Note, Segmented, Sheet, Skeleton, useWide } from '../../components/ui'
import { worldLand, type LandView } from '../../lib/rpc'
import { useServedRead } from '../../live/useServedRead'
import { levelName } from '../../live/levelWords'
import { tabWord } from '../../app/navTabs'
import { useLocale, useT } from '../../lib/i18n'
import { PartyFace } from './PartyFace'
import { SkillFace } from './SkillFace'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE LAND TAB (0455; docs/design/land-2026-11.md 6.7; the owner, 2026-11-16: "sending expeditions to land site (mountains), for
// minerals like rs3" ... "this will be a proper MMORPG game, meaning it will be shared with other people - same timeline").
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// ONE READ, NO SUM. Everything here is `world.land(skill)`: the party and where it is (public.land_progress at the read's instant), the
// skill's level, its jobs as public.land_terms judges each now (open or short, home or far, the passage, a turn, the trip), the home
// Storage, the tools, who else is on the land. No time, haul, level or price is worked out here; the countdown is drawn from the
// served instant, as an arrival's is.
//
// THE FACES, one strip that wraps (never scrolls sideways): Party (the screen looked at most) and one face a skill. A new skill is a
// new face from the same SkillFace: it draws whatever jobs the server serves. 0461: the skills are the server's (`skills`, the land
// skills open now: Mining, and Smithing once its own switch is lit); the strip is drawn from the Mining read, which every face keeps,
// so a press on the strip never re-flows it; a skill other than Mining is its own read, asked only while its face is shown.
//
// THE PRESS LAW (renewal slice 2): a press only selects. A job's row unfolds its paper in place under it and the row under the finger
// never moves (SkillFace); Collect and Call home are buttons whose place does not change; a refusal is said in a place always there.
//
// DARK (land_enabled false): the bar has no Land cell; a typed /land prints "Not open yet." and nothing else.

type Face = 'party' | string

export function LandScreen() {
  const t = useT()
  const locale = useLocale()
  const title = tabWord(locale, '/land')
  const [face, setFace] = useState<Face>('party')
  const wide = useWide()
  const read = useServedRead<LandView>('land:mining', () => worldLand('mining'), { name: 'worldLand' })
  const v = read.view
  // (a server before 0461 serves no `skills`: Mining alone)
  const skills = (v && v.enabled && v.company && v.skills) || ['mining']
  // a skill face other than Mining reads its own skill (0461: Smithing); Mining's face and the Party face are the Mining read
  const other = face !== 'party' && face !== 'mining' && skills.includes(face) ? face : null
  const otherRead = useServedRead<LandView>(other ? `land:${other}` : null, () => worldLand(other ?? 'mining'), { name: 'worldLand' })
  const sv = other ? otherRead.view : v
  return (
    <Sheet
      title={title}
      layout="page"
      data-testid="land"
      trailing={
        v && v.enabled && v.company ? (
          <Segmented<Face>
            segments={[{ id: 'party', label: t('land.party') }, ...skills.map((code) => ({ id: code, label: levelName(locale, code) }))]}
            value={face === 'party' || skills.includes(face) ? face : 'party'}
            onChange={setFace}
            label={t('land.faces')}
            // four faces on a phone are two over two: 'Woodcutting' does not fit a quarter of the glass, and the strip stood past its edge
            columns={skills.length + 1 <= 3 ? ((skills.length + 1) as 2 | 3) : wide ? 4 : 2}
          />
        ) : undefined
      }
    >
      {!v ? (
        read.loading ? (
          <Skeleton className="h-[240px] w-full" />
        ) : (
          <Note tone="danger">{t('land.failed')}</Note>
        )
      ) : !v.enabled ? (
        <Note tone="neutral" data-testid="land-dark">
          {t('land.dark')}
        </Note>
      ) : !v.company ? (
        <Note tone="neutral">{t('land.noCompany')}</Note>
      ) : face === 'party' || !(face === 'mining' || other) ? (
        <PartyFace v={v} />
      ) : sv && sv.enabled && sv.company ? (
        <SkillFace v={sv} />
      ) : (
        <Skeleton className="h-[240px] w-full" />
      )}
    </Sheet>
  )
}
