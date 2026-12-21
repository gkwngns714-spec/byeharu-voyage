import { noConnection } from '../lib/rpc/result'
import type { TKey } from '../lib/i18n'

/**
 * WHAT A REFUSED SIGN-IN SAYS (launch 2026-12-22). Supabase's own text ("Failed to fetch", "Invalid login credentials") is not the game's:
 * the auth store hands every refusal through here and a page prints the dictionary line. Read by the error's code and name, never by its
 * sentence (the one exception is the browser's own fetch failure, which has no code: `noConnection`, lib/rpc/result.ts).
 * Proved by tests/auth.errors.spec.ts.
 */
export type AuthErrorKey = Extract<TKey, 'codes.E_TRANSPORT' | 'support.authWrong' | 'support.authTaken' | 'support.authFailed' | 'support.authNoServer'>

export function authErrorKey(err: unknown): AuthErrorKey {
  if (noConnection(err)) return 'codes.E_TRANSPORT'
  const code = (err as { code?: unknown } | null)?.code
  if (code === 'invalid_credentials') return 'support.authWrong'
  if (code === 'user_already_exists' || code === 'email_exists') return 'support.authTaken'
  return 'support.authFailed'
}
