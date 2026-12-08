import { useNavigate } from 'react-router-dom'
import type { PlaceFacts, PlaceNameFacts } from '../components/place'
import { useRouteSheet } from '../features/map/routeSeed'
import { useT } from '../lib/i18n'
import { useDeskGood } from '../store/deskGood'
import { PortFlag } from './PortFlag'
import { useShowOnMap } from './showOnMap'
import { portNameOf, useWorld } from './worldStore'

// WHAT A PLACE IS MADE OF (src/components/place/Place.tsx is the one look; this is the one filling): a city's name and flag from the
// world, and what each of its presses opens. A screen writes `<Place {...usePlace(code, ...)} />`; none spells a press of its own.
//   Sail here      `useRouteSheet.show`: the trip drawn where it was chosen (app/RouteSheet.tsx), for `fleet`. Left out with no fleet,
//                  and where she already lies (`here`).
//   Prices         that city's market: Trade, the city in hand. Left out where the caller's own press already is that (`prices: false`).
//   Show on map    the Map, the city ringed, its tray up (live/showOnMap.ts).
// `via` carries a press out of a layer that asked (the Prices panel): the layer closes by its own step back FIRST, then the press opens
// what it opens, so that is the last thing opened and one Back closes it. Every press opens something; none composes an order.

/** A city's name and flag, for `PlaceName`. */
export function usePlaceName(code: string): PlaceNameFacts {
  const portByCode = useWorld((s) => s.portByCode)
  return { code, name: portNameOf(portByCode, code), flag: <PortFlag code={code} /> }
}

export function usePlace(
  code: string,
  { fleet = null, here = false, prices = true, via = (act) => act() }: { fleet?: string | null; here?: boolean; prices?: boolean; via?: (act: () => void) => void } = {},
): PlaceFacts {
  const t = useT()
  const navigate = useNavigate()
  const showOnMap = useShowOnMap()
  const name = usePlaceName(code)
  return {
    ...name,
    sail:
      fleet && !here
        ? {
            word: t('prices.sail'),
            press: () => via(() => useRouteSheet.getState().show(fleet, [code])),
          }
        : undefined,
    prices: prices
      ? {
          word: t('prices.title'),
          press: () =>
            via(() => {
              useDeskGood.getState().setFocus(code)
              navigate('/command')
            }),
        }
      : undefined,
    map: {
      word: t('prices.onMap'),
      press: () => via(() => showOnMap(code, true)),
    },
  }
}
