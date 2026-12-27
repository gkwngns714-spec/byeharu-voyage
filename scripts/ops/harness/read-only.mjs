#!/usr/bin/env node
// read-only.mjs — THE ONE READER of a harness SQL file, and the one judge of "this file is a read-only prod check".
//
// Two callers, one rule:
//   tests/harness.guard.spec.ts   imports the reader and holds the whole tree to it (README.md, "Two classes").
//   every *.sh that sends a file to production (`db query --linked -f`) asks it first:
//       node read-only.mjs <file.sql>     exit 0: a read-only prod check that limits its own time.  exit 3: REFUSING, with the reason.
//
// THE RULE (readOnlyVerdict). With comments gone and every string and dollar-quoted literal one word:
//   1. the FIRST statement is `begin transaction read only` (any case, any line ending, any length of header
//      comment before it) — so Postgres itself refuses a write, whatever follows;
//   2. the LAST statement is `commit` or `rollback`;
//   3. no statement holds a write verb (insert, update, delete, merge, truncate, create, alter, drop, grant,
//      revoke, copy, refresh, call, perform, execute) or `explain analyze`. A hunk `$h$ … update … $h$` is DATA
//      and is not a write; the body of a `do` block, and of an `execute` literal inside one, is CODE;
//   4. the SECOND statement, directly after the `begin`, LIMITS THE FILE'S OWN TIME:
//          set local statement_timeout = '15s';
//      at most 15 s (TIMEOUT_MAX_MS), and nothing later in the file names statement_timeout again or resets it.
//
// WHY 4 (2026-12-27 15:18 UTC): `news-ahead/rumour-hold.sql`, a pure read inside the wrapper, joined the hourly price
// record to itself three times with no window. Production wrote its sort to temporary files until the disk was
// full ("53100: could not write to file base/pgsql_tmp ... No space left on device"). No job failed and nothing
// restarted, but a full disk stops the game. "Read only" says a check cannot change production; it does not say
// it cannot hurt it. A statement cut at 15 s cannot run long enough to do that. `set local` is not a write: it
// lasts for the transaction and a read-only transaction allows it.
//
// Until 2026-11-12 the shell scripts looked for the words in the file's first 40 or 400 BYTES. `combat-log/after.sql`
// opens with a 700-byte header comment, so the 30-minute after-check of 0353 refused its own check on prod. A byte
// count is not the rule; the first statement is.
//
// Not judged here: volatility (does the file call a function the chain does not declare stable or immutable).
// That needs the whole migration chain; the spec reads it, and `volatility.sql` asks production.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const LIT = ' LIT '

/** `top`: the file's top-level text — comments gone, every literal AND every dollar-quoted body one word, so
 *  splitting on ';' gives the top-level statements. `code`: as `top`, but a `do` body and an `execute` literal
 *  inside one are inlined (their own literals stripped, recursively), because that is where a scene writes.
 *  `lits`: the text of each top-level '…' literal, in the order they stand (the timeout's value is read from it). */
export function tokenize(text) {
  let top = ''
  let code = ''
  const lits = []
  let i = 0
  let lastWord = ''
  const n = text.length
  const word = /[A-Za-z_][A-Za-z0-9_]*/y
  while (i < n) {
    const c = text[i]
    const c2 = text[i + 1]
    if (c === '-' && c2 === '-') {
      const e = text.indexOf('\n', i)
      i = e < 0 ? n : e
      continue
    }
    if (c === '/' && c2 === '*') {
      let depth = 1
      i += 2
      while (i < n && depth > 0) {
        if (text[i] === '/' && text[i + 1] === '*') {
          depth++
          i += 2
        } else if (text[i] === '*' && text[i + 1] === '/') {
          depth--
          i += 2
        } else i++
      }
      top += ' '
      code += ' '
      continue
    }
    if (c === "'") {
      let j = i + 1
      while (j < n) {
        if (text[j] === "'") {
          if (text[j + 1] === "'") {
            j += 2
            continue
          }
          break
        }
        j++
      }
      top += LIT
      code += LIT
      lits.push(text.slice(i + 1, j).replaceAll("''", "'"))
      i = j + 1
      continue
    }
    if (c === '"') {
      const j = text.indexOf('"', i + 1)
      const e = j < 0 ? n : j + 1
      top += text.slice(i, e)
      code += text.slice(i, e)
      i = e
      continue
    }
    if (c === '$') {
      const m = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(text.slice(i, i + 64))
      if (m) {
        const tag = m[0]
        const close = text.indexOf(tag, i + tag.length)
        const body = text.slice(i + tag.length, close < 0 ? n : close)
        top += LIT
        if (lastWord === 'do' || lastWord === 'execute') code += ' ; ' + tokenize(body).code + ' ; '
        else code += LIT
        i = close < 0 ? n : close + tag.length
        continue
      }
    }
    word.lastIndex = i
    const w = word.exec(text)
    if (w) {
      lastWord = w[0].toLowerCase()
      top += w[0]
      code += w[0]
      i += w[0].length
      continue
    }
    top += c
    code += c
    i++
  }
  return { top, code, lits }
}

