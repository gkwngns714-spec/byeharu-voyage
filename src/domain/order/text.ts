// THE ORDER LINE — the string, derived from what the player picked. Pure; no React, no world.
//
// F.4: "Submit sends the string, not a structured object. There is exactly one parser." So the
// composer never sends its intent object anywhere: at the moment of issue this file turns the
// picked arguments into the exact line `cmd.issue(fleet_id, raw_text, expected_version)` receives,
// and the screen shows that line, read-only, while it assembles. The player learns the language by
// watching it write itself.
//
// EVERYTHING HERE IS DRIVEN BY THE SERVER'S OWN SCHEMA (`world.snapshot().verbs`, which is
// `cmd.verb_schema()`). There is no verb table on this side of the wire any more — grammar.ts and
// parse.ts were deleted with the typing box. What is encoded below is not a grammar; it is the
// three facts about how `cmd.parse()` (migration 0008) READS a line, each of which would otherwise
// have to be discovered by a player getting E_PARSE:
//
//   1. A leading fleet name is consumed only by SAIL / PROVISION / HIRE / REPAIR, and only in the
//      FIRST position. So a fleet argument is emitted only when the schema lists it first.
//   2. BUY and SELL take NO fleet at all: their parser skips the words FOR/FROM as noise and then
//      demands a number, so `BUY sal 50 FOR Gaivota` is a parse error. The fleet travels as
//      cmd.issue()'s own `fleet_id` argument — which is where it belongs, and where it always is.
//   3. Ports and goods are emitted as CODES (`CAD`, `black-pepper`). cmd.resolve_port/good match a
//      code exactly before anything else, and a display name like "Banda Aceh" is two tokens to a
//      parser that splits on whitespace.
//
// If the server ever adds a verb or an argument, this file needs no edit: it walks whatever
// schema arrived.

import { formatUnitPrice, formatUnits, formatVoyageDays } from '../../lib/format'
import { SEA_CLOSED, readSeaWall, type QueuedOrder, type Refusal, type VerbArg, type VerbSpec } from '../../lib/rpc'
import { t, translateMaybe, getLocale } from '../../lib/i18n'

/**
 * CANCEL and CLEAR are served in the same schema as the other six, but their only argument is a
 * row of the queue — so they are MADE on the queue, where that row is, not in the composer. There
 * is exactly one way to cancel and one way to clear in the UI, which is the point.
 */
export const QUEUE_VERBS: readonly string[] = ['CANCEL', 'CLEAR']

export function isQueueVerb(verb: string): boolean {
  return QUEUE_VERBS.includes(verb.toUpperCase())
}

/** The verbs the composer offers: the server's list, minus the two the queue owns. */
export function composableVerbs(verbs: readonly VerbSpec[]): VerbSpec[] {
  return verbs.filter((v) => !isQueueVerb(v.verb))
}

export function findVerb(verbs: readonly VerbSpec[], verb: string | null): VerbSpec | undefined {
  if (!verb) return undefined
  return verbs.find((v) => v.verb === verb.toUpperCase())
}

/**
 * The argument an enum VALUE stands in for, if any. `PROVISION`'s `mode` offers `FULL` and `DAYS`,
 * and `DAYS` is the name of the next argument — choosing it is choosing to say a number of days.
 * The relationship is in the schema; reading it here is what keeps it a single relationship
 * rather than a per-verb rule.
 */
function revealedArg(spec: VerbSpec, arg: VerbArg, value: string | undefined): VerbArg | undefined {
  if (arg.type !== 'enum' || !value) return undefined
  return spec.args.find((a) => a !== arg && a.name.toUpperCase() === value.toUpperCase())
}

/**
 * THE SAME RELATIONSHIP, READ FROM THE OTHER END: the enum argument (and which of its values)
 * that NAMES this argument. `days` is named by `mode`'s value `DAYS`; an argument nothing names
 * gets `undefined`.
 *
 * This is the one reading of "these two arguments are halves of one question" — `revealedArg`
 * above walks it value→argument for the line, this walks it argument→enum for the composer.
 * The composer needs it because BOTH halves are on screen at once (the owner, 2026-08-23: *"in
 * provision, full and days, they does not have to be folded"*): answering the named argument IS
 * choosing the enum value, so the composer writes both, and `orderText` below refuses to emit a
 * named argument whose enum currently says something else.
 */
