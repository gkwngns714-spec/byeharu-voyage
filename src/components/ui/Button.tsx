import type { ButtonHTMLAttributes } from 'react'

// THE BUTTON (2026-12-03, "the port is a place": docs/design/renewal-2026-12-03/b-port.md "Shapes").
//
// THERE IS ONE BUTTON, AND THIS IS IT. Five voices, three heights, all at least 44 px to the finger.
//   primary      THE BRASS BUTTON: lit brass with a hard lower lip, so it reads as the thing you press. A screen has ONE.
//   secondary    the quiet LINE button: a brass line and a brass word on the desk (ink on paper). Everything that is not the one act.
//   tonal        the line button with a wash: a second act that should still be found.
//   quiet        a word alone.
//   destructive  the loss colour, filled.
// DISABLED IS READABLE: a dead button is a flat plate with a muted word (8.4 : 1 on the raised desk), never a faded one. The old
// 45 % opacity put "Sail" at under 3 : 1 exactly when the player needed to read why it was dead.
// `sm` is 44 px tall like the rest (it was 36: the welcome card's Start, the first press of every new player, was under the floor,
// docs/design/ui-review-2026-12-03.md); it differs by its narrower padding and its 13-px word.

export type ButtonTone = 'primary' | 'secondary' | 'tonal' | 'quiet' | 'destructive'

const DEAD = 'disabled:border-edge disabled:bg-surface-2 disabled:bg-none disabled:text-ink-muted disabled:shadow-none'

const TONE: Record<ButtonTone, string> = {
  primary: `bv-brass-face border border-transparent font-bold shadow-lip-small hover:brightness-105 ${DEAD}`,
  secondary: `border border-plate-edge bg-accent/5 font-semibold text-accent hover:bg-accent/10 ${DEAD}`,
  tonal: `border border-plate-edge bg-accent-soft font-semibold text-accent hover:bg-accent/20 ${DEAD}`,
  quiet: 'border border-transparent text-ink-muted hover:text-ink disabled:text-ink-faint',
  destructive: `border border-transparent bg-danger font-bold text-night hover:bg-danger-hover ${DEAD}`,
}

type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

const SIZE: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-3 text-t-caption',
  md: 'min-h-11 px-4 text-t-body',
  /** the ONE act of a screen: 48 px, the 17-px word, the deep lip */
  lg: 'min-h-12 px-5 text-[1.0625rem] leading-6',
  icon: 'h-11 w-11 p-0',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  busy = false,
  busyLabel,
  className = '',
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonTone
  size?: ButtonSize
  /** Loading state: disables the button and swaps the label (the caller keeps its own phase state). */
  busy?: boolean
  busyLabel?: string
}) {
  const skin = [
    'inline-flex items-center justify-center gap-2 rounded-control transition',
    'disabled:cursor-not-allowed',
    TONE[variant],
    SIZE[size],
    variant === 'primary' && size === 'lg' ? 'enabled:shadow-lip' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <button type="button" disabled={disabled || busy} className={skin} data-button={variant} {...rest}>
      {busy ? (busyLabel ?? children) : children}
    </button>
  )
}
