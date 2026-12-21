export interface HealthAnswer { ok: boolean; clock_ok: boolean; cron_failed: number | null; reports_mark: number }
export type Asked = { kind: 'answer'; answer: HealthAnswer } | { kind: 'missing'; why: string } | { kind: 'error'; why: string }
export type KeptMark = { state: 'none' } | { state: 'known'; mark: number } | { state: 'unreadable'; why?: string }
export interface Artifact { id: number; expired: boolean; created_at: string; workflow_run: { head_branch: string } | null }
type Fetch = (url: string, init: object) => Promise<{ status: number; text(): Promise<string>; arrayBuffer(): Promise<ArrayBuffer> }>
export interface Verdict { fail: boolean; reasons: string[]; warnings: string[]; keep: number | null }
export const HEALTH_KEYS: string[]
export const TRIES: number
export const MARK_ARTIFACT: string
export function newestKept(artifacts: Artifact[], branch: string): Artifact | null
export function readKept(input: { repo: string; branch: string; token: string; dir: string; fetchFn?: Fetch; unzip?: (zip: string) => string }): Promise<KeptMark>
export function readAnswer(status: number, text: string): Asked
export function decide(input: { ask: Asked; prev: KeptMark; forceFail?: boolean }): Verdict
export function ask(
  url: string,
  key: string,
  opts?: { tries?: number; waitMs?: number[]; timeoutMs?: number; fetchFn?: (url: string, init: object) => Promise<{ status: number; text(): Promise<string> }> },
): Promise<Asked>
