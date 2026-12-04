import type { FleetView } from '../../lib/rpc'
import { whereabouts } from '../../domain/fleet'
import { useWorld } from '../../live/worldStore'
import { useT } from '../../lib/i18n'
import { FleetTile } from './FleetTile'
import { ORDER_PANE } from './orderPane'

// THE ORDER AREA WITH NOTHING CHOSEN: her fleets, each her picture (FleetPicture's map mark, the one way a fleet is drawn).
// A press selects her: the chart comes to her and her panel stands here in their place. Pressing a harbour on the chart puts
// the order for it here instead. Nothing opens over the chart.

export function FleetRoster({ fleets, selectedId, onSelect }: { fleets: readonly FleetView[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const lineOf = (f: FleetView) => {
    const where = whereabouts(f)
    return where.kind === 'sailing' ? t('ui.stateSea') : where.kind === 'docked' ? (portByCode[where.port]?.name ?? t('ui.stateIdle')) : t('ui.stateIdle')
  }
  return (
    <section className={ORDER_PANE} aria-label={t('map.yourFleets')} data-testid="map-fleets-corner">
      <h2 className="shrink-0 pb-2 text-t-caption font-semibold tracking-wide text-ink-muted uppercase">{t('map.yourFleets')}</h2>
      <div className="bv-scroll min-h-0 flex-1 overflow-y-auto">
        {fleets.length === 0 ? (
          <p className="text-t-label text-ink-muted">{t('map.noFleets')}</p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {fleets.map((f) => (
              <div key={f.id} className="min-w-0" data-testid="map-fleet-row" data-fleet={f.id} data-selected={selectedId === f.id ? 'true' : undefined}>
                <FleetTile name={f.name} ships={f.ships} line={lineOf(f)} on={selectedId === f.id} onPress={() => onSelect(f.id)} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
