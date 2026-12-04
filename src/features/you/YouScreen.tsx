import { Bar, Clip, HOUSE_NAME_CLASS, Hairline, Icon, ListPanel, MasteryRing, PageSplit, PlateDisc, Sheet, goodIcon, masteredTone } from '../../components/ui'
import { useMasteryLevels } from '../../live/goodsMastery'
import { formatInt } from '../../lib/format'
import type { PlayerHouse } from '../../lib/rpc'
import { useWorld } from '../../live/worldStore'
import { WorldFailed, WorldLoading } from '../../live/WorldGate'
import { CaptainRows, CaptainTray } from '../../live/YourCaptains'
import { useYourCaptains } from '../../live/useYourCaptains'
import { tabHref, tabWord } from '../../app/navTabs'
import { properName, useLocale, useT } from '../../lib/i18n'
import { Link, useNavigate } from 'react-router-dom'
import { companyRoom, useHouseRoom } from '../../live/houseRoom'
import { YouLevelsDoor } from './Levels'
import { LogbookDoor } from './Logbook'
import { useLevels } from '../../live/useLevels'
import { HullCountry } from '../../live/HullCountry'
import { seasOpened } from '../../live/levelWords'

// YOU — the owner, row 181 (2026-10-20): *"Create a tab for personal info, such as my level, my ships, captains, achievements, levels etc."*
//
// THE PORT'S LANGUAGE (renewal 2026-12-03, docs/design/renewal-2026-12-03/b-port.md): no navy card holds a row of label and figure.
//   THE HEAD     on the desk, no box: the house's flag on its disc and her NAME in the name face, her specialty under it; then her three
//                house figures side by side, parted by brass uprights: the TITLE (its name, a thick brass bar to the next title), the
//                REPUTATION (the balance as a figure, the day's cap as a thick brass bar) and the ROOM (fleets and ships she has of what she
//                may have, the door to Fleets). Every slot holds its height before its read lands, so nothing moves when it does.
//   MAIN         her captains, the one roster (src/live/YourCaptains.tsx, `world.captains`), by role.
//   SIDE         the doors: every level as a ring (the Levels page), the logbook's rings (its page), and the Account.
// Composition only: nothing here is read that was not read before and nothing is computed but a bar's fill. Achievements are not here
// because the game has none (decided by default, 2026-10-20). The ships are listed once, on Fleets (S7, 2026-11-24).

export function YouScreen() {
  // THE TITLE IS THE TAB'S OWN WORD (navTabs.tabWord) — one authority with the lit nav cell.
  const title = tabWord(useLocale(), '/you')
  // FIELDS, NOT THE STORE (worldStore.ts rule 4).
  const phase = useWorld((s) => s.phase)
  const fatal = useWorld((s) => s.fatal)
  if (phase === 'failed') return <WorldFailed title={title} refusal={fatal} />
  if (phase !== 'ready') return <WorldLoading title={title} />
  return <YouBody title={title} />
}

function YouBody({ title }: { title: string }) {
  const t = useT()
  const player = useWorld((s) => s.player)
  // 0160: the one captains face, ONE read and ONE open captain; her rows stand in the list and her tray beside it
  const face = useYourCaptains()

  return (
    <Sheet title={title} layout="page" data-testid="you">
      {player !== null ? <HouseHead player={player} /> : <RoomLine />}
      <PageSplit
        data-testid="you-page"
        main={
          <ListPanel
            look="card"
            columns="fit"
            icon="crew"
            title={t('books.captains')}
            count={face.captains.length === 0 ? undefined : <span data-testid="your-captains-count">{formatInt(face.captains.length)}</span>}
            data-testid="your-captains"
          >
            <CaptainRows face={face} />
          </ListPanel>
        }
        side={
          // THE DOORS, ON THE DESK: no box round each, a brass hairline between them
          <div className="flex min-w-0 flex-col gap-4">
            {player === null ? (
              <p className="text-t-body text-ink-muted" data-testid="levels">
                <span data-testid="you-no-company">{t('you.noCompany')}</span>
              </p>
            ) : (
              <>
                <YouLevelsDoor />
                <LogbookDoor />
              </>
            )}
            <AccountRow />
          </div>
        }
      />
      <CaptainTray face={face} />
    </Sheet>
  )
}

