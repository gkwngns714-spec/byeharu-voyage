// THE DEAD LOOK (2026-12-03, docs/design/renewal-2026-12-03/b-port.md; the review of the port's foundation).
//
// A CONTROL THAT CANNOT BE PRESSED IS READABLE, AND IT LOOKS DEAD. ONE recipe, worn by every primitive that can be disabled
// (Button, ActCell, Row, Tile, ChoiceRows): every word on it is in the faint ink (5 : 1 on the raised desk, on paper the paper's
// own muted ink) and it is never faded. The old look was `disabled:opacity-45`, which put a dead cell's words at 2.1 : 1 and its
// price at 3.9 : 1 exactly when the player needed to read why it was dead (measured on Trade, 30 texts on the first screen).
// `**` reaches every word inside, so a figure that would be green or brass alive is faint dead: the tone is a live fact.

/** The dead ink: the control's own word and every word inside it. */
export const DEAD_INK_CLASS = 'disabled:cursor-not-allowed disabled:text-ink-faint disabled:**:text-ink-faint'

/** A dead button's face: a flat plate with no edge, no lip and no shine, in the dead ink. A live second choice has a brass line
 *  round it; a dead one has none, so the two are told apart at a glance. */
export const DEAD_FACE_CLASS = `${DEAD_INK_CLASS} disabled:border-transparent disabled:bg-surface-2 disabled:bg-none disabled:shadow-none`
