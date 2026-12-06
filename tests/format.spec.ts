// PURE UNIT SPEC — src/lib/format. No browser: this file never asks for the `page` fixture, so
// Playwright runs it as a plain Node process and no browser binary is needed.
//
// What it pins: the house rules for printing a number, because every screen depends on them and a
// silent change to one of them changes every column in the game at once.

import { test, expect } from '@playwright/test'
import {
  COIN,
  MINUS,
  clockDayMs,
  formatGameClock,
  gameClockDays,
  gameClockRate,
  gameSunInstantMs,
  gameTimeOfDayMs,
  realMsPerVoyageDay,
  setServedClock,
  TIME_COMPRESSION,
  formatClock,
  formatCountdown,
  formatDucats,
  formatDucatsDelta,
  formatFixed,
  formatGameDate,
  formatGameToday,
  formatInt,
  formatKnots,
  formatMiles,
  formatOfTotal,
  formatPct,
  formatPriceDelta,
  formatPriceFigure,
  formatPctDelta,
  formatPctPoints,
  formatRealDuration,
  formatRealShort,
  formatRelative,
  formatTons,
  formatTwoClocks,
  formatUnitPrice,
  formatUnits,
  formatVoyageDays,
  rollMark,
  CALENDAR_EPOCH_MS,
  CALENDAR_YEAR_0,
  GAME_DAYS_PER_MONTH,
  gameDate,
  gameDayOfMonth,
  formatRealDay,
  gameToday,
  realMsToVoyageDays,
  seasonOfMonth,
  voyageDaysToRealMs,
} from '../src/lib/format'

// The mark is the COIN (owner row 102, 2026-09-18: "d. lets change it, to a coin"), and the space
// before it is a NO-BREAK space: a figure never parts from its coin at a line's end.
const C = `\u00a0${COIN}`

test('ducats group on thousands and carry the coin', () => {
  expect(COIN).toBe('🪙')
  expect(formatDucats(8180)).toBe(`8,180${C}`)
  expect(formatDucats(0)).toBe(`0${C}`)
  expect(formatDucats(1234567)).toBe(`1,234,567${C}`)
  expect(formatInt(999)).toBe('999')
  expect(formatInt(1000)).toBe('1,000')
})

test('a money delta is always signed, and a loss uses U+2212 not a hyphen', () => {
  expect(formatDucatsDelta(600)).toBe(`+600${C}`)
  expect(formatDucatsDelta(-420)).toBe(`${MINUS}420${C}`)
  expect(formatDucatsDelta(0)).toBe(`0${C}`)
  // The distinction is the whole point: a hyphen-minus would sit at text height in a mono column.
  expect(MINUS).not.toBe('-')
  expect(formatDucatsDelta(-1104)).toBe('−' + `1,104${C}`)
})

test('a ship roll prints its bracket once, signed with U+2212, and none at the class figure (0276)', () => {
  expect(rollMark(1.032)).toBe('(+3 %)')
  expect(rollMark(1.167)).toBe('(+17 %)')
  expect(rollMark(0.962)).toBe('(−4 %)')
  expect(rollMark(0.994)).toBe('(−1 %)')
  expect(rollMark(1.000)).toBeNull()
  expect(rollMark(1.004)).toBeNull()    // +0.4 % — within half a point: no bracket
  expect(rollMark(1.005)).toBe('(+1 %)') // the 3dp boundary: half a point rounds up
  expect(rollMark(0.995)).toBeNull()    // −0.5 rounds to −0, which prints no bracket
  expect(rollMark(Number.NaN)).toBeNull()
  // The distinction is the whole point, as with money: a hyphen would read as a dash.
  expect(rollMark(0.962)).not.toContain('-')
})

test('non-finite input degrades to an em dash rather than NaN', () => {
  expect(formatInt(Number.NaN)).toBe('—')
  expect(formatFixed(Number.POSITIVE_INFINITY, 2)).toBe('—')
  expect(formatPct(Number.NaN)).toBe('—')
  expect(formatVoyageDays(Number.NaN)).toBe('—')
})

