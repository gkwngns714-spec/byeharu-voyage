import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bar, Button, Chip, ChoiceRows, Figure, Note, Row, Skeleton, Stepper, Tray, categoryLabel, type TrayDetent } from '../components/ui'
import { findVerb, moveEstimate, orderText } from '../domain/order'
import { hasBuilding } from '../domain/port'
import { formatFixed, formatOfTotal, formatPrice, formatPriceDelta, formatPriceFigure, formatTons, formatUnits, tonsWord } from '../lib/format'
import { properName, useT } from '../lib/i18n'
import { cmdMoveCargo, type CargoFleet, type CargoLine, type CargoRead, type CargoStorage, type Refusal } from '../lib/rpc'
import type { SaleEstimate } from '../domain/order'
import { litAway, setFleetJob, useAwayReport, useJobEdits } from './useAwayReport'
import { cargoMoved, useCargo } from './useCargo'
import { useOrderPreview } from './useOrderPreview'
import { useSaleEstimate } from './useSaleEstimate'
import { useServedRead } from './useServedRead'
import { useStorage } from './useStorage'
import { useStoredSale } from './useStoredSale'
import { useWorld } from './worldStore'
import { worldLand, type LandView } from '../lib/rpc'
import { GoodRow } from '../components/goods'
import { routeShown } from '../app/navTabs'
import { shown } from '../app/launchList'
import { goodActions, type GoodAction } from './goodActions'
import { PricesPress } from './prices/PricesPress'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE ONE GOOD PANEL: Sell · Move · Prices · Info (owner row 406, Leg 2; PLAN.md "Where each new concept lives")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// THE ROW IS THE DESIGN SYSTEM'S (components/goods/GoodRow.tsx, pure props); THE PANEL IS HERE, in live/, because it reads the world
// and issues orders, and the design system knows nothing above it (tests/sections.spec.ts).
//
// Any good, wherever it is drawn as a good row (the Cargo tab, HQ's Production page), opens THIS panel: the slide-in panel at the
// window's right edge (`Tray mode="side"`), the good and where it lies at its head, and the same four actions under it. It is the
// one home of the two trays the Production page kept for itself until 2026-12-07 (its MoveTray and SellTray are deleted).
//
// EVERY FIGURE IS SERVED. The good, its units, what it cost and what it is worth are `world.cargo`'s line (live/useCargo.ts). A sale
// is the sale's own dry run (`cmd.preview` of the SELL line aboard; `cmd.preview_sell_stored` in a Storage). A move between a
// fleet and a Storage is the STORE / TAKE order, previewed by `cmd.preview`; between two fleets it is `cmd.move_cargo` (0562).
// The space bars "after" add the moved tons (units x the served tons a unit takes) to the served room: a picture of the press,
// and the server's own cap is still what decides (STORE refuses, TAKE and the move take what fits).
//
// MOVE LISTS ONLY WHERE IT CAN GO NOW: the Storage of the city she lies in, another fleet of hers in the same port; from a Storage,
// a fleet of hers lying in that city. A fleet at sea moves nothing and sells nothing (owner row 401), and says so.
// A STORAGE WITH NO FLEET IN ITS CITY: Sell stands (`cmd.sell_stored` asks no ship); where that city is the Land's harbour and the
// standing jobs are lit, "Haul home" gives a fleet the existing haul job for this good (cmd.set_fleet_job 'land', as HQ's Assign).
//
// PRICES is a door Leg 3 fills (one read of a good across her known cities, 0563): today it says what this line cost and what the
// city it is valued at bids, and opens the Markets.

/** Where a good lies: one of her fleets, or her Storage in one city. */
export type GoodAt = { kind: 'fleet'; fleetId: string } | { kind: 'storage'; portId: string }

export type { GoodAction } from './goodActions'

/** What was pressed: the good (its code), where it lies, and, from a face that knows it, the action and the place to open on. */
export interface GoodAsk {
  at: GoodAt
  code: string
  action?: GoodAction
  /** The destination to open Move on: a fleet's id, or 'storage'. */
  to?: string
}

type Source = { kind: 'fleet'; fleet: CargoFleet } | { kind: 'storage'; storage: CargoStorage }

