import { useState } from 'react'
import { DeskBlock, Segmented } from '../../components/ui'
import { useT } from '../../lib/i18n'
import { notifyPermission, setNotify, useNotify, type NotifyPermission } from '../../live/notify'

// THE NOTIFICATION SWITCH (owner row 406, Leg 5; PLAN.md decision 6: "browser notifications: built, off until he turns them on").
// One switch on Account, OFF by default, kept on this device (live/notify.ts). Turning it on asks the browser at that press; a
// browser that refuses leaves it off and says why in one line. What is notified is live/useNeeds.ts': a job stopped, cargo landed,
// a fleet idle in port, and only while the game is not in view.
export function NotifySwitch() {
  const t = useT()
  const on = useNotify((s) => s.on)
  const [permission, setPermission] = useState<NotifyPermission>(() => notifyPermission())
  const note = permission === 'none' ? t('needs.notifyNone') : permission === 'denied' ? t('needs.notifyBlocked') : t('needs.notifyNote')
  return (
    <DeskBlock title={t('needs.notify')} data-testid="profile-notify">
      <div data-testid="notify-switch" data-on={on ? 'true' : 'false'} data-permission={permission} className="w-fit">
        <Segmented<'off' | 'on'>
          label={t('needs.notify')}
          value={on ? 'on' : 'off'}
          onChange={(id) => void setNotify(id === 'on').then(setPermission)}
          segments={[
            { id: 'off', label: t('needs.notifyOff') },
            { id: 'on', label: t('needs.notifyOn') },
          ]}
        />
      </div>
      <p className="mt-2 break-words text-t-caption text-ink-muted" data-testid="notify-note">
        {note}
      </p>
    </DeskBlock>
  )
}
