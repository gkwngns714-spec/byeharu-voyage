import type { HqPlaceId } from '../../app/hqPlace'
import type { TKey } from '../../lib/i18n'

/** A door's word. */
export const PLACE_WORD: Record<HqPlaceId, TKey> = {
  hall: 'city.cityHall',
  market: 'city.market',
  production: 'city.production',
  port: 'city.port',
  inn: 'city.inn',
}
