import { createContext, useContext, useId, type ReactNode } from 'react'
import { togglePaperFold } from '../../components/ui'

// THE STATS PAGE'S FRAME STATE (StatsPage.tsx draws it): the picture the screen hands its faces, and the key of its ONE open paper.

export const LeadContext = createContext<ReactNode>(null)
export const PaperContext = createContext<{ open: string | null; setOpen: (key: string | null) => void }>({ open: null, setOpen: () => {} })

/** One paper of the screen: whether it stands, the press that opens or closes it (a history step, togglePaperFold), and the
 *  forgetting its fold calls on Back. `key` unset: the caller's own instance (a chart). */
export function usePaper(key?: string) {
  const own = useId()
  const id = key ?? own
  const { open, setOpen } = useContext(PaperContext)
  const isOpen = open === id
  return {
    open: isOpen,
    toggle: () => togglePaperFold(isOpen, () => setOpen(id)),
    close: () => setOpen(null),
  }
}