test('units print as the design document writes them', () => {
  // docs/WORDS.md law 2: every unit is SPELLED; money carries the coin, no letter.
  expect(formatTons(60)).toBe('60 tons')
  expect(formatTons(1)).toBe('1 ton')
  expect(formatTons(4.1, 1)).toBe('4.1 tons')
  expect(formatMiles(188.4)).toBe('188 miles')
  expect(formatMiles(11736)).toBe('11,736 miles')
  expect(formatKnots(3.5695)).toBe('3.6 knots')
  // Pin moved deliberately 2026-10-19 with 0208 (goods ÷ 5): a unit price follows priceDigits, like every price.
  // review 2026-12-06: a whole figure prints whole at any size (no "7.00", "+58.0")
  expect(formatUnitPrice(7)).toBe(`7${C} each`)
  expect(formatUnitPrice(7.4)).toBe(`7.40${C} each`)
  expect(formatPriceFigure(58)).toBe('58')
  expect(formatPriceFigure(42.6)).toBe('42.6')
  expect(formatPriceFigure(2.999)).toBe('3')
  expect(formatPriceDelta(3)).toBe(`+3${C}`)
  expect(formatPriceDelta(-58)).toBe(`${MINUS}58${C}`)
  expect(formatPriceDelta(1.42)).toBe(`+1.42${C}`)
  expect(formatUnitPrice(12.5)).toBe(`12.5${C} each`)
  expect(formatUnitPrice(1240)).toBe(`1,240${C} each`)
  expect(formatUnits(20)).toBe('20 units')
  expect(formatUnits(1)).toBe('1 unit')
  expect(formatOfTotal(98, 120)).toBe('98 / 120')
})

test('percentages: fractions and already-in-points both have a formatter, and they differ', () => {
  expect(formatPct(0.62)).toBe('62%')
  expect(formatPct(0.9673, 1)).toBe('96.7%')
  expect(formatPctPoints(113.4)).toBe('113%')
  expect(formatPctDelta(0.38)).toBe('+38%')
  expect(formatPctDelta(-0.136)).toBe(`${MINUS}14%`)
  // Rounding is Math.round, which is half-UP on the number line — so -13.5 becomes -13, not -14.
  // Pinned because a ledger that rounds two ways is a ledger that does not add up.
  expect(formatPctDelta(-0.135)).toBe(`${MINUS}13%`)
})

test('the served clock is the one authority: 192 before a snapshot, a voyage-day 450 real seconds, a game day one hour (D.1, 0413)', () => {
  // Pin moved deliberately THREE times. 2026-08-24, 0045: 480 -> 9600 for testing. 2026-10-11, 0100: 9600 -> 960.
  // 2026-11-14, 0413: 960 -> 192, the owner: "change the game day - 1 hour". The constant is only what is assumed
  // before the first snapshot (rpc.surface.spec asserts it equals the served knob); every figure follows what
  // `setServedClock` was given, so a served rate is never retyped here.
  setServedClock(null)
  expect(TIME_COMPRESSION).toBe(192)
  expect(realMsPerVoyageDay()).toBe(86_400_000 / TIME_COMPRESSION)
  expect(realMsPerVoyageDay()).toBe(450_000)
  expect(clockDayMs()).toBe(3_600_000)
  expect(gameClockRate()).toBe(24)
  expect(voyageDaysToRealMs(1)).toBe(450_000)
  expect(realMsToVoyageDays(450_000)).toBe(1)
  // the served rate wins over the constant, whatever it is: the clock as it was before 0413
  setServedClock({ time_compression: 960 })
  expect(realMsPerVoyageDay()).toBe(90_000)
  expect(clockDayMs()).toBe(720_000)
  expect(gameClockRate()).toBe(120)
  // a field the server does not send keeps its default; rubbish is not a rate
  setServedClock({ time_compression: 0, clock_voyage_days: null, clock_anchor: {} })
  expect(realMsPerVoyageDay()).toBe(450_000)
  expect(gameClockDays(0)).toBe(null)
  setServedClock(null)
})

