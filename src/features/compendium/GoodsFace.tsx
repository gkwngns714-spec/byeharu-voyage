import { Fragment, useMemo, useState, type ReactNode } from 'react'
import {
  ALL,
  Card,
  Crate,
  Figure,
  FigurePair,
  FilterBar,
  GoodClassMark,
  ListHeading,
  ListPanel,
  Note,
  PageSplit,
  RARITY_TIERS,
  RarityMark,
  Row,
  categoryLabel,
  goodClassRow,
  rarityLabel,
  useWide,
} from '../../components/ui'
import { COIN, formatFixed, formatInt, formatPct } from '../../lib/format'
import type { SnapshotGood } from '../../lib/rpc'
import { fold, foldedMatch } from '../../lib/text'
import { useWorld } from '../../live/worldStore'
import { optionsOf } from './codexFilters'
import { NoAnswer } from './NoAnswer'
import { CodexFold, FoldFigures } from './CodexFold'
import { foldRow, useCodexFold } from './useCodexFold'
import { useT } from '../../lib/i18n'

// THE GOODS FACE — every good this world trades, grouped under its kind, one figure a row, ON THE PAGE.
//
// THE PAGE, NOT THE PACKED COLUMN (2026-11-02, owner row 267: *"it looks so wrong. The past was better. right now everything is
// on left, too packed. this was a mistake"*; the pattern is Stats', docs/dev-log/2026-11-02-stats-design.md). The face is
// MAIN | SIDE (screenLayout.ts "THE PAGE"): MAIN is ONE list card — the goods under their kind headings, the search on its title
// line, its rows in as many columns as the main holds (1 on a phone, 2 in the 840 px of main at 1,440); the SIDE is the tray's
// column and holds what the list is read with — the KIND and the RARITY as choice grids, every choice visible (the past's
// eighteen kind chips, which docs/dev-log/2026-11-02-design-past-vs-now.md §3 names among what made the past better; a
// drop-down hides the choice behind a press). A press on a good opens its facts IN PLACE, a fold under its line (useCodexFold.ts,
// the renewal of 2026-12-03: no tray); a press on a kind SELECTS it — the list narrows, nothing else moves.
//
// ON A PHONE THE LIST COMES FIRST (2026-11-02, the review of the first cut: the two grids filled the whole first glass at 390×844
// and "Goods 629" stood at its bottom edge — the Codex's purpose is the list). Below the split (`useWide`, the same 1,024 px as
// the page's MAIN | SIDE) there is no side: the kind and the rarity are two PICKERS in the list card's own header — the same
// compact FilterBar the Ships and Captains faces hold their filters in — and the first rows stand on the first glass. ONE state
// drives both: the grid from 1,024 and the picker below it are two faces of the one choice, never two choices.
//
// THE KIND IS A HEADING, NOT A CHIP ON THE ROW. The snapshot serves goods by CODE (0009:96), which interleaves the seven kinds;
// sorting on two served fields is presentation, not authorship. The heading says the kind once per group instead of once per
// good, across every column of the card.
//
// ONE FIGURE. Base is the figure the catalogue exists to carry; bulk, spoilage and the cultures that refuse a good are in its
// fold, and a good that keeps or is traded everywhere simply has no such row — a dash is not a figure.

const EMPTY: readonly SnapshotGood[] = []