export function enumNaming(
  spec: VerbSpec,
  arg: VerbArg,
): { enumArg: VerbArg; value: string } | undefined {
  for (const a of spec.args) {
    if (a.type !== 'enum' || a === arg) continue
    const value = (a.values ?? []).find((v) => v.toUpperCase() === arg.name.toUpperCase())
    if (value !== undefined) return { enumArg: a, value }
  }
  return undefined
}

/** True when the enum that names this argument currently says its name — the condition under
 *  which the argument MEANS anything. An argument nothing names always means something. */
function namedByItsEnum(spec: VerbSpec, arg: VerbArg, args: Record<string, string>): boolean {
  const naming = enumNaming(spec, arg)
  if (!naming) return true
  const said = args[naming.enumArg.name] ?? String(naming.enumArg.default ?? '')
  return said.toUpperCase() === naming.value.toUpperCase()
}

/**
 * WHAT ANSWERS AN ARGUMENT — one reading. Almost every argument is answered by its own name in
 * the draft; a `place` argument (0039: SAIL's destination is a harbour OR any point of open sea)
 * is also answered by `<name>_point`, the "lat,lon" token the map writes when the player pinpoints
 * water. The parser reads both spellings of the same token, so the line needs no translation.
 */
export function argValue(arg: VerbArg, args: Record<string, string>): string | undefined {
  const own = args[arg.name]
  if (own !== undefined && own !== '') return own
  if (arg.type === 'place') {
    const point = args[`${arg.name}_point`]
    if (point !== undefined && point !== '') return point
  }
  return undefined
}

/**
 * The arguments the composer shows a picker for, in the schema's order.
 *
 * Fleet arguments are never among them: the fleet is picked ONCE, at the top of the screen, and it
 * is what `cmd.issue()` is called with. Asking for it twice would be two authorities for the one
 * question "whose order is this?".
 *
 * An enum-revealed argument (`days`) is ALWAYS among them. It used to appear only once the enum
 * had been asked for it, which put PROVISION's day stepper behind a chip — the fold the owner
 * refused: *"in provision, full and days, they does not have to be folded."* Both halves stand
 * open; the guard against a meaningless value moved to where it belongs, the LINE (`orderText`
 * skips a named argument whose enum says something else) and the completeness check below.
 */
export function visibleArgs(spec: VerbSpec): VerbArg[] {
  return spec.args.filter((arg) => arg.type !== 'fleet')
}

/** Required, in the schema's words — the arguments the line cannot be issued without. A named
 *  argument is only missing while its enum is actually asking for it. */
export function missingArgs(spec: VerbSpec, args: Record<string, string>): VerbArg[] {
  return visibleArgs(spec).filter(
    (a) => a.required && argValue(a, args) === undefined && namedByItsEnum(spec, a, args),
  )
}

export function isComplete(spec: VerbSpec, args: Record<string, string>): boolean {
  return missingArgs(spec, args).length === 0
}

/**
 * THE VERB AS A PLAYER'S WORD — `SAIL` reads `Sail`, `UNFIT` reads `Unfit`.
 *
 * §4.1 bans the uppercase label the old verb tiles wore, and §2 item 13 says a code is for a log,
 * not a quay. So every screen that prints a server verb to a player prints it through here.
 *
 * IT LIVES BESIDE `orderText` BECAUSE IT IS THE SAME JOB at a different size: one is the whole
 * line the server will read, this is one word of it the player will read. It was written twice on
 * one day — `features/command/verbIcons.ts`'s `verbWord` for the verb tiles and
 * `features/map/sendRules.ts`'s `fixWord` for the fix buttons, identical bodies — because a screen
 * may not import another screen (tests/sections.spec.ts) and both screens were being rewritten at
 * once. Neither was wrong; two of them was. Both twins are deleted and both callers read this.
 */
export function verbWord(verb: string): string {
  // The server's verbs are period words; the player reads the modern one (docs/WORDS.md).
  // The words are domainDict's `verb_<VERB>`; a verb with no entry is its own code, capitalised.
  return translateMaybe(getLocale(), 'domain', `verb_${verb}`) ?? verb.charAt(0) + verb.slice(1).toLowerCase()
}

