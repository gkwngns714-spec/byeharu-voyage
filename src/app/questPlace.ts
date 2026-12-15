import { useSyncExternalStore } from 'react'

// THE QUEST LINE'S PLACE (src/app/QuestBar.tsx). It is always in the top bar (owner's UX plan 2026-12-15 §4): the bar's second line
// on a phone held upright. Where there is no height to spare (a phone on its side, 390 px tall) or the width is there (from `lg`, beside
// the rail), it stands on the bar's own line, between the place and the date, and takes no height from the page: a second line there
// cut the Trade desk's Buy & sell 20 px under the fold at 1440x731, and left the Map 844x253 on a phone on its side, too wide for its
// height to hold the polar harbours at the world view (tests/trade.port, map.marks, map.landfall). ONE rule, this query; ShellFrame
// reads it once (useQuestInBar).
const IN_BAR_QUERY = '(min-width: 1024px), (max-height: 500px)'
const subscribe = (onChange: () => void) => {
  const mq = window.matchMedia(IN_BAR_QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}
/** True where the quest line stands on the bar's own line, false where it is the bar's second line. */
export function useQuestInBar(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(IN_BAR_QUERY).matches, () => false)
}
