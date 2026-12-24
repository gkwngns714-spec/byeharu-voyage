export interface HealthAnswer { ok: boolean; clock_ok: boolean; cron_failed: number | null; reports_mark: number }
export type Asked = { kind: 'answer'; answer: HealthAnswer } | { kind: 'missing'; why: string } | { kind: 'error'; why: string }
export type KeptMark = { state: 'none' } | { state: 'known'; mark: number } | { state: 'unreadable'; why?: string }
export interface Artifact { id: number; expired: boolean; created_at: string; workflow_run: { head_branch: string } | null }
type Res = { status: number; text(): Promise<string>; arrayBuffer(): Promise<ArrayBuffer> }
type Fetch = (url: string, init: object) => Promise<Res>
export interface Verdict { fail: boolean; reasons: string[]; kinds: string[]; warnings: string[]; keep: number | null }
/** kind of trouble -> the instant (ms) it last alerted */
export type Alerted = Record<string, number>
export interface Hand { nextAskAt: number | null; alerted: Alerted; quick: number }
export interface Run { id: number; status: string; display_title?: string }
export interface Issue { number: number; state: string; title: string; pull_request?: object; user: { type: string } | null }
export interface Watched { ended: 'alert' | 'life'; verdict: Verdict; asked: Asked; prev: KeptMark; alerted: Alerted; alertedBefore: Alerted; asks: number; nextAskAt: number }
export const HEALTH_KEYS: string[]
export const TRIES: number
export const MARK_ARTIFACT: string
export const WORKFLOW_FILE: string
export const ISSUE_TITLE: string
export const PROOF_RUN_NAME: string
export const TICK_MS: number
export const LIFE_MS: number
export const REPEAT_MS: number
export const MIN_LIFE_MS: number
export const QUICK_LIMIT: number
export const WAITS_MS: number[]
export function newestKept(artifacts: Artifact[], branch: string): Artifact | null
export function readKept(input: { repo: string; branch: string; token: string; dir: string; fetchFn?: Fetch; unzip?: (zip: string) => string }): Promise<KeptMark>
export function readAnswer(status: number, text: string): Asked
export function decide(input: { ask: Asked; prev: KeptMark; forceFail?: boolean }): Verdict
export function ask(
  url: string,
  key: string,
  opts?: { tries?: number; waitMs?: number[]; timeoutMs?: number; fetchFn?: (url: string, init: object) => Promise<{ status: number; text(): Promise<string> }> },
): Promise<Asked>
export function alertDue(input: { kinds: string[]; alerted?: Alerted; now: number; repeatMs?: number }): { due: boolean; alerted: Alerted }
export function parseHand(text: string | undefined): Hand
export function nextAskAt(input: { handed: boolean; hand: Hand; start: number; tickMs?: number }): number
export function handText(hand: { nextAskAt: number | null; alerted: Alerted; quick: number }): string
export function handover(input: { handed: boolean; livedMs: number; quick?: number; sideBranch?: boolean; minLifeMs?: number; quickLimit?: number }):
  { dispatch: boolean; quick: number; stopped: boolean; why: string }
export function settle(input: { told: boolean; verdict: Verdict; prev: KeptMark; alerted: Alerted; alertedBefore: Alerted }): { keep: number | null; alerted: Alerted }
export function rescue(input: { hand: Hand; now: number; runUrl: string; sideBranch?: boolean; tickMs?: number }):
  { tell: boolean; reasons: string[]; dispatch: boolean; hand: Hand | null }
export function mayStart(input: { runs: Run[]; me: number; after?: number | null }): { go: boolean; why: string }
export function alertIssue(issues: Issue[], title?: string): number | null
type Post = (url: string, init: { method?: string; body?: string }) => Promise<{ status: number; text(): Promise<string> }>
export function postAlert(input: { repo: string; token: string; owner: string; reasons: string[]; runUrl: string; fetchFn?: Post; waits?: number[] }):
  Promise<{ ok: true; how: 'opened' | 'comment'; number: number } | { ok: false; why: string }>
export function dispatchNext(input: { repo: string; token: string; ref: string; inputs: Record<string, string>; fetchFn?: Post; waits?: number[] }):
  Promise<{ ok: true } | { ok: false; why: string }>
export function watch(input: {
  handed: boolean; hand: Hand; askFn: () => Promise<Asked>; readKeptFn: () => Promise<KeptMark>
  now?: () => number; sleep?: (ms: number) => Promise<unknown>; tickMs?: number; lifeMs?: number; log?: (line: string) => void
}): Promise<Watched>
