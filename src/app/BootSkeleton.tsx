import { Skeleton } from '../components/ui'

/** The app-boot placeholder, on the design system: a quiet panel-shaped skeleton stack rather than bare text. The sr-only status
 *  keeps the announcement for screen readers. Drawn while the store has not said who is here, and while the game's script is fetched. */
export function BootSkeleton() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-app px-4 text-ink" aria-busy="true">
      <div className="w-full max-w-sm">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-3 h-28 w-full rounded-card" />
        <Skeleton className="mt-3 h-11 w-full rounded-md" />
        <span className="sr-only" role="status">
          Loading…
        </span>
      </div>
    </div>
  )
}
