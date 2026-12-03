import { FleetPicture, type BerthState } from '../../components/ui'
import type { FleetView } from '../../lib/rpc'
import { whereabouts } from '../../domain/fleet'
import { useT } from '../../lib/i18n'
import { ORDER_PANE } from './orderPane'

// THE ORDER AREA WITH NOTHING CHOSEN: her fleets, each her picture (FleetPicture's map mark, the one way a fleet is drawn).
// A press selects her: the chart comes to her and her panel stands here in their place. Pressing a harbour on the chart puts
// the order for it here instead. Nothing opens over the chart.

const stateOf = (f: FleetView): BerthState => (whereabouts(f).kind === 'sailing' ? 'sea' : 'idle')

export function FleetRoster({ fleets, selectedId, onSelect }: { fleets: readonly FleetView[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const t = useT()
  return (
    <section className={ORDER_PANE} aria-label={t('map.yourFleets')} data-testid="map-fleets-corner">
      <h2 className="shrink-0 pb-2 text-t-caption font-semibold tracking-wide text-ink-muted uppercase">{t('map.yourFleets')}</h2>
      <div className="bv-scroll min-h-0 flex-1 overflow-y-auto">
        {fleets.length === 0 ? (
          <p className="text-t-label text-ink-muted">{t('map.noFleets')}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {fleets.map((f) => (
              <div key={f.id} data-testid="map-fleet-row" data-fleet={f.id} data-selected={selectedId === f.id ? 'true' : undefined}>
                <FleetPicture place="map" name={f.name} ships={f.ships} state={stateOf(f)} on={selectedId === f.id} onClick={() => onSelect(f.id)} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