function sourceOf(cargo: CargoRead, at: GoodAt): Source | null {
  if (at.kind === 'fleet') {
    const fleet = cargo.fleets.find((f) => f.id === at.fleetId)
    return fleet ? { kind: 'fleet', fleet } : null
  }
  const storage = cargo.storage.find((s) => s.port_id === at.portId)
  return storage ? { kind: 'storage', storage } : null
}

/** A STORE or TAKE between a fleet and this city's Storage that landed: the good, which way, the count, and the fleet. */
export interface GoodMoved {
  code: string
  move: 'put' | 'take'
  qty: number
  fleetId: string
}

export function GoodPanel({ ask, onMoved, onClose }: { ask: GoodAsk; onMoved?: (moved: GoodMoved) => void; onClose: () => void }) {
  const t = useT()
  const [detent, setDetent] = useState<TrayDetent>('half')
  const [chosen, setAction] = useState<GoodAction>(ask.action ?? 'move')
  // WHAT WAS JUST SOLD stands in the panel itself, so it is still said when the sale emptied the line (and its Sell body with it).
  const [sold, setSold] = useState<Sold | null>(null)
  const read = useCargo()
  const goods = useWorld((s) => s.goodByCode)
  const source = read.view ? sourceOf(read.view, ask.at) : null
  const line = (source?.kind === 'fleet' ? source.fleet.goods : source?.storage.goods)?.find((g) => g.good === ask.code) ?? null
  const name = line ? properName('good', line.good, line.name) : properName('good', ask.code, goods[ask.code]?.name ?? ask.code)
  const place = source === null ? '' : source.kind === 'fleet' ? source.fleet.name : t('cargo.storageOf', { city: source.storage.name })
  // A FLEET AT SEA sells nothing and moves nothing (owner row 401): her good's tray offers Prices only (UX plan B8); in port, all four
  const actions = goodActions(source?.kind === 'fleet' && !source.fleet.alongside)
  const action: GoodAction = actions.includes(chosen) ? chosen : actions[0]

  const frame = (body: ReactNode, pinned?: ReactNode) => (
    <Tray
      detent={detent}
      onDetentChange={(next) => (next === 'closed' ? onClose() : setDetent(next))}
      title={place || name}
      mode="side"
      action={pinned}
      data-testid="good-panel"
      data-good={ask.code}
      data-action={action}
    >
      {line && (
        <GoodRow
          good={{ code: line.good, name, category: line.category, goodClass: goods[line.good]?.class }}
          sub={<span className="block text-t-caption text-ink-faint">{formatUnits(Math.floor(line.qty))}</span>}
          value={<Figure value={formatPrice(Math.round(line.value))} />}
          hairline={false}
          end
          data-testid="good-panel-line"
          data-units={Math.floor(line.qty)}
        />
      )}
      {/* THE FOUR ACTIONS: the same four, in the same order, wherever a good is pressed. The chips wrap; nothing scrolls sideways. */}
      <div className="flex flex-wrap gap-2 pb-3 pt-1" role="group" aria-label={t('cargo.actions')} data-testid="good-actions">
        {actions.map((a) => (
          <Chip
            key={a}
            on={a === action}
            onClick={() => {
              setAction(a)
              setSold(null)
            }}
            data-testid={`good-action-${a}`}
          >
            {t(`cargo.${a}`)}
          </Chip>
        ))}
      </div>
      {body}
      {sold && (
        <Note tone="success" data-testid="storage-sold" data-units={sold.units}>
          {t('inn.sold', { units: formatUnits(sold.units), name })}
          {sold.total !== null ? ` · ${formatPriceDelta(sold.total)}` : ''}
        </Note>
      )}
    </Tray>
  )

  if (read.view === null) return frame(read.loading ? <Skeleton className="h-28 w-full" /> : <Note tone="danger">{t('cargo.failed')}</Note>)
  if (source === null || line === null) return frame(sold ? null : <Note tone="neutral" data-testid="good-panel-gone">{t('cargo.gone')}</Note>)
  const key = `${ask.code}:${ask.at.kind === 'fleet' ? ask.at.fleetId : ask.at.portId}`
  if (action === 'sell') return <SellGood key={key} source={source} line={line} name={name} frame={frame} onSold={setSold} />
  if (action === 'move') return <MoveGood key={key} cargo={read.view} source={source} line={line} name={name} to={ask.to} frame={frame} onMoved={onMoved} onClose={onClose} />
  if (action === 'prices') return frame(<GoodPrices source={source} line={line} />)
  return frame(<GoodInfo line={line} />)
}

