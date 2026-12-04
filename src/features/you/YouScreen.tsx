import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bar, Crate, DeskBlock, HarbourScene, Icon, ListPanel, MarkRow, PageSplit, Plate, Row, Sheet, fleetHullsOf, masteredTone, useWide } from '../../components/ui'
import { useMasteryLevels } from '../../live/goodsMastery'
import { formatInt, gameTimeOfDayMs } from '../../lib/format'
import type { PlayerHouse } from '../../lib/rpc'
import { useWorld } from '../../live/worldStore'
import { WorldFailed, WorldLoading } from '../../live/WorldGate'
import { CaptainRows, CaptainTray } from '../../live/YourCaptains'
import { useYourCaptains } from '../../live/useYourCaptains'
import { tabHref, tabWord } from '../../app/navTabs'
import { useShellState } from '../../app/shellState'
import { properName, useLocale, useT } from '../../lib/i18n'
import { companyRoom, useHouseRoom } from '../../live/houseRoom'
import { YouLevelsDoor } from './Levels'
import { LogbookDoor } from './Logbook'
import { useLevels } from '../../live/useLevels'
import { HullCountry } from '../../live/HullCountry'
import { seasOpened } from '../../live/levelWords'

// YOU: THE COMPANY, AS A PLACE (2026-12-04, the renewal's direction B; the tab is owner row 181: "my level, my ships, captains").
//
//   THE PICTURE   her harbour at the game's hour with every ship she owns at anchor, and ONE plate on it: her flag and her name.
//   THE DESK      her house figures, each a word, a figure and a thick bar: the title (toward the next), the Reputation (today
//                 against the day's cap), and the room she has (fleets and ships, of what she may have), which is the door to Fleets.
//   THE LISTS     her captains (the one captains face, src/live/YourCaptains.tsx); beside them the doors to Levels and the
//                 Logbook, and the Account row at the foot.
// Nothing is worked out here: the world read brings the house and the fleets, `world.levels()` the title, `world.house_room`
// the room. The ships are LISTED once, on Fleets: here they are a picture and one line.

/** No more hulls than this are drawn at anchor (a picture, not a count: the count is the room line's). */
const DRAWN_MAX = 12

export function YouScreen() {
  // THE TITLE IS THE TAB'S OWN WORD (navTabs.tabWord): one authority with the lit nav cell.
  const title = tabWord(useLocale(), '/you')
  const phase = useWorld((s) => s.phase)
  const fatal = useWorld((s) => s.fatal)
  if (phase === 'failed') return <WorldFailed title={title} refusal={fatal} />
  if (phase !== 'ready') return <WorldLoading title={title} />
  return <YouBody title={title} />
}

function YouBody({ title }: { title: string }) {
  const t = useT()
  const player = useWorld((s) => s.player)
  // 0160: the one captains face. ONE read and ONE open captain: her rows stand in the panel and her tray beside it.
  const face = useYourCaptains()

  return (
    <Sheet title={title} layout="page" data-testid="you">
      {player !== null && <House player={player} />}
      <PageSplit
        data-testid="you-page"
        main={
          <>
            {player === null && <RoomLine />}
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
          </>
        }
        side={
          player === null ? (
            <DeskBlock data-testid="levels">
              <Row label={t('you.noCompany')} tone="muted" hairline={false} data-testid="you-no-company" />
            </DeskBlock>
          ) : (
            <>
              <YouLevelsDoor />
              {/* 0478: the logbook's door, drawn only while the server serves it on (Logbook.tsx) */}
              <LogbookDoor />
            </>
          )
        }
      />
      <AccountRow />
      <CaptainTray face={face} />
    </Sheet>
  )
}

/** THE ACCOUNT, ONE ROW AT THE PAGE'S FOOT (the language and the sign-in are reached from here): a real anchor whose plain click
 *  routes in place. Its word is the tab table's (`tabWord`), one authority with that page's title. */
