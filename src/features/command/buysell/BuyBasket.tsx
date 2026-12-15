import { useEffect } from 'react'
import { Button, Chip, KEEP_WORDS_CLASS, Note, Paper, Row, Stepper, useRememberedQuantity } from '../../../components/ui'
import type { TradeGoodRow } from '../../../domain/market'
import { HOLD_BOUND, boundWhy, useBuyCapacity } from '../../../live/useBuyCapacity'
import { useWorld } from '../../../live/worldStore'
import { formatInt } from '../../../lib/format'
import type { FleetView } from '../../../lib/rpc'
import { seaWallOf } from '../../../lib/rpc'
import { useT } from '../../../lib/i18n'
import { BargainPress } from './BargainPress'
import { BUY_COUNT, billMoney as money, billSigned as signed, firstBuy, purseMove, whyOf } from './billRules'
import { BillLine, HoldAfter } from './faceParts'
import { useBasket, type Basket } from './useBasket'
import type { SheetDone } from './useSellSheet'
import { shown } from '../../../app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// BUY — A BASKET, ONE BILL, ONE PRESS (owner row 406, Leg 1 "Trade in one visit"; docs/design/ux-convenience-2026-12-07/PLAN.md)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Where she lies, every good the city sells has an Add press. A good added stands in the basket (store/manifest.ts: the lines staged
// for this fleet at this port) with its count under it (the one quantity control, sized by the served ceiling and her last choice).
// The head of the face shows her hold as it will stand after the purchase, the cost, and ONE press: "Buy 2 goods". The press sends the
// lines through the one door that answers each line (`cmd.trade_each`, 0564): a line the city refuses stays in the basket with the
// server's own reason, the rest are bought.
//
// It is the ONE way to buy where she lies (owner row 408, 2026-12-08: "Buy paths = basket only"): on Trade's Buy face and on HQ's Market
// sheet (`BasketSheet`). A good's bill has no press that buys it where she lies; its Buy & sell is a trip.
//
// EVERY FIGURE IS SERVED: each line's ceiling is `world.buy_capacity`'s, each line's cost, the tax, the sum and the hold after are the
// dry run's (`useTradeEachPreview`), asked for the lines as they stand once they have stood still. Nothing is priced or added up here.
// A LINE NOT SIZED YET (its ceiling is still on the wire) stands at 0 and is not sent.

/** THE BASKET'S HEAD: her hold after the purchase, the tax, the cost, and the one press. It always stands, as high empty as full, so
 *  a good added moves nothing above the goods. */
export function BasketHead({ fleet, basket }: { fleet: FleetView; basket: Basket }) {
  const t = useT()
  const { preview, lines } = basket
  const r = preview.receipt
  const waiting = lines.length > 0 && r === null && preview.pending
  const refusal = basket.whole ?? preview.refusal
  return (
    <div className="flex min-w-0 flex-col gap-2" data-testid="basket" data-lines={lines.length} data-goods={basket.goods.length} data-pending={preview.pending || undefined}>
      <HoldAfter fleet={fleet} receipt={r} dim={preview.pending} />
      {/* kept tight: on a phone a whole priced good stands above the fold under this head (K.1, tests/layout.spec.ts) */}
      <Paper label={t('desk.basket')} className="gap-1! px-3! py-2!">
        {basket.goods.length === 0 ? (
          <BillLine label={t('desk.basketEmpty')} value={null} data-testid="basket-empty" />
        ) : (
          <BillLine label={t('desk.tax')} value={r ? signed(-r.totals.tax) : null} waiting={waiting} dim={preview.pending} data-testid="basket-tax" />
        )}
        <BillLine label={t('desk.cost')} value={r ? money(purseMove(r)) : null} total waiting={waiting} dim={preview.pending} data-testid="basket-cost" />
      </Paper>
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        onClick={basket.send}
        disabled={basket.busy || lines.length === 0 || preview.pending || r === null}
        busy={basket.busy}
        busyLabel={t('ui.sending')}
        data-testid="basket-go"
      >
        {/* its own words, empty too ("Buy 0 goods"): the bill of one good under it has a press that reads "Buy" (one label, one control) */}
        {t('desk.buyGoods', { n: formatInt(lines.length), count: lines.length })}
      </Button>
      {refusal && (
        <Note tone="danger" code={refusal.code} figures={refusal.figures} data-testid="basket-refusal">
          {refusal.sentence}
        </Note>
      )}
    </div>
  )
}

/** THE ADD PRESS of a good's row or crate: "Add", or its count once it stands in the basket (pressed again, it is taken out). */
export function AddPress({ r, basket, className = '' }: { r: TradeGoodRow; basket: Basket; className?: string }) {
  const t = useT()
  const on = basket.has(r.code)
  const qty = basket.qtyOf(r.code)
  return (
    <Chip
      on={on}
      onClick={() => (on ? basket.drop(r.code) : basket.add(r.code))}
      className={`min-w-13 shrink-0 font-bold tabular-nums ${on ? '' : 'text-accent!'} ${className}`}
      aria-label={t(on ? 'desk.dropGood' : 'desk.addGood', { good: r.name })}
      data-testid="basket-add"
      data-good={r.code}
      data-on={on || undefined}
      data-qty={qty}
    >
      {on ? (qty > 0 ? `×${formatInt(qty)}` : '…') : t('desk.add')}
    </Chip>
  )
}

