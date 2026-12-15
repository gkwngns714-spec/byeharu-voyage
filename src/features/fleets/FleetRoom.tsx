import { useEffect, useState, type ReactNode } from 'react'
import { Bar, Button, FoldArea, Icon, JETTY_CARD_CLASS, Note } from '../../components/ui'
import { formatDucats, formatInt, formatOfTotal } from '../../lib/format'
import type { RoomLadder } from '../../lib/rpc'
import { lockedSteps, roomStepWord, useBuyRoom, useHouseRoomRead } from '../../live/houseRoom'
import { useT } from '../../lib/i18n'
import { shown } from '../../app/launchList'

// THE ROOM A COMPANY HAS, AND HOW MORE OPENS (0354, docs/FLEETS_AND_SLOTS.md section 2.2; owner row 180: "unlock slots by purchasing with gold, and some with levels").
// Every row is the server's (`world.house_room`): how many fleets and how many ships a fleet, and each step: a level of a track, or a price, open or locked.
// WHILE FLEET ROOM IS NOT LIT (`on` false) the card says so in plain words and draws NO button: a press would only be refused. Lit, the one price a press would buy carries Buy,
// and only when the purse covers it. Nothing here decides a price, a level or whether she can pay. The read, the press and the step's words are houseRoom.ts's, shared with
// the fleet's locked tiles and the New fleet page (F5).
//
// TWO LINES A KIND, NOT THE LADDER (2026-11-22 second play-test: the card was a list of every rung, "Trading level 1 / 3", "Trading level 1 / 6",
// "Price 60,000", "Price 1,000,000", and read as raw data). Each kind is what she has against what she may have and the most there is ("1 / 2 · max 6"), then
// the NEXT place only: the level that opens it or the price that buys it (`lockedSteps`, the same reading the locked tiles and New fleet use), with Buy on the price.
//
// TWO BARS (2026-11-23, the visual overhaul's slice 5: "Room is two bars (fleets, ships each) with the next step's target on the bar"). Each kind is
// its mark, its word, a bar of one segment a place up to the most there is (lit: the places she has), and "used / have"; under it the next step as
// marks: [levels] the level that opens it, [coin] the price. "Next:", "or", "max 6" and "Price" left the glass; the bar's name says the most.

// THE ROOM CARD (renewal 2026-12-03, b-port.md desktop Fleets: "Room" stands beside her fleets as one more card). No `Card` box: the same
// frame as a fleet's card, the word in the name face, the two bars, then the New fleet press (`children`, NewFleet.tsx) at its foot.
// ONE SHAPE, FROM THE FIRST FRAME (the owner's law: nothing on a page moves by itself): while `world.house_room` is asked the card stands
// with its title, its two bars empty and each kind's two lines held; the answer fills them in place. Dark, the word "Not open yet" stands
// on the title's line, so dark and lit are the same height.
export function FleetRoom({ children }: { children?: ReactNode }) {
  // THE LAUNCH LIST FIRST (B1): the room card and its read are `room`. Hidden, only the New fleet door stands (B8 moves it) and nothing is read.
  if (!shown('room')) {
    return children === undefined ? null : (
      <FoldArea name="fleet-room" className={JETTY_CARD_CLASS}>
        <section className="flex min-w-0 flex-col p-3 lg:p-4" data-testid="fleet-room">
          {children}
        </section>
      </FoldArea>
    )
  }
  return <RoomCard>{children}</RoomCard>
}

function RoomCard({ children }: { children?: ReactNode }) {
  const t = useT()
  const { view, loading } = useHouseRoomRead()
  const room = view?.company ? view : null
  if (!room && !loading) return null
  return (
    <FoldArea name="fleet-room" className={JETTY_CARD_CLASS}>
      <section className="flex min-w-0 flex-col gap-1 p-3 lg:p-4" aria-label={t('fleets.room')} data-testid="fleet-room">
        <div className="flex min-h-8 flex-wrap items-baseline justify-between gap-x-3">
          <h2 className="font-name text-t-title font-bold text-ink">{t('fleets.room')}</h2>
          {room && !room.on && (
            <span className="text-t-caption text-ink-muted" data-testid="fleet-room-dark">
              {t('fleets.roomNotOpen')}
            </span>
          )}
        </div>
        <Ladder kind="FLEET" mark={<Icon name="ship" size={18} />} label={t('fleets.roomFleets')} ladder={room?.fleets ?? null} on={room?.on ?? false} />
        <Ladder kind="SHIP" mark={<Icon name="hull" size={18} />} label={t('fleets.roomShips')} ladder={room?.ships ?? null} on={room?.on ?? false} />
        {children !== undefined && <div className="mt-3">{children}</div>}
      </section>
    </FoldArea>
  )
}

