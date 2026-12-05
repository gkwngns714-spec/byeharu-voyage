import { properName, useT } from '../../../lib/i18n'
import type { HqMove } from '../../../lib/rpc'
import { portNameOf, useWorld } from '../../../live/worldStore'
import { ROLE_WORD } from './jobMarks'

/** A served move's title, in a few words ("Porcelain to Middelburg", "Second ship"): its card's, its paper's. */
export function useMoveTitle(): (m: HqMove) => string {
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const goodName = (code: string) => properName('good', code, goodByCode[code]?.name ?? code)
  return (m: HqMove): string => {
    switch (m.kind) {
      case 'trade':
        return t('hq.tradeTo', { good: goodName(m.needs.good ?? ''), port: portNameOf(portByCode, m.needs.to ?? '') })
      case 'request':
        return t('hq.fulfil', { good: goodName(m.needs.good ?? '') })
      case 'yard':
        // 0485 (lit): past the second hull, the yard's card is the next ship's, and names her role
        return m.role ? t('hq.nextShip') : t('hq.secondShip')
      case 'role':
        return t('hq.roleOf', { role: t(ROLE_WORD[m.needs.role ?? 'guard']), ship: m.needs.ship_name ?? '' })
      case 'land':
        return t('hq.collect', { good: goodName(m.needs.good ?? '') })
      case 'crew':
        return t('hq.hireCaptain')
      case 'invest':
        return t('hq.investIdle')
      case 'contract':
        return m.act.rpc === 'cmd.deliver_contract'
          ? t('hq.deliver', { good: goodName(m.needs.good ?? '') })
          : t('hq.carry', { good: goodName(m.needs.good ?? ''), port: portNameOf(portByCode, m.needs.to ?? '') })
    }
  }
}
