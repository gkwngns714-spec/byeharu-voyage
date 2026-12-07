import { useState, type ReactNode } from 'react'
import {
  ActCell,
  Bar,
  Button,
  Card,
  CargoBar,
  Clip,
  Empty,
  Figure,
  GoodKind,
  Note,
  PageThree,
  Row,
  Segmented,
  Skeleton,
  Stepper,
  Tray,
  goodClassRow,
  type TrayDetent,
} from '../components/ui'
import { fleetHoldBreakdown, fleetHoldTotal, fleetHoldUsed } from '../domain/fleet'
import { findVerb, moveEstimate, orderText, useCommandDraft } from '../domain/order'
import { hasBuilding } from '../domain/port'
import { formatFixed, formatOfTotal, formatPriceDelta, formatPriceFigure, formatTons, formatUnits, tonsWord } from '../lib/format'
import type { FleetView, Refusal, SnapshotPort, StoredGood } from '../lib/rpc'
import { PortForge } from './PortForge'
import { useForge } from './useForge'
import { useOrderPreview } from './useOrderPreview'
import { useStorage } from './useStorage'
import { useStoredSale } from './useStoredSale'
import { useWorld } from './worldStore'
import { useT } from '../lib/i18n'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// PRODUCTION — storage, cargo and recipes on one page of the HQ
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, 2026-11-06: *"On HQ, merge storage and forge. left side is storage, center is cargo, right side is recipes. i should be
// able to move cargo - storage. then once the production is made on right, i should also move from recipe - cargo."* The tab's word is
// Production (owner, the same day); the three columns keep their own: Storage, Cargo, Recipes.
//
// ── THE TWO VERBS ARE THE ONLY MOVERS ──────────────────────────────────────────────────────────
// `STORE <good> <n>` (cargo to storage) and `TAKE <good> <n>` (storage to cargo), 0070's orders, previewed by `cmd.preview` and issued by
// `cmd.issue`. There is no third path. A recipe draws from this city's storage and its product lands there (`cmd.forge_good`, 0281), so
// a Finished line IS a stored line and its move IS a `TAKE`. The forge is instant: no job, no timer, so nothing is "in production".
//
// ── WHAT FINISHED MEANS ────────────────────────────────────────────────────────────────────────
// A stored good that a recipe here makes. The server keeps no mark of how a stored good got there, so a made good bought and stored
// reads as Finished too. Both reads are the server's; nothing is worked out but which served line goes under which heading.
//
// ── ONE READ, THREE COLUMNS ────────────────────────────────────────────────────────────────────
// `world.warehouse` serves storage and cargo in one read, so the two cannot disagree. Picking a fleet is a new subject and its cargo is
// asked for; storage is the same whichever fleet is asked about, so it stays on screen while the answer is on the wire (owner's law:
// a press restructures nothing). The fleet in hand is the command draft's one selection, the one the desk and the Map write.
//
// ── THE COLUMNS ARE ALL MOUNTED ────────────────────────────────────────────────────────────────
// From 1,024 px three across (`PageThree`). Below it one at a time under a fixed segmented control; the others are hidden by CSS, so
// the width is read once, by the stylesheet. The tray is `fixed`, so a press moves nothing in the lists.
//
// ── A STORED GOOD IS ALSO SOLD HERE (0548; owner, 2026-12-07: "if it is in storage, i should be able to sell this") ───────────────
// `cmd.sell_stored` sells what she keeps in this city's Storage to this city's market, no ship asked. A stored line's tray has two
// sides, Take on board and Sell; with no ship here it has Sell alone (the line was dead, "no ship here"). The figures before the press
// are the sale's own dry run (useStoredSale). Goods on board are not sold from this page: a ship sells on Trade, in port.
//
// ── WHAT THIS FILE DOES NOT KNOW ───────────────────────────────────────────────────────────────
// How big the storage is, whether a cargo fits, what a recipe needs. All are the verbs' rules and arrive answered or refused.

type Move = 'put' | 'take' | 'sell'
type Column = 'storage' | 'cargo' | 'recipes'
type Open = { kind: 'move'; code: string; move: Move } | { kind: 'recipe'; product: string }

/** Tons a served line takes: the server's own `tuns` for a stored line; a hold line carries `bulk` and no `tuns` (0070). */
function tonsOf(g: StoredGood): number {
  return g.tuns ?? g.qty * g.bulk
}