type Frame = (body: ReactNode, pinned?: ReactNode) => ReactNode

/** A sale just made: the units, and what it paid where the door says so. */
type Sold = { units: number; total: number | null }

// ── SELL ───────────────────────────────────────────────────────────────────────────────────────

function SellGood({ source, line, name, frame, onSold }: { source: Source; line: CargoLine; name: string; frame: Frame; onSold: (sold: Sold | null) => void }) {
  const t = useT()
  // row 401: cargo on a ship at sea has no Sell
  if (source.kind === 'fleet' && !source.fleet.alongside) return frame(<Note tone="neutral" data-testid="good-sell-sea">{t('cargo.seaNoSale')}</Note>)
  return source.kind === 'fleet' ? (
    <SellAboard fleet={source.fleet} line={line} name={name} frame={frame} onSold={onSold} />
  ) : (
    <SellStored storage={source.storage} line={line} name={name} frame={frame} onSold={onSold} />
  )
}

/** The sale's own figures, as its dry run serves them: what it sells for, what it cost (only where it was bought: owner row 399),
 *  the tax, and the one profit (or, with no known cost, what she gets). A figure not answered yet is a moving placeholder, not a dash. */
function SaleLines({ est, loading }: { est: SaleEstimate | null; loading: boolean }) {
  const t = useT()
  const bought = est !== null && est.cost !== null && est.cost > 0
  const net = est !== null && est.total !== null ? est.total - (est.tax ?? 0) : null
  const wait = <Skeleton className="h-5 w-16" />
  return (
    <div className={`transition-opacity ${loading ? 'opacity-60' : ''}`} data-testid="storage-sell-lines">
      <Row
        label={t('inn.sells')}
        value={est?.total == null ? wait : <Figure value={formatPriceFigure(est.total)} />}
        data-testid="storage-sell-total"
        data-total={est?.total ?? undefined}
      />
      {bought && <Row label={t('trade.bought')} value={<Figure value={formatPriceFigure(est.cost as number)} />} data-testid="storage-sell-bought" />}
      {est !== null && est.tax !== null && est.tax > 0 && (
        <Row label={t('inn.tax')} value={<Figure value={formatPriceDelta(-est.tax)} />} data-testid="storage-sell-tax" />
      )}
      {bought && est.trip_net !== null ? (
        <Row
          label={t('inn.profit')}
          value={<Figure value={formatPriceDelta(est.trip_net)} tone={est.trip_net >= 0 ? 'success' : 'danger'} />}
          hairline={false}
          data-testid="storage-sell-profit"
        />
      ) : (
        <Row label={t('inn.youGet')} value={net === null ? wait : <Figure value={formatPriceDelta(net)} tone="success" />} hairline={false} data-testid="storage-sell-net" />
      )}
    </div>
  )
}

/** The count of a sale or a move: the one quantity control, All where the most is everything there is. */
function Count({ value, onChange, max, name }: { value: number; onChange: (n: number) => void; max: number; name: string }) {
  const t = useT()
  return (
    <div className="py-3">
      <Stepper
        value={value}
        onChange={onChange}
        max={max}
        min={max > 0 ? 1 : 0}
        step={1}
        unit={t('trade.unitsUnit')}
        label={t('inn.unitsOf', { name })}
        most="all"
        data-testid="storage-qty"
      />
    </div>
  )
}

/** A GOOD ON BOARD, SOLD WHERE SHE LIES: the SELL line the Trade desk issues, previewed by the same dry run. All she carries is
 *  asked as the grammar's ALL (0497: the server sells what the market takes today). */
