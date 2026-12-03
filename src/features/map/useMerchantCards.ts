import { useMemo } from 'react'
import type { TrafficFleet } from '../../lib/rpc'
import { mapTrafficOf, type MapSelection } from '../../chart'
import { useCargoShipCard } from '../../live/useCargoShipCard'
import { useMerchantCard } from '../../live/useMerchantCard'
import { useNavyShipCard } from '../../live/useNavyShipCard'
import { usePirateShipCard } from '../../live/usePirateShipCard'

// THE PRESSED SHIP AT SEA THAT IS NOT YOURS: a merchant (0099), a cargo ship (0310), a navy ship (0331) or a pirate (0339), each
// with a card of her own. Read once here, for her panel AND for her course on the chart (a merchant's card serves her full
// course; every other merchant is served the current segment only), which is why the chart's traffic is built here.

export function useMerchantCards(selection: MapSelection, trafficRows: readonly TrafficFleet[]) {
  const merchantId = selection?.kind === 'merchant' ? selection.id : null
  const kind = merchantId !== null ? trafficRows.find((t) => t.id === merchantId)?.kind : undefined
  const cargoId = kind === 'CARGO_SHIP' ? merchantId : null
  const navyId = kind === 'NAVY' ? merchantId : null
  const pirateId = kind === 'PIRATE' ? merchantId : null
  const { card } = useMerchantCard(cargoId === null && navyId === null && pirateId === null ? merchantId : null)
  const cargoCard = useCargoShipCard(cargoId)
  const navyCard = useNavyShipCard(navyId)
  const pirateCard = usePirateShipCard(pirateId)
  const traffic = useMemo(
    () =>
      mapTrafficOf(
        trafficRows,
        card && card.fleet.id === merchantId ? { id: card.fleet.id, voyage: card.fleet.voyage, legs: card.route?.legs ?? null } : null,
      ),
    [trafficRows, card, merchantId],
  )
  return { merchantId, cargoId, navyId, pirateId, card, cargoCard, navyCard, pirateCard, traffic }
}

export type MerchantCards = ReturnType<typeof useMerchantCards>
