// THE BRASS HAIRLINE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "a desk of figures with no boxes around them").
//
// What parts two blocks of the desk. A LINE, not a box: the desk has no cards inside cards, it has figures and the hairlines
// between them. Brass on the desk and on a picture, ink on paper (`--color-hairline` is re-pointed inside `.bv-paper`).
// `upright` is the same line standing between two figures on one row.

export function Hairline({ upright = false, className = '' }: { upright?: boolean; className?: string }) {
  if (upright) return <span role="separator" aria-orientation="vertical" className={`w-px shrink-0 self-stretch bg-hairline ${className}`} />
  return <hr className={`m-0 w-full border-0 border-t border-hairline ${className}`} />
}