function AccountRow() {
  const t = useT()
  const locale = useLocale()
  const navigate = useNavigate()
  return (
    <DeskBlock className="mt-4" data-testid="you-account">
      <Row
        mark={<Icon name="cog" size={20} className="text-accent" />}
        label={tabWord(locale, '/profile')}
        value={<span className="text-t-caption text-ink-muted">{t(locale === 'ko' ? 'common.korean' : 'common.english')}</span>}
        chevron
        hairline={false}
        href={tabHref('/profile')}
        onClick={(e) => {
          e.preventDefault()
          navigate('/profile')
        }}
        data-testid="you-account-row"
      />
    </DeskBlock>
  )
}

/** THE HOUSE: the picture with her name on its plate, and under it the desk of her figures. */
function House({ player }: { player: PlayerHouse }) {
  const t = useT()
  const wide = useWide()
  const { nowMs } = useShellState()
  const fleets = useWorld((s) => s.fleets)
  const kinds = useMemo(() => fleets.flatMap((f) => fleetHullsOf(f.ships)).slice(0, DRAWN_MAX), [fleets])
  return (
    <section className="mb-4 flex min-w-0 flex-col gap-3" data-testid="you-plate">
      <HarbourScene
        hour={Math.floor(gameTimeOfDayMs(nowMs) / 3_600_000)}
        kinds={kinds}
        size={wide ? 'wide' : 'strip'}
        label={t('you.picture', { name: player.company_name })}
        className="rounded-sheet shadow-raise ring-1 ring-plate-edge"
        data-testid="you-picture"
      >
        <span className="absolute top-2 left-2 flex max-w-[calc(100%-1rem)]">
          <Plate
            name
            label={
              player.nation ? (
                <span className="inline-flex items-center" data-testid="you-plate-flag">
                  <HullCountry nation={player.nation} />
                </span>
              ) : undefined
            }
            data-testid="you-plate-name"
          >
            {player.company_name}
          </Plate>
        </span>
      </HarbourScene>
      <div className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-1 md:grid-cols-3" data-testid="you-house">
        <HouseTitle />
        <Reputation player={player} />
        <RoomLine />
      </div>
      <Specialty />
    </section>
  )
}

/** THE ROOM THE COMPANY HAS (docs/FLEETS_AND_SLOTS.md 2.7): fleets she has of the fleets she may have, ships of the ships she may
 *  have, as `world.house_room` serves them, one line and a bar of steps each. The block is the link to Fleets, where the room
 *  is used and opened. */
function RoomLine() {
  const t = useT()
  const locale = useLocale()
  const room = companyRoom(useHouseRoom())
  if (!room) return null
  return (
    <Link to="/fleets" className="group flex min-h-11 min-w-0 flex-col justify-center gap-1.5 rounded-control py-1.5 text-ink" data-testid="you-room">
      <span className="flex min-h-8 min-w-0 items-center gap-2">
        <Icon name="ship" size={18} className="shrink-0 text-ink-muted" />
        <span className="min-w-0 flex-1 break-words text-t-label font-semibold tabular-nums text-ink group-hover:text-accent">
          {t('you.room', {
            a: formatInt(room.fleets.used),
            b: formatInt(room.fleets.have),
            c: formatInt(room.hulls.used),
            d: formatInt(room.hulls.have),
          })}
        </span>
        <Icon name="chevron" size={16} className="shrink-0 text-ink-muted" />
      </span>
      <Bar value={room.fleets.used} of={room.fleets.have} tone="accent" label={tabWord(locale, '/fleets')} className="pl-[26px]" />
      <Bar pct={room.hulls.have > 0 ? (room.hulls.used / room.hulls.have) * 100 : 0} tone="neutral" size="thin" label={t('fleets.ships')} className="pl-[26px]" />
    </Link>
  )
}

/** HER SPECIALTY (0479, goods mastery): her highest good on its ladder, as the good's crate, its name (gold at the top) and its
 *  level as steps. The served specialty (world.goods_mastery); dark, or before her first sale, nothing. */
