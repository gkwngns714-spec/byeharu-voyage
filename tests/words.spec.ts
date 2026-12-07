// ═══════════════════════════════════════════════════════════════════════════════════════════════
// WORDS — the vocabulary law (docs/WORDS.md), made to FAIL rather than to be noticed
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, 2026-08-22: *"common words — stores? t? kn? what are these"*. The owner, 2026-09-13,
// on `54.3 days stores · 9 t free`: *"wtf is this? the wording is too old fashioned. 9t free? 9t
// free out of what?"* — and *"find similar crappy wordings, and make them new"*. Said twice, so it
// is a law with teeth: every player-facing string literal in the client is read here, and one of
// the NEVER words in it fails the suite.
//
// WHAT COUNTS AS PLAYER-FACING. A string literal that contains an uppercase letter or a space.
// That is deliberately crude and deliberately wide: it catches `label="Stores"`, `'Her hold is
// empty.'` and `` `${n} t free` ``, and it skips identifiers (`'stores'`, `'quay-stores'`,
// `data-testid` values, CSS classes without spaces are still caught — see the allow list). A
// literal the rule catches wrongly is added to ALLOW with its reason, never to the banned list's
// exceptions.
//
// PURE SPEC. No `page` fixture; Playwright runs it as a plain Node process.

import { test, expect } from '@playwright/test'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(process.cwd())
const SRC = path.join(ROOT, 'src')
// lib/i18n/dict holds nearly all player text since the i18n move, and was not swept until 2026-11-03 ("water {water} t" shipped in two dicts).
const SWEPT = ['features', 'app', 'components/ui', 'components/goods', 'domain', 'lib/format', 'lib/i18n/dict', 'live', 'store'].map((d) =>
  path.join(SRC, d),
)

