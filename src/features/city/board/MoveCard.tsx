import { FOLD, FoldMark, Figure, IconDisc, KEEP_WORDS_CLASS, NeedChip, Note, goodIcon, tileToneClass, type NeedTone } from '../../../components/ui'
import type { Move } from '../../../domain/hq'
import { formatDucats, formatDucatsDelta, formatInt, formatRealShort } from '../../../lib/format'
import type { HqMove, HqRace, HqRisk, ShipRole, ShipRoleWhy } from '../../../lib/rpc'
import { properName, useT } from '../../../lib/i18n'
import { PortFlag } from '../../../live/PortFlag'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { KIND_ICON, ROLE_ICON, ROLE_WORD } from './jobMarks'
import { useServedPress } from './servedPress'
import { useMoveFolds } from './useMovePress'
import type { MoveData } from './useBoard'

// ONE MOVE AS A CARD (docs/design/hq-command-2026-11-23.md): the activity's glyph on a disc, what it is (whole names, never cut), the
// headline figure (coin, and coin per hour where the server serves one), and what it needs as marks: the fleet, the time, the cost, the
// pirate risk. The whole card is the one press (useMovePress.ts: a trade she buys for opens Assign, filled in; any other card commits
// its own act). There is no Repeat chip: Assign's Once / Repeat is that choice.
// EVERY CARD IS A SERVED MOVE (0480; H2, docs/design/hq-corp-2026-11-24.md: the client-made cards are deleted). Its figures are the
// server's; its RISK is a mark — a shield in the tone of the waters' danger, or the pirate in the danger tone when a bounty pirate's
// home or sea is on the passage — and a refusal of its act stands under it in the server's own words (servedPress.ts), the card kept.

/** A served risk as one mark: the pirate (danger) with a bounty on the way; else a shield, its tone the waters' danger level. */
function riskMark(r: HqRisk): { icon: 'pirate' | 'shield'; tone: NeedTone } {
  if (r.bounty !== null) return { icon: 'pirate', tone: 'danger' }
  return { icon: 'shield', tone: r.danger >= 4 ? 'danger' : r.danger === 3 ? 'warning' : 'muted' }
}

/** 0484: an Influence chip's tone and word by who leads that city this week: hers green, a rival's amber (a race to win), nobody muted. */
const RACE_TONE: Record<HqRace['lead'], NeedTone> = { mine: 'success', rival: 'warning', open: 'muted' }
const RACE_WORD = { mine: 'hq.raceMine', rival: 'hq.raceRival', open: 'hq.raceOpen' } as const

/** 0485: why a role is the pick, as its chip's word. */
const WHY_WORD: Record<ShipRoleWhy, 'hq.whyRaids' | 'hq.whyJobs' | 'hq.whyRoutes'> = { raids: 'hq.whyRaids', jobs: 'hq.whyJobs', routes: 'hq.whyRoutes' }

/** 0485: what a role gives, as its chip's figure and word: the guard's weight (pirates strike only within reach ÷ it), a share in %. */
function gainOf(role: ShipRole, gain: number): { fig: string; key: 'hq.gainGuard' | 'hq.gainFast' | 'hq.gainHold'; n: number } {
  if (role === 'guard') return { fig: `÷${formatInt(gain)}`, key: 'hq.gainGuard', n: gain }
  const pct = Math.round(gain * 100)
  return { fig: `+${formatInt(pct)}%`, key: role === 'fast' ? 'hq.gainFast' : 'hq.gainHold', n: pct }
}