function SellAboard({ fleet, line, name, frame, onSold }: { fleet: CargoFleet; line: CargoLine; name: string; frame: Frame; onSold: (sold: Sold | null) => void }) {
  const t = useT()
  const there = Math.floor(line.qty)
  const [qty, setQty] = useState<number | null>(null)
  const [sending, setSending] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const issue = useWorld((s) => s.issue)
  const verbs = useWorld((s) => s.snapshot?.verbs)
  const hers = useWorld((s) => s.fleets.find((f) => f.id === fleet.id) ?? null)
  const spec = findVerb(verbs ?? [], 'SELL')
  const chosen = Math.max(0, Math.min(qty ?? there, there))
  const all = chosen > 0 && chosen === there
  return hers === null ? (
    frame(<Skeleton className="h-28 w-full" />)
  ) : (
    <SellAboardBody
      frame={frame}
      lines={(est, loading) => (
        <>
          <Row label={t('inn.onBoard')} value={<Figure value={formatUnits(there)} size="figure" />} data-testid="storage-sell-kept" />
          <Count value={chosen} onChange={setQty} max={there} name={name} />
          <SaleLines est={est} loading={loading} />
          {est !== null && est.qty !== null && est.qty < chosen && !loading && (
            <Note tone="warning" data-testid="storage-sell-fits">
              {t('inn.sellN', { units: formatUnits(est.qty) })}
            </Note>
          )}
          {refusal && (
            <Note tone="danger" code={refusal.code} figures={refusal.figures} data-testid="storage-sell-refusal">
              {refusal.sentence}
            </Note>
          )}
        </>
      )}
      fleet={hers}
      code={line.good}
      chosen={chosen}
      all={all}
      sending={sending}
      onSell={(units) => {
        if (spec === undefined) return
        setSending(true)
        setRefusal(null)
        onSold(null)
        void (async () => {
          const okay = await issue(fleet.id, orderText(spec, { good: line.good, qty: all ? 'ALL' : String(chosen) }, null), null)
          setSending(false)
          if (okay) {
            onSold({ units, total: null })
            setQty(null)
            cargoMoved()
          } else setRefusal(useWorld.getState().refusal)
        })()
      }}
    />
  )
}

/** Split from SellAboard so the dry run's hook is called only once her fleet's own view is in hand. */
function SellAboardBody({
  frame,
  lines,
  fleet,
  code,
  chosen,
  all,
  sending,
  onSell,
}: {
  frame: Frame
  lines: (est: SaleEstimate | null, loading: boolean) => ReactNode
  fleet: Parameters<typeof useSaleEstimate>[0]
  code: string
  chosen: number
  all: boolean
  sending: boolean
  onSell: (units: number) => void
}) {
  const t = useT()
  const { preview, previewLoading } = useSaleEstimate(fleet, 'sell', code, chosen, all)
  const units = preview?.qty ?? chosen
  const live = chosen > 0 && !sending && preview !== null && !previewLoading
  return frame(
    lines(preview, previewLoading),
    <Button variant="primary" className="w-full" busy={sending} busyLabel={t('inn.sending')} disabled={!live} onClick={() => onSell(units)} data-testid="storage-sell-act">
      {t('inn.sellN', { units: formatUnits(units) })}
    </Button>,
  )
}

/** A STORED GOOD, SOLD AT ITS CITY'S MARKET (0548; owner row 401): the count, the sale's own dry run, one button. No ship is asked.
 *  All she keeps is asked as "all": the server sells what the day's allowance takes. */
