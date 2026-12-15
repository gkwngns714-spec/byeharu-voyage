import { FoldArea, useWide } from '../../components/ui'
import type { SnapshotPort } from '../../lib/rpc'
import { Rank } from './board/Rank'
import { RateWhy } from './board/RateWhy'
import type { Board } from './board/useBoard'
import type { Money } from './corp/money'
import { WorkerList } from './corp/WorkerList'
import { hasBuilding } from '../../domain/port'
import { StarterFleet } from '../../live/StarterFleet'
import { shown } from '../../app/launchList'
import { MyRoute } from './route/MyRoute'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ'S DESK, UNDER THE PICTURE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md "the desk: figures with no boxes, brass hairlines")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
//   THE HERO     her coin an hour, 44 px (HQ's ONE hero figure, corp/money.ts's one reading); pressed, the company page of its lines
//   HER FLEETS   one row each, her income an hour on it (the C graft: income by fleet), parted by brass hairlines; a row opens its fold
//   0556         under them, while the server offers it here: "Second fleet · 25,000 · Buy" (live/StarterFleet.tsx)
//   THE PAPER    My route (owner row 411): her week's route, one row a fleet, planned against earned (route/MyRoute.tsx); Best move
//                and its More are gone (the game never gives the answer)
//   HER RANK     her title, a thick bar to the next one, and what the next level opens
// Phone: the hero beside the rank, then the paper, then her fleets. From 1,024 px three columns built for a 731-px glass: the hero
// over her fleets | the paper | the rank. No card holds any of them.

export function HqDesk({ port, board, money }: { port: SnapshotPort; board: Board; money: Money }) {
  const wide = useWide()
  // the hero and her rank; the desk's first row is one height on a desk before its reads land and after: the hero's figure with its
  // two held lines (the served rate's causes and a one-time purchase, 56 + 18 + 18 px), which the rank fits in too
  const heroAndRank = (
    <>
      {/* the hero's room is held at every width (its figure, the served rate's causes and a one-time purchase: 56 + 18 + 18 px), so the
          rate landing after the first frame moves nothing (tests/pages.standStill.spec.ts) */}
      {shown('perHour') && (
        <div className="min-h-[5.75rem] min-w-0 lg:col-start-1 lg:row-start-1" data-testid="hq-bridge">
          <RateWhy board={board} money={money} />
        </div>
      )}
      {shown('rank') && <Rank className="w-40 border-l border-hairline pl-4 sm:w-64 lg:col-start-3 lg:row-start-1 lg:min-h-[5.75rem] lg:w-auto lg:border-l-0 lg:pl-0" />}
    </>
  )
  return (
    // WHERE THE HERO'S FOLD (the company) STANDS, full width: on a desk at the foot of the whole desk (the hero's column is a third of
    // it); on a phone directly under the hero's row. The paper and her rows keep their own areas, nearer to their presses.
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
            <MyRoute />
          </FoldArea>
        </div>
        <div className="col-span-2 min-w-0 lg:col-span-1 lg:col-start-1 lg:row-start-2">
          <WorkerList bare />
          {/* 0556: her second fleet for coin alone, under her fleets, where its row then stands (dark, shut or no yard here: nothing) */}
          <StarterFleet portId={hasBuilding(port, 'building_yard') ? port.id : null} className="border-t border-hairline" />
        </div>
      </section>
    </FoldArea>
  )
}
