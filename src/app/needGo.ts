import { firstNeed, needFix, needTab, type NeedTab } from '../domain/needs'
import { useCommandDraft } from '../domain/order'
import type { NeedItem } from '../lib/rpc'
import { hqHref, openHq, useHqPlace, type HqAsk } from './hqPlace'
import { NAV_TABS } from './navTabs'
import { shown } from './launchList'
import { openSend } from '../live/openSend'

// WHERE A NEED LANDS (owner row 406, Leg 5: "the press lands on the thing"). Two presses use this, and both land the same way:
//   · a BADGED TAB pressed (app/NavBar.tsx): the tab opens on the first thing waiting behind it (`landOnTab`);
//   · a line's GO on the While away card (app/AwayCard.tsx): that thing (`goOf`).
// The tab an item belongs to is domain/needs' table; this file is only the router's half: the address, the fleet taken in hand, the
// HQ sheet opened, and the card brought onto the glass once its screen has drawn it.

/** Whether the bar has a Cargo tab (row 406, Leg 2 adds it): read off the one tab table, so this follows it by itself. */
export const CARGO_TAB = NAV_TABS.some((t) => t.to === '/cargo')

/** What a press does: where it goes, and what stands on the glass when it gets there. */
export interface NeedGo {
  /** The address (a route, or HQ with a sheet asked for). */
  to: string
  /** Done at the press, before the address changes (a fleet taken in hand, HQ's Storage asked for). */
  first?: () => void
  /** On HQ already, its sheet opens in place (HQ never leaves itself). */
  ask?: HqAsk
  /** The thing itself, brought onto the glass once its screen has drawn it. */
  selector?: string
  /** A fleet the press SENDS: the one Send opens on her (live/openSend.ts) and nothing is navigated here. */
  send?: string
}

const fleetCard = (id: string) => `[data-testid="fleet-card"][data-fleet-id="${id}"]`

/** Where an item is acted on. `sheet`: a Go asks for HQ's own sheet (Assign for an idle fleet, her sheet for a job); a tab's press
 *  lands on the item's tab. */
export function goOf(item: NeedItem, sheet: boolean): NeedGo {
  const tab = needTab(item, CARGO_TAB)
  switch (item.kind) {
    case 'idle':
      // THE ONE SEND (UX plan B4): while the standing jobs are hidden, an idle fleet's door is Send, not Assign
      if (sheet && item.fleet && !shown('jobs')) return { to: tab, send: item.fleet }
      if (sheet && item.fleet) {
        const ask: HqAsk = { sheet: 'assign', worker: item.fleet }
        return { to: hqHref({ ask }), ask }
      }
      return { to: tab, selector: item.fleet ? fleetCard(item.fleet) : undefined }
    case 'stopped':
    case 'waiting':
      if (sheet && item.fleet && shown('jobs')) {
        // a job whose mend is a new assignment opens Assign; any other opens her sheet (her action, why it stands, Change and Stop)
        const ask: HqAsk = { sheet: needFix(item) === 'assign' ? 'assign' : 'worker', worker: item.fleet }
        return { to: hqHref({ ask }), ask }
      }
      return { to: tab, selector: item.fleet ? fleetCard(item.fleet) : undefined }
    case 'stale':
      // a job that waits on prices is mended by a new job: Change opens Assign (its Best run is pressed on the line itself)
      if (sheet && item.fleet && shown('jobs')) {
        const ask: HqAsk = { sheet: 'assign', worker: item.fleet }
        return { to: hqHref({ ask }), ask }
      }
      return { to: tab, selector: item.fleet ? fleetCard(item.fleet) : undefined }
    case 'wrecked':
    case 'route':
      return { to: tab, selector: item.fleet ? fleetCard(item.fleet) : undefined }
    case 'cargo':
      // Trade opens with her in hand: her hold is the Sell face's
      return { to: tab, first: () => item.fleet && useCommandDraft.getState().selectFleet(item.fleet) }
    case 'choice':
      return { to: tab, selector: '[data-testid="storm-ahead"]' }
    case 'shed':
    case 'storage':
      // without a Cargo tab a full Storage is HQ's own Storage page
      return tab === '/city' || item.kind === 'shed' ? { to: '/city', first: () => useHqPlace.getState().openStorage() } : { to: tab }
    case 'collect':
      return { to: tab }
  }
}

/** A badged tab pressed: the first thing waiting behind it, or null when nothing does (the tab opens as it always did). */
export function landOnTab(items: readonly NeedItem[], to: string): NeedGo | null {
  const item = firstNeed(items, to as NeedTab, CARGO_TAB)
  if (item === null) return null
  const go = goOf(item, false)
  // a tab's press goes to the tab itself: only what is taken in hand and what is brought onto the glass are kept
  return { to, first: go.to === to ? go.first : undefined, selector: go.to === to ? go.selector : undefined }
}

/** Take a press: `navigate` is the router's. On HQ already, a sheet opens in place. */
export function takeGo(go: NeedGo, pathname: string, navigate: (to: string) => void): void {
  go.first?.()
  if (go.send) {
    openSend({ fleetId: go.send })
    return
  }
  if (go.ask && pathname === '/city') openHq(go.ask)
  else if (go.to !== pathname) navigate(go.to)
  if (go.selector) showWhenThere(go.selector)
}

/** Bring the thing onto the glass once its screen has drawn it (the screen may still be loading its rows): looked for a short
 *  while, scrolled to once, and left alone after. Nothing is scrolled when it already stands whole on the glass. */
export function showWhenThere(selector: string): void {
  let tries = 0
  const look = () => {
    const el = document.querySelector<HTMLElement>(selector)
    if (!el) {
      tries += 1
      if (tries < 40) window.setTimeout(look, 150)
      return
    }
    const box = el.getBoundingClientRect()
    const bar = document.querySelector('[data-testid="nav-bar"]')?.getBoundingClientRect()
    const foot = bar && bar.top > window.innerHeight / 2 ? bar.top : window.innerHeight
    if (box.top >= 0 && box.bottom <= foot) return
    el.scrollIntoView({ block: 'center' })
  }
  window.setTimeout(look, 60)
}
