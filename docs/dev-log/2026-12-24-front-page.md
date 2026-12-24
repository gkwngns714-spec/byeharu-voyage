# 2026-12-24: the front page (client only, no migration)

The owner: "there is no website for the game". A signed-out visitor to the game's address landed on `/auth` and saw the name, Create
account, Sign in and Report a problem: no picture, nothing that says what the game is.

## What was built
- **The front page** (`src/features/front/FrontPage.tsx`). A signed-out visitor at the root address reads what the game is, sees three
  real screens (HQ, Trade, Map), and has one brass **Play** (opens Create account) and a **Sign in**. Both presses stand at the top
  and again at the foot. The game's own ground (`bv-sea`), fonts, brass button and hairline; nothing new in the kit.
- **Signed-in players never see it.** The root route (`App.tsx` `FrontGate`) asks the auth store's one gate field: while the store has
  not answered the boot placeholder stands, a signed-in player is sent to HQ, a signed-out one gets the page.
- **The page does not wait for the game.** The first script is now small (fonts, styles, words, the kit, the front page); the game
  (`App.tsx`: route table, shell, HQ, Trade, Fleets) is one script behind it (`src/app/Root.tsx`). A browser nobody has signed in on
  (`src/app/frontDoor.ts`: no `bv:signed-in` mark and no kept Supabase session) is drawn the front page from the first script, and the
  game is fetched in the background. Any other browser asks for the game on the first line, as before.
- **`/auth?mode=signup` and `/auth?mode=signin`** are what the two presses open. A bare `/auth` still asks the browser's own mark.
  The name on the sign-in page is now the way back to the front page.
- **A pasted link looks right** (`index.html`): title "Byeharu Voyage: a trading game", a description, Open Graph and Twitter tags,
  and a 1200x630 picture (`public/front/share.jpg`). A route's tab title still ends with the name alone ("Trade · Byeharu Voyage"):
  the name is one constant now (`src/app/gameName.ts`).
- **The pictures** (`public/front/`, made by `scripts/front-shots.mjs`): real screens of a LOCAL build's own world (one ship,
  "Gaivota", at Lisbon; no account, no other player's company, no email). Six WebP cuts, 45 to 69 KB each (a wide and a phone cut per
  screen; the browser fetches one per screen), and the share JPEG. The script refuses a cloud build.
- Two small moves so the first script can ask without loading the Supabase client: `hasCloud` lives in `src/lib/cloud.ts`, and the
  specs' auth fixture reader in `src/store/authFixture.ts`. Same values, same readers.

## Every line of the page, and where it is true in the game
| The page says | Where it is true |
|---|---|
| A trading game. Buy goods where they are cheap, sail them to another port and sell them for more. | Trade's Buy and Sell lists with each good's price and its share of normal (`features/command`), HQ's Send (`app/SendBody.tsx`); `launchList.ts`: trade, map, fleets shown |
| Plays in your browser, on a phone or a computer. | The site itself; every spec measures 390 and 1440 |
| Start with one ship: name your company and pick a country. Its capital is your HQ. You get one ship and coin to trade with. | `dict/found.ts` (`nameQ`, `countryQ`, `more`: "1 ship · 40,000 coin · capital"), `features/found/FoundingMap.tsx` |
| Buy and sell: each port has its own prices. Fill your hold, then choose where to sell. | Trade's port chips and price rows, "Hold after 0 / 180" (the Trade picture) |
| Sail the map: send your fleet from port to port. The map shows where your ships are. | Send; the Map picture shows the ship at Lisbon |
| Quests show you what to do first. | The quest line in the top bar, "Quest 2/9 · Sail your first cargo · Show me" (`app/QuestBar.tsx`) |
| HQ shows what your fleets earned this week. | HQ's "This week", "Earned", "Last week" (`dict/week.ts`; the HQ picture) |
| Five screens: HQ, Trade, Cargo, Map and Fleets. | `app/launchList.ts`, the five shown screens |

Left out on purpose: weekly price changes (0572 is live dark until the owner lights `week_prices_enabled`), other players and
rankings (hidden), any count of players, any review, any contact.

## Decided by default (the owner may reverse any)
- Play opens Create account even on a browser someone signed in on before; Sign in is the other press.
- Signing out still lands on `/auth` (the sign-in paper), not on the front page.
- No "free" claim and no Report a problem on the front page (it is one press away, on `/auth`).
- The page is English, like the game today.

## Checks
See the pull request: tsc, eslint, build, `tests/front.page.spec.ts` at 390 and 1440, and the sign-in, shell, first-load and launch
specs.
