// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
// delete-account — THE SERVER'S HALF OF "DELETE ACCOUNT" (migration 0593; docs/dev-log/2026-12-24-delete-account.md)
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
// A Supabase Edge Function (Deno). NOT a migration: it is deployed on its own,
//     npx --yes supabase@2.120.0 functions deploy delete-account --project-ref <ref>
// and the game's client asks it (src/store/authStore.ts `deleteAccount`). It needs no secret set by hand: the platform gives every
// function SUPABASE_URL and the project's keys.
//
// WHY IT EXISTS. A player's sign-in (auth.users: the email, the password hash, the sessions) is Supabase Auth's, and Supabase removes
// one through its admin call, `auth.admin.deleteUser`, which "requires a service_role key" and "should only be called on a server"
// (supabase.com/docs/reference/javascript/auth-admin-deleteuser). "Supabase restricts access to the auth schema to prevent unintended
// custom changes", so the database door does not delete from auth.users itself. The service key is read here, from the function's own
// environment, and is never sent anywhere.
//
// WHAT IT DOES, IN ORDER (each step stops the rest):
//   1. Who is asking: the caller's own session token, checked by the auth server (`auth.getUser`). No id is read from the request.
//   2. The service key works and that sign-in exists (`auth.admin.getUserById`), BEFORE anything is deleted: a function that could not
//      finish the job does not begin it.
//   3. The game's side, AS THE CALLER: `cmd.delete_account(confirm)` with the caller's token, so the database takes the account from
//      the session (auth.uid()). One transaction: the company closes, what names the player is removed. A refusal (the name not typed,
//      a fleet in battle) is handed back as it is, and nothing was changed.
//   4. The sign-in is removed (`auth.admin.deleteUser`, a hard delete): the email is free to sign up again, the sessions and refresh
//      tokens go with it.
// IF STEP 4 FAILS after step 3 the player still has a sign-in and no company. The answer says so (E_SIGN_IN_LEFT) and the same press
// finishes it: the door answers E_ACCOUNT_DELETED for an account whose game side is already gone, and this function then goes on to
// step 4. Nothing is deleted twice.
//
// It answers 200 with the game's envelope ({ok: true, ...} or {ok: false, error_code, error_message, fixes}) for every game outcome,
// so the client's one reader (lib/rpc/result.ts `fromPayload`) reads it like any door's answer. 401: no valid session. 405: not POST.
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (req: Request) => Promise<Response> | Response): void }

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: corsHeaders })
const refusal = (code: string, sentence: string, status = 200) => json({ ok: false, error_code: code, error_message: sentence, fixes: [] }, status)

/** A project key by its documented name: the legacy variable, else the `default` entry of the named-keys dictionary. */
function key(legacy: string, named: string): string | null {
  const plain = Deno.env.get(legacy)
  if (plain) return plain
  try {
    const all = JSON.parse(Deno.env.get(named) ?? '{}') as Record<string, unknown>
    return typeof all.default === 'string' && all.default ? all.default : null
  } catch {
    return null
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return json({ ok: true })
  if (req.method !== 'POST') return refusal('E_METHOD', 'Not allowed.', 405)

  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = key('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS')
  const serviceKey = key('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS')
  if (!url || !anonKey || !serviceKey) return refusal('E_SERVER', 'That did not work. Nothing was deleted. Try again.', 500)

  // 1. who is asking: the session's own token
  const authorization = req.headers.get('Authorization') ?? ''
  const token = authorization.replace(/^Bearer\s+/i, '')
  if (!token) return refusal('E_NOT_SIGNED_IN', 'Sign in first.', 401)
  const quiet = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  const asCaller = createClient(url, anonKey, { auth: quiet, global: { headers: { Authorization: `Bearer ${token}` } } })
  const { data: who, error: whoError } = await asCaller.auth.getUser(token)
  if (whoError || !who?.user) return refusal('E_NOT_SIGNED_IN', 'Sign in first.', 401)
  const uid = who.user.id

  // 2. the service key works and the sign-in is there, before anything is deleted
  const admin = createClient(url, serviceKey, { auth: quiet })
  const { data: found, error: foundError } = await admin.auth.admin.getUserById(uid)
  if (foundError || found?.user?.id !== uid) return refusal('E_SERVER', 'That did not work. Nothing was deleted. Try again.', 500)

  // 3. the game's side, as the caller (the database takes the account from the session)
  let confirm = ''
  try {
    const body = (await req.json()) as { confirm?: unknown }
    if (typeof body?.confirm === 'string') confirm = body.confirm
  } catch {
    // no body: the door refuses an empty word in its own sentence
  }
  const { data: answer, error: doorError } = await asCaller.schema('cmd').rpc('delete_account', { p_confirm: confirm })
  if (doorError) {
    console.error('delete-account: the door failed', doorError.code ?? '', doorError.message)
    return refusal('E_SERVER', 'That did not work. Nothing was deleted. Try again.')
  }
  const door = (answer ?? {}) as { ok?: unknown; error_code?: unknown }
  // a game side already gone (an earlier press whose step 4 failed) goes on to step 4; any other refusal is the answer
  if (door.ok !== true && door.error_code !== 'E_ACCOUNT_DELETED') return json(answer)

  // 4. the sign-in itself (a hard delete: the email can sign up again)
  const { error: gone } = await admin.auth.admin.deleteUser(uid, false)
  if (gone) {
    console.error('delete-account: the sign-in was not removed', gone.status ?? '', gone.message)
    return refusal('E_SIGN_IN_LEFT', 'Your company is deleted, but your sign-in is not yet. Press Delete forever again.')
  }
  return json(door.ok === true ? answer : { ok: true, closed: null })
})
