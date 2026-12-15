import { useState } from 'react'
import { Button, DeskBlock, Field, HarbourScene, Hint, LanguageSwitch, Note, PageSplit, Paper, Row, Sheet, useWide } from '../../components/ui'
import { cmdFoundHouse } from '../../lib/rpc'
import type { Refusal } from '../../lib/rpc'
import { useWorld } from '../../live/worldStore'
import { NationPicker } from '../../live/NationPicker'
import { FoundingMap } from './FoundingMap'
import { useT } from '../../lib/i18n'
import { COIN } from '../../lib/format'
import { COMPANY_NAME_MAX, companyNameToSend } from '../../domain/company'
import { shown } from '../../app/launchList'

// FOUNDING THE COMPANY (2026-12-04, the renewal's direction B). The first screen of a new player's game is a place: the harbour
// she will sail from at dawn, her one ship at anchor in it, and ONE paper on the desk: the company's name, its country, and the
// one brass button. Beside it the desk says what she gets, as figures.
//
// The server judges the name (public.company_name_refusal): this screen prints its sentence and its fixes and translates nothing.
// PRT is only the first choice shown: the list is the server's foundable nations, and she may pick any.
//
// THE ORDER ON THE PAPER (owner row 412 slice 2, 2026-12-08; remaster R1): the country first, ON THE MAP (FoundingMap.tsx: its capital
// is her HQ, its card under the chart), the list of the same countries under it; then the name; then Start.

/** Her one ship: what a new company is given (the picture's hull; the figures are the server's words in `found.more`). */
const FIRST_SHIP = ['caravel'] as const
const DAWN = 6

export function SignTheBook() {
  const t = useT()
  const wide = useWide()
  const refresh = useWorld((s) => s.refresh)
  const nationByCode = useWorld((s) => s.nationByCode)
  const portByCode = useWorld((s) => s.portByCode)
  const [name, setName] = useState('')
  const [asked, setNation] = useState('PRT')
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
      // the world read now returns a house, and the gate that drew this screen opens
      await refresh()
      return
    }
    setRefusal(r.refusal)
    setBusy(false)
  }

  // THE PICTURE: over the paper on a phone; on a wide glass at the head of the side column, so the paper and its button stand
  // on the first glass (a short desktop is 731 px tall).
  const picture = (
    <HarbourScene
      hour={DAWN}
      kinds={FIRST_SHIP}
      size={wide ? 'gate' : 'strip'}
      label={capital ?? t('found.yourCapital')}
      className="rounded-sheet shadow-raise ring-1 ring-plate-edge"
      data-testid="found-picture"
    />
  )

  return (
    <Sheet title={t('found.title')} layout="page" data-testid="found">
      {!wide && <div className="mb-4">{picture}</div>}
      <PageSplit
        data-testid="found-page"
        main={
          <>
            <Paper
              data-testid="found-form"
              foot={
                <Button variant="primary" size="lg" className="w-full" disabled={busy || name.trim().length === 0} onClick={() => void sign()} data-testid="found-start">
                  {t(busy ? 'found.starting' : 'found.start')}
                </Button>
              }
            >
              <p className="text-t-label font-semibold text-ink-muted">{t('found.countryQ')}</p>
              <FoundingMap nations={open} value={nation} onChange={setNation} />
              <NationPicker value={nation} onChange={setNation} founding label={t('found.country')} />

              <label htmlFor="house-name" className="mt-1 block text-t-label font-semibold text-ink-muted">
                {t('found.nameQ')}
              </label>
              {/* the one field in the game that is a SIGNATURE: the company's name is written in the name face */}
              <Field
                icon={null}
                id="house-name"
                value={name}
                maxLength={COMPANY_NAME_MAX}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && name.trim() && !busy) void sign()
                }}
                placeholder="Casa de Aveiro"
                autoComplete="off"
                className="font-name"
              />
              <Hint>{t('found.nameRule')}</Hint>

              {refusal && (
                <Note tone="danger" code={refusal.code} figures={refusal.figures}>
                  {refusal.sentence}
                </Note>
              )}
            </Paper>

            {refusal && refusal.fixes.length > 0 && (
              <DeskBlock title={t('found.try')} data-testid="found-try">
                {refusal.fixes.slice(0, 4).map((fix, i, shown) => (
                  <Row key={fix} label={fix} hairline={i < shown.length - 1} />
                ))}
              </DeskBlock>
            )}
          </>
        }
        side={
          <>
            {wide && picture}
            <DeskBlock icon="ship" title={t('found.moreTitle')} data-testid="found-begin">
              <p className="text-t-title tabular-nums break-words text-ink">{t('found.more', { coin: COIN, capital: capital ?? t('found.yourCapital') })}</p>
            </DeskBlock>
            {shown('language') && (
              <DeskBlock title={t('common.language')} data-testid="found-language">
                <LanguageSwitch className="w-fit" />
              </DeskBlock>
            )}
          </>
        }
      />
    </Sheet>
  )
}
