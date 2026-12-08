import { worldGoodPrices, type GoodPrices } from '../lib/rpc'
import { useServedRead, type ServedRead } from './useServedRead'

/** ONE GOOD ACROSS THE CITIES SHE KNOWS A PRICE OF (`world.good_prices`, 0563): the one read under the Prices table and the Map's
 *  Prices layer. Asked once for a good and a fleet, and again when that fleet's hold or place changes (`stamp`: her version), never on
 *  the world's beat: the table's rows stand still under the eye. The order is the table's own (every row carries every figure). */
export function useGoodPrices(goodId: string | null, fleetId: string | null, stamp: number | null = null): ServedRead<GoodPrices> {
  const subject = goodId ? `${goodId}:${fleetId ?? '-'}` : null
  return useServedRead<GoodPrices>(subject, () => worldGoodPrices(goodId as string, fleetId), {
    name: 'worldGoodPrices',
    question: subject === null ? null : `${subject}:${stamp ?? '-'}`,
    trigger: 0,
    freshMs: 30_000,
    keep: true,
  })
}
