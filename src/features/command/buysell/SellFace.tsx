import { Button, Note, Skeleton, Stepper, refusalWords } from '../../../components/ui'
import { GoodRow } from '../../../components/goods'
import { paidPerTun } from '../../../domain/fleet'
import { usualShare, type TradeGoodRow } from '../../../domain/market'
import { formatInt, formatPriceFigure } from '../../../lib/format'
import type { FleetView, Refusal } from '../../../lib/rpc'
import { seaWallOf } from '../../../lib/rpc'
import { MasteryMark } from '../../../live/MasteryMark'
import { PricesCell } from '../../../live/prices/PricesCell'
import type { PricesAsk } from '../../../live/prices/pricesAsk'
import { useLocale, useT } from '../../../lib/i18n'
import { BargainPress } from './BargainPress'
import { billMoney as money, billSigned as signed, purseMove, soldSum } from './billRules'
import { BillBar, BillCell, HoldCell } from './faceParts'
import { UsualPct } from './UsualPct'
import type { SellSheet } from './useSellSheet'
import { shown } from '../../../app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// SELL: THE WHOLE HOLD, ONE BILL LINE, ONE PRESS (owner row 406 Leg 1; UX plan 2026-12-15, slice B5)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Where she lies, the Sell face opens on her hold: every good ticked at all she carries of it, one bill line (her hold after, the one
// profit, what she gets) and one press, "Sell all". A good unticked, or its count set lower in its tray (TradeGoodTray.tsx), stays aboard.
// The press sends the ticked lines through the one door that answers each line (`cmd.trade_each`, 0564): a line the city will not take
// stays on the face with the server's own reason, and the rest are sold. With nothing aboard there is no bill and no press.
//
// EVERY FIGURE IS SERVED: the lines' totals and profits and the sum are the dry run's (`useTradeEachPreview`), asked for the lines as
// they stand once they have stood still. Nothing is priced or added up here.

/** THE SELL FACE'S BILL LINE. The one profit is each sold line's own `trip_net` (0474 / 0490: after its tax, wages and dock fee), the
 *  figure the arrival card prints. */
export function SellBar({ fleet, sheet }: { fleet: FleetView; sheet: SellSheet }) {
  const t = useT()
  const { preview, lines } = sheet
  const r = preview.receipt
  const waiting = lines.length > 0 && r === null && preview.pending
  const profit = soldSum(r, 'trip_net')
  return (
    <BillBar
      label={t('desk.sell')}
      refusal={sheet.whole ?? preview.refusal}
      data-testid="sell-bill"
      data-lines={lines.length}
      data-all={sheet.all || undefined}
      data-pending={preview.pending || undefined}
      data-profit={profit ?? undefined}
      data-get={r ? purseMove(r) : undefined}
      press={
        <Button
          variant="primary"
          className="w-24 shrink-0 px-2!"
          onClick={sheet.send}
          disabled={sheet.busy || lines.length === 0 || preview.pending || r === null}
          busy={sheet.busy}
          busyLabel={t('ui.sending')}
          aria-label={sheet.all ? undefined : t('desk.sellGoods', { n: formatInt(lines.length), count: lines.length })}
          data-testid="sell-go"
          data-confirm=""
        >
          {t(sheet.all ? 'desk.sellAll' : 'desk.sell')}
        </Button>
      }
    >
      {/* under 375 px the line has room for the money alone */}
      <HoldCell fleet={fleet} receipt={r} dim={preview.pending} className="max-[374px]:hidden" />
      <BillCell
        label={t(profit !== null && profit < 0 ? 'ui.loss' : 'desk.profit')}
        value={profit === null ? null : signed(profit)}
        tone={profit !== null && profit < 0 ? 'danger' : 'success'}
        waiting={waiting}
        dim={preview.pending}
        data-testid="sell-bill-profit"
      />
      <BillCell label={t('desk.youGet')} value={r ? money(purseMove(r)) : null} waiting={waiting} dim={preview.pending} data-testid="sell-bill-total" />
    </BillBar>
  )
}

/** HOW MANY A REFUSED LINE MAY STILL SELL: over the day's allowance (E_DAILY_CAP: the city takes so much of a good a day, and a count
 *  over it is refused whole) the server says what it still takes (`have`). Null: the line has no such way out. */
function allowedOf(refusal: Refusal | null, qty: number): number | null {
  const have = refusal?.code === 'E_DAILY_CAP' ? Math.floor(refusal.figures?.have ?? 0) : 0
  return have >= 1 && have < qty ? have : null
}

const TICK = (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2.5 7.5l3 3 6-7" />
  </svg>
)

/** ONE GOOD OF HER HOLD: the tick; the crate, the name, how many, what she paid and the price against its usual; what the line comes to
 *  and its profit. Pressed, its tray opens. A line the city will not take says why in its second line, in the row's own height. */
