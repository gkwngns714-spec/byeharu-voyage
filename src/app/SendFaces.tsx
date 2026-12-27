import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { portFogState } from '../chart'
import { Bar, Button, Chip, Field, Figure, Note, Row, Stepper } from '../components/ui'
import { fleetNow } from '../domain/passage'
import { formatInt, formatRealShort, formatVoyageDays } from '../lib/format'
import { haversineNm } from '../lib/geo'
import { properName, useT } from '../lib/i18n'
import { seaWallOf, type FleetView, type GoodPriceRow, type PortPriceRow, type Refusal } from '../lib/rpc'
import { PortFlag } from '../live/PortFlag'
import { useCompanyFog } from '../live/useChartFog'
import { sellsAt } from '../domain/market'
import { PricesCell, SellsAtLine } from '../live/prices/PricesCell'
import { usePricesMayBeLit } from '../live/pins'
import { useNearPrices, useNearRule } from '../live/prices/useNearPrices'
import { useShipJobs } from '../live/useShipJobs'
import { usePortPrices } from '../live/useWeek'
import { useWorld } from '../live/worldStore'
import { shown } from './launchList'
import type { Fix } from './useFirstSail'

// THE SEND TRAY'S FACES AND ROWS, drawn from what ./SendBody.tsx hands them: a stop on the list, one stop's Sell and Buy lines, Find city,
// and why she may not leave the quay.

/** At most this many cities are listed under Find city. */
const LISTED = 6

/** A stop's number, or "Now". */
export const StopMark = ({ children }: { children: ReactNode }) => <span className="min-w-8 text-t-label font-semibold text-accent tabular-nums">{children}</span>