function SellStored({ storage, line, name, frame, onSold }: { storage: CargoStorage; line: CargoLine; name: string; frame: Frame; onSold: (sold: Sold | null) => void }) {
  const t = useT()
  const inStorage = Math.floor(line.qty)
  const [qty, setQty] = useState<number | null>(null)
  const [sending, setSending] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const sellStored = useWorld((s) => s.sellStored)

  const chosen = Math.max(0, Math.min(qty ?? inStorage, inStorage))
  const all = chosen > 0 && chosen === inStorage
  const dry = useStoredSale(storage.port_id, line.good_id, chosen, all)
  const est = dry.estimate
  const refused = dry.refusal !== null && dry.refusal.source !== 'fault'
  const live = chosen > 0 && !sending && !refused
  const units = est?.qty ?? chosen

  const send = () => {
    if (!live) return
    setSending(true)
    setRefusal(null)
    onSold(null)
    void (async () => {
      const done = await sellStored(storage.port_id, line.good_id, all ? null : chosen)
      setSending(false)
      if (done) {
        onSold(done)
        setQty(null)
        cargoMoved()
      } else setRefusal(useWorld.getState().refusal)
    })()
  }

  return frame(
    <>
      <Row label={t('inn.inStorage')} value={<Figure value={formatUnits(inStorage)} size="figure" />} data-testid="storage-sell-kept" />
      <Count value={chosen} onChange={setQty} max={inStorage} name={name} />
      <SaleLines est={est} loading={dry.loading} />
      {/* the day's allowance took fewer than she asked: said in units, as a Take that does not fit is */}
      {est !== null && est.qty !== null && est.qty < chosen && !dry.loading && (
        <Note tone="warning" data-testid="storage-sell-fits">
          {t('inn.sellN', { units: formatUnits(est.qty) })}
        </Note>
      )}
      {dry.refusal && (
        <Note tone="warning" code={dry.refusal.code} figures={dry.refusal.figures} data-testid="storage-preview-refusal">
          {dry.refusal.sentence}
        </Note>
      )}
      {refusal && (
        <Note tone="danger" code={refusal.code} figures={refusal.figures} data-testid="storage-sell-refusal">
          {refusal.sentence}
        </Note>
      )}
    </>,
    <Button variant="primary" className="w-full" busy={sending} busyLabel={t('inn.sending')} disabled={!live} onClick={send} data-testid="storage-sell-act">
      {t('inn.sellN', { units: formatUnits(units) })}
    </Button>,
  )
}

// ── MOVE ───────────────────────────────────────────────────────────────────────────────────────

/** A place the good can go now: a Storage or a fleet, with its room in tons. */
interface Dest {
  id: string
  kind: 'storage' | 'fleet'
  name: string
  used: number
  cap: number
}

const STORAGE = 'storage'

function fleetDest(f: CargoFleet): Dest {
  return { id: f.id, kind: 'fleet', name: f.name, used: Math.max(0, f.hold.cap - f.hold.free), cap: f.hold.cap }
}

/** The room a place has after `delta` tons arrive (or leave, negative): "<name> after  390 / 500 tons" over its bar, the change washed in. */
function SpaceAfter({ name, used, cap, delta, testid }: { name: string; used: number; cap: number; delta: number; testid: string }) {
  const t = useT()
  const after = Math.max(0, used + delta)
  return (
    <div className="pb-2" data-testid={testid} data-after={Math.round(after * 10) / 10}>
      <Row
        end
        label={t('cargo.after', { name })}
        tone="muted"
        value={<Figure value={formatOfTotal(after, cap)} unit={tonsWord(cap)} />}
        hairline={false}
      />
      <Bar
        pct={cap > 0 ? (used / cap) * 100 : 0}
        pending={cap > 0 ? (delta / cap) * 100 : 0}
        tone={after > cap ? 'warning' : 'accent'}
        label={t('cargo.after', { name })}
      />
    </div>
  )
}

