import { planSaid } from '../../live/planSaid'
import { formatDucats, formatDucatsDelta, formatInt, formatMiles, formatPct, formatPctPoints, formatTons, formatUnitPrice, pointLabel } from '../../lib/format'
import { parsePointToken } from '../../domain/passage'
import { regardBandWord } from '../../domain/port'
import { routePausedEventWords } from '../../domain/route'
// THE ONE READER OF A JSONB FIELD (2026-08-23). `num`/`str` were declared here AND in
// features/command/PreviewPanel.tsx, and they had already drifted; docs/NO_SPAGHETTI.md §2 listed
// the pair as debt to fold. See src/lib/json.ts for why the stronger version is the one that
// survived.
import { num, str } from '../../lib/json'
import type { FightLog, FightLoss, LedgerEvent, RegardBand } from '../../lib/rpc'
import { parseFightLog, parseFightLoss } from '../../live/fightLines'
import { getLocale, properName, t, type TKey } from '../../lib/i18n'
import { skillWord } from '../../live/skillWords'
import { levelName } from '../../live/levelWords'
import { SEA_KIND_WORD, seaChoiceOf, seaOptionWord } from '../../live/seaChoiceOf'
import { wreckEndOf, wreckEndWords } from '../../live/wreckWords'

/** The starter chain's steps that have a word of their own (dict/trade.ts `fvFor_<code>`; 0476's codes). */
const STARTER_FOR: readonly string[] = ['deliver', 'profit', 'trading', 'captain', 'hull']

// ── THE ONE HEADLINE COMPOSER ───────────────────────────────────────────────────────────────────
// One sentence per server kind, built from that kind's payload and nothing else. The payloads are
// written by `public.emit_event()` in migration 0007 and 0004 and are exactly:
//
//   FOUNDED       {company, port}                             (port is a CODE)
//   BOUGHT/SOLD   {port, fleet, good, qty, avg_price, total}  (good is the NAME; port the CODE, 0227)
//   DEPARTED      {fleet, voyage_id, total_nm, points, dest, eta}   (0039: dest is a code or a "lat,lon")
//   VOYAGE_REPORT {fleet, voyage_id, from, to, from_point?, to_point?, total_nm, lines[]}
//   PROVISIONED   {fleet, water_t, food_t, cost}
//   HIRED         {fleet, count, urgent, cost}
//   REPAIRING     {fleet, points, cost, sim_hours}
//   REPAIRED      {fleet}
//   TOWED         {fleet, from, to, nm, fee}                  (0152 — from / to are CODES)
//   FLEET_RENAMED {from, to}                                  (0354)
//   COMPANY_RENAMED {from, to}                                (0503)
//   COMPANY_CLOSED {company, nation, port, ducats}            (0509 — port is a CODE)
//   SQUARE_OPENED {square, name, price, step}                 (0591 — a map square opened for coins)
//   ROOM_OPENED   {kind, step, price, room}                   (0354 — kind is FLEET or SHIP)
//   ARMADA_FORMED {armada, fleets}  ARMADA_DISBANDED {armada}  ARMADA_SAILED {armada, fleets, dest, eta}   (0367 — fleets are names, or a count on SAILED; dest is a CODE)
//   SIGNED_OFFICER {officer, code, specialty, bonus_pct, cost}   (0015:231 — NO fleet key)
//   STUDIED       {skill, code, level, port, cost}               (0016:239 — port is a CODE)
//   ENROLLED      {skill, code, port, cost}                       (0131 — enrolment in a skill)
//   CAPTAIN_SKILL {officer, name, trait, word, rank, cost}        (0355 — a step of a captain's skill, bought with Reputation; trait is the CODE, word the server's word)
//   ROUTE_LAP     {route, fleet, lap, stops, sold, bought, supplies, repairs, wages, net, skipped, skipped_lines}  (0092)
//   ROUTE_PAUSED  {route, fleet, reason, code?, sentence?}        (0092; 0093: sentence names ports)
//   NATION_CHANGED {from, from_name, to, to_name}                 (0143 — codes and names)
//   DONATED       {port, port_name, amount, nation}               (0144 — a gift to a city)
//   FINE_PAID     {port, port_name, amount, nation, at_sea?}      (0319 — a fine paid at a capital; 0334: taken at sea by a navy)
//   WANTED        {nation, battle_id, until, hours}               (0334 — a country marks the company after a battle)
//   REGARD_CHANGED {nation, delta, reason, score, band}           (0319 — what a country thinks of the company moved)
//   BATTLE_REPORT {fleet, battle_id, outcome, lines[], fights[], loot?, crew_lost?}  (0323 — a timed battle is over; lines and fights as a VOYAGE_REPORT's. 0327: an attack's gold and hands)
//   FLAG_CHANGED  {port, port_name, from, from_name, to, to_name, share_to, share_from}  (0146)
//   INSURED       {fleet, voyage_id, port, to, value, price, keep_pct}                      (0213 — port/to are CODES)
//   INSURANCE_PAID {fleet, voyage_id, day, cause, port, lost, lost_value, keep_pct, owed, paid, short}  (0213)
//   FORCED_HOME   {fleet, voyage_id, day, port, port_name, cargo_lost, hull_lost, insurance, repair}   (0279)
//   LEVEL_UP      {track, level, reputation}                      (0356 — a company level crossed, and the Reputation it gave)
//
// An unknown kind falls through to the kind itself rather than to an invented sentence — a new
// migration's event shows up as a legible row on the day it lands, without lying about its content.
//
// The headline is not served (README §4.12): the client composes it from `kind` + `payload`, once,
// here. The prose report IS served — `payload.lines`, already sentences — and `payloadLines` is its
// one reader.
//
// ── WHY THE FALLBACK NO LONGER SUPPLIES A SUBJECT ───────────────────────────────────────────────
// The last two kinds shipped without their half of this composer and fell to the default, which
// read `${fleet} · …` off a `fleet` that defaulted to "A fleet". So signing Bartolomeu Dias
// printed "A fleet · signed officer." — legible, and about a fleet that had nothing to do with it.
// NEITHER PAYLOAD CONTAINS A FLEET AT ALL: an officer signs with the HOUSE (0015 refuses to put an
// officer column on `fleets`), and a trade is learned by the CAPTAIN. So the fallback names a fleet
// only when the payload names one.
//
// This file MOVED out of LedgerScreen.tsx on 2026-09-09 (docs/UI_DIRECTION.md §5: a screen file is
// ≤ 250 lines and contains one exported component; sub-views are files). Not one sentence changed.

