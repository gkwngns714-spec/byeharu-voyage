import { Fragment, useMemo, useState, type ReactNode } from 'react'
import {
  ALL,
  Card,
  Facts,
  FactsLine,
  FilterBar,
  Figure,
  FigurePair,
  Hint,
  ListPanel,
  Note,
  PageSplit,
  RankBars,
  Row,
  Skeleton,
  type RankRow,
} from '../../components/ui'
import { COIN, formatInt, formatPctPoints } from '../../lib/format'
import type { Officer } from '../../lib/rpc'
import { fold, foldedMatch } from '../../lib/text'
import { nationNameOf, portNameOf, useWorld } from '../../live/worldStore'
import { jobWord, roleKeyWord, roleOf, roleRank, roleWord, speaksWords, traitIdle, traitLines } from '../../live/captainWords'
import { CaptainPortrait } from '../../live/captainLook'
import { optionsOf } from './codexFilters'
import { NoAnswer } from './NoAnswer'
import { CodexFold, FoldFigures } from './CodexFold'
import { foldRow, useCodexFold } from './useCodexFold'
import { useLocale, useT, t as tNow } from '../../lib/i18n'

// THE CAPTAINS FACE — every captain in the world, signed or not, ON THE PAGE (2026-11-02, owner row 267; the pattern is
// Stats', docs/dev-log/2026-11-02-stats-design.md). MAIN | SIDE: MAIN is ONE list card — a row a captain, the three filters one
// line of pickers in its header, the search on its title line, the rows in as many columns as the main holds; the SIDE is the
// tray's column and holds the roster's shape AS GRAPHICS — how many captains of each grade and of each role stand among the
// rows the filters leave, as ranked bars. Each captain is found in an Inn and hired there (PORT's Inn); nothing here hires
// anyone. A press on a row opens her card in place, a fold under her line (useCodexFold.ts; the renewal of 2026-12-03: no tray).
//
// GRADE, JOB AND VALUE ON THE ROW, AND NOTHING ELSE (docs/UI_DIRECTION.md §6). A bonus nothing
// reads is still shown — hiding it would sell a bonus that does nothing — but as a MUTED row,
// with the reason in the tray rather than as a line of fine print printed a hundred times down the
// face. The traits, the languages, the blurb, the wage, the port and the flag are her fold's.
//
// THE CARD IS THE SERVER'S (0156, K4): grade, job, focus, the traits she knows with their lines,
// and the "Speaks …" sentence come from world.captain_card through world.officers. The three
// filters — Grade, Role, Job — are pickers of the values the SERVED captains carry, plus "All":
// nothing is offered that no captain has, and every label is a served word. The two boards count the
// served grade and the role (the served focus, with combat as its two ranges: captainWords `roleOf`, owner row 66);
// counting is presentation, not authorship.

type Filters = { grade: string; focus: string; job: string }
const NO_FILTER: Filters = { grade: ALL, focus: ALL, job: ALL }
const EMPTY: readonly Officer[] = []

const gradeOrd = (officers: readonly Officer[], grade: string) => officers.find((o) => o.grade === grade)?.grade_ord ?? 0

/** How many of the rows carry each value of a key, best first by `order`, as ranked bars' rows. */
function countBy(rows: readonly Officer[], key: (o: Officer) => string | undefined, label: (o: Officer) => string | undefined, order: (a: string, b: string) => number): RankRow[] {
  const counts = new Map<string, { n: number; first: Officer }>()
  for (const o of rows) {
    const v = key(o)
    if (v === undefined) continue
    const got = counts.get(v)
    if (got) got.n++
    else counts.set(v, { n: 1, first: o })
  }
  return [...counts.entries()]
    .sort(([a], [b]) => order(a, b))
    .map(([v, { n, first }]) => ({ id: v, label: label(first) ?? v, value: n }))
}

