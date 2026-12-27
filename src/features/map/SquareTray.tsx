import { useEffect, useMemo, useState } from 'react'
import { Button, Note, Row, SheetSection, Tray, TrayTitle, type TrayDetent } from '../../components/ui'
import { CHART_CHROME, squareAt, type MapSquare } from '../../chart'
import { fleetNow, sailTarget } from '../../domain/passage'
import { squareWays } from '../../domain/squares'
import { formatDucats, formatInt } from '../../lib/format'
import { properName, useT } from '../../lib/i18n'
import { cmdOpenSquare, worldSquareOffer } from '../../lib/rpc'
import type { Refusal, SquareOffer } from '../../lib/rpc'
import { useMapSquares } from '../../live/useMapSquares'
import { useWorld } from '../../live/worldStore'

// A CLOSED SQUARE OF THE MAP, PRESSED (owner 2026-12-21, remaster plan R3: "each closed square shows its price ...; opening it is a
// moment"; server 0591). The map's tray for one square: what lies in it, what it costs, and Open. Open asks once more (Pay / Cancel)
// before any coin moves. Every figure and every reason is the server's (`world.square_offer`, `cmd.open_square`): the price, the
// harbours in it, how many a ship could sail to at once, and why it cannot be opened (not next to her map, no port in it open to
// her company yet, not enough coins), and (0592) that no ship she owns can sail there yet, which does not stop the sale.
// Nothing here decides one.
// ITS PORTS BY NAME, BEFORE SHE PAYS (the play-test of 2026-12-28: "the sheet never names the 3 ports", and two of the three then
// read "Shut"): the harbours of the served world that lie in the square (the chart's one arithmetic, chart/squares.ts `squareAt`),
// named only when they are as many as the server counts; and which of them a ship of hers could not sail to at once, because the
// only water to them lies in ANOTHER closed square (domain/squares `squareWays`, asked of the water Send plots on). After the press the server's own chart is put in the store, so every map of the game shows the square open.

type Offer = Extract<SquareOffer, { on: true; square: string }>

