import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bar, Card, CargoBar, Empty, Figure, Note, PageThree, Row, Segmented, Skeleton } from '../components/ui'
import { GoodRow } from '../components/goods'
import { GoodPanel, type GoodAsk } from './GoodPanel'
import { tabHref } from '../app/navTabs'
import { fleetHoldBreakdown, fleetHoldTotal, fleetHoldUsed } from '../domain/fleet'
import { useCommandDraft } from '../domain/order'
import { hasBuilding } from '../domain/port'
import { formatFixed, formatOfTotal, formatTons, tonsWord } from '../lib/format'
import type { FleetView, SnapshotPort, StoredGood } from '../lib/rpc'
import { PortForge } from './PortForge'
import { useForge } from './useForge'
import { useStorage } from './useStorage'
import { useWorld } from './worldStore'
import { useT } from '../lib/i18n'
import { shown as partShown } from '../app/launchList'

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
// ── A GOOD'S PRESS OPENS THE ONE GOOD PANEL (owner row 406, Leg 2, 2026-12-07) ───────────────────────────────────────────────────
// This page kept its own good row and two trays (move, sell). They are deleted: a line here is the one good row and its press opens
// the one good panel (live/GoodPanel.tsx: Sell, Move, Prices, Info), the same panel the Cargo tab opens, on the action and the place
// the pressed cell names (Put in storage: Move to this city's Storage; Take on board: Move to the fleet in hand; with no ship here a
// stored line opens on Sell, 0548). The Storage and Cargo columns each carry the door to the Cargo tab ("See all"): everything she
// holds, in every fleet and city, is that tab's; these two columns are this city's part of it, kept beside the recipes that use it.
//
// ── WHAT THIS FILE DOES NOT KNOW ───────────────────────────────────────────────────────────────
// How big the storage is, whether a cargo fits, what a recipe needs. All are the verbs' rules and arrive answered or refused.

type Column = 'storage' | 'cargo' | 'recipes'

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
  const [moved, setMoved] = useState<{ code: string; move: 'put' | 'take'; qty: number; fleetId: string; from: unknown } | null>(null)
  const read = useStorage(port.id, fleet?.id ?? null, moves)
  const forge = useForge(port.id)
  // STORAGE STAYS ON SCREEN WHILE ANOTHER FLEET'S CARGO IS ASKED FOR (header). React's own "previous answer" pattern.
  const [kept, setKept] = useState(read.view)
  if (read.view !== null && read.view !== kept) setKept(read.view)
  const shed = read.view ?? (read.loading ? kept : null)

  const [column, setColumn] = useState<Column>('storage')
  /** The good whose panel is open, or the recipe whose tray is: one thing open at a time. */
  const [ask, setAsk] = useState<GoodAsk | null>(null)
  const [recipe, setRecipe] = useState<string | null>(null)
  const openGood = (next: GoodAsk) => {
    setRecipe(null)
    setAsk(next)
  }

  const pendingMove = moved !== null && moved.from === read.view && moved.fleetId === fleet?.id ? moved : null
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
  const shown = (id: Column) => (column === id ? 'min-w-0' : 'hidden min-w-0 lg:block')

  /** A stored line's press: Move to the fleet in hand (Take on board); with no ship here, Sell (0548). */
  const openStored = (code: string) => openGood({ at: { kind: 'storage', portId: port.id }, code, action: fleet ? 'move' : 'sell', to: fleet?.id })
  const onStored = (code: string) => ask !== null && ask.at.kind === 'storage' && ask.code === code
  const onAboard = (code: string) => ask !== null && ask.at.kind === 'fleet' && ask.code === code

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
          <Card icon="crate" title={t('city.storage')} aside={<CargoDoor of={t('city.storage')} />} data-testid="production-storage">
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
                    <Empty icon="crate" className="mt-3">
                      {t('inn.nothing')}
                    </Empty>
                  ) : (
                    stored.map((g, i) => (
                      <Line
                        key={g.good}
                        good={g}
                        act={fleet ? t('inn.take') : t('inn.sell')}
                        dead={null}
                        selected={onStored(g.good)}
                        onPress={() => openStored(g.good)}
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
          <Card icon="hold" title={t('city.cargo')} aside={<CargoDoor of={t('city.cargo')} />} data-testid="production-cargo">
            <div className="@container min-w-0">
              {fleet === null ? (
                <Note tone="neutral">{t('inn.noShip')}</Note>
              ) : (
                <>
                  {docked.length > 1 ? (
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
                        <Line
                          key={g.good}
                          good={g}
                          act={t('inn.put')}
                          dead={null}
                          selected={onAboard(g.good)}
                          onPress={() => openGood({ at: { kind: 'fleet', fleetId: fleet.id }, code: g.good, action: 'move', to: 'storage' })}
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
                  <Line
                    key={g.good}
                    good={g}
                    act={t('inn.take')}
                    dead={fleet ? null : t('inn.noShip')}
                    selected={onStored(g.good)}
                    onPress={() => openStored(g.good)}
                    hairline={i < finished.length - 1}
                    testid="finished-row"
                    cellTestid={`finished-take-${g.good}`}
                  />
                ))
              )}
              {/* the forge (goods crafting), while the launch list shows crafting (app/launchList.ts, owner row 410) */}
              {partShown('crafting') && (
              <div className="mt-4">
                {forge.view ? (
                  <PortForge
                    portId={port.id}
                    fleet={fleet}
                    view={forge.view}
                    open={recipe}
                    onOpen={(product) => {
                      setAsk(null)
                      setRecipe(product)
                    }}
                    onClose={() => setRecipe(null)}
                  />
                ) : forge.loading ? (
                  <Note tone="neutral">{t('city.forgeLoading')}</Note>
                ) : (
                  <Note tone="neutral">{t('city.forgeNone')}</Note>
                )}
              </div>
              )}
            </div>
          </Card>
        </div>
      </PageThree>

      {ask && (
        <GoodPanel
          key={`${ask.at.kind}:${ask.code}:${ask.to ?? ''}`}
          ask={ask}
          onMoved={(m) => {
            setMoved({ ...m, from: read.view })
            setMoves((n) => n + 1)
          }}
          onClose={() => setAsk(null)}
        />
      )}
    </div>
  )
}

/** THE DOOR TO THE CARGO TAB on a column's head: a real link, answered by the router on a plain click. */
function CargoDoor({ of }: { of: string }) {
  const t = useT()
  const navigate = useNavigate()
  return (
    <a
      href={tabHref('/cargo')}
      aria-label={`${of}: ${t('city.seeAll')}`}
      onClick={(e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        navigate('/cargo')
      }}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-control px-2 text-t-label text-accent hover:text-ink"
      data-testid="production-cargo-door"
    >
      {t('city.seeAll')}
    </a>
  )
}

/** One good in a column: the one good row (components/goods), its second line the tons it takes, its cell the act that opens its panel. */
function Line({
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
  const look = useWorld((s) => s.goodByCode[good.good])
  return (
    <GoodRow
      good={{ code: good.good, name: good.name, category: look?.category ?? '', goodClass: look?.class }}
      mark={false}
      sub={<span className="block text-t-caption text-ink-faint">{formatTons(tonsOf(good), 1)}</span>}
      act={{ label: act, units: good.qty, dead, testid: cellTestid }}
      onPress={onPress}
      selected={selected}
      hairline={hairline}
      data-testid={testid}
    />
  )
}
