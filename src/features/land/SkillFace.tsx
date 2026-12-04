import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Bar, Button, Crate, FigurePair, FOLD, FoldMark, Hairline, Note, Paper, useBackLayer, useWide } from '../../components/ui'
import { formatInt } from '../../lib/format'
import { translate, useLocale, useT } from '../../lib/i18n'
import { cmdLandSend, type LandJob, type LandView, type Refusal } from '../../lib/rpc'
import { levelFill, levelName } from '../../live/levelWords'
import { portNameOf, useWorld } from '../../live/worldStore'
import { inputsWord, regionWord, spanWord, useGoodName } from './landWords'

type Lit = Extract<LandView, { company: true }>

// ONE FACE A SKILL (renewal slice 2; the land's rules: docs/design/land-2026-11.md 4.2). Every figure is world.land's.
//
//   THE LEVEL    the skill's level, the one figure of the face, and its thick bar to the next
//   THE JOBS     one row each, as the server serves them: the good's crate, its name, where it is worked (home land, a far land and its
//                trip, or what one unit uses for a make job), and one figure (the experience; "Mining 1 / 96" while short of its level)
//   THE PAPER    a row pressed UNFOLDS IN PLACE into its paper, directly under it (the one paper of the face: the decision in hand): the
//                terms public.land_terms gives, and the one brass Send. Pressed again, or Back, it folds. A row pressed under an open
//                one folds that one away and the page is scrolled by exactly what the pressed row rose, so the row under her finger never
//                moves (b-port.md law 1; the same rule as Trade's goods).
// From 1,024 px the jobs stand in two columns, each a stack of its own, so a paper unfolding in one moves nothing in the other.

export function SkillFace({ v }: { v: Lit }) {
  const t = useT()
  const locale = useLocale()
  const wide = useWide()
  const [open, setOpen] = useState<string | null>(null)
  const name = levelName(locale, v.skill.code)
  const close = useCallback(() => setOpen(null), [])
  const back = useBackLayer(close, open !== null)

  // THE ROW UNDER THE FINGER STANDS STILL (above): where it stood at the press, given back after the fold changed
  const list = useRef<HTMLDivElement>(null)
  const anchor = useRef<{ code: string; top: number } | null>(null)
  const rowOf = (code: string) => list.current?.querySelector<HTMLElement>(`[data-testid="land-job"][data-job="${CSS.escape(code)}"]`) ?? null
  useLayoutEffect(() => {
    const a = anchor.current
    anchor.current = null
    const el = a ? rowOf(a.code) : null
    if (!a || !el) return
    const moved = el.getBoundingClientRect().top - a.top
    if (moved === 0) return
    const scroller = el.closest<HTMLElement>('[data-sheet]') ?? (document.scrollingElement as HTMLElement)
    scroller.scrollTop += moved
  }, [open])
  const press = (code: string) => {
    const el = rowOf(code)
    anchor.current = el ? { code, top: el.getBoundingClientRect().top } : null
    if (open === code) back()
    else setOpen(code)
  }

  const row = (j: LandJob) => <JobRow key={j.code} job={j} v={v} open={open === j.code} onPress={() => press(j.code)} onSent={back} />
  const half = Math.ceil(v.jobs.length / 2)
  return (
    <div className="flex min-w-0 flex-col gap-5" data-testid="land-skill" data-skill={v.skill.code}>
      <section className="flex min-w-0 flex-col gap-2 lg:max-w-xl" aria-label={name} data-testid="land-level">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <FigurePair label={name} value={<span data-testid="land-level-n" data-level={v.skill.level}>{formatInt(v.skill.level)}</span>} size="grand" />
          <FigurePair
            label={t('land.exp')}
            value={v.skill.next_at === null ? t('land.top') : t('land.expOf', { a: formatInt(v.skill.points), b: formatInt(v.skill.next_at) })}
            align="end"
          />
        </div>
        <Bar pct={levelFill(v.skill)} size="tall" label={name} tone="accent" />
      </section>
      <div ref={list} className="grid min-w-0 grid-cols-1 items-start gap-x-8 lg:grid-cols-2" data-testid="land-jobs" aria-label={t('land.jobs')}>
        {wide ? (
          <>
            <div className="min-w-0">{v.jobs.slice(0, half).map(row)}</div>
            <div className="min-w-0 lg:border-l lg:border-hairline lg:pl-8">{v.jobs.slice(half).map(row)}</div>
          </>
        ) : (
          <div className="min-w-0">{v.jobs.map(row)}</div>
        )}
      </div>
    </div>
  )
}

