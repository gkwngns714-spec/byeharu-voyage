import { useSyncExternalStore, useState } from 'react'
import { Button, Note } from '../components/ui'
import { bootChannel } from '../lib/db/bootState'
import { useT } from '../lib/i18n'

// THE ONE PLACE THE GAME SAYS IT RESET THE WORLD (a local world only: localDb.ts rebuilds a stored world from 0001 when the chain
// changed, and the boot may refuse a pre-built world made from a different chain). A purse silently back at its opening balance reads
// as the game losing money, so it is said, once, as one `Note` with OK, and stands until dismissed. Two words (renewal slice 2,
// 2026-12-04); the developer's facts (the rescue copy's counts, the refused image) go to `Note`'s `code`, the console, never the screen.

function useBootState() {
  return useSyncExternalStore(bootChannel.subscribe, bootChannel.get, bootChannel.get)
}

export function RebuildNotice() {
  const t = useT()
  const boot = useBootState()
  const [dismissed, setDismissed] = useState(false)

  if ((!boot.rebuilt && boot.imageRefused === null) || dismissed) return null

  const rebuilt = boot.rebuilt
  const line = rebuilt
    ? t('shell.rebuilt')
    : t('shell.imageRefused')

  return (
    <Note
      tone="warning"
      data-testid={rebuilt ? 'rebuild-notice' : 'image-refused-notice'}
      className="mx-gutter mt-2"
      code={[
        rebuilt ? 'world rebuilt from 0001' : null,
        boot.rescued === null
          ? null
          : `rescue: ${boot.rescued.rows} row(s) across ${boot.rescued.tables} table(s), ` +
            `stored=${boot.rescued.stored}${boot.rescued.note ? ` (${boot.rescued.note})` : ''}`,
        boot.imageRefused === null ? null : `image refused: ${boot.imageRefused}`,
      ]
        .filter(Boolean)
        .join(' · ')}
      action={
        <Button variant="quiet" onClick={() => setDismissed(true)}>
          {t('shell.ok')}
        </Button>
      }
    >
      {line}
    </Note>
  )
}
