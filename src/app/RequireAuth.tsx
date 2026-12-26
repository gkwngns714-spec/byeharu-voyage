import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { BootSkeleton } from './BootSkeleton'

/** Gate that redirects unauthenticated visitors to /auth. */
export function RequireAuth({ children }: { children: ReactNode }) {
  // ONE gate field, so cloud mode and local mode cannot drift apart. See authStore.
  const authed = useAuthStore((s) => s.authed)
  const loading = useAuthStore((s) => s.loading)

  if (loading) return <BootSkeleton />

  if (!authed) {
    return <Navigate to="/auth" replace />
  }

  return <>{children}</>
}
