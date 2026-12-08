import { useState } from 'react'
import { Bar, Button, Card, Figure, Icon, Note, PageSplit, Row, Segmented, Sheet, Skeleton, SortChips, goodIcon, useSortChoice } from '../../components/ui'
import { GoodCount, GoodRow } from '../../components/goods'
import { GoodPanel, type GoodAsk, type GoodAt } from '../../live/GoodPanel'
import { tabWord } from '../../app/navTabs'
import { useShellState } from '../../app/shellState'
import { formatArrival, formatArrivalIn, formatDucats, formatOfTotal, formatPrice, formatUnits, instantMs, tonsWord } from '../../lib/format'
import { properName, useLocale, useT } from '../../lib/i18n'
import type { CargoFleet, CargoLine, CargoRead, CargoStorage } from '../../lib/rpc'
import { useCargo } from '../../live/useCargo'
import { bringHome, useJobEdits } from '../../live/useAwayReport'
import { useBringHomeDoor, useHomeCode } from '../../live/useBringHome'
import { useWorld } from '../../live/worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE CARGO TAB (owner row 406, Leg 2; docs/design/ux-convenience-2026-12-07/PLAN.md; the owner's decision 1: its OWN TAB)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, 2026-12-07: "when i for example play eve online, or uncharted island mobile, there is well organized tabs such as
// inventory, buy and sell, moving of cargo -> station etc." This is the inventory: everything her company holds, where it lies and
// what it is worth.
//
// ONE READ, NO SUM. Every figure is `world.cargo()`'s (live/useCargo.ts): Worth and its four parts, each fleet's place and hold,
// each city's Storage, each line's units, cost and value. By good is the same lines grouped by their good; a good's total there is
// the one figure this screen adds (the served lines of one good), and it is drawn beside the lines it is the sum of.
//
// THE FACES: By place (one block a fleet, then one a city's Storage) and By good (one block a good, a row each place it lies).
// A PRESS ON A GOOD opens the one good panel (live/GoodPanel.tsx: Sell, Move, Prices, Info), the slide-in panel at the
// window's right edge. Nothing on the page moves: the panel is fixed, and on a wide glass it stands over the Worth column.
//
// BRING HOME (0568, owner row 408: "Bring home from any city (one-press job fetching Storage goods to HQ)"): each Storage away from her
// home city carries ONE press, "Bring home": cmd.bring_home with no fleet named, so the server sends the nearest free fleet (a standing
// job of kind `fetch`, one trip). Under it, the answer: which fleet went and when she arrives there, or the server's refusal in its own
// words. Drawn only while the switch is lit (live/useBringHome.ts: no read serves bring_home_enabled, so the door is asked once).

type Face = 'place' | 'good'

/** THE ORDER SHE CHOSE (owner row 406, Leg 6: sort chips, kept across reloads): the dearest first, or by name. It orders the goods in
 *  each place's block and, By good, the blocks themselves. The places keep the read's order. */
const CARGO_SORTS = ['value', 'name'] as const
type CargoSort = (typeof CARGO_SORTS)[number]

const lineLook = (line: CargoLine, cls: number | undefined) => ({ code: line.good, name: properName('good', line.good, line.name), category: line.category, goodClass: cls })

