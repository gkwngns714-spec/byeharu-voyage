import { FoldArea, useWide } from '../../components/ui'
import type { SnapshotPort } from '../../lib/rpc'
import { BestMovePaper, MoreMoves, NEXT_ROOM_CLASS } from './board/BestMovePaper'
import { Rank } from './board/Rank'
import { RateWhy } from './board/RateWhy'
import type { Board } from './board/useBoard'
import type { Money } from './corp/money'
import { WorkerList } from './corp/WorkerList'
import { hasBuilding } from '../../domain/port'
import { StarterFleet } from '../../live/StarterFleet'
import { shown } from '../../app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ'S DESK, UNDER THE PICTURE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md "the desk: figures with no boxes, brass hairlines")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
//   THE HERO     her coin an hour, 44 px (HQ's ONE hero figure, corp/money.ts's one reading); pressed, the company page of its lines
//   HER FLEETS   one row each, her income an hour on it (the C graft: income by fleet), parted by brass hairlines; a row opens its fold
//   0556         under them, while the server offers it here: "Second fleet · 25,000 · Buy" (live/StarterFleet.tsx)
//   THE PAPER    the best move, its route on its small chart, and the ONE brass button (board/BestMovePaper.tsx)
//   HER RANK     her title, a thick bar to the next one, and what the next level opens
//   MORE         the board's next moves, a row each
// Phone: the hero beside the rank, then the paper and its button, then her fleets; More stands at the FOOT of HQ's page (CityScreen),
// where nothing stands under it to move when the board answers late. From 1,024 px three columns built for a 731-px glass: the hero
// over her fleets | the paper | the rank over More, whose room (three rows) is held while the board is not known dark, so the desk is
// one height before the board answers and after. No card holds any of them.

export function HqDesk({ port, board, money }: { port: SnapshotPort; board: Board; money: Money }) {
  const wide = useWide()
  // the hero and her rank; the desk's first row is one height on a desk before its reads land and after: the hero's figure with its
  // two held lines (the served rate's causes and a one-time purchase, 56 + 18 + 18 px), which the rank fits in too
  const heroAndRank = (
    <>
      <div className="min-w-0 lg:col-start-1 lg:row-start-1 lg:min-h-[5.75rem]" data-testid="hq-bridge">
        <RateWhy board={board} money={money} />
      </div>
      {shown('rank') && <Rank className="w-40 border-l border-hairline pl-4 sm:w-64 lg:col-start-3 lg:row-start-1 lg:min-h-[5.75rem] lg:w-auto lg:border-l-0 lg:pl-0" />}
    </>
  )
  return (
    // WHERE THE HERO'S FOLD (the company) STANDS, full width: on a desk at the foot of the whole desk (the hero's column is a third of
    // it); on a phone directly under the hero's row. The paper, her rows and More keep their own areas, nearer to their presses.
    <FoldArea name="desk">
      <section
        className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-3 lg:gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1.1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8"
        data-testid="hq-desk"
      >
        {wide ? (
          heroAndRank
        ) : (
          // the hero and the rank stand on one line on a phone, parted by a brass upright
          <FoldArea name="desk-top" className="col-span-2 min-w-0">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4">{heroAndRank}</div>
          </FoldArea>
        )}
        <div className="col-span-2 min-w-0 lg:col-span-1 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-x lg:border-hairline lg:px-8">
          <FoldArea>
            <BestMovePaper board={board} port={port.code} />
          </FoldArea>
        </div>
        <div className="col-span-2 min-w-0 lg:col-span-1 lg:col-start-1 lg:row-start-2">
          <WorkerList bare />
          {/* 0556: her second fleet for coin alone, under her fleets, where its row then stands (dark, shut or no yard here: nothing) */}
          <StarterFleet portId={hasBuilding(port, 'building_yard') ? port.id : null} className="border-t border-hairline" />
        </div>
        {wide && (
          <div className={`min-w-0 lg:col-start-3 lg:row-start-2 ${board.source === 'off' ? '' : NEXT_ROOM_CLASS}`}>
            <FoldArea>
              <MoreMoves board={board} />
            </FoldArea>
          </div>
        )}
      </section>
    </FoldArea>
  )
}
