import { useMemo, useState, type ReactNode } from 'react'
import { GoToLink } from '../chart'
import {
  Bar,
  Button,
  Figure,
  Icon,
  Note,
  Row,
  Stepper,
  Tile,
  TileField,
  Tray,
  type TrayDetent,
  type TrayMode,
} from '../components/ui'
import { OrderCheck } from './orderCheck'
import { StepQuestion } from './StepQuestion'
import { useShellState } from '../app/shellState'
import { useStepOrder, type StepVerb } from './useStepOrder'
import type { RepairQuote } from './PortShipyard'
import { fleetCrew } from '../domain/fleet'
import { useCrewCost } from './useCrewCost'
import { useInn } from './useInn'
import { nationWordOf, useWorld } from './worldStore'
import { jobWord, roleWord, speaksWords, traitWorks } from './captainWords'
import { CaptainPortrait, TraitChips } from './captainLook'
import { effectIcon } from './captainMarks'
import { cmdHireOfficer } from '../lib/rpc'
import {
  formatDucats,
  formatInt,
  formatOfTotal,
  formatPctPoints,
  formatPrice,
  formatRealDuration,
  formatVoyageDays,
  instantMs,
} from '../lib/format'
import type { FleetView, InnGuest, Refusal, SnapshotPort } from '../lib/rpc'
import { properName, t as tNow, useLocale, useT } from '../lib/i18n'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE INN — the crew, hired and let go from one stepper, and who is drinking here today (0073).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner: *"i want a buliding called Inn, where you can hire crew, and also captains"*, and
// (row 85, 2026-09-13): *"inn, it should be like trade, where you can hire, dismiss crews, and by
// doing so show how much it will consume everyday"*.
//
// ── LIKE TRADE (2026-09-13, migration 0086) ────────────────────────────────────────────────────
// The Trade face is a figure, a stepper and ONE button whose word follows the direction. This
// face is the same shape for the crew: `Crew 12 / 20`, with the bar; the stepper sets how many
// crew the ship should have, from the complement it needs to sail (`crew_required`) to the crew
// slots it has (`crew_max`); the direction the stepper moved from what is aboard names the verb
// — up is `HIRE n`, down is `DISMISS n` — and the one button says which. Until this slice the
// Inn opened a tray with a `Hire N` stepper (StepQuestion.tsx) and there was no way to let crew
// go at all; the tray is gone from here and StepQuestion keeps REPAIR and PROVISION.
//
// ── EVERY FIGURE IS SERVED ─────────────────────────────────────────────────────────────────────
//   * what the chosen crew will cost per day at sea — `world.crew_cost(fleet, n)`, which is
//     `public.crew_wages`, the sum `voyage.settle` charges on every voyage-day (0086). Read
//     through `useCrewCost` as the stepper moves; nothing here multiplies a rate by a count.
//   * what hiring costs today — `cmd.preview` of the exact `HIRE n` line the button sends,
//     through `useStepOrder`, exactly as the tray did; the dry run runs the real verb and rolls
//     it back, so the price printed is the price charged (F.5).
//   * what may be let go — the server's: `DISMISS` below `crew_required` is refused
//     E_CREW_REQUIRED with the two figures, and the dry run says so before the press.
//
// ── ONE HOOK, TWO VERBS ────────────────────────────────────────────────────────────────────────
// HIRE and DISMISS share their one argument, `count`, so ONE `useStepOrder` is run with whichever
// verb the direction names; the same count composes either line. A second hook per verb would be
// a second `checked`/`issuing` pair for one act (useStepOrder.ts's own "wrong shape").
//
// ── THE ONE THING THIS SCREEN MUST NOT OFFER ───────────────────────────────────────────────────
// A refresh of the room. Who is in it is derived from (officer, port, day, world secret): the
// same port on the same day shows the same faces to everybody, for ever. A button that re-read it
// would be honest — it would change nothing — but it would TEACH the player that re-reading
// might help. So the room says outright when it turns over, in ONE line.
//
// ── THE ROOM TURNS EVERY QUARTER HOUR (0119, owner 2026-10-15) ─────────────────────────────────
// *"captains should be randomly distributed and change locations every few time (set real 15min
// for now)"*. The key is no longer the game day but `world.inn_shift()` — 15 real minutes, a knob —
// still derived, still the same room for everybody. The read serves `turns_at`; the head line
// counts down to it on the shell's one clock, and the world's beat re-asks the room after it.
//
// ── HIRING AN OFFICER IS A DIRECT CALL, NOT AN ORDER ───────────────────────────────────────────
// `cmd.hire_officer` is not one of the verbs and never has been (0015): signing somebody is not
// something a fleet does at sea, it is something you do standing in a room. So this screen calls
// it and then asks the world to re-read, rather than composing a line.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