/**
 * THE LINE. What the server will be sent, character for character.
 *
 * @param fleetName the commanding fleet's name, emitted only where rule 1 above allows it. A name
 *        with whitespace in it is left out entirely rather than sent as two tokens — the order is
 *        still aimed correctly, because cmd.issue() carries the fleet's id.
 */
export function orderText(
  spec: VerbSpec,
  args: Record<string, string>,
  fleetName?: string | null,
): string {
  const parts: string[] = [spec.verb]
  const consumed = new Set<VerbArg>()

  for (const arg of spec.args) {
    if (consumed.has(arg)) continue

    if (arg.type === 'fleet') {
      // Rule 1: only a LEADING fleet is parsed, so only a leading fleet is written.
      if (spec.args[0] === arg && fleetName && !/\s/.test(fleetName)) parts.push(fleetName)
      continue
    }

    const value = argValue(arg, args)
    if (value === undefined || value === '') continue

    // A named argument rides out on its enum's own emission (the `revealed` branch below), and
    // ONLY when the enum is asking for it. With both halves of PROVISION on screen at once, a
    // player can say 30 days and then choose FULL — the 30 stays visible for changing their mind,
    // and this line is what keeps it out of "PROVISION Gaivota FULL 30", which is not a sentence
    // cmd.parse() reads.
    if (!namedByItsEnum(spec, arg, args)) continue

    const revealed = revealedArg(spec, arg, value)
    if (revealed) {
      // "PROVISION Gaivota 30 DAYS" — the number carries the meaning and the word follows it, which
      // is how cmd.parse() reads it and how a person says it.
      const inner = args[revealed.name]
      if (inner === undefined || inner === '') continue
      if (arg.keyword) parts.push(arg.keyword)
      parts.push(inner, value.toUpperCase())
      consumed.add(revealed)
      continue
    }

    if (arg.keyword) parts.push(arg.keyword)
    parts.push(arg.op ? `${arg.op}${value}` : value)
  }

  return parts.join(' ')
}

// ── FIXES (F.5) ────────────────────────────────────────────────────────────────────────────────
//
// A refusal arrives with `fixes`: real orders, e.g. `PROVISION Gaivota FULL`, `SELL <good> ALL`,
// `CLEAR Gaivota`, `(reload and try again)`. Every one of them has to be TAPPABLE, and tapping it
// has to leave the player holding the corrected order — not a string in a box they must edit.
//
// So a fix is read back through the same schema that writes a line. A `<placeholder>` is a hole the
// player must fill: everything before it loads, and the composer opens its picker on the hole.

export type FixAction =
  /** Load this into the composer. Arguments the fix left as `<placeholders>` are simply unset. */
  | { kind: 'compose'; verb: string; args: Record<string, string> }
  /** The fix is a queue control, so tapping it acts on the queue directly. */
  | { kind: 'queue'; verb: 'CANCEL' | 'CLEAR'; index: number | null }
  /** Not an order at all — `(reload and try again)`. Rendered as words, with no button. */
  | { kind: 'none' }

export function fixAction(fix: string, verbs: readonly VerbSpec[]): FixAction {
  const tokens = fix.trim().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return { kind: 'none' }
  const head = tokens[0].toUpperCase()

  if (head === 'CANCEL' || head === 'CLEAR') {
    const index = tokens.slice(1).map((t) => Number(t)).find((n) => Number.isFinite(n) && n > 0)
    return { kind: 'queue', verb: head, index: index ?? null }
  }

  const spec = findVerb(verbs, head)
  if (!spec) return { kind: 'none' }

  const args: Record<string, string> = {}
  let i = 1
  for (const arg of spec.args) {
    if (i >= tokens.length) break
    if (arg.keyword && tokens[i].toUpperCase() === arg.keyword.toUpperCase()) i += 1
    if (i >= tokens.length) break
    // A placeholder ends the read: `SAIL Gaivota TO <a nearer port>` is three tokens of prose, and
    // guessing at them would put words in the server's mouth.
    if (tokens[i].startsWith('<')) break
    if (arg.type === 'fleet') {
      i += 1
      continue
    }
    args[arg.name] = arg.op ? tokens[i].replace(/^[<>]=?/, '') : tokens[i]
    i += 1
  }
  return { kind: 'compose', verb: spec.verb, args }
}

