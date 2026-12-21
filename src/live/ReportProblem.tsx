import { useState } from 'react'
import { Button, DetailPage, Field, Note, Paper, TextArea } from '../components/ui'
import { cmdReportProblem, type Refusal } from '../lib/rpc'
import { useT } from '../lib/i18n'

// REPORT A PROBLEM (0577): the one short form, for a signed-in captain (Account) and for anyone at the sign-in screen. The server keeps the
// report and judges it (length, email, the rate limit); this prints its answer. Signed out, a name (optional) and an email (needed: the reply
// goes there, and it is the only way to answer a forgotten password) are asked for. Signed in, the account is already known.

export function ReportProblem({ signedOut = false }: { signedOut?: boolean }) {
  const t = useT()
  const [text, setText] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)

  const send = () => {
    if (busy) return
    setBusy(true)
    setRefusal(null)
    void (async () => {
      const r = await cmdReportProblem(text, signedOut ? name : null, signedOut ? email : null)
      setBusy(false)
      if (r.ok) {
        setSent(true)
        setText('')
      } else setRefusal(r.refusal)
    })()
  }

  return (
    <Paper
      name={t('support.report')}
      data-testid="report"
      foot={
        <Button variant="primary" size="lg" className="w-full" busy={busy} disabled={text.trim().length < 5 || (signedOut && email.trim() === '')} onClick={send} data-testid="report-send">
          {t('support.reportSend')}
        </Button>
      }
    >
      <TextArea
        value={text}
        maxLength={2000}
        placeholder={t('support.reportWhat')}
        aria-label={t('support.reportWhat')}
        onChange={(e) => {
          setText(e.target.value)
          setSent(false)
        }}
        data-testid="report-text"
      />
      {signedOut && (
        <>
          <Field icon={null} maxLength={60} placeholder={t('support.reportName')} aria-label={t('support.reportName')} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} data-testid="report-name" />
          <Field icon={null} type="email" required maxLength={120} placeholder={t('support.reportEmail')} aria-label={t('support.reportEmail')} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="report-email" />
        </>
      )}
      {/* the answer's room is held, so an answer does not push the button down under the finger */}
      <div className="min-h-6" data-testid="report-answer">
        {refusal && <Note tone="danger" code={refusal.code} figures={refusal.figures}>{refusal.sentence}</Note>}
        {sent && <Note tone="success">{t('support.reportSent')}</Note>}
      </div>
    </Paper>
  )
}

/** THE SIGN-IN SCREEN'S WAY IN: the front keeps its one paper and one brass button, so the form stands on a pop-up page behind a quiet press. */
export function ReportProblemPress() {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="quiet" className="w-full" onClick={() => setOpen(true)} data-testid="report-open">
        {t('support.report')}
      </Button>
      {open && (
        <DetailPage title={t('support.report')} onClose={() => setOpen(false)} data-testid="report-page">
          <ReportProblem signedOut />
        </DetailPage>
      )}
    </>
  )
}