// ── A CAPTAIN IS HER CARD (0156, K4) ───────────────────────────────────────────────────────────
// Grade, job, the traits she knows and what each does, and the languages she speaks are the
// server's — world.captain_card, composed onto every guest by world.inn. This screen prints them and
// writes no word of its own about what a job does (the client's old SPECIALTY_DOES table is gone).

/** The card's line: her job (`Navigator`; the grade is the letter on her plate). A server before 0156 sends no card, and the job
 *  code is all there is to say. */
function guestMeta(guest: InnGuest): string {
  return (guest.job_word && jobWord(guest.job_word)) || guest.specialty.toLowerCase()
}

/** HER JOB'S FIGURE on the card: what it does, as its glyph, and by how much — muted for a job nothing reads yet (X7). */
function JobFigure({ guest }: { guest: InnGuest }) {
  const job = guest.traits?.[0]
  const works = job ? traitWorks(job) : true
  return (
    <span className={`inline-flex items-center gap-1 ${works ? 'text-ink' : 'text-ink-faint'}`} data-testid="guest-job-figure" data-works={works}>
      {job?.lines[0] && <Icon name={effectIcon(job.lines[0])} size={16} className={works ? 'text-accent' : ''} />}
      <Figure value={`+${formatPctPoints(guest.bonus_pct)}`} tone={works ? 'ink' : 'faint'} />
    </span>
  )
}

/** Her nation and home port — the port a go-to link when the world names it (the inn serves the
 *  port's NAME, 0073, so it is found by name in the snapshot). */
function whereFrom(guest: InnGuest, ports: readonly SnapshotPort[] | undefined): ReactNode {
  if (!guest.home) return tNow('inn.unknown')
  // The inn serves the port's English NAME; the snapshot's names are the viewer's language.
  const named = properName('port', guest.home, guest.home)
  const code = ports?.find((p) => p.name === named)?.code
  const home = code ? <GoToLink to={{ kind: 'port', code }}>{named}</GoToLink> : named
  return guest.nation ? (
    <>
      {nationWordOf(guest.nation)} · {home}
    </>
  ) : (
    home
  )
}

const noop = () => {}

/** THE HANDS SHE LACKS, HIRED IN ONE PRESS (0499; HQ's worker row, her sheet and While away, for a job that waits on E_CREW_SHORT): the
 *  same act as this face's stepper (useStepOrder: `cmd.preview` of `HIRE n`, then `cmd.issue`), with n the hands still needed to
 *  sail her (domain/fleet `fleetCrew().short`, the served crew against the served complement). The Inn keeps the act
 *  (tests/verbHomes.spec.ts); the caller draws the press from the quote it is handed. */
export function HireNow({ fleet, children }: { fleet: FleetView; children: (quote: RepairQuote) => ReactNode }) {
  const short = fleetCrew(fleet).short
  const given = useMemo(() => ({ count: String(short) }), [short])
  const step = useStepOrder(fleet, 'HIRE', short > 0, noop, given)
  const c = step.check
  const cost = c.status === 'ok' && typeof c.result.estimate?.cost === 'number' ? c.result.estimate.cost : null
  return <>{children({ cost, refusal: c.status === 'refused' ? c.refusal : null, busy: step.issuing, send: step.send, none: short <= 0 })}</>
}

export function PortInn({
  port,
  alongside,
  trayMode,
}: {
  port: SnapshotPort
  /** A fleet of yours docked HERE, or null — crew are hired and let go from the port they are in, and
   *  (0157) a captain hired here sits in it, by the server's picker, or goes ashore without one. */
  alongside: FleetView | null
  /** Where this face's trays stand — PORT's docked default; the MAP's city panel (2026-10-15)
   *  slides them out beside itself (`side-next`). The same face, composed by a second caller. */
  trayMode?: TrayMode
}) {
  const t = useT()
  return (
    <div data-testid="port-inn">
      {alongside ? (
        <>
          <CrewFace port={port} fleet={alongside} />
          <Supplies port={port} fleet={alongside} trayMode={trayMode} />
        </>
      ) : (
        <>
          <Row
            label={t('inn.crewAvailable')}
            value={<Figure value={formatInt(port.crew_pool)} />}
            tone="muted"
            data-testid="inn-pool"
          />
          {/* WHY NOTHING HERE CAN BE PRESSED — one line, not a dead stepper. */}
          <Row label={t('inn.dockToHire')} tone="muted" hairline={false} data-testid="inn-none-docked" />
        </>
      )}
      <Room port={port} fleet={alongside} trayMode={trayMode} />
    </div>
  )
}

