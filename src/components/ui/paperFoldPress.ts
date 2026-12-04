/** The press of a row that owns a paper fold: opens it, or (pressed while it stands) takes its history step back, which closes it. */
export function togglePaperFold(open: boolean, show: () => void): void {
  if (open) window.history.back()
  else show()
}
