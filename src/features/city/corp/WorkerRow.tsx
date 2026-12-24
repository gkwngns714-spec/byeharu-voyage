import { Bar, Countdown, FleetPicture, FOLD, FoldMark, Icon, KEEP_WORDS_CLASS, Portrait, StateGlyph } from '../../../components/ui'
import { fleetLine } from '../../../domain/fleet'
import { formatArrival } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import { useWorld } from '../../../live/worldStore'
import { actionWord, figureWord, rateWords, rowHalted, rowMends, stateWord, type ActionNames, type WorkerRow as Row } from './workerRows'

// ONE WORKER, ONE ROW, ONE FIXED HEIGHT (docs/design/hq-corp-2026-11-24.md C1, C2; slice H1): her picture (her ship with her
// captain's face, or the party's pick), her name, her action in a few words, a progress bar to the next completion with its clock,
// COIN AN HOUR AND XP AN HOUR AS world.workers() SERVES THEM (0496), a counted job's runs left, and her state. A rate the server does
// not serve is not drawn (`basis` none: a fixed run before two whole runs of hers; the Best run), and none is worked out here. Her
// job's tally since she was away is While away's, said once there; the party's terms are her sheet's. The whole row is ONE press: an
// idle worker's opens Assign (the gold edge, "you may act"); any other opens her sheet. The row is the same height idle, working and
// stopped, so a press never re-flows the list.
// 0499: A JOB WHOSE CODE HAS A FIX wears that press's word where an idle row wears Assign ("Repair 736", "Assign", "Storage"), and
// the row's one press does it (WorkerFix.tsx hands both in: `pill`, `onPress`). The row keeps its height.

// 2026-12-03 (docs/design/renewal-2026-12-03/b-port.md, the desk): THE ROW IS ON THE DESK, NOT IN A BOX. Her picture, her name in the
// name face over her action, a THICK bar (brass at work, blue at sea, red stopped) with its clock, and at the right her one figure: her
// served coin an hour (green or red), else her state as a glyph and a word; Assign or a fix as a brass pill. Rows are parted by a
// brass hairline. Every row is one height in every state: her action holds two lines (three in the desk's narrow column on a wide
// glass) and her clock its line, empty or not.

/** The row's height: every state's. */
const HEIGHT = 'min-h-[96px] py-2 lg:min-h-[112px]'

/** Where the bar stands between its two served stamps, 0 to 100. */
function fillOf(bar: Row['bar'], nowMs: number): number {
  if (!bar) return 0
  return Math.max(0, Math.min(100, ((nowMs - bar.fromMs) / (bar.toMs - bar.fromMs)) * 100))
}

