import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

// BROWSER NOTIFICATIONS (owner row 406, Leg 5; PLAN.md decision 6: "built, off until he turns them on"). ONE switch, kept on this
// device, OFF by default. On, and only while the game is NOT in view, a thing that newly needs her (a job stopped, cargo landed, a
// fleet idle in port: domain/needs `needNotifies`) is said once by the browser's own notification. The switch is on Account
// (features/profile/NotifySwitch.tsx); the sender is live/useNeeds.ts. The browser's own permission is asked at the press that
// turns the switch on, never before, and a browser that refuses leaves the switch off.

/** What the browser allows: `none` when it has no notifications at all. */
export type NotifyPermission = 'granted' | 'denied' | 'default' | 'none'

export function notifyPermission(): NotifyPermission {
  return typeof Notification === 'undefined' ? 'none' : Notification.permission
}

interface NotifyState {
  on: boolean
  set: (on: boolean) => void
}

export const useNotify = create<NotifyState>()(
  persist(
    (set) => ({
      on: false,
      set: (on) => set({ on }),
    }),
    {
      name: 'byeharu-voyage.notify.v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ on: s.on }),
      merge: (persisted, current) => ({ ...current, on: (persisted as { on?: unknown } | null)?.on === true }),
    },
  ),
)

/** Turn the switch: on asks the browser first (the press is the user's gesture it needs), and stays off unless it grants. */
export async function setNotify(on: boolean): Promise<NotifyPermission> {
  if (!on) {
    useNotify.getState().set(false)
    return notifyPermission()
  }
  let permission = notifyPermission()
  if (permission === 'default') {
    try {
      permission = await Notification.requestPermission()
    } catch {
      permission = 'denied'
    }
  }
  useNotify.getState().set(permission === 'granted')
  return permission
}

/** Say one thing by the browser, when the switch is on, the browser allows it and the game is not in view. `tag`: the same thing is
 *  one notification, replaced and not stacked. Answers whether it was sent. */
export function sendNotice(title: string, tag: string): boolean {
  if (!useNotify.getState().on || notifyPermission() !== 'granted' || document.visibilityState === 'visible') return false
  try {
    new Notification(title, { tag, icon: `${import.meta.env.BASE_URL}favicon.svg` })
    return true
  } catch {
    return false
  }
}
