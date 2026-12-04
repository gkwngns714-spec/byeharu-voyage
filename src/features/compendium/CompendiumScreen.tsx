import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Field, Segmented, Sheet } from '../../components/ui'
import { useWorld } from '../../live/worldStore'
import { WorldFailed, WorldLoading } from '../../live/WorldGate'
import { CaptainsFace } from './CaptainsFace'
import { GoodsFace } from './GoodsFace'
import { NationsFace } from './NationsFace'
import { SeasFace } from './SeasFace'
import { ShipsFace } from './ShipsFace'
import { tabWord } from '../../app/navTabs'
import { useLocale, useT } from '../../lib/i18n'

// CODEX — the 도감: every good, hull, officer, flag and sea the world serves, ON THE GLASS (owner, 2026-11-01, row 260: *"everything is
// folded … make things unfolded, minimize scrolling"*), and since the renewal (2026-12-03, direction B) on the DESK: a list that
// stands on the page, no navy card, each good a wooden crate, each hull drawn as her hull, each captain her portrait, each nation
// her flag. A press on a row unfolds THAT item's paper right under it (PaperFold: Back and the row pressed again close it, the tab
// bar is never covered); nothing above or beside the row moves.
//
// THE PAGE, NOT THE PACKED COLUMN (2026-11-02, owner row 267): the Codex is a PAGE (`Sheet layout="page"`, screenLayout.ts "THE
// PAGE"): MAIN | SIDE on the glass, the face's list in as many columns as it holds, the side column holding the face's second block
// (the Goods' kind and rarity choices, the Ships' and Captains' boards, the local rulers), the page scrolling, never a list inside
// itself. The numbers it was measured to are in docs/dev-log/2026-11-02-codex-design.md.

const FACES = [
  { id: 'goods', label: 'codex.goods', noun: 'codex.filter_goods' },
  { id: 'ships', label: 'codex.ships', noun: 'codex.filter_ships' },
  { id: 'captains', label: 'codex.captains', noun: 'codex.filter_captains' },
  { id: 'nations', label: 'codex.nations', noun: 'codex.filter_nations' },
  { id: 'seas', label: 'seas.seas', noun: 'seas.filter' },
] as const
type FaceId = (typeof FACES)[number]['id']

export function CompendiumScreen() {
  // THE TITLE IS THE TAB'S OWN WORD (navTabs.tabWord) — one authority with the lit nav cell.
  const title = tabWord(useLocale(), '/compendium')
  const phase = useWorld((s) => s.phase)
  const fatal = useWorld((s) => s.fatal)
  if (phase === 'failed') return <WorldFailed title={title} refusal={fatal} />
  if (phase !== 'ready') return <WorldLoading title={title} />
  return <CompendiumBody title={title} />
}

function CompendiumBody({ title }: { title: string }) {
  const t = useT()
  const loadOfficers = useWorld((s) => s.loadOfficers)

  // ONCE, NOT ON EVERY BEAT (2026-10-31): the roster is a catalogue the cache keeps for the
  // session, and a hire drops it by name. The old `readAt` dependency asked it again every beat
  // while the Codex was open — the owner's "keep it even though you move from tab to tab" was
  // being paid for four times a second on this screen.
  const [rosterAnswered, setRosterAnswered] = useState(false)
  useEffect(() => {
    let alive = true
    void loadOfficers().then(() => {
      if (alive) setRosterAnswered(true)
    })
    return () => {
      alive = false
    }
  }, [loadOfficers])

  // A LINK MAY NAME THE FACE (`?face=seas`: the Map's sea link, 2026-11-15); anything else opens on Goods.
  const [params] = useSearchParams()
  const [face, setFace] = useState<FaceId>(() => FACES.find((f) => f.id === params.get('face'))?.id ?? 'goods')
  const [query, setQuery] = useState('')
  const current = FACES.find((f) => f.id === face) ?? FACES[0]

  // THE SEARCH STANDS ON THE LIST'S TITLE LINE, beside the count, so a list with a search and no filter has a
  // one-line header; each face hands it to its own list.
  const search = (
    <Field
      className="w-44"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      onClear={() => setQuery('')}
      aria-label={t(current.noun)}
      placeholder={t('codex.search')}
      spellCheck={false}
      autoCorrect="off"
      data-testid="codex-search"
    />
  )

  // THE PAGE SCROLLS (2026-11-02, owner row 267): no `fill`, no inner scroll — a face is as tall as its lists.
  return (
    <Sheet title={title} layout="page" data-testid="codex">
      <Segmented
        label={t('codex.faces')}
        segments={FACES.map((f) => ({ id: f.id, label: t(f.label) }))}
        value={face}
        onChange={(next) => {
          // A filter belongs to the face it was typed against.
          setFace(next)
          setQuery('')
        }}
        className="w-fit max-w-full max-sm:w-full"
      />
      {face === 'goods' && <GoodsFace query={query} search={search} />}
      {face === 'ships' && <ShipsFace query={query} search={search} />}
      {face === 'captains' && <CaptainsFace query={query} search={search} answered={rosterAnswered} />}
      {face === 'nations' && <NationsFace query={query} search={search} />}
      {face === 'seas' && <SeasFace query={query} search={search} />}
    </Sheet>
  )
}
