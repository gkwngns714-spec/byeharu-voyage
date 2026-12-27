import { create } from 'zustand'
import { useShellState } from '../app/shellState'
import { shown } from '../app/launchList'
import { cmdWreckDive, cmdWreckTake, worldWrecks, type Refusal, type Wreck, type WrecksView } from '../lib/rpc'
import { useServedRead, type ServedRead } from './useServedRead'
import { useWorld } from './worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A WRECK IS DIVED (0613) — world.wrecks(): the wrecks of her voyages under way (the pile, the next dive as the server will draw it,
// the last dive's result). ONE READ, shared by every fleet row: asked when one of her fleets acts (a new version: a departure serves
// the wreck with the instant it is shown from, so nothing more is asked to show it), after a press here, and once a minute while a trip
// of hers is under way; never on the beat. Dark it answers {on: false} after two knob reads, kept a minute.
// The two doors (cmd.wreck_dive, cmd.wreck_take) go through this file. A press's own answer carries the wreck as it now stands: it is
// kept here and drawn at once, so the row does not wait for the read. ONE PRESS AT A TIME: a second press while one is on the wire does
// nothing here, and the server answers a dive already made without drawing again.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const DARK_MS = 60_000
const LIT_MS = 60_000

interface WreckPresses {
  /** Moves on every answered press, so the read is asked again. */
  edits: number
  /** The wreck whose press is on the wire. */
  pending: string | null
  /** Each wreck as its last press answered it. */
  pressed: Record<string, Wreck>
  /** The server's refusal, by wreck. */
  refused: Record<string, Refusal>
}

export const useWreckPresses = create<WreckPresses>()(() => ({ edits: 0, pending: null, pressed: {}, refused: {} }))

async function press(wreckId: string, ask: () => ReturnType<typeof cmdWreckDive>): Promise<void> {
  if (useWreckPresses.getState().pending !== null) return
  useWreckPresses.setState({ pending: wreckId })
  const done = await ask()
  // A WRECK THAT IS BEHIND HER (she has landed, or it ended in another tab) is not hers to read as a refusal: the read is asked again
  const stale = !done.ok && (done.refusal.code === 'E_NO_WRECK' || done.refusal.code === 'E_TOO_LATE')
  useWreckPresses.setState((s) => {
    const refused = { ...s.refused }
    if (!done.ok && !stale) refused[wreckId] = done.refusal
    else delete refused[wreckId]
    return { pending: null, refused, edits: s.edits + 1, pressed: done.ok ? { ...s.pressed, [wreckId]: done.value.wreck } : s.pressed }
  })
  // a pile taken, or a hull hurt: her fleets are read again (hold, hull)
  if (done.ok && done.value.wreck.state !== 'open') void useWorld.getState().refresh()
}

/** One dive: `n` is the dive the row showed (the read's `next.n`). */
export const diveWreck = (wreckId: string, n: number) => press(wreckId, () => cmdWreckDive(wreckId, n))
/** The pile into her hold. */
export const takeWreck = (wreckId: string) => press(wreckId, () => cmdWreckTake(wreckId))

/** The read, lit for her company; else null (dark, signed out, a merchant, unread). */
export function litWrecks(v: WrecksView | null): Extract<WrecksView, { company: true }> | null {
  return v && v.on && v.company ? v : null
}

export function useWrecks(): ServedRead<WrecksView> {
  // THE LAUNCH LIST FIRST: a hidden wreck strip is never read
  const company = useWorld((s) => (shown('wreckDive') ? (s.player?.id ?? null) : null))
  const fleets = useWorld((s) => s.fleets)
  const edits = useWreckPresses((s) => s.edits)
  const sailing = fleets.some((f) => f.voyage != null)
  const { nowMs } = useShellState()
  const minute = sailing ? Math.floor(nowMs / 60_000) : 0
  const question = company === null ? null : `${company}:${edits}:${fleets.map((f) => `${f.id}.${f.version}`).join(',')}`
  return useServedRead<WrecksView>(company, () => worldWrecks(), {
    question,
    trigger: minute,
    name: 'wrecks',
    freshMs: (v: WrecksView) => (v.on && v.company ? LIT_MS : DARK_MS),
  })
}