export function CaptainsFace({ query, search, answered }: { query: string; search: ReactNode; answered: boolean }) {
  const t = useT()
  const roster = useWorld((s) => s.officers)
  const portByCode = useWorld((s) => s.portByCode)
  const nationByCode = useWorld((s) => s.nationByCode)
  const officers = roster?.officers ?? null
  const all = officers ?? EMPTY
  const opened = useCodexFold()
  const [filters, setFilters] = useState<Filters>(NO_FILTER)

  // best first, by the served ladder (`grade_ord`): a grade above S costs the server a row, not this file a letter
  const byGrade = useMemo(() => (a: string, b: string) => gradeOrd(all, b) - gradeOrd(all, a), [all])
  const facets = useMemo(
    () => ({
      grade: optionsOf(tNow('codex.grade'), all, (o) => o.grade, (v) => v, byGrade),
      // THE ROLE IS THE ROSTER'S (captainWords `roleOf`, owner row 66): combat stands as its two ranges, in the roster's order
      focus: optionsOf(tNow('codex.role'), all, (o) => roleOf(o), (v) => roleKeyWord(v), (a, b) => roleRank(a) - roleRank(b)),
      job: optionsOf(tNow('codex.job'), all, (o) => o.job, (_v, o) => jobWord(o.job_word) ?? o.job_word),
    }),
    [all, byGrade],
  )

  const rows = useMemo(() => {
    const needle = fold(query.trim())
    return all.filter(
      (o) =>
        foldedMatch(
          needle,
          o.name,
          o.job_word ?? o.specialty,
          o.port === null ? null : portNameOf(portByCode, o.port),
          o.nation === null ? null : nationNameOf(nationByCode, o.nation),
          ...(o.languages ?? []),
        ) &&
        (filters.grade === ALL || o.grade === filters.grade) &&
        (filters.focus === ALL || roleOf(o) === filters.focus) &&
        (filters.job === ALL || o.job === filters.job),
    )
  }, [all, query, filters, portByCode, nationByCode])

  // THE TWO BOARDS: the rows on the face by grade (best first) and by role (the biggest count first)
  const grades = useMemo(() => countBy(rows, (o) => o.grade, (o) => o.grade, byGrade), [rows, byGrade])
  const roles = useMemo(() => {
    const counted = countBy(rows, (o) => roleOf(o) ?? undefined, (o) => roleWord(o) ?? undefined, (a, b) => a.localeCompare(b))
    return counted.sort((a, b) => b.value - a.value || String(a.label).localeCompare(String(b.label)))
  }, [rows])

  if (officers === null) {
    return (
      <ListPanel look="card" title={t('codex.captains')} data-testid="codex-list">
        {answered ? (
          <Note tone="warning" className="my-1">{t('codex.captainsFailed')}</Note>
        ) : (
          <div className="space-y-2 py-1">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        )}
      </ListPanel>
    )
  }

  const picks = (['grade', 'focus', 'job'] as const)
    .filter((k) => facets[k].length > 2)
    .map((k) => ({
      id: k,
      label: t(({ grade: 'codex.grade', focus: 'codex.role', job: 'codex.job' } as const)[k]),
      options: facets[k],
      value: filters[k],
      onChange: (v: string) => setFilters((f) => ({ ...f, [k]: v })),
    }))

  return (
    <>
      <PageSplit
        data-testid="codex-captains"
        // no `sideFirst`: on a phone the boards stand AFTER the list — the Codex's purpose is the list, and its first rows are on the first glass
        main={
          <ListPanel
            look="card"
            columns="fit"
            title={t('codex.captains')}
            count={formatInt(rows.length)}
            trailing={search}
            controls={picks.length > 0 ? <FilterBar compact data-testid="captain-filters" picks={picks} /> : undefined}
            data-testid="codex-list"
          >
            {rows.length === 0 ? (
              <NoAnswer />
            ) : (
              rows.map((o, i) => (
                // THE ROW is a captain as the Inn prints her. SIGNED is a fact about the world, not an offer: whose
                // company holds her is read from the roster and only read; a bonus nothing reads is MUTED.
                <Fragment key={o.code}>
                  <Row
                    mark={<CaptainPortrait captain={o} />}
                    label={o.name}
                    value={<Figure value={`+${formatPctPoints(o.bonus_pct)}`} tone={o.takes_effect ? 'success' : 'faint'} />}
                    tone={o.takes_effect ? 'default' : 'muted'}
                    hairline={false}
                    {...foldRow(opened.press(o.code))}
                    data-testid="officer-tile"
                  >
                    <FactsLine>
                      {[
                        o.grade ?? null,
                        jobWord(o.job_word) ?? o.specialty.toLowerCase(),
                        o.hired ? t('ui.signed') : null,
                        o.level != null ? t('ui.level', { n: o.level }) : null,
                        o.port ? portNameOf(portByCode, o.port) : null,
                      ]
                        .filter(Boolean)
                        .map((part, k) => (
                          <span key={k}>{part}</span>
                        ))}
                    </FactsLine>
                  </Row>
                  {opened.after(i, rows.length, (k) => rows[k].code) && <CaptainFold officer={rows.find((r) => r.code === opened.open)!} onClose={opened.close} />}
                </Fragment>
              ))
            )}
          </ListPanel>
        }
        side={
          <>
            <Card title={t('codex.byGrade')} data-testid="codex-captains-grades">
              <RankBars rules={false} format={formatInt} empty={t('codex.noMatches')} rows={grades} />
            </Card>
            <Card title={t('codex.byRole')} data-testid="codex-captains-roles">
              <RankBars rules={false} format={formatInt} empty={t('codex.noMatches')} rows={roles} />
            </Card>
          </>
        }
      />

    </>
  )
}

