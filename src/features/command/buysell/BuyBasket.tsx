import { useEffect } from 'react'
import { Button, Chip, KEEP_WORDS_CLASS, Note, Row, Stepper, useRememberedQuantity } from '../../../components/ui'
import type { TradeGoodRow } from '../../../domain/market'
import { HOLD_BOUND, boundWhy, useBuyCapacity } from '../../../live/useBuyCapacity'
import { useWorld } from '../../../live/worldStore'
import { formatInt, formatPriceFigure } from '../../../lib/format'
import type { FleetView } from '../../../lib/rpc'
import { seaWallOf } from '../../../lib/rpc'
import { useT } from '../../../lib/i18n'
import { BargainPress } from './BargainPress'
import { BUY_COUNT, billMoney as money, firstBuy, purseMove, whyOf } from './billRules'
import { BillBar, BillCell, HoldCell } from './faceParts'
import { useBasket, type Basket } from './useBasket'
import type { SheetDone } from './useSellSheet'
import { shown } from '../../../app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// BUY: ADD ON A GOOD, ONE BILL LINE, ONE PRESS (owner row 406 Leg 1; UX plan 2026-12-15, slice B5)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Where she lies, every good the city sells has an Add press. A good added stands in the basket (store/manifest.ts: the lines staged for
// this fleet at this port) at its first count; its Add reads the count ("×12"). The good's tray (TradeGoodTray.tsx) has the count's stepper.
// The bill line shows her hold after the purchase, the cost, and the one Buy. The press sends the lines through the one door that
// answers each line (`cmd.trade_each`, 0564): a line the city refuses stays in the basket with the server's own reason, the rest are
// bought.
//
// It is the ONE way to buy where she lies (owner row 408, 2026-12-08: "Buy paths = basket only"): on Trade and on HQ's Market sheet
// (`BasketSheet`).
//
// EVERY FIGURE IS SERVED: each line's ceiling is `world.buy_capacity`'s, each line's cost, the sum and the hold after are the dry run's
// (`useTradeEachPreview`), asked for the lines as they stand once they have stood still. Nothing is priced or added up here.
// WHAT SHE PAYS A UNIT AT THE COUNT CHOSEN stands beside the line's cost: the served cost over the served count ("151 each"). The
// row's listed price is the price of ONE unit, and a count moves it; this is the figure a unit of this purchase costs her.
// A LINE NOT SIZED YET (its ceiling is still on the wire) stands at 0 and is not sent.

/** THE BUY FACE'S BILL LINE: her hold after, the cost, Buy. */
export function BuyBar({ fleet, basket }: { fleet: FleetView; basket: Basket }) {
  const t = useT()
  const { preview, lines } = basket
  const r = preview.receipt
  return (
    <BillBar
      label={t('desk.buy')}
      refusal={basket.whole ?? preview.refusal}
      data-testid="basket"
      data-lines={lines.length}
      data-goods={basket.goods.length}
      data-pending={preview.pending || undefined}
      press={
        <Button
          variant="primary"
          className="w-24 shrink-0 px-2!"
          onClick={basket.send}
          disabled={basket.busy || lines.length === 0 || preview.pending || r === null}
          busy={basket.busy}
          busyLabel={t('ui.sending')}
          aria-label={t('desk.buyGoods', { n: formatInt(lines.length), count: lines.length })}
          data-testid="basket-go"
          data-confirm=""
        >
          {t('desk.buy')}
        </Button>
      }
    >
      <HoldCell fleet={fleet} receipt={r} dim={preview.pending} />
      <BillCell label={t('desk.cost')} value={r ? money(purseMove(r)) : null} waiting={lines.length > 0 && r === null && preview.pending} dim={preview.pending} data-testid="basket-cost" />
    </BillBar>
  )
}

/** THE ADD PRESS of a good's row: "Add", or its count once it stands in the basket (pressed again, it is taken out). One width in both,
 *  so a press moves no word of the row. */
