import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { goTo, inOpenSquares, useGoTo } from '../chart'
import { Crate, DetailPage, Field, Icon, KEEP_WORDS_CLASS, MARK_PLATE_CLASS, PRESS_ROW_CLASS, SHEET_COLUMN_CLASS, categoryLabel, type IconName } from '../components/ui'
import { fleetCargoByCode, fleetLine, whereabouts } from '../domain/fleet'
import { useCommandDraft } from '../domain/order'
import { useT } from '../lib/i18n'
import { useMapSquares } from '../live/useMapSquares'
import { portNameOf, useWorld } from '../live/worldStore'
import { useDeskGood } from '../store/deskGood'
import { findIn } from './findModel'
import { useFind } from './findOpen'
import { useShellState } from './shellState'
import { routeShown } from './navTabs'
import { usePins } from '../live/pins'
import { usePricesPanel } from '../live/prices/pricesAsk'

// THE ONE SEARCH (owner row 406, Leg 6: "one search: cities, goods and fleets"). One box, reached from the top bar on every screen
// (and `/` on a keyboard); what she types is matched against names (findModel.ts) and the answers stand in three short groups.
//
// A RESULT LANDS ON THE THING, in one press, and its row says where:
//   a city    the Map, on that city, its tray open (Sail here, its prices, its places): the Map's own go-to (chart/goTo.ts)
//   a good    Trade, with that good in hand, when the market where her fleet lies sells it or she carries it (the desk's own
//             hand-over, store/deskGood.ts); else its Prices table (live/prices), over the screen she is on
//   a fleet   Fleets, her page open, and she is the fleet in hand (`/fleets?fleet=`)
// Nothing is worked out here: every landing is a door that screen already had, so the search can never show a thing another way.
//
// IT IS THE GAME'S ONE POP-UP PAGE (DetailPage), slid in from the right: Back, Escape and its arrow close it and the screen under
// it is as it was. Enter in the box takes the first answer; the arrow keys walk the answers.

/** Opens with the shell (ShellFrame.tsx); draws nothing while shut. */
export function Find() {
  const open = useFind((s) => s.open)
  return open ? <FindPage /> : null
}

