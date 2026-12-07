// ONE AUTHORITY for the two clocks (DESIGN.md §D.1) and everything printed from them.
//
// THE TWO CLOCKS, and why the UI must state both:
//
//   VOYAGE CLOCK   the served `time_compression` (192 since 0413: 1 voyage-day = 450 REAL SECONDS;
//                  960 = 90 s before it). Governs sailing, provisions, wages, hazard checkpoints.
//   THE GAME'S CLOCK the top bar's date and hour and the Sun: a day of it is the served
//                  `clock_voyage_days` (8) voyage-days = ONE REAL HOUR (0413; 12 minutes before).
//
// ONE AUTHORITY FOR THE DAY'S LENGTH (0413, the owner, 2026-11-14: *"change the game day - 1 hour"*):
// the server's `world_config.time_compression`, served in `snapshot.config` with `clock_voyage_days`
// and `clock_anchor`. `setServedClock` below takes them in when a snapshot lands and every figure
// here is derived from them; the constants are only what is drawn before the first snapshot.
//
// §D.3: "we separate them and say so out loud in the UI". A player told a voyage takes "1.6 days"
// has been lied to unless the same line also says 4.7 minutes — those are two different clocks and
// only one of them is the one they will wait through. So every duration this module prints in
// voyage-days has a real-time twin, and formatTwoClocks() is the idiom that prints the pair.
//
// Pure: no Date.now() anywhere. A caller passes the instant in (the shell owns THE ONE CLOCK —
// see src/app/shellState.ts), so a spec can pin time and a countdown never disagrees with itself.

import { formatFixed, formatInt } from './numbers'
import { getLocale, localeTag, t, translateMaybe, type TKey } from '../i18n'

/** DESIGN.md §D.1 / §L.1 — the server's rate (world_config.time_compression; 192 since 0413), as
 *  it is assumed BEFORE THE FIRST SNAPSHOT LANDS and for nothing else. tests/rpc.surface.spec.ts
 *  asserts the served knob EQUALS this, so the first paint and the served clock cannot differ. */
export const TIME_COMPRESSION = 192

/** The game's clock runs a day per this many voyage-days (world_config.clock_voyage_days, 0413):
 *  the owner, 2026-10-15 and 2026-10-17, slowed the clock and the light to an eighth of the ships.
 *  As `TIME_COMPRESSION`: only what is assumed before the first snapshot. */
export const CLOCK_VOYAGE_DAYS = 8

/** Where the game's clock stood when its rate last moved (world_config.clock_anchor, written by
 *  public.clock_set): `day` is days since 1 January 1500 with the hour as its fraction, at `at`. */
export interface ClockAnchor {
  atMs: number
  day: number
}

/** What `snapshot.config` carries of the clock (src/lib/rpc/types.ts `SnapshotConfig`). */
export interface ServedClockConfig {
  time_compression?: number | null
  clock_voyage_days?: number | null
  clock_anchor?: { at?: string | null; day?: number | null } | null
}

let served: { compression: number; clockVoyageDays: number; anchor: ClockAnchor | null } = {
  compression: TIME_COMPRESSION,
  clockVoyageDays: CLOCK_VOYAGE_DAYS,
  anchor: null,
}

/** THE SERVED CLOCK COMES IN HERE, and nowhere else: `snapshot.config` as the world store received it
 *  (src/live/worldStore.ts). A field the server does not send keeps its default, so a client ahead of
 *  the server's 0413 draws the date and the hour exactly as before it. `null` puts the defaults back. */
export function setServedClock(config: ServedClockConfig | null): void {
  const k = Number(config?.time_compression)
  const n = Number(config?.clock_voyage_days)
  const at = config?.clock_anchor?.at
  const atMs = at ? Date.parse(at) : Number.NaN
  const day = config?.clock_anchor?.day
  served = {
    compression: Number.isFinite(k) && k > 0 ? k : TIME_COMPRESSION,
    clockVoyageDays: Number.isFinite(n) && n > 0 ? n : CLOCK_VOYAGE_DAYS,
    anchor: Number.isFinite(atMs) && typeof day === 'number' && Number.isFinite(day) ? { atMs, day } : null,
  }
}