export function AddPress({ r, basket }: { r: TradeGoodRow; basket: Basket }) {
  const t = useT()
  const on = basket.has(r.code)
  const qty = basket.qtyOf(r.code)
  return (
    <Chip
      on={on}
      onClick={() => (on ? basket.drop(r.code) : basket.add(r.code))}
      className={`w-17 shrink-0 px-1! font-bold tabular-nums ${on ? '' : 'text-accent!'}`}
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

/** THE FIRST COUNT OF A GOOD IN THE BASKET, once its ceiling is served: her last choice against it, else the first count of every buy
 *  (billRules.ts). A count over a ceiling that has come down (another line bought, a price step) is brought back under it. It draws
 *  nothing: one stands per good in the basket, whatever is open. */
export function BasketSizer({ fleet, r, basket }: { fleet: FleetView; r: TradeGoodRow; basket: Basket }) {
  const capacity = useBuyCapacity(fleet.id, r.code)
  const ducats = useWorld((s) => s.ducats)
  const ceiling = capacity.bound?.max ?? 0
  const qty = basket.qtyOf(r.code)
  const remembered = useRememberedQuantity(BUY_COUNT, 1, ceiling)
  const first = ceiling > 0 ? Math.min(ceiling, remembered ?? firstBuy(ceiling, ducats, r.buy)) : 0
  const { setQty } = basket
  useEffect(() => {
    if (ceiling <= 0) return
    if (qty === 0) setQty(r.code, first)
    else if (qty > ceiling) setQty(r.code, ceiling)
    // `setQty` is rebuilt every render; the count, its ceiling and the first count are the dependency
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qty, ceiling, first, r.code])
  return null
}

/** HOW MANY OF A GOOD: the one quantity control under the served ceiling, what the line costs, and the server's reason when it cannot
 *  go. A good not in the basket stands at 0; a count set puts it in, 0 takes it out. `named`: the line carries the good's name (HQ's
 *  sheet; in the tray the title is the name). */
export function BuyAmount({ fleet, r, basket, named = false }: { fleet: FleetView; r: TradeGoodRow; basket: Basket; named?: boolean }) {
  const t = useT()
  const capacity = useBuyCapacity(fleet.id, r.code)
  const step = useWorld((s) => s.snapshot?.config.trade_step_tuns ?? 1)
  const ceiling = capacity.bound?.max ?? 0
  const qty = basket.qtyOf(r.code)
  const each = basket.preview.byGood.get(r.code) ?? null
  const refusal = basket.has(r.code) ? basket.refusalOf(r.code) : null
  return (
    <div className="flex min-w-0 flex-col gap-2" data-testid="basket-line" data-good={r.code} data-qty={qty} data-refused={refusal?.code}>
      <div className="flex min-h-6 items-baseline justify-between gap-3">
        <span className={`min-w-0 text-t-label ${named ? `font-semibold text-ink ${KEEP_WORDS_CLASS}` : 'text-ink-muted'}`} data-name={named ? '' : undefined}>
          {named ? r.name : t('desk.cost')}
        </span>
        <span className={`flex shrink-0 items-baseline gap-2 tabular-nums transition-opacity ${basket.preview.pending ? 'opacity-60' : ''}`}>
          {each?.line && each.line.qty > 0 && (
            <span className="text-t-caption text-ink-muted" data-testid="basket-line-each" data-each={each.line.total / each.line.qty}>
              {t('prices.each', { n: formatPriceFigure(each.line.total / each.line.qty) })}
            </span>
          )}
          <b className="text-t-label font-bold text-ink" data-testid="basket-line-cost">
            {each?.line ? money(each.line.total) : ''}
          </b>
        </span>
      </div>
      {ceiling > 0 ? (
        <Stepper
          value={qty}
          onChange={(n) => (n > 0 ? basket.setQty(r.code, n) : basket.drop(r.code))}
          max={Math.max(ceiling, Math.floor(r.row?.stock ?? 0))}
          cap={ceiling}
          min={0}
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
    </div>
  )
}

/** THE BASKET ON HQ'S TRADE SHEET (owner row 408, 2026-12-08: "Buy paths = basket only"): a Buy pressed on HQ's Market puts that good in
 *  her basket for the port: Trade's bill line, and a count per good in it. The same basket, the same door, the same parts. */
export function BasketSheet({ fleet, port, rows, good, stamp, onDone }: { fleet: FleetView; port: string; rows: readonly TradeGoodRow[]; /** The good pressed: put in the basket as the sheet opens. */ good: string; stamp: string; onDone: (d: SheetDone) => void }) {
  const t = useT()
  const basket = useBasket(fleet, port, true, stamp, onDone)
  useEffect(() => {
    if (!basket.has(good)) basket.add(good)
    // once per good pressed: a good bought leaves the basket and is not put back by itself
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [good, port, fleet.id])
  const lines = basket.goods.map((c) => rows.find((r) => r.code === c)).filter((r): r is TradeGoodRow => r !== undefined)
  return (
    <div className="flex min-w-0 flex-col gap-3 pb-3" data-testid="trade-basket">
      <BuyBar fleet={fleet} basket={basket} />
      {lines.map((r) => (
        <div key={r.code} className="flex min-w-0 flex-col">
          <BasketSizer fleet={fleet} r={r} basket={basket} />
          <BuyAmount fleet={fleet} r={r} basket={basket} named />
          <button type="button" onClick={() => basket.drop(r.code)} className="flex min-h-11 items-center self-start text-t-label font-semibold text-accent" data-testid="basket-drop">
            {t('desk.drop')}
          </button>
        </div>
      ))}
    </div>
  )
}
