// A JOB SET IS SAID (owner row 406, Leg 0: "Assign gives no confirmation and lands the view on the Ledger"), and her own row is
// brought back onto the glass: the sheet that set the job closes, and the page is given back where it stood when that sheet was
// opened, which may be far from her row (Assign pressed low in her own sheet). THE LINE is Leg 5's, said from the one door every job
// goes through (live/jobSaid.ts: "Gaivota: job started · Coal · Lisbon → Setubal · 1,200 an hour"), drawn over the glass outside the
// page (app/JobLine.tsx), so the page still names her once. Leg 0's own "Job set" toast, a second store of the same thing, went with
// Leg 5 (duplication law). This file keeps only the view.

/** Her row, onto the glass, once the sheet has closed and given the page back (two frames: the close commits, then lays out). */
export function showWorkerRow(worker: string): void {
  const show = () => {
    const row = document.querySelector<HTMLElement>(`[data-testid="corp-worker"][data-worker="${CSS.escape(worker)}"]`)
    if (!row) return
    const box = row.getBoundingClientRect()
    const bar = document.querySelector('[data-testid="nav-bar"]')?.getBoundingClientRect()
    const foot = bar && bar.top > window.innerHeight / 2 ? bar.top : window.innerHeight
    const head = document.querySelector('[data-testid="top-bar"]')?.getBoundingClientRect().bottom ?? 0
    if (box.top >= head && box.bottom <= foot) return
    row.scrollIntoView({ block: 'center' })
  }
  window.setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(show)), 60)
}
