import { worldFirstVoyages, type FirstVoyages } from '../lib/rpc'
import { useServedRead } from './useServedRead'
import { useWorld } from './worldStore'

/** The starter chain's served read, asked again when her purse moves: every step's progress comes with a coin moving (and a paid step
 *  moves it too). One hook for the line and for whoever must know whether the line stands (Trade's one-more-line rule). */
export function useFirstVoyages(): FirstVoyages | null {
  const purse = useWorld((s) => s.ducats)
  return useServedRead<FirstVoyages>('first-voyages', worldFirstVoyages, { name: 'worldFirstVoyages', trigger: purse ?? 0 }).view
}

/** Whether the line draws at all (dark, an old company or the chain done: it does not). The one rule. */
export function firstVoyageStands(v: FirstVoyages | null): v is FirstVoyages & { code: string; step: number; of: number } {
  return !!v && v.on && !!v.open && !!v.code && v.step != null && v.of != null
}
