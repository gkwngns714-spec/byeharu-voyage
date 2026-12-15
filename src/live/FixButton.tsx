import type { ReactNode } from 'react'
import { Button, Note } from '../components/ui'
import type { WorkerFix } from '../domain/fleet'
import type { FleetView } from '../lib/rpc'
import { HireNow } from './PortInn'
import { RepairNow, type RepairQuote } from './PortShipyard'
import { fixPressOf, isPaidFix, useFixWord, useWreckWord, type PaidFix } from './fixPress'
import { WreckNow } from './WreckFix'
import { useWorld } from './worldStore'
import { shown } from '../app/launchList'

// THE ONE PRESS THAT MENDS A REFUSAL (0499; the lead, 2026-11-25: "a worker row / stopped job whose code has a fix shows ONE button that
// does it in place"). Which press a code has is domain/fleet `fixOf`'s, and nothing here reads a code:
//   repair   the yard's whole repair of her fleet, AT THE SERVER'S PRICE on the button (live/PortShipyard.tsx `RepairNow`: the
//            Shipyard's own dry run and its own issue); a refusal (a purse too small, no yard where she lies) stands as its sentence
//   hire     the hands she lacks, hired at the server's price (live/PortInn.tsx `HireNow`: the Inn's own dry run and issue); a
//            refusal (a purse too small, no hands on this quay) stands as its sentence
//   assign   the one Assign sheet, for her
//   storage  HQ's Storage (the home city's Production page), where a full shed is sold from or used
// Her job goes on by itself once the cause is gone (the server's tick): nothing here restarts it.
// IT LIVES IN src/live BECAUSE TWO SCREENS DRAW IT: HQ (her sheet, While away) and a fleet's queue (features/command/Queue.tsx).

/** The building's quote for a paid fix: the Shipyard's or the Inn's. */
export function QuoteNow({ fix, fleet, children }: { fix: PaidFix; fleet: FleetView; children: (quote: RepairQuote) => ReactNode }) {
  return fix === 'repair' ? <RepairNow fleet={fleet}>{children}</RepairNow> : <HireNow fleet={fleet}>{children}</HireNow>
}

/** A paid press for one fleet: the price on it, and the server's sentence when it refuses. */
function PaidButton({ fix, fleet, className }: { fix: PaidFix; fleet: FleetView; className?: string }) {
  const word = useFixWord()
  return (
    <QuoteNow fix={fix} fleet={fleet}>
      {(q) =>
        // nothing to mend any more (mended since her job last spoke): no press
        q.none ? null : (
          <>
            <Button variant="primary" className={className} busy={q.busy} disabled={q.busy || q.cost === null} onClick={q.send} data-testid="corp-fix" data-fix={fix} data-cost={q.cost ?? undefined}>
              {word(fix, q.cost)}
            </Button>
            {q.refusal && (
              <Note tone="danger" code={q.refusal.code} figures={q.refusal.figures} data-testid="corp-fix-refusal">
                {q.refusal.sentence}
              </Note>
            )}
          </>
        )
      }
    </QuoteNow>
  )
}

/** A WRECK'S NEXT PRESS (0497; live/WreckFix.tsx): Sell cargo (opens the sell face on her), or Tow at the served fee with the server's
 *  own sentence of where it takes her; a tow her purse cannot pay shows its refusal, and no press that would not act. */
function WreckButton({ fleet, className }: { fleet: FleetView; className?: string }) {
  const word = useWreckWord()
  return (
    <WreckNow fleet={fleet}>
      {(step) => (
        <>
          {step.sentence && step.kind === 'tow' && (
            <Note tone="warning" data-testid="corp-fix-tow-note">
              {step.sentence}
            </Note>
          )}
          {step.press !== null && (
            <Button variant="primary" className={className} busy={step.busy} disabled={step.busy} onClick={step.press} data-testid="corp-fix" data-fix={step.kind} data-cost={step.fee ?? undefined}>
              {word(step).pill}
            </Button>
          )}
          {step.refusal && step.kind === 'tow' && (
            <Note tone="danger" code={step.refusal.code} figures={step.refusal.figures} data-testid="corp-fix-refusal">
              {step.refusal.sentence}
            </Note>
          )}
        </>
      )}
    </WreckNow>
  )
}

/** THE BUTTON: one, or none. `worker` is a fleet's id or the party's. */
export function WorkerFixButton({ fix, worker, className }: { fix: WorkerFix | null; worker: string; className?: string }) {
  const word = useFixWord()
  const fleet = useWorld((s) => s.fleets.find((f) => f.id === worker) ?? null)
  if (fix === null) return null
  // Assign is the standing jobs' door: hidden with them (launch list `jobs`, UX plan B4)
  if (fix === 'assign' && !shown('jobs')) return null
  if (fix === 'wreck') return fleet ? <WreckButton fleet={fleet} className={className} /> : null
  if (isPaidFix(fix)) return fleet && fleet.status === 'DOCKED' ? <PaidButton fix={fix} fleet={fleet} className={className} /> : null
  return (
    <Button variant="primary" className={className} onClick={fixPressOf(fix, worker)} data-testid="corp-fix" data-fix={fix}>
      {word(fix)}
    </Button>
  )
}
