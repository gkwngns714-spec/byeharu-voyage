import { useState } from 'react'
import { Bar, Button, Countdown, Crate, FigurePair, GroupHeading, Hairline, Note, Plate, Row, Segmented } from '../../components/ui'
import { formatDucats, formatInt, gameTimeOfDayMs } from '../../lib/format'
import { useLocale, useT } from '../../lib/i18n'
import { cmdLandCollect, cmdLandHome, cmdLandPack, cmdLandRepeat, cmdLandTool, type LandDone, type LandView, type Refusal } from '../../lib/rpc'
import { useShellState } from '../../app/shellState'
import { portNameOf, useWorld } from '../../live/worldStore'
import { foundWord, phaseWord, regionWord, siteWord, useGoodName } from './landWords'
import { LandSite } from './LandSite'

type Lit = Extract<LandView, { company: true }>

// THE PARTY (renewal slice 2, docs/design/renewal-2026-12-03/b-port.md "the port is a place"; the land's rules: docs/design/land-2026-11.md
// 6.7). Every figure is `world.land`'s; nothing is worked out here but which served figure stands where.
//
//   THE PLACE    the land site (LandSite.tsx): her town, the road, the mine; the party on the road as far as the trip says, its plate
//                over it (where it is, what it carries), the site's plate over the mine
//   THE DESK     figures with no boxes, parted by brass hairlines: the trip's thick bar, Packs (or Made), Home in, To collect; Repeat;
//                Collect (the one brass button) and Call home (outline); the place a refusal or a find is said, always there
//   BESIDE IT    Stored (her home Storage, a crate a good), Tools and Mules (bought for coin), Here (who else works this land)
// Phone: one column. From 1,024 px three columns built for a 731-px glass. Nothing is a card; nothing rides the scroll.
// A PRESS ONLY SELECTS: Collect, Call home, Repeat, a tool and a mule are presses in places that do not change; what a press brings
// back (a refusal, a find, what a make gave back) is said in the one slot under the buttons, which always holds its line.

