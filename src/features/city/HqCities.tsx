import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button, DetailPage, Icon, KEEP_WORDS_CLASS, Note, Row } from '../../components/ui'
import { PortFlag } from '../../live/PortFlag'
import { useWorld } from '../../live/worldStore'
import { formatDucats, formatInt } from '../../lib/format'
import { useT } from '../../lib/i18n'
import { cmdOpenHq, worldHqOpen, type HqCard, type HqOpenView, type Refusal, type SnapshotPort } from '../../lib/rpc'

// HQ'S CITY NAME IS THE SWITCH (0509; the owner's specification, 2026-11-25: "by clicking the city name, you can change cities that have
// your HQ. The whole HQ screen will change"). The list is the server's (`world.player().hq`); choosing one writes the address (`?port=`),
// the one thing that says which city HQ shows, so back returns. The list stands on a pop-up page: the press moves nothing behind it.
// A server before 0509 serves no list: the name is then only the name.

/** The name, in HQ's title. The list itself is drawn by the screen, outside the title: a pop-up page is no part of a heading. */
export function HqCityName({ port, onOpen }: { port: SnapshotPort; onOpen: () => void }) {
  const t = useT()
  const hq = useWorld((s) => s.player?.hq)
  const name = (
    <span className={KEEP_WORDS_CLASS} data-testid="city-name">
      {port.name}
    </span>
  )
  // one HQ and none to open (0512: what a step asks is the owner's to set; unset, the server serves none of its figures): the list would say only what the title does
  if (!hq || hq.list.length === 0 || (hq.list.length === 1 && hq.next?.total_level == null)) return name
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${port.name}: ${t('hq.cities')}`}
      className="-my-2 flex min-h-11 min-w-11 items-center gap-1 text-left"
      data-testid="hq-city-switch"
    >
      {name}
      <Icon name="chevron" size={18} className="shrink-0 rotate-90 text-ink-muted" />
    </button>
  )
}

export function HqCitiesPage({ here, onClose }: { here: string; onClose: () => void }) {
  const t = useT()
  const list: HqCard['list'] = useWorld((s) => s.player?.hq?.list) ?? []
  const next = useWorld((s) => (s.player?.hq?.next?.total_level == null ? null : s.player.hq.next))
  const [params, setParams] = useSearchParams()
  const portByCode = useWorld((s) => s.portByCode)
  const show = (code: string) => {
    const to = new URLSearchParams(params)
    to.set('port', code)
    onClose()
    setParams(to)
  }
  return (
    <DetailPage title={t('hq.cities')} onClose={onClose} data-testid="hq-cities-page">
      {list.map((h, i) => (
        <Row
          key={h.slot}
          label={
            <span className="flex items-center gap-2">
              <PortFlag code={h.port} />
              {portByCode[h.port]?.name ?? h.port}
            </span>
          }
          hairline={i < list.length - 1 || next !== null}
          tone={h.port === here ? 'accent' : 'default'}
          value={
            h.port === here ? (
              <span className="text-t-caption text-ink-muted">{t('hq.shown')}</span>
            ) : (
              <Button variant="secondary" onClick={() => show(h.port)} data-testid={`hq-city-${h.port}`}>
                {t('hq.show')}
              </Button>
            )
          }
        />
      ))}
      {next && (
        <Row label={t('hq.nextHq')} hairline={false} data-testid="hq-next">
          <span className="block text-t-caption text-ink-muted">{t('hq.nextHqAsks', { level: formatInt(next.total_level ?? 0), rep: formatInt(next.reputation ?? 0), coin: formatDucats(next.ducats ?? 0) })}</span>
        </Row>
      )}
      {next && !list.some((h) => h.port === here) && <OpenHqHere port={here} />}
    </DetailPage>
  )
}

/**
 * OPEN AN HQ IN THE CITY SHOWN (0512's door, cmd.open_hq, had no press in the client: the review of 2026-11-30). HQ shows any city
 * (`?port=`, the desk's City view); in one that is not hers, this page carries what her next HQ asks there, each need against what she
 * has (`world.hq_open`), the server's reason when she cannot (a fleet must lie there; the level, the gold, the Reputation), and Open.
 * The server judges every need: nothing here decides one.
 */
function OpenHqHere({ port }: { port: string }) {
  const t = useT()
  const refresh = useWorld((s) => s.refresh)
  const name = useWorld((s) => s.portByCode[port]?.name ?? port)
  const [view, setView] = useState<HqOpenView | null>(null)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [asked, setAsked] = useState(0)
  useEffect(() => {
    let live = true
    void worldHqOpen(port).then((r) => {
      if (live) setView(r.ok ? r.value : null)
    })
    return () => {
      live = false
    }
  }, [port, asked])
  if (!view || !view.on || !view.set) return null
  const why = view.refusal
  const open = () => {
    if (busy) return
    setBusy(true)
    setRefusal(null)
    void (async () => {
      const r = await cmdOpenHq(port)
      if (r.ok) await refresh()
      else setRefusal(r.refusal)
      setAsked((n) => n + 1)
      setBusy(false)
    })()
  }
  const need = (k: 'level' | 'ducats' | 'reputation') => {
    const n = view.needs[k]
    const f = k === 'ducats' ? formatDucats : formatInt
    return `${f(n.have)} / ${f(n.need ?? 0)}`
  }
  return (
    <div className="mt-4 flex flex-col gap-2" data-testid="hq-open">
      <Row
        label={
          <span className="flex items-center gap-2">
            <PortFlag code={port} />
            {t('hq.openHere', { city: name })}
          </span>
        }
        hairline={false}
        value={
          <Button variant="primary" busy={busy} disabled={busy || why !== null} onClick={open} data-testid="hq-open-press">
            {t('hq.open')}
          </Button>
        }
      >
        <span className="block text-t-caption tabular-nums text-ink-muted" data-testid="hq-open-needs">
          {t('hq.openNeeds', { level: need('level'), rep: need('reputation'), coin: need('ducats') })}
        </span>
      </Row>
      {(refusal ?? why) && (
        <Note tone={refusal ? 'danger' : 'neutral'} code={(refusal ?? why)!.code} figures={(refusal ?? why)!.figures} data-testid="hq-open-why">
          {(refusal ?? why)!.sentence}
        </Note>
      )}
    </div>
  )
}
