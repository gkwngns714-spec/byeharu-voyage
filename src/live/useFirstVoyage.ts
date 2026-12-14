import { worldFirstVoyages, type FirstVoyages } from '../lib/rpc'
import { useServedRead } from './useServedRead'
import { useWorld } from './worldStore'

/** THE CHAIN'S READ: the ONE read behind the line AND behind the Trade desk's choice of which strip stands
 *  (buysell/TradeStrips.tsx). The same cached served read, so two callers cost one ask. */
export function useFirstVoyage(): FirstVoyages | null {
  const purse = useWorld((s) => s.ducats)
  // asked again when her purse moves: every step's progress comes with a coin moving (and a paid step moves it too)
  const read = useServedRead<FirstVoyages>('first-voyages', worldFirstVoyages, { name: 'worldFirstVoyages', trigger: purse ?? 0 })
  return read.view
}

/** Is there a step to draw? (the one rule for "this line stands": the line itself and the desk's priority use it) */
export function firstVoyageShown(v: FirstVoyages | null): v is FirstVoyages {
  return !!v && !!v.on && !!v.open && !!v.code && v.step != null && v.of != null
}

