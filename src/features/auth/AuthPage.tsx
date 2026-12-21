import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { knownBrowser } from '../../store/knownBrowser'
import { Button, Field, HarbourScene, LanguageSwitch, Note, Paper, useWide } from '../../components/ui'
import { HOME_TAB } from '../../app/navTabs'
import { useT } from '../../lib/i18n'
import { ReportProblemPress } from '../../live/ReportProblem'
import { shown } from '../../app/launchList'

// THE FRONT OF THE GAME (2026-12-04, the renewal's direction B: "the port is a place"). The first thing anyone sees is a place:
// a harbour at dawn with a fleet at anchor, the game's name over it, and ONE paper lying on it with the one act (sign in, or
// create the account) on its one brass button. A new visitor's opens on Create account, a returning one's on Sign in. One form, two modes; the auth store does the work and this file only draws.

type Mode = 'signin' | 'signup'

/** The fleet at anchor on the front: a picture, not anyone's ships (a nau leading a caravel and a pinnace). */
const AT_ANCHOR = ['nau', 'caravel', 'pinnace'] as const
/** Dawn: the hour the front is drawn at (no world is open yet, so there is no game clock to read). */
const DAWN = 6

export function AuthPage() {
  const t = useT()
  const wide = useWide()
  const [mode, setMode] = useState<Mode>(() => (knownBrowser() ? 'signin' : 'signup'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const signIn = useAuthStore((s) => s.signIn)
  const signUp = useAuthStore((s) => s.signUp)
  const navigate = useNavigate()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setBusy(true)

    const action = mode === 'signin' ? signIn : signUp
    const { error, signedIn } = await action(email, password)
    setBusy(false)

    if (error) {
      setError(t(error))
      return
    }
    if (mode === 'signup' && !signedIn) {
      setNotice(t('shell.signedUp'))
      setMode('signin')
      return
    }
    navigate(HOME_TAB, { replace: true })
  }

  return (
    <div className="bv-sea flex min-h-[100dvh] flex-col items-center px-4 py-4 text-ink lg:py-6" data-testid="auth">
      <div className="flex w-full max-w-5xl flex-col gap-3">
        <header className="flex min-w-0 flex-wrap items-end justify-between gap-3">
          <h1 className="min-w-0 font-name text-t-hero font-bold break-words text-ink lg:text-t-grand">Byeharu Voyage</h1>
          {shown('language') && <LanguageSwitch />}
        </header>
        <HarbourScene
          hour={DAWN}
          kinds={AT_ANCHOR}
          size={wide ? 'wide' : 'gate'}
          label={t('shell.frontPicture')}
          className="rounded-sheet shadow-raise ring-1 ring-plate-edge"
          data-testid="auth-picture"
        />
        {/* THE ONE PAPER. Both modes are the same sheet at the same size: changing the mode changes its words, never its place. */}
        <form onSubmit={handleSubmit} className="relative z-10 mx-auto -mt-2 w-full max-w-sm lg:mt-4">
          <Paper
            name={t(mode === 'signin' ? 'shell.signIn' : 'shell.createAccount')}
            data-testid="auth-paper"
            foot={
              <>
                <Button type="submit" variant="primary" size="lg" busy={busy} busyLabel={t('shell.working')} className="w-full">
                  {t(mode === 'signin' ? 'shell.signIn' : 'shell.createAccount')}
                </Button>
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => {
                    setMode((m) => (m === 'signin' ? 'signup' : 'signin'))
                    setError(null)
                    setNotice(null)
                  }}
                >
                  {t(mode === 'signin' ? 'shell.toSignup' : 'shell.toSignin')}
                </Button>
              </>
            }
          >
            <Field
              icon={null}
              type="email"
              required
              placeholder={t('shell.email')}
              aria-label={t('shell.email')}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Field
              icon={null}
              type="password"
              required
              minLength={6}
              placeholder={t('shell.password')}
              aria-label={t('shell.password')}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {/* the answer's room is held, so a refusal does not push the button down under the finger */}
            <div className="min-h-6">
              {error && <Note tone="danger" data-testid="auth-error">{error}</Note>}
              {notice && <Note tone="success">{notice}</Note>}
            </div>
          </Paper>
        </form>
        {/* no email can be sent, so a forgotten password is a report, reset by hand */}
        <div className="mx-auto flex w-full max-w-sm flex-col gap-3">
          {mode === 'signin' && <p className="text-t-caption text-ink-muted" data-testid="auth-forgot">{t('support.forgot')}</p>}
          <ReportProblemPress />
        </div>
      </div>
    </div>
  )
}