test('0413: from the anchor the date and the hour are one clock, an hour a day, and neither jumps at the switch', () => {
  const DAY_MS = 24 * 60 * 60 * 1000
  const at = Date.UTC(2026, 10, 14, 10, 0, 10)
  // before the switch: the clock as the client drew it at 960 (the date a day per 2,880 s, the hour hand at 120x)
  setServedClock({ time_compression: 960 })
  const dateBefore = formatGameToday(at)
  const hourBefore = gameTimeOfDayMs(at)
  const sunBefore = gameSunInstantMs(at)
  // what public.clock_set writes at that instant (proof 110 asserts the same figure from the SQL): whole days = the date, fraction = the hour
  const day = Math.floor((at - CALENDAR_EPOCH_MS) / 2_880_000) + hourBefore / DAY_MS
  expect(day).toBeCloseTo(2652.01388889, 7)
  setServedClock({ time_compression: 192, clock_voyage_days: 8, clock_anchor: { at: new Date(at).toISOString(), day } })
  expect(formatGameToday(at)).toBe(dateBefore)
  expect(Math.abs(gameTimeOfDayMs(at) - hourBefore)).toBeLessThan(1)
  expect(Math.abs(gameSunInstantMs(at) - sunBefore)).toBeLessThan(1)
  // one real hour is one day of it; the date turns as the hour passes midnight, and at no other time
  expect(gameClockDays(at + 3_600_000)! - gameClockDays(at)!).toBeCloseTo(1, 9)
  const toMidnight = (1 - (day % 1)) * 3_600_000
  expect(formatGameToday(at + toMidnight - 1000)).toBe(dateBefore)
  expect(formatGameClock(at + toMidnight - 1000)).toBe('23:59')
  expect(formatGameToday(at + toMidnight + 1000)).not.toBe(dateBefore)
  expect(formatGameClock(at + toMidnight + 1000)).toBe('00:00')
  // thirty of its days are a month and twelve months a year, every day of a month counted once
  const d0 = Math.floor(day) + 1
  const start = at + (d0 - day) * 3_600_000 + 1000
  const seen = new Set<string>()
  for (let i = 0; i < 360; i++) seen.add(formatGameToday(start + i * 3_600_000))
  expect(seen.size).toBe(360)
  expect(gameToday(start + 360 * 3_600_000).year).toBe(gameToday(start).year + 1)
  expect(gameDayOfMonth(gameToday(start + 360 * 3_600_000))).toBe(gameDayOfMonth(gameToday(start)))
  setServedClock(null)
})

test('B.3 worked distances reproduce their real times at the 0100 clock', () => {
  // The B.3 table was published at compression 480, read at 9600 under 0045, and reads at 960 now
  // (0100). THE VOYAGE-DAYS NEVER MOVE — a passage is the same passage; only its real-time twin
  // follows the knob, which is the whole reason the two clocks are printed together (D.3).
  // Lisboa -> Cadiz, 188 nm at 5 kn = 1.567 voyage-days = 2.4 min real. The table is read at the rate it was
  // written at (960, served); at the 192 of 0413 the same passages take five times as long.
  setServedClock({ time_compression: 960 })
  const days = 188 / 5 / 24
  expect(formatRealDuration(voyageDaysToRealMs(days))).toBe('2.4 min')
  // Cadiz -> Havana, 3,944 nm at 5 kn = 32.9 days = 49.3 min.
  expect(formatRealDuration(voyageDaysToRealMs(3944 / 5 / 24))).toBe('49.3 min')
  // Lisboa -> Malaca, 11,736 nm at 5 kn = 97.8 days = 2 h 27 min — an ocean crossing you leave and
  // come back to, which is what an idle trade sim is for.
  expect(formatRealDuration(voyageDaysToRealMs(11736 / 5 / 24))).toBe('2 h 27 min')
  setServedClock(null)
  expect(voyageDaysToRealMs(days)).toBe(5 * days * 90_000)
})

