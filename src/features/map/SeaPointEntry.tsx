import { useState } from 'react'
import { Button, Field, Segmented, SheetSection } from '../../components/ui'
import type { LatLon } from '../../lib/geo'
import { useT } from '../../lib/i18n'
import { useMapSquares } from '../../live/useMapSquares'
import { useWorld } from '../../live/worldStore'
import { pickSeaPoint, readCoords, type EastWest, type NorthSouth } from './seaPoint'

// THE SEA POINT (owner 2026-12-15: "with coordinates ... send a ship anywhere on the ocean"): latitude and longitude in degrees, each
// with its side, and Go. The point is asked of the one pick (./seaPoint.ts, the Map's double press asks it too) and handed to the one
// Send as a point of open sea. Land, a closed square or a number off the map is said on the line beside Go, which always stands
// (one line high, empty until a press), so a refusal never moves the sheet.
export function SeaPointEntry({ onPoint }: { onPoint: (at: LatLon) => void }) {
  const t = useT()
  const seaNav = useWorld((s) => s.seaNav)
  const { squares } = useMapSquares()
  const [lat, setLat] = useState('')
  const [lon, setLon] = useState('')
  const [ns, setNs] = useState<NorthSouth>('N')
  const [ew, setEw] = useState<EastWest>('E')
  const [why, setWhy] = useState<string | null>(null)

  const go = () => {
    const at = readCoords(lat, ns, lon, ew)
    if (!at) return setWhy(t('map.seaBad'))
    const pick = pickSeaPoint(seaNav, squares, at)
    if (pick.kind === 'land') return setWhy(t('map.seaLand'))
    if (pick.kind === 'shut') return setWhy(t('map.seaShut'))
    setWhy(null)
    onPoint(pick.at)
  }

  return (
    <SheetSection heading={t('map.seaPoint')} data-testid="send-sea-point">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_7rem] items-center gap-2">
        <Field
          icon={null}
          inputMode="decimal"
          value={lat}
          onChange={(e) => setLat(e.target.value)}
          placeholder={t('map.seaLat')}
          aria-label={t('map.seaLat')}
          data-testid="send-sea-lat"
        />
        <Segmented<NorthSouth>
          label={t('map.seaLat')}
          value={ns}
          onChange={setNs}
          segments={[
            { id: 'N', label: t('map.seaN') },
            { id: 'S', label: t('map.seaS') },
          ]}
        />
        <Field
          icon={null}
          inputMode="decimal"
          value={lon}
          onChange={(e) => setLon(e.target.value)}
          placeholder={t('map.seaLon')}
          aria-label={t('map.seaLon')}
          data-testid="send-sea-lon"
        />
        <Segmented<EastWest>
          label={t('map.seaLon')}
          value={ew}
          onChange={setEw}
          segments={[
            { id: 'E', label: t('map.seaE') },
            { id: 'W', label: t('map.seaW') },
          ]}
        />
      </div>
      <div className="mt-2 flex min-w-0 items-center gap-3">
        <Button variant="primary" size="sm" onClick={go} data-testid="send-sea-go">
          {t('map.seaGo')}
        </Button>
        <span className="min-h-[1lh] min-w-0 text-t-body text-danger" role="status" data-testid="send-sea-why">
          {why ?? ''}
        </span>
      </div>
    </SheetSection>
  )
}