export function MoveCard({
  move,
  onPress,
  inline = false,
  slot = false,
  mark = null,
}: {
  move: Move<MoveData>
  onPress: (m: MoveData) => void
  inline?: boolean
  /** The card stands in one of Best moves' three slots of one height (HqBoard.tsx): its tile fills the slot, and a refusal lies over
   *  the tile's foot instead of under it, so nothing on HQ grows. */
  slot?: boolean
  /** The number of the harbour this card sells at on Best moves' map (MovesMap.tsx `harbourMarks`); null: none drawn. */
  mark?: number | null
}) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  // WHOSE MOVE IT IS needs saying only when she has more than one fleet (HQ names a thing once: with one fleet, her row says it)
  const manyFleets = useWorld((s) => s.fleets.length > 1)
  const refusal = useServedPress((s) => s.refused[move.id] ?? null)
  const pending = useServedPress((s) => s.pending === move.id)
  const d = move.data
  const goodName = (code: string) => properName('good', code, goodByCode[code]?.name ?? code)
  // the card wears the fold mark when its press unfolds a sheet (useMovePress.ts), and not when it commits its own act
  const folds = useMoveFolds()(d)
  // a card is a served move; no other shape is built (useBoard.ts)
  if (d.kind !== 'served') return null
  const s = d.move

  function servedTitle(m: HqMove): string {
    switch (m.kind) {
      case 'trade':
        return t('hq.tradeTo', { good: goodName(m.needs.good ?? ''), port: portNameOf(portByCode, m.needs.to ?? '') })
      case 'request':
        return t('hq.fulfil', { good: goodName(m.needs.good ?? '') })
      case 'yard':
        // 0485 (lit): past the second hull, the yard's card is the next ship's, and names her role
        return m.role ? t('hq.nextShip') : t('hq.secondShip')
      case 'role':
        return t('hq.roleOf', { role: t(ROLE_WORD[m.needs.role ?? 'guard']), ship: m.needs.ship_name ?? '' })
      case 'land':
        return t('hq.collect', { good: goodName(m.needs.good ?? '') })
      case 'crew':
        return t('hq.hireCaptain')
      case 'invest':
        return t('hq.investIdle')
      case 'contract':
        return m.act.rpc === 'cmd.deliver_contract'
          ? t('hq.deliver', { good: goodName(m.needs.good ?? '') })
          : t('hq.carry', { good: goodName(m.needs.good ?? ''), port: portNameOf(portByCode, m.needs.to ?? '') })
    }
  }

