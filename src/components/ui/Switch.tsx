import type { ReactNode } from 'react'

/** ONE THING ON OR OFF, its word beside it: the whole line is the press. */
export function Switch({ on, onChange, children, ...rest }: { on: boolean; onChange: (on: boolean) => void; children: ReactNode } & { 'data-testid'?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-11 min-w-0 items-center justify-center gap-2 text-t-label text-ink" {...rest}>
      {children}
      <span aria-hidden="true" className={`flex h-5 w-9 shrink-0 items-center rounded-chip border p-0.5 ${on ? 'justify-end border-accent bg-accent-soft' : 'justify-start border-ink/20 bg-surface-2'}`}>
        <span className={`h-3.5 w-3.5 rounded-chip ${on ? 'bg-accent' : 'bg-ink-faint'}`} />
      </span>
    </button>
  )
}
