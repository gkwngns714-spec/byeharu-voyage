import { useState } from 'react'
import { Button } from '../components/ui'
import { useT } from '../lib/i18n'
import { useAuthStore } from '../store/authStore'

// THE ONE "LOG OUT" PRESS (owner row 409, 2026-12-08: "i want a log out button on menu too"). Profile's account block and the Menu
// both draw THIS, so the two cannot drift: one condition for when it is live, one confirm step, one path out (the store's `signOut`;
// the session ends, `authed` goes false and the gate, app/RequireAuth.tsx, lands the player on the sign-in page).
//
// LIVE ONLY WITH A CLOUD SESSION. In local mode there is no session to close (store/authStore.ts `signOut`: it does nothing there, and
// an enabled press that did nothing was the old bug), so the press stands disabled, in both places alike.
//
// TWO PRESSES, AND A WAY BACK: the first arms it (the press says Confirm, and Cancel stands before it); Confirm signs out, Cancel
// disarms and nothing else happens. The armed press keeps its place, so the confirm step moves nothing to its right.

export function SignOutPress({ testid, className = '' }: { testid: string; className?: string }) {
  const t = useT()
  const live = useAuthStore((s) => s.mode) === 'cloud'
  const signOut = useAuthStore((s) => s.signOut)
  const [armed, setArmed] = useState(false)
  const [busy, setBusy] = useState(false)

  const press = async () => {
    if (!armed) {
      setArmed(true)
      return
    }
    setBusy(true)
    await signOut()
    setBusy(false)
    setArmed(false)
  }

  return (
    <span className={`inline-flex min-w-0 flex-wrap items-center justify-end gap-2 ${className}`}>
      {armed && !busy && (
        <Button variant="quiet" className="whitespace-nowrap" onClick={() => setArmed(false)} data-testid={`${testid}-cancel`}>
          {t('common.cancel')}
        </Button>
      )}
      <Button
        variant={armed ? 'primary' : 'secondary'}
        className="whitespace-nowrap"
        disabled={!live}
        busy={busy}
        busyLabel={t('profile.signingOut')}
        onClick={press}
        data-testid={testid}
        data-armed={armed}
      >
        {armed ? t('profile.signOutSure') : t('profile.signOut')}
      </Button>
    </span>
  )
}