export function SquareTray({ square, onClose, onOpened }: { square: MapSquare; onClose: () => void; onOpened: (id: string) => void }) {
  const t = useT()
  const refresh = useWorld((s) => s.refresh)
  const setMySquares = useWorld((s) => s.setMySquares)
  const [detent, setDetent] = useState<TrayDetent>('half')
  const [offer, setOffer] = useState<Offer | null>(null)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [done, setDone] = useState(false)
  const [asked, setAsked] = useState(0)
  const ports = useWorld((s) => s.snapshot?.ports)
  const portByCode = useWorld((s) => s.portByCode)
  const fleets = useWorld((s) => s.fleets)
  const seaNav = useWorld((s) => s.seaNav)
  const chart = useMapSquares().squares
  const harbours = useMemo(
    () => (chart ? (ports ?? []).filter((p) => p.kind === 'HARBOUR' && squareAt(chart, p)?.id === square.id).sort((a, b) => a.name.localeCompare(b.name)) : []),
    [chart, ports, square.id],
  )
  // where a ship of hers is: the water is asked from there (the first of her fleets; with none, nothing is asked)
  const eye = fleets[0] ? fleetNow(fleets[0], portByCode) : null
  const eyeKey = eye ? `${eye.lat.toFixed(1)},${eye.lon.toFixed(1)}` : ''
  const [ways, setWays] = useState<{ key: string; of: Record<string, boolean> } | null>(null)
  const waysKey = `${square.id}|${chart?.squares.filter((q) => !q.open).length ?? 0}|${harbours.length}|${eyeKey}`
  useEffect(() => {
    if (!chart || !seaNav || !eye || harbours.length === 0 || square.open) return
    // after the sheet is drawn: a port with no water to it makes the search read the whole of her sea
    const id = window.setTimeout(() => {
      const closed = chart.squares.filter((q) => !q.open && q.id !== square.id)
      const at = harbours.flatMap((h) => {
        const road = sailTarget({ dest: h.code }, portByCode)
        return road ? [{ code: h.code, lat: road.lat, lon: road.lon }] : []
      })
      setWays({ key: waysKey, of: squareWays(seaNav, closed, chart.size, eye, at) })
    }, 0)
    return () => window.clearTimeout(id)
    // `eye` is read by its key: her place to a tenth of a degree, so a ship under way does not ask the sea again each second
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waysKey, chart, seaNav, portByCode])
  const far = ways?.key === waysKey ? harbours.filter((h) => ways.of[h.code] === false) : []

  useEffect(() => {
    let live = true
    void worldSquareOffer(square.id).then((r) => {
      if (live) setOffer(r.ok && r.value.on && r.value.square !== null ? r.value : null)
    })
    return () => {
      live = false
    }
  }, [square.id, asked])

  const pay = () => {
    if (busy) return
    setBusy(true)
    setRefusal(null)
    void (async () => {
      const r = await cmdOpenSquare(square.id)
      if (r.ok) {
        setMySquares(r.value.squares)
        setDone(true)
        onOpened(square.id)
        await refresh()
      } else setRefusal(r.refusal)
      setAsking(false)
      setAsked((n) => n + 1)
      setBusy(false)
    })()
  }

  const why = refusal ?? offer?.refusal ?? null
  const opened = done || offer?.open === true
  return (
    <Tray
      mode="side"
      detent={detent}
      onDetentChange={(next) => (next === 'closed' ? onClose() : setDetent(next))}
      title={<TrayTitle name={properName('sea', square.name, square.name)} line={opened ? t('map.squareOpened') : t('map.squareClosed')} testId="map-square-name" />}
      data-testid="map-square-tray"
      data-square={square.id}
      {...CHART_CHROME}
    >
      {offer && (
        <SheetSection>
          <Row
            label={t('map.squarePorts')}
            value={<span data-testid="map-square-ports">{formatInt(offer.harbours)}</span>}
            hairline={!opened}
          >
            {/* its ports by name, each whole; said only when the chart holds as many as the server counts */}
            {harbours.length > 0 && harbours.length === offer.harbours && (
              <span className="block text-t-caption text-ink" data-testid="map-square-port-names">
                {harbours.map((h) => properName('port', h.name, h.name)).join(', ')}
              </span>
            )}
            {!opened && far.length > 0 && harbours.length === offer.harbours && (
              <span className="block text-t-caption text-warning" data-testid="map-square-far" data-far={far.map((h) => h.code).join(' ')}>
                {t('map.squareFar', { ports: far.map((h) => properName('port', h.name, h.name)).join(', ') })}
              </span>
            )}
            {/* 0592: "Ships can sail there" is said of the ships she OWNS; when none of them can (the server's `hull`), the line below says so */}
            {!opened && offer.harbours > 0 && !offer.hull && (
              <span className="block text-t-caption text-ink-muted" data-testid="map-square-reach">
                {offer.reach > 0 ? t('map.squareReach') : t('map.squareNoReach')}
              </span>
            )}
            {/* an empty square says so before she pays: it holds no port, and (when it is for sale) it is a step to the next square */}
            {!opened && offer.harbours === 0 && (
              <span className="block text-t-caption text-ink-muted" data-testid="map-square-no-ports">
                {t('map.squareNoPorts')}
                {offer.use === 'step' ? `. ${t('map.squareStep')}` : ''}
              </span>
            )}
            {/* the square is still sold (a ship sold to her would do), so she is told BEFORE Open and Pay: her wave resistance against the ask */}
            {!opened && offer.hull && (
              <span className="block text-t-caption text-warning" data-testid="map-square-hull">
                {t('map.squareHullShort')}. {t('seas.wallWaves', { have: formatInt(offer.hull.wave), need: formatInt(offer.hull.needs_wave) })}
              </span>
            )}
          </Row>
          {!opened && offer.price !== null && (
            <Row label={t('map.squarePrice')} value={<span data-testid="map-square-price">{formatDucats(offer.price)}</span>} hairline={false} />
          )}
        </SheetSection>
      )}
      {opened && (
        <SheetSection>
          <Note tone="success" data-testid="map-square-done">
            {t('map.squareDone', { square: properName('sea', square.name, square.name) })}
          </Note>
        </SheetSection>
      )}
      {!opened && why && (
        <SheetSection>
          <Note tone={why.code === 'E_SQUARE_FAR' || why.code === 'E_SQUARE_NO_PORT' ? 'neutral' : 'danger'} code={why.code} figures={why.figures} data-testid="map-square-why">
            {why.sentence}
          </Note>
        </SheetSection>
      )}
      {!opened && offer && offer.price !== null && offer.refusal === null && (
        <SheetSection>
          {asking ? (
            <div className="flex flex-wrap items-center gap-2" data-testid="map-square-confirm">
              <span className="min-w-0 flex-1 text-t-body text-ink">{t('map.squareAsk', { price: formatDucats(offer.price) })}</span>
              <Button variant="primary" busy={busy} onClick={pay} data-testid="map-square-pay">
                {t('map.squarePay')}
              </Button>
              <Button variant="secondary" disabled={busy} onClick={() => setAsking(false)} data-testid="map-square-cancel">
                {t('map.squareCancel')}
              </Button>
            </div>
          ) : (
            <Button variant="primary" onClick={() => setAsking(true)} data-testid="map-square-open">
              {t('map.squareOpen')}
            </Button>
          )}
        </SheetSection>
      )}
    </Tray>
  )
}