/** A GOOD IN THE BASKET: its count (the one quantity control, under the served ceiling), what the line costs, the bargain, and the
 *  server's reason when the line cannot go. `named`: the line carries the good's name (the desk's column; a phone's row above names it). */
export function BasketLine({ fleet, r, basket, named = false }: { fleet: FleetView; r: TradeGoodRow; basket: Basket; named?: boolean }) {
  const t = useT()
  const capacity = useBuyCapacity(fleet.id, r.code)
  const ducats = useWorld((s) => s.ducats)
  const step = useWorld((s) => s.snapshot?.config.trade_step_tuns ?? 1)
  const ceiling = capacity.bound?.max ?? 0
  const qty = basket.qtyOf(r.code)
  const remembered = useRememberedQuantity(BUY_COUNT, 1, ceiling)
  // THE FIRST COUNT, once its ceiling is served: her last choice against it, else the first count of every buy (billRules.ts). A count
  // over a ceiling that has come down (another line bought, a price step) is brought back under it.
  const first = ceiling > 0 ? Math.min(ceiling, remembered ?? firstBuy(ceiling, ducats, r.buy)) : 0
  const { setQty } = basket
  useEffect(() => {
    if (ceiling <= 0) return
    if (qty === 0) setQty(r.code, first)
    else if (qty > ceiling) setQty(r.code, ceiling)
    // `setQty` is rebuilt every render; the count, its ceiling and the first count are the dependency
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qty, ceiling, first, r.code])
  const each = basket.preview.byGood.get(r.code) ?? null
  const refusal = basket.refusalOf(r.code)
  const dim = basket.preview.pending
  return (
    <div className="flex min-w-0 flex-col gap-2 pb-3" data-testid="basket-line" data-good={r.code} data-qty={qty} data-refused={refusal?.code}>
      <div className="flex min-h-6 items-baseline justify-between gap-3">
        <span className={`min-w-0 text-t-label ${named ? `font-semibold text-ink ${KEEP_WORDS_CLASS}` : 'text-ink-muted'}`} data-name={named ? '' : undefined}>
          {named ? r.name : t('desk.cost')}
        </span>
        <b className={`text-t-label font-bold tabular-nums text-ink transition-opacity ${dim ? 'opacity-60' : ''}`} data-testid="basket-line-cost">
          {each?.line ? money(each.line.total) : ''}
        </b>
      </div>
      {qty > 0 ? (
        <Stepper
          value={qty}
          onChange={(n) => setQty(r.code, n)}
          max={Math.max(ceiling, Math.floor(r.row?.stock ?? 0))}
          cap={ceiling}
          min={1}
          step={1}
          lot={Math.max(1, Math.round(step))}
          why={whyOf(t, boundWhy(capacity.bound?.binding))}
          remember={BUY_COUNT}
          label={t('ui.unitsOf', { good: r.name })}
          unit={t('desk.unitWord', { count: qty })}
          data-testid="basket-qty"
        />
      ) : (
        <Row
          label={t('desk.units')}
          tone="muted"
          value={capacity.loading && capacity.bound === null ? t('ui.checkingMax') : capacity.bound?.binding === HOLD_BOUND ? t('desk.holdFull') : t('ui.maxUnknown')}
          hairline={false}
          data-testid="basket-line-none"
        />
      )}
      {refusal && (
        <Note tone="danger" code={refusal.code} figures={refusal.figures} sea={seaWallOf(refusal)} data-testid="basket-line-refusal">
          {refusal.sentence}
        </Note>
      )}
      {shown('bargain') && r.goodId && qty > 0 && <BargainPress key={r.code} fleet={fleet.id} goodId={r.goodId} code={r.code} side="buy" onTried={basket.again} />}
      {named && (
        <button type="button" onClick={() => basket.drop(r.code)} className="flex min-h-11 items-center self-start text-t-label font-semibold text-accent" data-testid="basket-drop">
          {t('desk.drop')}
        </button>
      )}
    </div>
  )
}

/** THE BASKET ON HQ'S TRADE SHEET (owner row 408, 2026-12-08: "Buy paths = basket only"): a Buy pressed on HQ's Market puts that good in
 *  her basket for the port, and the basket stands over the good's bill: its head (her hold after, the tax, the cost, the one press)
 *  and a line per good in it. The same basket, the same door and the same parts as Trade's Buy face. */
export function BasketSheet({ fleet, port, rows, good, stamp, onDone }: { fleet: FleetView; port: string; rows: readonly TradeGoodRow[]; /** The good pressed: put in the basket as the sheet opens. */ good: string; stamp: string; onDone: (d: SheetDone) => void }) {
  const basket = useBasket(fleet, port, true, stamp, onDone)
  useEffect(() => {
    if (!basket.has(good)) basket.add(good)
    // once per good pressed: a good bought leaves the basket and is not put back by itself
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [good, port, fleet.id])
  const lines = basket.goods.map((c) => rows.find((r) => r.code === c)).filter((r): r is TradeGoodRow => r !== undefined)
  return (
    <div className="flex min-w-0 flex-col gap-2 pb-3" data-testid="trade-basket">
      <BasketHead fleet={fleet} basket={basket} />
      {lines.map((r) => (
        <BasketLine key={r.code} fleet={fleet} r={r} basket={basket} named />
      ))}
    </div>
  )
}
