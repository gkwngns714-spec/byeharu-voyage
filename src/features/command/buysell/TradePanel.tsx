import type { TrayMode } from '../../../components/ui'
import { Bill, type BillProps } from './Bill'

export type { PanelGood } from './Bill'

// HQ'S DOOR TO THE ONE TRADE SURFACE (2026-12-03, the port renewal). The tray this file drew is gone: the bill (Bill.tsx) is the one
// trade surface, on paper, in the page. HQ's trade sheet (app/HqSheet.tsx, the HQ builder's file) still mounts this name with a tray's
// `mode` and close; they are dropped here (the bill stands where HQ puts it, and HQ's own fold closes it). HQ has no row over the bill, so
// the bill carries its own head (the crate, the name, the price). When HQ mounts `Bill` and
// `useTripPlan` (plans/useTripPlan.ts, the one plan-sync) itself, this file goes.
export function TradePanel({ mode, onClose, ...bill }: BillProps & { mode: TrayMode; onClose: () => void }) {
  void mode
  void onClose
  return <Bill {...bill} head />
}
