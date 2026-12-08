import { useNeedsWatch } from '../live/useNeeds'

/** THE ONE ASKER OF WHAT NEEDS HER (live/useNeeds.ts; owner row 406, Leg 5), mounted by each shell's frame (AppShell, and HQ, which
 *  stands outside it). It draws nothing: the tab badges and the While away card read its store. */
export function NeedsWatch() {
  useNeedsWatch()
  return null
}