/** The NEVER column of docs/WORDS.md, as word-boundary patterns. */
const BANNED: { word: RegExp; say: string; except?: RegExp }[] = [
  { word: /\btuns?\b/i, say: 'tons' },
  { word: /\bstores\b/i, say: 'supplies' },
  { word: /\bprovision(?:ed|s|ing)?\b/i, say: 'resupply' },
  { word: /\balongside\b/i, say: 'docked / in port' },
  { word: /\bquay\b/i, say: 'market / here / port' },
  { word: /\bshed\b/i, say: 'storage' },
  { word: /\b(?:the|your|a|this) house\b/i, say: 'you / your company' },
  { word: /\bsign(?:ed)? on\b/i, say: 'hire' },
  { word: /\bmend(?:ed|s|ing)?\b/i, say: 'repair' },
  { word: /\blay (?:her|it) down\b/i, say: 'build ship' },
  { word: /\bthe roads\b/i, say: 'anchorage' },
  { word: /\bher hold\b/i, say: 'cargo' },
  { word: /\baboard\b/i, say: 'on board' },
  { word: /\bhands\b/i, say: 'crew' },
  { word: /\bberths?\b/i, say: 'crew slots' },
  { word: /\d\s?t\b(?!-)/, say: 'N tons' },
  { word: /\d\s?nm\b/, say: 'N miles' },
  { word: /\d\s?kn\b/, say: 'N knots' },
  { word: /\bd\.\/t\b/, say: 'd. per ton' },
  // 2026-09-13, owner rows 86 and 87: *"there is warehourse and there is store. unify."* and
  // *"wtf is shipyard and hull (worst ship)? use easy words."* ONE word for the building and the
  // tab — Storage — and the repair face names the ACT and the DAMAGE, not the building and the hull.
  { word: /\bwarehouses?\b/i, say: 'storage' },
  { word: /\bshipyard\b/i, say: 'Repair (the face) / build yard (the building that builds)' },
  { word: /\bhull \(worst ship\)/i, say: 'Damage' },
  // 2026-09-18, owner row 100: *"haggle is a weird word. bargain? or something like this, more
  // user friendly word please"* — the row, the button and the receipt line all say Bargain.
  { word: /\bhaggl(?:e|ed|es|ing)\b/i, say: 'Bargain' },
  // 2026-09-18, owner row 102: *"the currency is ... i don't like it. d. lets change it, to a
  // coin"* — money carries the COIN mark from src/lib/format, never the letter.
  { word: /\d\s?d\.(?=\s|$)/, say: 'N 🪙 (formatDucats / COIN)' },
  { word: /\bd\. (?:each|per)\b/, say: '🪙 each / 🪙 per … (COIN)' },
  // 2026-09-14, owner row 76 slice 4 (docs/QUAY_LEDGER.md §3 F): the reference's 의뢰 board is
  // REQUESTS on the tab and a REQUEST in a sentence; `contract` is the wire's word
  // (`trade_contracts`, `world.contracts`) and never the player's. 0483: a COURIER CONTRACT (carry goods A to B for a reward against a
  // collateral; docs/design/roadmap-2026-11-23.md slice 14, "Post a contract") is a different thing and is called a contract: its few
  // words are named here, so a port's ask still never reads "contract".
  { word: /\bcontracts?\b/i, say: 'request(s)', except: /^(?:Post a contract|Your contracts|Contracts|Contract reward|Contract return)$/ },
  // 2026-09-30, owner row 106 (docs/TRADE_ROUTES.md §7, decision D6): the loop of ports a fleet sails
  // by itself is a ROUTE, one turn of it a LAP; not running by choice is PAUSED, halted by a refusal
  // is STOPPED. The wire says `standing_route`; the player never reads it.
  { word: /\btrade routes?\b/i, say: 'Route' },
  { word: /\bstanding routes?\b/i, say: 'Route' },
  { word: /\bcircuits?\b/i, say: 'Route / Lap' },
  { word: /\btemplates?\b/i, say: 'Route' },
  { word: /\bcycles?\b/i, say: 'Lap' },
  { word: /\bsuspended\b/i, say: 'Paused' },
  { word: /\bcooldown\b/i, say: 'Next lap 14:32' },
  // 2026-10-08, owner rows 109-111 (docs/NPC_TRADERS.md §8.6): the companies the world keeps are
  // MERCHANTS — a merchant company, a merchant fleet. `npc` is the wire's word and never the player's.
  { word: /\bNPCs?\b/, say: 'merchant' },
  { word: /\bbots?\b/i, say: 'merchant' },
  { word: /\bAI traders?\b/i, say: 'merchant' },
  // 2026-10-19, 0213: the refound is retired; a merchant's cargo is INSURED and the insurance PAYS.
  { word: /\bbailed out\b/i, say: 'insurance paid' },
  { word: /\brefound(?:ed|s)?\b/i, say: 'insurance paid' },
  { word: /\bunderwriters?\b/i, say: 'Insurance / the city' },
  { word: /\bdeductible\b/i, say: 'the share you carry' },
  { word: /\bfatigue\b/i, say: 'Next lap 14:32' },
  { word: /\bat profit\b/i, say: 'Only sell above cost' },
  // 2026-10-18, docs/SKILLS_AND_CAPTAINS.md K9: the people you hire are CAPTAINS (K4–K8); `officer` is the
  // wire's word (`public.officers`, `cmd.hire_officer`) and never the player's.
  { word: /\bofficers?\b/i, say: 'captain(s)' },
]

/** Literals the crude rule catches that are NOT player text, each with its reason. */
const ALLOW: RegExp[] = [
  /^[A-Z][A-Z0-9_]+$/, // a server verb or code: `'PROVISION'`, `'E_HOLD_FULL'`
  /^[A-Z][A-Z_ ]+ /, // a composed ORDER LINE for the server: `` `STORE ${g} ALL` ``
  /^(?:SAIL|BUY|SELL|PROVISION|HIRE|MAKE|BUILD|STORE|TAKE|REPAIR|FIT|UNFIT)\b/, // ditto, lowercase args
  /^[\w-]+(?: [\w-]+)*:?\s*$/i, // (kept loose) a bare identifier list — no punctuation, no sentence
]

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const full = path.join(d, name)
      if (statSync(full).isDirectory()) walk(full)
      else if (/\.tsx?$/.test(name) && !/\.spec\.tsx?$/.test(name)) out.push(full)
    }
  }
  walk(dir)
  return out
}

