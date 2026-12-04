import { Fragment, useMemo, useState, type ReactNode } from 'react'
import {
  ALL,
  Crate,
  Desk,
  DeskGroup,
  DeskRows,
  Figure,
  FigurePair,
  FilterBar,
  GoodClassMark,
  Note,
  PageSplit,
  PaperFold,
  RARITY_TIERS,
  RarityMark,
  Row,
  categoryLabel,
  goodClassLabel,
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
import { usePaperOpen } from './paperOpen'
import { useT } from '../../lib/i18n'

// THE GOODS FACE — every good this world trades, grouped under its kind, each as its wooden crate, ON THE PAGE (renewal 2026-12-03:
// the desk, not the navy card). MAIN | SIDE: MAIN is the goods under their kind headings (the search on its title line, rows in as
// many columns as the main holds); the SIDE holds what the list is read with — the KIND and the RARITY as choice grids, every
// choice visible. A press on a good unfolds ITS PAPER under the row (PaperFold) and moves nothing above or beside it; a press on a
// kind SELECTS it — the list narrows, nothing else moves.
//
// ON A PHONE THE LIST COMES FIRST: below the split (`useWide`, the page's 1,024 px) there is no side: the kind and the rarity are
// two PICKERS in the list's own header — the compact FilterBar the Ships and Captains faces hold their filters in. ONE state
// drives both: the grid from 1,024 and the picker below it are two faces of the one choice, never two choices.
//
// THE KIND IS A HEADING, NOT A CHIP ON THE ROW. The snapshot serves goods by CODE (0009:96), which interleaves the seven kinds;
// sorting on two served fields is presentation, not authorship.
//
// ONE FIGURE ON THE ROW. Base is the figure the catalogue exists to carry; bulk, spoilage and the cultures that refuse a good are
// on the paper, and a good that keeps or is traded everywhere simply has no such figure — a dash is not a figure.

const EMPTY: readonly SnapshotGood[] = []

export function GoodsFace({ query, search }: { query: string; search: ReactNode }) {
  const t = useT()
  const snapshot = useWorld((s) => s.snapshot)
  const goods = snapshot?.goods ?? EMPTY
  const paper = usePaperOpen()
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
  // "All": its block's title already says the name.
  const kindPicks = optionsOf(t('codex.kind'), kinds, (k) => k, (k) => categoryLabel(k))
  const rarityPicks = optionsOf(t('codex.rarity'), RARITY_TIERS, (r) => r, (r) => rarityLabel(r))
  const all = { id: ALL, label: t('codex.all') }
  const kindChips = [all, ...kindPicks.slice(1)]
  const rarityChips = [all, ...rarityPicks.slice(1)]

  const list = (
    <DeskRows
      icon="crate"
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
          // A KIND IS A GROUP (DeskGroup): its heading spans the list, its goods stand in the group's own columns, so a short
          // kind's gap is never filled by the next kind's first good
          <DeskGroup key={group.category} heading={categoryLabel(group.category)} data-testid="good-kind">
            {group.rows.map((g) => (
              <Fragment key={g.code}>
                <Row
                  {...goodClassRow(g.class)}
                  // EVERY GOOD IS ITS WOODEN CRATE; THE PREMIUM CLASS (0294) HANGS UNDER IT: the meter costs no width and no height,
                  // the label keeps every pixel it had, the name is never cut or pushed to a second line by it
                  mark={
                    <span className="relative inline-flex">
                      <Crate code={g.code} category={g.category} size="sm" />
                      <GoodClassMark goodClass={g.class} className="absolute left-1/2 top-full mt-0.5 -translate-x-1/2" />
                    </span>
                  }
                  label={
                    // THE NAME IS NEVER CUT: it wraps at its spaces, and the rarity word drops under it when the two do not
                    // fit one line.
                    <span className="block">
                      <span>{g.name}</span>
                      {g.rarity && <> <RarityMark rarity={g.rarity} size={10} withWord className="ml-1 align-baseline" /></>}
                    </span>
                  }
                  value={<Figure value={anchor(g.base_value)} unit={COIN} />}
                  chevron
                  folds={paper.isOpen(g.code)}
                  hairline={false}
                  onClick={() => paper.press(g.code)}
                  data-testid="good-tile"
                />
                {paper.isOpen(g.code) && <GoodPaper good={g} onClose={paper.close} />}
              </Fragment>
            ))}
          </DeskGroup>
        ))
      )}
    </DeskRows>
  )

  return wide ? (
    <PageSplit
      data-testid="codex-goods"
      main={list}
      side={
        <>
          {/* THE KIND, EVERY CHOICE ON THE GLASS: one ordered grid of equal cells (FilterBar's chips), three across — "Ship
              supplies" is the widest word and stands in a third of the 352-px side at 1,024 */}
          <Desk icon="crate" title={t('codex.kind')} data-testid="codex-kinds">
            <FilterBar chips={{ label: t('codex.kind'), options: kindChips, value: kind, onChange: setKind, columns: 3 }} />
          </Desk>
          <Desk icon="gems" title={t('codex.rarity')} data-testid="codex-rarity">
            <FilterBar chips={{ label: t('codex.rarity'), options: rarityChips, value: rarity, onChange: setRarity, columns: 3 }} />
          </Desk>
        </>
      }
    />
  ) : (
    list
  )
}

/** A tier's mark and its word: the mark keeps its own colour (shape and colour are its two channels), the WORD stands in ink — the
 *  mark's colours are made for the dark desk and are too pale to read as words on cream. */
function MarkedWord({ mark, word }: { mark: ReactNode; word: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {mark}
      <span>{word}</span>
    </span>
  )
}

/** A GOOD, ON ITS PAPER: her large crate, her name, her base value, and the figures she is read by. */
function GoodPaper({ good, onClose }: { good: SnapshotGood; onClose: () => void }) {
  const t = useT()
  return (
    <PaperFold
      name={good.name}
      lead={<Crate code={good.code} category={good.category} size="lg" />}
      trailing={<FigurePair label={t('codex.base')} value={anchor(good.base_value)} unit={COIN} size="figure" align="end" />}
      onClose={onClose}
      data-testid="good-tray"
    >
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        <FigurePair label={t('codex.kind')} value={categoryLabel(good.category)} />
        {good.rarity && <FigurePair label={t('codex.rarity')} value={<MarkedWord mark={<RarityMark rarity={good.rarity} size={10} />} word={rarityLabel(good.rarity)} />} />}
        {good.class != null && <FigurePair label={t('codex.class')} value={<MarkedWord mark={<GoodClassMark goodClass={good.class} />} word={goodClassLabel(good.class)} />} data-testid="good-class-row" />}
        <FigurePair label={t('codex.weight')} value={formatFixed(good.bulk, 1)} unit={t('codex.tons')} size="figure" />
        {good.perishable_pct_day > 0 && <FigurePair label={t('codex.spoils')} value={formatPct(good.perishable_pct_day, 1)} unit={t('codex.perDay')} tone="warning" size="figure" />}
      </div>
      {good.culture_mask.length > 0 && (
        // UNAVAILABLE IS SHOWN WITH ITS REASON: the cultures whose ports refuse this good outright, in the server's own words (DESIGN B.4).
        <Note tone="warning">{t('codex.notTradedAt', { cultures: good.culture_mask.join(', ') })}</Note>
      )}
    </PaperFold>
  )
}

/** Some anchors are half-ducat figures (82.50) — rounding them would misprint a served value, so
 *  the halves keep one decimal and whole figures stay whole. */
function anchor(value: number): string {
  return value % 1 === 0 ? formatInt(value) : formatFixed(value, 1)
}