/** HER FOLD: her grade, her job and its bonus, her wage, her port and flag as figures; then each trait she knows, its name over its
 *  lines (the served `in_use` colours it), the tongues she speaks, and her bio (the server's English prose: not on a Korean glass). */
function CaptainFold({ officer: o, onClose }: { officer: Officer; onClose: () => void }) {
  const t = useT()
  const locale = useLocale()
  const portByCode = useWorld((s) => s.portByCode)
  const nationByCode = useWorld((s) => s.nationByCode)
  return (
    <CodexFold title={o.name} onClose={onClose} data-testid="officer-tray">
      <FoldFigures>
        {o.grade && <FigurePair label={t('codex.grade')} value={o.grade} data-testid="captain-grade" />}
        <FigurePair
          label={o.job_word ? <Facts items={[jobWord(o.job_word), roleWord(o)]} /> : o.specialty.toLowerCase()}
          value={`+${formatPctPoints(o.bonus_pct)}`}
          tone={o.takes_effect ? 'success' : 'faint'}
        />
        {/* "signs for" is the server's own phrase (0015's refusal says it word for word) */}
        <FigurePair label={t('codex.wage')} value={formatInt(o.wage)} unit={t('codex.perVoyage', { coin: COIN })} />
        <FigurePair label={t('codex.port')} value={o.port === null ? t('codex.noneFixed') : portNameOf(portByCode, o.port)} tone={o.port === null ? 'muted' : 'ink'} />
        {o.nation !== null && <FigurePair label={t('codex.nation')} value={nationNameOf(nationByCode, o.nation)} />}
        {o.hired && <FigurePair label={t('codex.workingFor')} value={o.fleet ?? t('codex.nobody')} tone="accent" />}
      </FoldFigures>
      {/* A TRAIT IS ITS NAME ON LINE 1 AND ITS LINES ON LINE 2 (2026-11-02): as a value its sentence shoved the fold sideways at 390 */}
      {(o.traits ?? []).length > 0 && (
        <div className="mt-3 border-t border-hairline pt-1">
          {(o.traits ?? []).map((tr) => (
            <Row key={tr.code} label={jobWord(tr.word)} tone={tr.in_use ? 'default' : 'muted'} hairline={false} data-testid={`captain-trait-${tr.code}`}>
              <span className={`block text-t-body ${tr.in_use ? 'text-success' : ''}`}>{traitLines(tr.lines)}</span>
              {traitIdle(tr.note) && <Hint>{traitIdle(tr.note)}</Hint>}
            </Row>
          ))}
        </div>
      )}
      {speaksWords(o) && <Row label={speaksWords(o)} tone="muted" hairline={false} data-testid="captain-speaks" />}
      {locale === 'en' && <p className="pt-2 text-t-label text-ink-muted">{o.blurb}</p>}
      {!o.takes_effect && (
        <Note tone="neutral" className="mt-2">
          {t('codex.noEffect')}
        </Note>
      )}
    </CodexFold>
  )
}
