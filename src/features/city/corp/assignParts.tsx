import type { ComponentProps, ReactNode } from 'react'
import { DEAD_INK_CLASS, GroupHeading, Note } from '../../../components/ui'
import type { Refusal } from '../../../lib/rpc'

// THE PARTS OF THE ASSIGN SHEET its three actions share (AssignSheet.tsx, RoundAssign.tsx): a step, a line of the foot, the foot.

/** A step's heading and its choices. */
export function Step({ word, children }: { word: string; children: ReactNode }) {
  return (
    <div className="mb-4">
      <GroupHeading>{word}</GroupHeading>
      {children}
    </div>
  )
}

/** One choice of a list: a full-width row of 44 px, lit while it is picked. */
export function ChoiceRow({ on, turn = false, ...rest }: { on: boolean; /** Its figures turn onto a line of their own under its name when both do not fit on one (a narrow glass), so the name keeps its words whole. */ turn?: boolean } & Omit<ComponentProps<'button'>, 'className' | 'type'>) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={`flex min-h-11 w-full items-center justify-between gap-x-3 rounded-control px-3 text-left transition ${turn ? 'flex-wrap py-1' : ''} ${on ? 'bg-accent-soft ring-1 ring-inset ring-accent' : 'bg-surface hover:bg-surface-2'} ${DEAD_INK_CLASS}`}
      {...rest}
    />
  )
}

/** A number she sets, under its word; empty sends nothing. */
export function SettingBox({ word, value, onChange, mode = 'numeric', usual, testid }: { word: ReactNode; value: string; onChange: (v: string) => void; mode?: 'numeric' | 'decimal'; /** What the server does with an empty box, as served: shown in it, never sent. */ usual?: string; testid: string }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-t-caption text-ink-muted">
      <span>{word}</span>
      <input
        inputMode={mode}
        autoComplete="off"
        value={value}
        placeholder={usual}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-11 w-full min-w-0 rounded-control bg-surface px-3 text-base tabular-nums text-ink placeholder:text-ink-faint ring-1 ring-inset ring-edge focus:ring-accent"
        data-testid={testid}
      />
    </label>
  )
}

/** A quiet line that opens what stands under it. */
export function FoldPress({ open, onToggle, children, testid }: { open: boolean; onToggle: () => void; children: ReactNode; testid: string }) {
  return (
    <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-t-caption text-ink-muted" data-testid={testid}>
      {children}
    </button>
  )
}

/** Small figures side by side, a word and its figure each. */
export function FigureLine({ children, testid }: { children: ReactNode; testid?: string }) {
  return (
    <p className="flex flex-wrap gap-x-3 gap-y-1 text-t-caption tabular-nums text-ink-muted" data-testid={testid}>
      {children}
    </p>
  )
}

/** One line of the foot: what it is, and its figure at the edge. */
export function FootLine({ word, figure }: { word: ReactNode; figure: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="min-w-0 break-words text-t-body text-ink">{word}</span>
      <span className="shrink-0">{figure}</span>
    </div>
  )
}

/** The foot: the figures, the refusal's place and the press, standing under the choices on every glass.
 *  IT STANDS IN THE SHEET, AT ITS END (owner row 406, Leg 0): it was pinned to the glass's foot, 229 px of it, and stood over the
 *  choices themselves (Repeat / Once / Runs could not be pressed under it; on a phone it covered the sheet from the Work row down).
 *  Nothing follows the scroll: the bill and Assign are where the choices end.
 *  `short`: the foot of a list that is short by itself (the party's jobs, owner row 407): the room of its two lines, under the list. */
export function Foot({ figures, refusal, press, short = false }: { figures: ReactNode; refusal: Refusal | null; press: ReactNode; short?: boolean }) {
  return (
    <div className={short ? 'pt-1' : 'border-t border-hairline pt-3'} data-testid="corp-assign-foot">
      {/* the room of the tallest it holds: a sale's bill (RunBill.tsx, five lines) and one line under it; short: a name of two lines and one line under it */}
      <div className={`flex ${short ? 'min-h-[4.75rem]' : 'min-h-[7.75rem]'} flex-col justify-center gap-1`} data-testid="corp-assign-figures">
        {figures}
      </div>
      <div className="min-h-6">
        {refusal && (
          <Note tone="danger" code={refusal.code} figures={refusal.figures} data-testid="corp-assign-refusal">
            {refusal.sentence}
          </Note>
        )}
      </div>
      {press}
    </div>
  )
}