/** THE ACCOUNT, ONE LINE (the visual overhaul's slice 2): the language in its own script and the door to `/profile` (the Account page),
 *  a real anchor whose plain click routes in place. Its word is the tab table's (`tabWord`), one authority with that page's title. */
function AccountRow() {
  const t = useT()
  const locale = useLocale()
  const navigate = useNavigate()
  return (
    <div data-testid="you-account">
      <Hairline className="mb-1" />
      <a
        href={tabHref('/profile')}
        onClick={(e) => {
          e.preventDefault()
          navigate('/profile')
        }}
        className="flex min-h-11 items-center gap-2 rounded-control text-t-body text-ink hover:text-accent"
        data-testid="you-account-row"
      >
        <Icon name="cog" size={18} className="shrink-0 text-accent" />
        <span className="min-w-0 flex-1 font-semibold">{tabWord(locale, '/profile')}</span>
        <span className="text-t-caption text-ink-muted">{t(locale === 'ko' ? 'common.korean' : 'common.english')}</span>
        <Icon name="chevron" size={16} className="shrink-0 text-ink-muted" />
      </a>
    </div>
  )
}

/** THE ROOM THE COMPANY HAS (F5, 2026-11-11; docs/FLEETS_AND_SLOTS.md 2.7): fleets she has of the fleets she may have, ships of the ships she
 *  may have, as `world.house_room` serves them. The figure is the door to Fleets, where the room is used and opened. */
function RoomLine() {
  const t = useT()
  const room = companyRoom(useHouseRoom())
  return (
    <Link to="/fleets" className="flex min-h-11 min-w-0 items-center gap-2 rounded-control text-ink hover:text-accent" data-testid="you-room">
      <Icon name="anchor" size={18} className="shrink-0 text-accent" aria-hidden />
      {/* its slot stands before the room read lands (one line), so nothing moves when it does */}
      <span className="min-w-0 flex-1 text-t-body font-semibold tabular-nums">
        {room
          ? t('you.room', {
              a: formatInt(room.fleets.used),
              b: formatInt(room.fleets.have),
              c: formatInt(room.hulls.used),
              d: formatInt(room.hulls.have),
            })
          : ' '}
      </span>
      <Icon name="chevron" size={16} className="shrink-0 text-ink-muted" />
    </Link>
  )
}

/** THE HEAD OF THE PAGE, ON THE DESK: her flag and her name, her specialty; her title, her Reputation and her room, parted by brass
 *  uprights (a phone: the title and the Reputation side by side, the room under them). Nothing here is read twice: the title is the
 *  levels read's, the Reputation the house read's, the room `world.house_room`'s. */