function FindPage() {
  const t = useT()
  const navigate = useNavigate()
  const hide = useFind((s) => s.hide)
  // IT GOES WITH THE FRAME IT WAS OPENED IN: HQ and the tabs stand in two frames (ShellFrame.tsx), and a route change between them
  // takes the old frame down a moment after the address moved. A search left open in it would come up again, empty, in the new
  // frame, with its Back step gone. Taken down for any reason, the search is shut.
  useEffect(() => hide, [hide])
  const { nowMs } = useShellState()
  const [query, setQuery] = useState('')
  const ports = useWorld((s) => s.snapshot?.ports)
  const goods = useWorld((s) => s.snapshot?.goods)
  const fleets = useWorld((s) => s.fleets)
  const portByCode = useWorld((s) => s.portByCode)
  const goodByCode = useWorld((s) => s.goodByCode)
  const markets = useWorld((s) => s.markets)
  const handId = useCommandDraft((s) => s.fleetId)
  // the Prices table is there only while seen prices are lit (read once a session with her pins)
  const { on: pricesOn } = usePins()

  // THE SEARCH LISTS OPEN SQUARES ONLY (B1): a city in a closed square is not named, as the chart does not draw it
  const { squares } = useMapSquares()
  const cities = useMemo(
    () => inOpenSquares((ports ?? []).filter((p) => p.kind !== 'SEA_PLACE'), squares).map((p) => ({ key: p.code, name: p.name, sea: p.sea })),
    [ports, squares],
  )
  // the names as the store holds them (already in her language)
  const wares = useMemo(() => (goods ?? []).map((g) => ({ key: g.code, name: goodByCode[g.code]?.name ?? g.name, category: g.category })), [goods, goodByCode])
  const hers = useMemo(() => fleets.map((f) => ({ key: f.id, name: f.name, fleet: f })), [fleets])

  const foundCities = useMemo(() => findIn(cities, query), [cities, query])
  const foundGoods = useMemo(() => findIn(wares, query), [wares, query])
  // nothing typed yet: her fleets stand ready (the things she most often goes to)
  const foundFleets = useMemo(() => (query.trim() === '' ? hers : findIn(hers, query)), [hers, query])

  // WHAT TRADE CAN OPEN NOW: the goods the market sells where the fleet in hand lies (as far as it has been read), and her cargo
  const hand = fleets.find((f) => f.id === handId) ?? fleets[0] ?? null
  const tradeable = useMemo(() => {
    const out = new Map<string, 'buy' | 'sell'>()
    if (!hand) return out
    for (const code of Object.keys(fleetCargoByCode(hand))) out.set(code, 'sell')
    const w = whereabouts(hand)
    const port = w.kind === 'docked' ? portByCode[w.port] : undefined
    for (const g of (port ? markets[port.id] : undefined)?.goods ?? []) out.set(g.code, 'buy')
    return out
  }, [hand, portByCode, markets])

  const toCity = (code: string) => {
    hide()
    goTo({ kind: 'port', code, open: true })
    // a screen outside the shell (HQ) has no chart and no door to it: the request waits in the store and the Map takes it
    const { charts, openMap } = useGoTo.getState()
    if (charts === 0 && !openMap) navigate('/map')
  }
  const toGood = (code: string) => {
    hide()
    const side = tradeable.get(code)
    // A GOOD NOT BOUGHT OR SOLD HERE: its Prices table (live/prices: the one Trade's own "Prices" press opens, over the screen she is on):
    // the cities she has seen a price of it in, at the prices she saw; never a city she has not seen, never a best one. It is what a
    // job's good needs ("where is quicksilver sold?" is hers to read). It opened Stats > Markets, which the launch list hides: the
    // press did nothing (the play-test of 2026-12-27). Prices dark (`seen_prices_enabled`): Stats, where it is shown.
    if (side === undefined) {
      const id = goodByCode[code]?.id
      if (pricesOn && id) return usePricesPanel.getState().show({ good: id, fleet: hand?.id ?? null })
      return routeShown('/stats') ? navigate(`/stats?face=markets&good=${encodeURIComponent(code)}`) : undefined
    }
    useDeskGood.getState().open(code, null, side)
    navigate('/command')
  }
  const toFleet = (id: string) => {
    hide()
    navigate(`/fleets?fleet=${encodeURIComponent(id)}`)
  }

  // THE KEYS: Enter takes the first answer; the arrows walk the answers (and back up into the box)
  const list = useRef<HTMLDivElement>(null)
  const answers = () => [...(list.current?.querySelectorAll<HTMLButtonElement>('[data-find-row]') ?? [])]
  const onBoxKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') answers()[0]?.click()
    else if (e.key === 'ArrowDown') {
      e.preventDefault()
      answers()[0]?.focus()
    }
  }
  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const rows = answers()
    const at = rows.indexOf(document.activeElement as HTMLButtonElement)
    if (at === -1) return
    e.preventDefault()
    const next = at + (e.key === 'ArrowDown' ? 1 : -1)
    if (next < 0) list.current?.parentElement?.querySelector<HTMLInputElement>('input')?.focus()
    else rows[Math.min(next, rows.length - 1)]?.focus()
  }

  const typed = query.trim() !== ''
  const none = typed && foundCities.length + foundGoods.length + foundFleets.length === 0
  return (
    <DetailPage title={t('shell.search')} onClose={hide} slide data-testid="find">
      <div className={SHEET_COLUMN_CLASS} data-testid="find-body">
        <Field
          type="text"
          inputMode="search"
          // the box is why the page opened: it has the keyboard at once (a press on the bar's button, or `/`)
          autoFocus
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onClear={() => setQuery('')}
          onKeyDown={onBoxKey}
          placeholder={t('shell.searchHint')}
          aria-label={t('shell.search')}
          data-testid="find-box"
        />
        {/* the arrow keys walk the rows inside; the group itself takes no press */}
        <div ref={list} onKeyDown={onListKey} className="flex min-w-0 flex-col gap-4" data-testid="find-results" data-typed={typed || undefined}>
          {none && (
            <p className="py-2 text-t-body text-ink-muted" role="status" data-testid="find-none">
              {t('shell.findNone')}
            </p>
          )}
          <Group word={t('shell.findCities')} kind="city">
            {foundCities.map((c) => (
              <FindRow key={c.key} kind="city" id={c.key} mark={<Mark icon="fort" />} name={c.name} line={c.sea} lands={t('shell.tab_Map')} onPress={() => toCity(c.key)} />
            ))}
          </Group>
          <Group word={t('shell.findGoods')} kind="good">
            {foundGoods.map((g) => (
              <FindRow
                key={g.key}
                kind="good"
                id={g.key}
                mark={<Crate code={g.key} category={g.category} />}
                name={g.name}
                line={categoryLabel(g.category)}
                lands={tradeable.has(g.key) ? t('shell.tab_Trade') : t('shell.findPrices')}
                landsOn={tradeable.has(g.key) ? 'trade' : 'prices'}
                onPress={() => toGood(g.key)}
              />
            ))}
          </Group>
          <Group word={t('shell.findFleets')} kind="fleet">
            {foundFleets.map((f) => (
              <FindRow
                key={f.key}
                kind="fleet"
                id={f.key}
                mark={<Mark icon="ship" />}
                name={f.name}
                line={fleetLine(f.fleet, (code) => portNameOf(portByCode, code), nowMs).full}
                lands={t('shell.tab_Fleets')}
                onPress={() => toFleet(f.key)}
              />
            ))}
          </Group>
        </div>
      </div>
    </DetailPage>
  )
}

