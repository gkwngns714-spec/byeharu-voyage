import type { ReactNode } from 'react'
import { Roadstead, useWide } from '../components/ui'
import { gameTimeOfDayMs } from '../lib/format'
import { useShellState } from '../app/shellState'

// THE PICTURE A RECORD SCREEN LEADS WITH (renewal 2026-12-03): the roadstead under the sky of the game's hour, the screen's headline
// figures on plates along its foot (`children`: `Plate`s). A band across a phone, taller at the head of a wide page's side column.
// The one reader of the hour for these pictures: a leaf, so the shell's clock redraws this and not the screen round it.

export function PortLead({
  label,
  size,
  children,
  ...rest
}: {
  label: string
  /** unset: a band across a phone, tall on a wide glass; `tall` for a picture that carries more than a line of plates (the podium) */
  size?: 'band' | 'tall'
  children?: ReactNode
} & { 'data-testid'?: string }) {
  const { nowMs } = useShellState()
  const wide = useWide()
  // whole hours: the sky changes four times a day, and a fraction would redraw the picture every second
  const hour = Math.floor(gameTimeOfDayMs(nowMs) / 3_600_000)
  return (
    <Roadstead hour={hour} label={label} size={size ?? (wide ? 'tall' : 'band')} {...rest}>
      {children}
    </Roadstead>
  )
}
