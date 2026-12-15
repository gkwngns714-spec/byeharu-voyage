import { cmdBringHome, worldLand, type LandView } from '../lib/rpc'
import { useServedRead } from './useServedRead'
import { useWorld } from './worldStore'
import { shown } from '../app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// BRING HOME, AS THE CARGO TAB KNOWS IT (0568; owner row 408: "Bring home from any city (one-press job fetching Storage goods to HQ)")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// THE SWITCH (bring_home_enabled, the owner's) IS SERVED BY NO READ: world.snapshot serves world_config only as an allow-list, and 0568
// added nothing to it. So the door itself is asked, once, with a port that is no city: cmd.bring_home answers in a fixed order before it
// writes anything (0568: no company E_NO_HOUSE, dark E_NOT_IN_USE, then E_NO_SUCH_PORT), so that one refusal says the switch and sets
// nothing. It is asked only while a Storage stands away from home (the Cargo tab), kept a minute, never on the world's beat. A snapshot
// that one day serves the switch (`config.bring_home_enabled`) settles it without the ask.
//
// HER HOME CITY is the server's reading (public.home_port_of), read where it is served today: the Land's read names it (`home.port`),
// as HQ's Storage bar reads it (city/corp/WarehouseArea.tsx). Where no read names it (the Land dark), every Storage offers the press
// and the server says "home itself" in its own words (E_SAME_DEST).

/** No city: the probe's port. */
const NO_CITY = '00000000-0000-4000-8000-000000000000'
/** How long the switch's answer is kept: the owner throws it rarely. */
const SWITCH_MS = 60_000

export type BringHomeDoor = 'lit' | 'dark' | 'none'

/** Whether the Bring home press is drawn: 'lit' (the switch on, her company), 'dark', or 'none' (no company); null while asked.
 *  `asking` false asks nothing (no Storage away from home). */
export function useBringHomeDoor(asking: boolean): BringHomeDoor | null {
  const served = useWorld((s) => s.snapshot?.config.bring_home_enabled)
  const company = useWorld((s) => s.player?.id ?? null)
  const probe = useServedRead<BringHomeDoor>(
    asking && served === undefined && company !== null ? company : null,
    async () => {
      const r = await cmdBringHome(NO_CITY)
      const code = r.ok ? null : r.refusal.code
      return { ok: true, value: code === 'E_NOT_IN_USE' ? 'dark' : code === 'E_NO_HOUSE' ? 'none' : 'lit' }
    },
    { name: 'cmdBringHome:door', trigger: 0, freshMs: SWITCH_MS, keep: true },
  )
  if (company === null) return 'none'
  if (served !== undefined) return served ? 'lit' : 'dark'
  return probe.view
}

/** Her home city's port CODE, as the Land's read names it; null where no read names it. */
export function useHomeCode(): string | null {
  const landLit = useWorld((s) => shown('land') && s.snapshot?.config.land_enabled === true)
  const land = useServedRead<LandView>(landLit ? 'land:mining' : null, () => worldLand('mining'), { name: 'worldLand', keep: true, trigger: 0 }).view
  return land && land.enabled && land.company ? land.home.port : null
}
