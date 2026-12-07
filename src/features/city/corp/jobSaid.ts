import { create } from 'zustand'

// A JOB SET IS SAID (owner row 406, Leg 0: "Assign gives no confirmation and lands the view on the Ledger"). One line ("Job set": it does not name her, her row does, and HQ says a fleet's name once), on the game's
// one toast (live/TradeToast.tsx, drawn by the worker list), and her own row brought back onto the glass: the sheet that
// set the job closes, and the page is given back where it stood when that sheet was opened, which may be far from her row (Assign
// pressed low in her own sheet). Leg 5 grows the line (the run, its coin an hour); this is the plain word that it was done.

interface JobSaidState {
  text: string | null
  say: (text: string) => void
  clear: () => void
}

export const useJobSaid = create<JobSaidState>()((set) => ({
  text: null,
  say: (text) => set({ text }),
  clear: () => set({ text: null }),
}))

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