export function PortProduction({
  port,
  docked,
}: {
  port: SnapshotPort
  /** Your fleets lying here. Storage is only reachable from one (0070). */
  docked: readonly FleetView[]
}) {
  const t = useT()
  const draftFleetId = useCommandDraft((s) => s.fleetId)
  const selectFleet = useCommandDraft((s) => s.selectFleet)
  const fleet = docked.find((f) => f.id === draftFleetId) ?? docked[0] ?? null

  // A MOVE JUST SENT (owner row 406, Leg 0): the read is asked again at once (`moves`), and until its answer lands the two lists
  // already show the move (`moved`: the count she confirmed, off one side and onto the other), so a good put into storage is not
  // still listed in Cargo
  const [moves, setMoves] = useState(0)
  const [moved, setMoved] = useState<{ code: string; move: 'put' | 'take'; qty: number; from: unknown } | null>(null)
  const read = useStorage(port.id, fleet?.id ?? null, moves)
  const forge = useForge(port.id)
  // STORAGE STAYS ON SCREEN WHILE ANOTHER FLEET'S CARGO IS ASKED FOR (header). React's own "previous answer" pattern.
  const [kept, setKept] = useState(read.view)
  if (read.view !== null && read.view !== kept) setKept(read.view)
  const shed = read.view ?? (read.loading ? kept : null)

  const [column, setColumn] = useState<Column>('storage')
  const [open, setOpen] = useState<Open | null>(null)

  const pendingMove = moved !== null && moved.from === read.view ? moved : null
  const after = (list: readonly StoredGood[], side: 'put' | 'take'): StoredGood[] =>
    pendingMove === null
      ? [...list]
      : list.flatMap((g) => {
          if (g.good !== pendingMove.code) return [g]
          const qty = g.qty + (pendingMove.move === side ? -pendingMove.qty : pendingMove.qty)
          return qty > 0 ? [{ ...g, qty, tuns: g.tuns === undefined ? undefined : qty * g.bulk }] : []
        })
  // a stored line is taken from by a TAKE; a hold line by a PUT
  const stored = after(shed?.stored ?? [], 'take')
  const aboard = after(read.view?.aboard ?? [], 'put')
  // THE SUPPLIES ARE IN THE SAME HOLD (DESIGN C.3) and the bar counts them (`fleetHoldUsed`: goods and supplies), so the list says them too:
  // a goods-only list read "Cargo empty." under "4 / 180 tons" (the drive audit's D4, 2026-11-08). The same fold the Fleets page draws.
  const supplies = fleet ? fleetHoldBreakdown(fleet).provisionsT : 0
  const free = shed ? Math.max(0, shed.cap - shed.used) : 0
  const products = new Set((forge.view?.recipes ?? []).map((r) => r.product))
  const finished = stored.filter((g) => products.has(g.good))
  const held = open?.kind === 'move' ? open : null
  const pickMove = (code: string, move: Move) => setOpen({ kind: 'move', code, move })
  const shown = (id: Column) => (column === id ? 'min-w-0' : 'hidden min-w-0 lg:block')

  // The world is re-read every few seconds; a line the re-read emptied on both sides takes its tray with it.
  const heldStored = held ? stored.find((g) => g.good === held.code) : undefined
  const heldAboard = held ? aboard.find((g) => g.good === held.code) : undefined
  const heldLine = heldStored ?? heldAboard

  return (
    // Below lg one column stands at a time and HQ is taller than the glass: the face holds a glass of height, or a shorter column would
    // shrink the page under its own scroll and slide the control being pressed (city.production.spec).
    <div className="flex min-h-dvh flex-col gap-3 lg:min-h-0" data-testid="port-production">
      <Segmented<Column>
        fill
        className="lg:hidden"
        label={t('city.production')}
        segments={[
          { id: 'storage', label: t('city.storage') },
          { id: 'cargo', label: t('city.cargo') },
          { id: 'recipes', label: t('city.recipes') },
        ]}
        value={column}
        onChange={setColumn}
      />

      <PageThree data-testid="production-columns">
        <div className={shown('storage')}>
          <Card icon="crate" title={t('city.storage')} data-testid="production-storage">
            <div className="@container min-w-0">
              {!hasBuilding(port, 'warehouse') ? (
                <Note tone="neutral">{t('inn.noStorage')}</Note>
              ) : !shed ? (
                read.loading ? <Skeleton className="h-28 w-full" /> : <Note tone="neutral">{t('inn.noStorage')}</Note>
              ) : (
                <>
                  <Row
                    label={t('inn.space')}
                    value={<Figure value={formatOfTotal(shed.used, shed.cap)} unit={t('trade.tonsUnit')} size="figure" />}
                    hairline={false}
                    data-testid="storage-space"
                  />
                  <Bar
                    pct={shed.cap > 0 ? (shed.used / shed.cap) * 100 : 0}
                    tone={free > 0 ? 'accent' : 'warning'}
                    label={t('inn.howFull')}
                  />
                  {stored.length === 0 ? (
                    // an empty store is a drawn crate over its one word (visual pass 2): it was a grey "Empty" under the bar
                    <Empty icon="crate" className="mt-3">
                      {t('inn.nothing')}
                    </Empty>
                  ) : (
                    stored.map((g, i) => (
                      // 0548: with a ship here the line opens on Take (its tray has Sell beside it); with none it is sold
                      <GoodRow
                        key={g.good}
                        good={g}
                        act={fleet ? t('inn.take') : t('inn.sell')}
                        dead={null}
                        selected={held?.code === g.good && held.move !== 'put'}
                        onPress={() => pickMove(g.good, fleet ? 'take' : 'sell')}
                        hairline={i < stored.length - 1}
                        testid="storage-row"
                        cellTestid={`storage-take-${g.good}`}
                      />
                    ))
                  )}
                </>
              )}
            </div>
          </Card>
        </div>

        <div className={shown('cargo')}>
          <Card icon="hold" title={t('city.cargo')} data-testid="production-cargo">
            <div className="@container min-w-0">
              {fleet === null ? (
                <Note tone="neutral">{t('inn.noShip')}</Note>
              ) : (
                <>
                  {docked.length > 1 ? (
                    // FLEETS' NAMES, WHOLE (2026-11-14): eight fleets stood in four 76-px columns, "Nossa Senhora da Estrela" on four lines. Two to a line, so a two-word name is one line.
                    <Segmented<string>
                      fill
                      words={2}
                      className="mb-3"
                      label={t('command.fleets')}
                      segments={docked.map((f) => ({ id: f.id, label: f.name }))}
                      value={fleet.id}
                      onChange={selectFleet}
                    />
                  ) : (
                    <p className="mb-1 text-t-label text-ink-muted" data-testid="production-fleet">{fleet.name}</p>
                  )}
                  {/* bare: the card's own title already says Cargo (2026-11-15 owner: shorter words) */}
                  <CargoBar used={fleetHoldUsed(fleet)} total={fleetHoldTotal(fleet)} free={fleet.free_hold} bare className="py-2" />
                  {read.view === null ? (
                    read.loading ? <Skeleton className="h-28 w-full" /> : null
                  ) : aboard.length === 0 && supplies <= 0 ? (
                    <Row label={t('city.cargoEmpty')} tone="muted" hairline={false} />
                  ) : (
                    <>
                      {aboard.map((g, i) => (
                        <GoodRow
                          key={g.good}
                          good={g}
                          act={t('inn.put')}
                          dead={null}
                          selected={held?.code === g.good && held.move === 'put'}
                          onPress={() => pickMove(g.good, 'put')}
                          hairline={i < aboard.length - 1 || supplies > 0}
                          testid="cargo-row"
                          cellTestid={`storage-put-${g.good}`}
                        />
                      ))}
                      {/* The supplies' tons, a plain line: no act, since supplies are not stored (STORE and TAKE move goods). */}
                      {supplies > 0 && (
                        <Row
                          label={t('fleets.holdProvisions')}
                          value={<Figure value={formatFixed(supplies, 1)} unit={tonsWord(supplies)} />}
                          hairline={false}
                          data-testid="cargo-supplies"
                        />
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          </Card>
        </div>

        <div className={shown('recipes')}>
          <Card icon="mallet" title={t('city.recipes')} data-testid="production-recipes">
            <div className="@container min-w-0">
              <h3 className="pb-1 text-t-body font-semibold text-ink">{t('city.finished')}</h3>
              {finished.length === 0 ? (
                <Row label={t('city.noneFinished')} tone="muted" hairline={false} />
              ) : (
                finished.map((g, i) => (
                  <GoodRow
                    key={g.good}
                    good={g}
                    act={t('inn.take')}
                    dead={fleet ? null : t('inn.noShip')}
                    selected={held?.code === g.good && held.move === 'take'}
                    onPress={() => pickMove(g.good, 'take')}
                    hairline={i < finished.length - 1}
                    testid="finished-row"
                    cellTestid={`finished-take-${g.good}`}
                  />
                ))
              )}
              <div className="mt-4">
                {forge.view ? (
                  <PortForge
                    portId={port.id}
                    fleet={fleet}
                    view={forge.view}
                    open={open?.kind === 'recipe' ? open.product : null}
                    onOpen={(product) => setOpen({ kind: 'recipe', product })}
                    onClose={() => setOpen(null)}
                  />
                ) : forge.loading ? (
                  <Note tone="neutral">{t('city.forgeLoading')}</Note>
                ) : (
                  <Note tone="neutral">{t('city.forgeNone')}</Note>
                )}
              </div>
            </div>
          </Card>
        </div>
      </PageThree>

      {held && heldLine && fleet && held.move !== 'sell' && (
        <MoveTray
          key={`${fleet.id}:${held.code}:${held.move}`}
          code={held.code}
          name={heldLine.name}
          bulk={heldLine.bulk}
          inStorage={heldStored ? Math.floor(heldStored.qty) : 0}
          onBoard={heldAboard ? Math.floor(heldAboard.qty) : 0}
          move={held.move}
          fleet={fleet}
          sides={held.move === 'take' ? <Sides move="take" onChange={(m) => pickMove(held.code, m)} /> : null}
          onMoved={(qty) => {
            setMoved({ code: held.code, move: held.move === 'put' ? 'put' : 'take', qty, from: read.view })
            setMoves((n) => n + 1)
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {held && held.move === 'sell' && heldStored && (
        <SellTray
          key={`sell:${held.code}`}
          portId={port.id}
          code={held.code}
          name={heldStored.name}
          inStorage={Math.floor(heldStored.qty)}
          sides={fleet ? <Sides move="sell" onChange={(m) => pickMove(held.code, m)} /> : null}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  )
}

/** One good in a column: its name, the tons it takes, and the one act that moves it to the other side. */
function GoodRow({
  good,
  act,
  dead,
  selected,
  onPress,
  hairline,
  testid,
  cellTestid,
}: {
  good: StoredGood
  act: string
  dead: string | null
  selected: boolean
  onPress: () => void
  hairline: boolean
  testid: string
  cellTestid: string
}) {
  // the premium class (0294), off the served catalogue by the line's code, as the name's own lookup is
  const goodClass = useWorld((s) => s.goodByCode[good.good]?.class)
  return (
    <Row
      {...goodClassRow(goodClass)}
      label={
        <span className="flex min-w-0 items-center gap-x-1.5">
          <Clip className="text-t-body">{good.name}</Clip>
          <GoodKind compact goodClass={goodClass} />
        </span>
      }
      value={
        <ActCell
          label={act}
          figure={<Figure value={formatUnits(Math.floor(good.qty))} />}
          onPress={onPress}
          dead={dead}
          selected={selected}
          data-testid={cellTestid}
        />
      }
      hairline={hairline}
      under="label"
      end
      data-testid={testid}
    >
      <span className="block text-t-caption text-ink-faint">{formatTons(tonsOf(good), 1)}</span>
    </Row>
  )
}

/** The pressed cell, unfolded: the count, the ship's cargo, the server's answer, one button. Split so its hooks run only while a cell
 *  is open. NOTHING serves "tons on board after" for a STORE or a TAKE, so the `CargoBar` carries no `after` and the `Cargo space` row
 *  is the trade tray's own line, for reading a count against the bar. */
function MoveTray({
  code,
  name,
  bulk,
  inStorage,
  onBoard,
  move,
  fleet,
  sides,
  onMoved,
  onClose,
}: {
  code: string
  name: string
  bulk: number
  inStorage: number
  onBoard: number
  move: Exclude<Move, 'sell'>
  fleet: FleetView
  /** The move landed: the count that went across. */
  onMoved: (qty: number) => void
  /** A stored line's two sides (Take on board, Sell), over the count; null for a cargo line. */
  sides: ReactNode
  onClose: () => void
}) {
  const t = useT()
  const [detent, setDetent] = useState<TrayDetent>('half')
  const [qty, setQty] = useState<number | null>(null)
  const [sending, setSending] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const issue = useWorld((s) => s.issue)
  // A SELECTOR RETURNS A SERVED REFERENCE, never a fresh literal (worldStore rule; React #185).
  const verbs = useWorld((s) => s.snapshot?.verbs)
  const spec = findVerb(verbs ?? [], move === 'put' ? 'STORE' : 'TAKE')

  const there = move === 'put' ? onBoard : inStorage
  const chosen = Math.max(0, Math.min(qty ?? there, there))

  // THE LINE, composed once and previewed and issued as the same string. No fleet name on it: STORE and TAKE parse exactly as BUY and
  // SELL do (0070 §5), a good, then a count, and a leading name would be read as the good.
  const text = spec !== undefined && chosen > 0 ? orderText(spec, { good: code, qty: String(chosen) }, null) : null
  const preview = useOrderPreview(fleet.id, text)
  const est = preview.estimate ? moveEstimate(preview.estimate) : null
  const live = text !== null && !sending && preview.refusal === null

  const send = () => {
    if (text === null || !live) return
    setSending(true)
    setRefusal(null)
    void (async () => {
      const okay = await issue(fleet.id, text, null)
      setSending(false)
      if (okay) {
        onMoved(chosen)
        onClose()
      } else setRefusal(useWorld.getState().refusal)
    })()
  }

  return (
    <Tray
      detent={detent}
      onDetentChange={(next) => (next === 'closed' ? onClose() : setDetent(next))}
      title={`${name} · ${t(move === 'put' ? 'inn.put' : 'inn.take')}`}
      // SLIDES OPEN TO THE RIGHT at every width (owner, 2026-12-06: "press storage and make it slide open to right"): it rose from the
      // bottom on a phone; the side tray is the panel at the window's right edge, as on a wide glass
      mode="side"
      data-testid="storage-tray"
      action={
        <Button
          variant="primary"
          className="w-full"
          busy={sending}
          busyLabel={t('inn.sending')}
          disabled={!live}
          onClick={send}
          data-testid="storage-act"
        >
          {move === 'put' ? t('inn.putN', { units: formatUnits(chosen) }) : t('inn.takeN', { units: formatUnits(chosen) })}
        </Button>
      }
    >
      {sides}
      {/* WHOSE HOLD: the fleet this move loads or unloads, by name (owner row 406, Leg 0: the tray did not say) */}
      <p className="text-t-label font-semibold text-ink" data-name="" data-testid="storage-tray-fleet">
        {fleet.name}
      </p>
      <Row label={t('inn.inStorage')} value={<Figure value={formatUnits(inStorage)} size="figure" />} />
      <Row label={t('inn.onBoard')} value={<Figure value={formatUnits(onBoard)} size="figure" />} />

      <div className="py-3">
        <Stepper
          value={chosen}
          onChange={setQty}
          max={there}
          min={there > 0 ? 1 : 0}
          step={1}
          unit={t('trade.unitsUnit')}
          label={t('inn.unitsOf', { name })}
          presets={there > 0 ? [{ label: t('inn.all'), value: there }] : undefined}
          data-testid="storage-qty"
        />
      </div>

      {chosen > 0 && (
        <Row
          label={t('inn.cargoSpace')}
          tone="muted"
          value={<Figure value={formatTons(chosen * bulk, 1)} />}
          hairline={false}
          data-testid="storage-space-needed"
        />
      )}
      <CargoBar used={fleetHoldUsed(fleet)} total={fleetHoldTotal(fleet)} free={fleet.free_hold} className="py-2" />

      {/* THE SERVER'S OWN ANSWER for this count, before the press. A TAKE moves what fits and leaves the rest in storage (0070:
          `fleet_load` returns what fitted), said in units. */}
      {move === 'take' && est !== null && est.qty !== null && est.qty < chosen && (
        <Note tone="warning" data-testid="storage-fits">
          {t('inn.onlyFit', { units: formatUnits(est.qty) })}
        </Note>
      )}
      {preview.refusal && (
        <Note tone="warning" code={preview.refusal.code} figures={preview.refusal.figures} data-testid="storage-preview-refusal">
          {preview.refusal.sentence}
        </Note>
      )}

      {/* The one rule a player must know about storage, said where it applies and nowhere else. */}
      <Row label={t('inn.pickupHere')} tone="muted" hairline={false} />
      {refusal && (
        <Note tone="danger" code={refusal.code} figures={refusal.figures}>
          {refusal.sentence}
        </Note>
      )}
    </Tray>
  )
}

/** A STORED LINE'S TWO SIDES (0548): Take on board, or Sell at this city's market. Drawn only where a ship of hers lies here. */
function Sides({ move, onChange }: { move: 'take' | 'sell'; onChange: (move: 'take' | 'sell') => void }) {
  const t = useT()
  return (
    <div className="mb-2" data-testid="storage-sides">
      <Segmented<'take' | 'sell'>
        fill
        label={t('city.storage')}
        segments={[
          { id: 'take', label: t('inn.take') },
          { id: 'sell', label: t('inn.sell') },
        ]}
        value={move}
        onChange={onChange}
      />
    </div>
  )
}

/** A STORED GOOD, SOLD AT THIS CITY'S MARKET (0548; owner row 401). The count, the sale's own dry run (what it sells for, the tax, what
 *  she gets; what it cost and the profit only where it was bought: goods from the Land cost nothing and no "Bought" says they did, owner
 *  row 399), and one button. No ship is asked. All she keeps is asked as "all": the server sells what the day's allowance takes. */
function SellTray({
  portId,
  code,
  name,
  inStorage,
  sides,
  onClose,
}: {
  portId: string
  code: string
  name: string
  inStorage: number
  sides: ReactNode
  onClose: () => void
}) {
  const t = useT()
  const [detent, setDetent] = useState<TrayDetent>('half')
  const [qty, setQty] = useState<number | null>(null)
  const [sending, setSending] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [sold, setSold] = useState<{ units: number; total: number | null } | null>(null)
  const sellStored = useWorld((s) => s.sellStored)
  const goodId = useWorld((s) => s.goodByCode[code]?.id ?? null)

  const chosen = Math.max(0, Math.min(qty ?? inStorage, inStorage))
  const all = chosen > 0 && chosen === inStorage
  const dry = useStoredSale(portId, goodId, chosen, all)
  const est = dry.estimate
  // a rule's refusal of the dry run is the press's too (the day's allowance, a city that does not trade it); a fault is not: the press may still land
  const refused = dry.refusal !== null && dry.refusal.source !== 'fault'
  const live = goodId !== null && chosen > 0 && !sending && !refused
  const units = est?.qty ?? chosen
  const bought = est !== null && est.cost !== null && est.cost > 0
  const net = est !== null && est.total !== null ? est.total - (est.tax ?? 0) : null

  const send = () => {
    if (goodId === null || !live) return
    setSending(true)
    setRefusal(null)
    setSold(null)
    void (async () => {
      const done = await sellStored(portId, goodId, all ? null : chosen)
      setSending(false)
      if (done) {
        setSold(done)
        setQty(null)
      } else setRefusal(useWorld.getState().refusal)
    })()
  }

  return (
    <Tray
      detent={detent}
      onDetentChange={(next) => (next === 'closed' ? onClose() : setDetent(next))}
      title={`${name} · ${t('inn.sell')}`}
      mode="side"
      data-testid="storage-tray"
      action={
        <Button variant="primary" className="w-full" busy={sending} busyLabel={t('inn.sending')} disabled={!live} onClick={send} data-testid="storage-sell-act">
          {t('inn.sellN', { units: formatUnits(units) })}
        </Button>
      }
    >
      {sides}
      <Row label={t('inn.inStorage')} value={<Figure value={formatUnits(inStorage)} size="figure" />} data-testid="storage-sell-kept" />

      <div className="py-3">
        <Stepper
          value={chosen}
          onChange={setQty}
          max={inStorage}
          min={inStorage > 0 ? 1 : 0}
          step={1}
          unit={t('trade.unitsUnit')}
          label={t('inn.unitsOf', { name })}
          presets={inStorage > 0 ? [{ label: t('inn.all'), value: inStorage }] : undefined}
          data-testid="storage-qty"
        />
      </div>

      <div className={`transition-opacity ${dry.loading ? 'opacity-60' : ''}`} data-testid="storage-sell-lines">
        <Row
          label={t('inn.sells')}
          value={<Figure value={est?.total == null ? '—' : formatPriceFigure(est.total)} />}
          data-testid="storage-sell-total"
          data-total={est?.total ?? undefined}
        />
        {/* what it cost her, only where it was bought (owner row 399): a Land haul is kept at 0 and shows no "Bought" */}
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
          <Row
            label={t('inn.youGet')}
            value={<Figure value={net === null ? '—' : formatPriceDelta(net)} tone={net === null ? 'faint' : 'success'} />}
            hairline={false}
            data-testid="storage-sell-net"
          />
        )}
      </div>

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
      {sold && (
        <Note tone="success" data-testid="storage-sold" data-units={sold.units}>
          {t('inn.sold', { units: formatUnits(sold.units), name })}
          {sold.total !== null ? ` · ${formatPriceDelta(sold.total)}` : ''}
        </Note>
      )}
      {refusal && (
        <Note tone="danger" code={refusal.code} figures={refusal.figures} data-testid="storage-sell-refusal">
          {refusal.sentence}
        </Note>
      )}
    </Tray>
  )
}
