import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { clockedFetch } from './serverClock'
import { CLOUD_ANON_KEY, CLOUD_URL, hasCloud } from './cloud'

// Whether there is a cloud at all is ./cloud.ts's answer (`hasCloud`), read there so it can be asked without loading this client.
// `createClient('', '')` throws `supabaseUrl is required` at module load, which took the whole app down with a white screen, so the
// client is only constructed when there is something to construct it against.

/**
 * THE ONE client, or null when running local-only. Every state change in this game is a Postgres
 * RPC — the client renders and requests, the server decides. There is no second client and no
 * direct table write.
 */
export const supabase: SupabaseClient | null = hasCloud
  ? createClient(CLOUD_URL as string, CLOUD_ANON_KEY as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
      // THE SERVER'S CLOCK is read off every response (./serverClock.ts).
      global: { fetch: clockedFetch },
    })
  : null

if (!hasCloud) {
  console.info(
    '[byeharu-voyage] No VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY — running in LOCAL mode. ' +
      'The game runs against the local chain; sign-in is skipped. ' +
      'Copy .env.example to .env.local to point at a cloud project.',
  )
}
