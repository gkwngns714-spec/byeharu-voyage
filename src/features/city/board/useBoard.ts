import { worldCompanyRate, type HqRate } from '../../../lib/rpc'
import { useServedRead } from '../../../live/useServedRead'
import { useWorld } from '../../../live/worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HER RATE, HQ'S HERO FIGURE (0493's one authority, public.company_rate_for; read alone by world.company_rate since 0572). The rate is
// asked alone, when HQ opens, on the world's beat and when one of her fleets acts (a new version). NOTHING IS WORKED OUT HERE: no second rate beside the server's.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

export interface Board {
  /** The served rate with its lines (why the figure is what it is): her ledger's last 24 hours over 24, never worked out here; null
   *  before it is read, or with no company. */
  rate: HqRate | null
  /** The first answer is still on the wire: nothing is known yet. */
  asking: boolean
}

export function useBoard(): Board {
  const company = useWorld((s) => s.player?.id ?? null)
  const versions = useWorld((s) => s.fleets.map((f) => `${f.id}.${f.version}`).join(','))
  const read = useServedRead<HqRate | null>(company, () => worldCompanyRate(), {
    name: 'company_rate',
    question: company === null ? null : `${company}:${versions}`,
  })
  return { rate: read.view, asking: read.view === null && read.loading }
}