/** `goodName`: a payload's `good` (the served name) in the viewer's language (worldStore `goodWordOf`); absent, as served. */
export function headline(
  event: LedgerEvent,
  portName: (code: string) => string,
  nationName?: (code: string) => string,
  goodName: (served: string) => string = (g) => g,
): string {
  const p = event.payload
  const goodOf = (q: Record<string, unknown>) => {
    const g = str(q, 'good')
    return g === null ? t('history.cargo') : goodName(g)
  }
  // A country an event names by its CODE alone (REGARD_CHANGED, WANTED: 0319, 0334) is said by its name, never "ESP" (seen in a browser, 2026-11-13: "ESP wants you").
  const countryName = (q: Record<string, unknown>, key: 'to' | 'from' | 'nation') => countryOf(q, key, nationName)
  // The fallback for a payload that IS about a fleet and has lost the key. Not read by the
  // default branch: see the note above.
  const fleet = str(p, 'fleet') ?? t('history.aFleet')
  const at = (port: string | null) => (port ? t('history.atPort', { port: portName(port) }) : '')
  const some = (qty: number | null) => (qty === null ? t('history.some') : formatQty(qty))
  // 0603: what a plan did not do (a planned buy that took none, a sale the quay refused, a route a refusal stopped): the arrival
  // card's own line (live/planSaid.ts), under her fleet's name
  // (a SOLD keeps its own headline: the sale and its figure; the job it missed is the arrival card's line)
  if (event.kind !== 'BOUGHT' && event.kind !== 'SOLD') {
    const said = planSaid(event, t, goodName, (_, sentence) => sentence ?? '')
    if (said !== null) return t('history.named', { name: fleet, what: said })
  }

  switch (event.kind) {
    case 'FOUNDED': {
      const company = str(p, 'company') ?? t('history.yourCompany')
      return t('history.founded', { company, at: at(str(p, 'port')) })
    }
    case 'BOUGHT': {
      const qty = num(p, 'qty')
      const good = goodOf(p)
      const price = num(p, 'avg_price')
      const atPrice = price === null ? '' : t('history.atPrice', { price: formatUnitPrice(price) })
      return t('history.bought', { fleet, qty: some(qty), good, at: atPrice })
    }
    case 'SOLD': {
      const qty = num(p, 'qty')
      const good = goodOf(p)
      const price = num(p, 'avg_price')
      const atPrice = price === null ? '' : t('history.atPrice', { price: formatUnitPrice(price) })
      return t('history.sold', { fleet, qty: some(qty), good, at: atPrice })
    }
    case 'DEPARTED': {
      // 0039: the payload names the destination — a port code, or the "lat,lon" of a pinpointed
      // spot of open sea — and the course's point count replaced the retired leg count.
      const nm = num(p, 'total_nm')
      const dest = str(p, 'dest')
      const destPoint = dest ? parsePointToken(dest) : null
      const bound = dest ? t('history.boundFor', { dest: destPoint ? pointLabel(destPoint) : portName(dest) }) : ''
      return t('history.departed', { fleet, bound, nm: nm === null ? '' : t('history.dash', { what: formatMiles(nm) }) })
    }
    case 'VOYAGE_REPORT': {
      const from = str(p, 'from')
      const to = str(p, 'to')
      const nm = num(p, 'total_nm')
      // 0039: an open-water end carries its POINT instead of a code; the report names the spot
      // rather than leaving the sentence trailing (pointLabel is the one wording of a point).
      const toPoint = p['to_point']
      const toLabel = to
        ? t('history.toPlace', { place: portName(to) })
        : Array.isArray(toPoint) && toPoint.length === 2
          ? t('history.toPlace', { place: pointLabel({ lat: Number(toPoint[0]), lon: Number(toPoint[1]) }) })
          : ''
      const leg = from ? t('history.fromPlace', { place: portName(from) }) : ''
      const sailed = nm === null ? '' : t('history.dash', { what: t('history.milesSailed', { miles: formatMiles(nm) }) })
      return t('history.arrived', { fleet, to: toLabel, from: leg, nm: sailed })
    }
    case 'PROVISIONED': {
      // "resupplied", not "watered and victualled" and not "provisioned" — sailor's cant reads as
      // period flavour to whoever writes it and as nonsense to whoever plays it (the owner's
      // plain-words rule, 2026-08-23, said again 2026-09-13; docs/WORDS.md).
      const water = num(p, 'water_t')
      const food = num(p, 'food_t')
      const what =
        water === null || food === null
          ? ''
          : t('history.dash', { what: t('history.waterFood', { water: formatTons(water, 1), food: formatTons(food, 1) }) })
      return t('history.resupplied', { fleet, what })
    }
    // A STANDING ORDER THAT COULD NOT RUN IS AN EVENT, not a silence. 0034 writes this row when a
    // fleet makes port under a preset and the purse or the hold cannot carry it — and the whole
    // reason the server writes it rather than shrugging is so the player can find out WHY their
    // ship is under-provisioned.
    case 'PROVISION_REFUSED': {
      const preset = str(p, 'preset')
      const reason = str(p, 'reason')
      return t('history.provRefused', {
        fleet,
        preset: preset ?? t('history.standing'),
        reason: reason ?? t('history.couldNot'),
      })
    }
    case 'HIRED': {
      const count = num(p, 'count')
      const urgent = p['urgent'] === true || num(p, 'urgent') === 1
      // "crew", NOT "hands" — the owner's no-jargon rule (2026-08-23). This headline is composed
      // CLIENT-side, so the word is this file's to choose; the served `payload.lines` prose is not.
      const who = count === null ? t('history.crewWord') : t('history.crewN', { n: formatQty(count) })
      return t('history.hired', { who, fleet, urgent: urgent ? t('history.urgent') : '' })
    }
    case 'DISMISSED': {
      // 0086: crew let go in port. No money moved, so there is no movement beside this line;
      // `crew` is what stays aboard, served on the event so nothing is subtracted here.
      const count = num(p, 'count')
      const crew = num(p, 'crew')
      const who = count === null ? t('history.crewWord') : t('history.crewN', { n: formatQty(count) })
      const stay = crew === null ? '' : t('history.dash', { what: t('history.stay', { n: formatQty(crew) }) })
      return t('history.dismissed', { who, fleet, stay })
    }
    case 'REPAIRING': {
      const points = num(p, 'points')
      const what = points === null ? '' : t('history.dash', { what: t('history.hullPoints', { n: Math.round(points) }) })
      return t('history.repairing', { fleet, what })
    }
    // 0518, 0524: a run of rounds is over; artifacts were given
    case 'ROUNDS_DONE':
      return t('history.roundsDone', { fleet, n: num(p, 'rounds') ?? 0 })
    case 'ARTIFACTS_GIVEN':
      return t('history.artifactsGiven', { fleet, amount: formatDucats(num(p, 'gold') ?? 0) })
    case 'REPAIRED':
      return t('history.repaired', { fleet })
    // 0321: a ship changed fleets in port.
    case 'SHIP_MOVED':
      return t('history.shipMoved', { ship: str(p, 'ship') ?? '', from: str(p, 'from') ?? '', to: str(p, 'to') ?? '' })
    // 0354: a fleet took a new name; a step of room was bought (kind FLEET or SHIP).
    case 'FLEET_RENAMED':
      return t('history.fleetRenamed', { from: str(p, 'from') ?? '', to: str(p, 'to') ?? '' })
    // 0503: the company took a new name.
    case 'COMPANY_RENAMED':
      return t('history.companyRenamed', { from: str(p, 'from') ?? '', to: str(p, 'to') ?? '' })
    // 0509: the company closed (its player restarted).
    case 'COMPANY_CLOSED':
      return t('history.companyClosed', { company: str(p, 'company') ?? '' })
    // 0367: an armada formed, disbanded, sent on one order.
    case 'ARMADA_FORMED': {
      const names = Array.isArray(p['fleets']) ? p['fleets'].filter((x): x is string => typeof x === 'string').join(', ') : ''
      return t('history.armadaFormed', { armada: str(p, 'armada') ?? '', fleets: names })
    }
    case 'ARMADA_DISBANDED':
      return t('history.armadaDisbanded', { armada: str(p, 'armada') ?? '' })
    case 'ARMADA_SAILED': {
      const dest = str(p, 'dest')
      return t('history.armadaSailed', { armada: str(p, 'armada') ?? '', bound: dest ? t('history.boundFor', { dest: portName(dest) }) : '' })
    }
    // 0556: the starter fleet (payload {fleet, ship, class, port, ducats, crew})
    case 'FLEET_BOUGHT':
      return t('history.fleetBought', { fleet, amount: formatDucats(num(p, 'ducats') ?? 0) })
    // 0612: extra supplies put ashore, for nothing (payload {fleet, water_t, food_t, tons, days, keep})
    case 'STORES_LANDED':
      return t('history.storesLanded', { fleet, tons: formatTons(num(p, 'tons') ?? 0, 0), days: formatInt(num(p, 'keep') ?? 0) })
    // 0609: a starter step paid (payload {step, code, ducats, reputation}): the reward the top bar said once, now a line of its own, so
    // History adds up to the purse. What it was for is the step's own word (the top bar's: dict/trade.ts `fvFor_<code>`).
    case 'STARTER_REWARD': {
      const code = str(p, 'code')
      const what = code && STARTER_FOR.includes(code) ? t(`trade.fvFor_${code}` as TKey) : null
      return what ? t('history.starterRewardFor', { what }) : t('history.starterReward')
    }
    // 0591: a map square opened for coins (payload {square, name, price, step})
    case 'SQUARE_OPENED':
      return t('history.squareOpened', { square: str(p, 'name') ?? '', amount: formatDucats(num(p, 'price') ?? 0) })
    case 'ROOM_OPENED':
      return t(str(p, 'kind') === 'SHIP' ? 'history.roomShip' : 'history.roomFleet', { amount: formatDucats(num(p, 'price') ?? 0) })
    // 0323: a timed battle is over. The sentence and the rounds open under it, as a voyage's report does.
    case 'BATTLE_REPORT': {
      const loot = num(p, 'loot')
      return loot ? t('history.battleLoot', { fleet, amount: formatDucats(loot) }) : t('history.battle', { fleet })
    }
    // 0152: a wreck towed to the nearest shipyard — or brought into the one where it lay (0 miles).
    case 'TOWED': {
      const to = str(p, 'to')
      const from = str(p, 'from')
      const nm = num(p, 'nm')
      if (!to) return t('history.towedBare', { fleet })
      return from === to || nm === 0
        ? t('history.broughtIn', { fleet, port: portName(to) })
        : t('history.towed', { fleet, port: portName(to), miles: nm === null ? '' : t('history.towMiles', { miles: formatMiles(nm) }) })
    }
    case 'SIGNED_OFFICER': {
      // Who, what they are, what they are worth. The wage is deliberately absent — it is the
      // movement printed beside this sentence, and saying it twice would make one movement look
      // like two. It says "worth", never "makes her faster": three of the four specialties are
      // read by no rule yet (0015's header), and a ledger line that claimed an effect the world
      // does not apply would be exactly the fabricated figure this screen exists to refuse.
      const officer = str(p, 'officer') ?? t('history.anOfficer')
      const specialty = str(p, 'specialty')
      const bonus = num(p, 'bonus_pct')
      return t('history.officerHired', {
        officer,
        as: specialty ? t('history.asSpecialty', { what: specialty.toLowerCase() }) : '',
        bonus: bonus === null ? '' : t('history.bonus', { pct: formatPctPoints(bonus) }),
      })
    }
    case 'STUDIED': {
      // The SKILL is the subject: the payload has no captain in it and this house has exactly one,
      // so "The captain studied…" would add a word carrying no information.
      const skill = str(p, 'skill') ?? t('history.aSkill')
      const level = num(p, 'level')
      const lv = level === null ? '' : t('history.toLevel', { n: formatInt(level) })
      return t('history.trained', { skill, level: lv, at: at(str(p, 'port')) })
    }
    case 'CAPTAIN_SKILL': {
      // 0355: a step of a captain's skill, bought with Reputation. Who, which skill, the step she now stands at, what it cost. No gold moved.
      const rank = num(p, 'rank')
      const cost = num(p, 'cost')
      return t('history.captainSkill', {
        captain: str(p, 'name') ?? t('history.anOfficer'),
        skill: skillWord(str(p, 'trait') ?? '', str(p, 'word') ?? ''),
        rank: rank === null ? '' : formatInt(rank),
        cost: cost === null ? '' : formatInt(cost),
      })
    }
    case 'ENROLLED': {
      // 0131: the tuition of a skill, paid once where it is taught; its levels then train by time.
      const skill = str(p, 'skill') ?? t('history.aSkill')
      return t('history.enrolled', { skill, at: at(str(p, 'port')) })
    }
    case 'WAGES':
      return t('history.wages', { fleet })
    // 0087: a request met. The SOLD event beside it says what the sale paid; this line says what
    // the request paid over it, from the payload's own `premium` — never re-derived here.
    case 'FULFILLED': {
      const qty = num(p, 'qty')
      const good = goodOf(p)
      const port = str(p, 'port')
      const premium = num(p, 'premium')
      return t('history.fulfilled', {
        fleet,
        qty: some(qty),
        good,
        whose: port ? t('history.portsRequest', { port: portName(port) }) : t('history.theRequest'),
        premium: premium === null ? '' : t('history.premium', { amount: formatDucats(premium) }),
      })
    }
    // 0092: A LAP OF A STANDING ROUTE — one line per lap, every figure the server summed from the
    // executors' own results (docs/TRADE_ROUTES.md §6). Nothing is added up here.
    case 'ROUTE_LAP': {
      const route = str(p, 'route') ?? t('history.itsRoute')
      const lap = num(p, 'lap')
      const net = num(p, 'net')
      // Every term of the net, so the figures beside it add up to it (0093 review, NIT 9).
      const parts = (['sold', 'bought', 'supplies', 'repairs', 'wages'] as const)
        .map((k) => [k, num(p, k)] as const)
        .filter(([, v]) => v !== null)
        .map(([k, v]) => t('history.lapPart', { k: t(`history.lap_${k}` as TKey), v: formatDucats(v as number) }))
      const skipped = num(p, 'skipped')
      return t('history.lap', {
        fleet,
        n: lap === null ? '' : t('history.lapN', { n: formatInt(lap) }),
        route,
        net: net === null ? '' : t('history.dash', { what: formatDucatsDelta(net) }),
        parts: parts.length > 0 ? ` (${parts.join(', ')})` : '',
        skipped: skipped ? t('history.skipped', { n: formatInt(skipped) }) : '',
      })
    }
    // A ROUTE THAT STOPPED ITSELF WHILE YOU WERE AWAY SAYS SO — the served REASON, worded in
    // src/domain/route (the one wording, shared with COMMAND's fold); the server's sentence only
    // for `error`, where it is the caught refusal's own.
    // 0146: a city changed country at the daily count — `Havana now flies the flag of England (54% to 41%).`
    case 'FLAG_CHANGED': {
      const where = cityName(p, portName) ?? t('history.aCity')
      const to = countryName(p, 'to') ?? t('history.anotherCountry')
      const a = num(p, 'share_to')
      const b = num(p, 'share_from')
      const shares =
        a !== null ? ` (${formatPct(a)}${b !== null && str(p, 'from') ? t('history.sharesTo', { pct: formatPct(b) }) : ''})` : ''
      return t('history.flag', { where, to, shares })
    }
    // 0144: a gift to a city — it counts as influence for your country there.
    case 'DONATED': {
      const amount = num(p, 'amount')
      const where = cityName(p, portName)
      return t('history.gave', {
        amount: amount !== null ? formatDucats(amount) : t('history.coin'),
        to: where ? t('history.toWhere', { where }) : '',
      })
    }
    // 0319: a fine paid at a capital.
    case 'FINE_PAID': {
      const amount = num(p, 'amount')
      const where = cityName(p, portName)
      return t('history.finePaid', {
        amount: amount !== null ? formatDucats(amount) : t('history.coin'),
        to: where ? t('history.toWhere', { where }) : '',
      })
    }
    // 0319: what a country thinks of the company moved.
    case 'REGARD_CHANGED': {
      const band = str(p, 'band')
      const delta = num(p, 'delta')
      const score = num(p, 'score')
      return t(delta !== null && delta < 0 ? 'history.regardFell' : 'history.regardRose', {
        country: countryName(p, 'nation') ?? t('history.aCountry'),
        band: band ? regardBandWord(band as RegardBand) : '',
        score: score !== null ? formatInt(score) : '',
      })
    }
    // 0334: a country remembers a battle it did not answer.
    case 'WANTED': {
      const hours = num(p, 'hours')
      return t('history.wanted', {
        country: countryName(p, 'nation') ?? t('history.aCountry'),
        hours: hours !== null ? formatInt(hours) : '',
      })
    }
    // 0143: the company's change of country, in the country's own name.
    case 'NATION_CHANGED': {
      const to = countryName(p, 'to')
      const from = countryName(p, 'from')
      // 0187 (GP1, docs/GREAT_POWERS.md): the world moved the company — its old country is a local ruler now.
      if (str(p, 'reason') === 'great_powers' && to && from) {
        return t('history.localRuler', { from, to })
      }
      return to
        ? t('history.nowSails', { to, from: from ? t('history.noLonger', { from }) : '' })
        : t('history.bare', { what: kindWords(event.kind) })
    }
    case 'ROUTE_PAUSED':
      return routePausedEventWords(str(p, 'route') ?? t('history.aRoute'), str(p, 'reason'), str(p, 'sentence'))
    case 'CAPITAL_GIFT': {
      // 0234 / 0241: her country's capital gave her her starting money (payload {port, port_name, ducats, worth}).
      const port = str(p, 'port')
      return t('history.capitalGift', {
        port: port ? portName(port) : (str(p, 'port_name') ?? ''),
        amount: formatDucats(num(p, 'ducats') ?? 0),
      })
    }
    case 'INSURED': {
      // 0213: the cargo insured at the port she sailed from, for the price the city was paid.
      const port = str(p, 'port')
      const value = num(p, 'value')
      const price = num(p, 'price')
      return t('history.insured', {
        fleet,
        value: value === null ? '' : t('history.worthAmount', { amount: formatDucats(value) }),
        at: at(port),
        price: price === null ? '' : t('history.forPrice', { price: formatDucats(price) }),
      })
    }
    // 0279: A SHIP THAT RAN DRY IS FORCED HOME. The hold is lost (the insurance's own line sits
    // beside this one — INSURANCE_PAID with cause FORCED_HOME — and the city's gift is the DONATION
    // movement), and the city she was forced into is the sentence's place.
    // 0541: only Europe is open for now; every fleet was brought to her capital (her cargo, crew and purse with her).
    case 'BROUGHT_HOME': {
      const to = str(p, 'to')
      return t('history.broughtHome', { fleet, port: to ? portName(to) : t('history.aCity') })
    }
    case 'FORCED_HOME': {
      const port = str(p, 'port')
      const lost = p['cargo_lost']
      const repair = p['repair']
      const donated = num(repair && typeof repair === 'object' ? (repair as Record<string, unknown>) : undefined, 'donated')
      const held = lost !== null && typeof lost === 'object' && Object.keys(lost).length > 0
      return t('history.forcedHome', { fleet, port: port ? portName(port) : t('history.aCity') })
        + (held ? t('history.forcedHomeHold') : '')
        + (donated !== null && donated > 0 ? t('history.forcedHomeGift', { amount: formatDucats(donated) }) : '')
    }
    case 'INSURANCE_PAID': {
      // 0213: what the insuring city paid for the cargo pirates took — and what its purse could not.
      const port = str(p, 'port')
      const paid = num(p, 'paid')
      const lost = num(p, 'lost_value')
      const short = num(p, 'short')
      const who = port ? t('history.portInsurance', { port: portName(port) }) : t('history.theInsurance')
      return t('history.insurancePaid', {
        who,
        fleet,
        paid: paid === null ? '' : formatDucats(paid),
        lost: lost === null ? '' : t('history.lostWorth', { amount: formatDucats(lost) }),
        short: short !== null && short > 0 ? t('history.owed', { amount: formatDucats(short) }) : '',
      })
    }
    case 'EARLY_SIGHTING': {
      // 0477: a weak pirate's sighting, told once: the pirate and the end, as the arrival card's line (battle.sighted).
      const outcome = str(p, 'outcome') ?? 'NO_FIGHT'
      return t('battle.sighted', { pirate: str(p, 'pirate') ?? '', end: outcome === 'NO_FIGHT' ? t('battle.noFight') : t(`battle.out_${outcome}` as TKey) })
    }
    case 'SEA_CHOICE': {
      // 0486: a choice at sea settled at her arrival: the event, the option (hers or the default), and the coin it moved.
      const end = seaChoiceOf(event)
      if (end === null) return t('history.bare', { what: kindWords(event.kind) })
      const word = seaOptionWord(end.option)
      return t('history.seaChoice', {
        fleet: end.fleet ?? '',
        event: t(SEA_KIND_WORD[end.kind]),
        option: word ? t(word) : end.option,
        amount: end.amount === 0 ? '' : formatDucatsDelta(end.amount),
      })
    }
    case 'WRECK': {
      // 0613: a wreck she dived, told at her arrival: what came aboard, or what a failed dive lost (the arrival card's own words).
      const end = wreckEndOf(event)
      if (end === null) return t('history.bare', { what: kindWords(event.kind) })
      return t('history.wreck', { fleet: end.fleet ?? '', what: wreckEndWords(t, end) })
    }
    case 'LEVEL_UP': {
      // 0356: {track, level, reputation}. The arrival card's own sentence (dict/feed.ts), so a level-up reads the same in both places.
      const track = str(p, 'track')
      const level = num(p, 'level')
      // 0411: any level's code, by the Levels page's own names (levelWords.ts)
      const word = track === null || track === '' ? null : levelName(getLocale(), track)
      if (word === null || level === null) return t('history.bare', { what: kindWords(event.kind) })
      const rep = num(p, 'reputation') ?? 0
      return rep > 0 ? t('feed.levelUpRep', { track: word, n: level, rep: formatInt(rep) }) : t('feed.levelUp', { track: word, n: level })
    }
    default: {
      const named = str(p, 'fleet')
      const what = kindWords(event.kind)
      return named ? t('history.named', { name: named, what }) : t('history.bare', { what })
    }
  }
}

