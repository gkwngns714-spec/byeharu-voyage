import { useState } from 'react'
import { Bar, Button, Countdown, Crate, DeskBlock, Empty, Figure, FigurePair, Hairline, JETTY_CARD_CLASS, Note, PageSplit, Plate, Row, Segmented } from '../../components/ui'
import { formatDucats, formatInt } from '../../lib/format'
import { properName, useLocale, useT } from '../../lib/i18n'
import { cmdLandCollect, cmdLandHome, cmdLandPack, cmdLandRepeat, cmdLandTool, type LandDone, type LandView, type Refusal } from '../../lib/rpc'
import { useShellState } from '../../app/shellState'
import { portNameOf, useWorld } from '../../live/worldStore'
import { askNeeds } from '../../live/useNeeds'
import { foundWord, phaseWord, regionWord, siteWord } from './landWords'
import { LandSite } from './LandSite'

type Lit = Extract<LandView, { company: true }>

// THE PARTY FACE (docs/design/land-2026-11.md 6.7): where the party is and what it is doing, what has come home and Collect, Call
// home; beside it the home Storage of the skill's goods, the tools, and who else is on that land. Every figure is `world.land`'s.
// 0458: Repeat (On / Off, the party goes again by itself), the mules (the next one bought from the Tools card), and the rare finds:
// what a Collect found is said in the slot that is always there under the buttons, so nothing below it moves.
// 0461: a MAKE job (the smith) works at home: the card says the home city, "Making", and how many of the units it was sent for are
// made; what a Collect gave back of a make's inputs is said in the same slot.
// 2026-11-23 (the visual overhaul's slice 10): the card opens on a drawing of the site (./LandSite.tsx), the party on its road as far
// along as the trip bar under it; the Storage lists each good by its mark.

/** A good's name in the reader's language: the catalogue's (the snapshot's English, names/goods.ts in Korean), else the code. */
/** The tools' Buy presses: one width, so the column of them is one edge whatever each price reads. */
const BUY_CLASS = 'w-40'

function useGoodName(): (code: string | null) => string {
  const goods = useWorld((s) => s.goodByCode)
  return (code) => (code ? properName('good', code, goods[code]?.name ?? code) : '')
}

