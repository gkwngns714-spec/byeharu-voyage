import { NotifySwitch } from './NotifySwitch'
import { useState } from 'react'
import { Button, Clip, DeskBlock, Facts, Icon, LanguageSwitch, Note, PageSplit, Paper, Row, Sheet } from '../../components/ui'
import { cmdChangeCountry, type Refusal } from '../../lib/rpc'
import { HullCountry } from '../../live/HullCountry'
import { NationPicker } from '../../live/NationPicker'
import { useAuthStore } from '../../store/authStore'
import { useWorld } from '../../live/worldStore'
import { formatDate } from '../../lib/format'
import { useShellState } from '../../app/shellState'
import { tabWord } from '../../app/navTabs'
import { properName, useLocale, useT } from '../../lib/i18n'
import { RenameCompany } from './RenameCompany'
import { RestartCompany } from './RestartCompany'
import { SignOutPress } from '../../app/SignOutPress'
import { shown } from '../../app/launchList'
import { ChangePassword } from './ChangePassword'
import { ReportProblem } from '../../live/ReportProblem'
import { DeleteAccount } from '../../live/DeleteAccount'

// THE ACCOUNT (redrawn 2026-12-04 in the port's language): the company's line (its flag, its name in the name face, its country
// and founding day, and the one rename), the country, and beside them the language, the sign-in and the restart. Blocks of the
// desk parted by hairlines; the one decision this page holds (sailing for another country) opens as ONE paper under the row
// that asked for it, with its one brass button. The levels, the captains and the room are You's.

export function ProfileScreen() {
  const t = useT()
  const title = tabWord(useLocale(), '/profile')
  const player = useWorld((s) => s.player)
  const user = useAuthStore((s) => s.user)
  const authMode = useAuthStore((s) => s.mode)
  const { nowMs } = useShellState()

  return (
    <Sheet title={title} layout="page" data-testid="profile">
      <PageSplit
        data-testid="profile-page"
        main={
          <>
            <DeskBlock>
              {player ? (
                // THE RENAME PRESS HAS ITS OWN PLACE: under the name on a phone, at the right from a tablet, whatever its words and
                // the name's length are. It never wraps by fit, so saving a new name moves nothing under this line.
                <div data-testid="house-line" className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                  {player.nation && <HullCountry nation={player.nation} compact size="title" />}
                  <div className="min-w-0 flex-1">
                    <h2 className="font-name text-t-heading font-bold text-ink">
                      <Clip>{player.company_name}</Clip>
                    </h2>
                    <Facts
                      className="block text-t-caption text-ink-muted"
                      items={[
                        player.nation ? properName('nation', player.nation, player.nation_name ?? player.nation) : player.nation_name,
                        <span className="whitespace-nowrap">{t('profile.since', { date: founded(player.founded_at, nowMs) })}</span>,
                      ]}
                    />
                  </div>
                  </div>
                  {player.rename_free !== undefined && <RenameCompany name={player.company_name} free={player.rename_free} className="shrink-0 self-start sm:self-center" />}
                </div>
              ) : (
                <Row label={t('profile.noCompany')} tone="muted" hairline={false} />
              )}
            </DeskBlock>

            {player && player.nation && <CountrySection nation={player.nation} changeAt={player.nation_change_at} nowMs={nowMs} />}
          </>
        }
        side={
          <>
            {shown('language') && (
              <DeskBlock title={t('common.language')} data-testid="profile-language">
                <LanguageSwitch className="w-fit" />
              </DeskBlock>
            )}

            <NotifySwitch />

            <DeskBlock data-testid="profile-account">
              {authMode === 'local' ? (
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                  <p className="flex min-w-0 flex-[1_1_12rem] items-center gap-2" data-testid="profile-local">
                    <Icon name="info" size={20} className="shrink-0 text-warning" />
                    <Facts className="min-w-0 text-t-label text-ink-muted" items={[t('profile.localOnly'), t('profile.localWhere')]} />
                  </p>
                  <SignOutPress testid="sign-out" />
                </div>
              ) : (
                <Row
                  hairline={false}
                  label={<span className="text-ink-muted">{user?.email ?? t('profile.signedIn')}</span>}
                  value={<SignOutPress testid="sign-out" />}
                />
              )}
            </DeskBlock>

            {authMode === 'cloud' && (
              <DeskBlock data-testid="profile-password">
                <ChangePassword />
              </DeskBlock>
            )}

            <ReportProblem />

            {player?.restart && <RestartCompany name={player.company_name} card={player.restart} />}

            {/* DELETE ACCOUNT, LAST ON THE PAGE (0593): under everything else, away from Log out; drawn only with a sign-in */}
            <DeleteAccount name={player?.company_name ?? null} />
          </>
        }
      />
    </Sheet>
  )
}

/** THE COUNTRY (0113): the flag she sails under, and the one press that changes it. The server judges (the wait between
 *  changes, the powers that may be joined); a refusal is printed in its own sentence. */
function CountrySection({ nation, changeAt, nowMs }: { nation: string; changeAt: string | null; nowMs: number }) {
  const t = useT()
  const refresh = useWorld((s) => s.refresh)
  const nationByCode = useWorld((s) => s.nationByCode)
  const [open, setOpen] = useState(false)
  const [pick, setPick] = useState(nation)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const waiting = changeAt !== null && Date.parse(changeAt) > nowMs
  const change = async () => {
    setBusy(true)
    setRefusal(null)
    const r = await cmdChangeCountry(pick)
    if (r.ok) {
      await refresh()
      setOpen(false)
    } else setRefusal(r.refusal)
    setBusy(false)
  }
  return (
    <DeskBlock title={t('profile.country')} data-testid="country">
      <Row
        hairline={false}
        label={<HullCountry nation={nation} />}
        value={
          waiting ? (
            <span className="text-t-caption text-ink-faint" data-testid="country-next">
              {t('profile.nextChange', {
                date: formatDate(Date.parse(changeAt), {
                  month: 'short',
                  day: 'numeric',
                }),
              })}
            </span>
          ) : (
            <Button variant="secondary" aria-expanded={open} data-testid="country-change" onClick={() => setOpen((o) => !o)}>
              {t(open ? 'profile.keep' : 'profile.change')}
            </Button>
          )
        }
      />
      {/* THE ONE PAPER: the decision opens under the row that asked for it, and the row does not move */}
      {open && !waiting && (
        <Paper
          className="mt-2"
          data-testid="country-paper"
          foot={
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              busy={busy}
              busyLabel={t('profile.changing')}
              disabled={pick === nation}
              data-testid="country-confirm"
              onClick={() => void change()}
            >
              {t('profile.sailFor', {
                nation: nationByCode[pick]?.name ?? pick,
              })}
            </Button>
          }
        >
          <NationPicker value={pick} onChange={setPick} label={t('profile.country')} />
          <p className="text-t-caption text-ink-muted" data-testid="country-cost">
            {t('profile.influenceStays')}
          </p>
          {refusal && (
            <Note tone="danger" code={refusal.code} figures={refusal.figures}>
              {refusal.sentence}
            </Note>
          )}
        </Paper>
      )}
    </DeskBlock>
  )
}

/** The founding day, short: the year only when it is not this one. */
function founded(iso: string, nowMs: number): string {
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return iso.slice(0, 10)
  const sameYear = d.getFullYear() === new Date(nowMs).getFullYear()
  return formatDate(d.getTime(), {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
}
