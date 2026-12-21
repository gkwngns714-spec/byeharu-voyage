import { useState } from 'react'
import { Button, DetailPage, Field, Note, Paper } from '../../components/ui'
import { useAuthStore } from '../../store/authStore'
import { useT } from '../../lib/i18n'

// CHANGE PASSWORD while signed in (owner 2026-12-14). The auth store does it (supabase.auth.updateUser); a forgotten password is a report
// (live/ReportProblem), because no email can be sent. The field stands on a pop-up page, so the press moves nothing behind it.

const MIN = 6

export function ChangePassword() {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} data-testid="password-change">
        {t('support.password')}
      </Button>
      {open && <PasswordPage onClose={() => setOpen(false)} />}
    </>
  )
}

function PasswordPage({ onClose }: { onClose: () => void }) {
  const t = useT()
  const changePassword = useAuthStore((s) => s.changePassword)
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const save = () => {
    if (busy) return
    if (next.length < MIN) return setError(t('support.passwordShort'))
    if (next !== again) return setError(t('support.passwordDiffer'))
    setBusy(true)
    setError(null)
    void (async () => {
      const { error: e } = await changePassword(next)
      setBusy(false)
      if (e) setError(t(e))
      else {
        setDone(true)
        setNext('')
        setAgain('')
      }
    })()
  }

  return (
    <DetailPage title={t('support.password')} onClose={onClose} data-testid="password-page">
      <Paper
        foot={
          <Button variant="primary" size="lg" className="w-full" busy={busy} disabled={next.length === 0} onClick={save} data-testid="password-save">
            {t('support.passwordSave')}
          </Button>
        }
      >
        <Field icon={null} type="password" minLength={MIN} placeholder={t('support.passwordNew')} aria-label={t('support.passwordNew')} autoComplete="new-password" value={next} onChange={(e) => { setNext(e.target.value); setDone(false) }} data-testid="password-new" />
        <Field icon={null} type="password" minLength={MIN} placeholder={t('support.passwordAgain')} aria-label={t('support.passwordAgain')} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} data-testid="password-again" />
        <div className="min-h-6">
          {error && <Note tone="danger" data-testid="password-error">{error}</Note>}
          {done && <Note tone="success">{t('support.passwordDone')}</Note>}
        </div>
      </Paper>
    </DetailPage>
  )
}