/** How a server kind is spelled for a human, in one place. `/_/g`, not `'_'` — the old spelling
 *  stopped at the first underscore. */
/** A city named by the payload: the viewer's name for its code where it carries one, else the
 *  served name. (`port_name` is the server's English; the code reads through `portName`.) */
function cityName(p: Record<string, unknown>, portName: (code: string) => string): string | null {
  const code = str(p, 'port')
  if (code && getLocale() !== 'en') return portName(code)
  return str(p, 'port_name') ?? (code ? portName(code) : null)
}

/** A country named by the payload (`to` / `from` are codes; `*_name` the server's English). */
function countryOf(p: Record<string, unknown>, key: 'to' | 'from' | 'nation', nationName?: (code: string) => string): string | null {
  const code = str(p, key)
  const served = str(p, `${key}_name`) ?? (code && nationName ? nationName(code) : code)
  return code && served ? properName('nation', code, served) : served
}

function kindWords(kind: string): string {
  return kind.toLowerCase().replace(/_/g, ' ')
}

/** The after-action prose: `string[]`, composed server-side by `voyage.report_line()`. Already
 *  whole sentences ("Day 1. A quiet watch; nothing to report.") — the client neither parses the
 *  day out of them nor re-words them. */
export function payloadLines(payload: Record<string, unknown>): string[] {
  const v = payload['lines']
  return Array.isArray(v) ? v.filter((line): line is string => typeof line === 'string') : []
}