/** One kind's answers under its word; nothing at all while it has none. */
function Group({ word, kind, children }: { word: string; kind: string; children: ReactNode[] }) {
  if (children.length === 0) return null
  return (
    <section className="flex min-w-0 flex-col" aria-label={word} data-testid={`find-${kind}s`}>
      <h3 className="pb-1 text-t-caption text-ink-faint">{word}</h3>
      {children}
    </section>
  )
}

function Mark({ icon }: { icon: IconName }) {
  return (
    <span className={MARK_PLATE_CLASS}>
      <Icon name={icon} size={20} />
    </span>
  )
}

/** One answer: its mark, its whole name over one line about it, and at the right the screen its press lands on. */
function FindRow({
  kind,
  id,
  mark,
  name,
  line,
  lands,
  landsOn,
  onPress,
}: {
  kind: 'city' | 'good' | 'fleet'
  id: string
  mark: ReactNode
  name: string
  line: string
  lands: string
  landsOn?: string
  onPress: () => void
}) {
  return (
    <button
      type="button"
      onClick={onPress}
      className={`${PRESS_ROW_CLASS} transition hover:bg-desk-raised focus-visible:bg-desk-raised`}
      data-find-row=""
      data-testid={`find-${kind}`}
      data-key={id}
      data-lands={landsOn}
    >
      {mark}
      <span className="flex min-w-0 flex-1 flex-col">
        <b className={`text-t-body text-ink ${KEEP_WORDS_CLASS}`} data-name="">
          {name}
        </b>
        <span className={`text-t-caption text-ink-muted ${KEEP_WORDS_CLASS}`}>{line}</span>
      </span>
      <span className="shrink-0 text-t-caption text-ink-muted">{lands}</span>
      <Icon name="chevron" size={18} className="shrink-0 text-ink-muted" />
    </button>
  )
}
