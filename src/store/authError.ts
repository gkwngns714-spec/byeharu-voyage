import { noConnection } from '../lib/rpc/result'
import type { TKey } from '../lib/i18n'

/**
 * WHAT A REFUSED SIGN-IN SAYS (launch 2026-12-22). Supabase's own text ("Failed to fetch", "Invalid login credentials") is not the game's:
 * the auth store hands every refusal through here and a page prints the dictionary line. Read by the error's code and name, never by its
 * sentence (the one exception is the browser's own fetch failure, which has no code: `noConnection`, lib/rpc/result.ts).
 * Proved by tests/auth.errors.spec.ts.
 */
export type AuthErrorKey = Extract<
  TKey,
  | 'codes.E_TRANSPORT'
  | 'support.authWrong'
  | 'support.authTaken'
  | 'support.authEmail'
  | 'support.authSlow'
  | 'support.passwordShort'
  | 'support.passwordSame'
  | 'support.authFailed'
  | 'support.authNoServer'
>

/** The auth server's codes that have a line of their own. Any other code says `support.authFailed`. */
const BY_CODE: Record<string, AuthErrorKey> = {
  invalid_credentials: 'support.authWrong',
  user_already_exists: 'support.authTaken',
  email_exists: 'support.authTaken',
  email_address_invalid: 'support.authEmail',
  // trying again at once is refused again: the line says to wait
  over_request_rate_limit: 'support.authSlow',
  over_email_send_rate_limit: 'support.authSlow',
  // trying again with the same password never works: the line says what to change
  weak_password: 'support.passwordShort',
  same_password: 'support.passwordSame',
}

export function authErrorKey(err: unknown): AuthErrorKey {
  if (noConnection(err)) return 'codes.E_TRANSPORT'
  const code = (err as { code?: unknown } | null)?.code
  return typeof code === 'string' && Object.hasOwn(BY_CODE, code) ? BY_CODE[code] : 'support.authFailed'
}