/** 0602: A DAY THAT SAYS NOTHING. Since the weather of a trip is held to a quarter of its length, a calm can be held to no hours at
 *  all, and the server's sentence for that day reads "Becalmed: 0 hours lost.": nothing happened to her, so the line is not drawn.
 *  (It stays in `payload.lines`: a fight hangs under its day by the line's index.) A storm day that did harm keeps its line: the
 *  server's sentence for it tells the hull and never told the hours. */
export function saysNothing(line: string): boolean {
  return /^Day \d+\. Becalmed: 0(\.0+)? hours lost\.\s*$/.test(line)
}

/** 0189: THE BATTLE REPORTS of a VOYAGE_REPORT — `payload.fights`, one per day a raid was fought in
 *  rounds: `line` is the index into `payload.lines` of that day's sentence ("Day 4. Sail sighted…"),
 *  `rounds` the fight in words, composed server-side by `voyage.fight_resolve`. The client neither
 *  re-words nor re-orders them; it only hangs each fight under its day. Absent on a report with no
 *  fight (and on every report while `combat_bite` is off): an empty list. */
export interface ReportFight {
  line: number
  rounds: string[]
  /** 0353: the fight's own numbers (a company's raid since 0353), read strictly by `parseFightLog`; null on an old
   *  event, a merchant's, or a shape this bundle does not know, and then the screen draws `rounds` as it always did. */
  log: FightLog | null
  /** 0353: what the day cost, beside a log. */
  loss: FightLoss | null
}
export function payloadFights(payload: Record<string, unknown>): ReportFight[] {
  const v = payload['fights']
  if (!Array.isArray(v)) return []
  return v.flatMap((f): ReportFight[] => {
    if (f === null || typeof f !== 'object') return []
    const line = (f as Record<string, unknown>)['line']
    const rounds = (f as Record<string, unknown>)['rounds']
    if (typeof line !== 'number' || !Array.isArray(rounds)) return []
    const log = parseFightLog((f as Record<string, unknown>)['log'])
    const loss = log ? parseFightLoss((f as Record<string, unknown>)['loss']) : null
    return [{ line, rounds: rounds.filter((r): r is string => typeof r === 'string'), log, loss }]
  })
}

/** A whole-number count reads as a count; a fractional one keeps its tenth. */
function formatQty(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}