export function PartyFace({ v }: { v: Lit }) {
  const t = useT()
  const locale = useLocale()
  const { nowMs } = useShellState()
  const goodName = useGoodName()
  const refresh = useWorld((s) => s.refresh)
  const ports = useWorld((s) => s.portByCode)
  const goods = useWorld((s) => s.goodByCode)
  const [busy, setBusy] = useState<'collect' | 'home' | 'tool' | 'pack' | 'repeat' | null>(null)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  // what the last Collect found (0458), said in the refusal's slot
  const [found, setFound] = useState<Record<string, number> | null>(null)
  // 0461: what the last Collect gave back of a make job's inputs
  const [back, setBack] = useState<Record<string, number> | null>(null)
  const p = v.party
  const pr = p.progress
  const terms = p.terms
  const out = p.action !== null && terms !== null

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
        // the party's press may have mended what needed her (a collect, a haul stored): the badges' read is asked again
        askNeeds()
        const got = r.value.found
        if (got && Object.keys(got).length > 0) setFound(got)
        const gave = r.value.given_back
        if (gave && Object.keys(gave).length > 0) setBack(gave)
        await refresh()
      }
      else if (r.refusal) setRefusal(r.refusal)
      setBusy(null)
    })()
  }

  // where it stands in this trip, as a fill of the served figures (`u` of `trip`); called home or at home, none
  const fill = out && pr.state === 'out' && pr.u !== undefined && pr.trip ? (pr.u / pr.trip) * 100 : out ? 100 : 0
  const homeAt = pr.state === 'returning' ? pr.home_at : pr.next_home_at
  // nothing has come home to collect: Collect is not lit for nothing (the review of 2026-11-30: it stood lit at "To collect 0")
  // (only with no job: a job's Collect may also end it, book its experience or give a make's inputs back)
  const nothingWaits = p.action === null && pr.new + p.waiting === 0 && p.xp_due === 0 && Object.keys(p.found_waiting).length === 0
  const make = !!terms?.take   // 0461: a make job, at home
  const site = make ? v.home.name : siteWord(locale, p.region ?? v.home.region, terms?.skill === 'woodcutting' ? 'woods' : 'mines', v.regions)

  const waits = pr.new + p.waiting
  // something has come home to collect: the goods, the finds, or experience due
  const toCollect = waits > 0 || p.xp_due > 0 || Object.keys(p.found_waiting).length > 0
  const main = (
    <section className={JETTY_CARD_CLASS} data-card="" data-testid="land-party">
      {/* THE PICTURE: the site, the party on its road, and two plates: where it is, and what it is doing */}
      <LandSite at={fill} out={out} far={out && terms !== null && !terms.home} make={make}>
        <span className="absolute top-2 left-2 flex max-w-[55%]">
          <Plate label={t('land.party')} name>
            {site}
          </Plate>
        </span>
        <span className="absolute top-2 right-2 flex max-w-[42%]">
          <Plate label={out ? goodName(p.good) : undefined}>
            <span data-testid="land-phase" data-phase={pr.phase}>
              {pr.stopped ? t('land.stopped') : phaseWord(locale, pr.phase, make)}
            </span>
          </Plate>
        </span>
      </LandSite>
      <div className="flex min-w-0 flex-col gap-3 p-3 lg:p-4">
        <Bar pct={fill} size="tall" label={t('land.trip')} tone="accent" />
        {/* THE THREE FIGURES: what it carries, when it is home, what waits to be collected */}
        <div className="grid min-w-0 grid-cols-3 gap-3">
          <FigurePair
            label={make ? t('land.made') : t('land.packs')}
            value={
              <span data-testid="land-packs">
                {terms ? (make ? `${formatInt(pr.turns)} / ${formatInt(terms.last ?? 0)}` : `${formatInt(pr.in_packs)} / ${formatInt(terms.p)}`) : '0'}
              </span>
            }
          />
          <FigurePair
            label={t('land.homeIn')}
            value={homeAt && out ? <Countdown untilMs={Date.parse(homeAt)} nowMs={nowMs} className="tabular-nums" /> : <span className="text-ink-muted">{t('land.idle')}</span>}
          />
          <FigurePair label={t('land.toBook')} value={<span data-testid="land-to-book-n">{formatInt(waits)}</span>} tone={waits > 0 ? 'accent' : 'ink'} />
        </div>
        {/* what waits, by name: the good and the rare finds (the line's room is held, so a Collect moves nothing) */}
        <p className="min-h-5 text-t-caption break-words tabular-nums text-ink-muted" data-testid="land-to-book">
          {[waits > 0 ? `${formatInt(waits)} ${goodName(p.good ?? p.waiting_good)}` : '', foundWord(p.found_waiting, goodName)].filter(Boolean).join(' · ')}
        </p>
        <Hairline />
        <div className="flex min-h-11 min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <span className="text-t-label font-semibold text-ink-muted">{t('land.repeat')}</span>
          <span data-testid="land-repeat" data-on={p.repeat ? 'true' : 'false'}>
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
        <div className="grid grid-cols-2 gap-2">
          {/* THE BRASS CALL ONLY WHEN SOMETHING HAS COME HOME (2026-12-06, phone review 17: it stood brass at "To collect 0" and a press
              showed nothing): with nothing to collect it is an outline press that says "Nothing yet" (still pressable while a job may
              need it, the rule above) */}
          <Button
            variant={toCollect ? 'primary' : 'secondary'}
            size="lg"
            busy={busy === 'collect'}
            disabled={busy !== null || nothingWaits}
            onClick={() => press('collect', () => cmdLandCollect())}
            data-testid="land-collect"
            data-variant={toCollect ? 'primary' : 'secondary'}
          >
            {toCollect ? t('land.collect') : t('land.nothingYet')}
          </Button>
          <Button variant="secondary" size="lg" busy={busy === 'home'} disabled={busy !== null || !out || pr.state === 'returning'} onClick={() => press('home', () => cmdLandHome())} data-testid="land-home">
            {t('land.home')}
          </Button>
        </div>
        <div className="min-h-6" data-testid="land-refusal-slot">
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
        {out && terms && !terms.home && (
          <p className="text-t-caption break-words text-ink-faint" data-testid="land-far-line">
            {`${t('land.far')} · ${regionWord(locale, p.region, v.regions)} · ${t('land.passage')} ${(terms.via ? portNameOf(ports, terms.via) : '')}`}
          </p>
        )}
      </div>
    </section>
  )

  const stored = Object.entries(v.stored).filter(([, n]) => n > 0)
  const side = (
    <>
      <DeskBlock icon="crate" title={t('land.stored')} data-testid="land-stored">
        {stored.length === 0 ? (
          <Empty bare>{t('city.cargoEmpty')}</Empty>
        ) : (
          stored.map(([code, n], i) => (
            <Row
              key={code}
              mark={<Crate code={code} category={goods[code]?.category ?? ''} size="sm" />}
              label={goodName(code)}
              value={<span className="font-semibold tabular-nums">{formatInt(n)}</span>}
              hairline={i < stored.length - 1}
            />
          ))
        )}
        <p className="mt-1 text-t-caption text-ink-faint">{`${v.home.name} · ${t('land.awayHours', { n: v.away_hours })}`}</p>
      </DeskBlock>
      <DeskBlock icon="pick" title={t('land.tools')} aside={<span data-testid="land-purse"><span className="sr-only">{`${t('land.purse')} `}</span><Figure value={formatDucats(v.purse)} /></span>} data-testid="land-tools">
        {v.tools.map((tool) => (
          <Row
            key={tool.code}
            label={t('land.faster', { n: tool.speed_pct })}
            end
            hairline
            className="py-4!"
            value={
              tool.owned ? (
                <span className="text-t-label font-semibold text-accent">{t('land.owned')}</span>
              ) : (
                <Button variant="secondary" busy={busy === 'tool'} disabled={busy !== null} onClick={() => press('tool', () => cmdLandTool(tool.code))} className={BUY_CLASS} data-testid={`land-tool-${tool.code}`}>
                  {`${t('land.buy')} ${formatDucats(tool.price)}`}
                </Button>
              )
            }
          />
        ))}
        <Row
          label={t('land.mules')}
          end
          hairline={false}
          className="py-4!"
          data-testid="land-mules"
          value={
            v.packs.next ? (
              <Button variant="secondary" busy={busy === 'pack'} disabled={busy !== null} onClick={() => press('pack', () => cmdLandPack())} className={BUY_CLASS} data-testid="land-mule-buy">
                {`${t('land.buy')} ${formatDucats(v.packs.next.price)}`}
              </Button>
            ) : (
              <span className="text-t-label font-semibold text-accent">{t('land.full')}</span>
            )
          }
        >
          <span className="block text-t-caption tabular-nums text-ink-faint" data-testid="land-packs-now">
            {v.packs.next
              ? t('land.packsTo', { a: formatInt(v.packs.now), b: formatInt(v.packs.next.packs) })
              : t('land.packsN', { n: formatInt(v.packs.now) })}
          </span>
        </Row>
      </DeskBlock>
      <DeskBlock icon="crew" title={`${t('land.here')} · ${regionWord(locale, v.site.region, v.regions)}`} data-testid="land-here">
        {v.site.parties.filter((x) => !x.mine).length === 0 ? (
          <Empty bare>{t('land.nobody')}</Empty>
        ) : (
          v.site.parties
            .filter((x) => !x.mine)
            .map((x, i, all) => <Row key={x.company} label={x.company} value={phaseWord(locale, x.phase)} hairline={i < all.length - 1} />)
        )}
      </DeskBlock>
    </>
  )

  return <PageSplit main={main} side={side} data-testid="land-party-face" />
}