function MoveGood({
  cargo,
  source,
  line,
  name,
  to,
  frame,
  onMoved,
  onClose,
}: {
  cargo: CargoRead
  source: Source
  line: CargoLine
  name: string
  to?: string
  frame: Frame
  onMoved?: (moved: GoodMoved) => void
  onClose: () => void
}) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const giver = source.kind === 'fleet' ? source.fleet : null
  const port = giver ? giver.port : { id: source.kind === 'storage' ? source.storage.port_id : '', code: source.kind === 'storage' ? source.storage.port : '', name: source.kind === 'storage' ? source.storage.name : '' }
  const docked = giver === null || (giver.alongside && giver.port !== null)
  const there = Math.floor(line.qty)

  // THE CITY'S STORAGE as a place to put it: asked of the city itself (world.warehouse: its room, and whether it keeps one for her),
  // because world.cargo lists a Storage only where she already keeps something.
  const keeps = giver !== null && docked && port !== null && hasBuilding(portByCode[port.code], 'warehouse')
  const shed = useStorage(keeps && port ? port.id : null, giver?.id ?? null)
  const storageDest: Dest | null =
    keeps && port && shed.view && shed.view.tier !== null
      ? { id: STORAGE, kind: 'storage', name: t('cargo.storageOf', { city: port.name }), used: shed.view.used, cap: shed.view.cap }
      : null
  const fleets = docked && port ? cargo.fleets.filter((f) => f.id !== giver?.id && f.alongside && f.port?.id === port.id) : []
  const dests: Dest[] = [...(storageDest ? [storageDest] : []), ...fleets.map(fleetDest)]

  const [picked, setPicked] = useState<string | null>(to ?? null)
  const dest = dests.find((d) => d.id === picked) ?? dests[0] ?? null
  const [qty, setQty] = useState<number | null>(null)
  const [sending, setSending] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  // 0609: a STORE or TAKE runs AT ONCE (cmd.move_stored). Through the order door it was queued behind a Repeat fleet's waiting orders:
  // the tray closed, nothing was stored and nothing said so (the play-test of 2026-12-28, 2 of 2).
  const moveStored = useWorld((s) => s.moveStored)
  const refresh = useWorld((s) => s.refresh)
  const verbs = useWorld((s) => s.snapshot?.verbs)
  const chosen = Math.max(0, Math.min(qty ?? there, there))

  // A FLEET AND A STORAGE: the STORE / TAKE order (the one storage door), previewed. TWO FLEETS: cmd.move_cargo (0562).
  const way: 'put' | 'take' | 'pass' | null = dest === null ? null : dest.kind === 'storage' ? 'put' : giver === null ? 'take' : 'pass'
  const spec = way === 'put' || way === 'take' ? findVerb(verbs ?? [], way === 'put' ? 'STORE' : 'TAKE') : undefined
  const orderFleet = way === 'put' ? giver?.id : way === 'take' ? dest?.id : undefined
  const text = spec !== undefined && orderFleet !== undefined && chosen > 0 ? orderText(spec, { good: line.good, qty: String(chosen) }, null) : null
  const preview = useOrderPreview(orderFleet ?? '', text)
  const est = preview.estimate ? moveEstimate(preview.estimate) : null
  // what the taker's room takes: the dry run's own count for a TAKE; between two fleets, the served free room over a unit's tons
  const room = dest ? dest.cap - dest.used : 0
  const fits = way === 'take' && est?.qty != null ? est.qty : way === 'pass' && line.bulk > 0 ? Math.min(chosen, Math.max(0, Math.floor(room / line.bulk + 1e-9))) : chosen
  const tons = fits * line.bulk
  const live = dest !== null && chosen > 0 && !sending && (way === 'pass' ? fits > 0 : text !== null && preview.refusal === null)

  const send = () => {
    if (!live || dest === null) return
    setSending(true)
    setRefusal(null)
    void (async () => {
      let refused: Refusal | null = null
      if (way === 'pass' && giver) {
        const r = await cmdMoveCargo(giver.id, dest.id, line.good_id, chosen === there ? null : chosen)
        if (r.ok) await refresh()
        else refused = r.refusal
      } else if (text !== null && orderFleet !== undefined) {
        if (!(await moveStored(orderFleet, text))) refused = useWorld.getState().refusal
      }
      setSending(false)
      if (refused === null) {
        cargoMoved()
        if ((way === 'put' || way === 'take') && orderFleet !== undefined) onMoved?.({ code: line.good, move: way, qty: chosen, fleetId: orderFleet })
        onClose()
      } else setRefusal(refused)
    })()
  }

  if (!docked) return frame(<Note tone="neutral" data-testid="good-move-sea">{t('cargo.seaNoMove')}</Note>)
  if (giver !== null && keeps && shed.view === null && shed.loading && dests.length === 0) return frame(<Skeleton className="h-28 w-full" />)
  if (dest === null) {
    return frame(
      <>
        <Note tone="neutral" data-testid="good-move-none">
          {giver === null ? t('cargo.noFleet', { city: port?.name ?? '' }) : t('cargo.nowhere')}
        </Note>
        {source.kind === 'storage' && <HaulHome storage={source.storage} line={line} />}
      </>,
    )
  }

  const giverSide: Dest = giver ? fleetDest(giver) : { id: STORAGE, kind: 'storage', name: t('cargo.storageOf', { city: port?.name ?? '' }), used: source.kind === 'storage' ? source.storage.used : 0, cap: source.kind === 'storage' ? source.storage.cap : 0 }
  return frame(
    <>
      <ChoiceRows<string>
        label={t('cargo.moveTo')}
        value={dest.id}
        onChange={(id) => {
          setPicked(id)
          setRefusal(null)
        }}
        rows={dests.map((d) => ({
          value: d.id,
          label: d.name,
          hint: `${formatOfTotal(d.used, d.cap)} ${tonsWord(d.cap)}`,
          figure: <Figure value={t('cargo.free', { tons: formatTons(Math.max(0, d.cap - d.used), 0) })} tone="faint" />,
          testid: `good-move-to-${d.kind === 'storage' ? STORAGE : d.id}`,
        }))}
        data-testid="good-move-to"
      />
      <Count value={chosen} onChange={setQty} max={there} name={name} />
      <SpaceAfter name={dest.name} used={dest.used} cap={dest.cap} delta={tons} testid="good-move-taker" />
      <SpaceAfter name={giverSide.name} used={giverSide.used} cap={giverSide.cap} delta={-tons} testid="good-move-giver" />
      {/* the taker's room takes fewer than she asked: said in units; the rest stays where it is */}
      {fits < chosen && (way !== 'take' || est !== null) && (
        <Note tone="warning" data-testid="storage-fits">
          {t('inn.onlyFit', { units: formatUnits(fits) })}
        </Note>
      )}
      {preview.refusal && (
        <Note tone="warning" code={preview.refusal.code} figures={preview.refusal.figures} data-testid="storage-preview-refusal">
          {preview.refusal.sentence}
        </Note>
      )}
      {/* The one rule a player must know about storage, said where it applies and nowhere else. */}
      {way === 'put' && <Row label={t('inn.pickupHere')} tone="muted" hairline={false} />}
      {refusal && (
        <Note tone="danger" code={refusal.code} figures={refusal.figures} data-testid="good-move-refusal">
          {refusal.sentence}
        </Note>
      )}
    </>,
    <Button variant="primary" className="w-full" busy={sending} busyLabel={t('inn.sending')} disabled={!live} onClick={send} data-testid="storage-act" data-way={way ?? undefined}>
      {way === 'put'
        ? t('inn.putN', { units: formatUnits(chosen) })
        : way === 'take'
          ? t('inn.takeN', { units: formatUnits(chosen) })
          : t('cargo.moveN', { units: formatUnits(fits) })}
    </Button>,
  )
}

