import { useState } from 'react'
import { Button } from '../components/ui'
import { useT } from '../lib/i18n'
import { hideQuests, useQuests } from '../live/useQuests'

// THE MENU'S QUESTS PRESS (0571): the guided first week's one flag. "Hide quests" while the chain shows, "Show quests" once hidden.
// Nothing is drawn where the world serves no chain (a world without the read, a merchant).

export function QuestsPress() {
  const t = useT()
  const { served, hidden } = useQuests()
  const [busy, setBusy] = useState(false)
  if (!served) return <span />
  return (
    <Button
      variant="quiet"
      className="whitespace-nowrap"
      busy={busy}
      data-testid="menu-quests"
      data-hidden={hidden}
      onClick={async () => {
        setBusy(true)
        await hideQuests(!hidden)
        setBusy(false)
      }}
    >
      {hidden ? t('quests.show') : t('quests.hide')}
    </Button>
  )
}