/** One job: its row, and its paper unfolded under it while it is the one open. */
function JobRow({ job: j, v, open, onPress, onSent }: { job: LandJob; v: Lit; open: boolean; onPress: () => void; onSent: () => void }) {
  const t = useT()
  const locale = useLocale()
  const goods = useWorld((s) => s.goodByCode)
  const goodName = useGoodName()
  const name = levelName(locale, v.skill.code)
  const where = j.make
    ? `${t('land.uses')} ${inputsWord(j.make.inputs, goodName)}`
    : j.home
      ? `${t('land.atHome')} · ${spanWord(j.a)}`
      : `${t('land.far')} · ${regionWord(locale, j.region, v.regions)} · ${spanWord(j.trip)}`
  return (
    <div className="min-w-0 border-b border-hairline">
      <button
        type="button"
        onClick={onPress}
        {...FOLD}
        aria-expanded={open}
        className="flex min-h-row w-full min-w-0 items-center gap-3 py-2 text-left transition hover:brightness-125"
        data-testid="land-job"
        data-job={j.code}
        data-open={j.open}
      >
        <Crate code={j.good} category={goods[j.good]?.category ?? ''} size="sm" className={j.open ? '' : 'opacity-50'} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span data-name="" className={`break-words font-name text-t-body font-bold ${j.open ? 'text-ink' : 'text-ink-faint'}`}>
            {goodName(j.good)}
          </span>
          <span className="break-words text-t-caption text-ink-muted" data-testid="land-job-land">
            {where}
          </span>
        </span>
        <span className={`shrink-0 text-t-label tabular-nums ${j.open ? 'text-ink' : 'text-ink-faint'}`} data-testid="land-job-level">
          {j.short?.code === 'E_NEEDS_SKILL' ? t('land.levelOf', { name, a: formatInt(v.skill.level), b: formatInt(j.level) }) : t('land.xpN', { n: formatInt(j.xp) })}
        </span>
        <FoldMark className="text-ink-faint" />
      </button>
      {open && (
        <div className="pb-3">
          <JobPaper job={j} v={v} onSent={onSent} />
        </div>
      )}
    </div>
  )
}