/** Strip block and line comments so the header prose (which QUOTES the banned words) is not read. */
function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
}

/** Every string literal — '…', "…", `…` (with `${}` holes read as a figure) — and JSX text between tags.
 *  A hole reads as `0`, not as a blank: `` `${formatInt(n)} nm` `` is the shape every unit abbreviation
 *  actually ships in, and a blanked hole left no digit for `\d\s?nm\b` to see (2026-10-19: "nm" after a
 *  hole on three faces, every one past this spec). */
function literals(src: string): string[] {
  const out: string[] = []
  const code = stripComments(src)
  for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) {
    const raw = m[1] ?? m[2] ?? m[3] ?? ''
    // a dict string's `{name}` placeholder is a hole too (`'water {water} t'` is a figure and a unit)
    out.push(raw.replace(/\$\{[^}]*\}/g, '0').replace(/\{[A-Za-z_][A-Za-z0-9_]*\}/g, '0'))
  }
  // JSX text only: one line, no code characters — `=> (` and `) : (` between `>` and `<` are code.
  for (const m of code.matchAll(/>([^<>{}=();\n]*[A-Za-z]{2,}[^<>{}=();\n]*)</g)) out.push(m[1].trim())
  return out.filter((t) => /[A-Z]|\s/.test(t))
}

test('no banned word in player-facing text — docs/WORDS.md', () => {
  const hits: string[] = []
  for (const dir of SWEPT) {
    for (const file of sourceFiles(dir)) {
      const rel = path.relative(ROOT, file).split(path.sep).join('/')
      // The gallery is the design system's own showroom, not a screen a player reaches.
      if (rel.includes('/gallery/')) continue
      for (const lit of literals(readFileSync(file, 'utf8'))) {
        // every value in a dict is player text, so the code-literal allowances (identifiers, server verbs) do not apply there
        if (!rel.includes('/i18n/dict/') && ALLOW.some((a) => a.test(lit))) continue
        for (const { word, say, except } of BANNED) {
          if (word.test(lit) && !except?.test(lit)) hits.push(`${rel}: "${lit.slice(0, 80)}" — say "${say}"`)
        }
      }
    }
  }
  expect(hits, `banned words in player text:\n${hits.join('\n')}`).toEqual([])
})

// ONE WORD PER THING (owner row 406, Leg 6, 2026-12-07; docs/WORDS.md "Hold", "Job", "History"): the room for goods is the Hold,
// the record of what happened is History. Read in the dictionaries alone (every value there is player text); a fight's own "Log"
// and the world's "Money log" are other things and keep their words.
const ONE_WORD: { word: RegExp; say: string }[] = [
  { word: /\bcargo space\b/i, say: 'Hold' },
  { word: /\bledger\b/i, say: 'History' },
  { word: /\b(?:money|market|city) records?\b/i, say: 'Money / Market / City history' },
  { word: /^Records$/, say: 'History' },
  { word: /^Work$/, say: 'Job' },
]

test('one word per thing in the dictionaries: Hold, History, Job (docs/WORDS.md)', () => {
  const hits: string[] = []
  for (const file of sourceFiles(path.join(SRC, 'lib/i18n/dict'))) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/')
    for (const lit of literals(readFileSync(file, 'utf8'))) {
      for (const { word, say } of ONE_WORD) if (word.test(lit)) hits.push(`${rel}: "${lit.slice(0, 80)}" — say "${say}"`)
    }
  }
  expect(hits, `stray synonyms in player text:\n${hits.join('\n')}`).toEqual([])
})
