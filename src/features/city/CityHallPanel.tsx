import { useCallback, useState } from 'react'
import { FigurePair, FoldMark, Hairline, Icon, Note, Row, Skeleton, useBackLayer } from '../../components/ui'
import { InvestorRow } from '../../live/CityInvestors'
import { FundsOnWay } from '../../live/FundsOnWay'
import { TownHallInfluence } from '../../live/TownHallInfluence'
import type { CityInvestor, Refusal, SnapshotPort, TownHallView } from '../../lib/rpc'
import { formatDucats, formatInt } from '../../lib/format'
import { useT } from '../../lib/i18n'
import { STEP_TONE, stepWords } from '../../domain/population'
import { CityPanel } from './CityPanel'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE TOWN HALL, IN PLACE (owner, 2026-10-31)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, verbatim: *"the HQ tab, when pressed town hall, the city image you've created should
// show up. right now the city image is at center, move it the left side, and then at the right side
// show what you would see the page pop up,. no need market info. tax info. influence yes, investors
// - tappable where when tapped, a list slides to the right where you can close."*
//
// ── THE INFLUENCE IS FOLDABLE — THE ONE OWNER-ORDERED FOLD (2026-10-31) ───────────────────────
// *"CITY HALL - THERE IS A SCROLL YOU NEED TO DO FOR INFLUENCE. MAKE INFLUENCE FOLDABLE, ADD
// POPULATION GOLD STATUS RELATIONSHIP EMPLOYEES ON THE RIGHT SIDE SINCE THERE WILL BE MORE ROOM"*
// Collapsed (the default) Influence is ONE row: its word, your served points and the disclosure
// chevron, ≥ 44 px. A press expands the INFLUENCE BOOK in place — the rows the hall has always
// carried, with the TAX ROWS OFF (`showTax={false}`; the owner, 2026-10-30: *"no need market info.
// tax info. influence yes…"* — that instruction stands, unchanged, and is not ours to supersede) —
// and a second press folds it. This fold is owner-ordered and is the one sanctioned fold; the
// game's "enough with folding" law is about in-place re-flow nobody asked for.
//
// ── THE FIVE FIGURES ARE THE HALL'S SINGLE HOME (owner, 2026-10-31) ───────────────────────────
// *"I DON'T NEED TO SEEP POPULATION AND RELATION, ANYTHING THAT WAS ALREADY SHOWN ON TOWN HALL"* —
// the frame's full-width figures card was removed (CityScreen), and this panel carries the block:
// Population (0304: the SERVED population, `hall.people` — a real-world figure c. 1650 that grows, holds or
// shrinks every 10 minutes; under it the last step's arrow and why) · Gold (the hall's purse; under it the
// tax its people pay it a day) · Status
// (your influence points) · Relationship (the harbour's served stance) · Employees (the crew aboard
// your hulls). One compact line each — label at `t-caption`, figure at `t-body` — so the whole
// block costs ~130 px, not the 52-px rows of a list. No other city face prints any of these words.
//
// ── NO SCROLL AT ANY SERVED GLASS ─────────────────────────────────────────────────────────────
// The book's rows are compressed inside this panel (`[data-row-line]` loses the 52-px floor's
// padding and min-height): at 390×568 the panel shows the fold row, the expanded book, the five
// figures and the Investors row with no scroll in either state; at 320×568 the COLLAPSED state fits
// and the EXPANDED book may scroll inside the panel — stated and measured by tests/city.audit.spec
// — while the page itself never scrolls. The Investors are a fold of their own row (2026-12-03: the
// side drawer is deleted; HQ opens in place).
// ═══════════════════════════════════════════════════════════════════════════════════════════════

