import type { ReactNode } from 'react'
import { DetailFold, useBackLayer } from '../../components/ui'

// The fold a Codex row opens in place, and its figures (useCodexFold.ts says where it stands and why).

/** THE FOLD: the item's name over its facts, across the list's columns. Its close, Escape and the browser's Back close it (one step). */
export function CodexFold({ title, onClose, children, ...rest }: { title: ReactNode; onClose: () => void; children: ReactNode } & { 'data-testid'?: string }) {
  const back = useBackLayer(onClose)
  return (
    <div className="col-span-full min-w-0">
      <DetailFold title={title} onBack={back} {...rest}>
        {children}
      </DetailFold>
    </div>
  )
}

/** The facts of a fold: a word over its figure, no box, in as many columns as the fold holds (two on a phone, four from 36 rem). */
export function FoldFigures({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-x-4 gap-y-3 @xl:grid-cols-4">{children}</div>
}