/** THE PAPER: what the server would do (public.land_terms, served as the job's row), and Send. */
function JobPaper({ job, v, onSent }: { job: LandJob; v: Lit; onSent: () => void }) {
  const t = useT()
  const locale = useLocale()
  const refresh = useWorld((s) => s.refresh)
  const ports = useWorld((s) => s.portByCode)
  const goods = useWorld((s) => s.goodByCode)
  const goodName = useGoodName()
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const send = () => {
    if (busy) return
    setBusy(true)
    setRefusal(null)
    void (async () => {
      const r = await cmdLandSend(job.code)
      setBusy(false)
      if (r.ok) {
        await refresh()
        onSent()
      } else setRefusal(r.refusal)
    })()
  }
  const soldAt = job.sold_at.length > 0 ? job.sold_at.map((c) => (c ? portNameOf(ports, c) : '')).join(', ') : null
  const short = refusal ?? job.short
  const can = job.make ? job.make.can : 0
  let figures: ReactNode
  if (job.make) {
    // 0461: a make job: what each input Storage holds against what one unit uses, how many it can make, and all of it
    figures = (
      <>
        <Figures>
          <FigurePair label={t('land.turn')} value={spanWord(job.a)} />
          <FigurePair label={t('land.canMake')} value={<span data-testid="land-send-can">{formatInt(can)}</span>} size="figure" />
          <FigurePair label={t('land.allTime')} value={spanWord(job.a * Math.max(can, 1))} />
          <FigurePair label={t('land.exp')} value={formatInt(job.xp * Math.max(can, 1))} />
        </Figures>
        <Hairline />
        <Figures>
          {job.make.inputs.map((i) => (
            <FigurePair
              key={i.code}
              label={goodName(i.code)}
              tone={i.have < i.qty ? 'danger' : 'ink'}
              value={<span data-testid="land-send-input">{`${formatInt(i.have)} / ${formatInt(i.qty)}`}</span>}
            />
          ))}
        </Figures>
      </>
    )
  } else {
    figures = (
      <Figures>
        <FigurePair label={t('land.trip')} size="figure" value={<span data-testid="land-send-trip">{job.over_cap ? `${t('land.overCap')} · ${spanWord(job.trip)}` : spanWord(job.trip)}</span>} />
        <FigurePair label={t('land.exp')} size="figure" value={t('land.perTrip', { n: formatInt(job.xp * job.p) })} />
        <FigurePair label={t('land.turn')} value={spanWord(job.a)} />
        <FigurePair label={t('land.packs')} value={formatInt(job.p)} />
        {!job.home && (
          <FigurePair label={t('land.passage')} value={<span data-testid="land-send-passage">{t('land.eachWay', { t: spanWord(job.s) })}</span>} />
        )}
        {job.crowd > 0 && <FigurePair label={t('land.company')} value={t('land.plusPct', { n: formatInt(job.crowd) })} />}
      </Figures>
    )
  }
  return (
    <Paper
      label={goodName(job.good)}
      lead={<Crate code={job.good} category={goods[job.good]?.category ?? ''} size="md" />}
      name={goodName(job.good)}
      trailing={!job.home && !job.make ? <span className="text-t-caption text-ink-muted">{[regionWord(locale, job.region, v.regions), job.via ? portNameOf(ports, job.via) : ''].filter(Boolean).join(' · ')}</span> : undefined}
      data-testid="land-send-tray"
      foot={
        <>
          {/* the place a refusal or the reason it waits is said: always there, so it never moves the button */}
          <div className="min-h-6">
            {short && (
              <Note tone={refusal ? 'danger' : 'neutral'} code={short.code} figures={short.figures} data-testid="land-send-short">
                {refusal
                  ? refusal.sentence
                  : job.short?.code === 'E_NEEDS_SKILL'
                    ? translate(locale, 'land.levelOf', { name: levelName(locale, v.skill.code), a: formatInt(v.skill.level), b: formatInt(job.level) })
                    : job.short?.sentence}
              </Note>
            )}
          </div>
          <Button variant="primary" size="lg" className="w-full" busy={busy} disabled={busy || !job.open} onClick={send} data-testid="land-send">
            {t('land.send')}
          </Button>
        </>
      }
    >
      <div className="flex min-w-0 flex-col gap-3" data-testid={`land-send-${job.code}`} data-kind={job.make ? 'make' : 'dig'}>
        {figures}
        {/* 0458: the rare finds of the land this job is worked on: none where no gem lies */}
        {job.finds.length > 0 && (
          <FigurePair
            label={t('land.finds')}
            value={<span className="whitespace-normal" data-testid="land-send-finds">{job.finds.map((f) => goodName(f.code)).join(', ')}</span>}
            unit={[...new Set(job.finds.map((f) => f.one_in))].map((n) => t('land.oneIn', { n: formatInt(n) })).join(' · ')}
          />
        )}
        {soldAt && <FigurePair label={t('land.soldAt')} value={<span className="whitespace-normal">{soldAt}</span>} />}
      </div>
    </Paper>
  )
}

/** A wrapping row of figure pairs on the paper. */
function Figures({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-wrap gap-x-6 gap-y-3">{children}</div>
}
