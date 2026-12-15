import { useMemo } from 'react'
import { Chip, Icon } from '../../../components/ui'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { haversineNm } from '../../../lib/geo/greatCircle'
import { litAround } from '../../../chart'
import { useFleetSight } from '../../../live/useChartFog'
import { useT } from '../../../lib/i18n'

/** How many harbours the chips name while the fog is dark — a short row, not a directory. */
const CHIPS = 8
/** ON A PHONE five, in or out of the light: two rows of chips at 390 px, so the first good stands over the middle of the glass (UX plan
 *  2026-12-15, slice B5). The rest are a press away on the Map and in a good's Prices. */
const PHONE_CHIPS = 5

/** THE HARBOUR CHIPS (2026-12-03, the port renewal: "harbour chips wrap"). Where she lies (under way: the city she is bound for) wears the
 *  anchor, then the harbours nearest it; they WRAP, never scroll sideways, and a long name is whole.
 *
 *  THE CITIES IN HER LIGHT (owner 2026-12-01): while the fog is lit (0526) the chips name exactly the harbours inside the clear circle
 *  the map draws round THIS fleet (`useFleetSight`, chart/fog.ts `seesFrom`), nearest her first. While it is dark, her place and the
 *  seven harbours nearest it.
 *
 *  A PRESS MOVES NO CHIP (2026-11-11): the order is a fact of HER PLACE alone, and the city in hand is only lit. A city in hand that is
 *  not one of the nearest (a cargo place's far city) takes the LAST chip, so every other chip stays where it was. */
export function CityChips({ fleet, home, city, wide, onCity }: { fleet: string; home: string | null; city: string | null; wide: boolean; onCity: (code: string) => void }) {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const ports = useWorld((s) => s.snapshot?.ports)
  const sight = useFleetSight(fleet)
  const near = useMemo(() => {
    const harbours = (ports ?? []).filter((p) => p.kind !== 'SEA_PLACE')
    if (sight) {
      const lit = litAround(sight.eye, sight.sightNm, harbours).map((p) => p.code)
      return wide ? lit : [...new Set([...(home ? [home] : []), ...lit])].slice(0, PHONE_CHIPS)
    }
    const from = home ? (portByCode[home] ?? null) : null
    const sorted = from ? [...harbours].sort((a, b) => haversineNm(from, a) - haversineNm(from, b)).map((p) => p.code) : harbours.map((p) => p.code)
    return [...new Set([...(home ? [home] : []), ...sorted])].slice(0, wide ? CHIPS : PHONE_CHIPS)
  }, [home, portByCode, ports, sight, wide])
  const chips = city && !near.includes(city) ? (sight && wide ? [...near, city] : [...near.slice(0, (wide ? CHIPS : PHONE_CHIPS) - 1), city]) : near
  return (
    <div role="group" aria-label={t('desk.cityChips')} className="flex flex-wrap gap-2" data-testid="city-chips" data-lit={sight ? sight.sightNm : undefined}>
      {chips.map((c) => (
        <Chip key={c} on={c === city} onClick={() => onCity(c)} className={c === city ? 'font-bold' : ''} data-testid="city-chip" data-port={c}>
          {c === home && <Icon name="anchor" size={16} className="shrink-0 text-accent" />}
          <span data-testid="city-chip-name">{portNameOf(portByCode, c)}</span>
        </Chip>
      ))}
    </div>
  )
}
