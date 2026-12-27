import { useEffect } from 'react'
import { create } from 'zustand'
import type { FirstVoyages } from '../lib/rpc'
import { useFirstVoyage } from '../live/useFirstVoyage'
import { useWorld } from '../live/worldStore'
import { pushReward } from './rewardQueue'

// THE STARTER STEPS ARE PAID BY ASKING (0476, owner row 413 UX plan slice B5). `world.first_voyages` pays a met step when it is read, and
// nothing else does. The line that read it on Trade is hidden at launch (`levels`; FirstVoyageLine.tsx), so the shell's frame asks it: once
// on a visit and again when her purse moves (every step comes with coins moving), on any screen.
//
// A PAID STEP is said on the reward strip, with what it was for ("Starter reward +2,000" over "Job delivered": the served `just`; it
// said "Done +16,000" and no more, and a newcomer could not tell why her purse grew), and the world is read again so her purse shows
// it. The line is not drawn. No History line can be written here: History lists the served events, and the payment (ledger kind
// VOYAGE_REWARD, 0476) writes none.
// A COMPANY WITH NOTHING TO EARN (the switch dark, an old company, the steps all paid) is asked once a page load and no more.

/** Answers already said: the read's cache hands the same answer to the next screen's frame. */
const said = new WeakSet<FirstVoyages>()
/** The company with nothing (more) to earn, by its id: not asked again. */
const useOver = create<{ company: string | null }>(() => ({ company: null }))

/** @param on there is a company to pay (not the register door). */
export function useStarterPay(on: boolean): void {
  const company = useWorld((s) => (s.phase === 'ready' && s.ducats !== null ? (s.player?.id ?? null) : null))
  const over = useOver((s) => s.company)
  const v = useFirstVoyage(on && company !== null && company !== over)
  useEffect(() => {
    if (v === null || said.has(v)) return
    said.add(v)
    const ducats = (v.just ?? []).reduce((n, j) => n + j.ducats, 0)
    if (ducats > 0) {
      pushReward({ kind: 'coins', ducats, steps: (v.just ?? []).map((j) => j.code) })
      void useWorld.getState().refresh()
    }
    if (!v.on || !v.open) useOver.setState({ company })
  }, [v, company])
}