export function GoodsFace({ query, search }: { query: string; search: ReactNode }) {
  const t = useT()
  const snapshot = useWorld((s) => s.snapshot)
  const goods = snapshot?.goods ?? EMPTY
  const opened = useCodexFold()
  const [kind, setKind] = useState(ALL)
  const [rarity, setRarity] = useState(ALL)
  const wide = useWide()

  // the kinds this world serves, each by its word, in the order the headings take
  const kinds = useMemo(
    () => [...new Set(goods.map((g) => g.category))].sort((a, b) => categoryLabel(a).localeCompare(categoryLabel(b))),
    [goods],
  )

  const groups = useMemo(() => {
    const needle = fold(query.trim())
    const rows = goods
      .filter(
        (g) =>
          (kind === ALL || g.category === kind) &&
          (rarity === ALL || g.rarity === rarity) &&
          foldedMatch(needle, g.name, g.code, categoryLabel(g.category), g.rarity ?? null),
      )
      .sort(
        (a, b) =>
          categoryLabel(a.category).localeCompare(categoryLabel(b.category)) || a.name.localeCompare(b.name),
      )
    const out: { category: string; rows: SnapshotGood[] }[] = []
    for (const g of rows) {
      const last = out[out.length - 1]
      if (last && last.category === g.category) last.rows.push(g)
      else out.push({ category: g.category, rows: [g] })
    }
    return out
  }, [goods, query, kind, rarity])
  const total = groups.reduce((n, g) => n + g.rows.length, 0)

  // THE TWO CHOICES, SPELLED ONCE (`optionsOf`, as the Ships' and Captains' filters): a PICKER'S "every one" option is the picker's
  // own NAME — "Kind", "Rarity" — so a picker with nothing chosen reads what it is (the review of the second cut: two pickers both
  // reading "All" could not be told apart; the Ships' read Country / Size / Role / Tech). The chip GRID's "every one" cell reads
  // "All": its card's title already says the name.
  const kindPicks = optionsOf(t('codex.kind'), kinds, (k) => k, (k) => categoryLabel(k))
  const rarityPicks = optionsOf(t('codex.rarity'), RARITY_TIERS, (r) => r, (r) => rarityLabel(r))
  const all = { id: ALL, label: t('codex.all') }
  const kindChips = [all, ...kindPicks.slice(1)]
  const rarityChips = [all, ...rarityPicks.slice(1)]

  const list = (
    <ListPanel
      look="card"
      columns="fit"
      title={t('codex.goods')}
      count={formatInt(total)}
      trailing={search}
      controls={
        wide ? undefined : (
          <FilterBar
            compact
            data-testid="goods-filters"
            picks={[
              { id: 'kind', label: t('codex.kind'), options: kindPicks, value: kind, onChange: setKind },
              { id: 'rarity', label: t('codex.rarity'), options: rarityPicks, value: rarity, onChange: setRarity },
            ]}
          />
        )
      }
      data-testid="codex-list"
    >
      {groups.length === 0 ? (
        <NoAnswer />
      ) : (
        groups.map((group) => (
          <Fragment key={group.category}>
            {/* THE HEADING SPANS THE CARD'S COLUMNS (ListHeading): a kind's goods follow it in every column, never a heading in
                column one with its goods in column two */}
            <ListHeading data-testid="good-kind">{categoryLabel(group.category)}</ListHeading>
            {group.rows.map((g, i) => (
              <Fragment key={g.code}>
                <Row
                  {...goodClassRow(g.class)}
                  // THE GOOD ON ITS CRATE (b-port.md "Tile: a wooden crate with the good's glyph"); its premium class (0294) hangs under
                  // the crate, so the name keeps every pixel it had (the class word is the fold's Class figure)
                  mark={
                    <span className="relative inline-flex">
                      <Crate code={g.code} category={g.category} size="sm" />
                      <GoodClassMark goodClass={g.class} className="absolute left-1/2 top-full mt-0.5 -translate-x-1/2" />
                    </span>
                  }
                  label={
                    // THE NAME IS NEVER CUT: it wraps at its spaces, and the rarity word drops under it when the two do not
                    // fit one line — a short name keeps one line, a long one (or a 320-px glass) takes a second.
                    <span className="block">
                      <span>{g.name}</span>
                      {g.rarity && <> <RarityMark rarity={g.rarity} size={10} withWord className="ml-1 align-baseline" /></>}
                    </span>
                  }
                  value={<Figure value={anchor(g.base_value)} unit={COIN} />}
                  // under 375 px the crate leaves "Astrolabes uncommon" too little room beside the figure: the figure goes under it
                  wholeName
                  hairline={false}
                  {...foldRow(opened.press(g.code))}
                  data-testid="good-tile"
                />
                {opened.after(i, group.rows.length, (k) => group.rows[k].code) && <GoodFold good={group.rows.find((r) => r.code === opened.open)!} onClose={opened.close} />}
              </Fragment>
            ))}
          </Fragment>
        ))
      )}
    </ListPanel>
  )

  return (
    <>
      {wide ? (
        <PageSplit
          data-testid="codex-goods"
          main={list}
          side={
            <>
              {/* THE KIND, EVERY CHOICE ON THE GLASS: one ordered grid of equal cells (FilterBar's chips, the owner's 2026-10-31 rule),
                  three across — "Ship supplies" is the widest word and stands in a third of the 352-px side at 1,024 */}
              <Card title={t('codex.kind')} data-testid="codex-kinds">
                <FilterBar chips={{ label: t('codex.kind'), options: kindChips, value: kind, onChange: setKind, columns: 3 }} />
              </Card>
              <Card title={t('codex.rarity')} data-testid="codex-rarity">
                <FilterBar chips={{ label: t('codex.rarity'), options: rarityChips, value: rarity, onChange: setRarity, columns: 3 }} />
              </Card>
            </>
          }
        />
      ) : (
        list
      )}

    </>
  )
}

/** A GOOD'S FOLD: what it is (kind, rarity, class) and its three figures (base, weight, spoilage); a culture that refuses it, with its
 *  reason in the server's words (DESIGN B.4). */
function GoodFold({ good, onClose }: { good: SnapshotGood; onClose: () => void }) {
  const t = useT()
  return (
    <CodexFold title={good.name} onClose={onClose} data-testid="good-tray">
      <FoldFigures>
        <FigurePair label={t('codex.kind')} value={categoryLabel(good.category)} />
        {good.rarity && <FigurePair label={t('codex.rarity')} value={<RarityMark rarity={good.rarity} size={10} withWord />} />}
        {good.class != null && <FigurePair label={t('codex.class')} value={<GoodClassMark goodClass={good.class} withWord />} data-testid="good-class-row" />}
        <FigurePair label={t('codex.base')} value={anchor(good.base_value)} unit={COIN} />
        <FigurePair label={t('codex.weight')} value={formatFixed(good.bulk, 1)} unit={t('codex.tons')} />
        {good.perishable_pct_day > 0 && <FigurePair label={t('codex.spoils')} value={formatPct(good.perishable_pct_day, 1)} unit={t('codex.perDay')} tone="warning" />}
      </FoldFigures>
      {good.culture_mask.length > 0 && (
        <Note tone="warning" className="mt-3">
          {t('codex.notTradedAt', { cultures: good.culture_mask.join(', ') })}
        </Note>
      )}
    </CodexFold>
  )
}

/** Some anchors are half-ducat figures (82.50) — rounding them would misprint a served value, so
 *  the halves keep one decimal and whole figures stay whole. */
function anchor(value: number): string {
  return value % 1 === 0 ? formatInt(value) : formatFixed(value, 1)
}