export function CargoScreen() {
  const t = useT()
  const locale = useLocale()
  const [face, setFace] = useState<Face>('place')
  const [ask, setAsk] = useState<GoodAsk | null>(null)
  const [sort, setSort] = useSortChoice<CargoSort>('cargo', CARGO_SORTS, 'value')
  const read = useCargo()
  const v = read.view
  // Bring home: a Storage that holds something, away from her home city (where no read names home, every one: the server says "home")
  const home = useHomeCode()
  const away = (s: CargoStorage) => s.port !== home && s.goods.length > 0
  const door = useBringHomeDoor(v !== null && v.storage.some(away))
  const open = (at: GoodAt, code: string, docked: boolean) => setAsk({ at, code, action: docked ? 'move' : 'info' })
  const on = (at: GoodAt, code: string) =>
    ask !== null && ask.code === code && ask.at.kind === at.kind && (at.kind === 'fleet' ? (ask.at as { fleetId: string }).fleetId === at.fleetId : (ask.at as { portId: string }).portId === at.portId)
  return (
    <Sheet
      title={tabWord(locale, '/cargo')}
      layout="page"
      data-testid="cargo"
      trailing={
        <Segmented<Face>
          segments={[
            { id: 'place', label: t('cargo.byPlace') },
            { id: 'good', label: t('cargo.byGood') },
          ]}
          value={face}
          onChange={setFace}
          label={t('cargo.view')}
          columns={2}
        />
      }
    >
      {!v ? (
        read.loading ? (
          <Skeleton className="h-[240px] w-full" />
        ) : (
          <Note tone="danger" data-testid="cargo-failed">{t('cargo.failed')}</Note>
        )
      ) : (
        <PageSplit
          sideFirst
          side={<Worth worth={v.worth} />}
          main={
            <div className="min-w-0">
              {/* the order, as chips over the blocks (SortChips: they wrap, never scroll sideways) */}
              <SortChips
                className="pb-3"
                data-testid="cargo-sort"
                label={t('ui.sort')}
                options={CARGO_SORTS.map((id) => ({ id, label: t(id === 'value' ? 'ui.sortValue' : 'ui.sortName') }))}
                value={sort}
                onChange={setSort}
              />
              <div className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-2" data-testid="cargo-blocks" data-face={face}>
                {face === 'place' ? (
                  <>
                    {v.fleets.map((f) => (
                      <FleetBlock key={f.id} fleet={f} sort={sort} onOpen={(code) => open({ kind: 'fleet', fleetId: f.id }, code, f.alongside)} on={(code) => on({ kind: 'fleet', fleetId: f.id }, code)} />
                    ))}
                    {v.storage.map((s) => (
                      <StorageBlock key={s.port_id} storage={s} bring={door === 'lit' && away(s)} sort={sort} onOpen={(code) => open({ kind: 'storage', portId: s.port_id }, code, true)} on={(code) => on({ kind: 'storage', portId: s.port_id }, code)} />
                    ))}
                  </>
                ) : (
                  <ByGood cargo={v} sort={sort} onOpen={open} on={on} />
                )}
              </div>
            </div>
          }
        />
      )}
      {ask && <GoodPanel key={`${ask.code}:${ask.at.kind === 'fleet' ? ask.at.fleetId : ask.at.portId}`} ask={ask} onClose={() => setAsk(null)} />}
    </Sheet>
  )
}

/** WORTH: her coin, her cargo, her Storage and her ships, and their sum: the read's own five figures. */
function Worth({ worth }: { worth: CargoRead['worth'] }) {
  const t = useT()
  const part = (word: string, n: number, id: string) => <Row end label={word} value={<Figure value={formatDucats(Math.round(n))} />} data-testid={`cargo-worth-${id}`} data-figure={Math.round(n)} />
  return (
    <Card icon="coin" title={t('cargo.worth')} data-testid="cargo-worth">
      {part(t('cargo.coin'), worth.coin, 'coin')}
      {part(t('cargo.cargo'), worth.cargo, 'cargo')}
      {part(t('cargo.storage'), worth.storage, 'storage')}
      {part(t('cargo.ships'), worth.ships, 'ships')}
      <Row
        label={<span className="font-semibold text-ink">{t('cargo.worth')}</span>}
        value={<Figure value={formatDucats(Math.round(worth.total))} size="figure" />}
        hairline={false}
        end
        data-testid="cargo-worth-total"
        data-figure={Math.round(worth.total)}
      />
    </Card>
  )
}

/** A place's room: "185 / 186 tons" over its bar. */
function Room({ used, cap, word }: { used: number; cap: number; word: string }) {
  return (
    <div className="pb-1" data-testid="cargo-room">
      <Row end label={word} tone="muted" value={<Figure value={formatOfTotal(used, cap)} unit={tonsWord(cap)} />} hairline={false} />
      <Bar pct={cap > 0 ? (used / cap) * 100 : 0} tone={used >= cap && cap > 0 ? 'warning' : 'accent'} label={word} />
    </div>
  )
}

