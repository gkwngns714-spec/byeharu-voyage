import { useEffect, useState } from 'react'
import { Button, Icon } from '../components/ui'
import { BUILD_ID, newestBuildId } from '../lib/version'
import { useT } from '../lib/i18n'

// THE ONE PLACE THE GAME SAYS A NEWER BUILD IS LIVE (2026-10-19).
//
// ── WHY ────────────────────────────────────────────────────────────────────────────────────────
// The owner kept a tab open across deploys, so he was playing an old build and reported a defect
// that had already been fixed. He should always know when a newer version is live. This is that
// sentence, and nothing else: no changelog, no version number on screen, no modal.
//
// ── WHAT IT DOES ───────────────────────────────────────────────────────────────────────────────
// It asks src/lib/version.ts for the published build's id every five minutes, when the window
// regains focus, and when the tab becomes visible again — the three moments a player comes back
// to a tab that may have gone stale. Not on mount: a tab that has just loaded IS the published
// build, and a check there would only ever catch a CDN edge that is still handing out the
// previous index.html, which a reload cannot fix either. When the published id differs from
// BUILD_ID the toast shows. Tapping it reloads; the ✕ dismisses it for this session (the id it
// was dismissed for is kept in sessionStorage, so a reload does not bring it back, and a NEWER
// build after that does).
//
// ── WHAT IT IS, ON SCREEN (renewal slice 2, 2026-12-04: b-port.md's plate) ─────────────────────
// A brass-edged PLATE hung in the top-right corner, `fixed`, so it sits over whatever is there and
// MOVES NOTHING (the owner's law: a press never restructures the page, and a banner is not in the
// flow). Two words and two presses: "New version", the brass line "Reload", and the ✕ (44 px each).
// No sentence: "tap to refresh" was one. Above every layer (`z-60`).

// ── A FAILED CHECK SHOWS NOTHING ───────────────────────────────────────────────────────────────
// newestBuildId() returns null on any failure, and null is "no news" here. A player on a train
// never sees an error for a file that could not be read.

const DISMISSED_KEY = 'bv.newVersion.dismissed'
const EVERY_MS = 5 * 60_000

function readDismissed(): string | null {
  try {
    return sessionStorage.getItem(DISMISSED_KEY)
  } catch {
    return null
  }
}

function writeDismissed(id: string) {
  try {
    sessionStorage.setItem(DISMISSED_KEY, id)
  } catch {
    // A session that cannot keep storage forgets the dismissal on reload. That is the lesser
    // answer, and a truthful one: the newer build is still live.
  }
}

export function NewVersionToast() {
  const t = useT()
  const [newer, setNewer] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState<string | null>(readDismissed)

  useEffect(() => {
    let alive = true
    let asking = false
    // Focus and visibilitychange both fire on one tab switch; one question is enough.
    const check = async () => {
      if (asking) return
      asking = true
      const id = await newestBuildId()
      asking = false
      if (alive && id !== null && id !== BUILD_ID) setNewer(id)
    }
    const onFocus = () => void check()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check()
    }
    const every = window.setInterval(() => void check(), EVERY_MS)
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      window.clearInterval(every)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  if (newer === null || newer === dismissed) return null

  return (
    <div
      role="status"
      data-testid="new-version"
      data-build={newer}
      className="bv-plate-face fixed right-3 top-10 z-60 flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-plate border border-plate-edge pl-3 shadow-plate"
    >
      <span className="text-t-label font-semibold text-ink">{t('shell.newVersion')}</span>
      <Button variant="secondary" size="sm" onClick={() => window.location.reload()} data-testid="new-version-reload">
        {t('shell.reload')}
      </Button>
      <Button
        variant="quiet"
        size="icon"
        aria-label={t('shell.dismiss')}
        onClick={() => {
          writeDismissed(newer)
          setDismissed(newer)
        }}
      >
        <Icon name="close" size={16} />
      </Button>
    </div>
  )
}
