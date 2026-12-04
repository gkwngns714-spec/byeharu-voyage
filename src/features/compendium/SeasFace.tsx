import { Fragment, useMemo, type ReactNode } from 'react'
import { DeskRows, FigurePair, PaperFold, Row, seaName, seaWallAsks } from '../../components/ui'
import { formatInt } from '../../lib/format'
import { useLocale, useT } from '../../lib/i18n'
import { fold, foldedMatch } from '../../lib/text'
import { useShutSeas } from '../../live/useFleetNav'
import { useSeaRows } from '../../live/useSeas'
import { useWorld } from '../../live/worldStore'
import { NoAnswer } from './NoAnswer'
import { usePaperOpen } from './paperOpen'

// THE SEAS — every sea by name, with its harbours (world.sea_conditions' zones). The owner switched the sea limits off on
// 2026-11-23 ("remove sea limits entirely"; docs/design/hq-command-2026-11-23.md): every sea is open to every fleet, so the face
// draws no title, no waves and no closed list. 0514: while the seas bite again, each sea says what it asks, and a sea closed to the first
// fleet says what she is short of (the server's figures; nothing is compared here). 0541: a sea beyond the boundary says "Closed for now".

export function SeasFace({ query, search }: { query: string; search: ReactNode }) {
  const t = useT()
  const locale = useLocale()
  const seas = useSeaRows()
  const shut = useShutSeas()
  const firstFleet = useWorld((s) => s.fleets[0]?.id ?? null)
  const walls = shut.of(firstFleet)

  const rows = useMemo(() => {
    const needle = fold(query.trim())
    return seas.rows.filter((r) => foldedMatch(needle, r.zone.name, seaName(locale, { zoneName: r.zone.name }), r.zone.code))
  }, [seas.rows, query, locale])

  const paper = usePaperOpen()

  return (
    <DeskRows icon="waves" title={t('seas.seas')} count={formatInt(rows.length)} trailing={search} data-testid="seas-open">
      {rows.length === 0 ? (
        <NoAnswer />
      ) : (
        rows.map((r) => {
          const wall = walls[r.zone.code]
          const name = seaName(locale, { zoneName: r.zone.name })
          const closedWord = wall ? (wall.closedForNow ? t('seas.closedNow') : seaWallAsks(locale, wall)) : null
          return (
            <Fragment key={r.zone.code}>
              <Row
                label={name}
                value={
                  r.zone.harbours !== undefined ? (
                    <span className="whitespace-nowrap text-t-caption text-ink-muted">{t('seas.harbours', { n: formatInt(r.zone.harbours), count: r.zone.harbours })}</span>
                  ) : undefined
                }
                chevron
                folds={paper.isOpen(r.zone.code)}
                hairline={false}
                wholeName
                onClick={() => paper.press(r.zone.code)}
                data-testid="sea-row"
                data-sea={r.zone.code}
                data-open={shut.bite ? (wall ? 'no' : 'yes') : undefined}
              >
                {shut.bite && (
                  <span className="block text-t-caption text-ink-faint" data-testid="sea-row-asks">
                    {t('seas.asks', { level: formatInt(r.zone.title_min), waves: formatInt(r.zone.wave_min) })}
                  </span>
                )}
                {wall && (
                  <span className="block text-t-caption text-ink-muted" data-testid="sea-row-why">
                    {wall.closedForNow ? closedWord : `${t('seas.closed')} ${closedWord}`}
                  </span>
                )}
              </Row>
              {paper.isOpen(r.zone.code) && (
                <PaperFold name={name} onClose={paper.close} data-testid="sea-tray">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                    {r.zone.harbours !== undefined && <FigurePair label={t('logbook.harbours')} value={formatInt(r.zone.harbours)} size="figure" />}
                    {shut.bite && <FigurePair label={t('codes.lab_level')} value={formatInt(r.zone.title_min)} size="figure" />}
                    {shut.bite && <FigurePair label={t('desk.waveResistance')} value={formatInt(r.zone.wave_min)} size="figure" />}
                    {wall && <FigurePair label={t('seas.closed')} value={closedWord} tone="warning" />}
                  </div>
                </PaperFold>
              )}
            </Fragment>
          )
        })
      )}
    </DeskRows>
  )
}