export function WorkerRow({ row, names, nowMs, onPress, folds = true, pill, fixCost, fixKind, note }: { row: Row; /** False when her press does something else than unfold her sheet (a paid fix, a tow): no fold mark. */ folds?: boolean; names: ActionNames; nowMs: number; onPress: (row: Row) => void; pill?: string; fixCost?: number | null; /** 0497: which press the pill is, when the row's `fix` is resolved by the server (a wreck: sell | tow). */ fixKind?: string; /** 0497: words for her action's line while a press stands ("Tow to Colombo"). */ note?: string }) {
  const t = useT()
  const idle = row.state === 'idle'
  const act = idle && row.assignable
  const name = row.name ?? t('corp.party')
  const state = t(stateWord(row))
  // 0550 (owner row 402: a stalled job showed a green hourly figure for nine hours): A JOB THAT DOES NOT RUN SHOWS NO COIN AN HOUR. Stopped,
  // or waiting on a code of hers to mend (her crew, her hull: the server's E_ code), her row says the server's sentence where her action
  // stood, and her figure's place holds her state's word or the fixing press (WorkerFix.tsx).
  const mend = rowMends(row)
  const halted = rowHalted(row)
  const served = rateWords(row.rates, t)
  const rate = halted ? { ...served, coin: null } : served
  const fleet = useWorld((s) => (row.kind === 'fleet' ? s.fleets.find((f) => f.id === row.id) : undefined))
  const ships = fleet?.ships
  // A FLEET THAT ONLY SAILS (action `sail`: no job, a passage) has no job to say: her line is where she is bound and when she arrives,
  // in the one fleet line's words (UX plan 2026-12-15, item A2: domain/fleet `fleetLine`), and its clock is said there, once. Every
  // other action is her JOB's own sentence (workerRows.ts `actionWord`: the good, the harbours of the run, the land), not her state.
  const passage = row.action.kind === 'sail' && fleet ? fleetLine(fleet, names.port, nowMs).full : null
  const said = note ?? row.stopSaid ?? (mend ? row.wait!.sentence : null) ?? passage ?? actionWord(row.action, t, names)
  const sailsOnly = said === passage && passage !== null
  const left = row.figures.find((f) => f.key === 'left') ?? null
  return (
    <button
      type="button"
      onClick={() => onPress(row)}
      {...(folds ? FOLD : {})}
      className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 border-b border-hairline px-1 text-left transition hover:bg-desk-raised ${HEIGHT}`}
      data-testid="corp-worker"
      data-worker={row.id}
      data-kind={row.kind}
      data-state={row.state}
      data-waiting={row.waiting}
      data-wait={row.wait?.code}
      data-action={row.action.kind}
      data-fix={pill ? (fixKind ?? row.fix ?? undefined) : undefined}
      data-fix-cost={pill && fixCost != null ? fixCost : undefined}
      data-halted={halted}
    >
      {/* her fleet as her ships (FleetPicture, the one way a fleet is drawn: never one ship), the chart mark's hulls */}
      <span className="relative flex w-16 shrink-0 justify-center">
        {row.kind === 'fleet' ? (
          ships && ships.length > 0 ? <FleetPicture place="hulls" height={36} name={name} ships={ships} state={row.berth} /> : <span className="h-9 w-16" />
        ) : (
          <span className="flex h-10 w-14 items-center justify-center rounded-chip text-accent">
            <Icon name="pick" size={24} />
          </span>
        )}
        {row.captain && (
          <span className="absolute -bottom-1 -right-1" title={row.captain.name} data-testid="corp-worker-captain">
            <Portrait role={null} tint="var(--color-surface-2)" seed={row.captain.code} grade={row.captain.grade} size={22} />
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className={`${KEEP_WORDS_CLASS} font-name text-t-body font-bold leading-tight text-ink`} data-testid="corp-worker-name">
          {name}
        </span>
        <span className="min-w-0 break-words text-t-caption leading-tight text-ink-muted min-h-[2lh] lg:min-h-[3lh]" data-testid="corp-worker-action">
          {/* her state's word is the glyph's at the right: said once (an idle fleet's line stands empty, at its height) */}
          {said === state && rate.coin === null && !pill && !act ? ' ' : said}
        </span>
        {/* the bar's line stands in every state, empty or not, so the row is one height */}
        <span className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 flex-1" data-testid="corp-worker-bar" data-on={row.bar !== null} data-fill={fillOf(row.bar, nowMs).toFixed(2)}>
            <Bar pct={fillOf(row.bar, nowMs)} tone={row.state === 'stopped' ? 'danger' : row.berth === 'sea' ? 'info' : 'accent'} label={name} />
          </span>
          {/* owner row 407: a trip of hours ("7:40:22", the party on a far job) is wider than the 48 px a clock of minutes takes; it
              stood out of its box over the bar. The box is at least that, and as wide as its clock. */}
          <span className="h-[1.125rem] min-w-12 shrink-0 whitespace-nowrap text-right text-t-caption tabular-nums text-ink-muted" data-testid="corp-worker-clock">
            {/* under way: the clock to her arrival; waiting for a price (0497): the clock to the server's next ask, as served */}
            {sailsOnly ? null : row.bar ? <span data-testid="corp-worker-due">{formatArrival(row.bar.toMs, nowMs)}</span> : row.wait && row.wait.retryMs > nowMs ? <span data-testid="corp-worker-retry"><Countdown untilMs={row.wait.retryMs} nowMs={nowMs} /></span> : null}
          </span>
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1">
        <span className="flex flex-col items-end gap-0.5">
          {pill ? (
            <span className="flex min-h-11 items-center whitespace-nowrap rounded-control border border-plate-edge px-3 text-t-label font-semibold tabular-nums text-accent" data-testid="corp-worker-fix">
              {pill}
            </span>
          ) : act ? (
            <span className="flex min-h-11 items-center rounded-control border border-plate-edge px-3 text-t-label font-semibold text-accent" data-testid="corp-worker-assign">
              {t('corp.assign')}
            </span>
          ) : rate.coin === null ? (
            <span className="flex min-h-6 items-center" data-testid="corp-worker-state" title={state}>
              {/* stopped, or waiting on the server (prices low, out of range): her state's word, which the berth's glyph cannot say */}
              {row.state === 'stopped' ? (
                <span className="text-t-caption font-semibold text-danger">{state}</span>
              ) : row.waiting || row.wait ? (
                <span className="text-t-caption font-semibold text-ink-muted">{state}</span>
              ) : (
                <StateGlyph state={row.berth} />
              )}
            </span>
          ) : null}
          <span
            // 2026-12-06 (phone review 16): at 320 px the party's "5.5 goods / h · 299 XP / h" stood on one line and squeezed her
            // action to a letter a line ("Ir / on / · / Ib / er / ia"). On a phone the figures turn onto lines of their own under
            // each other, each kept whole; from `sm` up they stand on one line as before.
            className="flex max-w-[6.5rem] flex-wrap items-center justify-end gap-x-2 text-right text-t-caption tabular-nums text-ink sm:max-w-none"
            data-testid="corp-worker-figures"
            data-basis={row.rates?.basis}
            data-per-hour={halted ? undefined : (row.rates?.perHour ?? undefined)}
            data-xp-hour={row.rates?.xpPerHour ?? undefined}
            data-items-hour={row.rates?.itemsPerHour ?? undefined}
          >
            {left && (
              <span className="whitespace-nowrap" title={t(figureWord(left).word)} data-figure="left">
                {t('corp.leftN', { n: figureWord(left).text })}
              </span>
            )}
            {rate.coin !== null && (
              <span className={`whitespace-nowrap text-t-body font-semibold ${(row.rates?.perHour ?? 0) < 0 ? 'text-danger' : 'text-success'}`} data-testid="corp-worker-rate">
                {rate.coin}
              </span>
            )}
            {rate.goods !== null && <span className="whitespace-nowrap" data-testid="corp-worker-goods">{rate.goods}</span>}
            {rate.xp !== null && (
              <span className="whitespace-nowrap text-ink-muted" data-testid="corp-worker-xp">
                {rate.xp}
              </span>
            )}
          </span>
        </span>
        {folds && <FoldMark />}
      </span>
    </button>
  )
}