/**
 * SUPPLIES, BOUGHT AT THE INN (owner, 2026-10-15: *"inn should be a place where we can hire crew and
 * buy provisions"*). The same act the quay's Trade face offers — `useStepOrder(…, 'PROVISION')`
 * judged by the dry run and sent by the one button in `StepQuestion` — composed here as a second
 * caller, never a second rule: how many days, what it costs and whether it is allowed are the
 * server's, exactly as on the quay.
 */
function Supplies({ port, fleet, trayMode }: { port: SnapshotPort; fleet: FleetView; trayMode?: TrayMode }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const step = useStepOrder(fleet, 'PROVISION', open, () => setOpen(false))
  return (
    <>
      <Row
        label={t('inn.supplies')}
        value={<Figure value={formatVoyageDays(fleet.endurance_days)} />}
        chevron
        onClick={() => setOpen(true)}
        data-testid="inn-supplies"
      />
      {open && <StepQuestion fleet={fleet} port={port} step={step} mode={trayMode} onClose={() => setOpen(false)} />}
    </>
  )
}

/**
 * THE JUMPS THE OWNER ASKED FOR BY NAME — row 16: *"how many crew to hire, have it + 10, +100, max,
 * make it more friendly"*, and row 29: *"what is max 12 in hire? just max is enough"*, which is why
 * the last chip reads `Max` and not `Max 12`. The figure is already on the rail beside it.
 *
 * A JUMP IS RELATIVE AND THE CEILING IS ABSOLUTE, so `+10` is computed from where the stepper is
 * now and `Max` is not. Jumps that would land at or past the end are dropped rather than shown as
 * three chips that all mean the same thing, and `Stepper` clamps every one of them anyway.
 *
 * WHAT THIS DELIBERATELY DOES NOT DO: row 16 also says MAX must be the smallest of the crew slots
 * free, the port's idle crew, and what the purse can pay. That is a SERVED ceiling — `Stepper`'s
 * `cap`, whose own contract says it "is never recomputed here". No such figure is served for HIRE
 * today, so this passes none and the server's dry run keeps refusing an over-large hire, as it
 * does now. The served ceiling is owed.
 */
function presets(value: number, max: number) {
  if (max <= 0) return undefined
  const jumps = [10, 100].filter((n) => value + n < max).map((n) => ({ label: `+${n}`, value: value + n }))
  return [...jumps, { label: tNow('inn.max'), value: max }]
}

/** The crew, as Trade draws a good: the figure and its bar, the stepper, the served cost of the
 *  count chosen, the dry run of the line the button sends, and the ONE button. */