export function SellLine({ fleet, r, sheet, open, onOpen, onPrices }: { fleet: FleetView; r: TradeGoodRow; sheet: SellSheet; open: boolean; onOpen: () => void; onPrices: PricesAsk['onTrade'] }) {
  const t = useT()
  const locale = useLocale()
  const on = sheet.ticked(r.code)
  const qty = sheet.qtyOf(r.code)
  const line = sheet.preview.byGood.get(r.code)?.line ?? null
  const refusal = on ? sheet.refusalOf(r.code) : null
  const allowed = allowedOf(refusal, qty)
  const paid = paidPerTun(fleet, r.code)
  const dim = sheet.preview.pending ? 'opacity-60' : ''
  const tick = (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={t('desk.sellGood', { good: r.name })}
      onClick={() => sheet.toggle(r.code)}
      className="flex h-11 w-11 shrink-0 items-center justify-center"
      data-testid="sell-tick"
    >
      <span className={`flex h-6 w-6 items-center justify-center rounded-control border-[1.5px] ${on ? 'border-accent text-accent' : 'border-plate-edge text-transparent'}`}>{TICK}</span>
    </button>
  )
  // over the day's allowance: one press sets the line to what the city still takes
  const fix = allowed !== null && (
    <Button size="sm" className="shrink-0" onClick={() => sheet.setQty(r.code, allowed)} data-testid="sell-line-fix" data-units={allowed}>
      {t('desk.sellOnly', { n: formatInt(allowed) })}
    </Button>
  )
  const sub = refusal ? (
    <span className="block truncate text-t-caption text-danger" data-testid="sell-line-refusal">
      {refusalWords(locale, refusal.code, refusal.figures, refusal.sentence) || refusal.sentence}
    </span>
  ) : (
    <span className="flex min-w-0 justify-between gap-2 text-t-caption tabular-nums text-ink-muted">
      <span>
        <span data-testid="sell-line-units">{formatInt(on ? qty : r.units)}</span>
        {/* goods that cost her nothing (a Land haul, spoils) were not bought: no "paid 0" (owner row 399) */}
        {paid !== null && paid > 0 && <span data-testid="sell-line-paid" data-each={paid}> · {t('desk.paidN', { n: formatPriceFigure(paid) })}</span>}{' '}
        <UsualPct share={usualShare(r.row, 'sell')} side="sell" />
      </span>
      {/* the line's own profit of the trip (`trip_net`, served: after its tax, wages and dock fee) */}
      {on && line && line.trip_net !== null && (
        <span className={`font-semibold transition-opacity ${line.trip_net < 0 ? 'text-danger' : 'text-success'} ${dim}`} data-testid="sell-line-profit" data-profit={line.trip_net}>
          {signed(line.trip_net)}
        </span>
      )}
    </span>
  )
  const value =
    on && line ? (
      <b className={`transition-opacity ${dim}`} data-testid="sell-line-total">
        {money(line.total)}
      </b>
    ) : on && !refusal ? (
      <Skeleton className="h-5 w-14" />
    ) : // a line held back, or one the city will not take: the city's bid for one, where it has one
    r.sell !== null ? (
      <span className="text-t-caption text-ink-muted" data-testid="sell-line-each">
        {t('desk.sell')} <b className="text-ink">{formatPriceFigure(r.sell)}</b>
      </span>
    ) : undefined
  return (
    <div data-testid="sell-line" data-good={r.code} data-units={r.units} data-qty={on ? qty : 0} data-each={r.sell ?? undefined} data-on={on || undefined} data-refused={refusal?.code}>
      <GoodRow
        good={{ code: r.code, name: r.name, category: r.category }}
        crate
        end
        selected={open}
        onPress={onOpen}
        nameTestid="sell-line-name"
        ring={<MasteryMark code={r.code} name={r.name} />}
        before={tick}
        beside={
          <>
            {fix}
            <PricesCell good={r.goodId} fleet={fleet.id} onTrade={onPrices} />
          </>
        }
        sub={sub}
        value={value}
        data-testid="sell-line-open"
      />
    </div>
  )
}

/** HOW MANY OF A CARRIED GOOD TO SELL: the one quantity control, and the server's reason in full when the line cannot go. */
export function SellAmount({ fleet, r, sheet }: { fleet: FleetView; r: TradeGoodRow; sheet: SellSheet }) {
  const t = useT()
  const qty = sheet.qtyOf(r.code)
  const refusal = sheet.ticked(r.code) ? sheet.refusalOf(r.code) : null
  return (
    <div className="flex min-w-0 flex-col gap-2" data-testid="sell-line-amount">
      <Stepper
        value={qty}
        onChange={(n) => sheet.setQty(r.code, n)}
        max={r.units}
        min={1}
        step={1}
        most="all"
        label={t('ui.unitsOf', { good: r.name })}
        unit={t('desk.unitWord', { count: qty })}
        data-testid="sell-line-qty"
      />
      {refusal && (
        <Note tone="danger" code={refusal.code} figures={refusal.figures} sea={seaWallOf(refusal)} data-testid="sell-amount-refusal">
          {refusal.sentence}
        </Note>
      )}
      {shown('bargain') && r.goodId && <BargainPress key={r.code} fleet={fleet.id} goodId={r.goodId} code={r.code} side="sell" onTried={sheet.again} />}
    </div>
  )
}