const title = servedTitle(s)
  const fleetName = manyFleets ? (s.fleet_name ?? null) : null
  const headline =
    s.kind === 'yard'
      ? formatDucats(s.needs.cost ?? 0)
      : s.profit !== null
        ? formatDucatsDelta(s.profit)
        : s.kind === 'crew' && s.needs.wage !== undefined
          ? formatDucats(s.needs.wage)
          : null
  const tone = move.kind === 'trade' || move.kind === 'request' || move.kind === 'contract' || (s.kind === 'invest' && s.profit !== null) ? 'success' : 'ink'
  // what is moved: the good and its units (a trade, a request, Land's goods)
  const goods: { code: string; units: number | null } | null = s.needs.good ? { code: s.needs.good, units: s.needs.units ?? null } : null
  const cost = s.kind === 'trade' || s.kind === 'invest' ? (s.needs.cost ?? null) : null
  // a trade card's coin is what she buys the cargo for, said with the word Assign's foot says it with ("Buy"); an investment's is its cost
  const costWord = cost === null ? '' : s.kind === 'trade' ? `${t('corp.buy')} ${formatDucats(cost)}` : t('hq.cost', { n: formatDucats(cost) })
  // 0539: the run's upkeep and its parts, as the board serves them (the card's own figures); a trade card only
  const costs = s.kind === 'trade' ? (s.costs ?? null) : null
  const flag = s.kind === 'trade' || s.kind === 'contract' ? (s.needs.to ?? null) : null
  const risk = (s.kind === 'trade' || s.kind === 'contract') && s.risk ? riskMark(s.risk) : null
  // 0483: a contract to take loads at its harbour A (a chip when she lies elsewhere) and holds her collateral
  const loadAt = s.kind === 'contract' && s.act.rpc === 'cmd.take_contract' && s.needs.from && s.needs.from !== s.at ? s.needs.from : null
  const collateral = s.kind === 'contract' ? (s.needs.collateral ?? null) : null
  // 0484: what it adds for her country's weekly race (a trade or request in a contested city), in the tone of who leads there
  const race = s.race && s.race.points > 0 ? s.race : null
  const good = s.kind === 'trade' ? s.needs.good : undefined
  // 0485: a role card's role, why it is the pick and what it gives; the yard's card, the role the next hull should fill
  const roleCard = s.kind === 'role' && s.needs.role ? { role: s.needs.role, why: s.needs.why ?? null, n: s.needs.n ?? 0, gain: gainOf(s.needs.role, s.needs.gain ?? 0) } : null
  const nextRole = s.kind === 'yard' ? (s.role ?? null) : null

  return (
    <div className={slot ? 'relative h-full min-w-0' : 'flex min-w-0 flex-col gap-1'}>
      <button
        type="button"
        onClick={() => onPress(d)}
        {...(folds ? FOLD : {})}
        disabled={pending}
        aria-busy={pending || undefined}
        className={`grid w-full grid-cols-[auto_minmax(min-content,1fr)_auto] items-start gap-x-3 gap-y-1.5 rounded-tile p-3 text-left disabled:opacity-60 ${slot ? 'min-h-full content-start' : ''} ${tileToneClass(inline)}`}
        data-testid="hq-move"
        data-kind={move.kind}
        data-served="true"
        data-act={s.act.rpc}
        data-per-hour={move.perHour === null ? '' : String(Math.round(move.perHour))}
        data-fleet={move.fleet ?? undefined}
        data-good={good}
        data-units={s.kind === 'trade' ? (s.needs.units ?? undefined) : undefined}
        data-profit={s.kind === 'trade' ? (s.profit ?? undefined) : undefined}
        data-port={flag ?? undefined}
        data-danger={s.risk ? String(s.risk.danger) : undefined}
        data-race={race ? race.lead : undefined}
      >
        <IconDisc name={KIND_ICON[move.kind]} tone="accent" />
        <span className="flex min-w-0 items-center gap-1.5 self-center">
          {mark !== null && (
            <span
              className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-accent px-1 text-t-caption font-semibold tabular-nums text-bg"
              data-testid="hq-move-mark"
              data-mark={mark}
              title={t('corp.markOf', { n: mark })}
            >
              {mark}
            </span>
          )}
          {flag && <PortFlag code={flag} />}
          <span className={`${KEEP_WORDS_CLASS} text-t-body font-medium text-ink`} data-testid="hq-move-title">
            {title}
          </span>
        </span>
        {/* THE TITLE KEEPS ITS WORDS, THE FIGURE GIVES WAY (a 320-px glass: "Quicksilver" stood under "+27,583 / hour"): the title's column is
            never under its longest word, and the hour's figure turns at its space when the card is narrow */}
        <span className="flex items-center gap-1.5 self-center">
          <span className="flex flex-col items-end" data-testid="hq-move-figure">
            {headline !== null && <Figure value={headline} tone={tone} />}
            {move.perHour !== null && (
              <span className="text-right text-t-caption tabular-nums text-success">{t('hq.perHour', { n: formatDucatsDelta(move.perHour) })}</span>
            )}
          </span>
          {folds && <FoldMark />}
        </span>
        <span className="col-span-3 flex flex-wrap gap-1.5" data-testid="hq-move-needs">
          {fleetName && (
            <NeedChip icon="ship" label={t('hq.fleets')}>
              {fleetName}
            </NeedChip>
          )}
          {goods && (
            <NeedChip icon={goodIcon(goods.code, goodByCode[goods.code]?.category ?? '')} label={goodName(goods.code)}>
              {goods.units === null ? '—' : formatInt(goods.units)}
            </NeedChip>
          )}
          {move.seconds !== null && <NeedChip icon="history">{formatRealShort(move.seconds * 1000)}</NeedChip>}
          {cost !== null && (
            <NeedChip icon="coin" label={costWord}>
              {costWord}
            </NeedChip>
          )}
          {costs && (
            <NeedChip icon="coin" label={`${t('corp.upkeep')} ${formatDucats(costs.upkeep)}`}>
              <span data-testid="hq-move-upkeep" data-upkeep={costs.upkeep} data-sale={costs.sale}>{`${t('corp.upkeep')} ${formatDucats(costs.upkeep)}`}</span>
            </NeedChip>
          )}
          {loadAt && (
            <NeedChip icon="anchor" label={t('hq.loadAt', { port: portNameOf(portByCode, loadAt) })}>
              <span className="inline-flex items-center gap-1" data-testid="hq-move-load">
                <PortFlag code={loadAt} />
                {portNameOf(portByCode, loadAt)}
              </span>
            </NeedChip>
          )}
          {collateral !== null && collateral > 0 && (
            <span data-testid="hq-move-collateral" className="inline-flex">
              <NeedChip icon="pact" tone="warning" label={t('hq.collateral', { n: formatDucats(collateral) })}>
                {formatDucats(collateral)}
              </NeedChip>
            </span>
          )}
          {roleCard && (
            <span data-testid="hq-move-role" data-role={roleCard.role} className="inline-flex flex-wrap gap-1.5">
              <NeedChip icon={ROLE_ICON[roleCard.role]} tone="success" label={t(roleCard.gain.key, { n: roleCard.gain.n })}>
                {roleCard.gain.fig}
              </NeedChip>
              {roleCard.why && roleCard.n > 0 && <NeedChip icon="report" label={t(WHY_WORD[roleCard.why], { n: roleCard.n })}>{formatInt(roleCard.n)}</NeedChip>}
            </span>
          )}
          {nextRole && (
            <span data-testid="hq-move-next-role" data-role={nextRole} className="inline-flex">
              <NeedChip icon={ROLE_ICON[nextRole]} tone="accent" label={t('hq.roleNext', { role: t(ROLE_WORD[nextRole]) })}>
                {t(ROLE_WORD[nextRole])}
              </NeedChip>
            </span>
          )}
          {race && (
            <span data-testid="hq-move-race" data-lead={race.lead} className="inline-flex">
              <NeedChip
                icon="banner"
                tone={RACE_TONE[race.lead]}
                label={`${t('hq.influenceAdds', { n: formatInt(race.points) })} · ${t(RACE_WORD[race.lead])}`}
              >
                +{formatInt(race.points)}
              </NeedChip>
            </span>
          )}
          {s.risk && risk && (
            <span data-testid="hq-move-risk" data-risk={risk.icon} className="inline-flex">
              <NeedChip
                icon={risk.icon}
                tone={risk.tone}
                label={s.risk.bounty !== null ? `${s.risk.pirate ?? t('hq.pirateHaunt')} · ${t('hq.bounty', { n: formatDucats(s.risk.bounty) })}` : t('hq.danger', { n: s.risk.danger })}
              >
                {s.risk.bounty !== null ? formatDucats(s.risk.bounty) : t('hq.danger', { n: s.risk.danger })}
              </NeedChip>
            </span>
          )}
        </span>
        {costs && costs.upkeep > 0 && (
          <span className="col-span-3 min-w-0 text-t-caption tabular-nums text-ink-faint" data-testid="hq-move-split" data-tax={costs.tax} data-fees={costs.fees}>
            {`${t('hq.rateTax')} ${formatDucats(costs.tax)} · ${t('corp.fees')} ${formatDucats(costs.fees)}`}
          </span>
        )}
      </button>
      {refusal && (
        <div className={slot ? 'pointer-events-none absolute inset-x-0 bottom-0' : undefined}>
          <Note tone="danger" code={refusal.code} figures={refusal.figures} sea={refusal.sea} data-testid="hq-move-refusal">
          {refusal.sentence}
        </Note>
        </div>
      )}
    </div>
  )
}
