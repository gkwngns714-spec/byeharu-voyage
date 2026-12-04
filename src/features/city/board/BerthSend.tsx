import { useNavigate } from 'react-router-dom'
import { Button, Crate, FigurePair, Icon, Skeleton } from '../../../components/ui'
import { useCommandDraft } from '../../../domain/order'
import { formatInt, formatRealShort } from '../../../lib/format'
import { signed } from './rateLines'
import { properName, useT } from '../../../lib/i18n'
import type { FleetView } from '../../../lib/rpc'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { useBestSend, useSendPress } from './bestSend'

// AN IDLE FLEET'S FOLD OFFERS SOMETHING TO DO (2026-12-03, docs/design/ui-review-2026-12-03.md "an idle fleet's fold in HQ offers nothing
// to do"): her best sale from where she lies, in figures (the good, where, the profit, the time), and ONE brass button, Send, which opens
// that trip's trade sheet in place. With no sale that pays, the button is Map, with her in hand: the chart is where a voyage is chosen.

export function BerthSend({ fleet }: { fleet: FleetView }) {
  const t = useT()
  const best = useBestSend(fleet)
  const send = useSendPress()
  const navigate = useNavigate()
  const selectFleet = useCommandDraft((s) => s.selectFleet)
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  if (best === undefined) return <Skeleton className="mb-4 h-24 w-full" />
  return (
    <div className="mb-4 flex flex-col gap-3" data-testid="hq-send">
      {best && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2" data-testid="hq-send-sale" data-good={best.sale.good} data-port={best.sale.port ?? undefined}>
          <span className="flex min-w-0 items-center gap-3">
            <Crate code={best.sale.good} category={goodByCode[best.sale.good]?.category ?? ''} />
            <span className="flex min-w-0 flex-col">
              <span className="font-name text-t-heading font-bold text-ink">{properName('good', best.sale.good, goodByCode[best.sale.good]?.name ?? best.sale.good)}</span>
              <span className="text-t-caption text-ink-muted">{t('hq.toPort', { port: portNameOf(portByCode, best.sale.port ?? '') })}</span>
            </span>
          </span>
          <FigurePair label={t('corp.profit')} value={signed(best.sale.profit ?? 0)} size="figure" tone="success" />
          {best.sale.seconds != null && <FigurePair label={t('hq.time')} value={formatRealShort(best.sale.seconds * 1000)} size="figure" />}
          {best.sale.cost != null && <FigurePair label={t('corp.cost')} value={formatInt(best.sale.cost)} size="figure" />}
        </div>
      )}
      <Button
        variant="primary"
        size="lg"
        className="w-full sm:w-auto sm:self-start"
        data-testid="hq-send-go"
        disabled={best?.stale === true}
        onClick={() => {
          if (best) send(best)
          else {
            selectFleet(fleet.id)
            navigate('/map')
          }
        }}
      >
        <Icon name={best ? 'sailing' : 'compass'} size={20} />
        {best ? t('hq.sendShip', { name: fleet.name }) : t('shell.tab_Map')}
      </Button>
    </div>
  )
}