test('durations have a long form and a table-cell form', () => {
  expect(formatRealDuration(282_000)).toBe('4.7 min')
  expect(formatRealDuration(30_000)).toBe('30 s')
  expect(formatRealDuration(2 * 60 * 60 * 1000)).toBe('2 h')
  expect(formatRealShort(660_000)).toBe('11m')
  expect(formatRealShort(3_720_000)).toBe('1h02m')
  expect(formatRealShort(12_000)).toBe('12s')
})

test('the two clocks are printed together, because one of them is a lie on its own (D.3)', () => {
  setServedClock({ time_compression: 960 })
  expect(formatTwoClocks(1.567)).toBe('1.6 voyage-days · 2.4 min real')
  setServedClock(null)
  expect(formatTwoClocks(1.567)).toBe('1.6 voyage-days · 11.8 min real')
  // Pin moved deliberately 2026-08-22: "9.4 d" collided with formatDucats' "8,000 d." — one
  // letter, two units, side by side on two screens. The word is spelled now.
  expect(formatVoyageDays(9.44)).toBe('9.4 days')
  // And the collision itself is now asserted, so it cannot come back quietly.
  expect(formatVoyageDays(9.44).endsWith(' d')).toBe(false)
})

test('relative time reads forwards and backwards from a supplied instant, in one whole plain unit', () => {
  const now = Date.UTC(2026, 5, 1, 12, 0, 0)
  // Pins moved deliberately 2026-10-26 (owner row 206: "like 24 minutes ago, or 1 hour ago"): whole units,
  // never "4.7 min" or "1.5 days"; the minute is rounded, the hour and the day are floored.
  expect(formatRelative(now + 282_000, now)).toBe('in 5 min')
  expect(formatRelative(now - 24 * 60_000, now)).toBe('24 min ago')
  expect(formatRelative(now - 90 * 60_000, now)).toBe('1 h ago')
  expect(formatRelative(now + 3 * 60 * 60 * 1000, now)).toBe('in 3 h')
  expect(formatRelative(now - 2 * 24 * 60 * 60 * 1000, now)).toBe('2 d ago')
  expect(formatRelative(now - 3.9 * 24 * 60 * 60 * 1000, now)).toBe('3 d ago')
  expect(formatRelative(now + 1_000, now)).toBe('just now')
  // 0235 (owner row 219): the Stats money log counts seconds under a minute — the same authority, one option
  expect(formatRelative(now - 5_400, now, { seconds: true })).toBe('5 s ago')
  expect(formatRelative(now - 59_000, now, { seconds: true })).toBe('59 s ago')
  expect(formatRelative(now - 400, now, { seconds: true })).toBe('just now')
  expect(formatRelative(now - 24 * 60_000, now, { seconds: true })).toBe('24 min ago')
})

test('the wall clock stamps a ledger row as HH:MM', () => {
  const at = new Date(2026, 5, 1, 14, 22, 0).getTime()
  expect(formatClock(at)).toBe('14:22')
})

test('the LIVE clock and the countdown face tick by the second (0029)', () => {
  // The seconds form is the same authority, extended - never a second formatter.
  const at = new Date(2026, 5, 1, 14, 22, 7).getTime()
  expect(formatClock(at, true)).toBe('14:22:07')
  expect(formatClock(at)).toBe('14:22')
  // A countdown face moves every second, which is what separates it from formatRealShort's
  // table cell ("11m") - drawn with that, a ten-minute countdown would only move ten times.
  expect(formatCountdown(252_000)).toBe('4:12')
  expect(formatCountdown(7_000)).toBe('0:07')
  expect(formatCountdown(3_727_000)).toBe('1:02:07')
  // Never negative: a passed instant is the cue to RE-ASK the server, not to count up.
  expect(formatCountdown(-5_000)).toBe('0:00')
})

