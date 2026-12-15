import { useCallback, useEffect, useRef, useState } from 'react'
import { findVerb, fixAction, isComplete, orderText, verbWord } from '../domain/order'
import { pointToken, proposeCourse, sailOrigin, sailTarget } from '../domain/passage'
import type { Refusal, VerbSpec } from '../lib/rpc'
import { useFleetNav } from '../live/useFleetNav'
import type { RouteBuilder } from '../live/route/useRouteBuilder'
import { usePress } from '../live/usePress'
import { useWorld } from '../live/worldStore'
import type { FleetView } from '../lib/rpc'

// THE FIRST SAIL, ASKED BEFORE IT IS PRESSED: `world.route_legs` judges the water of every leg, and only the real verb run dry
// (cmd.preview) knows whether SHE may leave the quay (short of hands, in debt, a hull too hurt). It is asked for the route's first passage
// while she lies in port or at anchor; under way her turn is judged at the helm (cmd.divert) when Sail is pressed.

export type FirstSail = 'ok' | 'asking' | { readonly refused: Refusal | null }

export interface Fix {
  label: string
  run: () => void
}

const NO_VERBS: readonly VerbSpec[] = []
/** Make ready's own lines (live/MakeReady.tsx): a second press for the same act is left out. */
const READY_VERBS = ['HIRE', 'PROVISION', 'REPAIR']

export function useFirstSail(fleet: FleetView, route: RouteBuilder): { first: FirstSail; fixes: readonly Fix[]; busy: boolean; again: () => void } {
  const verbs = useWorld((s) => s.snapshot?.verbs) ?? NO_VERBS
  const preview = useWorld((s) => s.preview)
  const issue = useWorld((s) => s.issue)
  const cancel = useWorld((s) => s.cancel)
  const clear = useWorld((s) => s.clear)
  const seaNav = useWorld((s) => s.seaNav)
  const portByCode = useWorld((s) => s.portByCode)
  const navOf = useFleetNav()
  const press = usePress()
  const [nonce, setNonce] = useState(0)
  const again = useCallback(() => setNonce((n) => n + 1), [])
  const [answer, setAnswer] = useState<{ place: string; verdict: FirstSail } | null>(null)

  const spec = findVerb(verbs, 'SAIL')
  // the legs are judged first: a leg too long is broken at a harbour between, and then THAT harbour is the first passage
  const judged = route.kept.length === 0 || (route.served !== null && !route.blocked)
  const to = fleet.voyage || !judged ? null : route.kept.length > 0 ? route.kept[0] : route.sea ? `@${pointToken(route.sea)}` : null
  const place = to === null || !spec ? null : `${fleet.id}>${to}`
  const ask = useRef<() => Promise<FirstSail>>(async () => 'ok')
  useEffect(() => {
    ask.current = async () => {
      if (!spec || to === null) return 'ok'
      const args: Record<string, string> = to.startsWith('@') ? { dest_point: to.slice(1) } : { dest: to }
      const from = sailOrigin(fleet, portByCode)
      const target = sailTarget(args, portByCode)
      const nav = navOf(fleet.id) ?? seaNav
      const ran = await preview(fleet.id, orderText(spec, args, fleet.name), nav && from && target ? proposeCourse(nav, from, target) : null)
      return ran ? 'ok' : { refused: useWorld.getState().refusal }
    }
  })
  useEffect(() => {
    if (place === null) return
    let alive = true
    void ask.current().then((verdict) => {
      if (alive) setAnswer({ place, verdict })
    })
    return () => {
      alive = false
    }
    // a new version of her (hands hired, a debt paid) is a new question; the last answer stands until the next lands
  }, [place, nonce, fleet.version])

  const first: FirstSail = place === null ? 'ok' : answer?.place === place ? answer.verdict : 'asking'
  const refusal = typeof first === 'object' ? first.refused : null
  const run = (act: () => Promise<unknown>) => () =>
    void press.run(async () => {
      await act()
      again()
    })
  const fixes = (refusal?.fixes ?? []).flatMap<Fix>((fix) => {
    const action = fixAction(fix, verbs)
    if (action.kind === 'queue')
      return [{ label: verbWord(action.verb), run: run(() => (action.verb === 'CLEAR' ? clear(fleet.id) : cancel(fleet.id, action.index))) }]
    if (action.kind !== 'compose' || READY_VERBS.includes(action.verb)) return []
    const fixSpec = findVerb(verbs, action.verb)
    if (!fixSpec || !isComplete(fixSpec, action.args)) return []
    return [{ label: verbWord(action.verb), run: run(() => issue(fleet.id, orderText(fixSpec, action.args, fleet.name), null)) }]
  })
  return { first, fixes, busy: press.pending, again }
}
