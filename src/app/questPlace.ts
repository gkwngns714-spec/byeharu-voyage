import { useSyncExternalStore } from 'react'

// THE QUEST LINE'S PLACE (src/app/QuestBar.tsx).
// WHERE IT STANDS (main red 2026-12-11, decided by default; the owner may reverse it). Above the tab bar, as the plan says, on a phone
// held upright. Where there is no tab bar under the page (from `lg` the nav is a rail) or no height to spare (a phone on its side,
// 390 px tall), the line stands IN THE TOP BAR, between the place and the date, and takes no height from the page: at the column's
// foot it cut the Trade desk's Buy & sell 20 px under the fold at 1440x731, and left the Map 844x253 on a phone on its side, too
// wide for its height to hold the polar harbours at the world view (tests/trade.port, map.marks, map.landfall). ONE rule, this
// query; ShellFrame reads it once (useQuestInBar) and mounts the bar in one place or the other.
const IN_BAR_QUERY = '(min-width: 1024px), (max-height: 500px)'
const subscribe = (onChange: () => void) => {
  const mq = window.matchMedia(IN_BAR_QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}
/** True where the quest line stands in the top bar, false where it stands above the tab bar. */
export function useQuestInBar(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(IN_BAR_QUERY).matches, () => false)
}