/** One of the tray's other faces: its name and the press back to the stops, over what it holds. */
export function FaceOf({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  const t = useT()
  // a face opens at its top: the tray's one scrolling box was the stops' a moment ago
  const top = useCallback((el: HTMLDivElement | null) => el?.parentElement?.scrollTo({ top: 0 }), [])
  return (
    <div ref={top} className="flex min-w-0 flex-col gap-3" data-testid="send-face">
      <div className="flex min-w-0 items-center gap-3">
        <Button size="sm" onClick={onBack} data-testid="send-face-back">
          {t('map.sendStops')}
        </Button>
        <span className="min-w-0 text-t-body font-semibold text-ink">{title}</span>
      </div>
      {children}
    </div>
  )
}

/** One stop on the list: its city, the days to it, and what she does there in a word or two. It reads its city's prices for the plan. */
export function StopRow({
  id,
  code,
  mark,
  days,
  shut,
  shutWhy = null,
  does,
  onOpen,
  onRows,
}: {
  id: number
  code: string
  mark: string
  days: number | null
  shut: string | null
  /** Why it is shut, in a sentence, where the word alone says nothing (a closed square of the map, by its name); null: the word is all. */
  shutWhy?: string | null
  does: string
  onOpen: () => void
  onRows: (id: number, rows: readonly PortPriceRow[] | null) => void
}) {
  const port = useWorld((s) => s.portByCode[code] ?? null)
  const read = usePortPrices(port?.id ?? null)
  const rows = read && read.on ? read.rows : null
  useEffect(() => onRows(id, rows), [id, rows, onRows])
  return (
    <Row
      mark={<StopMark>{mark}</StopMark>}
      label={
        <span>
          {port?.name ?? code}
          {days !== null && <span className="ml-2 text-t-caption text-ink-muted">{formatVoyageDays(days)}</span>}
        </span>
      }
      value={<span className={`text-t-caption ${shut ? 'text-warning' : 'text-ink-muted'}`}>{shut ?? does}</span>}
      chevron
      wholeName
      onClick={onOpen}
      data-testid="week-stop"
      data-port={code}
    >
      {shutWhy && (
        <span className="block text-t-caption text-warning" data-testid="week-stop-shut">
          {shutWhy}
        </span>
      )}
    </Row>
  )
}

/** One stop's lines: what she sells there of what she will carry in, and what she buys, at the prices she knows. */
export function SendLines({
  fleet,
  code,
  rows,
  holds,
  refuses,
  sells,
  portId,
  city,
  stamp,
  delivers,
  repeat,
  bonus,
  onDeliver,
  told,
  buys,
  room,
  most,
  onSell,
  onBuy,
}: {
  /** Her fleet, and this stop's city (port CODE): each buy line has the good's Prices press, and at the city she lies in a line under
   *  it says where the good sells (live/prices/PricesCell.tsx; how far is measured from her fleet, so only there). */
  fleet: FleetView
  code: string
  rows: readonly PortPriceRow[] | null
  holds: readonly string[]
  refuses: (good: string) => boolean
  sells: readonly string[]
  /** 0605, DELIVER: the city's port id (its ship jobs are read here, while this stop is open), its name, her fleet's version (a
   *  delivery of hers asks the board again), the goods whose sale here delivers the job, and what the server told of the job's
   *  bonus in her plan: the coin, 'late' (no job will be open when she lands), null (not chosen or not answered). */
  portId: string | null
  city: string
  stamp: number
  delivers: readonly string[]
  /** Repeat is on: the repeated job sells plain, so no delivery is counted or shown as chosen; her choice is kept. */
  repeat: boolean
  bonus: (good: string) => number | 'late' | null
  onDeliver: (good: string) => void
  /** What the server says this plan's sale of a good pays a unit here, and whether that is today's price; null: not told. The city's
   *  list names only what it sells and what she has aboard, so a good she plans to buy on the way has its price from here. */
  told: (good: string) => { unit: number; live: boolean } | null
  buys: Readonly<Record<string, number>>
  room: (good: string) => number
  /** 0603: the most of a good the server says fits here (world.plan_buys: hold, stock, day limit, her purse as the plan leaves it)
   *  and that limit's caption; null: not answered, so the hold's room stands. */
  most: (good: string) => { n: number; why: string | null } | null
  onSell: (good: string) => void
  onBuy: (good: string, n: number) => void
}) {
  const t = useT()
  const goodByCode = useWorld((s) => s.goodByCode)
  const name = (g: string) => properName('good', g, goodByCode[g]?.name ?? g)
  const age = (r: PortPriceRow) => (r.live ? t('week.now') : t('week.seen', { age: formatRealShort(r.age_s * 1000) }))
  const sellable = holds.filter((g) => !refuses(g))
  const not = holds.filter(refuses)
  const offered = useMemo(() => (rows ?? []).filter((r) => r.buy !== null), [rows])
  const buyIds = useMemo(() => offered.flatMap((r) => goodByCode[r.good]?.id ?? []), [offered, goodByCode])
  const nearRows = useNearPrices(fleet, code, buyIds)
  const nearRule = useNearRule()
  // the line is drawn (and holds its place) only at the city she lies in, while prices are lit
  const nearHere = usePricesMayBeLit() && fleet.status === 'DOCKED' && fleet.port === code
  const nearOf = (good: string) => {
    const id = goodByCode[good]?.id
    return nearRows && id ? (sellsAt(nearRows.get(id) ?? [], code, nearRule) ?? ('none' as const)) : null
  }
  // THE CITY'S SHIP JOBS (0598), read while this stop is open: a job for a good she carries in is a third choice beside Sell and keep
  const jobsOn = shown('shipJobs')
  const { jobs } = useShipJobs(portId, stamp)
  const mine = (jobs ?? []).filter((j) => sellable.includes(j.good))
  const told605 = delivers.map((g) => ({ g, b: bonus(g) }))
  const late = told605.find((x) => x.b === 'late')
  // she chose a delivery here and Repeat is on: one plain line says why no bonus is counted
  const plain = repeat && delivers.length > 0
  const sum = told605.reduce((n, x) => (typeof x.b === 'number' ? n + x.b : n), 0)
  return (
    <>
      {sellable.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('week.sell')} data-testid="week-stop-sell">
          {sellable.map((g) => {
            const row = rows?.find((r) => r.good === g) ?? null
            const sale = row?.sell != null ? null : told(g)
            return (
              <Chip key={g} on={sells.includes(g)} onClick={() => onSell(g)} data-testid={`week-sell-${g}`}>
                {t('week.sell')} {name(g)} · {row?.sell != null ? `${formatInt(row.sell)} · ${age(row)}` : sale ? `${formatInt(sale.unit)}${sale.live ? ` · ${t('week.now')}` : ''}` : t('week.noPrice')}
              </Chip>
            )
          })}
        </div>
      )}
      {/* DELIVER (0605): one line of the city's ship jobs and one of what the choice brings; both hold their place before the read
          lands, so nothing below them moves */}
      {jobsOn && (
        <div className="flex min-w-0 flex-col gap-1" data-testid="week-stop-jobs" data-jobs={jobs?.length}>
          <div className="flex min-h-11 flex-wrap items-center gap-2">
            {jobs === null ? (
              <span className="text-t-caption text-ink-faint">{t('jobs.loading')}</span>
            ) : jobs.length === 0 ? (
              <span className="text-t-caption text-ink-faint">{t('jobs.none')}</span>
            ) : mine.length > 0 ? (
              // her choices stand alone on the line: a job for a good she does not carry is read on Trade's Jobs
              mine.map((j) => (
                <Chip key={j.id} on={!repeat && delivers.includes(j.good)} onClick={() => onDeliver(j.good)} data-testid={`week-deliver-${j.good}`}>
                  {t('jobs.deliver')} {name(j.good)} · {t('jobs.wants', { n: formatInt(j.qty) })}
                </Chip>
              ))
            ) : (
              <span className="text-t-caption text-ink-muted" data-testid="week-job-other">
                {jobs.map((j) => t('jobs.here', { city, n: formatInt(j.qty), good: name(j.good) })).join(' · ')}
              </span>
            )}
          </div>
          <p className={`min-h-[1lh] text-t-caption ${late ? 'text-warning' : 'text-ink-muted'}`} data-testid="week-deliver-says" data-bonus={sum > 0 ? sum : undefined} data-late={late ? late.g : undefined} data-repeat={plain ? '' : undefined}>
            {plain ? t('jobs.planRepeat') : late ? t('jobs.planLate', { good: name(late.g) }) : sum > 0 ? t('jobs.planBonus', { n: formatInt(sum) }) : jobs && jobs.length > 0 ? t('jobs.rules') : ''}
          </p>
        </div>
      )}
      {not.length > 0 && <p className="text-t-caption text-ink-muted">{t('week.notSold', { goods: not.map(name).join(', ') })}</p>}
      {offered.length === 0 ? (
        <p className="text-t-caption text-ink-faint">{t('week.noPrice')}</p>
      ) : (
        <ul className="flex flex-col" aria-label={t('week.buy')} data-testid="week-stop-buy">
          {offered.map((r) => (
            <li key={r.good} className="flex min-w-0 flex-col gap-1 border-t border-hairline py-2" data-testid={`week-buy-${r.good}`}>
              {/* a div, with the good's name the first span of the line (the specs read the name there) */}
              <div className="flex min-w-0 items-center justify-between gap-2">
                <span className="min-w-0 text-t-body">
                  {name(r.good)}
                  <span className="ml-2 text-t-caption whitespace-nowrap text-ink-muted">
                    {t('week.buy')} {formatInt(r.buy ?? 0)} · {age(r)}
                  </span>
                </span>
                <PricesCell good={goodByCode[r.good]?.id ?? null} fleet={fleet.id} />
              </div>
              {nearHere && <SellsAtLine row={nearOf(r.good) === 'none' ? null : (nearOf(r.good) as GoodPriceRow | null)} none={nearOf(r.good) === 'none'} />}
              <Stepper
                value={buys[r.good] ?? 0}
                onChange={(n) => onBuy(r.good, n)}
                max={room(r.good)}
                cap={most(r.good)?.n}
                why={most(r.good)?.why ?? null}
                label={`${t('week.units')} ${name(r.good)}`}
                data-testid={`week-units-${r.good}`}
                data-most={most(r.good)?.n}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

/** FIND CITY: the cities she knows (the fog's own rule, chart/fog.ts), nearest first by the straight line: an order, never a figure.
 *  `last`: the last stop of her route so far, or the city she lies in when it has none: the one city that cannot be the next stop
 *  (a stop from itself). THE CITY SHE LIES IN IS A LATER STOP LIKE ANY OTHER (2026-12-28, 5 of 5: there and back could not be
 *  planned from the list; it left out her own city for the whole route and answered "No city"). */
export function FindCity({ fleet, last, onPick }: { fleet: FleetView; last: string | null; onPick: (code: string) => void }) {
  const t = useT()
  const ports = useWorld((s) => s.snapshot?.ports)
  const portByCode = useWorld((s) => s.portByCode)
  const fog = useCompanyFog()
  const [typed, setTyped] = useState('')
  const eye = useMemo(() => fleetNow(fleet, portByCode), [fleet, portByCode])
  const cities = useMemo(() => {
    const want = typed.trim().toLowerCase()
    return (ports ?? [])
      .filter((p) => p.kind !== 'SEA_PLACE' && p.code !== last && (!fog || portFogState(fog, p) !== 'unseen'))
      .filter((p) => want === '' || p.name.toLowerCase().includes(want))
      .map((p) => ({ p, nm: eye ? haversineNm(eye, p) : 0 }))
      .sort((a, b) => a.nm - b.nm || a.p.name.localeCompare(b.p.name))
      .slice(0, LISTED)
      .map((x) => x.p)
  }, [ports, typed, fog, eye, last])
  return (
    <div className="flex min-w-0 flex-col" data-testid="send-city-list">
      <Field value={typed} onChange={(e) => setTyped(e.target.value)} onClear={() => setTyped('')} placeholder={t('map.sendFind')} aria-label={t('map.sendFind')} data-testid="send-city-find" />
      {cities.length === 0 && <Row tone="muted" hairline={false} label={t('map.sendNoCity')} data-testid="send-city-none" />}
      {cities.map((p) => (
        <Row key={p.code} mark={<PortFlag code={p.code} />} label={p.name} wholeName onClick={() => onPick(p.code)} data-testid="send-city-row" data-port={p.code} />
      ))}
    </div>
  )
}

/** SHE HAS SAILED from the city where she had chosen a buy or a sale (./SendBody.tsx `left`; the sentence stands on the tray's status
 *  line): her two answers. Sail waits for one of them. */
export function Sailed({ back, on, busy, onBack, onGoOn }: { back: string; on: string; busy: boolean; onBack: () => void; onGoOn: () => void }) {
  return (
    <div className="flex flex-wrap gap-2 py-2" data-testid="send-left">
      <Button variant="secondary" size="sm" disabled={busy} onClick={onBack} data-testid="send-left-back">
        {back}
      </Button>
      <Button variant="secondary" size="sm" disabled={busy} onClick={onGoOn} data-testid="send-left-on">
        {on}
      </Button>
    </div>
  )
}

/** Why she may not leave the quay: the server's sentence, have against need when it serves figures, and its fixes as presses. */
export function Refused({ refusal, fixes, busy }: { refusal: Refusal; fixes: readonly Fix[]; busy: boolean }) {
  const t = useT()
  const f = refusal.figures
  return (
    <div className="py-2">
      <Note
        tone="danger"
        code={refusal.code}
        figures={f}
        sea={seaWallOf(refusal)}
        data-testid="map-send-refusal"
        figure={f ? <Bar pct={f.need > 0 ? (f.have / f.need) * 100 : 0} tone="danger" label={t('map.haveNeed', { unit: f.unit })} figure={<Figure value={`${f.have} / ${f.need}`} unit={f.unit} />} /> : undefined}
      >
        {refusal.sentence}
      </Note>
      {fixes.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {fixes.map((fix) => (
            <Button key={fix.label} variant="secondary" size="sm" disabled={busy} onClick={fix.run}>
              {fix.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
