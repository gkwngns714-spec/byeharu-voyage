import { useState } from 'react'
import { Figure, Row, Tray, type TrayDetent } from '../components/ui'
import { formatDucats, formatInt } from '../lib/format'
import { useT } from '../lib/i18n'

// "OWED 631", EXPLAINED (the play-test of 2026-12-27: the figure stood in the top bar and nothing said what it was). The figure is the
// server's (`world.player().owed`, 0241: the sum of what her company owes the cities, public.port_fee_debts): a dock fee she could not
// pay when she made a harbour (0237) and the supplies of a sail bought on credit (0241). It is paid by her next sales, before the coin
// reaches her (public.port_fee_collect: this harbour's debt first, then the oldest, up to the sale's net), and by her capital's gift.
// Only the sum is served, so the tray names no city. A press opens the tray; nothing in it acts.

export function OwedPress({ owed }: { owed: number }) {
  const t = useT()
  const [detent, setDetent] = useState<TrayDetent>('closed')
  const says = (words: string) => <span className="text-right text-t-label text-ink-muted">{words}</span>
  return (
    <>
      <button type="button" data-testid="owed" data-owed={owed} aria-haspopup="dialog" onClick={() => setDetent('half')} className="flex h-[var(--bar-row)] shrink-0 items-center px-1 text-t-caption text-warning underline decoration-dotted underline-offset-4">
        {t('shell.owed')} {formatInt(owed)}
      </button>
      <Tray mode="over" detent={detent} onDetentChange={setDetent} title={t('shell.owed')} data-testid="owed-tray">
        <div className="flex min-w-0 flex-col pb-3">
          <Row label={t('shell.owed')} value={<Figure value={formatDucats(owed)} tone="warning" />} data-testid="owed-sum" />
          <Row label={t('shell.owedTo')} value={says(t('shell.owedToSays'))} data-testid="owed-to" />
          <Row label={t('shell.owedFor')} value={says(t('shell.owedForSays'))} data-testid="owed-for" />
          <Row label={t('shell.owedPaid')} value={says(t('shell.owedPaidSays'))} hairline={false} data-testid="owed-paid" />
        </div>
      </Tray>
    </>
  )
}
