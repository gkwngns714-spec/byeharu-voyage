// THE SHIP JOBS OF ONE CITY (0466, 0473, 0598; the worthy plan 2026-12-27, slice 2; app/launchList.ts `shipJobs`).
//
// The hold-sized jobs on a harbour's request board (`world.contracts(port)`, the rows of size 'hold'): a cargo the city wants, what the
// whole lot pays (the sale as the city pays it now, plus the bonus: the server's one figure, 0598) and when the offer ends.
//
// ASKED ONCE A MINUTE, never on the world's beat: the read winds the board (it may post a job), a job's clock is hours long, and the
// row counts its own time left from `expires_at` against the shell's clock.
//   · NOT WHILE THE TAB IS HIDDEN: the minute's ask is skipped then, and the board is asked once when she comes back.
//   · AT ONCE after a delivery of hers (`stamp`: her fleet's version moves with every trade), and after a delivery the server refused
//     (`again`: the job may be gone, done by another company or run out, and must not stand a minute more).
// While `shipJobs` is hidden nothing is asked.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { shown } from '../app/launchList'
import { worldContracts, type RequestBoard, type TradeRequest } from '../lib/rpc'
import { useServedRead } from './useServedRead'

const EVERY_MS = 60_000

export interface ShipJobs {
  /** The city's open hold-sized jobs, the soonest to end first; null before the first answer (or after a refusal). */
  jobs: readonly TradeRequest[] | null
  loading: boolean
  /** Ask the board again now (a delivery was refused). */
  again: () => void
}

/** @param portId  the city's port id; null: nothing is asked.
 *  @param stamp   moves when the board must be asked again now (her fleet's version: a delivery). */
export function useShipJobs(portId: string | null, stamp: number): ShipJobs {
  const on = shown('shipJobs') && portId !== null
  // the minute's turn, counted only while the tab is seen; coming back to the tab is a turn of its own
  const [turn, setTurn] = useState(0)
  const again = useCallback(() => setTurn((n) => n + 1), [])
  useEffect(() => {
    if (!on) return
    const seen = () => document.visibilityState !== 'hidden'
    const id = window.setInterval(() => seen() && setTurn((n) => n + 1), EVERY_MS)
    const back = () => seen() && setTurn((n) => n + 1)
    document.addEventListener('visibilitychange', back)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', back)
    }
  }, [on])
  const read = useServedRead<RequestBoard>(on ? portId : null, () => worldContracts(portId as string), {
    name: 'worldContracts',
    trigger: turn * 4096 + (stamp & 4095),
    freshMs: EVERY_MS,
  })
  const jobs = useMemo(() => (read.view ? read.view.contracts.filter((c) => c.size === 'hold' && c.qty >= 1) : null), [read.view])
  return { jobs, loading: read.loading, again }
}
