import { useEffect, useMemo } from 'react'
import { BarPlace, Note, Sheet } from '../../components/ui'
import { WorldFailed, WorldLoading } from '../../live/WorldGate'
import { useCommandDraft } from '../../domain/order'
import { portNameOf, useWorld } from '../../live/worldStore'
import { Trade } from './buysell/Trade'
import { useTradeCity } from './buysell/tradeCity'
import type { FleetView } from '../../lib/rpc'
import { PortFlag } from '../../live/PortFlag'
import { useT } from '../../lib/i18n'

// THE TRADE TAB (route `/command`; 2026-12-03, the port renewal: the market is a place, buysell/Trade.tsx). This file is its door: the
// world's two non-ready faces (live/WorldGate.tsx), a company with no fleet, and WHICH FLEET is in hand. `useCommandDraft` holds it (the
// map's tap and Fleets' "Command her" point it here); with none, the first fleet in port. 0321: an empty fleet takes no order, so the
// market does not offer her (Fleets does).
//
// The desk's shell (DeskShell.tsx) is the Office's alone now: Trade draws its own page, picture first, with no title line (the top bar
// names the city she trades at).

export function CommandScreen() {
  const t = useT()
  const title = t('shell.tab_Trade')
  const phase = useWorld((s) => s.phase)
  const fatal = useWorld((s) => s.fatal)
  const snapshot = useWorld((s) => s.snapshot)
  const allFleets = useWorld((s) => s.fleets)
  const fleets = useMemo(() => allFleets.filter((f) => f.ships.length > 0), [allFleets])
  const open = useWorld((s) => s.open)
  const fleetId = useCommandDraft((s) => s.fleetId)
  const selectFleet = useCommandDraft((s) => s.selectFleet)
  useEffect(() => {
    void open()
  }, [open])
  const fleet = useMemo(() => fleets.find((f) => f.id === fleetId), [fleets, fleetId])
  useEffect(() => {
    if (fleet) return
    const first = fleets.find((f) => f.status === 'DOCKED') ?? fleets[0]
    if (first) selectFleet(first.id)
  }, [fleet, fleets, selectFleet])

  if (phase === 'failed' && fatal) return <WorldFailed title={title} refusal={fatal} />
  if (!snapshot) return <WorldLoading title={title} />
  if (fleets.length === 0) {
    return (
      <Sheet title={title} layout="page">
        <Note tone="neutral">{t('command.noFleets')}</Note>
      </Sheet>
    )
  }
  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="command">
      {fleet && (
        <>
          <TradePlace fleet={fleet} title={title} />
          <Trade fleets={fleets} fleet={fleet} onFleet={selectFleet} />
        </>
      )}
    </div>
  )
}

/** The top bar's place: WHERE SHE LIES, with its flag (b-port.md: "where you are"); at sea, "At sea → Porto".
 *  Review 2026-12-06 (phone #6): it named the city in hand, so a price chip pressed ("Sale") or her destination right after Buy & sell
 *  ("Agadir", 13 minutes away) read as where the ship was. A chip only picks whose prices the board shows; the board's own line says so
 *  ("Sale · Not docked", TradeStatus). `data-port`: the port she lies at, else the one she is bound for; `data-state` which. */
function TradePlace({ fleet, title }: { fleet: FleetView; title: string }) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const { docked, dest } = useTradeCity(fleet)
  return (
    <BarPlace>
      {docked ? (
        <span className="inline-flex items-center gap-2" data-testid="trade-place" data-port={docked} data-state="docked">
          <PortFlag code={docked} size="title" />
          {portNameOf(portByCode, docked)}
        </span>
      ) : dest ? (
        <span className="inline-flex items-center gap-2" data-testid="trade-place" data-port={dest} data-state="sailing">
          {t('desk.atSeaTo', { city: portNameOf(portByCode, dest) })}
        </span>
      ) : (
        title
      )}
    </BarPlace>
  )
}
