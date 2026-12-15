import { useState } from 'react'
import { Button, Crate, FoldMark, Hint, KEEP_WORDS_CLASS, Note, Paper, Skeleton, Stepper } from '../../../components/ui'
import { paidPerTun } from '../../../domain/fleet'
import { usualShare, type TradeGoodRow } from '../../../domain/market'
import { formatInt, formatPriceFigure } from '../../../lib/format'
import type { FleetView } from '../../../lib/rpc'
import { seaWallOf } from '../../../lib/rpc'
import { useT } from '../../../lib/i18n'
import { BargainPress } from './BargainPress'
import { taxShareWords } from '../../../domain/order'
import { billMoney as money, billSigned as signed, purseMove, soldSum } from './billRules'
import { BillLine, HoldAfter } from './faceParts'
import { UsualPct } from './UsualPct'
import type { SellSheet } from './useSellSheet'
import { HoldBest } from './HoldGoods'
import { PricesPress } from '../../../live/prices/PricesPress'
import type { PricesAsk } from '../../../live/prices/pricesAsk'
import { shown } from '../../../app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// SELL — THE WHOLE HOLD ON ONE BILL (owner row 406, Leg 1 "Trade in one visit"; docs/design/ux-convenience-2026-12-07/PLAN.md)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Where she lies, the Sell face opens on her hold: every good ticked at all she carries of it, ONE bill (the gain or loss against what
// she paid: the trip's one profit, with its tax, wages and dock fee; what she gets) and ONE press at the top, "Sell all". A good unticked, or its count set lower, stays aboard. The
// press sends the ticked lines through the one door that answers each line (`cmd.trade_each`, 0564): a line the city will not take
// stays on the face with the server's own reason, and the rest are sold.
//
// It replaces, on the Trade tab: the hold's own crate and fold, the "Here" row of her cargo's places, the one-good Sell bill where she
// lies and the bill's switch to it. (Selling at a city she does not lie in is still a trip, the bill's Sail & sell; at sea nothing is
// sold: owner row 401.)
//
// EVERY FIGURE IS SERVED: the lines' totals and profits, the tax and the sum are the dry run's (`useTradeEachPreview`), asked for the
// lines as they stand once they have stood still. Nothing is priced or added up here.

/** THE HOLD'S BILL AND ITS ONE PRESS: her hold after, the gain or loss against what she paid, the tax, what she gets; "Sell all". The
 *  paper keeps its lines whatever is ticked, so the press under it never moves. */
