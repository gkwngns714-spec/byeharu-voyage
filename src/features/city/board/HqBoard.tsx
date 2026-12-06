import { useMemo, useState } from 'react'
import { Chip, Icon } from '../../../components/ui'
import { MOVE_KINDS, type MoveKind } from '../../../domain/hq'
import { useT, type TKey } from '../../../lib/i18n'
import type { HqMove } from '../../../lib/rpc'
import { KIND_ICON } from './jobMarks'
import { MoveCard } from './MoveCard'
import { harbourMarks, markOf } from './harbourMarks'
import { MovesMap } from './MovesMap'
import { useBoard, type Board } from './useBoard'
import { useMovePress } from './useMovePress'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// EVERY MOVE THE BOARD SERVES (owner, 2026-11-23: *"choosing best options available, finding best options"*; docs/design/hq-corp-2026-11-24.md)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// HQ's paper holds the first move and the desk the next few (BestMovePaper.tsx, 2026-12-03); its More folds THIS open in place: every
// move as a card, in the server's order (world.hq_board, 0480), their courses on one small map, and icon chips that filter them.
//   0483 lit (contracts_enabled): courier contracts are served cards; their chip shows when one is served
//   0484 lit (nation_race_enabled): a trade or request card in a contested city marks what it adds for her country; the Influence
//        filter shows only those cards
//   0485 lit (ship_roles_enabled): the role card (the best role for her new hull) and the yard's card naming the next hull's role
// The three slots of one height that stood on HQ (and their "Board off") are deleted with the old Best moves area.

/** 'race' (0484): the cards that add to her country's weekly race, whatever their kind. */
type Filter = 'all' | 'race' | MoveKind
const FILTER_WORD: Record<Filter, TKey> = {
  all: 'hq.all',
  race: 'hq.influence',
  trade: 'hq.trade',
  request: 'hq.request',
  contract: 'hq.contract',
  yard: 'hq.yard',
  role: 'hq.role',
  land: 'hq.land',
  crew: 'hq.crew',
  invest: 'hq.invest',
}

type Card = Board['moves'][number]
const raced = (m: Card) => m.data.kind === 'served' && (m.data.move.race?.points ?? 0) > 0
/** The served moves of some cards. */
const servedOf = (cards: readonly Card[]): HqMove[] => cards.flatMap((m) => (m.data.kind === 'served' ? [m.data.move] : []))
const pick = (moves: readonly Card[], filter: Filter) => moves.filter((m) => filter === 'all' || (filter === 'race' ? raced(m) : m.kind === filter))

/** The filter chips: All, then only the kinds the board has a card of (a chip that would show nothing is not drawn). They wrap. */
function Filters({ board, filter, onFilter }: { board: Board; filter: Filter; onFilter: (f: Filter) => void }) {
  const t = useT()
  const chips: Filter[] =
    board.source !== 'served' ? [] : ['all', ...(board.moves.some(raced) ? (['race'] as const) : []), ...MOVE_KINDS.filter((k) => board.moves.some((m) => m.kind === k))]
  return (
    <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={t('hq.filter')} data-testid="hq-filters">
      {chips.map((f) => (
        <Chip key={f} on={filter === f} onClick={() => onFilter(f)} data-testid={`hq-filter-${f}`}>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            {f !== 'all' && <Icon name={f === 'race' ? 'banner' : KIND_ICON[f]} size={16} aria-hidden />}
            {t(FILTER_WORD[f])}
          </span>
        </Chip>
      ))}
    </div>
  )
}

/** EVERY MOVE, IN A SHEET OVER HQ (Best moves' More): the same served cards in the server's order, whole, with the same filters. It
 *  asks nothing new: `useBoard` is the page's own read, answered from what is kept. */
export function AllMoves() {
  const t = useT()
  const board = useBoard()
  const press = useMovePress()
  const [filter, setFilter] = useState<Filter>('all')
  const shown = pick(board.moves, filter)
  const served = useMemo(() => servedOf(shown), [shown])
  const marks = useMemo(() => harbourMarks(served), [served])
  return (
    <div data-testid="hq-moves-all">
      <div className="mb-3">
        <MovesMap moves={served} asking={board.asking} />
      </div>
      <Filters board={board} filter={filter} onFilter={setFilter} />
      {/* AS MANY COLUMNS AS THE FOLD'S OWN WIDTH HOLDS, never the glass's: on a desk the fold stands in HQ's middle column (about 400 px
          at 1,280), where three columns by the glass's width stood the cards over each other, their words outside their boxes */}
      {shown.length === 0 ? (
        <p className="text-t-label text-ink-muted">{board.asking ? ' ' : t('hq.none')}</p>
      ) : (
        <ol className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-2" data-testid="hq-moves">
          {shown.map((m) => (
            <li key={m.id} className="min-w-0">
              <MoveCard move={m} onPress={press} mark={m.data.kind === 'served' ? markOf(marks, m.data.move) : null} />
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