function Specialty() {
  const t = useT()
  const levels = useMasteryLevels()
  const goodByCode = useWorld((s) => s.goodByCode)
  const s = levels.specialty
  if (!s) return null
  const name = goodByCode[s.good]?.name ?? s.good
  return (
    <DeskBlock>
    <div className="flex min-w-0 items-center gap-3" data-testid="you-specialty" data-good={s.good} data-level={s.level}>
      <Crate code={s.good} category={s.kind} size="md" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-t-caption text-ink-muted">{t('mastery.specialty')}</span>
          <span className={`min-w-0 font-name text-t-body font-bold break-words ${masteredTone(s.level >= levels.top, 'text-ink')}`}>{name}</span>
          <span className="ml-auto text-t-caption tabular-nums text-ink-muted">{`${formatInt(s.level)} / ${formatInt(levels.top)}`}</span>
        </span>
        <Bar value={s.level} of={levels.top} tone="accent" size="thin" label={t('mastery.ring', { good: name, n: s.level, top: levels.top })} />
      </span>
    </div>
    </DeskBlock>
  )
}

/** THE TITLE (0215): her title's name and level, and a bar that fills toward the next title by the lower of her Trading and
 *  Exploration levels against the level it asks (the served figures; nothing summed). Under it, the next title and what it opens. */
function HouseTitle() {
  const t = useT()
  const locale = useLocale()
  const v = useLevels().view
  if (!v || !v.company) return <span />
  const name = v.title.name ? properName('title', v.title.name, v.title.name) : t('command.lvTitle')
  const next = v.title.next
  const pct = next ? (Math.min(v.tracks.trading.level, v.tracks.exploration.level) / next.level) * 100 : 100
  return (
    <div className="min-w-0" data-testid="levels-title" data-level={v.title.level}>
      <MarkRow
        icon="coronet"
        label={<span className="font-name text-t-body font-bold text-ink">{name}</span>}
        figure={<span className="text-t-label font-semibold tabular-nums text-ink">{t('command.lvLevel', { n: v.title.level })}</span>}
        pct={pct}
        tone="accent"
      />
      <span className="block pl-[26px] text-t-caption break-words text-ink-faint" data-testid="levels-title-next">
        {next
          ? t('command.lvTitleNext', {
              name: properName('title', next.name, next.name),
              tracks: t('command.goalTracks', { a: v.tracks.trading.level, b: v.tracks.exploration.level, n: next.level }),
            })
          : t('command.lvTitleTop')}
        {/* what the title opens, only while sea limits are on (2026-11-23, finding 14) */}
        {next && v.title.seas_bite && next.opens.length > 0 && (
          <span className="block text-ink-muted" data-testid="levels-opens">
            <span title={seasOpened(locale, next.opens)}>{t('command.lvOpens', { what: t('command.lvSeas', { n: next.opens.length }) })}</span>
          </span>
        )}
      </span>
    </div>
  )
}

/** REPUTATION (0352, owner row 317): the served balance, and today's capped earnings against the day's cap
 *  (`public.reputation_card`) as the bar. Nothing is computed here. A server before 0352 serves none, and the figure is not drawn. */
function Reputation({ player }: { player: PlayerHouse }) {
  const t = useT()
  const rep = player.reputation
  if (!rep) return <span />
  return (
    <div className="min-w-0" data-testid="you-reputation">
      <MarkRow
        icon="laurel"
        label={t('shell.reputation')}
        figure={
          <span className="text-t-body font-bold tabular-nums text-ink" data-testid="you-reputation-balance" data-value={rep.balance}>
            {formatInt(rep.balance)}
          </span>
        }
        pct={rep.cap > 0 ? (rep.today / rep.cap) * 100 : 0}
        tone="accent"
        data-testid="you-reputation-day"
      />
      <span className="block pl-[26px] text-t-caption tabular-nums text-ink-faint" data-testid="you-reputation-today">
        {t('shell.repToday', { a: formatInt(rep.today), b: formatInt(rep.cap) })}
      </span>
    </div>
  )
}
