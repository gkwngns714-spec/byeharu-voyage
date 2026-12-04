import { Desk, Icon, Plate, StatCell, type IconName } from '../../components/ui'
import { formatDucats, formatInt } from '../../lib/format'
import { useT } from '../../lib/i18n'
import type { StatsNow } from '../../lib/rpc'
import { PortLead } from '../../live/PortLead'

// RIGHT NOW — the figures on this tab that move while you watch, on every face (owner row 200, 2026-10-25: *"i want to be updated every
// second"*). The cells are the server's live counters (world.stats_now, asked each second by statsLive.ts): the fleets at sea, the trades
// since the last count, and on the "More" faces all the money in the world. YOUR purse is not here (simplify S8): it is the top bar's.
// Each figure counts to its new value (Counter, request 188). "Right now" is the green dot beside the header's "Updated".
//
// THE PICTURE LEADS (renewal 2026-12-03, b-port.md): the roadstead under the hour's sky heads the tab (StatsPage.tsx places it), and
// under it THE DESK'S BLOCK of the live figures, each the big figure of its cell (a key figure is 24 px or more: the design specs). A
// plate on the picture carries a small secondary figure only: the funds at sea, served only while a cargo ship exists (0310).
// THE WORLD'S MONEY IS A BUILDER'S FIGURE (slice 2, X5): "Gold in play" and the funds at sea stand on the faces under "More" (`world`).

const mark = (name: IconName) => <Icon name={name} size={18} className="shrink-0 text-ink-muted" aria-hidden="true" />

export function LiveNow({ live, world }: { live: StatsNow | null; world: boolean }) {
  const t = useT()
  const dash = live === null ? '—' : undefined
  return (
    <>
      <PortLead label={t('stats.rightNow')} data-testid="stats-lead">
        {world && live?.funds_at_sea !== undefined && (
          <Plate label={t('stats.fundsAtSea')} data-testid="stats-live-funds">
            {formatDucats(live.funds_at_sea)}
          </Plate>
        )}
      </PortLead>
      <Desk icon="speed" title={t('stats.rightNow')} data-testid="stats-live">
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          <StatCell look="stacked" mark={mark('ship')} label={t('stats.fleetsAtSea')} value={live?.at_sea ?? 0} format={formatInt} text={dash} data-testid="stats-live-sea" />
          <StatCell look="stacked" mark={mark('scales')} label={t('stats.tradesSince')} value={live?.since_count.trades ?? 0} format={formatInt} text={dash} data-testid="stats-live-trades" />
          {world && (
            <StatCell look="stacked" mark={mark('coin')} label={t('stats.money')} value={live?.total ?? 0} format={formatDucats} text={dash} className="col-span-2" data-testid="stats-live-world" />
          )}
        </div>
      </Desk>
    </>
  )
}
