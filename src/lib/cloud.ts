// IS THERE A CLOUD TO TALK TO? The one answer, read from the build's two variables and nothing else, so a file that only needs the
// answer (the front door, app/frontDoor.ts) does not have to load the Supabase client to get it. ./supabase.ts builds THE client from
// the same two values.
//
// V0 is played against a local Postgres (PGlite) running the same migration chain (D6 in docs/DEV_LOG.md), so a missing Supabase
// project is a NORMAL state, not a broken one. The app must boot and be playable without it.

export const CLOUD_URL: string | undefined = import.meta.env.VITE_SUPABASE_URL
export const CLOUD_ANON_KEY: string | undefined = import.meta.env.VITE_SUPABASE_ANON_KEY

export const hasCloud = Boolean(CLOUD_URL && CLOUD_ANON_KEY)
