import { useMemo } from 'react'
import { ship, type ShipKind } from './portArt'

// THE SMALL SHIP MARK: ONE SHIP, NEVER A FLEET (a fleet is `FleetPicture`, art/FleetPicture.tsx).
// The same drawn hull, small, with no sea and no sky: beside a ship's name in a row, on a paper (`ink` outlines her sails so they
// read on cream). `sails` set means under way. Decoration unless `label` names it.
export function ShipMark({
  hull,
  sails = 'furled',
  size = 44,
  ink = false,
  label,
  className = '',
  ...rest
}: {
  hull: ShipKind
  sails?: 'furled' | 'set'
  /** her box, in px (a square) */
  size?: number
  ink?: boolean
  label?: string
  className?: string
} & { 'data-testid'?: string }) {
  const art = useMemo(() => ship(hull, { x: 0, y: 0, sails, ink }), [hull, sails, ink])
  return (
    <svg
      viewBox="-64 -112 128 128"
      width={size}
      height={size}
      role={label === undefined ? undefined : 'img'}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      className={`shrink-0 ${className}`}
      data-ship-mark={hull}
      dangerouslySetInnerHTML={{ __html: art }}
      {...rest}
    />
  )
}
