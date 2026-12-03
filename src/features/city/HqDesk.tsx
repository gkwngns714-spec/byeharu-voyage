import { FoldArea, HeldRoom } from '../../components/ui'
import type { SnapshotPort } from '../../lib/rpc'
import { BestMovePaper, MoreMoves } from './board/BestMovePaper'
import { Rank } from './board/Rank'
import { RateWhy } from './board/RateWhy'
import type { Board } from './board/useBoard'
import type { Money } from './corp/money'
import { WorkerList } from './corp/WorkerList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ'S DESK, UNDER THE PICTURE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md "the desk: figures with no boxes, brass hairlines")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
//   THE HERO     her coin an hour, 44 px (HQ's ONE hero figure, corp/money.ts's one reading); pressed, the company page of its lines
//   HER FLEETS   one row each, her income an hour on it (the C graft: income by fleet), parted by brass hairlines; a row opens its fold
//   THE PAPER    the best move, its route on its small chart, and the ONE brass button (board/BestMovePaper.tsx)
//   HER RANK     her title, a thick bar to the next one, and what the next level opens
//   MORE         the board's next moves, a row each
// Phone: the hero beside the rank, then the paper and its button, then her fleets, then More. From 1,024 px three columns built for
// a 731-px glass: the hero over her fleets | the paper | the rank over More. No card holds any of them.

export function HqDesk({ port, board, money }: { port: SnapshotPort; board: Board; money: Money }) {
  return (
    <section
      className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-3 lg:gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1.1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8"
      data-testid="hq-desk"
    >
      {/* the hero and the rank stand on one line on a phone, parted by a brass upright */}
      <FoldArea className="min-w-0 lg:col-start-1 lg:row-start-1">
        <div data-testid="hq-bridge">
          <RateWhy board={board} money={money} />
        </div>
      </FoldArea>
      <Rank className="w-40 border-l border-hairline pl-4 sm:w-64 lg:col-start-3 lg:row-start-1 lg:w-auto lg:border-l-0 lg:pl-0" />
      <div className="col-span-2 min-w-0 lg:col-span-1 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-x lg:border-hairline lg:px-8">
        <FoldArea>
          <BestMovePaper board={board} port={port.code} />
        </FoldArea>
      </div>
      <div className="col-span-2 min-w-0 lg:col-span-1 lg:col-start-1 lg:row-start-2">
        <WorkerList bare />
      </div>
      <div className="col-span-2 min-w-0 lg:col-span-1 lg:col-start-3 lg:row-start-2">
        {/* the next moves are there only when the board serves them, which only its read knows: their room is held while it is asked */}
        <HeldRoom name="hq-next" asking={board.asking}>
          <FoldArea>
            <MoreMoves board={board} />
          </FoldArea>
        </HeldRoom>
      </div>
    </section>
  )
}