/** Where a fleet is, in one line: the city she lies in, or "At sea · Lisbon → Porto · 3m" with the one time-to-arrive text. */
function useWhere(fleet: CargoFleet): { text: string; sea: boolean } {
  const t = useT()
  const { nowMs } = useShellState()
  if (fleet.voyage) {
    const from = fleet.voyage.from?.name
    const to = fleet.voyage.to?.name
    const legs = from && to ? `${from} → ${to}` : to ? `→ ${to}` : (from ?? '')
    return { text: [t('cargo.atSea'), legs, formatArrival(instantMs(fleet.voyage.eta), nowMs)].filter(Boolean).join(' · '), sea: true }
  }
  return fleet.port ? { text: fleet.port.name, sea: false } : { text: t('cargo.atSea'), sea: true }
}

/** A good's name as it is drawn, for ordering by name. */
const nameOf = (line: CargoLine) => properName('good', line.good, line.name)

function Lines({ goods, sort, onOpen, on }: { goods: readonly CargoLine[]; sort: CargoSort; onOpen: (code: string) => void; on: (code: string) => boolean }) {
  const t = useT()
  const catalogue = useWorld((s) => s.goodByCode)
  if (goods.length === 0) return <Row label={t('city.cargoEmpty')} tone="muted" hairline={false} />
  const sorted = [...goods].sort((a, b) => (sort === 'name' ? nameOf(a).localeCompare(nameOf(b)) : b.value - a.value))
  return (
    <>
      {sorted.map((g, i) => (
        <GoodRow
          key={g.good}
          good={lineLook(g, catalogue[g.good]?.class)}
          sub={<GoodCount qty={g.qty} paid={g.paid} />}
          value={<Figure value={formatPrice(Math.round(g.value))} />}
          onPress={() => onOpen(g.good)}
          selected={on(g.good)}
          end
          hairline={i < goods.length - 1}
          data-testid="cargo-line"
          data-units={Math.floor(g.qty)}
          data-value={Math.round(g.value)}
        />
      ))}
    </>
  )
}

function FleetBlock({ fleet, sort, onOpen, on }: { fleet: CargoFleet; sort: CargoSort; onOpen: (code: string) => void; on: (code: string) => boolean }) {
  const t = useT()
  const where = useWhere(fleet)
  return (
    <Card icon="ship" title={fleet.name} data-testid="cargo-fleet" data-fleet={fleet.id} data-sea={where.sea}>
      <p className={`break-words text-t-label ${where.sea ? 'text-accent' : 'text-ink-muted'}`} data-testid="cargo-where">
        {where.text}
      </p>
      <Room used={Math.max(0, fleet.hold.cap - fleet.hold.free)} cap={fleet.hold.cap} word={t('cargo.cargo')} />
      <Lines goods={fleet.goods} sort={sort} onOpen={onOpen} on={on} />
    </Card>
  )
}

function StorageBlock({ storage, bring, sort, onOpen, on }: { storage: CargoStorage; bring: boolean; sort: CargoSort; onOpen: (code: string) => void; on: (code: string) => boolean }) {
  const t = useT()
  return (
    <Card icon="crate" title={t('cargo.storageOf', { city: storage.name })} data-testid="cargo-storage" data-port={storage.port}>
      <Room used={storage.used} cap={storage.cap} word={t('cargo.storage')} />
      <Lines goods={storage.goods} sort={sort} onOpen={onOpen} on={on} />
      {bring && <BringHome storage={storage} />}
    </Card>
  )
}

