import { useState } from 'react'
import { Button, Clip, HOUSE_NAME_CLASS, DetailFolds, FOLD, Facts, FoldArea, FoldMark, Hairline, Icon, LanguageSwitch, Note, PageSplit, PlateDisc, Sheet } from '../../components/ui'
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

// PROFILE (in Cabin) — docs/UI_DIRECTION.md §6:
//
//   Casa de Aveiro · Portugal · since 9 Sep
//   Trading     ▔▔▔▔▔▔▔▔▔▔ 1
//   Exploration ▔▔▔▔▔▔▔▔▔▔ 1               ← levels live here, as Bars
//   (no Appearance row: the game is dark only; the owner removed the light scheme on 2026-11-12)
//   [Sign out]
//
// ── WHAT §2 ITEM 18 COUNTED, AND WHERE EACH THING WENT ─────────────────────────────────────────
//   `This world` (mode, phase, port count, good count, `9,600x`)   → deleted. Developer telemetry
//                on a player screen; the mode and the compression are on the console at boot
//                (supabase.ts), which is where a diagnostic belongs.
//   `Not in the game yet` (three bullets of unbuilt features)       → deleted. A roadmap is this
//                repository's, not the player's — the bullets are in git history and
//                docs/OWNER_REQUESTS.md, where a to-do list lives.
//   `Session` card (a sentence, a ⓘ, `Sign out`, `No account…`)     → one row at the foot: the
//                account it signs out of, or the reason it cannot.
//   `The house` card (company, nation, level, founded, lying at)     → the one house line. "Lying
//                at" is where her fleet is, and FLEETS says so; `company_level` is read by no
//                rule and printed nowhere now.
//   Rank's `Levels` card (the three tracks, 0069)                    → here as Bars, and SINCE
//                2026-10-20 (owner row 181) on the YOU tab: the levels went to the first screen
//                §6 had for them, and have now gone to the one the owner asked for by name.
//                features/you/YouScreen.tsx carries them, and this screen prints no ladder — two
//                screens drawing one is two answers to "what level am I".
//
// ── THE PORT'S LANGUAGE (renewal 2026-12-03, docs/design/renewal-2026-12-03/b-port.md) ──────────────────────────────────────────
// No card round any block: the house, its country, the language and the account stand on the desk, parted by brass hairlines, the
// house's name in the name face. Rename and Restart OPEN IN PLACE (DetailFolds): their page unfolds under the press that opened it,
// the tab bar stays pressable and Back closes it (the review of 2026-12-03, breaches 7 and 8: the pop-up page covered the bar).
//
// ── SIGN-OUT KEEPS ITS REASON ──────────────────────────────────────────────────────────────────
// In local mode `authStore.signOut()` opens with `if (!supabase) return`, so the button used to be
// enabled and inert — the one option that teaches a player their taps may mean nothing. It stays
// DISABLED with the reason beside it, and the reason is the one thing a player must not learn by
// losing a save: this house lives in this browser and clearing its storage ends it.

