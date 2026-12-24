# 2026-12-24: an account can be deleted (migration 0593)

**Why.** The owner wants the game in the app stores. Apple asks that a player who can sign up can delete the account inside the app.

**State.** Built and checked on the local world only. NOT deployed. Three things go live, in this order:
1. the migration (`db push`, by `~/bin/bv-deploy.sh`);
2. the Edge Function: `npx supabase functions deploy delete-account` (the first Edge Function of this repo; **not** part of a db push);
3. the client (the merge).

Until step 2 the press answers "That did not work. Nothing was deleted. Try again." and nothing is deleted.

## The design in plain words

- **The press** is the last thing on Account (Profile), under Restart, and on the founding page for a signed-in player with no company yet. It is not next to Log out. It opens a page that says what is lost, says it cannot be undone, and asks for the company's name typed whole (the word `DELETE` when there is no company). "Delete forever" is dead until the words match, and takes one press only. No browser dialog.
- **The door** is `cmd.delete_account(p_confirm)`. It takes no id: the account is the session's (`auth.uid()`). Only a signed-in player can call it (not anon, not service_role).
- **One transaction** does all of the game's side: the company closes by the existing way a company closes (`public.company_retire`, from Restart, 0509), the names and reports are removed, and the account's id is marked deleted. A refusal undoes all of it.
- **The sign-in** (the row in `auth.users`: email, password, sessions) cannot be removed by a database function in line with Supabase's guidance. Supabase's documented way is `auth.admin.deleteUser()`, which needs the service key and must run on a server. So the client calls the **Edge Function `delete-account`**, which: reads who is calling from their own token; checks its service key works; calls the door **as the caller**; then removes the sign-in. The service key never reaches the client. It needs no hand-set secret: Supabase gives every Edge Function its URL and keys.
- **If the last step fails** (the game's side deleted, the sign-in still there), the player is told to press again; the second press sees "already deleted" at the door and goes on to remove the sign-in. `after-0593.sql` shows such an account as `sign_in_left`.
- **A second device** keeps a valid token until it runs out (an hour by default). The door wrote the account's id to `public.deleted_accounts`, so that session can found no company and send no report, and a second deletion is refused. Its other presses find no company.
- **The same email** can sign up again: it is a new sign-in with a new id and starts as any new player. The old company name is free again.

## What a deletion is held back by (each a plain sentence, nothing moves)

| When | Answer | Why |
| --- | --- | --- |
| a fleet is in a battle that is not over | E_IN_BATTLE (company_retire's) | the other side's battle would lose its opponent mid-fight; a battle ends in minutes |
| another company carries a contract she posted | E_CONTRACT_OUT | the carrier's deposit is tied to it. Contracts are switched off (`contracts_enabled` false), so this cannot happen today |
| her country has no harbour to take her coin | E_NO_HARBOUR | coin is never destroyed |
| a row is locked this instant | E_BUSY | try again |

Fleets at sea, Repeat jobs, open orders, requests, routes, shares, debts: none holds a deletion back. They are removed with the company (the voyage ends, the job stops, coin held for a request comes home first, a debt is paid from the purse).
The once-a-day rule of a **restart** does not hold a deletion back.

## The choice, table by table

| Where | What is personal | Choice | Why |
| --- | --- | --- | --- |
| `auth.users` and every `auth.*` row of the user (identities, sessions, refresh tokens, MFA) | email, password hash, sign-in | **hard delete**, by Supabase's admin call in the Edge Function | Supabase's own way; cascades inside `auth` |
| `public.players` | `auth_uid`, `company_name`, country | **anonymise**: `auth_uid` null, country null, name "Closed company xxxxxxxx", purse 0, `retired_at` set (company_retire) | 53 foreign keys and every money book point at this row; removing it would cut the ledgers |
| `public.company_retirements` | `auth_uid`, `company_name` of this and of every earlier restart | **anonymise**: `auth_uid` null, name = the closed row's | the receipt (coin paid to which city) is part of the books |
| `public.events` | the company's name in `FOUNDED`, `COMPANY_RENAMED`, `COMPANY_CLOSED` payloads | **strike the name keys** (`company`, `from`, `to`); the row stays | the book is append-only; one narrow exemption lets a closed company's three event kinds lose those keys and nothing else |
| `public.events`, other kinds | the names she gave her fleets and ships, inside her own events' payloads | **kept** (see open points) | they sit in most of her events; a rewrite of all of them is heavy and they name a fleet, not a person |
| `public.nation_race_weeks.champions` | her name beside her points in a settled week | **anonymise**: name = the closed row's; points stay | the week's result is shared history |
| `public.world_news` | her company's name inside the words of a news about her (a big sale, a gift, a pirate loss) | **anonymise**: the name becomes the closed row's; the news stays | the news is shared and append-only; one narrow exemption lets a closed company's news take its closed name and nothing else |
| `public.fleet_lines` | her company's name on the last 12 lines of a navy or pirate ship that met her (kept 8 days) | **anonymise**: the name becomes the closed row's | the line is the ship's own history |
| `public.pirate_bounties.took` | her company's name in a named pirate's record of ships taken (the feature is switched off today) | **anonymise**: the name becomes the closed row's | the record is the pirate's |
| `public.route_month_laps` | the names she gave her routes, on her routes' month results (the closing leaves these rows) | **hard delete** | hers alone; nothing else reads them |
| `public.problem_reports` | text, name, email, account id, company name | **hard delete**: every report of the account, and every signed-out report sent with its email | written by the person; nothing in the world depends on it |
| `public.deleted_accounts` (new) | the account's id (a random number), the time | **kept 30 days**, then removed by the next deletion | so an open session on another device is refused |
| `public.ledger`, `treasury_flows`, `level_book`, `reputation_book`, `capital_gifts`, city books | point at the nameless `players` row; no name, no account id | **kept, untouched** | the money totals reconcile against them |
| `public.fleets`, `ships`, `voyages`, `armada_*`, `fleet_jobs`, `orders`, `standing_routes`, `market_requests`, `city_shares`, `player_storage`, `port_influence`, `houses_week`, debts, seats, boards, settings | fleet, ship and route names she typed; her holdings | **hard delete** (company_retire and its cascades) | they are the company |

Everything else that shows a company's name reads it live from `players`, so it shows "Closed company ..." or nothing.

## What is kept, and why

- The **nameless company row** and all its **money rows** (ledger, city purses' flows, level and reputation books): the world's coin and every city's books stay right. Her coin is paid to her country's capital, as on a restart.
- Her **events**, with the company's name struck: the append-only book loses no row.
- The **news about her**, under the closed row's name.
- Her **points in settled weeks**, under the closed row's name.
- The **account id for 30 days** in `deleted_accounts`.

## Checks (local world only; no production access)

Each check was run once on the final files; every red was read to its error and its cause fixed.

| Check | Result |
| --- | --- |
| Cached-prefix apply of 0593, with its self-assert | **pass**: 549 files, 548 restored, 0593 applied, receipt written. One red before it: an assert of the probe itself was a no-op (it set an event's time to the same instant); the assert was corrected, the door was not at fault |
| Proof 286 (`node scripts/db/proof.mjs 286_`) | **9/9**. Two players through the real doors; one deleted. No column of any table (text, json, uuid, array; public, world, cmd, voyage, auth) holds her id, email, company names or reports, except the one id in `deleted_accounts`. 265 tables read: the other player, the merchants and the cities as they were. World coin 142,365,531 before and after. A second call, a founding and a report from her open session refused. A new id with the same email founds under the old name. An account with no company deleted by `DELETE` |
| Reds on the way to 9/9, each read | a quote typo in the proof; `stats_live_deltas` moved (the fleet count's own queue books her fleets leaving: named and set aside in the proof); the proof looked for her coin in the city's purse, where the closing writes a flow (the proof now reads the flow) |
| What the proof found that the first design missed | the closing leaves `route_month_laps` (route names); the news, ship lines and a pirate's record copy the company's name. All four are now handled and proven |
| Proofs 03 (grants), 213 and 240 (restart) | 13/13, 8/8, 4/4 |
| `tsc -b`, `eslint .`, `vite build` | all exit 0 |
| `tests/account.delete.spec.ts` at 390 and 1440 | first run: 5 pass, 2 fail. The fail was real: a refusal pushed "Delete forever" 28 px down under the finger. Fixed (the answer is printed under the press); re-run 7/7 |
| rpc.surface, duplication, words, i18n.keys, db.budget, news.lint, menu.logout, nav.menuPendingRoute, support.report, harness.guard, profile.design, gates.design | all pass (one test skipped by profile.design itself). duplication, words and i18n.keys were run again after the fix: 18 pass |
| The two prod-check files | judged read-only by `read-only.mjs`; both run on the local world without error |

**Not run:** the Edge Function (needs a Supabase project); a real Postgres (CI is the first); the whole proof suite (CI); anything on production.

## Open points

- **The Edge Function could not be run here** (no local Supabase stack, no production access). It is written to Supabase's documented pattern and is short; its first real run is the owner's test account after the deploy. It reads `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` (and the newer `SUPABASE_PUBLISHABLE_KEYS` / `SUPABASE_SECRET_KEYS` when those are what the project has).
- **Fleet and ship names she typed stay inside her own old events**, and a ship's name in a named pirate's record (proof marker DA_LEFT bounds it: nowhere else). No screen shows a closed company's events. Striking them too means rewriting most of her events in one press.
- **A token already issued stays valid until it runs out** (Supabase says so; an hour by default). The game refuses a founding, a report and a second deletion; other presses find no company.
- **The press is not measured on a large company.** The client's statement timeout is 8 s; the cost is company_retire's, measured for Restart, plus one pass over her events by index and one read of the whole news table (it has no index by company; `before-0593.sql` prints its size).
- **A sign-in that owns a Storage object cannot be removed** by the admin call. The game stores none; `before-0593.sql` reads it (`storage_owned`).
- **A name she gave up earlier** (a rename, or a restart) and that another company carries today is left alone wherever it is matched by text (ship lines, the pirate's record). A ship line that named her by a name she renamed away from stays until its 8 days run out.
- **0593** is also the number of an uncommitted file in another builder's worktree (`wt-build-safety`). Whichever deploys second renumbers.
- Checked on PGlite, not on a real Postgres: CI's apply proof is the first.

## Prod checks (read-only, the lead runs them)

- `scripts/ops/harness/delete-account/before-0593.sql`: expected values in its header.
- `scripts/ops/harness/delete-account/after-0593.sql`: expected values in its header.

## Rollback

Forward only, owner only: a migration that reverses the five hunks and drops the door and the table; undeploy the function (`supabase functions delete delete-account`). A deleted account is not brought back.
