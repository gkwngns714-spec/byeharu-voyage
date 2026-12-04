import { useState } from 'react'
import { Button, Field, GroupHeading, Hairline, Hint, LanguageSwitch, Note, PageSplit, Paper, Row, Sheet } from '../../components/ui'
import { cmdFoundHouse } from '../../lib/rpc'
import type { Refusal } from '../../lib/rpc'
import { useWorld } from '../../live/worldStore'
import { NationPicker } from '../../live/NationPicker'
import { useT } from '../../lib/i18n'
import { COIN } from '../../lib/format'
import { COMPANY_NAME_MAX, companyNameToSend } from '../../domain/company'

// SIGN THE BOOK — the first thing a captain on a real server ever sees, and until 2026-08-20 it
// did not exist.
//
// ── WHY THERE WAS NOTHING HERE ─────────────────────────────────────────────────────────────────
// Local mode founds its one captain during boot (localDb.ts calls `public.new_house()` as the
// superuser it is), so no screen was ever needed and none was ever missed. On a real project that
// function is revoked from every client role — permanently and correctly, because it takes a uid
// and a client holding it could found a house on somebody else's account. So a signed-in player
// arrived at an empty world with nothing to press. Migration 0011 gave the server side
// (`cmd.found_house(name)`, which takes NO uid and reads auth.uid() itself); this is the door.
//
// ── IT ASKS FOR TWO THINGS ─────────────────────────────────────────────────────────────────────
// A name, and (0143, owner 2026-10-17: like Uncharted Waters, every company belongs to a country)
// the country it sails for — Portugal unless chosen. Not a starting port, not a ship: DESIGN K.1
// opens every captain the same way — one Barca called Gaivota, 40,000 ducats — alongside in the
// chosen country's capital, and the server is what decides that (cmd.found_house), not this form.
// The capital's name printed here is read off the served catalogue, never kept here.
//
// ── AND IT VALIDATES NOTHING ───────────────────────────────────────────────────────────────────
// No length check, no "name taken" check, no trimming rules. `public.players` already carries
// `unique` and `check (length(btrim(company_name)) between 3 and 24)`, and 0011 turns each of those
// into a refusal with a sentence. Re-implementing them here would be a second authority that drifts
// the first time the constraint changes — so the button simply asks, and prints what comes back.
// 0503 (the owner's specification, 2026-11-25): THE NAME'S RULE is one server reading, `public.company_name_refusal`, shared with the
// rename in Profile: letters and digits with single spaces, and not a country's, a place's, a trade good's or another company's
// name. Its sentence is printed as it arrives. The name is only sent composed and trimmed (companyName.ts), and the field stops at 24.

export function SignTheBook() {
  const t = useT()
  const refresh = useWorld((s) => s.refresh)
  const nationByCode = useWorld((s) => s.nationByCode)
  const portByCode = useWorld((s) => s.portByCode)
  const [name, setName] = useState('')
  const [asked, setNation] = useState('PRT')
  // the served list is the choice (`foundable`, 0512): a default it does not hold gives way to its first
  const open = Object.values(nationByCode).filter((n) => n.foundable).sort((a, b) => a.name.localeCompare(b.name))
  const nation = open.some((n) => n.code === asked) ? asked : (open[0]?.code ?? asked)
  const capitalCode = nationByCode[nation]?.capital ?? null
  const capital = capitalCode ? (portByCode[capitalCode]?.name ?? capitalCode) : null
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)

  const sign = async () => {
    setBusy(true)
    setRefusal(null)
    const r = await cmdFoundHouse(companyNameToSend(name), nation)
    if (r.ok) {
      // The house exists now; the read is what makes it appear. Nothing here writes to the store.
      await refresh()
      return
    }
    setRefusal(r.refusal)
    setBusy(false)
  }

  return (
    // THE PAGE (renewal slice 2, docs/design/renewal-2026-12-03/b-port.md "one paper holds the one decision"): MAIN the book's page she
    // signs, one paper with its one brass button; SIDE (the page's side column) what she begins with, as figures, and the language. One
    // column on a phone, the paper first. No card anywhere.
    <Sheet title={t('found.title')} layout="page" data-testid="found">
      <PageSplit
        data-testid="found-page"
        side={
          <div className="flex min-w-0 flex-col gap-5">
            <section className="min-w-0" aria-label={t('found.moreTitle')} data-testid="found-begin">
              <GroupHeading>{t('found.moreTitle')}</GroupHeading>
              <Hairline className="mb-2" />
              <span className="block text-right text-t-figure tabular-nums text-ink">{t('found.more', { coin: COIN, capital: capital ?? t('found.yourCapital') })}</span>
            </section>
            <section className="min-w-0" aria-label={t('common.language')} data-testid="found-language">
              <GroupHeading>{t('common.language')}</GroupHeading>
              <Hairline className="mb-2" />
              <LanguageSwitch className="w-full" />
            </section>
          </div>
        }
        main={
          <Paper
            label={t('found.title')}
            name={t('found.nameQ')}
            data-testid="found-form"
            foot={
              <>
                {/* A refusal is DATA (DESIGN F.5): the server's sentence as it arrives, and its fixes under it; the code goes to
                    console.debug (Note's own rule), never to the screen */}
                {refusal && (
                  <Note tone="danger" code={refusal.code} figures={refusal.figures}>
                    {refusal.sentence}
                  </Note>
                )}
                {refusal && refusal.fixes.length > 0 && (
                  <div className="flex min-w-0 flex-col" data-testid="found-try" aria-label={t('found.try')}>
                    {refusal.fixes.slice(0, 4).map((fix, i, shown) => (
                      <Row key={fix} label={fix} hairline={i < shown.length - 1} />
                    ))}
                  </div>
                )}
                <Button variant="primary" size="lg" className="w-full" disabled={busy || name.trim().length === 0} onClick={() => void sign()}>
                  {t(busy ? 'found.starting' : 'found.start')}
                </Button>
              </>
            }
          >
            {/* The house's name is typed in the name face: this is the one field in the game that is a SIGNATURE. `Field` owns the
                chrome; the serif is this screen's own decision, passed through className (the input inherits the face). */}
            <Field
              icon={null}
              id="house-name"
              aria-label={t('found.nameQ')}
              value={name}
              maxLength={COMPANY_NAME_MAX}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && name.trim() && !busy) void sign()
              }}
              placeholder="Casa de Aveiro"
              autoComplete="off"
              autoFocus
              className="font-name"
            />
            <Hint>{t('found.nameRule')}</Hint>
            <Hairline />
            <span className="text-t-label text-ink-muted">{t('found.countryQ')}</span>
            <NationPicker value={nation} onChange={setNation} founding label={t('found.country')} />
          </Paper>
        }
      />
    </Sheet>
  )
}