export function ProfileScreen() {
  const t = useT()
  // THE TITLE IS THE TAB'S OWN WORD (navTabs.tabWord) — one authority with the lit nav cell.
  const title = tabWord(useLocale(), '/profile')
  // FIELDS, NOT THE STORE (worldStore.ts rule 4).
  const player = useWorld((s) => s.player)
  const user = useAuthStore((s) => s.user)
  const authMode = useAuthStore((s) => s.mode)
  const signOut = useAuthStore((s) => s.signOut)
  const { nowMs } = useShellState()
  const [busy, setBusy] = useState(false)

  return (
    // THE PAGE (2026-11-05, owner row 267): MAIN the company and its country as cards, SIDE (the tray's column) the language and
    // the account. One column on a phone, the company first. The page scrolls; nothing inside it does.
    <Sheet title={title} layout="page" data-testid="profile">
      <DetailFolds>
        <PageSplit
          data-testid="profile-page"
          main={
            <>
              {/* THE HOUSE, ON THE DESK: her flag on its disc, her name whole in the name face, her country and founding day quiet under it;
                  Rename beside the name opens its fold under this block */}
              <FoldArea className="min-w-0">
                {player ? (
                  <div data-testid="house-line" className="flex min-w-0 flex-wrap items-center gap-3 border-b border-hairline pb-4">
                    {player.nation && (
                      <PlateDisc>
                        <HullCountry nation={player.nation} compact size="title" />
                      </PlateDisc>
                    )}
                    {/* under 768 px the name takes the line beside the disc and Rename stands under it, whatever its word: a press whose word shortens
                        after a rename ("Rename (1 free)" to "Rename") never pulls it up beside the name and moves the page under it */}
                    <div className="min-w-0 flex-[1_1_10rem] max-md:basis-[calc(100%-3.75rem)]">
                      <h2 className={HOUSE_NAME_CLASS}>
                        <Clip>{player.company_name}</Clip>
                      </h2>
                      {/* THE FACTS TURN ONLY AT A DOT (owner, 2026-11-12): "since / Nov 12" broke a date in two */}
                      <Facts
                        className="block text-t-caption text-ink-muted"
                        items={[
                          player.nation ? properName('nation', player.nation, player.nation_name ?? player.nation) : player.nation_name,
                          <span className="whitespace-nowrap">{t('profile.since', { date: founded(player.founded_at, nowMs) })}</span>,
                        ]}
                      />
                    </div>
                    {/* THE RENAME PRESS, BESIDE THE NAME (0503). Served `rename_free` decides its word; absent (a server before 0503): no press. */}
                    {player.rename_free !== undefined && <RenameCompany name={player.company_name} free={player.rename_free} className="ml-auto shrink-0" />}
                  </div>
                ) : (
                  <p className="text-t-body text-ink-muted" data-testid="house-line">
                    {t('profile.noCompany')}
                  </p>
                )}
              </FoldArea>

              {player && player.nation && <CountrySection nation={player.nation} changeAt={player.nation_change_at} nowMs={nowMs} />}
            </>
          }
          side={
            // on a phone the side stands under the country: a brass hairline parts them
            <div className="flex min-w-0 flex-col gap-4 max-lg:border-t max-lg:border-hairline max-lg:pt-4">
              {/* ONE WORD FOR LANGUAGE: the switch's own accessible name is `common.language` (the audit, 2026-10-31) */}
              <section className="min-w-0" data-testid="profile-language">
                <h3 className="mb-2 text-t-body font-semibold text-ink">{t('common.language')}</h3>
                <LanguageSwitch className="w-fit" />
              </section>
              <Hairline />
              <section className="min-w-0" data-testid="profile-account">
                {authMode === 'local' ? (
                  // A MARK AND ONE SHORT LINE (visual pass 3): this save lives in this browser only (clearing it ends the game)
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                    <p className="flex min-w-0 flex-[1_1_12rem] items-center gap-2" data-testid="profile-local">
                      <Icon name="info" size={20} className="shrink-0 text-warning" />
                      <Facts className="min-w-0 text-t-label text-ink-muted" items={[t('profile.localOnly'), t('profile.localWhere')]} />
                    </p>
                    <Button variant="secondary" disabled data-testid="sign-out">
                      {t('profile.signOut')}
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                    <span className="min-w-0 break-words text-t-label text-ink-muted">{user?.email ?? t('profile.signedIn')}</span>
                    <Button
                      variant="secondary"
                      busy={busy}
                      busyLabel={t('profile.signingOut')}
                      data-testid="sign-out"
                      onClick={async () => {
                        setBusy(true)
                        await signOut()
                        setBusy(false)
                      }}
                    >
                      {t('profile.signOut')}
                    </Button>
                  </div>
                )}
              </section>

              {/* 0509: served only while the owner's switch is on; dark draws nothing */}
              {player?.restart && (
                <>
                  <Hairline />
                  <FoldArea className="min-w-0">
                    <RestartCompany name={player.company_name} card={player.restart} />
                  </FoldArea>
                </>
              )}
            </div>
          }
        />
      </DetailFolds>
    </Sheet>
  )
}

/** YOUR COMPANY'S COUNTRY (0143, owner 2026-10-17: like Uncharted Waters, a company belongs to a
 *  country and can change it). The flag it sails under, and a change through `cmd.change_country`
 *  — which decides (once every few days, `nation_change_at`) and whose refusal is printed as it
 *  arrives. After a change the house is read again; nothing here writes the store. */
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
    // ON THE DESK: the word, then her flag and name with Change at the right; Change unfolds the picker in place, under it
    <section className="min-w-0 pt-4" data-testid="country">
      <h3 className="mb-2 text-t-body font-semibold text-ink">{t('profile.country')}</h3>
      <div className="flex min-h-11 min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <HullCountry nation={nation} />
        {waiting ? (
          <span className="text-t-caption text-ink-faint" data-testid="country-next">
            {t('profile.nextChange', {
              date: formatDate(Date.parse(changeAt), {
                month: 'short',
                day: 'numeric',
              }),
            })}
          </span>
        ) : (
          <Button variant="secondary" {...FOLD} aria-expanded={open} data-testid="country-change" onClick={() => setOpen((o) => !o)}>
            {t(open ? 'profile.keep' : 'profile.change')}
            <FoldMark size={16} />
          </Button>
        )}
      </div>
      {open && !waiting && (
        <div className="mt-3 border-l-2 border-accent pl-3">
          <NationPicker value={pick} onChange={setPick} label={t('profile.country')} />
          <p className="mt-2 text-t-caption text-ink-muted" data-testid="country-cost">
            {t('profile.influenceStays')}
          </p>
          {refusal && (
            <Note tone="danger" code={refusal.code} figures={refusal.figures} className="mt-3">
              {refusal.sentence}
            </Note>
          )}
          <div className="mt-3">
            <Button
              variant="primary"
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
          </div>
        </div>
      )}
    </section>
  )
}

/** "Sep 9", and the year only when it is not this one — the register date, in the player's
 *  calendar rather than the game's. `nowMs` is the shell's clock (shellState), never Date.now(). */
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
