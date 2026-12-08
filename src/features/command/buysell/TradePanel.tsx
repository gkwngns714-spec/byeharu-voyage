import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button, Icon, useTraySlot, type TrayMode } from '../../../components/ui'
import { useT } from '../../../lib/i18n'
import { Bill, type BillProps } from './Bill'

export type { PanelGood } from './Bill'

// HQ'S DOOR TO THE ONE TRADE SURFACE (2026-12-03, the port renewal). The tray this file drew is gone: the bill (Bill.tsx) is the one
// trade surface, on paper, in the page. HQ's trade sheet (app/HqSheet.tsx, the HQ builder's file) still mounts this name with a tray's
// `mode` and close. A docked one inside the desk (the Office on a wide glass) stands in the desk's right pane, as the tray did
// (trayContext.ts: "no pop ups"); else the bill stands where HQ puts it. HQ has no row over the bill, so the bill carries its
// own head (the crate, the name, the price), and the sheet keeps its own close (the tray's ✕ it had: Escape and the browser's back
// close it too, tests/hq.inplace.spec.ts). When HQ mounts `Bill` and `useTripPlan` (plans/useTripPlan.ts, the one plan-sync) itself,
// this file goes.
export function TradePanel({ mode, onClose, basket, ...bill }: BillProps & { mode: TrayMode; onClose: () => void; /** A buy where she lies: her basket for this port, over the good's bill (BuyBasket.tsx `BasketSheet`; owner row 408). */ basket?: ReactNode }) {
  const t = useT()
  const slot = useTraySlot()
  const panel = (
    <div className="flex min-w-0 flex-col">
      <div className="flex justify-end">
        <Button variant="quiet" size="icon" aria-label={t('ui.close')} onClick={onClose} data-testid="tray-close">
          <Icon name="close" size={20} />
        </Button>
      </div>
      {basket}
      <Bill {...bill} head />
    </div>
  )
  return slot !== null && mode === 'docked' ? createPortal(panel, slot.el) : panel
}
