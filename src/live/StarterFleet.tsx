import { useEffect, useState } from 'react'
import { Button, Icon, Note } from '../components/ui'
import { formatDucats, formatInt } from '../lib/format'
import { properName, useT } from '../lib/i18n'
import { cmdBuyStarterFleet, worldStarterFleet, type Refusal, type StarterFleet as StarterFleetView } from '../lib/rpc'
import { useServedRead } from './useServedRead'
import { useWorld } from './worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE STARTER FLEET (0556; owner row 403, "Growth = Fast start"): "New fleet · Barca · 8 crew · 25,000 · Buy"
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The play test of 2026-12-07 (problem 4): the second ship cost most of a first purse, joined the first fleet with no crew and made
// it slower. The owner's answer: a yard sells a company her SECOND FLEET for coin alone, a Barca with the crew she needs to sail, in
// a fleet of her own. This is its one face, and since UX plan B8 (2026-12-15) it stands in ONE place: after the rows on Fleets
// (features/fleets/FleetsScreen.tsx), the only door to a second fleet. It was on HQ's desk and at the top of a city's Yard; both are gone.
//
// EVERY FIGURE AND EVERY GATE IS THE SERVER'S (`world.starter_fleet`, public.starter_fleet_card): the price, the hull, her crew, and
// whether it is sold to her here at all (once a company, while she keeps one fleet, at a harbour with a build yard). Dark, or shut,
// NOTHING is drawn: no row, no word. The purse is the door's to judge: a short purse is refused with have and need under the row.
//
// TWO PRESSES SPEND THE MONEY (review 2026-12-06, the Room card's law): the first arms the button ("Confirm"), the second buys; left
// alone for 4 s it disarms. The server names the fleet; nothing is typed. After the buy the world is read again: her new fleet is in
// every list, and this row says "{name} ready" where the offer stood, in the same height, until she leaves.

/** The offer row's own height: the offer and the word after the buy stand in it, so the buy moves nothing under it. */
const ROW = 'flex min-h-14 min-w-0 items-center gap-3'

export function StarterFleet({ portId, className = '' }: { portId: string | null; className?: string }) {
  const t = useT()
  const { view } = useServedRead<StarterFleetView>(portId, () => worldStarterFleet(portId as string), { name: 'worldStarterFleet' })
  const refresh = useWorld((s) => s.refresh)
  const [busy, setBusy] = useState(false)
  const [armed, setArmed] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [bought, setBought] = useState<string | null>(null)
  useEffect(() => {
    if (!armed) return
    const id = window.setTimeout(() => setArmed(false), 4000)
    return () => window.clearTimeout(id)
  }, [armed])

  const offer = view && view.on && view.open ? view : null
  if (bought === null && offer === null) return null

  const press = () => {
    if (busy || portId === null) return
    if (!armed) {
      setArmed(true)
      return
    }
    setArmed(false)
    setBusy(true)
    setRefusal(null)
    void (async () => {
      const r = await cmdBuyStarterFleet(portId)
      if (r.ok) {
        setBought(r.value.fleet)
        await refresh()
      } else setRefusal(r.refusal)
      setBusy(false)
    })()
  }

  return (
    <section className={`min-w-0 ${className}`} aria-label={t('yard.starter')} data-testid="starter-fleet" data-open={offer !== null} data-price={offer?.price}>
      {bought !== null ? (
        <p className={`${ROW} text-t-body text-ink`} data-testid="starter-fleet-bought" data-fleet={bought}>
          <Icon name="ship" size={20} className="shrink-0 text-success" aria-hidden />
          <span className="min-w-0 break-words">{t('yard.starterBought', { name: bought })}</span>
        </p>
      ) : (
        offer && (
          <div className={ROW}>
            {/* no mark before the words: HQ's fleet column is about 290 px at 1,280, and the two words, the price and the press fill it */}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="whitespace-nowrap text-t-body font-semibold text-ink">{t('yard.starter')}</span>
              <span className="whitespace-nowrap text-t-caption text-ink-muted" data-testid="starter-fleet-hull">
                {t('yard.starterHull', { hull: properName('hull', offer.name, offer.name), n: formatInt(offer.crew) })}
              </span>
            </span>
            <span className="shrink-0 text-t-body font-semibold tabular-nums text-ink" data-testid="starter-fleet-price">
              {formatDucats(offer.price)}
            </span>
            <Button
              variant={armed ? 'primary' : 'secondary'}
              busy={busy}
              onClick={press}
              className="shrink-0"
              aria-label={`${t(armed ? 'yard.starterConfirm' : 'yard.starterBuy')} ${t('yard.starter')}`}
              data-testid="starter-fleet-buy"
              data-armed={armed}
            >
              {armed ? t('yard.starterConfirm') : t('yard.starterBuy')}
            </Button>
          </div>
        )
      )}
      {refusal && (
        <Note tone="danger" code={refusal.code} figures={refusal.figures} className="mt-2" data-testid="starter-fleet-refusal">
          {refusal.sentence}
        </Note>
      )}
    </section>
  )
}
