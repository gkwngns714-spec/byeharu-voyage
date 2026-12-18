import { useEffect } from 'react'
import { FLOAT_LINE_CLASS, floatLineWrapClass } from '../components/ui'
import { useJobSaid } from '../live/jobSaid'

// THE JOB'S LINE (owner row 406, Leg 5): "Gaivota: job started · Best run", said once over the glass when a job is set, changed or
// stopped (live/jobSaid.ts says when), on any tab. Out of the flow, in the kit's one place for a line said over the glass (`floatLineWrapClass`: under the top bar); it goes
// by itself after a few seconds, and nothing under it moves.

const SHOWN_MS = 4500

export function JobLine() {
  const line = useJobSaid((s) => s.line)
  const clear = useJobSaid((s) => s.clear)
  useEffect(() => {
    if (line === null) return
    const id = window.setTimeout(clear, SHOWN_MS)
    return () => window.clearTimeout(id)
  }, [line, clear])
  return (
    <div role="status" aria-live="polite" className={`${floatLineWrapClass()} z-70`} data-testid="job-line-wrap">
      {line !== null && (
        <p key={line.n} className={FLOAT_LINE_CLASS} data-testid="job-line">
          {line.text}
        </p>
      )}
    </div>
  )
}