// ── A HALTED ORDER IS A REFUSAL ────────────────────────────────────────────────────────────────
// The queue's failed row and the composer's refusal are the SAME event: the server said no, in the
// server's words, with the server's figures. They were drawn two different ways — RefusalNote in
// the composer, a hand-written `code — message` line in the queue — which is two renderings of one
// concept, and the one that would drift is always the one nobody looks at.
//
// So the queue asks for the refusal it is holding and hands it to RefusalNote like everyone else.
// This TRANSCRIBES served fields; it derives nothing. In particular it never reads `error_message`
// for numbers — `figures` is served beside it (migration 0050) precisely so that nobody has to.
export function refusalOfOrder(order: QueuedOrder): Refusal | null {
  if (order.status !== 'failed' || !order.error_code) return null
  return {
    code: order.error_code,
    sentence: order.error_message ?? t('trade.noReason'),
    // The fixes ride on the ISSUE envelope, not on the order row — a row read back later has no
    // fix attached, and inventing one here would be a second author of "→ do this instead".
    fixes: [],
    // 0396: a row the SEA refused carries the sea rule's figures in the same field; they are read as the wall, and the
    // have / need pair is kept only when it is one (a bar is never drawn from a sea's figures)
    figures: order.figures && typeof order.figures.have === 'number' && typeof order.figures.need === 'number' ? order.figures : undefined,
    sea: (order.error_code === SEA_CLOSED ? readSeaWall(order.figures) : null) ?? undefined,
    source: 'server',
  }
}

/** QUEUED IS NOT DONE (2026-12-06 phone review, finding 1). cmd.issue_lines answers ok when every line is QUEUED, then runs what she can
 *  run at once (cmd.advance) and serves each line's status beside it: a BUY done at the quay and the SAIL after it refused (E_LAND,
 *  E_SAME_DEST, …) still answer ok. The first line refused in that answer, as the queue would draw it (its own row, with its figures, when the
 *  served queue still holds it), or null when none was. Transcribed, nothing derived. */
export function refusalOfIssued(answer: {
  orders?: readonly { id: string; seq: number; status: string; text: string; error_code: string | null; error_message: string | null }[] | null
  queue?: readonly QueuedOrder[] | null
}): Refusal | null {
  const failed = (answer.orders ?? []).find((o) => o.status === 'failed' && o.error_code)
  if (!failed) return null
  const row = (answer.queue ?? []).find((q) => q.id === failed.id)
  return refusalOfOrder(
    row ?? { ...failed, verb: failed.text.split(' ')[0] ?? '', status: 'failed', figures: null, result: null },
  )
}

// ── ONE TRADE LINE, IN THE PLAYER'S WORDS ──────────────────────────────────────────────────────
// The owner, 2026-09-30: *"right now command sell all buy all is ... in one line and not
// distinguished which is confusing and looks very simple."* A SELL or a BUY line — a route's stop
// (src/domain/route's `routeStopLines`) or an order the route wrote into her queue
// (`queuedOrderWords` below) — is said HERE, once, as three words: which side, how much, and the
// limit. A buy CAPS (`Max`), a sell FLOORS (`Min`, or `Only sell above cost`, docs/WORDS.md). No
// figure is made: the amount and the limit are the served line's own, formatted by src/lib/format.

/** The served shape of one trade line, as much of it as the words need. */
export interface TradeLineInput {
  kind: 'SELL' | 'BUY'
  /** Units; null = ALL (every unit on board for a SELL, as many as fit for a BUY). */
  qty: number | null
  /** BUY: the most each. SELL: the least each. Null = no limit. */
  price_limit: number | null
  /** SELL only: the floor is what the goods cost (served per good, at the stop). */
  at_profit: boolean
  /** BUY only, a planned buy (0603, `BUY <good> UPTO <n>`): `qty` is the most, she buys what fits of it. */
  upto?: boolean
}

export interface TradeLineWords {
  side: 'Sell' | 'Buy'
  /** `All`, `All that fit`, `20 units`, `Up to 20 units`. */
  amount: string
  /** `Max 12 🪙 each`, `Min 14 🪙 each`, `Only sell above cost`, `Any price`. */
  limit: string
}