function CrewFace({ port, fleet }: { port: SnapshotPort; fleet: FleetView }) {
  const t = useT()
  const crew = fleetCrew(fleet)
  // THE ASK FOLLOWS THE SHIP. What the stepper asks for is stored WITH the crew it was asked
  // against; when an order lands the world is read back, the crew aboard moves, and an ask made
  // against the old count no longer applies — the stepper stands at what is true again, with no
  // effect writing state behind the render.
  const [ask, setAsk] = useState<{ fleet: string; aboard: number; chosen: number } | null>(null)
  const chosen = ask !== null && ask.fleet === fleet.id && ask.aboard === crew.aboard ? ask.chosen : crew.aboard
  const setChosen = (n: number) => setAsk({ fleet: fleet.id, aboard: crew.aboard, chosen: n })

  const delta = chosen - crew.aboard
  const verb: StepVerb = delta < 0 ? 'DISMISS' : 'HIRE'
  // The count is the SIZE of the move; the direction is the verb. No change, no argument, no dry
  // run — `count` is DERIVED and handed in, never copied into the hook's own state.
  const given = useMemo(() => {
    const out: Record<string, string> = {}
    if (delta !== 0) out.count = String(Math.abs(delta))
    return out
  }, [delta])
  const step = useStepOrder(fleet, verb, delta !== 0, () => {}, given)

  const cost = useCrewCost(fleet.id, chosen)

  const refused = step.check.status === 'refused' || step.check.status === 'checking'
  const label =
    delta > 0 ? t('inn.hire', { n: formatInt(delta) }) : delta < 0 ? t('inn.dismiss', { n: formatInt(-delta) }) : t('inn.noChange')
  const range = crew.max > crew.required

  return (
    <div data-testid="inn-crew-face">
      {/* WHOSE CREW: the fleet these hands sign on to, by name (owner row 406, Leg 0: the fold did not say) */}
      <p className="text-t-label font-semibold text-ink" data-name="" data-testid="inn-crew-fleet">
        {fleet.name}
      </p>
      <Row
        label={t('inn.crew')}
        value={<Figure value={formatOfTotal(crew.aboard, crew.max)} size="figure" />}
        data-testid="inn-crew"
      >
        {/* THE BAR IS THE SHIP'S: what is aboard against the crew slots it has, and the change the
            stepper is asking for washed on — Bar.pending, this repo's one word for "not yet". */}
        <Bar
          pct={crew.max > 0 ? (crew.aboard / crew.max) * 100 : 0}
          pending={crew.max > 0 && delta !== 0 ? (delta / crew.max) * 100 : undefined}
          tone={crew.short > 0 ? 'warning' : 'accent'}
          label={t('inn.crewBar', { of: formatOfTotal(chosen, crew.max) })}
          className="mt-1"
        />
      </Row>
      <Row
        label={t('inn.crewHere')}
        value={<Figure value={formatInt(port.crew_pool)} />}
        data-testid="inn-pool"
      />

      {range ? (
        <div className="py-3">
          <Stepper
            value={chosen}
            onChange={setChosen}
            min={crew.required}
            max={crew.max}
            step={1}
            unit={t('inn.crewUnit')}
            label={t('inn.crewOnBoard')}
            presets={presets(chosen, crew.max)}
            data-testid="inn-crew-stepper"
          />
        </div>
      ) : (
        <Note tone="neutral">{t('inn.noSlots')}</Note>
      )}

      {/* WHAT THE CHOSEN CREW WILL COST, PER DAY AT SEA — the server's one sum (0086), moving with
          the stepper. 0128: it is owed per day at sea and paid only out of a sale's profit.
          0210 (wages ÷ 5): the day is a fraction of a ducat for a small crew (3 hands: 0.60), and the
          server owes the fraction rather than rounding it away — so it prints at a price's digits
          (formatPrice), not as a whole ducat that would read "1" for 0.60 and "0" for 0.40. */}
      {cost.cost !== null ? (
        <Row
          label={t('inn.wages')}
          value={<Figure value={formatPrice(cost.cost.per_day)} unit={t('inn.perDayAtSea')} />}
          hairline={false}
          data-testid="inn-crew-cost"
        />
      ) : (
        <Row label={t(cost.loading ? 'inn.checkingWages' : 'inn.wagesUnknown')} tone="muted" hairline={false} />
      )}

      {/* THE DRY RUN of the exact line the button sends: what hiring costs today, or the reason. */}
      <OrderCheck check={step.check} timeCompression={step.timeCompression} />

      <div className="pb-3 pt-2">
        <Button
          variant="primary"
          className="w-full"
          disabled={delta === 0 || step.issuing || refused}
          busy={step.issuing}
          busyLabel={t('inn.sending')}
          onClick={step.send}
          data-testid="inn-crew-send"
        >
          {label}
        </Button>
      </div>
    </div>
  )
}