export function SellBill({ fleet, sheet }: { fleet: FleetView; sheet: SellSheet }) {
  const t = useT()
  const { preview, lines } = sheet
  const r = preview.receipt
  const waiting = lines.length > 0 && r === null && preview.pending
  // THE ONE PROFIT (0474 / 0490): each sold line's own `trip_net`, the figure the arrival card and the Report print; and what it has
  // already paid: the profit tax, the wages and the dock fee of her call, as the sale itself answered them (billRules `soldSum`)
  const profit = soldSum(r, 'trip_net')
  const cut = (key: 'tax' | 'wages' | 'dock_fee') => {
    const n = soldSum(r, key)
    return n === null ? null : signed(-n)
  }
  // 0565, "Tax 12%": the tax's share of the profit it is charged on, both served (each sold line's `tax` and `profit`, as
  // `cmd.do_sell` answered them; a line sold at a loss is charged none, so only the gains are its base)
  const taxed = (r?.lines ?? []).filter((l) => l.side === 'sell')
  const taxBase = taxed.length > 0 && taxed.every((l) => l.profit !== null) ? taxed.reduce((n, l) => n + Math.max(0, l.profit ?? 0), 0) : null
  const taxPct = taxShareWords(soldSum(r, 'tax'), taxBase)
  // its own words with nothing ticked too ("Sell 0 goods"): the face's switch already reads "Sell" (one label, one control)
  const label = sheet.all ? t('desk.sellAll') : t('desk.sellGoods', { n: formatInt(lines.length), count: lines.length })
  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="sell-bill" data-lines={lines.length} data-all={sheet.all || undefined} data-pending={preview.pending || undefined} data-profit={profit ?? undefined} data-get={r ? purseMove(r) : undefined}>
      <HoldAfter fleet={fleet} receipt={r} dim={preview.pending} />
      <Paper label={t('desk.sell')} className="gap-1! p-3!">
        <BillLine
          label={t(profit !== null && profit < 0 ? 'ui.loss' : 'desk.profit')}
          value={profit === null ? null : signed(profit)}
          tone={profit !== null && profit < 0 ? 'danger' : 'success'}
          waiting={waiting}
          dim={preview.pending}
          data-testid="sell-bill-profit"
        />
        <BillLine label={taxPct ? `${t('desk.tax')} ${taxPct}` : t('desk.tax')} value={cut('tax')} waiting={waiting} dim={preview.pending} data-testid="sell-bill-tax" />
        <BillLine label={t('desk.wages')} value={cut('wages')} waiting={waiting} dim={preview.pending} data-testid="sell-bill-wages" />
        <BillLine label={t('desk.dockFee')} value={cut('dock_fee')} waiting={waiting} dim={preview.pending} data-testid="sell-bill-dock" />
        <BillLine label={t('desk.youGet')} value={r ? money(purseMove(r)) : null} total waiting={waiting} dim={preview.pending} data-testid="sell-bill-total" />
      </Paper>
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        onClick={sheet.send}
        disabled={sheet.busy || lines.length === 0 || preview.pending || r === null}
        busy={sheet.busy}
        busyLabel={t('ui.sending')}
        data-testid="sell-go"
      >
        {label}
      </Button>
      {(sheet.whole ?? preview.refusal) && (
        <Note tone="danger" code={(sheet.whole ?? preview.refusal)?.code} figures={(sheet.whole ?? preview.refusal)?.figures} data-testid="sell-refusal">
          {(sheet.whole ?? preview.refusal)?.sentence}
        </Note>
      )}
    </div>
  )
}

/** HER HOLD, A LINE PER GOOD: the tick, the good, what she carries and what she paid, its price against the usual, and what the line
 *  comes to with its gain or loss. A line pressed opens its count under it (and the bargain); a line the city will not take keeps the
 *  server's reason under it. */
export function SellLines({ fleet, sheet, onTrade }: { fleet: FleetView; sheet: SellSheet; /** A city chosen in a good's Prices table. */ onTrade?: PricesAsk['onTrade'] }) {
  const t = useT()
  const [open, setOpen] = useState<string | null>(null)
  if (sheet.cargo.length === 0) return <Hint data-testid="sell-empty">{t('desk.holdEmpty')}</Hint>
  return (
    <ul className="flex min-w-0 flex-col" data-testid="sell-lines">
      {sheet.cargo.map((r) => (
        <SellLine key={r.code} fleet={fleet} r={r} sheet={sheet} onTrade={onTrade} open={open === r.code} onOpen={() => setOpen(open === r.code ? null : r.code)} />
      ))}
    </ul>
  )
}