/** A STORAGE WITH NO FLEET IN ITS CITY, where that city is the Land's harbour: the existing haul job (0481, cmd.set_fleet_job 'land',
 *  HQ's "Haul home") given to one of her fleets for this good. Drawn only while the Land and the standing jobs are lit; elsewhere no
 *  job brings a Storage's goods away, and nothing is offered. */
function HaulHome({ storage, line }: { storage: CargoStorage; line: CargoLine }) {
  const landLit = useWorld((s) => shown('land') && s.snapshot?.config.land_enabled === true)
  return landLit ? <HaulHomeLit storage={storage} line={line} /> : null
}

function HaulHomeLit({ storage, line }: { storage: CargoStorage; line: CargoLine }) {
  const t = useT()
  const fleets = useWorld((s) => s.fleets)
  const land = useServedRead<LandView>('land:mining', () => worldLand('mining'), { name: 'worldLand', keep: true, trigger: 0 }).view
  const jobs = litAway(useAwayReport().view)
  const pending = useJobEdits((s) => s.pending)
  const [picked, setPicked] = useState<string | null>(null)
  const [set, setSet] = useState<string | null>(null)
  const fleet = fleets.find((f) => f.id === picked) ?? fleets[0] ?? null
  const key = `haul:${line.good}`
  const refused = useJobEdits((s) => s.refused[key])
  if (!jobs || !land || !land.enabled || !land.company || land.home.port !== storage.port || fleet === null) return null
  return (
    <div className="pt-3" data-testid="good-haul">
      <ChoiceRows<string>
        label={t('cargo.bringWho')}
        value={fleet.id}
        onChange={setPicked}
        rows={fleets.map((f) => ({ value: f.id, label: f.name, testid: `good-haul-${f.id}` }))}
      />
      <Button
        variant="primary"
        className="mt-3 w-full"
        busy={pending === key}
        disabled={pending !== null}
        onClick={() => {
          void (async () => {
            if (await setFleetJob(fleet.id, 'land', { good: line.good }, key)) setSet(fleet.name)
          })()
        }}
        data-testid="good-haul-act"
      >
        {t('corp.haul')}
      </Button>
      {set !== null && (
        <Note tone="success" data-testid="good-haul-set">
          {t('cargo.bringSet', { fleet: set })}
        </Note>
      )}
      {refused && (
        <Note tone="danger" code={refused.code} figures={refused.figures}>
          {refused.sentence}
        </Note>
      )}
    </div>
  )
}

