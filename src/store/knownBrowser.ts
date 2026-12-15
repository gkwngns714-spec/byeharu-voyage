// HAS ANYONE SIGNED IN IN THIS BROWSER BEFORE? (owner's UX plan 2026-12-15 §7: "Sign-up opens on Create account for a new visitor".)
// One mark, written the moment a session is seen (store/authStore.ts) and read once, by the sign-in page: with it the page opens on
// Sign in, without it on Create account. It says nothing about who, and it outlives a log out. Blocked storage: every visit is a first.

const KEY = 'bv:signed-in'

export function markKnownBrowser(): void {
  try {
    localStorage.setItem(KEY, '1')
  } catch {
    // nothing kept: the page opens on Create account, one press from Sign in
  }
}

export function knownBrowser(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}