/** 24 h of voyage time in real milliseconds: 86_400_000 / time_compression (450 s at 192). */
export function realMsPerVoyageDay(): number {
  return (24 * 60 * 60 * 1000) / served.compression
}

/** A DAY OF THE GAME'S CLOCK in real milliseconds: `clock_voyage_days` voyage-days (one hour at 192 and 8). */
export function clockDayMs(): number {
  return realMsPerVoyageDay() * served.clockVoyageDays
}

/**
 * A SERVED INSTANT, IN MS — or null. Every timestamp the server sends is an ISO string
 * (`voyage.eta`, `busy_until`, `next_lap_at`, `clock.next_change_at` …), and the client used to
 * spell "Date.parse it, and NaN means nothing" at each reader (domain/fleet twice, the chart
 * twice, the merchant line twice, the merchant words, the fair, the top bar). One spelling: an
 * absent field and a string that is not a time both read as null, never as NaN or 1970.
 */
export function instantMs(iso: string | null | undefined): number | null {
  if (!iso) return null
  const ms = Date.parse(iso)
  return Number.isFinite(ms) ? ms : null
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** One real day is one game month, on the calendar as it ran before 0413 (no anchor served). */
export const REAL_MS_PER_GAME_MONTH = 24 * 60 * 60 * 1000

export function voyageDaysToRealMs(days: number): number {
  return days * realMsPerVoyageDay()
}

export function realMsToVoyageDays(ms: number): number {
  return ms / realMsPerVoyageDay()
}

/** Voyage-days as the fleet list prints them: 1.63 → "1.6 days".
 *
 *  IT SPELLS THE WORD, and that is the whole point. It used to print "1.6 d" while
 *  `formatDucats` printed "40,000 d." — THE SAME LETTER FOR TWO UNITS, separated only by a full
 *  stop, side by side on FLEETS and PORT. The owner asked, 2026-08-22: "common words — stores?
 *  t? kn? what are these". This function spelled "days" that day and the other two units were
 *  kept as "t" and "kn" on the argument that they were unambiguous. They were not: 2026-09-13,
 *  "9t free? 9t free out of what?" — so `formatTons` and `formatKnots` spell theirs too now
 *  (docs/WORDS.md). */
export function formatVoyageDays(days: number, dp = 1): string {
  if (!Number.isFinite(days)) return '—'
  return t('format.days', { n: formatFixed(days, dp) })
}

/** A real-world span, long form — the shape §B.3's worked table uses.
 *  282_000 → "4.7 min" · 5_940_000 → "1 h 39 min" · 17_580_000 → "4 h 53 min" · 900 → "1 s" */
export function formatRealDuration(ms: number): string {
  if (!Number.isFinite(ms)) return '—'
  const s = Math.max(0, ms) / 1000
  if (s < 60) return t('format.seconds', { n: Math.max(1, Math.round(s)) })
  const min = s / 60
  if (min < 90) return t('format.minutes', { n: formatFixed(min, 1) })
  const h = Math.floor(min / 60)
  const rem = Math.round(min - h * 60)
  return rem === 0 ? t('format.hours', { n: h }) : t('format.hoursMinutes', { h, m: rem })
}

/** A real-world span, COMPACT — the form the wireframes use inside a table cell where the column
 *  is four characters wide: "11m", "1h02m", "12s". */
export function formatRealShort(ms: number): string {
  if (!Number.isFinite(ms)) return '—'
  const totalS = Math.max(0, Math.round(ms / 1000))
  if (totalS < 60) return t('format.shortS', { n: totalS })
  const totalMin = Math.round(totalS / 60)
  if (totalMin < 60) return t('format.shortM', { n: totalMin })
  const h = Math.floor(totalMin / 60)
  const m = totalMin - h * 60
  return t('format.shortHM', { h, m: String(m).padStart(2, '0') })
}

/** THE ONE TIME-TO-ARRIVE TEXT (owner row 406, Leg 0; docs/design/ux-convenience-2026-12-07/PLAN.md "Time-to-arrive text").
 *  The game said when a fleet arrives three ways: the Fleets card "11m", the Map's tray a clock face "4:12", Trade's head "in 11m"
 *  (and "in 0s" for the seconds between her hour and the read that lands her). One text now, on the Fleets card, the Map's tray, the
 *  send rows (a trip's time is the same text: `formatTripTime`), Trade's head and HQ's row:
 *    "12s" · "11m" · "1h04m"   the wait, compact (`formatRealShort`)
 *    "due"                     her hour has come and the read that lands her has not: never "0s", never a minus
 *    "soon"                    no hour is served for her
 *  `etaMs`: the served instant. Nothing here lands a voyage. */
export function formatArrival(etaMs: number | null | undefined, nowMs: number): string {
  if (etaMs == null || !Number.isFinite(etaMs)) return t('format.arriveSoon')
  const left = etaMs - nowMs
  return left < 1000 ? t('format.arriveDue') : formatRealShort(left)
}

/** The same instant inside a sentence ("arrives …", "next stop Porto …"): "in 11m", "now" once her hour has come, "soon". */
export function formatArrivalIn(etaMs: number | null | undefined, nowMs: number): string {
  if (etaMs == null || !Number.isFinite(etaMs)) return t('format.arriveSoon')
  return etaMs - nowMs < 1000 ? t('format.arriveNow') : t('format.arriveIn', { t: formatArrival(etaMs, nowMs) })
}

/** A LIVE countdown's clock face: "4:12", "0:07", "1:02:07" (0029). Ticks legibly every second,
 *  which is what separates it from `formatRealShort` — that is a duration in a four-character
 *  table cell ("11m") and rounds the seconds away, so a countdown drawn with it would only move
 *  once a minute and read as stuck. Never negative: a passed instant is the caller's cue to
 *  re-ask the server, not to count up. */
export function formatCountdown(ms: number): string {
  if (!Number.isFinite(ms)) return '—'
  const totalS = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(totalS / 3600)
  const m = Math.floor((totalS % 3600) / 60)
  const s = totalS % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

/** A DEADLINE'S TIME LEFT: the live countdown, with whole days in front from two days on (2026-11-22 second play-test: a city's request
 *  read "Time left 5756:05:26", hours no one can read; now "239 d 20:05:26"). It still ticks every second. */
export function formatTimeLeft(ms: number): string {
  if (!Number.isFinite(ms)) return '—'
  const days = Math.floor(Math.max(0, ms) / 86_400_000)
  return days >= 2 ? `${t('format.relDays', { n: days })} ${formatCountdown(ms - days * 86_400_000)}` : formatCountdown(ms)
}

/** THE IDIOM that keeps the two clocks honest: "1.6 voyage-days · 4.7 min real". */
export function formatTwoClocks(voyageDays: number): string {
  return t('format.twoClocks', {
    days: formatFixed(voyageDays, 1),
    real: formatRealDuration(voyageDaysToRealMs(voyageDays)),
  })
}

/** A TRIP'S TIME AS THE PLAYER WAITS IT, compact: "9s", "1h21m", from the served voyage-days through the one rate above. ONE UNIT
 *  (review 2026-12-06, desktop #4: "0.4 days · 3m" beside a top bar showing the game's clock read as two clocks that disagree): it
 *  was "0.1 days · 9s" (2026-11-11, the trade-flow slice); a trip's line, the Map's send row and Trade's bill now print the wait only. */
export function formatTripTime(voyageDays: number): string {
  if (!Number.isFinite(voyageDays)) return '—'
  // the one time-to-arrive text (`formatArrival`), for a trip that leaves now; a trip of no length is "0s", not "due"
  const ms = voyageDaysToRealMs(voyageDays)
  return ms < 1000 ? formatRealShort(ms) : formatArrival(ms, 0)
}

/** Relative time against a supplied `now`, in ONE whole plain unit: "24 min ago", "1 h ago", "3 d ago";
 *  future → "in 24 min"; under 45 s → "just now". The owner, 2026-10-26 (docs/OWNER_REQUESTS.md row 206):
 *  *"i want to see time, like 24 minutes ago, or 1 hour ago"*. THE ONE relative-time formatter: every
 *  "ago" in the game reads from here, against the shell's one clock (src/app/shellState.ts `nowMs`).
 *  `{ seconds: true }` counts seconds under a minute ("5 s ago") — the Stats money log's form. */
export function formatRelative(atMs: number, nowMs: number, opts?: { seconds?: boolean }): string {
  const delta = atMs - nowMs
  const abs = Math.abs(delta)
  // `seconds` (0235, owner row 219 — a LIVE log, where every row is under a minute old): "5 s ago" under a
  // minute, "just now" under a second; whole minutes and up as below.
  if (opts?.seconds && abs < 60_000) {
    const s = Math.floor(abs / 1000)
    if (s < 1) return t('format.justNow')
    return t(delta >= 0 ? 'format.inFuture' : 'format.inPast', { body: t('format.seconds', { n: formatInt(s) }) })
  }
  if (abs < 45_000) return t('format.justNow')
  const min = Math.round(abs / 60_000)
  const body =
    min < 60
      ? t('format.minutes', { n: formatInt(min) })
      : min < 24 * 60
        ? t('format.relHours', { n: formatInt(Math.floor(min / 60)) })
        : t('format.relDays', { n: formatInt(Math.floor(min / (24 * 60))) })
  return t(delta >= 0 ? 'format.inFuture' : 'format.inPast', { body })
}

/** Wall clock, 24 h, as the Ledger stamps a row: "14:22". Local time deliberately — the player
 *  reads their own day, and nothing is decided from this string.
 *
 *  `withSeconds` is the LIVE-clock form (0029, "the actual time"): "14:22:07", ticking each second
 *  so the reader can see it is alive. Extended here rather than written a second time — this is
 *  the one authority for how this game prints a time of day. */
export function formatClock(atMs: number, withSeconds = false): string {
  const d = new Date(atMs)
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  return withSeconds ? `${hm}:${String(d.getSeconds()).padStart(2, '0')}` : hm
}

export type Season = 'Spring' | 'Summer' | 'Autumn' | 'Winter'

/** §B.4 — seasons are game months, three apiece, Mar–May Spring. */
export function seasonOfMonth(monthIndex0: number): Season {
  const m = ((monthIndex0 % 12) + 12) % 12
  if (m >= 2 && m <= 4) return 'Spring'
  if (m >= 5 && m <= 7) return 'Summer'
  if (m >= 8 && m <= 10) return 'Autumn'
  return 'Winter'
}

export interface GameDate {
  year: number
  /** 0-based: January is 0. */
  monthIndex: number
  season: Season
  /** How far through the game month we are, 0–1. One real day spans the whole month. */
  monthFraction: number
}

/** The calendar clock: elapsed real days since `epochMs` are game months since `epochYear`/Jan. */
export function gameDate(nowMs: number, epochMs: number, epochYear: number): GameDate {
  const months = (nowMs - epochMs) / REAL_MS_PER_GAME_MONTH
  const whole = Math.floor(months)
  const year = epochYear + Math.floor(whole / 12)
  const monthIndex = ((whole % 12) + 12) % 12
  return { year, monthIndex, season: seasonOfMonth(monthIndex), monthFraction: months - whole }
}

/** "March 1554 · Spring" */
export function formatGameDate(d: GameDate): string {
  const month = t(`format.m${d.monthIndex}` as TKey)
  return t('format.gameDate', { month, year: d.year, season: t(`format.${d.season}`) })
}

// ══ THE WORLD'S DATE (owner row 176, 2026-10-20) ═══════════════════════════════════
//
// *"I want there to be a clock on command, map. There is one right now showing the time only, but
//  I want to see the date, year, months and so on."*
//
// IT IS THE CALENDAR CLOCK. `gameDate` above runs one game month per REAL day (D.1), so a day of
// this date is 86,400 / 30 = 2,880 real seconds. Until 2026-10-30 that was also
// `world_config.game_day_seconds`; since then the server's game day is the market's tick, one real
// minute, and this date no longer rolls over with it. Nothing a person reads as a day is counted in
// it: those are real UTC days (public.real_day, 0312, 0317). The client reads no new thing to say
// it: the shell's ONE CLOCK is the server's (src/lib/serverClock.ts).
//
// THE DATE AND THE HOUR ARE ONE CLOCK SINCE 0413 (the owner, 2026-11-14: *"change the game day -
// 1 hour"*). Before it the hour hand went round in 12 minutes and the date turned every 48: two
// clocks printed side by side. The server now serves `clock_anchor` (the instant the rate moved and
// the clock's reading then: the date as it was printed, the hour as it stood) and from that instant
// `gameClockDays` below counts ONE day per `clockDayMs()` (an hour): the date turns when the hour
// passes midnight, and neither jumped at the switch. A month is 30 of those days (30 real hours).
// With no anchor served (a world before 0413) both run exactly as they did.

/** Days of this date to its month: a month is one REAL day (D.1) and a day of it 2,880 real seconds,
 *  so 86,400 / 2,880 = 30. For DISPLAY ONLY, as TIME_COMPRESSION is — nothing is decided from it. */
export const GAME_DAYS_PER_MONTH = 30

/** WHERE THE WORLD'S CALENDAR STARTS: the real instant that is the first day of `CALENDAR_YEAR_0`.
 *
 *  The world was created on 2026-08-18 (the first migration of the chain), and the game is set in
 *  1500–1650 (DESIGN §1.6), so the world's first day is 1 January 1500 and the era lasts twelve
 *  real days a year. DECIDED BY DEFAULT, 2026-10-20: the server keeps no epoch, and the date has to
 *  be the same for every player (the owner, 2026-10-15: *"every player logged in to this game will
 *  share same clock and same vision"*), so it is a world constant and not a reading of the house.
 *  The day it should be a served knob, this becomes its mirror. */
export const CALENDAR_EPOCH_MS = Date.UTC(2026, 7, 18)
export const CALENDAR_YEAR_0 = 1500

/** THE GAME'S CLOCK, in its own days since 1 January `CALENDAR_YEAR_0` (the hour is the fraction), or
 *  null where the server serves no anchor (before 0413). One day per `clockDayMs()` from the anchor. */
export function gameClockDays(nowMs: number): number | null {
  if (!served.anchor) return null
  return served.anchor.day + (nowMs - served.anchor.atMs) / clockDayMs()
}

/** The world's date NOW: the game's clock's whole days (0413), 30 to a month and 12 months to a year;
 *  with no anchor, the calendar as it ran before (a month a real day). */
export function gameToday(nowMs: number): GameDate {
  const days = gameClockDays(nowMs)
  if (days === null) return gameDate(nowMs, CALENDAR_EPOCH_MS, CALENDAR_YEAR_0)
  const months = Math.floor(days) / GAME_DAYS_PER_MONTH
  const whole = Math.floor(months)
  const monthIndex = ((whole % 12) + 12) % 12
  return { year: CALENDAR_YEAR_0 + Math.floor(whole / 12), monthIndex, season: seasonOfMonth(monthIndex), monthFraction: months - whole + 0.5 / GAME_DAYS_PER_MONTH }
}

/** Which day of the game month it is, 1– GAME_DAYS_PER_MONTH, out of the fraction `gameDate`
 *  reports. Clamped at the last day, so the final instant of a month is the 30th and never a 31st. */
export function gameDayOfMonth(d: GameDate): number {
  return Math.min(GAME_DAYS_PER_MONTH, Math.floor(d.monthFraction * GAME_DAYS_PER_MONTH) + 1)
}

/** The world's date as the top bar prints it: "12 Mar 1505" (2026-12-03, the port's one bar: the short month, so the date and
 *  the purse keep their room on a 320-px glass and the place's name gets the rest). The month is the language's SHORT word where
 *  it has one (`format.mon*`); a language whose month word is already short (Korean "3월") has none and prints its month word.
 *  The season is NOT in it: a word that changes once in three real days is not what that room is for. */
export function formatGameToday(nowMs: number): string {
  const d = gameToday(nowMs)
  const month = translateMaybe(getLocale(), 'format', `mon${d.monthIndex}`) ?? t(`format.m${d.monthIndex}` as TKey)
  return t('format.gameToday', { day: gameDayOfMonth(d), month, year: d.year })
}

/** The instant a real UTC day number (`public.real_day` = floor(epoch / 86,400)) begins, in ms: the one place a day number becomes a time. */
export function realDayMs(day: number): number {
  return day * MS_PER_DAY
}

/** A real UTC day number (`public.real_day`) as a short date: "11-05". The server names the day; this only prints it. */
export function formatRealDay(day: number): string {
  return new Date(realDayMs(day)).toISOString().slice(5, 10)
}

/** THE GAME CLOCK'S RATE — the voyage clock over `clock_voyage_days` (an EIGHTH). The owner,
 *  2026-10-15: *"make the clock twice slower, but keep the ship speed to where it is"*, then *"make
 *  the light zone time twice slower"*, and 2026-10-17 *"change the light zone dark zone area movement
 *  by 2 times slower"*: an eighth of the ships. The Sun stands where this clock puts it, so the clock
 *  and the light slow together. 0413 (2026-11-14, *"change the game day - 1 hour"*): 24× real time,
 *  a game day is ONE REAL HOUR (it was 120×, 12 minutes). Derived from the served clock, never typed:
 *  a ship covers in one clock-hour what she covers in eight voyage-hours. */
export function gameClockRate(): number {
  return MS_PER_DAY / clockDayMs()
}

/** THE GAME CLOCK — the same for every player. The owner, 2026-10-15: *"show game clock, no date,
 *  only time"* and the sunlight *"should match the speed of the game speed"*. ONE authority: the top
 *  bar prints it and the Sun (src/chart/useSunlight.ts) stands where this hour puts it. Returns ms
 *  into the game day: the fraction of `gameClockDays` (0413: the same clock as the date); with no
 *  anchor served, real time since the Unix epoch run at `gameClockRate()`, as before. */
export function gameTimeOfDayMs(nowMs: number): number {
  const days = gameClockDays(nowMs)
  if (days !== null) return (days - Math.floor(days)) * MS_PER_DAY
  return (((nowMs % MS_PER_DAY) * gameClockRate()) % MS_PER_DAY + MS_PER_DAY) % MS_PER_DAY
}

/** The game clock as the top bar prints it, UTC hours: "14:22". No date — the owner's call. */
export function formatGameClock(nowMs: number): string {
  const t = gameTimeOfDayMs(nowMs)
  const h = Math.floor(t / 3_600_000)
  const m = Math.floor((t % 3_600_000) / 60_000)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** The UTC instant the Sun is drawn for: today's real date (so the season is the real one) at the
 *  GAME CLOCK's hour (so the day and night turn at game speed). */
export function gameSunInstantMs(nowMs: number): number {
  return nowMs - (((nowMs % MS_PER_DAY) + MS_PER_DAY) % MS_PER_DAY) + gameTimeOfDayMs(nowMs)
}

/** A CALENDAR DATE in the viewer's language — the one door to Intl for dates, so no screen spells
 *  a locale of its own. `opts` are Intl.DateTimeFormat's ("Oct 20, 2026" · "2026년 10월 20일"). */
export function formatDate(atMs: number, opts: Intl.DateTimeFormatOptions): string {
  if (!Number.isFinite(atMs)) return '—'
  return new Intl.DateTimeFormat(localeTag(), opts).format(atMs)
}

/** THE OWNER'S OWN CLOCK (row 195, 2026-10-25: *"i need a real time clock, set in korea since i am in
 *  korea. and a date for game"*). The REAL time in Korea, HH:MM:SS, of the same instant every other
 *  clock here reads (the shell's server-corrected `nowMs`), so it cannot drift from them. The zone is
 *  named rather than the device's own, because the owner asked for Korea's: Asia/Seoul, UTC+9, no
 *  daylight saving. The digits are the same in both languages, so the format is fixed. */
const KOREA_TIME = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Seoul',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

export function formatKoreaTime(nowMs: number): string {
  if (!Number.isFinite(nowMs)) return '—'
  return KOREA_TIME.format(nowMs)
}
