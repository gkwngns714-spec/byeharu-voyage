import { FoldArea, HeldRoom } from '../../../components/ui'
import type { SnapshotPort } from '../../../lib/rpc'
import { litAway, useAwayReport } from '../../../live/useAwayReport'
import { litRace, useNationRace } from '../../../live/useNationRace'
import { litSea, useSeaChoices } from '../../../live/useSeaChoices'
import { JobsAway } from '../board/JobsAway'
import { RaceBridge } from '../board/RaceBridge'
import { SeaChoiceCard } from '../board/SeaChoiceCard'
import { LedgerArea } from './LedgerArea'
import type { Money } from './money'
import { WarehouseArea } from './WarehouseArea'
import { shown } from '../../../app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE COMPANY'S BOOKS, UNDER HQ'S DESK (docs/design/hq-corp-2026-11-24.md C1; 2026-12-03, the port: docs/design/renewal-2026-12-03/b-port.md)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// HQ is a place now (features/city/CityScreen.tsx): the quay's picture (the doors and her fleets at the jetty), the desk (the hero figure
// an hour, her fleets' rows and her rank) and the ONE paper (the best move). What stands under them, in one order:
//   (when there)  a choice at sea that waits for her (0486), and WHILE AWAY (0481): what her standing jobs did since she last pressed OK
//   STORAGE       the home warehouse (WarehouseArea.tsx)
//   LEDGER        the money by line: HQ's one money reading (money.ts), the hero's own
//   (when lit)    the country race (0484)
// EVERYTHING IS SAID ONCE. The board is read ONCE, by the screen (useBoard), and handed to the desk, the paper and here.

/** `port`: HQ's city in hand, for the home warehouse; null while no city is in hand (the warehouse is then not drawn). */
export function HqCompany({ port, money }: { port: SnapshotPort | null; money: Money }) {
  // 0481: her fleets' standing jobs (world.away_report; dark: null, and nothing of them is drawn)
  const awayRead = useAwayReport()
  const away = litAway(awayRead.view)
  // 0484: the country race (world.nation_race; dark: null, and nothing of it is drawn)
  const raceRead = useNationRace()
  const race = litRace(raceRead.view)
  // 0486: her choices at sea (world.sea_choices; dark: null, and nothing of them is drawn)
  const seaRead = useSeaChoices()
  const sea = litSea(seaRead.view)
  // NOTHING HERE MOVES BY ITSELF (2026-11-25): the Storage and the Ledger are FIXED SHAPES. A choice at sea, the news from away and the
  // country race are there only when something happened or a switch is lit, which only their own read knows: those hold the room they
  // had last time while that read is asked (HeldRoom.tsx). `asking` is the first answer still on the wire, never the silent re-ask.
  const asking = (r: { view: unknown; loading: boolean }) => r.view === null && r.loading
  return (
    <div className="flex flex-col gap-6" data-testid="hq-company">
      <HeldRoom name="hq-sea" asking={asking(seaRead)} className="gap-6">
        {sea?.open.map((c) => <SeaChoiceCard key={c.id} c={c} />)}
      </HeldRoom>
      {/* the away block reads the sea's settled choices too, so its room is held until both have answered */}
      <HeldRoom name="hq-away" asking={asking(awayRead) || asking(seaRead)}>
        {away && (
          <FoldArea>
            <JobsAway report={away} sea={sea?.recent ?? []} />
          </FoldArea>
        )}
      </HeldRoom>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10">
        {port && (
          <FoldArea>
            <WarehouseArea port={port} />
          </FoldArea>
        )}
        <FoldArea>
          <LedgerArea money={money} />
        </FoldArea>
      </div>
      <HeldRoom name="hq-race" asking={asking(raceRead)}>
        {race && shown('rank') && (
          <FoldArea>
            <RaceBridge race={race} />
          </FoldArea>
        )}
      </HeldRoom>
    </div>
  )
}