/** The top-level statements of a tokenised file: lower case, one space between words, no empty ones. */
export const statements = (top) =>
  top
    .split(';')
    .map((s) => s.replace(/\s+/g, ' ').trim().toLowerCase())
    .filter((s) => s !== '')

/** The statements a read-only transaction refuses, plus the PL/pgSQL verbs that run anything. */
const WRITE =
  /\b(insert|update|delete|merge|truncate|create|alter|drop|grant|revoke|copy|refresh|call|perform|execute)\b/gi
const EXPLAIN_ANALYZE = /\bexplain\s*(?:\([^)]*\banalyze\b[^)]*\)|analyze\b)/i
const GAME_CALL = /\b(public|voyage|cmd|world)\.([a-z_][a-z0-9_]*)\s*\(/gi

export const writesIn = (code) => {
  const found = new Set()
  for (const m of code.matchAll(WRITE)) found.add(m[1].toLowerCase())
  if (EXPLAIN_ANALYZE.test(code)) found.add('explain analyze')
  return [...found].sort()
}

export const gameCallsIn = (code) => {
  const found = new Set()
  for (const m of code.matchAll(GAME_CALL)) found.add(`${m[1]}.${m[2]}`.toLowerCase())
  return [...found].sort()
}

export const isReadOnlyTransaction = (stmts) =>
  stmts.length >= 2 &&
  /^(?:begin|start) (?:transaction |work )?read only$/.test(stmts[0]) &&
  /^(?:commit|rollback)$/.test(stmts[stmts.length - 1])

/** The most a prod check may give one of its statements, and the line every prod check carries after its `begin`. */
export const TIMEOUT_MAX_MS = 15_000
export const TIMEOUT_LINE = "set local statement_timeout = '15s';"

/** Milliseconds of a statement_timeout value as Postgres reads it (a bare number is milliseconds); null if it is not one. */
export function timeoutMs(value) {
  const m = /^(\d+(?:\.\d+)?)\s*(us|ms|s|min|h|d)?$/.exec(String(value).trim().toLowerCase())
  if (!m) return null
  return Number(m[1]) * { us: 0.001, ms: 1, s: 1000, min: 60_000, h: 3_600_000, d: 86_400_000 }[m[2] ?? 'ms']
}

/** RULE 4: why this file does not limit its own time, or '' when it does. `tokens` is tokenize()'s answer for a file
 *  whose first statement is the read-only `begin` (which holds no literal, so the first literal is the timeout's). */
export function timeoutFault(tokens) {
  const stmts = statements(tokens.top)
  const want = `the statement directly after "begin transaction read only" must be "${TIMEOUT_LINE}" (at most ${TIMEOUT_MAX_MS / 1000} s; a read with no limit filled production's disk on 2026-12-27)`
  const m = /^set local statement_timeout (?:=|to) (.+)$/.exec(stmts[1] ?? '')
  if (!m) return `it does not limit its own time: its second statement is "${(stmts[1] ?? '').slice(0, 60)}"; ${want}`
  const ms = timeoutMs(m[1] === 'lit' ? (tokens.lits[0] ?? '') : m[1])
  if (ms === null || !(ms > 0)) return `it does not limit its own time: its statement_timeout is not a time above zero; ${want}`
  if (ms > TIMEOUT_MAX_MS) return `it gives itself ${ms / 1000} s: ${want}`
  if ((tokens.code.match(/\bstatement_timeout\b/gi) ?? []).length !== 1 || tokens.lits.some((l) => /statement_timeout/i.test(l)) || /\breset\s+all\b/i.test(tokens.code))
    return `it sets or resets statement_timeout a second time: ${want}, and nothing after it may move it`
  return ''
}

/** THE RULE, for a file about to be sent to production. `text` is the file as read from disk (CRLF or LF). */
export function readOnlyVerdict(text) {
  const tokens = tokenize(text.replaceAll('\r', ''))
  const { top, code } = tokens
  const stmts = statements(top)
  if (!isReadOnlyTransaction(stmts))
    return {
      ok: false,
      reason: `its first statement is "${(stmts[0] ?? '').slice(0, 60)}" and its last "${(stmts[stmts.length - 1] ?? '').slice(0, 40)}"; a prod check opens with "begin transaction read only" and closes with "commit" or "rollback"`,
    }
  const writes = writesIn(code)
  if (writes.length > 0) return { ok: false, reason: `it writes: ${writes.join(', ')}` }
  const fault = timeoutFault(tokens)
  if (fault !== '') return { ok: false, reason: fault }
  return { ok: true, reason: '' }
}

// The command line: node read-only.mjs <file.sql>
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2]
  if (!file || process.argv.length !== 3) {
    console.error('usage: node read-only.mjs <file.sql>')
    process.exit(64)
  }
  let text
  try {
    text = readFileSync(file, 'utf8')
  } catch (e) {
    console.log(`REFUSING: ${file} could not be read (${e.code ?? e.message})`)
    process.exit(3)
  }
  const v = readOnlyVerdict(text)
  if (!v.ok) {
    console.log(`REFUSING: ${file} is not a read-only prod check: ${v.reason}`)
    process.exit(3)
  }
}
