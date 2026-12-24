import type { ReactNode } from 'react'
import { GAME_NAME } from './gameName'

/** THE GAME'S NAME AS A PAGE'S HEADING: the front page and the sign-in page head with it, in the name face, one size on a phone and one
 *  on a wide glass. `children` wraps the name (the sign-in page makes it the way back to the front page); absent, the name alone. */
export function GameTitle({ children }: { children?: ReactNode }) {
  return <h1 className="min-w-0 font-name text-t-hero font-bold break-words text-ink lg:text-t-grand">{children ?? GAME_NAME}</h1>
}