// ── PRICES (a door Leg 3 fills) AND INFO ────────────────────────────────────────────────────────

/** What this line cost and what the city it is valued at bids now (world.cargo's own figures), and the door to the Markets.
 *  LEG 3 FILLS THIS: the one read of a good across her known cities (0563) takes this body's place; the door and its place stay. */
function GoodPrices({ source, line }: { source: Source; line: CargoLine }) {
  const t = useT()
  const navigate = useNavigate()
  const portByCode = useWorld((s) => s.portByCode)
  const goodId = useWorld((s) => s.goodByCode[line.good]?.id ?? null)
  const at = source.kind === 'storage' ? source.storage.name : source.fleet.valued_at ? (portByCode[source.fleet.valued_at]?.name ?? source.fleet.valued_at) : null
  return (
    <div data-testid="good-prices">
      {line.paid !== null && line.paid > 0 && <Row label={t('cargo.paidEach')} value={<Figure value={formatPrice(line.paid)} />} data-testid="good-prices-paid" />}
      {line.bid !== null && at !== null ? (
        <Row label={t('cargo.priceHere', { city: at })} value={<Figure value={formatPrice(line.bid)} />} data-testid="good-prices-bid" />
      ) : (
        <Row label={t('cargo.priceNone')} tone="muted" />
      )}
      <Row label={t('cargo.worth')} value={<Figure value={formatPrice(Math.round(line.value))} />} hairline={false} />
      {/* the good across every city she knows a price of: the one Prices table (live/prices/PricesPanel.tsx) */}
      {goodId && <PricesPress good={goodId} fleet={source.kind === 'fleet' ? source.fleet.id : null} className="mt-3 w-full" data-testid="good-prices-table" />}
      {routeShown('/stats') && (
        <Button variant="secondary" className="mt-3 w-full" onClick={() => navigate('/stats?face=markets')} data-testid="good-prices-door">
          {t('cargo.markets')}
        </Button>
      )}
    </div>
  )
}

function GoodInfo({ line }: { line: CargoLine }) {
  const t = useT()
  const navigate = useNavigate()
  return (
    <div data-testid="good-info">
      <Row label={t('cargo.kind')} value={categoryLabel(line.category)} />
      <Row label={t('cargo.units')} value={<Figure value={formatUnits(Math.floor(line.qty))} />} />
      <Row label={t('cargo.tonsEach')} value={<Figure value={formatFixed(line.bulk, 2)} />} />
      <Row label={t('cargo.tons')} value={<Figure value={formatTons(line.tuns, 1)} />} />
      {line.cost !== null && line.cost > 0 && <Row label={t('cargo.cost')} value={<Figure value={formatPrice(Math.round(line.cost))} />} />}
      <Row label={t('cargo.worth')} value={<Figure value={formatPrice(Math.round(line.value))} />} hairline={false} />
      {routeShown('/compendium') && (
        <Button variant="secondary" className="mt-3 w-full" onClick={() => navigate('/compendium')} data-testid="good-info-door">
          {t('cargo.codex')}
        </Button>
      )}
    </div>
  )
}

