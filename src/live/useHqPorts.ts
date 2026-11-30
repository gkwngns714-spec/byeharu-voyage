import { useMemo } from 'react'
import { useWorld } from './worldStore'

/**
 * HER HQ CITIES FOR THE CHART (the owner, 2026-11-30: "my HQ should be visible on map"): port code -> HQ slot, from the one served list
 * (`player.hq.list`, `public.hq_card`). The Map tab and the Trade tab's map both hand it to the chart (`MapPort.hq`); null: none served.
 */
export function useHqPorts(): ReadonlyMap<string, number> | null {
  const list = useWorld((s) => s.player?.hq?.list)
  const key = list ? list.map((h) => `${h.port}:${h.slot}`).join(' ') : ''
  return useMemo(() => (key === '' ? null : new Map(key.split(' ').map((e) => [e.split(':')[0], Number(e.split(':')[1])] as const))), [key])
}
