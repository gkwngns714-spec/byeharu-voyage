import type { ReactNode } from 'react'
import { PLAY_PATH, SIGN_IN_PATH } from '../../app/frontDoor'
import { GameTitle } from '../../app/GameTitle'
import { Button, Hairline } from '../../components/ui'
import { useT } from '../../lib/i18n'

// THE FRONT PAGE (2026-12-24, owner: "there is no website for the game"). What a signed-out visitor meets at the game's address: what
// the game is, three real screens of it, one brass Play and a Sign in. It reads nothing from the world and nothing from the router, so
// the first script can draw it before the game is fetched (main.tsx) and the route table can draw the same page for a visitor who
// comes back to the root (App.tsx `FrontGate`); the host hands it `go`, its one way out.
//
// THE PICTURES are real screens of the local world (tests/frontShots.take.ts plays that world and takes them, from a build with no cloud): no player's
// company, no email. Each has a phone cut and a wide cut; the browser fetches the one its width asks for.

const SHOTS = `${import.meta.env.BASE_URL}front/`

type Shot = 'hq' | 'trade' | 'map'
/** Each cut's height in the file (a wide cut is 1,680 wide, a phone cut 780): tests/frontShots.take.ts. */
const WIDE_HEIGHT: Record<Shot, number> = { hq: 810, trade: 1050, map: 1050 }
const PHONE_HEIGHT: Record<Shot, number> = { hq: 1200, trade: 1200, map: 1200 }

/** One screen of the game, in a brass edge. The box keeps its shape before the picture lands (width and height are the files' own). */
function Screen({ shot, alt, first = false }: { shot: Shot; alt: string; first?: boolean }) {
  return (
    <picture className="block min-w-0" data-testid={`front-shot-${shot}`}>
      <source media="(min-width: 1024px)" srcSet={`${SHOTS}${shot}-wide.webp`} width={1680} height={WIDE_HEIGHT[shot]} />
      <img
        src={`${SHOTS}${shot}-phone.webp`}
        width={780}
        height={PHONE_HEIGHT[shot]}
        alt={alt}
        loading={first ? 'eager' : 'lazy'}
        fetchPriority={first ? 'high' : 'auto'}
        decoding="async"
        className="mx-auto block h-auto w-full max-w-sm rounded-sheet shadow-raise ring-1 ring-plate-edge lg:max-w-none"
      />
    </picture>
  )
}

/** A picture and its few words, side by side on a wide glass (the picture takes the larger share), stacked on a phone. */
function Part({ title, body, picture, flip = false }: { title: string; body: string; picture: ReactNode; flip?: boolean }) {
  return (
    <section className="grid items-center gap-6 lg:grid-cols-12 lg:gap-12">
      <div className={`min-w-0 lg:col-span-4 ${flip ? 'lg:order-2' : ''}`}>
        <h2 className="font-name text-t-figure font-bold break-words text-ink lg:text-t-hero">{title}</h2>
        <p className="mt-3 text-t-body text-ink-muted lg:text-t-title lg:font-normal">{body}</p>
      </div>
      <div className="min-w-0 lg:col-span-8">{picture}</div>
    </section>
  )
}

function Fact({ title, body }: { title: string; body: string }) {
  return (
    <div className="min-w-0">
      <h3 className="font-name text-t-title font-bold text-accent">{title}</h3>
      <p className="mt-1 text-t-body text-ink-muted">{body}</p>
    </div>
  )
}

export function FrontPage({ go }: { go: (to: string) => void }) {
  const t = useT()
  const presses = (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="primary" size="lg" className="min-w-40" onClick={() => go(PLAY_PATH)} data-testid="front-play">
        {t('front.play')}
      </Button>
      <Button variant="secondary" size="lg" onClick={() => go(SIGN_IN_PATH)} data-testid="front-signin">
        {t('shell.signIn')}
      </Button>
    </div>
  )
  return (
    <div className="bv-sea min-h-[100dvh] text-ink" data-testid="front">
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-4 py-8 lg:gap-24 lg:px-12 lg:py-16">
        <section className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 lg:col-span-5">
            <GameTitle />
            <p className="mt-4 text-t-title font-normal text-ink">{t('front.lead')}</p>
            <div className="mt-6">{presses}</div>
            <p className="mt-4 text-t-label text-ink-muted">{t('front.where')}</p>
          </div>
          <div className="min-w-0 lg:col-span-7">
            <Screen shot="hq" alt={t('front.startPicture')} first />
          </div>
        </section>

        <Part title={t('front.tradeTitle')} body={t('front.tradeBody')} picture={<Screen shot="trade" alt={t('front.tradePicture')} />} flip />
        <Part title={t('front.mapTitle')} body={t('front.mapBody')} picture={<Screen shot="map" alt={t('front.mapPicture')} />} />

        <div className="flex flex-col gap-8 lg:gap-12">
          <Hairline />
          <section className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-12">
            <Fact title={t('front.startTitle')} body={t('front.startBody')} />
            <Fact title={t('front.questsTitle')} body={t('front.questsBody')} />
            <Fact title={t('front.weekTitle')} body={t('front.weekBody')} />
            <Fact title={t('front.openTitle')} body={t('front.openBody')} />
          </section>
          <Hairline />
        </div>

        <section className="flex flex-col items-center gap-6 pb-8 text-center">
          <h2 className="font-name text-t-figure font-bold text-ink lg:text-t-hero">{t('front.endTitle')}</h2>
          {presses}
        </section>
      </main>
    </div>
  )
}
