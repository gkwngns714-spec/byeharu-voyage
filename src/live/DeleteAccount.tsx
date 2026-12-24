import { useRef, useState } from 'react'
import { Button, DeskBlock, DetailPage, Field, Note, Paper } from '../components/ui'
import type { Refusal } from '../lib/rpc'
import { useAuthStore } from '../store/authStore'
import { useT } from '../lib/i18n'
import { COMPANY_NAME_MAX, companyNameToSend } from '../domain/company'

// DELETE ACCOUNT (0593; the app stores ask for it: who can sign up can delete the account inside the app). One block, drawn by Account
// (under everything else, away from Log out) and by the founding screen (a signed-in player with no company yet has no Account page).
// Drawn only with a sign-in: a browser-only world has no account to delete.
//
// THE PRESS OPENS A PAGE over the screen, so nothing behind it moves. The page says in plain words what goes and that it cannot be
// undone, and its one red press stays dead until the player has typed the company's name whole (the word DELETE with no company).
// ONE PRESS, ONCE: a ref is set before anything is asked, so a second tap in the same frame finds it taken; the press stays busy until
// the answer, and after a yes this page is gone with the session. The server judges all of it again (`cmd.delete_account`) and its
// refusal is printed as it arrives. The auth store does the deleting and closes the session (`deleteAccount`).

/** The word typed when there is no company to name. The server asks for the same word. */
const DELETE_WORD = 'DELETE'

export function DeleteAccount({ name, className = '' }: { name: string | null; className?: string }) {
  const t = useT()
  const live = useAuthStore((s) => s.mode) === 'cloud'
  const [open, setOpen] = useState(false)
  if (!live) return null
  return (
    <DeskBlock className={className} data-testid="account-delete">
      <Button variant="secondary" className="whitespace-nowrap" onClick={() => setOpen(true)} data-testid="delete-open">
        {t('support.delete')}
      </Button>
      {open && <DeletePage name={name} onClose={() => setOpen(false)} />}
    </DeskBlock>
  )
}

function DeletePage({ name, onClose }: { name: string | null; onClose: () => void }) {
  const t = useT()
  const deleteAccount = useAuthStore((s) => s.deleteAccount)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  // taken the moment the press lands, before React draws it busy: a double tap cannot ask twice
  const asked = useRef(false)
  const word = name === null ? DELETE_WORD : companyNameToSend(name)
  const sent = name === null ? typed.trim() : companyNameToSend(typed)
  const ready = sent === word

  const press = () => {
    if (asked.current || !ready) return
    asked.current = true
    setBusy(true)
    setRefusal(null)
    void (async () => {
      const r = await deleteAccount(sent)
      // a yes closes the session, and the gate takes this page away with the rest: nothing more is drawn here
      if (r.ok) return
      setRefusal(r.refusal)
      setBusy(false)
      asked.current = false
    })()
  }

  const ask = t('profile.restartConfirm', { name: word })
  return (
    <DetailPage title={t('support.delete')} onClose={busy ? () => undefined : onClose} data-testid="delete-page">
      <Paper
        foot={
          // the answer is printed UNDER the press: a refusal of any length moves nothing that is under the finger
          <div className="flex flex-col gap-3">
            <Button variant="destructive" size="lg" className="w-full" busy={busy} busyLabel={t('support.deleting')} disabled={!ready} onClick={press} data-testid="delete-press">
              {t('support.deleteForever')}
            </Button>
            <div className="min-h-6" data-testid="delete-answer">
              {refusal && (
                <Note tone="danger" code={refusal.code} figures={refusal.figures}>
                  {refusal.sentence}
                </Note>
              )}
            </div>
          </div>
        }
      >
        <p className="text-t-body text-ink" data-testid="delete-warning">
          {t(name === null ? 'support.deleteWarningBare' : 'support.deleteWarning')}
        </p>
        <p className="text-t-body font-semibold text-ink" data-testid="delete-no-undo">
          {t('support.deleteNoUndo')}
        </p>
        <div>
          <p className="text-t-label text-ink-muted">{ask}</p>
          <Field
            icon={null}
            className="mt-2"
            value={typed}
            maxLength={COMPANY_NAME_MAX}
            disabled={busy}
            onChange={(e) => setTyped(e.target.value)}
            aria-label={ask}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            data-testid="delete-confirm"
          />
        </div>
      </Paper>
    </DetailPage>
  )
}