function HouseHead({ player }: { player: PlayerHouse }) {
  return (
    <section className="flex min-w-0 flex-col gap-4 border-b border-hairline pb-4" data-testid="you-plate">
      <div className="flex min-w-0 items-center gap-3">
        {player.nation && (
          <PlateDisc data-testid="you-plate-flag">
            <HullCountry nation={player.nation} compact size="title" />
          </PlateDisc>
        )}
        <div className="flex min-w-0 flex-col">
          {/* the name whole (names.whole): it wraps, never clips */}
          <h2 className={HOUSE_NAME_CLASS}>
            <Clip data-testid="you-plate-name">{player.company_name}</Clip>
          </h2>
          <Specialty />
        </div>
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-[minmax(0,1.3fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-x-6">
        <HouseTitle />
        <Hairline upright className="max-md:hidden" />
        <Reputation player={player} />
        <Hairline upright className="max-md:hidden" />
        <div className="col-span-2 min-w-0 md:col-span-1 md:self-center">
          <RoomLine />
        </div>
      </div>
    </section>
  )
}

/** HER SPECIALTY (0479, goods mastery): her highest good on its ladder, as the good's mark in its level ring and its name, gold at the
 *  top. The line keeps its height before the mastery read lands; dark, or before her first sale, it stays empty. */
function Specialty() {
  const t = useT()
  const levels = useMasteryLevels()
  const goodByCode = useWorld((s) => s.goodByCode)
  const s = levels.specialty
  const name = s ? (goodByCode[s.good]?.name ?? s.good) : null
  return (
    <span className="flex min-h-7 min-w-0 items-center gap-1.5">
      {s && name && (
        <span className="flex min-w-0 items-center gap-1.5" data-testid="you-specialty" data-good={s.good} data-level={s.level}>
          <MasteryRing level={s.level} top={levels.top} size={28} label={t('mastery.ring', { good: name, n: s.level, top: levels.top })}>
            <Icon name={goodIcon(s.good, s.kind)} size={14} className="text-accent" />
          </MasteryRing>
          <span className="min-w-0 break-words text-t-caption">
            <span className="text-ink-muted">{t('mastery.specialty')}</span> <span className={masteredTone(s.level >= levels.top, 'text-ink')}>{name}</span>
          </span>
        </span>
      )}
    </span>
  )
}

/** THE TITLE (0215): its name in the name face and its level, a thick brass bar to the next title (the lower of her Trading and
 *  Exploration levels against the level it asks: the served figures, nothing summed), and the next title with the two levels it asks;
 *  what it opens only while sea limits are on. Its three lines stand before the levels read lands. */
function HouseTitle() {
  const t = useT()
  const locale = useLocale()
  const v = useLevels().view
  const lit = v && v.company ? v : null
  const name = lit ? (lit.title.name ? properName('title', lit.title.name, lit.title.name) : t('command.lvTitle')) : null
  const next = lit?.title.next ?? null
  const pct = lit && next ? (Math.min(lit.tracks.trading.level, lit.tracks.exploration.level) / Math.max(1, next.level)) * 100 : lit ? 100 : 0
  return (
    <div className="flex min-w-0 flex-col gap-1.5" data-testid="levels-title" data-level={lit?.title.level}>
      <span className="flex min-h-7 min-w-0 items-center gap-2">
        <Icon name="coronet" size={20} className="shrink-0 text-accent" aria-hidden />
        <span className="min-w-0 break-words font-name text-t-body font-bold text-ink sm:text-t-heading">{name ?? t('command.lvTitle')}</span>
      </span>
      <Bar
        pct={pct}
        size="tall"
        tone="accent"
        label={t('command.lvTitle')}
        figure={<span className="whitespace-nowrap text-t-caption tabular-nums text-ink-muted">{lit ? t('command.lvLevel', { n: lit.title.level }) : ' '}</span>}
      />
      <span className="min-h-[1.125rem] break-words text-t-caption text-ink-muted" data-testid="levels-title-next">
        {lit &&
          (next
            ? t('command.lvTitleNext', {
                name: properName('title', next.name, next.name),
                tracks: t('command.goalTracks', { a: lit.tracks.trading.level, b: lit.tracks.exploration.level, n: next.level }),
              })
            : t('command.lvTitleTop'))}
        {/* what the title opens, only while sea limits are on (2026-11-23, finding 14) */}
        {lit && next && lit.title.seas_bite && next.opens.length > 0 && (
          <span className="block" data-testid="levels-opens">
            <span title={seasOpened(locale, next.opens)}>{t('command.lvOpens', { what: t('command.lvSeas', { n: next.opens.length }) })}</span>
          </span>
        )}
      </span>
    </div>
  )
}

/** REPUTATION (0352, owner row 317): the served balance, and what today's capped earnings stand at against the day's cap
 *  (`public.reputation_card`), the cap as a thick brass bar. Nothing is computed here. A server before 0352 serves none: the slot stays. */
function Reputation({ player }: { player: PlayerHouse }) {
  const t = useT()
  const rep = player.reputation
  if (!rep) return <span />
  const today = t('shell.repToday', { a: formatInt(rep.today), b: formatInt(rep.cap) })
  return (
    <div className="flex min-w-0 flex-col gap-1.5" data-testid="you-reputation">
      <span className="flex min-h-7 min-w-0 flex-wrap items-baseline gap-x-2" data-testid="you-reputation-balance" data-value={rep.balance}>
        <Icon name="laurel" size={20} className="shrink-0 self-center text-accent" aria-hidden />
        <span className="text-t-title font-bold tabular-nums text-ink">{formatInt(rep.balance)}</span>
        <span className="text-t-caption text-ink-muted">{t('shell.reputation')}</span>
      </span>
      <Bar pct={rep.cap > 0 ? (rep.today / rep.cap) * 100 : 0} size="tall" tone="accent" label={`${t('shell.reputation')} · ${today}`} />
      <span className="text-t-caption tabular-nums text-ink-muted" data-testid="you-reputation-today">
        {today}
      </span>
    </div>
  )
}
