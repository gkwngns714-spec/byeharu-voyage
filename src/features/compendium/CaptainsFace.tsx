import { Fragment, useMemo, useState, type ReactNode } from 'react'
import {
  ALL,
  Desk,
  DeskRows,
  Facts,
  FactsLine,
  FilterBar,
  Figure,
  FigurePair,
  Hairline,
  Hint,
  Note,
  PageSplit,
  PaperFold,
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
import { usePaperOpen } from './paperOpen'
import { useLocale, useT, t as tNow } from '../../lib/i18n'

// THE CAPTAINS FACE — every captain in the world, signed or not, ON THE PAGE (renewal 2026-12-03: the desk, her portrait leads the
// row and her paper). MAIN | SIDE: MAIN is the list — a row a captain, the three filters one line of pickers in its header, the
// search on its title line; the SIDE holds the roster's shape AS GRAPHICS — how many captains of each grade and of each role stand
// among the rows the filters leave, as ranked bars. Each captain is found in an Inn and hired there (PORT's Inn); nothing here hires
// anyone. A press on a row unfolds her paper under it and moves nothing above or beside it.
//
// GRADE, JOB AND VALUE ON THE ROW, AND NOTHING ELSE (docs/UI_DIRECTION.md §6). A bonus nothing
// reads is still shown — hiding it would sell a bonus that does nothing — but as a MUTED row,
// with the reason on her paper rather than as a line of fine print printed a hundred times down the
// face. The traits, the languages, the blurb, the wage, the port and the flag are her paper's.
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
  const paper = usePaperOpen()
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
      <DeskRows icon="captain" title={t('codex.captains')} data-testid="codex-list">
        {answered ? (
          <Note tone="warning" className="my-1">{t('codex.captainsFailed')}</Note>
        ) : (
          <div className="space-y-2 py-1">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        )}
      </DeskRows>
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
          <DeskRows
            icon="captain"
            title={t('codex.captains')}
            count={formatInt(rows.length)}
            trailing={search}
            controls={picks.length > 0 ? <FilterBar compact data-testid="captain-filters" picks={picks} /> : undefined}
            data-testid="codex-list"
          >
            {rows.length === 0 ? (
              <NoAnswer />
            ) : (
              rows.map((o) => (
                // THE ROW is a captain as the Inn prints her. SIGNED is a fact about the world, not an offer: whose
                // company holds her is read from the roster and only read; a bonus nothing reads is MUTED.
                <Fragment key={o.code}>
                  <Row
                    mark={<CaptainPortrait captain={o} />}
                    label={o.name}
                    value={<Figure value={`+${formatPctPoints(o.bonus_pct)}`} tone={o.takes_effect ? 'success' : 'faint'} />}
                    tone={o.takes_effect ? 'default' : 'muted'}
                    chevron
                    folds={paper.isOpen(o.code)}
                    hairline={false}
                    onClick={() => paper.press(o.code)}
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
                        .map((part, i) => (
                          <span key={i}>{part}</span>
                        ))}
                    </FactsLine>
                  </Row>
                  {paper.isOpen(o.code) && <CaptainPaper captain={o} onClose={paper.close} />}
                </Fragment>
              ))
            )}
          </DeskRows>
        }
        side={
          <>
            <Desk icon="laurel" title={t('codex.byGrade')} data-testid="codex-captains-grades">
              <RankBars rules={false} format={formatInt} empty={t('codex.noMatches')} rows={grades} />
            </Desk>
            <Desk icon="crew" title={t('codex.byRole')} data-testid="codex-captains-roles">
              <RankBars rules={false} format={formatInt} empty={t('codex.noMatches')} rows={roles} />
            </Desk>
          </>
        }
      />
    </>
  )
}

/** A CAPTAIN, ON HER PAPER: her large portrait, her name, her bonus, and what the Inn's card says of her. */
function CaptainPaper({ captain, onClose }: { captain: Officer; onClose: () => void }) {
  const t = useT()
  const locale = useLocale()
  const portByCode = useWorld((s) => s.portByCode)
  const nationByCode = useWorld((s) => s.nationByCode)
  return (
    <PaperFold
      name={captain.name}
      lead={<CaptainPortrait captain={captain} size={64} />}
      trailing={<FigurePair label={captain.job_word ? <Facts items={[jobWord(captain.job_word), roleWord(captain)]} /> : captain.specialty.toLowerCase()} value={`+${formatPctPoints(captain.bonus_pct)}`} tone={captain.takes_effect ? 'success' : 'faint'} size="figure" align="end" />}
      onClose={onClose}
      data-testid="officer-tray"
    >
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        {captain.grade && <FigurePair label={t('codex.grade')} value={captain.grade} size="figure" data-testid="captain-grade" />}
        <FigurePair label={t('codex.wage')} value={formatInt(captain.wage)} unit={t('codex.perVoyage', { coin: COIN })} size="figure" className="col-span-2" />
        <FigurePair label={t('codex.port')} value={captain.port === null ? t('codex.noneFixed') : portNameOf(portByCode, captain.port)} className="col-span-2 sm:col-span-1" />
        {captain.nation !== null && <FigurePair label={t('codex.nation')} value={nationNameOf(nationByCode, captain.nation)} className="col-span-2 sm:col-span-1" />}
        {captain.hired && <FigurePair label={t('codex.workingFor')} value={captain.fleet ?? t('codex.nobody')} tone="accent" className="col-span-2 sm:col-span-1" />}
      </div>
      {(captain.traits ?? []).length > 0 && <Hairline />}
      {/* A TRAIT IS ITS NAME ON LINE 1 AND ITS SENTENCE ON LINE 2: the sentence is a clause or two of prose and wraps under its name;
          the served `in_use` still colours it. */}
      {(captain.traits ?? []).map((tr) => (
        <div key={tr.code} className={tr.in_use ? 'text-ink' : 'text-ink-muted'} data-testid={`captain-trait-${tr.code}`}>
          <span className="block text-t-label font-semibold">{jobWord(tr.word)}</span>
          <span className={`block text-t-body ${tr.in_use ? 'text-success' : ''}`}>{traitLines(tr.lines)}</span>
          {traitIdle(tr.note) && <Hint>{traitIdle(tr.note)}</Hint>}
        </div>
      ))}
      {speaksWords(captain) && (
        <span className="text-t-label text-ink-muted" data-testid="captain-speaks">
          {speaksWords(captain)}
        </span>
      )}
      {/* her bio is the server's English prose: on a Korean glass it is not printed (2026-11-23 play-test) */}
      {locale === 'en' && <p className="text-t-label text-ink-muted">{captain.blurb}</p>}
      {!captain.takes_effect && <Note tone="neutral">{t('codex.noEffect')}</Note>}
    </PaperFold>
  )
}