test('0317: a real day number prints as its UTC date', () => {
  expect(formatRealDay(20762)).toBe('11-05')
  expect(formatRealDay(0)).toBe('01-01')
})

test('the world’s date is the CALENDAR clock’s where no anchor is served: the clock before 0413 (row 176)', () => {
  setServedClock(null)
  // The owner, 2026-10-20: *"I want to see the date, year, months and so on."* The date printed is
  // the calendar clock's — one game month per real day — which makes a day of it 2,880 real seconds.
  // These hold the rate, the epoch and the ROLLOVER instant. Since 2026-10-30 the server's game day
  // is one minute, the market's tick: this date no longer turns with it.
  const DAY_MS = 24 * 60 * 60 * 1000
  const GAME_DAY_MS = DAY_MS / GAME_DAYS_PER_MONTH
  expect(GAME_DAY_MS).toBe(2_880_000)
  expect(formatGameToday(CALENDAR_EPOCH_MS)).toBe('1 Jan 1500')
  expect(gameToday(CALENDAR_EPOCH_MS).year).toBe(CALENDAR_YEAR_0)

  // A game day turns on the stroke of its 2,880th second, and not a millisecond before.
  expect(gameDayOfMonth(gameToday(CALENDAR_EPOCH_MS + GAME_DAY_MS - 1))).toBe(1)
  expect(gameDayOfMonth(gameToday(CALENDAR_EPOCH_MS + GAME_DAY_MS))).toBe(2)
  expect(formatGameToday(CALENDAR_EPOCH_MS + GAME_DAY_MS)).toBe('2 Jan 1500')
  // …and that is the same instant the server's counter turns: `floor(epoch_seconds / 2880)`.
  const serverDay = (ms: number) => Math.floor(ms / GAME_DAY_MS)
  for (const at of [CALENDAR_EPOCH_MS, CALENDAR_EPOCH_MS + GAME_DAY_MS - 1, CALENDAR_EPOCH_MS + GAME_DAY_MS, CALENDAR_EPOCH_MS + 97 * GAME_DAY_MS]) {
    expect(serverDay(at) - serverDay(CALENDAR_EPOCH_MS), `game day at +${at - CALENDAR_EPOCH_MS} ms`).toBe(
      (gameToday(at).year - CALENDAR_YEAR_0) * 12 * GAME_DAYS_PER_MONTH +
        gameToday(at).monthIndex * GAME_DAYS_PER_MONTH +
        gameDayOfMonth(gameToday(at)) -
        1,
    )
  }

  // The last day of a month is the 30th, never a 31st — the fraction is clamped.
  expect(gameDayOfMonth(gameToday(CALENDAR_EPOCH_MS + DAY_MS - 1))).toBe(GAME_DAYS_PER_MONTH)
  // One real day is one month; twelve are a year.
  expect(formatGameToday(CALENDAR_EPOCH_MS + DAY_MS)).toBe('1 Feb 1500')
  expect(gameToday(CALENDAR_EPOCH_MS + 12 * DAY_MS).year).toBe(CALENDAR_YEAR_0 + 1)
})

test('the calendar clock runs one game month per real day (D.1) and seasons follow B.4', () => {
  const epoch = Date.UTC(2026, 5, 1, 0, 0, 0)
  const sixMonthsLater = epoch + 6 * 24 * 60 * 60 * 1000
  const d = gameDate(sixMonthsLater, epoch, 1554)
  expect(d.year).toBe(1554)
  expect(d.monthIndex).toBe(6)
  expect(formatGameDate(d)).toBe('July 1554 · Summer')
  // A game year is twelve real days.
  expect(gameDate(epoch + 12 * 24 * 60 * 60 * 1000, epoch, 1554).year).toBe(1555)
  expect(seasonOfMonth(2)).toBe('Spring')
  expect(seasonOfMonth(8)).toBe('Autumn')
  expect(seasonOfMonth(11)).toBe('Winter')
})