/** One kind: its mark, word and "used / have" over a bar of one step a place, then two held lines: the level that opens the next
 *  place, and its price with the one Buy. `ladder` null: the read is on its way, and the lines stand empty. */
function Ladder({ kind, mark, label, ladder, on }: { kind: 'FLEET' | 'SHIP'; mark: ReactNode; label: string; ladder: RoomLadder | null; on: boolean }) {
  const t = useT()
  const { busy, refusal, bought, buy } = useBuyRoom(kind)
  // TWO PRESSES SPEND THE MONEY (review 2026-12-06: one press took 10,000 with no word): the first arms the button ("Confirm"), the
  // second buys; left alone for 4 s it disarms. A buy that went through is said in words under the button for 4 s.
  const [armed, setArmed] = useState(false)
  const [quiet, setQuiet] = useState(0)
  useEffect(() => {
    if (!armed) return
    const id = window.setTimeout(() => setArmed(false), 4000)
    return () => window.clearTimeout(id)
  }, [armed])
  // the Bought line stands while `bought` is ahead of the count already let go quiet, for 4 s
  useEffect(() => {
    if (bought === 0) return
    const id = window.setTimeout(() => setQuiet(bought), 4000)
    return () => window.clearTimeout(id)
  }, [bought])
  const press = () => {
    if (!armed) {
      setArmed(true)
      return
    }
    setArmed(false)
    buy()
  }
  const { levels, prices } = ladder ? lockedSteps(ladder) : { levels: [], prices: [] }
  const level = levels[0]
  const price = prices[0]
  const levelWord = level && ladder ? roomStepWord(t, level, ladder.level) : null
  const have = ladder ? formatOfTotal(ladder.used, ladder.have) : ''

  return (
    <div className="mt-3" data-testid={`fleet-room-${kind.toLowerCase()}`}>
      <div className="flex flex-col gap-1.5" data-testid="fleet-room-have">
        <span className="flex min-h-6 items-center gap-1.5 text-ink-muted">
          {mark}
          <span className="text-t-label">{label}</span>
          <span className="ml-auto text-t-body font-semibold tabular-nums text-ink">{have}</span>
        </span>
        <Bar value={ladder?.have ?? 0} of={ladder?.top ?? 1} tone="accent" label={ladder ? `${label} ${have} · ${t('fleets.roomTop', { n: formatInt(ladder.top) })}` : label} />
      </div>
      <div className="mt-1 flex min-w-0 flex-col text-t-caption text-ink-muted" data-testid={level || price ? 'fleet-room-next' : undefined}>
        <span className="flex min-h-6 items-center gap-1.5 tabular-nums">
          {levelWord && (
            <>
              <Icon name="levelUp" size={16} className="shrink-0 text-accent" />
              <span className="min-w-0 break-words">{levelWord}</span>
            </>
          )}
        </span>
        {/* THE PRICE IS THE PRESS (b-port.mock.html desktop Room: "+ Ship 10,000"): one outline press with the word and the price when
            the purse covers it and room is lit; otherwise the same line, still, so lit and unlit are one height */}
        {price && on && price.next && price.can_pay ? (
          <Button
            variant={armed ? 'primary' : 'secondary'}
            busy={busy}
            onClick={press}
            className="w-full gap-2.5 text-t-body"
            aria-label={`${t(armed ? 'fleets.roomConfirm' : 'fleets.roomBuy')} ${label}`}
            data-testid="fleet-room-buy"
            data-armed={armed}
          >
            <Icon name="plus" size={18} className="shrink-0" />
            <span className="whitespace-nowrap font-semibold">{armed ? t('fleets.roomConfirm') : `${t('fleets.roomBuy')} ${label}`}</span>
            <span className="ml-auto tabular-nums" title={roomStepWord(t, price)}>
              {formatDucats(price.price)}
            </span>
          </Button>
        ) : (
          <span className="flex min-h-11 items-center gap-3">
            {price && (
              <span className="tabular-nums" title={roomStepWord(t, price)}>
                {formatDucats(price.price)}
              </span>
            )}
          </span>
        )}
      </div>
      {bought > quiet && !refusal && (
        <Note tone="success" data-testid="fleet-room-bought">
          {t('fleets.roomBought', { what: label })}
        </Note>
      )}
      {refusal && (
        <Note tone="danger" code={refusal.code} figures={refusal.figures}>
          {refusal.sentence}
        </Note>
      )}
    </div>
  )
}
