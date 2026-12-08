import { CHART_CHROME } from '../../chart'
import { Chip } from '../../components/ui'
import { useT } from '../../lib/i18n'
import { usePins, usePinsStore, type PinnedGood } from '../../live/pins'

/** THE PRICES LAYER'S KEY (owner row 406, Leg 3: a pinned good "colours the Map"): which good the rings are for, what a ring says,
 *  and, with more than one good pinned, the others to choose from (chips; they wrap). Chrome of the chart: a press here never pans it
 *  and no name prints under it. */
export function PricesKey({ good, known }: { good: PinnedGood; /** How many cities are ringed; null while the read is on the wire. */ known: number | null }) {
  const t = useT()
  const { goods } = usePins()
  return (
    <div {...CHART_CHROME} className="pointer-events-auto flex max-w-64 flex-col gap-1.5 rounded-tile bg-surface/90 p-2 shadow-sheet backdrop-blur" data-testid="map-prices-key" data-good={good.code} data-known={known ?? undefined}>
      <b className="text-t-caption text-ink">{t('prices.mapOf', { good: good.name })}</b>
      <span className="flex flex-wrap gap-3 text-t-caption text-ink-muted">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-3 rounded-full border-2 border-success" />
          {t('prices.cheap')}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-3 rounded-full border-2 border-warning ring-1 ring-warning ring-offset-1 ring-offset-surface" />
          {t('prices.dear')}
        </span>
      </span>
      {known === 0 && <span className="text-t-caption text-ink-muted">{t('prices.none')}</span>}
      {goods.length > 1 && (
        <span className="flex flex-wrap gap-1.5" data-testid="map-prices-goods">
          {goods.map((g) => (
            <Chip key={g.code} on={g.code === good.code} onClick={() => usePinsStore.getState().chooseMapGood(g.code)} data-testid="map-prices-good">
              {g.name}
            </Chip>
          ))}
        </span>
      )}
    </div>
  )
}
