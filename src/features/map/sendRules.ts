import type { LatLon } from '../../lib/geo'
import { pointLabel } from '../../lib/format'

/** The place a tap named: a harbour, or a pinpointed spot of open water (0039). */
export type SailDest =
  | { readonly kind: 'port'; readonly code: string; readonly name: string }
  | { readonly kind: 'sea'; readonly at: LatLon }

export function destName(dest: SailDest): string {
  return dest.kind === 'port' ? dest.name : pointLabel(dest.at)
}