export function tradeLineWords(line: TradeLineInput): TradeLineWords {
  const sell = line.kind === 'SELL'
  const amount = line.qty !== null ? (line.upto ? t('domain.upTo', { n: formatUnits(line.qty) }) : formatUnits(line.qty)) : t(sell ? 'domain.all' : 'domain.allThatFit')
  const limit =
    sell && line.at_profit
      ? t('domain.aboveCost')
      : line.price_limit === null
        ? t('domain.anyPrice')
        : t(sell ? 'domain.min' : 'domain.max', { price: formatUnitPrice(line.price_limit) })
  return { side: sell ? 'Sell' : 'Buy', amount, limit }
}

/**
 * ONE QUEUED ORDER, IN THE PLAYER'S WORDS — the queue row's label. The server keeps the line it
 * will run (`SELL iron ALL AT >= 12.5`, `PROVISION DAYS 5`, `SAIL Gaivota TO CAD`); the player reads
 * `Sell Iron · All · Min 13 🪙 each`, `Resupply to 5 days`, `Sail Cádiz`. A trade line is said by
 * `tradeLineWords`, so a route's stop and the order it wrote read the same. Anything else drops the
 * fleet's name and the grammar's joining words and names each port and good — what the queue did
 * before this was the one place it was said.
 */
export function queuedOrderWords(
  order: QueuedOrder,
  fleetName: string,
  portByCode: Record<string, { name: string }>,
  goodByCode: Record<string, { name: string }>,
): string {
  const tokens = order.text
    .trim()
    .split(/\s+/)
    .slice(1)
    .filter((t) => t !== fleetName)
  const verb = order.verb.toUpperCase()

  if (verb === 'SELL' || verb === 'BUY') {
    const trade = tradeOfTokens(verb, tokens)
    if (trade) {
      const w = tradeLineWords(trade.line)
      const side = t(w.side === 'Sell' ? 'domain.Sell' : 'domain.Buy')
      return [t('domain.sideGood', { side, good: goodByCode[trade.good]?.name ?? trade.good }), w.amount, w.limit].join(' · ')
    }
  }
  if (verb === 'PROVISION') {
    const mode = tokens[0]?.toUpperCase()
    const days = Number(tokens[1])
    if (mode === 'DAYS' && Number.isFinite(days)) return t('domain.toDays', { verb: verbWord(verb), days: formatVoyageDays(days, 0) })
    if (mode === 'FULL') return t('domain.toFull', { verb: verbWord(verb) })
  }

  const KEYWORDS = new Set(['TO', 'AT', 'VIA', 'ON'])
  const parts = [verbWord(order.verb)]
  for (const t of tokens) {
    if (KEYWORDS.has(t.toUpperCase())) continue
    parts.push(portByCode[t]?.name ?? goodByCode[t]?.name ?? t)
  }
  return parts.join(' ')
}

/** `<good> <n|ALL|UPTO n> [AT [op] <p>]` — the shape cmd.parse() reads for BUY and SELL (0008, and the
 *  route's writer in 0092). Null for any other shape, which is then said word by word. */
export function tradeOfTokens(verb: 'SELL' | 'BUY', tokens: string[]): { good: string; line: TradeLineInput } | null {
  const words = tokens.filter((t) => !/^(?:FOR|FROM)$/i.test(t))
  const upto = verb === 'BUY' && words[1]?.toUpperCase() === 'UPTO'
  const [good, qtyToken, ...rest] = upto ? [words[0], ...words.slice(2)] : words
  if (!good || !qtyToken) return null
  const qty = qtyToken.toUpperCase() === 'ALL' ? null : Number(qtyToken)
  if (qty !== null && !Number.isFinite(qty)) return null
  let price: number | null = null
  if (rest.length > 0) {
    if (rest[0].toUpperCase() !== 'AT') return null
    const figure = rest.slice(1).join('').replace(/^[<>]=?/, '')
    price = Number(figure)
    if (figure === '' || !Number.isFinite(price)) return null
  }
  return { good, line: { kind: verb, qty, price_limit: price, at_profit: false, ...(upto ? { upto } : {}) } }
}
