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
- **The pictures** (`public/front/`, taken by `tests/frontShots.take.ts`, run with `playwright.front-shots.config.ts`): real screens
  of a LOCAL build's own world (one ship, "Gaivota"; no account, no other player's company, no email). The world is played first with
  the specs' own helpers: from each harbour one unit of the cheaper goods is bought to read what the harbours on her chips pay, the
  cargo that pays best is carried there and sold, and she trades on until HQ's week has earnings to show; then a second cargo is sent,
  so HQ and the Map show the ship under way. One played world gives both cuts, taken out of the game's night. No figure is written
  into the page. Six WebP cuts (a wide and a phone cut per screen; the browser fetches
  one per screen) and the share JPEG. A cloud build is skipped.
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
| Open the map: start with part of the map. Open the next square with coins. | 0570/0573: `map_squares_on` lit on production, 15 of 288 squares open to all; 0591 (live 2026-12-24): a closed square that touches her open map is pressed on the Map and opened for coin (`features/map/SquareTray.tsx`, `cmd.open_square`; first price 50,000). The tray is not on the launch list's hidden parts |

Left out on purpose: weekly price changes, other players and
rankings (hidden), any count of players, any review, any contact.

## Decided by default (the owner may reverse any)
- Play opens Create account even on a browser someone signed in on before; Sign in is the other press.
- Signing out still lands on `/auth` (the sign-in paper), not on the front page.
- No "free" claim and no Report a problem on the front page (it is one press away, on `/auth`).
- The page is English, like the game today.

## Checks
See the pull request: tsc, eslint, build, `tests/front.page.spec.ts` at 390 and 1440, and the sign-in, shell, first-load and launch
specs.

## 2026-12-24, after the owner's look (approved, two changes)
- origin/main merged (the one fleet line #1035, squares for coins 0591); every picture retaken on that build.
- HQ no longer looks empty: the pictures are taken after played trades, with the ship at sea and the week's real earnings on HQ.
  "No news" stays: the week's news is the server's own line, and the local world has none to give.
- The margins of a new company are thin (a whole hold moves the price against her), so the camera trades until the week is up, and
  fails rather than take a week that lost money. Retaken 2026-12-27: the ship at sea, +123 earned, and the phone cut of HQ reaches it.
- "Five screens" gave way to "Open the map".
