import { Counter, Plate } from '../../components/ui'
import { formatDucats, formatInt } from '../../lib/format'
import { useT } from '../../lib/i18n'
import type { StatsNow } from '../../lib/rpc'
import { PortLead } from '../../live/PortLead'

// RIGHT NOW — the figures on this tab that move while you watch, on every face (owner row 200, 2026-10-25: *"i want to be updated every
// second"*). They are the server's live counters (world.stats_now, asked each second by statsLive.ts): the fleets at sea, the trades
// since the last count, and on the "More" faces all the money in the world. YOUR purse is not here (simplify S8): it is the top bar's.
// Each figure counts to its new value (Counter, request 188). "Right now" is the green dot beside the header's "Updated".
//
// THE PICTURE CARRIES THEM (renewal 2026-12-03, b-port.md; the review of #917: "one pattern on all five screens"): the roadstead
// under the hour's sky heads the tab (StatsPage.tsx places it) and the live figures are the PLATES along its foot, the way History's
// picture carries In / Out / Moves and Lanes' its Merchants / No fleet. No block of the desk repeats them.
// THE WORLD'S MONEY IS A BUILDER'S FIGURE (slice 2, X5): "Gold in play" and the funds at sea (served only while a cargo ship exists,
// 0310) stand on the faces under "More" (`world`).

export function LiveNow({ live, world }: { live: StatsNow | null; world: boolean }) {
  const t = useT()
  const figure = (value: number | undefined, format: (v: number) => string) => (value === undefined ? '—' : <Counter value={value} format={format} size="body" />)
  return (
    <PortLead label={t('stats.rightNow')} data-testid="stats-live">
      <Plate label={t('stats.fleetsAtSea')} data-testid="stats-live-sea">
        {figure(live?.at_sea, formatInt)}
      </Plate>
      <Plate label={t('stats.tradesSince')} data-testid="stats-live-trades">
        {figure(live?.since_count.trades, formatInt)}
      </Plate>
      {world && (
        <Plate label={t('stats.money')} data-testid="stats-live-world">
          {figure(live?.total, formatDucats)}
        </Plate>
      )}
      {world && live?.funds_at_sea !== undefined && (
        <Plate label={t('stats.fundsAtSea')} data-testid="stats-live-funds">
          {formatDucats(live.funds_at_sea)}
        </Plate>
      )}
    </PortLead>
  )
}
