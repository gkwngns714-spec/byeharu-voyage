import { useEffect, useState } from 'react'
import { Chip, PLAN_LINE_CLASS } from '../components/ui'
import { formatPriceDelta } from '../lib/format'
import { useT } from '../lib/i18n'
import { cmdRaidOrder, worldEarlySighting, worldRaidRead, type EarlySighting, type RaidOrderWord } from '../lib/rpc'
import { useServedRead } from './useServedRead'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// "IF ATTACKED" — the Buy & sell sheet's one line for her standing order (0477, roadmap 2026-11-23 slice 7).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// Beside the insurance tick, the order a fleet sails under when raiders close: Fight / Flee / Pay, one press each. It is THE standing order
// (0353: `cmd.raid_order`, read by `world.raid_read`; the fleet page's picker, RaidOrder.tsx, is the same order): the server freezes it
// on the voyage as she leaves, so pressed here it holds for this trip. Drawn only while the early sighting is lit (`world.early_sighting`
// on) and orders are in use (`world.raid_read` on): dark, the sheet is exactly as before. Nothing here judges a chance.
// 0554 (owner row 402): the line ends with what Pay would cost now, in coin (`world.raid_read`'s `pay`; nothing aboard: "Empty hold"), whatever
// she holds, so a press moves nothing. The order she is shown with no press of hers is the server's (lit: Pay for a fleet with no guns).

const ORDERS: readonly RaidOrderWord[] = ['FIGHT', 'FLEE', 'PAY']

export function IfAttacked({ fleetId }: { fleetId: string }) {
  const t = useT()
  const lit = useServedRead<EarlySighting>('early-sighting', worldEarlySighting, { name: 'worldEarlySighting', trigger: 0, freshMs: 300_000 })
  const on = lit.view?.on === true
  const [order, setOrder] = useState<{ fleet: string; order: RaidOrderWord | null; pay: number } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!on) return
    let live = true
    void worldRaidRead(fleetId).then((r) => {
      if (live && r.ok) setOrder({ fleet: fleetId, order: r.value.on ? (r.value.order ?? null) : null, pay: r.value.on ? (r.value.pay ?? 0) : 0 })
    })
    return () => {
      live = false
    }
  }, [fleetId, on])

  const now = on && order?.fleet === fleetId ? order.order : null
  if (!now) return null

  const press = (next: RaidOrderWord) => {
    if (busy || next === now) return
    setBusy(true)
    void cmdRaidOrder(fleetId, next).then((r) => {
      if (r.ok) setOrder((was) => ({ fleet: fleetId, order: next, pay: was?.fleet === fleetId ? was.pay : 0 }))
      setBusy(false)
    })
  }

  return (
    <div className={PLAN_LINE_CLASS} data-testid="plan-if-attacked" data-order={now}>
      <span className="shrink-0 text-t-caption text-ink-muted">{t('desk.ifAttacked')}</span>
      <span className="flex gap-2">
        {ORDERS.map((o) => (
          <Chip key={o} on={now === o} onClick={() => press(o)} className="shrink-0 whitespace-nowrap" data-testid={`plan-if-attacked-${o}`}>
            {t(o === 'FLEE' ? 'fight.orderFlee' : o === 'PAY' ? 'fight.orderPay' : 'fight.orderFight')}
          </Chip>
        ))}
      </span>
      <span className="whitespace-nowrap text-t-caption tabular-nums text-ink-muted" data-testid="plan-if-attacked-pay" data-pay={order?.pay ?? 0}>
        {t('fight.orderPay')} {(order?.pay ?? 0) > 0 ? formatPriceDelta(-(order?.pay ?? 0)) : t('fight.noPay_EMPTY')}
      </span>
    </div>
  )
}