/** This quarter hour's room — the read, the faces, and the hiring tray. */
function Room({ port, fleet, trayMode }: { port: SnapshotPort; fleet: FleetView | null; trayMode?: TrayMode }) {
  const t = useT()
  const locale = useLocale()
  const { view, loading } = useInn(port.id)
  // THE ONE CLOCK (src/app/shellState.ts) counts down to the served turn (0119 `turns_at`).
  const { nowMs } = useShellState()
  const turnsAt = instantMs(view?.turns_at)
  const [open, setOpen] = useState<InnGuest | null>(null)
  const [detent, setDetent] = useState<TrayDetent>('half')
  const [signing, setSigning] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const refresh = useWorld((s) => s.refresh)
  const ports = useWorld((s) => s.snapshot?.ports)

  const sign = (guest: InnGuest) => {
    if (signing) return
    setSigning(true)
    setRefusal(null)
    void (async () => {
      const r = await cmdHireOfficer(guest.code, fleet?.id ?? null)
      setSigning(false)
      if (r.ok) {
        setOpen(null)
        // Re-read the world: hiring changes your books, and the world's read re-asks the room
        // (useServedRead), which now serves her `signed` and so no longer offers her. Who is in the
        // room cannot change — which is the whole design.
        await refresh()
      } else {
        setRefusal(r.refusal)
      }
    })()
  }

  if (loading && !view) return <Note tone="neutral" className="mt-3">{t('inn.loading')}</Note>
  if (!view || !view.has_inn) return <Note tone="neutral" className="mt-3">{t('inn.noInn')}</Note>

  // ONLY AN OFFER IS DRAWN (owner, 2026-11-24: *"if i hire a captain by pressing a tab, that tab should then disappear"*). The room
  // serves everybody in it with the server's `signed` — "whether you already keep her, so the screen offers nothing it would refuse"
  // (world.inn, 0073) — and a captain you keep is no offer: her tile leaves once the hire's re-read lands. She is on You → Captains.
  const offers = view.present.filter((guest) => !guest.signed)

  return (
    <>
      {/* WHEN THE ROOM TURNS OVER (0119: every inn_captain_rotate_minutes REAL minutes). A server
          that has not applied 0119 serves no instant, and the line says only what is true. */}
      <div className="flex items-baseline justify-between pb-2 pt-4" data-testid="inn-room-head">
        <h3 className="text-t-caption font-semibold text-ink-faint">{t('inn.captainsHere')}</h3>
        {turnsAt !== null && (
          <span className="text-t-caption tabular-nums text-ink-faint" data-testid="inn-turns">
            {turnsAt > nowMs ? t('inn.newFacesIn', { span: formatRealDuration(turnsAt - nowMs) }) : t('inn.newFaces')}
          </span>
        )}
      </div>

      {offers.length === 0 ? (
        <Row label={t('inn.nobody')} tone="muted" hairline={false} data-testid="inn-empty" />
      ) : (
        <TileField>
          {offers.map((guest) => (
            // A GUEST IS A CARD (visual slice 6): her plate, her name and job, then two figures — what her job adds and her wage.
            <Tile
              key={guest.code}
              mark={<CaptainPortrait captain={guest} size={44} />}
              name={guest.name}
              meta={guestMeta(guest)}
              state="rest"
              tap="whole"
              onClick={() => {
                setRefusal(null)
                setDetent('half')
                setOpen(guest)
              }}
              figure={<JobFigure guest={guest} />}
              second={<Figure value={formatDucats(guest.wage)} />}
              data-testid={`guest-${guest.code}`}
            />
          ))}
        </TileField>
      )}

      {open && (
        <Tray
          detent={detent}
          onDetentChange={(next) => (next === 'closed' ? setOpen(null) : setDetent(next))}
          title={open.name}
          mode={trayMode}
          data-testid="inn-tray"
          action={
            <Button
              variant="primary"
              className="w-full"
              busy={signing}
              busyLabel={t('inn.hiring')}
              onClick={() => sign(open)}
              data-testid={`sign-${open.code}`}
            >
              {t('inn.hireFor', { name: open.name.split(' ')[0], wage: formatDucats(open.wage) })}
            </Button>
          }
        >
          {open.grade && open.job_word ? (
            <>
              {/* HER PLATE (visual slice 6): the portrait with her grade, her job and her role, in place of three label-and-value rows */}
              <div className="flex items-center gap-3 pb-2 pt-1" data-testid="inn-plate">
                <CaptainPortrait captain={open} size={64} />
                <div className="min-w-0 flex-1">
                  <span className="block break-words text-t-body" data-testid="inn-job">{jobWord(open.job_word)}</span>
                  <span className="block break-words text-t-label text-ink-muted" data-testid="inn-role">{roleWord(open)}</span>
                </div>
              </div>
              {/* THE TRAITS THAT WORK, AS CHIPS (2026-11-23: the third play-test hid the idle ones here, #800; slice 6 draws the rest as
                  a glyph and a figure each, by the one test `traitWorks`). The Codex keeps every trait, with its idle word. */}
              <TraitChips traits={open.traits} testPrefix="inn-trait" />
              {speaksWords(open) && <Row label={speaksWords(open)} tone="muted" data-testid="inn-speaks" />}
            </>
          ) : (
            <Row label={t('inn.job')} value={open.specialty.toLowerCase()} />
          )}
          <Row pair label={t('inn.from')} value={whereFrom(open, ports)} />
          {/* 0157: where she will sit — the fleet docked here, by the server's picker; else ashore */}
          <Row label={fleet ? t('inn.joins', { fleet: fleet.name }) : t('inn.ashore')} tone="muted" data-testid="inn-joins" />
          {/* her bio is the server's English prose: on a Korean glass it is not printed (2026-11-23 play-test, half-English sheet) */}
          {locale === 'en' && <p className="pt-2 text-t-label text-ink-muted">{open.blurb}</p>}
          {refusal && (
            <Note tone="danger" code={refusal.code} figures={refusal.figures}>
              {refusal.sentence}
            </Note>
          )}
        </Tray>
      )}
    </>
  )
}
