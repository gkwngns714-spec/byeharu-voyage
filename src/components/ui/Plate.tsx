import type { ButtonHTMLAttributes, ReactNode } from 'react'

// THE PLATE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md "Shapes": "Plate: dark, 1 px brass edge, radius 5, a word over
// a figure. The only label allowed on a picture.")
//
// A small dark sign hung ON A PICTURE: over a door of the quay (Market / 12 goods), on a berth (her name / Idle), on a chart.
// It is the ONLY thing that may put words on a picture, so a picture never has loose text on it.
//   · a WORD (13 px, muted) over a FIGURE or a name (16 px, bold); either may be left out;
//   · `onClick` makes it a press: a real <button>, at least 44 px each way, and lit (`on`) it wears the brass halo. Lighting it
//     changes NO size: the edge is 1 px in both states and the halo is a shadow (the owner's law: a press only selects).
// It is brass-edged because what a plate names on a picture is yours or pressable; a fact that is neither is a Figure on the desk.

const FACE = 'bv-plate-face inline-flex min-w-0 flex-col items-start justify-center rounded-plate border px-2 py-1 text-left shadow-plate'

function Words({ label, children, name, tag, foot }: { label?: ReactNode; children?: ReactNode; name: boolean; tag?: ReactNode; foot?: ReactNode }) {
  // her ship count is tied to the name's LAST word (no break between them): a pair that does not fit the first line widens the plate
  // (min-content) as a long word does, and the count never drops alone to a line of its own
  const countTag = tag !== undefined && typeof children === 'string'
  const cut = countTag ? (children as string).lastIndexOf(' ') + 1 : 0
  const figure =
    children !== undefined && (
      <span className={`max-w-full text-t-body leading-5 font-bold tabular-nums text-ink ${name ? 'font-name' : ''}`} data-name={name ? '' : undefined}>
        {countTag ? (
          <>
            {(children as string).slice(0, cut)}
            <span className="whitespace-nowrap">
              {(children as string).slice(cut)}
              <span className="ml-1.5 text-t-caption font-normal leading-4 text-ink-muted">{tag}</span>
            </span>
          </>
        ) : (
          <>
            {children}
            {tag !== undefined && <span className="ml-1.5 text-t-caption font-normal leading-4 text-ink-muted">{tag}</span>}
          </>
        )}
      </span>
    )
  return (
    <>
      {label !== undefined && <span className="max-w-full text-t-caption leading-4 text-ink-muted">{label}</span>}
      {figure}
      {/* a `foot` stands under the name: the plate's second and third lines (her state, her bar) */}
      {foot !== undefined && <span className="flex w-full min-w-0 flex-col gap-1">{foot}</span>}
    </>
  )
}

export function Plate({
  label,
  children,
  tag,
  foot,
  name = false,
  on = false,
  className = '',
  onClick,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'name'> & {
  /** The word (13 px, muted): what the figure is, or the place's kind. */
  label?: ReactNode
  /** The figure, or the name. */
  children?: ReactNode
  /** Small, beside the name (a fleet's ship count). */
  tag?: ReactNode
  /** Under the name: the plate's further lines. */
  foot?: ReactNode
  /** The second line is a NAME (a ship, a city): it wears the name face and carries `data-name`, the mark tests/names.whole.spec.ts
   *  reads every name by (whole, never cut). */
  name?: boolean
  /** Lit: this plate's thing is the one open / chosen. Pressable plates only. */
  on?: boolean
  className?: string
}) {
  if (onClick === undefined) {
    return (
      <span className={`${FACE} border-plate-edge ${className}`} data-plate="still" data-testid={(rest as { 'data-testid'?: string })['data-testid']}>
        <Words label={label} name={name} tag={tag} foot={foot}>
          {children}
        </Words>
      </span>
    )
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${FACE} min-h-11 min-w-11 transition hover:brightness-125 ${on ? 'border-brass shadow-halo!' : 'border-plate-edge'} ${className}`}
      data-plate="press"
      data-on={on || undefined}
      {...rest}
    >
      <Words label={label} name={name} tag={tag} foot={foot}>
        {children}
      </Words>
    </button>
  )
}
