import type { CSSProperties, ReactNode } from 'react'

// A DRAWN SCENE, AND WHAT IS LAID OVER IT (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "every screen is a drawn place,
// a picture on top").
//
// ONE FRAME FOR EVERY PICTURE OF THE PORT (PortScene, MarketScene, FleetPicture). The picture is an inline <svg> drawn in a fixed frame
// (`w` × `h`, the art's own units) and scaled to the width it is given, keeping its shape (`aspect-ratio`), so it never crops and
// never scrolls sideways. Over it stands ONE layer the same size: the SLOTS, placed in the frame's own units as percentages, so
// a plate laid over a door stays over that door at every width.
//   · THE PICTURE HAS AN ACCESSIBLE NAME (`label`): role="img", so a screen reader hears "Lisbon port at dusk" once, not 400 paths.
//   · THE PICTURE HAS NO TEXT. Every word on it is HTML in a slot (a `Plate`), at a real font size of 13 px or more.
//   · the markup comes from portArt.ts (numbers and fixed kinds only: see its head for why writing it as HTML is sound).

export interface SceneSlot {
  key: string
  /** the slot's box, in the frame's units */
  x: number
  y: number
  w: number
  h: number
  /** where its content stands inside the box */
  place?: 'foot' | 'head' | 'middle'
  /** when its content is wider than the box (a plate's longest word), which way the box grows: right (the default), left (an end berth
   *  at the picture's right edge), or both. The box is never narrower than its content, so every box around a name holds the name. */
  grow?: 'right' | 'left' | 'both'
  content: ReactNode
}

export function Scene({
  w,
  h,
  art,
  label,
  slots = [],
  children,
  className = '',
  ...rest
}: {
  w: number
  h: number
  /** the inside of the <svg>, from portArt.ts */
  art: string
  /** what the picture shows, in a few words */
  label: string
  slots?: readonly SceneSlot[]
  /** laid over the whole picture (a caption plate in a corner): the caller places it */
  children?: ReactNode
  className?: string
} & { 'data-testid'?: string; 'data-scene'?: string }) {
  return (
    <div className={`relative w-full overflow-hidden ${className}`} style={{ aspectRatio: `${w} / ${h}` }} {...rest}>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" role="img" aria-label={label} className="absolute inset-0 block" dangerouslySetInnerHTML={{ __html: art }} />
      {slots.map((s) => {
        const top = `${(s.y / h) * 100}%`
        const size = { width: `${(s.w / w) * 100}%`, height: `${(s.h / h) * 100}%` }
        const box: CSSProperties =
          s.grow === 'left'
            ? { right: `${((w - s.x - s.w) / w) * 100}%`, top, ...size }
            : s.grow === 'both'
              ? { left: `${((s.x + s.w / 2) / w) * 100}%`, top, ...size, transform: 'translateX(-50%)' }
              : { left: `${(s.x / w) * 100}%`, top, ...size }
        const place = s.place === 'head' ? 'justify-start' : s.place === 'middle' ? 'justify-center' : 'justify-end'
        return (
          <div key={s.key} style={box} className={`pointer-events-none absolute flex min-w-min flex-col items-center ${place} *:pointer-events-auto`} data-scene-slot={s.key}>
            {s.content}
          </div>
        )
      })}
      {children !== undefined && <div className="pointer-events-none absolute inset-0 *:pointer-events-auto">{children}</div>}
    </div>
  )
}
