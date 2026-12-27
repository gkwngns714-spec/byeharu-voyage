import { translateMaybe, useLocale, useT } from '../lib/i18n'
import { useNeeds } from './useNeeds'

// A ROUTE A REFUSAL STOPPED, SAID ON HER FLEET'S ROW (0603): "Route paused · Crew short." The server names it (world.needs_me, kind
// `route`: her last order was cancelled by a refusal and she lies in port with nothing queued), with the refusal's code and sentence;
// the same item stands under "Needs you". Nothing is worked out here; no such item, nothing is drawn. Any new order clears it.
// Never beside "Repeat ended" (fleetBerth.ts `repeatEnded`): the server names a stopped route only for a fleet with no job.

export function RouteStopped({ fleetId }: { fleetId: string }) {
  const t = useT()
  const locale = useLocale()
  const item = useNeeds((s) => s.items.find((it) => it.kind === 'route' && it.fleet === fleetId) ?? null)
  if (item === null) return null
  const why = (item.code ? (translateMaybe(locale, 'codes', item.code) ?? translateMaybe('en', 'codes', item.code)) : null) ?? item.sentence ?? null
  return (
    <p className="break-words text-t-caption text-warning" role="status" data-testid="route-stopped" data-code={item.code ?? undefined}>
      {why ? `${t('needs.route')} · ${why}` : t('needs.route')}
    </p>
  )
}
