// THE ONE SEARCH, its pure half (owner row 406, Leg 6; docs/design/ux-convenience-2026-12-07/PLAN.md "Find, sort, remember").
//
// What she types is matched against NAMES ONLY: a city's, a good's, a fleet's, as the game prints them. Letters are compared without
// their case and without their marks ("sao" finds São Tomé). A name that starts with what she typed stands before a name where a
// later word starts with it, and that before a name that only holds it; inside one rank, by name. Each kind shows its best few
// (`FIND_MOST`): a search is for landing on one thing, a list of every match is the Codex's.
//
// No React and no store: Find.tsx hands it the names, the specs read it as it is.

/** How many of one kind are shown. */
export const FIND_MOST = 8

/** A thing that can be found: its key (a port code, a good code, a fleet id) and its printed name. */
export interface Findable {
  readonly key: string
  readonly name: string
}

/** Letters only as typed: no case, no marks, single spaces. */
export function foldName(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** How well a name answers what was typed: 0 the name itself, 1 it starts with it, 2 a later word starts with it, 3 it holds it;
 *  null: it does not answer. `typed` is already folded. */
export function findRank(name: string, typed: string): number | null {
  if (typed === '') return null
  const n = foldName(name)
  if (n === typed) return 0
  if (n.startsWith(typed)) return 1
  if (n.split(/[\s\-'’.,()]+/).some((w) => w.startsWith(typed))) return 2
  return n.includes(typed) ? 3 : null
}

/** The best `most` of `things` for what was typed, best first. Nothing typed: none. */
export function findIn<T extends Findable>(things: readonly T[], query: string, most: number = FIND_MOST): T[] {
  const typed = foldName(query)
  if (typed === '') return []
  return things
    .map((thing) => ({ thing, rank: findRank(thing.name, typed) }))
    .filter((x): x is { thing: T; rank: number } => x.rank !== null)
    .sort((a, b) => a.rank - b.rank || a.thing.name.localeCompare(b.thing.name))
    .slice(0, most)
    .map((x) => x.thing)
}
