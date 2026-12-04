import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { Button, Chip, Field, LanguageSwitch, Note, Paper, PortScene, useWide } from '../../components/ui'
import { HOME_TAB } from '../../app/navTabs'
import { gameTimeOfDayMs } from '../../lib/format'
import { useT } from '../../lib/i18n'

// SIGN IN (renewal slice 2, 2026-12-04; docs/design/renewal-2026-12-03/b-port.md, "the port is a place").
//
// The first thing anyone sees is the port: the quay drawn for the game's hour (`PortScene`, no doors and no berths: she has no house
// yet), and over its foot ONE paper holding the one decision, signing in. On the paper: the two faces (Sign in,
// Sign up) as two chips, a press only selects; the two fields; the ONE brass button. No sentence: the auth store's refusal is the one
// line that may stand, under the fields, where it moves nothing above it. The auth store does the work; this file only renders.

type Mode = 'signin' | 'signup'

export function AuthPage() {
  const t = useT()
  const wide = useWide()
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // the game's hour when the page opened: the sky is drawn for it (a still picture, no clock of its own)
  const [hour] = useState(() => Math.floor(gameTimeOfDayMs(Date.now()) / 3_600_000))

  const signIn = useAuthStore((s) => s.signIn)
  const signUp = useAuthStore((s) => s.signUp)
  const navigate = useNavigate()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setBusy(true)

    const action = mode === 'signin' ? signIn : signUp
    const { error } = await action(email, password)
    setBusy(false)

    if (error) {
      setError(error)
      return
    }
    if (mode === 'signup') {
      setNotice(t('shell.checkEmail'))
      setMode('signin')
      return
    }
    navigate(HOME_TAB, { replace: true })
  }

  return (
    // the picture across the glass (the phone's quay, or the wide one from `lg`), the paper laid over its foot
    <div className="min-h-[100dvh] bg-night text-ink" data-testid="auth-page">
      <PortScene kind="latin" hour={hour} label={t('shell.portPicture')} doors={[]} berths={[]} wide={wide} data-testid="auth-picture" />
      <div className="relative z-10 -mt-10 px-4 pb-8 lg:-mt-32">
        <Paper
          name="Byeharu Voyage"
          className="mx-auto w-full max-w-sm"
          data-testid="auth-paper"
          foot={
            <Button type="submit" form="auth-form" variant="primary" size="lg" busy={busy} busyLabel={t('shell.working')} className="w-full" data-testid="auth-submit">
              {t(mode === 'signin' ? 'shell.signIn' : 'shell.signUp')}
            </Button>
          }
        >
          {/* the two faces: chips on the paper (a press only selects: lighting one moves nothing) */}
          <div role="group" aria-label={t('shell.account')} className="flex flex-wrap gap-2">
            {(['signin', 'signup'] as const).map((m) => (
              <Chip
                key={m}
                on={mode === m}
                onClick={() => {
                  setMode(m)
                  setError(null)
                  setNotice(null)
                }}
                data-testid={`auth-mode-${m}`}
              >
                {t(m === 'signin' ? 'shell.signIn' : 'shell.signUp')}
              </Chip>
            ))}
          </div>
          <form id="auth-form" onSubmit={handleSubmit} className="flex flex-col gap-3">
            <Field
              icon={null}
              type="email"
              required
              aria-label={t('shell.email')}
              placeholder={t('shell.email')}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Field
              icon={null}
              type="password"
              required
              minLength={6}
              aria-label={t('shell.password')}
              placeholder={t('shell.password')}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </form>
          {error && (
            <Note tone="danger" data-testid="auth-error">
              {error}
            </Note>
          )}
          {notice && (
            <Note tone="success" data-testid="auth-notice">
              {notice}
            </Note>
          )}
        </Paper>
        {/* the language, on the desk under the paper: a setting, not part of the decision */}
        <LanguageSwitch className="mx-auto mt-4 w-fit" />
      </div>
    </div>
  )
}