function SellLine({ fleet, r, sheet, onTrade, open, onOpen }: { fleet: FleetView; r: TradeGoodRow; sheet: SellSheet; onTrade?: PricesAsk['onTrade']; open: boolean; onOpen: () => void }) {
  const t = useT()
  const on = sheet.ticked(r.code)
  const qty = sheet.qtyOf(r.code)
  const each = sheet.preview.byGood.get(r.code) ?? null
  const refusal = on ? sheet.refusalOf(r.code) : null
  const paid = paidPerTun(fleet, r.code)
  const have = refusal?.code === 'E_DAILY_CAP' ? Math.floor(refusal.figures?.have ?? 0) : 0
  const allowed = have >= 1 && have < qty ? have : null
  const line = each?.line ?? null
  const dim = sheet.preview.pending
  return (
    <li className="flex min-w-0 flex-col border-b border-edge" data-testid="sell-line" data-good={r.code} data-units={r.units} data-qty={on ? qty : 0} data-each={r.sell ?? undefined} data-on={on || undefined} data-refused={refusal?.code}>
      <div className="flex min-h-15 min-w-0 items-start gap-2 py-2">
        <button
          type="button"
          role="checkbox"
          aria-checked={on}
          aria-label={t('desk.sellGood', { good: r.name })}
          onClick={() => sheet.toggle(r.code)}
          className="flex h-11 w-11 shrink-0 items-center justify-center"
          data-testid="sell-tick"
        >
          <span className={`flex h-6 w-6 items-center justify-center rounded-control border-[1.5px] ${on ? 'border-accent text-accent' : 'border-plate-edge text-transparent'}`}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2.5 7.5l3 3 6-7" />
            </svg>
          </span>
        </button>
        <button type="button" aria-expanded={open} onClick={onOpen} className="flex min-h-11 min-w-0 flex-1 items-start gap-3 text-left" data-testid="sell-line-open">
          <Crate code={r.code} category={r.category} />
          <span className="flex min-w-0 flex-1 flex-col pt-0.5">
            <b className={`text-t-body text-ink ${KEEP_WORDS_CLASS}`} data-name="" data-testid="sell-line-name">
              {r.name}
            </b>
            <span className="text-t-caption tabular-nums text-ink-muted">
              <span data-testid="sell-line-units">{formatInt(on ? qty : r.units)}</span>
              {/* goods that cost her nothing (a Land haul, spoils) were not bought: no "paid 0" (owner row 399) */}
              {paid !== null && paid > 0 && <span data-testid="sell-line-paid" data-each={paid}> · {t('desk.paidN', { n: formatPriceFigure(paid) })}</span>}{' '}
              <UsualPct share={usualShare(r.row)} side="sell" />
            </span>
          </span>
          <span className="flex shrink-0 flex-col items-end pt-0.5 text-right">
            {on && line ? (
              <>
                <b className={`text-t-body tabular-nums text-ink transition-opacity ${dim ? 'opacity-60' : ''}`} data-testid="sell-line-total">
                  {money(line.total)}
                </b>
                {/* the line's own profit of the trip (`trip_net`, served: after its tax, wages and dock fee) */}
                {line.trip_net !== null && (
                  <span className={`text-t-caption font-semibold tabular-nums transition-opacity ${line.trip_net < 0 ? 'text-danger' : 'text-success'} ${dim ? 'opacity-60' : ''}`} data-testid="sell-line-profit" data-profit={line.trip_net}>
                    {signed(line.trip_net)}
                  </span>
                )}
              </>
            ) : on && !refusal ? (
              <Skeleton className="h-5 w-14" />
            ) : (
              // a line held back, or one the city will not take: the city's bid for one, where it has one
              r.sell !== null && (
                <span className="text-t-caption tabular-nums text-ink-muted" data-testid="sell-line-each">
                  {t('desk.sell')} <b className="text-ink">{formatPriceFigure(r.sell)}</b>
                </span>
              )
            )}
          </span>
          <FoldMark className={`mt-1 text-ink-muted ${open ? 'rotate-90' : ''}`} />
        </button>
      </div>
      {refusal && (
        <Note
          tone="danger"
          code={refusal.code}
          figures={refusal.figures}
          sea={seaWallOf(refusal)}
          className="mb-2"
          // OVER THE DAY'S ALLOWANCE (E_DAILY_CAP: the city takes so much of a good a day, and a count over it is refused whole): the
          // server says what it still takes (`have`), and one press sets the line to that
          action={
            allowed !== null ? (
              <Button className="min-h-11 shrink-0" onClick={() => sheet.setQty(r.code, allowed)} data-testid="sell-line-fix" data-units={allowed}>
                {t('desk.sellOnly', { n: formatInt(allowed) })}
              </Button>
            ) : undefined
          }
          data-testid="sell-line-refusal"
        >
          {refusal.sentence}
        </Note>
      )}
      {open && (
        <div className="flex min-w-0 flex-col gap-2 pb-3" data-testid="sell-line-amount">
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
          {shown('bargain') && r.goodId && <BargainPress key={r.code} fleet={fleet.id} goodId={r.goodId} code={r.code} side="sell" onTried={sheet.again} />}
          {/* WHERE ELSE IT SELLS (owner row 406, Leg 3): the best of the cities she knows, and the good's Prices table */}
          {shown('answers') && <HoldBest fleet={fleet} goodId={r.goodId} className="" />}
          {r.goodId && <PricesPress good={r.goodId} fleet={fleet.id} onTrade={onTrade} className="self-start" data-testid="cargo-prices" />}
        </div>
      )}
    </li>
  )
}