/** BRING HOME (0568): one press, the nearest free fleet goes; the answer under it (which fleet, when she arrives), or the refusal. */
function BringHome({ storage }: { storage: CargoStorage }) {
  const t = useT()
  const { nowMs } = useShellState()
  const key = `home:${storage.port_id}`
  const pending = useJobEdits((s) => s.pending)
  const refused = useJobEdits((s) => s.refused[key] ?? null)
  const [sent, setSent] = useState<string | null>(null)
  const fleet = useWorld((s) => (sent === null ? null : (s.fleets.find((f) => f.id === sent) ?? null)))
  // where she is now, from the world's fleets: under way to that city (and when she arrives), under way by a harbour first, loading there
  const said =
    fleet === null
      ? null
      : fleet.voyage && fleet.voyage.to === storage.port
        ? t('cargo.homeSails', { fleet: fleet.name, city: storage.name, when: formatArrivalIn(instantMs(fleet.voyage.eta), nowMs) })
        : fleet.voyage
          ? t('cargo.homeWay', { fleet: fleet.name, city: storage.name })
          : fleet.port === storage.port
            ? t('cargo.homeLoads', { fleet: fleet.name, city: storage.name })
            : t('cargo.homeSoon', { fleet: fleet.name })
  return (
    <div className="pt-3" data-testid="cargo-bring">
      <Button
        variant="secondary"
        className="w-full"
        busy={pending === key}
        disabled={pending !== null}
        onClick={() => {
          setSent(null)
          void bringHome(storage.port_id, key).then((r) => setSent(r?.fleet ?? null))
        }}
        data-testid="cargo-bring-act"
      >
        {t('corp.home')}
      </Button>
      {said !== null && !refused && (
        <Note tone="success" className="mt-2 break-words" data-testid="cargo-bring-sent" data-fleet={sent ?? undefined}>
          {said}
        </Note>
      )}
      {refused && (
        <Note tone="danger" className="mt-2 break-words" code={refused.code} figures={refused.figures} data-testid="cargo-bring-refused">
          {refused.sentence}
        </Note>
      )}
    </div>
  )
}

/** BY GOOD: all her iron, wherever it lies. One block a good (dearest first, or by name), one row each place. */
function ByGood({ cargo, sort, onOpen, on }: { cargo: CargoRead; sort: CargoSort; onOpen: (at: GoodAt, code: string, docked: boolean) => void; on: (at: GoodAt, code: string) => boolean }) {
  const t = useT()
  const catalogue = useWorld((s) => s.goodByCode)
  type Lie = { at: GoodAt; place: string; docked: boolean; line: CargoLine }
  const byGood = new Map<string, Lie[]>()
  const add = (lie: Lie) => byGood.set(lie.line.good, [...(byGood.get(lie.line.good) ?? []), lie])
  for (const f of cargo.fleets) for (const line of f.goods) add({ at: { kind: 'fleet', fleetId: f.id }, place: f.name, docked: f.alongside, line })
  for (const s of cargo.storage) for (const line of s.goods) add({ at: { kind: 'storage', portId: s.port_id }, place: t('cargo.storageOf', { city: s.name }), docked: true, line })
  const sum = (lies: Lie[], of: (l: CargoLine) => number) => lies.reduce((n, l) => n + of(l.line), 0)
  const blocks = [...byGood.values()].sort((a, b) =>
    sort === 'name' ? nameOf(a[0].line).localeCompare(nameOf(b[0].line)) : sum(b, (l) => l.value) - sum(a, (l) => l.value),
  )
  if (blocks.length === 0) return <Note tone="neutral" data-testid="cargo-nothing">{t('cargo.nothing')}</Note>
  return (
    <>
      {blocks.map((lies) => {
        const first = lies[0].line
        const look = lineLook(first, catalogue[first.good]?.class)
        return (
          <Card
            key={first.good}
            title={
              <span className="flex min-w-0 items-center gap-2">
                <Icon name={goodIcon(first.good, first.category)} size={20} className="shrink-0 text-accent" />
                <span className="min-w-0 break-words">{look.name}</span>
              </span>
            }
            data-testid="cargo-good"
            data-good={first.good}
          >
            <Row
              label={formatUnits(Math.floor(sum(lies, (l) => l.qty)))}
              tone="muted"
              end
              value={<Figure value={formatPrice(Math.round(sum(lies, (l) => l.value)))} />}
              data-testid="cargo-good-total"
            />
            {lies.map((lie, i) => (
              <Row
                key={lie.at.kind === 'fleet' ? lie.at.fleetId : lie.at.portId}
                label={<span className="break-words text-t-body">{lie.place}</span>}
                value={<Figure value={formatPrice(Math.round(lie.line.value))} />}
                onClick={() => onOpen(lie.at, first.good, lie.docked)}
                aria-pressed={on(lie.at, first.good)}
                end
                hairline={i < lies.length - 1}
                data-testid="cargo-lie"
              >
                <GoodCount qty={lie.line.qty} paid={lie.line.paid} />
              </Row>
            ))}
          </Card>
        )
      })}
    </>
  )
}