export function PartyFace({ v }: { v: Lit }) {
  const t = useT()
  const locale = useLocale()
  const { nowMs } = useShellState()
  const goodName = useGoodName()
  const refresh = useWorld((s) => s.refresh)
  const ports = useWorld((s) => s.portByCode)
  const [busy, setBusy] = useState<'collect' | 'home' | 'tool' | 'pack' | 'repeat' | null>(null)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  // what the last Collect found (0458), and what it gave back of a make job's inputs (0461): said in the refusal's slot
  const [found, setFound] = useState<Record<string, number> | null>(null)
  const [back, setBack] = useState<Record<string, number> | null>(null)
  const p = v.party
  const pr = p.progress
  const terms = p.terms
  const out = p.action !== null && terms !== null
  const hour = Math.floor(gameTimeOfDayMs(nowMs) / 3_600_000)

  const press = (
    which: 'collect' | 'home' | 'tool' | 'pack' | 'repeat',
    act: () => Promise<{ ok: true; value: LandDone } | { ok: false; refusal: Refusal }>,
  ) => {
    if (busy) return
    setBusy(which)
    setRefusal(null)
    setFound(null)
    setBack(null)
    void (async () => {
      const r = await act()
      if (r.ok) {
        const got = r.value.found
        if (got && Object.keys(got).length > 0) setFound(got)
        const gave = r.value.given_back
        if (gave && Object.keys(gave).length > 0) setBack(gave)
        await refresh()
      } else if (r.refusal) setRefusal(r.refusal)
      setBusy(null)
    })()
  }

  // where it stands in this trip, as a fill of the served figures (`u` of `trip`); called home or at home, none
  const fill = out && pr.state === 'out' && pr.u !== undefined && pr.trip ? (pr.u / pr.trip) * 100 : out ? 100 : 0
  const homeAt = pr.state === 'returning' ? pr.home_at : pr.next_home_at
  // nothing has come home to collect: Collect is not lit for nothing (only with no job: a job's Collect may also end it)
  const nothingWaits = p.action === null && pr.new + p.waiting === 0 && p.xp_due === 0 && Object.keys(p.found_waiting).length === 0
  const make = !!terms?.take // 0461: a make job, at home
  const far = out && terms !== null && !terms.home
  const site = make ? v.home.name : siteWord(locale, p.region ?? v.home.region, terms?.skill === 'woodcutting' ? 'woods' : 'mines', v.regions)
  const phase = pr.stopped ? t('land.stopped') : phaseWord(locale, pr.phase, make)
  const load = terms ? (make ? `${formatInt(pr.turns)} / ${formatInt(terms.last ?? 0)}` : `${formatInt(pr.in_packs)} / ${formatInt(terms.p)}`) : '0'
  const waiting = pr.new + p.waiting

  const place = (
    <LandSite
      at={fill}
      out={out}
      far={far}
      make={make}
      hour={hour}
      label={site}
      site={<Plate label={make ? t('land.atHome') : far ? t('land.far') : t('land.atHome')} name>{site}</Plate>}
      party={
        <Plate label={<span data-testid="land-phase" data-phase={pr.phase}>{phase}</span>}>
          {out && p.good ? goodName(p.good) : t('land.party')}
        </Plate>
      }
    />
  )

  const desk = (
    <section className="flex min-w-0 flex-col gap-4 px-gutter pt-3 lg:px-0" aria-label={t('land.party')} data-testid="land-party">
      <Bar pct={fill} size="tall" label={t('land.trip')} tone={far ? 'info' : 'accent'} />
      <div className="flex min-w-0 flex-wrap items-stretch gap-x-4 gap-y-3">
        <FigurePair label={make ? t('land.made') : t('land.packs')} value={<span data-testid="land-packs">{load}</span>} size="figure" />
        <Hairline upright />
        <FigurePair
          label={t('land.homeIn')}
          size="figure"
          value={homeAt && out ? <Countdown untilMs={Date.parse(homeAt)} nowMs={nowMs} className="tabular-nums" /> : <span className="text-ink-muted">{t('land.idle')}</span>}
        />
        <Hairline upright />
        <FigurePair
          label={t('land.toBook')}
          size="figure"
          tone={waiting > 0 ? 'accent' : 'ink'}
          value={<span data-testid="land-to-book">{formatInt(waiting)}</span>}
          unit={waiting > 0 ? goodName(p.good ?? p.waiting_good) : undefined}
        />
      </div>
      {Object.keys(p.found_waiting).length > 0 && (
        <FigurePair label={t('land.finds')} value={foundWord(p.found_waiting, goodName)} data-testid="land-finds-waiting" />
      )}
      {far && terms && (
        <FigurePair
          label={t('land.passage')}
          value={[regionWord(locale, p.region, v.regions), terms.via ? portNameOf(ports, terms.via) : ''].filter(Boolean).join(' · ')}
          data-testid="land-far-line"
        />
      )}
      <Hairline />
      {/* 0458: Repeat, the party goes out again by itself (on) or comes home after the trip under way (off) */}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <span className="text-t-label text-ink-muted">{t('land.repeat')}</span>
        <span className="w-40" data-testid="land-repeat" data-on={p.repeat ? 'true' : 'false'}>
          <Segmented<'on' | 'off'>
            segments={[
              { id: 'on', label: t('land.on') },
              { id: 'off', label: t('land.off') },
            ]}
            value={p.repeat ? 'on' : 'off'}
            onChange={(next) => {
              if ((next === 'on') !== p.repeat) press('repeat', () => cmdLandRepeat(next === 'on'))
            }}
            label={t('land.repeat')}
            columns={2}
          />
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="primary" size="lg" busy={busy === 'collect'} disabled={busy !== null || nothingWaits} onClick={() => press('collect', () => cmdLandCollect())} data-testid="land-collect">
          {t('land.collect')}
        </Button>
        <Button variant="secondary" size="lg" busy={busy === 'home'} disabled={busy !== null || !out || pr.state === 'returning'} onClick={() => press('home', () => cmdLandHome())} data-testid="land-home">
          {t('land.home')}
        </Button>
      </div>
      {/* the slot a refusal or a find is said in: always there, so what it says never moves what is under it */}
      <div className="min-h-7" data-testid="land-refusal-slot">
        {refusal ? (
          <Note tone="danger" code={refusal.code} figures={refusal.figures}>
            {refusal.sentence}
          </Note>
        ) : found ? (
          <Note tone="success" data-testid="land-found">
            {t('land.found', { list: foundWord(found, goodName) })}
          </Note>
        ) : back ? (
          <Note tone="neutral" data-testid="land-back">
            {t('land.back', { list: foundWord(back, goodName) })}
          </Note>
        ) : null}
      </div>
    </section>
  )

  const stored = Object.entries(v.stored).filter(([, n]) => n > 0)
  const goods = useWorld((s) => s.goodByCode)
  const store = (
    <section className="min-w-0" aria-label={t('land.stored')} data-testid="land-stored">
      <div className="flex items-baseline justify-between gap-2">
        <GroupHeading>{t('land.stored')}</GroupHeading>
        <span className="text-t-caption text-ink-faint">{v.home.name}</span>
      </div>
      <Hairline />
      {stored.length === 0 ? (
        <p className="py-3 text-t-body text-ink-muted">{t('city.cargoEmpty')}</p>
      ) : (
        stored.map(([code, n], i) => (
          <Row
            key={code}
            mark={<Crate code={code} category={goods[code]?.category ?? ''} size="sm" />}
            label={goodName(code)}
            value={<span className="tabular-nums">{formatInt(n)}</span>}
            hairline={i < stored.length - 1}
          />
        ))
      )}
    </section>
  )

  const kit = (
    <div className="flex min-w-0 flex-col gap-5">
      <section className="min-w-0" aria-label={t('land.tools')} data-testid="land-tools">
        <div className="flex items-baseline justify-between gap-2">
          <GroupHeading>{t('land.tools')}</GroupHeading>
          <FigurePair label={t('land.purse')} value={formatDucats(v.purse)} align="end" data-testid="land-purse" />
        </div>
        <Hairline />
        {v.tools.map((tool) => (
          <Row
            key={tool.code}
            label={t('land.faster', { n: tool.speed_pct })}
            end
            value={
              tool.owned ? (
                <span className="text-t-label text-success">{t('land.owned')}</span>
              ) : (
                <Button variant="secondary" busy={busy === 'tool'} disabled={busy !== null} onClick={() => press('tool', () => cmdLandTool(tool.code))} data-testid={`land-tool-${tool.code}`}>
                  {`${t('land.buy')} ${formatDucats(tool.price)}`}
                </Button>
              )
            }
          />
        ))}
        {/* 0458: the mules: what a trip carries now, and the next mule for coin (the last bought, "All bought") */}
        <Row
          label={t('land.mules')}
          end
          hairline={false}
          data-testid="land-mules"
          value={
            v.packs.next ? (
              <Button variant="secondary" busy={busy === 'pack'} disabled={busy !== null} onClick={() => press('pack', () => cmdLandPack())} data-testid="land-mule-buy">
                {`${t('land.buy')} ${formatDucats(v.packs.next.price)}`}
              </Button>
            ) : (
              <span className="text-t-label text-success">{t('land.full')}</span>
            )
          }
        >
          <span className="block text-t-caption tabular-nums text-ink-faint" data-testid="land-packs-now">
            {v.packs.next ? t('land.packsTo', { a: formatInt(v.packs.now), b: formatInt(v.packs.next.packs) }) : t('land.packsN', { n: formatInt(v.packs.now) })}
          </span>
        </Row>
      </section>
      <section className="min-w-0" aria-label={t('land.here')} data-testid="land-here">
        <div className="flex items-baseline justify-between gap-2">
          <GroupHeading>{t('land.here')}</GroupHeading>
          <span className="text-t-caption text-ink-faint">{regionWord(locale, v.site.region, v.regions)}</span>
        </div>
        <Hairline />
        {v.site.parties.filter((x) => !x.mine).length === 0 ? (
          <p className="py-3 text-t-body text-ink-muted">{t('land.nobody')}</p>
        ) : (
          v.site.parties
            .filter((x) => !x.mine)
            .map((x, i, all) => <Row key={x.company} label={x.company} value={phaseWord(locale, x.phase)} hairline={i < all.length - 1} />)
        )}
      </section>
    </div>
  )

  return (
    <div
      className="grid min-w-0 grid-cols-1 gap-y-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-x-8"
      data-testid="land-party-face"
    >
      <div className="-mx-gutter min-w-0 lg:mx-0">
        {place}
        {desk}
      </div>
      <div className="min-w-0 lg:border-l lg:border-hairline lg:pl-8">{store}</div>
      <div className="min-w-0 lg:border-l lg:border-hairline lg:pl-8">{kit}</div>
    </div>
  )
}
