// Types for read-only.mjs — hand-written, as scripts/db/prefix-cache.d.mts is: the module is plain JavaScript
// run by Node (the ops shell scripts call it), while tests/harness.guard.spec.ts gets a checked surface.

export interface Tokens {
  /** The file's top-level text: comments gone, every literal AND every dollar-quoted body one word. */
  top: string
  /** As `top`, but a `do` body and an `execute` literal inside one are inlined: where a scene writes. */
  code: string
  /** The text of each top-level '…' literal, in the order they stand. */
  lits: string[]
}

export function tokenize(text: string): Tokens
export function statements(top: string): string[]
export function writesIn(code: string): string[]
export function gameCallsIn(code: string): string[]
export function isReadOnlyTransaction(stmts: string[]): boolean

/** The most a prod check may give one of its statements (15 s), and the line every prod check carries after its `begin`. */
export const TIMEOUT_MAX_MS: number
export const TIMEOUT_LINE: string
/** Milliseconds of a statement_timeout value as Postgres reads it; null if it is not one. */
export function timeoutMs(value: string): number | null
/** Why a read-only transaction file does not limit its own time, or '' when it does. */
export function timeoutFault(tokens: Tokens): string

/** THE RULE for a file about to be sent to production: first statement `begin transaction read only`,
 *  second `set local statement_timeout` of at most 15 s, last `commit` or `rollback`, no write verb outside
 *  comments and literals. */
export function readOnlyVerdict(text: string): { ok: boolean; reason: string }
