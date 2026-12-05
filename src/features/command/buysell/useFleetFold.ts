import { useCallback, useState } from 'react'
import { useBackLayer } from '../../../components/ui'

// THE OPEN STATE OF TRADE'S FLEET LIST (TradeFleet.tsx): one fold, one history step, Back closes it.

/** The fleet in hand and the list that opens under it: the open state and its back are this hook's. */
export function useFleetFold() {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const back = useBackLayer(close, open)
  return { open, press: () => (open ? back() : setOpen(true)), choose: (pick: () => void) => (pick(), open ? back() : undefined) }
}