export function CityHallPanel({
  port,
  hall,
  refusal,
  employees,
  relation,
}: {
  port: SnapshotPort
  hall: TownHallView | null
  refusal: Refusal | null
  /** The crew aboard your hulls (the frame's old figure, now the block's). */
  employees: number
  /** The harbour's relationship, worded and carrying its served facts (for the spec's data attrs). */
  relation: { word: string; stance: string | null; nation: string | null; band: string | null }
}) {
  const t = useT()
  const [influenceOpen, setInfluenceOpen] = useState(false)

  if (refusal) {
    return (
      <CityPanel testId="city-hall-panel">
        <Note tone="danger" code={refusal.code} figures={refusal.figures}>
          {refusal.sentence}
        </Note>
      </CityPanel>
    )
  }
  if (!hall) {
    return (
      <CityPanel testId="city-hall-panel">
        <Skeleton className="h-24 w-full" />
      </CityPanel>
    )
  }

  const you = hall.influence.you
  const people = hall.people ?? null
  return (
    <CityPanel
      testId="city-hall-panel"
      scrollTestId="city-hall-scroll"
      footer={
        <>
          {/* INVESTORS: one 44-px row that unfolds the served board IN PLACE under it (owner's law 4: HQ opens in place; the side
              drawer it opened is deleted, docs/design/ui-review-2026-12-03.md #3). One step on the browser's history: Back closes it,
              and the row pressed again closes it. */}
          <Investors investors={hall.investors} />
        </>
      }
    >
      {/* THE INFLUENCE FOLD — collapsed: its word, your points hugging it, the chevron at the edge;
          ≥ 44 px. */}
      <button
        type="button"
        aria-expanded={influenceOpen}
        onClick={() => setInfluenceOpen((v) => !v)}
        data-testid="city-hall-influence"
        className="flex min-h-12 w-full shrink-0 items-center gap-2 border-b border-edge text-left text-ink-muted transition hover:text-ink"
      >
        {/* the word alone: your points are Status, below (2026-11-15 owner: no repeated figures) */}
        <span className="text-t-label">{t('town.influence')}</span>
        {/* 2026-11-15: open points DOWN (the fold), not back left (it read as a "back" arrow) */}
        <Icon name="chevron" size={16} className={`ml-auto text-ink-faint transition ${influenceOpen ? 'rotate-90' : ''}`} />
      </button>
      {influenceOpen && (
        <div data-testid="city-hall-book">
          <TownHallInfluence port={port} influence={hall.influence} docked={hall.you.docked} showTax={false} compact trayMode="fold" />
        </div>
      )}

      {/* THE FIVE FIGURES (renewal slice 2): a desk of word-over-figure pairs with no boxes, parted by brass hairlines; Population and
          Gold lead at the figure size with their one line under them (the last step and why; the tax a day). The cells wrap, never
          narrower than their figure, so a rich city's gold never stands past the glass (owner row 318). The hall is their one home. */}
      <div data-testid="city-hall-figures" className="mt-4 flex min-w-0 flex-col gap-3">
        <div className="flex min-w-0 flex-wrap items-stretch gap-x-5 gap-y-3">
          <span className="flex min-w-0 flex-col" data-testid="city-population" data-population={people?.population ?? 'none'} data-kind={people?.kind ?? 'none'} data-reason={people?.reason ?? 'none'}>
            <FigurePair label={t('city.population')} value={people ? formatInt(people.population) : '—'} size="figure" />
            {people && <span className={`text-t-caption ${STEP_TEXT[STEP_TONE[people.kind]]}`}>{stepWords(t, people)}</span>}
          </span>
          <Hairline upright />
          <span className="flex min-w-0 flex-col" data-testid="city-gold" data-per-day={people?.per_day ?? 'none'}>
            <FigurePair label={t('city.gold')} value={formatDucats(hall.purse.ducats)} size="figure" />
            {people && <span className="text-t-caption text-ink-muted">{t('city.perDay', { n: formatDucats(people.per_day) })}</span>}
          </span>
        </div>
        <Hairline />
        <div className="flex min-w-0 flex-wrap items-stretch gap-x-5 gap-y-3">
          <FigurePair label={t('city.status')} value={you ? formatInt(you.points) : '—'} data-testid="city-status" />
          <Hairline upright />
          <FigurePair label={t('city.employees')} value={formatInt(employees)} data-testid="city-employees" />
          <Hairline upright />
          <span className="min-w-0" data-testid="city-relationship" data-stance={relation.stance ?? 'none'} data-band={relation.band ?? 'none'} data-nation={relation.nation ?? 'none'}>
            <FigurePair label={t('city.relationship')} value={relation.word} />
          </span>
        </div>
      </div>
      <FundsOnWay hall={hall} />
    </CityPanel>
  )
}

/** The last step's line takes the tone of what it says (grown, held, shrunk): the step's tone, in the hall's one ink each. */
const STEP_TEXT: Record<(typeof STEP_TONE)[keyof typeof STEP_TONE], string> = { success: 'text-success', muted: 'text-ink-muted', danger: 'text-danger' }

/** THE INVESTORS, folded in place under their row: the served board, one row each. */
function Investors({ investors }: { investors: readonly CityInvestor[] }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  // a layer only while it is open: one step on the history, taken back by its own row or by the browser's back (useBackLayer.ts)
  const back = useBackLayer(close, open)
  return (
    <div className="mt-4 border-t border-hairline">
      <button
        type="button"
        onClick={() => (open ? back() : setOpen(true))}
        aria-expanded={open}
        data-testid="city-hall-investors"
        className="flex min-h-12 w-full items-center gap-2 pt-2 text-left text-ink-muted transition hover:text-ink"
      >
        <span className="text-t-label">{t('town.investors')}</span>
        <span className="shrink-0 text-t-label tabular-nums">{investors.length}</span>
        <FoldMark size={16} className="ml-auto text-ink-faint" />
      </button>
      {open && (
        <div className="border-l-2 border-accent pl-2" data-testid="city-investors-drawer">
          {investors.length === 0 ? (
            <Row label={t('town.nobody')} tone="muted" hairline={false} data-testid="city-investors-none" />
          ) : (
            investors.map((x, i) => <InvestorRow key={`${x.name}:${i}`} investor={x} />)
          )}
        </div>
      )}
    </div>
  )
}
