// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE RPC SURFACE — nine functions, and everything the six V0 tabs are made of
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// DESIGN Appendix 2 names the client's whole vocabulary: four reads and five commands. This file
// is that vocabulary in TypeScript, and it is the ONLY thing a screen should import. It contains
// no SQL, no Supabase, no PGlite and no `if (hasCloud)` — those live one layer down, once.
//
// EVERY function returns `RpcResult<T>`, never a bare payload and never a throw:
//
//     const r = await worldFleets()
//     if (!r.ok) return <Notice code={r.refusal.code}>{r.refusal.sentence}</Notice>
//     r.value.forEach(...)
//
// A refusal is data (result.ts). `E_HOLD_FULL` is the game working, and it arrives with the
// sentence and the fixes DESIGN F.5 promises.
//
// TWO THINGS THE SURFACE DOES NOT DO
//   * It does not cache. `world.snapshot()` is static enough to cache hard, but caching is a
//     screen-lifetime decision and a second copy of the world here would be the exact thing
//     src/live/worldStore.ts is where a screen-lifetime copy belongs, and it keeps exactly one.
//   * It does not settle, tick or poll. Every read RPC settles server-side first (D.2): the READ
//     is the catch-up, so "refetch" is the entire client-side time model.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

import { call, currentBackend } from './backend'
import { initRpc } from './init'
import { readMakeReady, readManifestReceipt, readTradeEach } from './manifest'
import { fromError, ok, refused, type RpcResult } from './result'
import type {
  HqRisk,
  MakeReady,
  AwayDone,
  LandStores,
  MoveStored,
  ReadyFix,
  InnView,
  BuildingYardView,
  YardSources,
  HullQuote,
  StarterFleet,
  StarterFleetBought,
  HullOrdered,
  HullLaunched,
  WarehouseView,
  WorkstationView,
  ForgeView,
  ForgeReceipt,
  SeaRasterPayload,
  ReachPayload,
  BuyCapacity,
  CancelResult,
  ClearResult,
  CrewCost,
  DivertResult,
  FleetView,
  FoundedHouse,
  HaggleAttempt,
  HaggleState,
  HiredOfficer,
  IssueResult,
  LedgerPage,
  ManifestLine,
  ManifestPreview,
  ManifestReceipt,
  TradeEach,
  MarketView,
  OfficerRoster,
  PlayerView,
  SeatedCaptain,
  CaptainsView,
  CaptainStatsView,
  CaptainSkillsView,
  CaptainAshore,
  CaptainDismissed,
  CaptainPlaceOpened,
  LandAsk,
  LandExpeditionView,
  LandSent,
  CaptainUpgraded,
  CaptainSkillUp,
  TraitsSet,
  PromotedCaptain,
  AugmentedFitting,
  PreviewResult,
  PriceSeries,
  CityGoodTrades,
  PriceSpan,
  WatchPriceResult,
  RequestBoard,
  PortRequests,
  RequestPlacement,
  RequestCancel,
  RouteBoard,
  StandingRouteAssigned,
  StandingRouteBook,
  SeaRoster,
  CargoShipCard,
  NavyShipCard,
  PirateShipCard,
  PirateBounties,
  FirstVoyages,
  EarlySighting,
  LogbookView,
  ChartFogView,
  GoodsMasteryView,
  NationRaceView,
  ShipRolesView,
  SeaChoicesView,
  SeaChosen,
  WrecksView,
  WreckPressed,
  SeaChoiceKind,
  SeaOrderSet,
  SeaOrdersView,
  ShipRoleSet,
  ShipRole,
  FleetJobsReport,
  NeedsView,
  QuestsView,
  QuestsHidden,
  FirstCargo,
  WeekPrices,
  WeekNews,
  PortPrices,
  SaleAsk,
  PlanBuys,
  PlanStep,
  SaleTotals,
  HqRate,
  WorkerActionsView,
  WorkersView,
  CourierContractsView,
  CourierOutcome,
  FleetJobKind,
  FleetJobParams,
  RoundStop,
  RoundTerms,
  RoundsView,
  FleetJobSet,
  MerchantCard,
  InsuranceView,
  FleetTrades,
  PortMerchants,
  TownHallView,
  CityHistoryView,
  PriceOutlook,
  PriceWhy,
  SeaConditions,
  SeaZoneMap,
  GoodBoard,
  BestSales,
  FleetHold,
  GoodPrices,
  GoodPricesSort,
  PinsView,
  PinSet,
  PlanLine,
  Holdings,
  BringHome,
  CargoMove,
  CargoRead,
  History,
  HistoryPeriod,
  HistoryWhat,
  Report,
  ReportLog,
  ReportSpan,
  StatsOverview,
  StatsMarkets,
  StatsCities,
  StatsCity,
  StatsCityPeople,
  StatsMerchants,
  StatsFleets,
  StatsFleetList,
  StatsFleetKindId,
  StatsFleetPage,
  StatsMe,
  StatsNow,
  NewsFeed,
  NewsFilter,
  NewsMarks,
  NewsChart,
  MoneyFeed,
  IssueLinesResult,
  PlanWeekResult,
  ReplaceLinesResult,
  RouteTurn,
  InvestReceipt,
  TowReceipt,
  AttackReceipt,
  RaidOrderWord,
  RaidRead,
  BattleRead,
  BattleTicksRead,
  BattleEndReceipt,
  BattleStanceReceipt,
  BattleStanceWord,
  FightsRead,
  AllegianceView,
  CountryChanged,
  DonateReceipt,
  LevelsView,
  LevelCrossing,
  ShipMoves,
  ShipMoved,
  HouseRoom,
  Armadas,
  ArmadaFormed,
  ArmadaDisbanded,
  ArmadaSailed,
  RoomBought,
  StarterBought,
  StarterGear,
  LandView,
  LandDone,
  FleetRenamed,
  CompanyRenamed,
  ProblemReported,
  CompanyRestarted,
  HqOpenView,
  MySquares,
  SquareOffer,
  SquareOpened,
  HqOpened,
  FineReceipt,
  TaxSet,
  NationStandings,
  HousesWeek,
  WorldEvents,
  WorkKind,
  StandingRouteDeleted,
  StandingRoutePaused,
  StandingRouteSaved,
  StandingRouteStopDraft,
  SkillBook,
  SkillEnrolled,
  SkillQueueSet,
  StandingsBoard,
  BuffsView,
  StudiedSkill,
  VerbSpec,
  WorldSnapshot,
  RouteLegAsk,
  TripCost,
  RouteLegs,
} from './types'

/**
 * The static world — 12 ports, 22 legs, 12 goods, 3 ship classes, the allow-listed config knobs
 * and the 9 verbs. Changes only when a migration changes it; safe to fetch once per session.
 */
export function worldSnapshot(): Promise<RpcResult<WorldSnapshot>> {
  return call<WorldSnapshot>('worldSnapshot')
}

/**
 * One port's reading room (§E.4): every good priced ask/bid/mid, with %NBR, the stock band, the
 * culture availability flag and the buy/hold/sell advice the MARKET tab sorts on.
 *
 * @param portId `SnapshotPort.id` — a uuid, NOT the three-letter code.
 */
export function worldMarket(portId: string): Promise<RpcResult<MarketView>> {
  return call<MarketView>('worldMarket', [portId])
}

/**
 * WHAT THIS CITY IS KEEPING FOR YOU (0070) — the shed's size, how much of it you have used, what
 * is ashore here, and what the named fleet is carrying that could join it.
 *
 * Both sides in one read. The screen's entire job is to move goods between a hold and a shed, and
 * two reads could disagree by a trade landed in between.
 */
export function worldWarehouse(
  portId: string,
  fleetId: string | null,
): Promise<RpcResult<WarehouseView>> {
  return call<WarehouseView>('worldWarehouse', [portId, fleetId])
}

/**
 * WHO IS DRINKING HERE TODAY (0073) — the officers in this city's inn, derived from (officer,
 * port, day, world secret) and stored nowhere.
 *
 * The same room read twice shows the same faces, and there is deliberately nothing to refresh: an
 * officer who could be re-rolled by reloading would make the good ones free.
 */
export function worldInn(portId: string): Promise<RpcResult<InnView>> {
  return call<InnView>('worldInn', [portId])
}

/**
 * WHAT THIS CITY CAN LAY DOWN (0072) — the hulls this yard is good enough for, what each one wants
 * in timber and fittings, and how much of that is already ashore here.
 *
 * No fleet argument: a hull is built out of the CITY (the warehouse and your store in it), never
 * out of a hold, so what she happens to be carrying is not part of the question.
 */
export function worldBuildingYard(portId: string): Promise<RpcResult<BuildingYardView>> {
  return call<BuildingYardView>('worldBuildingYard', [portId])
}

/** WHERE TO GET IT (0349) — for one hull at this yard, the nearest harbour that sells each of her goods and
 *  makes each of her fittings, with the sailed miles. The gates are the verbs' own, answered on the server. */
export function worldYardSources(portId: string, classCode: string): Promise<RpcResult<YardSources>> {
  return call<YardSources>('worldYardSources', [portId, classCode])
}

/** WHAT AN ORDER COSTS (0465) — the yard's labour, the materials at the nearest sellers' asks now and the fee, and the wait in real
 *  minutes, for this company. `{on: false}` while the yard takes no orders. Whether the yard takes it is the door's to say. */
export function worldHullQuote(portId: string, classCode: string): Promise<RpcResult<HullQuote>> {
  return call<HullQuote>('worldHullQuote', [portId, classCode])
}

/** ORDER A HULL (0465): paid whole now to this city; the yard builds her in real time. The server judges every gate. */
export function cmdOrderHull(portId: string, classCode: string): Promise<RpcResult<HullOrdered>> {
  return call<HullOrdered>('cmdOrderHull', [portId, classCode])
}

/** LAUNCH THE ORDERED HULL (0465) into this fleet, docked at the yard, once she is ready; named as a built hull is. */
export function cmdLaunchHull(fleetId: string, name: string): Promise<RpcResult<HullLaunched>> {
  return call<HullLaunched>('cmdLaunchHull', [fleetId, name])
}

/** THE STARTER FLEET'S OFFER (0556) to this company at this harbour: its price, hull and crew, and whether she may buy it here.
 *  `{on: false}` while it is not sold. */
export function worldStarterFleet(portId: string): Promise<RpcResult<StarterFleet>> {
  return call<StarterFleet>('worldStarterFleet', [portId])
}

/** BUY THE STARTER FLEET (0556): a crewed hull in a new fleet docked at this harbour, paid whole to this city. Once a company; the
 *  server judges every gate and names the fleet. */
export function cmdBuyStarterFleet(portId: string): Promise<RpcResult<StarterFleetBought>> {
  return call<StarterFleetBought>('cmdBuyStarterFleet', [portId])
}

/**
 * WHAT THIS CITY CAN MAKE (0068) — the twelve fittings, each with what it buys and what it spends,
 * its recipe, whether this city's workstation is good enough for it, how much of each input is in
 * her hold, and how many you already own HERE.
 *
 * One read, not four: "can she make this" is a rule, and a screen that worked it out from a recipe
 * and a manifest would be a second implementation of the rule the server enforces.
 *
 * @param fleetId a fleet lying here, or null — without one the recipe lines say nothing about cargo.
 */
export function worldWorkstation(
  portId: string,
  fleetId: string | null,
): Promise<RpcResult<WorkstationView>> {
  return call<WorkstationView>('worldWorkstation', [portId, fleetId])
}

/**
 * THE CITY PAGE'S FORGE (0281) — every crafted TRADE good, its raw ingredients, how many of each
 * are IN THIS CITY'S STORAGE, and the server's own `can_forge` verdict for one batch.
 *
 * Takes no fleet: the ingredients come out of the shed, not a hold. `docked` says whether a fleet
 * of yours lies here, which is what cmd.forge_good requires before anything can be made.
 */
export function worldGoodsForge(portId: string): Promise<RpcResult<ForgeView>> {
  return call<ForgeView>('worldGoodsForge', [portId])
}

/**
 * FORGE ONE BATCH (0281): spend a crafted good's goods_recipes ingredients from this city's
 * storage and land the product there. No money moves. Only while a fleet of yours lies docked
 * here (E_NOT_DOCKED); E_NO_MATERIALS, E_NOT_FORGEABLE and E_SHED_FULL arrive as refusals.
 */
export function cmdForgeGood(portId: string, productId: string, qty = 1): Promise<RpcResult<ForgeReceipt>> {
  return call<ForgeReceipt>('cmdForgeGood', [portId, productId, qty])
}

/**
 * How many tuns of a good this fleet can actually buy where she lies, and WHICH limit stops her —
 * hold, stock, the daily cap, or the purse. Priced by the server through the same stepped quote a
 * real BUY walks, so the number a picker offers and the number the trade charges cannot disagree.
 */
export function worldBuyCapacity(fleetId: string, goodId: string): Promise<RpcResult<BuyCapacity>> {
  return call<BuyCapacity>('worldBuyCapacity', [fleetId, goodId])
}

/**
 * WHAT A CREW OF N COSTS PER DAY AT SEA (0086) — `{crew, per_day, per_day_short_rations}`, for
 * any count, from `public.crew_wages`: the same sum `voyage.settle` adds to what the fleet owes
 * on every settled voyage-day. Since 0128 it is PAID only out of a sale's profit (never past it);
 * the rest is carried to later profitable sales (capped at wages_owed_cap_days).
 *
 * @param crew the count to price, or null for the crew aboard now.
 */
export function worldCrewCost(fleetId: string, crew: number | null = null): Promise<RpcResult<CrewCost>> {
  return call<CrewCost>('worldCrewCost', [fleetId, crew])
}

/**
 * HOW MUCH NEGOTIATION CAN BE DONE HERE (0022) — attempts left today, the bargain currently held,
 * the cap it can reach, the odds of the next attempt, and the spread this house would actually
 * execute at.
 *
 * The odds come from `public.haggle_odds`, which is the SAME function `cmd.haggle` rolls against,
 * so a panel drawn from this read cannot promise something the verb will not do. Answers a
 * two-key `{docked:false, why}` when she is at sea rather than refusing — being at sea is a state,
 * not an error.
 */
export function worldHaggleState(fleetId: string, goodId: string): Promise<RpcResult<HaggleState>> {
  return call<HaggleState>('worldHaggleState', [fleetId, goodId])
}

/**
 * ONE ATTEMPT AT A BARGAIN (0022). It wins a fraction off the PORT'S SPREAD, never off the mid.
 *
 * Attempts are finite and **a failed attempt costs one**: `cmd.haggle` writes the attempt and
 * increments the count BEFORE it rolls, and keys the roll on the attempt index, so calling again is
 * a different draw that has already spent a chance. Nothing on this side may retry on the player's
 * behalf, and nothing may predict the outcome.
 *
 * @param side `'buy'` or `'sell'` — which bargain. Buying needs the quay to hold stock; selling
 *             needs her to be carrying the cargo. The server enforces both and says which.
 */
export function cmdHaggle(
  fleetId: string,
  goodId: string,
  side: 'buy' | 'sell',
): Promise<RpcResult<HaggleAttempt>> {
  return call<HaggleAttempt>('cmdHaggle', [fleetId, goodId, side])
}


/**
 * The navigable sea, whole (0039): the raster the client's pathfinder proposes over — the very
 * row the server verifies every course against, so the two cannot hold different water. ~346 KB
 * of base64; fetch once per session and unpack through src/lib/sea.
 */
export function worldSeaRaster(): Promise<RpcResult<SeaRasterPayload>> {
  return call<SeaRasterPayload>('worldSeaRaster')
}

/** One place's sailed distances to everywhere (0039) — the SAIL picker's ordering and figures. */
export function worldReach(portId: string): Promise<RpcResult<ReachPayload>> {
  return call<ReachPayload>('worldReach', [portId])
}

/**
 * The player's fleets, ships, cargo, voyage position and order queue.
 *
 * THIS CALL ADVANCES THE WORLD. `world.fleets()` settles every voyage first, so a player who was
 * away nine hours arrives home in this response rather than watching a fleet teleport afterwards.
 */
export function worldFleets(): Promise<RpcResult<FleetView[]>> {
  return call<FleetView[]>('worldFleets')
}

/**
 * The log (§E.6) — the source of truth, not a UI convenience.
 *
 * @param cursor pass the previous page's `next_cursor` for the next page; null for the newest.
 * @param limit  server-clamped to 1..200; the default is the chain's own 50.
 */
export function worldLedger(cursor: string | null = null, limit = 50): Promise<RpcResult<LedgerPage>> {
  return call<LedgerPage>('worldLedger', [cursor, limit])
}

/**
 * THE only mutating entry point in the game. It takes a STRING, because the tap-builder and the
 * keyboard must submit the same thing through the same parser (F.4).
 *
 * @param expectedVersion the fleet's `version` as the screen last saw it. Supply it: it is what
 *        makes two devices unable to double-issue, and a mismatch comes back as `E_STALE` rather
 *        than as a duplicated order.
 */
export function cmdIssue(
  fleetId: string,
  rawText: string,
  expectedVersion: number | null = null,
  /** A SAIL's PROPOSED course, [[lat, lon], …] (0039). The server verifies and measures it —
   *  attaching a course makes nothing legal, only findable. */
  path: [number, number][] | null = null,
): Promise<RpcResult<IssueResult>> {
  return call<IssueResult>('cmdIssue', [fleetId, rawText, expectedVersion, path])
}

/**
 * The dry run (F.5 layer 3). It executes the REAL verb in a subtransaction and throws it away, so
 * the estimate and the commit cannot disagree — and so a preview that refuses is telling you
 * exactly what the commit would have refused.
 */
export function cmdPreview(
  fleetId: string,
  rawText: string,
  path: [number, number][] | null = null,
): Promise<RpcResult<PreviewResult>> {
  return call<PreviewResult>('cmdPreview', [fleetId, rawText, path])
}

/**
 * THE MANIFEST'S DRY RUN (0083): every line through the real verbs, rolled back. The estimate is
 * what `cmdTradeBasket` would do, because it is what the server just did. A refusal names the
 * INPUT index of the line that refused in `refusal.line` (absent when no line did).
 */
export async function cmdPreviewBasket(
  fleetId: string,
  lines: readonly ManifestLine[],
): Promise<RpcResult<ManifestPreview>> {
  const r = await call<{ estimate: unknown }>('cmdPreviewBasket', [fleetId, lines])
  return r.ok ? ok<ManifestPreview>({ ok: true, estimate: readManifestReceipt(r.value.estimate) }) : r
}

/**
 * THE MANIFEST, COMMITTED (0083): sells first, then buys, inside ONE savepoint — every line lands
 * or none does, and the receipt equals the ledger's BOUGHT / SOLD rows. Takes the fleet's
 * `version` as `cmdIssue` does: a stale one is `E_STALE`, so a double-tap trades once. `E_BUSY` is
 * a lock collision with the market's own clock — retryable, nothing moved.
 */
export async function cmdTradeBasket(
  fleetId: string,
  lines: readonly ManifestLine[],
  expectedVersion: number | null = null,
): Promise<RpcResult<ManifestReceipt>> {
  const r = await call<unknown>('cmdTradeBasket', [fleetId, lines, expectedVersion])
  return r.ok ? ok(readManifestReceipt(r.value)) : r
}

/**
 * THE BASKET WHOSE EVERY LINE ANSWERS ON ITS OWN (0564, owner row 406 Leg 1: "Sell all" of a hold, a Buy basket, in one press). The
 * same lines as `cmdTradeBasket` through the same runner, but a line the server refuses is set aside with its reason (`refused`) and
 * the rest go through (`receipt`; null when none did). Sells run before buys. Takes the fleet's `version` as `cmdTradeBasket` does:
 * a stale one is `E_STALE`, so a double tap trades once. Refused WHOLE only for what no line caused (not your fleet, no lines, over
 * 40 lines, `E_STALE`, `E_BUSY`). A sell line may ask more than she carries: the server sells what she has.
 */
export async function cmdTradeEach(
  fleetId: string,
  lines: readonly ManifestLine[],
  expectedVersion: number | null = null,
): Promise<RpcResult<TradeEach>> {
  const r = await call<unknown>('cmdTradeEach', [fleetId, lines, expectedVersion, false])
  return r.ok ? ok(readTradeEach(r.value)) : r
}

/** 0564: the same basket run and rolled back by the server: the bill before the press, each line's figures or its reason. Nothing
 *  moves and no version is asked. */
export async function cmdPreviewTradeEach(fleetId: string, lines: readonly ManifestLine[]): Promise<RpcResult<TradeEach>> {
  const r = await call<unknown>('cmdPreviewTradeEach', [fleetId, lines, null, true])
  return r.ok ? ok(readTradeEach(r.value)) : r
}

/**
 * THE REQUEST BOARD of one harbour (0087): its open requests — the good, the whole lot, the
 * premium per unit and for the lot, when it closes. Reading it WINDS the board there (the read is
 * the catch-up), so a face that shows requests is also what makes them exist on that port.
 *
 * @param portId `SnapshotPort.id` — a uuid, NOT the three-letter code.
 */
export function worldContracts(portId: string): Promise<RpcResult<RequestBoard>> {
  return call<RequestBoard>('worldContracts', [portId])
}

/**
 * 0288 — THE CALLER'S OWN MARKET REQUESTS at one port, and whether that port IS her home city.
 * The server's `home` is the same reading the verb enforces (public.home_port_of), so a client
 * that draws the door only here cannot drift from the gate.
 *
 * @param portId `SnapshotPort.id` — a uuid, NOT the three-letter code.
 */
export function worldRequests(portId: string): Promise<RpcResult<PortRequests>> {
  return call<PortRequests>('worldRequests', [portId])
}

/**
 * 0288 — PLACE A STANDING BUY REQUEST: home city only (E_NOT_HOME), a whole quantity, a price. The
 * escrow (qty × price) leaves the purse in the same transaction; the answer is the row as it now
 * stands. A refusal (E_INSUFFICIENT_FUNDS, E_NO_QTY, E_NO_PRICE, E_NO_SUCH_GOOD) arrives typed.
 */
export function cmdRequestPlace(
  portId: string,
  goodId: string,
  qty: number,
  price: number,
): Promise<RpcResult<RequestPlacement>> {
  return call<RequestPlacement>('cmdRequestPlace', [portId, goodId, qty, price])
}

/** 0288 — CLOSE ONE REQUEST: the unfilled part of the escrow returns (REQUEST_REFUND). */
export function cmdRequestCancel(requestId: string): Promise<RpcResult<RequestCancel>> {
  return call<RequestCancel>('cmdRequestCancel', [requestId])
}

/**
 * A DELIVERY'S DRY RUN (0087): the sale through the real verb and the premium, rolled back. The
 * estimate is 0083's receipt with the premium on it — what `cmdFulfil` would do, because it is
 * what the server just did. A refusal (E_CONTRACT_SHORT with have / need in units,
 * E_CONTRACT_EXPIRED, …) arrives typed.
 */
export async function cmdPreviewFulfil(fleetId: string, contractId: string): Promise<RpcResult<ManifestPreview>> {
  const r = await call<{ estimate: unknown }>('cmdPreviewFulfil', [fleetId, contractId])
  return r.ok ? ok<ManifestPreview>({ ok: true, estimate: readManifestReceipt(r.value.estimate) }) : r
}

/**
 * THE DELIVERY, COMMITTED (0087): the whole lot sold at the port's bid and the premium paid as its
 * own ledger movement, inside ONE savepoint — both land or neither does. Takes the fleet's
 * `version` as `cmdIssue` does: a stale one is `E_STALE`, so a double-tap delivers once.
 */
export async function cmdFulfil(
  fleetId: string,
  contractId: string,
  expectedVersion: number | null = null,
): Promise<RpcResult<ManifestReceipt>> {
  const r = await call<unknown>('cmdFulfil', [fleetId, contractId, expectedVersion])
  return r.ok ? ok(readManifestReceipt(r.value)) : r
}

/** Cancel one queued order by its 1-based index, or the head of the queue when index is null. */
export function cmdCancel(fleetId: string, index: number | null = null): Promise<RpcResult<CancelResult>> {
  return call<CancelResult>('cmdCancel', [fleetId, index])
}

/**
 * Drop every pending order. A voyage already at sea KEEPS SAILING — RECALL is not a V0 verb, and
 * the result says so in `active_left_running` and `note` rather than half-doing it.
 */
export function cmdClear(fleetId: string, includeActive = false): Promise<RpcResult<ClearResult>> {
  return call<ClearResult>('cmdClear', [fleetId, includeActive])
}

/**
 * The helm order at sea (0039): a SAILING fleet turns WHERE SHE IS and makes for a port or any
 * point of open water. The proposed onward course rides along; the server bridges it to her true
 * position and verifies it as water like every other course. History is untouched: settled days,
 * rolled hazards and the miles already sailed all stand.
 */
export function cmdDivert(
  fleetId: string,
  destPortId: string | null,
  destPoint: { lat: number; lon: number } | null = null,
  path: [number, number][] | null = null,
): Promise<RpcResult<DivertResult>> {
  return call<DivertResult>('cmdDivert', [fleetId, destPortId, destPoint, path])
}

/** The grammar, for the tap-builder: the same 9 verbs `world.snapshot().verbs` carries. */
export function cmdVerbSchema(): Promise<RpcResult<VerbSpec[]>> {
  return call<VerbSpec[]>('cmdVerbSchema')
}

// ── the seam's own plumbing, re-exported so a caller imports from ONE place ─────────────────────

export { initRpc, rpcMode, forgetRpcChoice } from './init'
export { backendKind, currentBackend, setBackend, clearBackend, call } from './backend'
export type { RpcBackend, BackendKind } from './backend'
export { createLocalBackend } from './localBackend'
export type { LocalCaller } from './localBackend'
export { createCloudBackend } from './cloudBackend'
export { RPCS, rpcLabel, localSql, namedArgs } from './catalog'
export type { RpcName, RpcSpec } from './catalog'
export { expectOk, fromError, fromPayload, noConnection, ok, refused, sentenceCase } from './result'
export { readMakeReady, readManifestReceipt, readTradeEach } from './manifest'
export type { Refusal, RefusalFigures, RpcResult } from './result'
export { SEA_CLOSED, readSeaWall, seaWallOf, type SeaWall } from './seaWall'
export type * from './types'

/**
 * Sign the book: found this account's house, its 40,000 ducats and its first Barca at Lisboa.
 *
 * CALLED ONCE PER ACCOUNT, EVER, and the server is what makes that true — `public.players.auth_uid`
 * is unique, and 0011 translates the violation into `E_ALREADY_FOUNDED`. So the client never has to
 * ask "has this player founded yet?" before calling; it may simply call, and read the refusal.
 *
 * Nothing here identifies the captain. The uid is the JWT's, read server-side (0011), which is why
 * this is the only founding path a browser is allowed to hold — `public.new_house()` takes a uid
 * and is revoked from every client role for exactly that reason.
 */
export function cmdFoundHouse(
  companyName: string,
  nationCode = 'PRT',
): Promise<RpcResult<FoundedHouse>> {
  return call<FoundedHouse>('cmdFoundHouse', [companyName, nationCode])
}

// ── 0013-0016 ───────────────────────────────────────────────────────────────────────────────────

/** The spans `world.price_series` answers, in the order a chart offers them (0226). */
export const PRICE_SPANS: readonly PriceSpan[] = ['1d', '1w', '1m', '1y', 'all']

/**
 * ONE good's price at ONE city over a span, both sides of every point (0226, owner rows 189 and 205).
 * The server picks the tier — the fine record for `1d`, the hourly open/high/low/close for `1w` and
 * `1m`, the daily for `1y` and `all` — and says which in `tier`, with the step each point spans. A pair
 * the record does not keep yet answers `recording: false` with no points; the store then presses
 * `cmdWatchPrice` once, and the next tick starts the line. Replaced `world.price_history` (one port,
 * every good, twelve hours), which 0226 dropped.
 */
export function worldPriceSeries(portId: string, goodId: string, span: PriceSpan): Promise<RpcResult<PriceSeries>> {
  return call<PriceSeries>('worldPriceSeries', [portId, goodId, span])
}

/** Keep this city's price of this good (0226): a city that does not sell a good has no record of what
 *  it pays until someone asks. Idempotent; the server caps the list and lets the stalest ask go. */
export function cmdWatchPrice(portId: string, goodId: string): Promise<RpcResult<WatchPriceResult>> {
  return call<WatchPriceResult>('cmdWatchPrice', [portId, goodId])
}

/** Who bought what (0227, owner row 211): a city's recent trades of one good — company, bought or sold,
 *  units, price each, when — newest first, the last 7 days, at most `limit`. */
export function worldCityGoodTrades(portId: string, goodId: string, limit = 50): Promise<RpcResult<CityGoodTrades>> {
  return call<CityGoodTrades>('worldCityGoodTrades', [portId, goodId, limit])
}

/**
 * The signed-in house, reading itself (0014) — name, nation, purse, counts, and DERIVED fame.
 *
 * Takes no id: the server reads `auth.uid()`, so a caller can only ever read their own. A signed-in
 * account that has not signed the book yet reads back `{ player: null }`, which is a STATE and not
 * a refusal — the register screen exists for exactly that case.
 */
export function worldPlayer(): Promise<RpcResult<PlayerView>> {
  return call<PlayerView>('worldPlayer')
}

/** The officer roster, and which of them this house has signed (0015). */
export function worldOfficers(): Promise<RpcResult<OfficerRoster>> {
  return call<OfficerRoster>('worldOfficers')
}

/** What can be learned, and how far this house has learned it (0016). */
export function worldSkills(): Promise<RpcResult<SkillBook>> {
  return call<SkillBook>('worldSkills')
}

/**
 * The table of captains (0025) — houses ranked by the deeds the ledger already records.
 *
 * `limit` bounds how many LINES come back. It cannot widen a line: what a board row may carry is
 * decided on the server, and `public.standings` is unreadable to every client role.
 */
export function worldStandings(limit: number | null = null): Promise<RpcResult<StandingsBoard>> {
  return call<StandingsBoard>('worldStandings', [limit])
}

/**
 * What is on at the quay (0026) — the catalogue of kinds, and one port's running list.
 *
 * Pass null for the catalogue alone. THIS READ ALSO WINDS THE CALENDAR on a deployment without
 * pg_cron, so a screen that shows a fair is also the thing that makes fairs happen.
 */
export function worldBuffs(portId: string | null = null): Promise<RpcResult<BuffsView>> {
  return call<BuffsView>('worldBuffs', [portId])
}

/** Sign an officer, and optionally post them to a fleet at once. The wage leaves the purse through
 *  the one money mover, so the ledger and the purse cannot disagree. */
export function cmdHireOfficer(code: string, fleetId: string | null = null) {
  return call<HiredOfficer>('cmdHireOfficer', [code, fleetId])
}

/** 0160 — YOUR captains: grade now, traits known and in use, seat, three levels with the cap said,
 *  and homesickness in words (`world.captains`). */
export function worldCaptains(): Promise<RpcResult<CaptainsView>> {
  return call<CaptainsView>('worldCaptains')
}

/** 0337 — one captain's SHEET (`world.captain_stats`): her five stats, each her level in its track and the parts she adds, every figure the server's. By officer code; null when you keep no such captain. */
export function worldCaptainStats(code: string): Promise<RpcResult<CaptainStatsView | null>> {
  return call<CaptainStatsView | null>('worldCaptainStats', [code])
}

/** 0355 — one captain's SKILLS (`world.captain_skills`): each skill's step, her grade's ceiling, the next step's cost and whether the door would take it. By officer code; null when you keep no such captain. */
export function worldCaptainSkills(code: string): Promise<RpcResult<CaptainSkillsView | null>> {
  return call<CaptainSkillsView | null>('worldCaptainSkills', [code])
}

/** 0355 — one step of one skill of a captain, bought with Reputation. Only ashore or in port; the refusal says why (the same reading `worldCaptainSkills` prints). */
export function cmdCaptainSkillUp(code: string, trait: string) {
  return call<CaptainSkillUp>('cmdCaptainSkillUp', [code, trait])
}

/** 0160 — the traits a captain USES (up to her grade's slots, among those she knows). Only ashore or
 *  in port; the refusal says why. */
export function cmdCaptainTraitsSet(code: string, traits: readonly string[]) {
  return call<TraitsSet>('cmdCaptainTraitsSet', [code, [...traits]])
}

/** 0162 — promote a captain to her next grade (her ship docked; her level; the items kept there). */
export function cmdPromoteCaptain(code: string) {
  return call<PromotedCaptain>('cmdPromoteCaptain', [code])
}

/** 0528: your captain leads your land party, or leaves it (null). */
export function cmdCaptainLand(code: string, party: number | null) {
  return call<CaptainAshore>('cmdCaptainLand', [code, party])
}

/** 0529: open your next captain place, for what the owner priced it at. */
export function cmdCaptainPlace() {
  return call<CaptainPlaceOpened>('cmdCaptainPlace', [])
}

/** 0529: let a captain of yours go (ashore, docked, or with a party at home). */
export function cmdCaptainDismiss(code: string) {
  return call<CaptainDismissed>('cmdCaptainDismiss', [code])
}

/** 0533: a captain's next rank of an upgrade, for HONOR BADGES. */
export function cmdCaptainUpgrade(code: string, upgrade: string) {
  return call<CaptainUpgraded>('cmdCaptainUpgrade', [code, upgrade])
}

/** 0534: the land expeditions; with a captain and an ask, the card of that Send. */
export function worldLandExpedition(code: string | null = null, ask: LandAsk | null = null) {
  return call<LandExpeditionView>('worldLandExpedition', [code, ask])
}

/** 0534: send a captain of yours on a land expedition, or call her home (null). */
export function cmdLandExpedition(code: string, ask: LandAsk | null) {
  return call<LandSent>('cmdLandExpedition', [code, ask])
}

/** 0157 — seat a captain you keep in a cabin of one of your ships (`seat` null: the server's picker),
 *  move her, or put her ashore (`shipId` null). Only in port; the refusal says why. */
export function cmdSeatCaptain(code: string, shipId: string | null, seat: number | null = null) {
  return call<SeatedCaptain>('cmdSeatCaptain', [code, shipId, seat])
}

/** 0163 — augment a fitting of one of your ships with a chosen perk at a rank (cmd.augment_fitting). */
export function cmdAugmentFitting(shipId: string, item: string, perk: string, rank: number) {
  return call<AugmentedFitting>('cmdAugmentFitting', [shipId, item, perk, rank])
}

/** Enrol (if needed, where the fleet is docked) and queue a skill's next level (0016, re-cut 0131). */
export function cmdStudySkill(code: string, fleetId: string) {
  return call<StudiedSkill>('cmdStudySkill', [code, fleetId])
}

/** Enrol in a skill where this fleet is docked, for the tuition (0131). */
export function cmdSkillEnroll(code: string, fleetId: string) {
  return call<SkillEnrolled>('cmdSkillEnroll', [code, fleetId])
}

/** Set the whole training queue, in order (0131). The server refuses it whole or takes it whole. */
export function cmdSkillQueueSet(entries: readonly { code: string; level: number }[]) {
  return call<SkillQueueSet>('cmdSkillQueueSet', [entries])
}

// ── STANDING ROUTES (0092) ──────────────────────────────────────────────────────────────────────

/** The company's routes — stops, lines, the served state, the open lap and the last ten laps with
 *  every figure — and the knobs. Reading it settles each route fleet first (the read is the
 *  catch-up), exactly as `worldFleets` does. */
export function worldStandingRoutes(): Promise<RpcResult<StandingRouteBook>> {
  return call<StandingRouteBook>('worldStandingRoutes')
}

/** EVERY LANE THE WORLD SAILS (0106, owner row 115) — her routes and the merchant companies',
 *  with the stops, the distance (the baked courses, measured by the server) and the earnings to
 *  rank them by. Never another captain's route. Refuses E_NO_HOUSE with no company on the
 *  account. */
export function worldRouteBoard(): Promise<RpcResult<RouteBoard>> {
  return call<RouteBoard>('worldRouteBoard')
}

/** Write a route (routeId null) or replace its stops whole. Each stop carries the course of the
 *  leg that LEAVES it, proposed by the one course author and re-verified at every departure. */
export function cmdStandingRouteSave(
  routeId: string | null,
  name: string | null,
  stops: readonly StandingRouteStopDraft[],
  reserve: number | null = null,
  losingLaps: number | null = null,
): Promise<RpcResult<StandingRouteSaved>> {
  return call<StandingRouteSaved>('cmdStandingRouteSave', [routeId, name, stops, reserve, losingLaps])
}

export function cmdStandingRouteDelete(routeId: string): Promise<RpcResult<StandingRouteDeleted>> {
  return call<StandingRouteDeleted>('cmdStandingRouteDelete', [routeId])
}

/** Give the route to a fleet docked at one of its stops — it starts at once — or take it off its
 *  fleet with `null`. */
export function cmdStandingRouteAssign(
  routeId: string,
  fleetId: string | null,
): Promise<RpcResult<StandingRouteAssigned>> {
  return call<StandingRouteAssigned>('cmdStandingRouteAssign', [routeId, fleetId])
}

export function cmdStandingRoutePause(routeId: string, paused: boolean): Promise<RpcResult<StandingRoutePaused>> {
  return call<StandingRoutePaused>('cmdStandingRoutePause', [routeId, paused])
}

// ── MERCHANTS (0099) ───────────────────────────────────────────────────────────────────────────

/** THE MERCHANT ROSTER (0118): every merchant fleet when `since` is null, else only those whose state
 *  moved at or after it — each voyage as its frozen facts, placed in time by src/live/seaRoster.ts.
 *  Dark: empty. */
export function worldSeaRoster(since: string | null): Promise<RpcResult<SeaRoster>> {
  return call<SeaRoster>('worldSeaRoster', [since])
}

/** One merchant fleet's card. A player's fleet, a stranger uuid and a dark world all refuse
 *  E_NOT_FOUND in the same words. */
export function worldCargoShipCard(fleetId: string): Promise<RpcResult<CargoShipCard>> {
  return call<CargoShipCard>('worldCargoShipCard', [fleetId])
}

/** 0331: one navy ship's card, read at a tap. Refuses E_NOT_FOUND for any other fleet. */
export function worldNavyShipCard(fleetId: string): Promise<RpcResult<NavyShipCard>> {
  return call<NavyShipCard>('worldNavyShipCard', [fleetId])
}

/** 0476: the starter chain: pays each step met once, then names the one she is on. Dark: `{on: false}`. */
export function worldFirstVoyages(): Promise<RpcResult<FirstVoyages>> {
  return call<FirstVoyages>('worldFirstVoyages', [])
}

/** 0477: the early sighting: whether it is lit, her row's state, and once told its report. Dark: `{on: false}`. */
export function worldEarlySighting(): Promise<RpcResult<EarlySighting>> {
  return call<EarlySighting>('worldEarlySighting', [])
}

/** 0478: the logbook: her firsts by region, kind and family, the seas and captains, the sets done. Dark: `{on: false}`. */
export function worldLogbook(): Promise<RpcResult<LogbookView>> {
  return call<LogbookView>('worldLogbook', [])
}

/** 0526: the chart for the fog: her sight in nautical miles, her charted squares, the harbours of her logbook. Dark: `{on: false}`. */
export function worldChart(): Promise<RpcResult<ChartFogView>> {
  return call<ChartFogView>('worldChart', [])
}

/** 0479: goods mastery: each good she has sold with its level 1-10, her specialty, the ladder. Dark: `{on: false}`. */
export function worldGoodsMastery(): Promise<RpcResult<GoodsMasteryView>> {
  return call<GoodsMasteryView>('worldGoodsMastery', [])
}

/** 0484: the country race: this week's countries and contested cities, her points, place and title. Dark: `{on: false}`. */
export function worldNationRace(): Promise<RpcResult<NationRaceView>> {
  return call<NationRaceView>('worldNationRace', [])
}

/** 0485: her hulls' roles, slots, the pick for a new hull and the ladder. Dark: `{on: false}`. */
export function worldShipRoles(): Promise<RpcResult<ShipRolesView>> {
  return call<ShipRolesView>('worldShipRoles', [])
}

/** 0485: give her hull a role, or take it off (null). Dark E_NOT_IN_USE; no slot free E_NO_ROLE_SLOT; at sea E_NOT_DOCKED. */
export function cmdSetShipRole(shipId: string, role: ShipRole | null): Promise<RpcResult<ShipRoleSet>> {
  return call<ShipRoleSet>('cmdSetShipRole', [shipId, role])
}

/** 0486: her open choices at sea and the lately settled ones. Dark: `{on: false}`. */
export function worldSeaChoices(): Promise<RpcResult<SeaChoicesView>> {
  return call<SeaChoicesView>('worldSeaChoices', [])
}

/** 0486: her pick of a choice's options, until her arrival. Dark E_NOT_IN_USE; closed E_TOO_LATE; not hers or not shown E_NO_CHOICE. */
export function cmdSeaChoose(choiceId: string, option: string): Promise<RpcResult<SeaChosen>> {
  return call<SeaChosen>('cmdSeaChoose', [choiceId, option])
}

/** 0613: the wrecks of her voyages under way, each with its next dive's odds. Dark: `{on: false}`. */
export function worldWrecks(): Promise<RpcResult<WrecksView>> {
  return call<WrecksView>('worldWrecks', [])
}

/** 0613: one dive, drawn at the press. `n` is the dive she means (the read's `next.n`): a dive already made draws nothing and answers what
 *  stands. Dark E_NOT_IN_USE; ended E_TOO_LATE; not hers E_NO_WRECK; E_HOLD_FULL; E_HULL_LOW. */
export function cmdWreckDive(wreckId: string, n: number): Promise<RpcResult<WreckPressed>> {
  return call<WreckPressed>('cmdWreckDive', [wreckId, n])
}

/** 0613: the pile goes into her hold and the wreck ends. */
export function cmdWreckTake(wreckId: string): Promise<RpcResult<WreckPressed>> {
  return call<WreckPressed>('cmdWreckTake', [wreckId])
}

/** 0554: her fleet's standing answers at sea, at the stake this trip would set (`cargo`: what the plan buys, at cost; `danger`: the
 *  course's worst water when the sheet knows it). Dark, or not her fleet: `{on: false}`. */
export function worldSeaOrders(fleetId: string, cargo: number, to: string | null, from: string | null = null): Promise<RpcResult<SeaOrdersView>> {
  return call<SeaOrdersView>('worldSeaOrders', [fleetId, Math.max(0, Math.round(cargo)), to, from])
}

/** 0554: keep her fleet's standing answer to one kind of sea choice. Dark E_NOT_IN_USE; a wrong answer E_BAD_ORDER. */
export function cmdSeaOrder(fleetId: string, kind: SeaChoiceKind, option: string): Promise<RpcResult<SeaOrderSet>> {
  return call<SeaOrderSet>('cmdSeaOrder', [fleetId, kind, option])
}

/** 0481: her fleets' standing jobs and what each did since she last read this. Dark: `{on: false}`. */
export function worldAwayReport(): Promise<RpcResult<FleetJobsReport>> {
  return call<FleetJobsReport>('worldAwayReport', [])
}

/** 0567 (owner row 406, Leg 5): what needs her now, one item each: a job stopped or waiting on a fault of her fleet, a wreck in port, a
 *  route the game paused, cargo landed and not sold, an idle fleet, an open choice at sea, the land party to collect, a full Storage.
 *  ONE read for the tab badges and the While away card (live/useNeeds.ts asks it; no screen works it out for itself). */
export function worldNeedsMe(): Promise<RpcResult<NeedsView>> {
  return call<NeedsView>('worldNeedsMe', [])
}

/** 0571: the guided first week: each step of the chain with done, read from what she did. live/useQuests.ts asks it alone. */
export function worldQuests(): Promise<RpcResult<QuestsView>> {
  return call<QuestsView>('worldQuests', [])
}

/** 0571: she hides the guided first week (true) or brings it back (false). */
export function cmdHideQuests(hidden: boolean): Promise<RpcResult<QuestsHidden>> {
  return call<QuestsHidden>('cmdHideQuests', [hidden])
}

/** 0569: her first cargo, bought for her when she was founded (the good, its units, what she paid, her fleet). Dark: `{on: false}`;
 *  lit with none bought: `good` null. Where it sells best now is world.best_sales' to say. */
export function worldFirstCargo(): Promise<RpcResult<FirstCargo>> {
  return call<FirstCargo>('worldFirstCargo', [])
}

/** 0572: her week: the price clock, the list standing (lit) and her ledger by fleet this week and last (owner row 411). */
export function worldWeekPrices(): Promise<RpcResult<WeekPrices>> {
  return call<WeekPrices>('worldWeekPrices', [])
}

/** HER PLAN FOR THIS FLEET THIS WEEK, KEPT ON THE SERVER (0584): her stops (port codes, in order) and her plan's profit at the prices she
 *  knew. Sent again in the week, it replaces the one before; world.week_prices reads it back on any device. */
export function cmdPlanWeek(fleetId: string, stops: readonly string[], planned: number): Promise<RpcResult<PlanWeekResult>> {
  return call<PlanWeekResult>('cmdPlanWeek', [fleetId, stops, Math.round(planned)])
}

/** 0576: the week's price news (the turn's own WEEK_PRICE lines, at most two) in the news shape; `{on: false, items: []}` dark. */
export function worldWeekNews(): Promise<RpcResult<WeekNews>> {
  return call<WeekNews>('worldWeekNews', [])
}

/** 0572: one city's prices she knows, live in her light or as her fleets last saw them (the My route card's Buy / Sell at a stop). */
export function worldPortPrices(port: string): Promise<RpcResult<PortPrices>> {
  return call<PortPrices>('worldPortPrices', [port])
}

/** 0589: what her planned sales pay (the server's one rule of the week's fall; the Send tray's Planned). */
export function worldSaleTotals(fleet: string, sales: readonly SaleAsk[]): Promise<RpcResult<SaleTotals>> {
  return call<SaleTotals>('worldSaleTotals', [fleet, sales])
}

/** 0603: what her planned buys will really take, walked in her plan's order with her purse as the plan leaves it (the Send tray). */
export function worldPlanBuys(fleet: string, plan: readonly PlanStep[]): Promise<RpcResult<PlanBuys>> {
  return call<PlanBuys>('worldPlanBuys', [fleet, plan])
}

/** 0572: her company's rate (0493's one authority, public.company_rate_for): per hour over her ledger's last 24 hours, with its lines.
 *  Null signed out or a merchant. HQ's hero reads it (owner row 411 took Best move away). */
export function worldCompanyRate(): Promise<RpcResult<HqRate | null>> {
  return call<HqRate | null>('worldCompanyRate', [])
}

/** 0496: HQ's worker list: each of her fleets and her land party, her action in the one shape, her state, the served stamps of her
 *  progress and coin and experience an hour. Asks no quote. No more than once in the served `ask_s`. */
export function worldWorkers(): Promise<RpcResult<WorkersView>> {
  return call<WorkersView>('worldWorkers', [])
}

/** 0496: one worker's options (`fleet:<uuid>` | `party:<n>`), each in the one shape, only what the server would take. It PRICES: asked
 *  when the Assign sheet opens, never on a timer. */
export function worldActions(worker: string): Promise<RpcResult<WorkerActionsView>> {
  return call<WorkerActionsView>('worldActions', [worker])
}

/** 0481: give her fleet a standing job (best | fixed | land). Dark E_NOT_IN_USE; a fleet on a route E_ROUTE_TAKEN. */
/** 0519: the rounds (dark {on: false}); `fleet`: one of hers, whose works and their costs are served with the runs. */
export function worldRounds(fleet: string | null): Promise<RpcResult<RoundsView>> {
  return call<RoundsView>('worldRounds', [fleet])
}

/** 0535: what a round would cost her from `base` with this stop rule (its fights are never served). */
export function worldRoundQuote(fleet: string, work: string, base: string, stop: RoundStop): Promise<RpcResult<{ on: boolean; terms?: RoundTerms | null }>> {
  return call<{ on: boolean; terms?: RoundTerms | null }>('worldRoundQuote', [fleet, work, base, stop])
}

export function cmdRoundSend(fleet: string, work: string, stop: RoundStop): Promise<RpcResult<{ ok: true; fleet: string; terms: RoundTerms }>> {
  return call<{ ok: true; fleet: string; terms: RoundTerms }>('cmdRoundSend', [fleet, work, stop])
}

export function cmdArtifactReport(fleet: string): Promise<RpcResult<{ ok: true; fleet: string; artifacts: Record<string, number>; gold: number; rp: number }>> {
  return call<{ ok: true; fleet: string; artifacts: Record<string, number>; gold: number; rp: number }>('cmdArtifactReport', [fleet])
}

export function cmdRoundHome(fleet: string): Promise<RpcResult<{ ok: true; fleet: string; rounds: number }>> {
  return call<{ ok: true; fleet: string; rounds: number }>('cmdRoundHome', [fleet])
}

export function cmdSetFleetJob(fleetId: string, kind: FleetJobKind, params: FleetJobParams): Promise<RpcResult<FleetJobSet>> {
  return call<FleetJobSet>('cmdSetFleetJob', [fleetId, kind, params])
}

/** 0481: take her fleet's standing job away (orders already queued run out). */
export function cmdClearFleetJob(fleetId: string): Promise<RpcResult<{ ok: true; fleet: string }>> {
  return call<{ ok: true; fleet: string }>('cmdClearFleetJob', [fleetId])
}

/** 0544: start her fleet's standing job now, not at the next sweep of the tick. `started`: 1 = her run is open, 0 = nothing was due. */
export function cmdStartFleetJob(fleetId: string): Promise<RpcResult<{ ok: true; fleet: string; started: number }>> {
  return call<{ ok: true; fleet: string; started: number }>('cmdStartFleetJob', [fleetId])
}

/** 0548: what a sale from Storage answers: `estimate` for a dry run (nothing moved), `result` for the sale. The figures are
 *  cmd.do_sell's own keys (domain/order `saleEstimate` reads them), with `stored_here`: what is left in that city's Storage. */
export interface StoredSale {
  ok: true
  estimate?: Record<string, unknown>
  result?: Record<string, unknown>
}

/** 0548 (owner row 401): sell what she keeps in a city's Storage at that city's market. `qty` null: all of it. Refused in the
 *  sale's own words (E_NONE_STORED, E_UNAVAILABLE, E_DAILY_CAP, E_CITY_BROKE). */
export function cmdSellStored(portId: string, goodId: string, qty: number | null): Promise<RpcResult<StoredSale>> {
  return call<StoredSale>('cmdSellStored', [portId, goodId, qty, false])
}

/** 0548: the same sale run and rolled back by the server: its figures before the press (`estimate`). Nothing moves. */
export function cmdPreviewSellStored(portId: string, goodId: string, qty: number | null): Promise<RpcResult<StoredSale>> {
  return call<StoredSale>('cmdPreviewSellStored', [portId, goodId, qty, true])
}

/** 0562 (owner row 406, Leg 2): everything her company holds and what it is worth: her purse, each fleet's hold, each city's Storage,
 *  her ships, and Worth. ONE read when the Cargo tab opens (values at each city's bid now; no quote is walked). */
export function worldCargo(): Promise<RpcResult<CargoRead>> {
  return call<CargoRead>('worldCargo')
}

/** 0562: move cargo from one of her fleets to another lying in the same port. Free, at once; the cost goes with the units. `qty` null:
 *  all she carries of it. The taker takes what fits. Refused in the move's own words (E_SAME_FLEET, E_NO_SUCH_FLEET, E_NOT_DOCKED,
 *  E_NOT_SAME_PORT, E_NO_SUCH_GOOD, E_NO_QTY, E_NO_CARGO, E_HOLD_FULL). */
export function cmdMoveCargo(fromFleetId: string, toFleetId: string, goodId: string, qty: number | null): Promise<RpcResult<CargoMove>> {
  return call<CargoMove>('cmdMoveCargo', [fromFleetId, toFleetId, goodId, qty])
}

/** 0568 (owner row 408; dark behind bring_home_enabled): bring a city's Storage home at one press. `fleetId` null: the nearest free fleet
 *  (in port, no job, no orders, room in her hold). She sails there, takes what fits (the dearest a tun first), brings it to her home
 *  Storage, and the job clears itself. Refused in plain words (E_NOT_IN_USE, E_NO_SUCH_PORT, E_NO_HOME, E_NO_WAREHOUSE, E_SAME_DEST,
 *  E_NONE_STORED, E_SHED_FULL, E_NO_FLEET, E_NO_SUCH_FLEET, E_FLEET_BUSY, and the job door's own); nothing is set on a refusal. */
export function cmdBringHome(portId: string, fleetId: string | null = null): Promise<RpcResult<BringHome>> {
  return call<BringHome>('cmdBringHome', [portId, fleetId])
}

/** 0481: she has read the away report: each job's tallies start again. */
export function cmdFleetJobsSeen(): Promise<RpcResult<{ ok: true; seen_at: string }>> {
  return call<{ ok: true; seen_at: string }>('cmdFleetJobsSeen', [])
}

/** 0483: her courier contracts (posted and carried) and the limits. Dark: `{on: false}`. */
export function worldCourierContracts(): Promise<RpcResult<CourierContractsView>> {
  return call<CourierContractsView>('worldCourierContracts', [])
}

/** 0483: take a courier contract with this fleet: the collateral, the goods, one plan on stored courses. Dark E_NOT_IN_USE. */
export function cmdTakeContract(fleetId: string, contractId: string, version: number | null): Promise<RpcResult<{ ok: true; contract: string }>> {
  return call<{ ok: true; contract: string }>('cmdTakeContract', [fleetId, contractId, version])
}

/** 0483: deliver a contract she carries (her fleet lies at B with the goods, in time): the reward and the collateral are hers. */
export function cmdDeliverContract(contractId: string): Promise<RpcResult<{ ok: true; outcome: CourierOutcome }>> {
  return call<{ ok: true; outcome: CourierOutcome }>('cmdDeliverContract', [contractId])
}

/** 0483: give up a contract she carries: the collateral is the poster's; the goods still hers to give go back. */
export function cmdFailContract(contractId: string): Promise<RpcResult<{ ok: true; outcome: CourierOutcome }>> {
  return call<{ ok: true; outcome: CourierOutcome }>('cmdFailContract', [contractId])
}

/** 0483: take her own untaken contract down: the reward and the goods come back. */
export function cmdCancelContract(contractId: string): Promise<RpcResult<{ ok: true; outcome: CourierOutcome }>> {
  return call<{ ok: true; outcome: CourierOutcome }>('cmdCancelContract', [contractId])
}

/** 0483: post a contract ("Post a contract"): her goods out of her Storage at `from`, the reward held, for another company to carry. */
export function cmdPostContract(
  fromPort: string,
  toPort: string,
  goodId: string,
  qty: number,
  reward: number,
  collateral: number,
  hours: number,
): Promise<RpcResult<{ ok: true; contract: string }>> {
  return call<{ ok: true; contract: string }>('cmdPostContract', [fromPort, toPort, goodId, qty, reward, collateral, hours])
}

/** 0471: the named pirates and their bounties. Dark: `{on: false}`. */
export function worldPirateBounties(): Promise<RpcResult<PirateBounties>> {
  return call<PirateBounties>('worldPirateBounties', [])
}

/** 0339: one pirate ship's card, read at a tap. Refuses E_NOT_FOUND for any other fleet. */
export function worldPirateShipCard(fleetId: string): Promise<RpcResult<PirateShipCard>> {
  return call<PirateShipCard>('worldPirateShipCard', [fleetId])
}

export function worldNpcFleetCard(fleetId: string): Promise<RpcResult<MerchantCard>> {
  return call<MerchantCard>('worldNpcFleetCard', [fleetId])
}

/** INSURANCE (0213) — the caller's insured voyages under way and the last ones the insurance paid on.
 *  Read at the Plans face, never on the beat. The price of insuring a SAIL is the SAIL's own estimate
 *  (`sailEstimate(...).insurance`, from cmd.preview), not a figure of this read. */
export function worldInsurance(): Promise<RpcResult<InsuranceView>> {
  return call<InsuranceView>('worldInsurance', [])
}

/** ONE FLEET'S TRADING (0121) — a merchant's or your own: her newest seven laps stop by stop, the
 *  lap under way, the last real day. Anything else refuses E_NOT_FOUND, as the card does. */
export function worldFleetTrades(fleetId: string): Promise<RpcResult<FleetTrades>> {
  return call<FleetTrades>('worldFleetTrades', [fleetId])
}

/** ONE HARBOUR'S MERCHANTS (0104, owner row 121) — every merchant fleet whose route calls there,
 *  with what she is DOING there and her loop. Asked when a city is opened, not on the beat: the
 *  beat's read is `worldSeaRoster` and it must not grow. Dark: empty. */
export function worldPortMerchants(portId: string): Promise<RpcResult<PortMerchants>> {
  return call<PortMerchants>('worldPortMerchants', [portId])
}

/** THE TOWN HALL (0122/0123) — one harbour's purse, its works, who invested, and what you hold
 *  there. Asked when the tab is open, not on the beat. */
export function worldTownHall(portId: string): Promise<RpcResult<TownHallView>> {
  return call<TownHallView>('worldTownHall', [portId])
}

/** THE CITY'S HISTORY (0278, the month) — the months of giving to one harbour, the current month
 *  first, up to eight past. Asked when the tab is open, not on the beat. */
export function worldCityHistory(portId: string, months: number): Promise<RpcResult<CityHistoryView>> {
  return call<CityHistoryView>('worldCityHistory', [portId, months])
}

/** A good's estimated price at one city (0170), on one side — mid (the chart), ask (where you buy)
 *  or bid (where you sell). The server draws nothing and the client multiplies nothing: this is the
 *  path and its band, served. */
export function worldPriceOutlook(
  portId: string,
  goodId: string,
  slots: number | null,
  side: 'mid' | 'ask' | 'bid',
): Promise<RpcResult<PriceOutlook>> {
  return call<PriceOutlook>('worldPriceOutlook', [portId, goodId, slots, side])
}

/** Why a good's market price at one city is what it is (0185): each term as its multiplier. */
export function worldPriceWhy(portId: string, goodId: string): Promise<RpcResult<PriceWhy>> {
  return call<PriceWhy>('worldPriceWhy', [portId, goodId])
}

/** The sea conditions (0215, docs/SEA_CONDITIONS_AND_REGIONS.md): every zone with the title and wave
 *  resistance it asks, the caller's title, each of her fleets' wave, and whether the conditions bite yet.
 *  The client prints these figures and derives none of them. */
export function worldSeaConditions(): Promise<RpcResult<SeaConditions>> {
  return call<SeaConditions>('worldSeaConditions', [])
}

/** Where each sea lies (0396, `world.sea_zone_map`): the zone raster on the client's own sea grid, run-length coded
 *  by row, and the zone code of each byte value. World data; the map's shading decodes it and decides nothing. */
export function worldSeaZoneMap(): Promise<RpcResult<SeaZoneMap>> {
  return call<SeaZoneMap>('worldSeaZoneMap', [])
}

/** What her hold sells for (0560): every good aboard her own fleet with what she paid and what it fetches now where it is bound. */
export function worldFleetHold(fleetId: string): Promise<RpcResult<FleetHold>> {
  return call<FleetHold>('worldFleetHold', [fleetId])
}

/** The best sale of every good a city sells, for your fleet (0348): the city and the served profit. */
export function worldBestSales(fleetId: string, portId: string): Promise<RpcResult<BestSales>> {
  return call<BestSales>('worldBestSales', [fleetId, portId])
}

/** One good at every city, for your fleet (0171): where it is sold and what it costs, where it is
 *  bought and what you would net. `fromPortId` names the city to buy at; `qty` an amount. */
export function worldGoodBoard(
  goodId: string,
  fleetId: string,
  fromPortId: string | null = null,
  qty: number | null = null,
): Promise<RpcResult<GoodBoard>> {
  return call<GoodBoard>('worldGoodBoard', [goodId, fleetId, fromPortId, qty])
}

/** A PLAN, queued whole or not at all (0175): each line parsed by the one grammar, each queued by the
 *  one enqueuer, then the queue advanced once — what N `cmdIssue` calls would do, without half a plan. */
export function cmdIssueLines(
  fleetId: string,
  lines: readonly PlanLine[],
  expectedVersion: number | null = null,
): Promise<RpcResult<IssueLinesResult>> {
  return call<IssueLinesResult>('cmdIssueLines', [fleetId, lines, expectedVersion])
}

/** HER NEW ROUTE IN PLACE OF WHAT SHE WAS DOING, OR NOTHING (0582, the Map's Sail): her waiting orders are cleared (or, with `turn`,
 *  she is turned where she is) and the lines are queued, in one act. A refusal, or a line refused as it ran at once, takes all of it
 *  back: her old orders stand. No lines: only the clear or the turn. */
export function cmdReplaceLines(
  fleetId: string,
  lines: readonly PlanLine[],
  expectedVersion: number | null = null,
  turn: RouteTurn | null = null,
): Promise<RpcResult<ReplaceLinesResult>> {
  return call<ReplaceLinesResult>('cmdReplaceLines', [fleetId, lines, expectedVersion, turn])
}

/** 0346 (owner row 209, docs/ROUTE_BUILDER.md B1) — a route's legs judged for your fleet (`world.route_legs`): each leg's
 *  days, supplies and `shut` (the one leg judge, voyage.leg_refusal). null when the fleet is not yours. */
export function worldRouteLegs(fleetId: string, legs: readonly RouteLegAsk[]): Promise<RpcResult<RouteLegs | null>> {
  return call<RouteLegs | null>('worldRouteLegs', [fleetId, legs])
}

/** 0360 (owner, 2026-11-13) — what a trip of SAILs takes and costs for your fleet (`world.trip_cost`): the whole time with
 *  the calls on the way, and supplies, wages and dock fees. null when the fleet is not yours. */
export function worldTripCost(fleetId: string, legs: readonly RouteLegAsk[]): Promise<RpcResult<TripCost | null>> {
  return call<TripCost | null>('worldTripCost', [fleetId, legs])
}

/**
 * ONE PRESS MAKES HER READY (0566, owner row 406 Leg 4): crew (the hands she is short of), supplies (full) and repair (to 100 %) for
 * one fleet of yours at a quay, or (`fleetId` null) every fleet of yours in port, through the three existing verbs in that order.
 * `fixes`: the ones asked, null for all three. Each fix answers on its own line: paid with its cost, or refused with its reason
 * (the purse, no yard); a fix that is not due is no line. Refused WHOLE for a fleet not yours, a named fleet not at a quay
 * (`E_NOT_DOCKED`) and an unknown fix word.
 */
export async function cmdMakeReady(fleetId: string | null, fixes: ReadyFix[] | null = null): Promise<RpcResult<MakeReady>> {
  const r = await call<unknown>('cmdMakeReady', [fleetId, fixes, false])
  return r.ok ? ok(readMakeReady(r.value)) : r
}

/** 0566: the same door run and rolled back by the server: the bill before the press, each line's cost or its reason. Nothing moves. */
export async function cmdPreviewMakeReady(fleetId: string | null, fixes: ReadyFix[] | null = null): Promise<RpcResult<MakeReady>> {
  const r = await call<unknown>('cmdPreviewMakeReady', [fleetId, fixes, true])
  return r.ok ? ok(readMakeReady(r.value)) : r
}

/** 0609: goods between her fleet and the city's Storage, AT ONCE. `text` is the order as `cmdIssue` takes it ("STORE wool 49", "TAKE wool
 *  ALL"); the verb runs now, whatever waits in her queue (through `cmdIssue` a STORE was queued behind a standing job's orders and ran
 *  at the far harbour, or never). Refused in the verb's own words; any verb but STORE and TAKE is `E_PARSE`. */
export function cmdMoveStored(fleetId: string, text: string, expectedVersion: number | null = null): Promise<RpcResult<MoveStored>> {
  return call<MoveStored>('cmdMoveStored', [fleetId, text, expectedVersion])
}

/** 0612: PUT EXTRA SUPPLIES ASHORE. The stores her fleet holds over the days she keeps go ashore, for nothing (no coin is paid). The
 *  press names one fleet; refused whole for a fleet not hers. Nothing due is no line. */
export function cmdLandStores(fleetId: string): Promise<RpcResult<LandStores>> {
  return call<LandStores>('cmdLandStores', [fleetId, false])
}

/** 0612: the same door, dry: the lines it would land (`fleetId` null: every fleet of hers in port). Nothing moves. */
export function cmdPreviewLandStores(fleetId: string | null): Promise<RpcResult<LandStores>> {
  return call<LandStores>('cmdPreviewLandStores', [fleetId, true])
}

/** 0609: what her fleets did between two instants (the While away card's own window). `until` null: now. */
export function worldAwayDone(since: string, until: string | null = null): Promise<RpcResult<AwayDone>> {
  return call<AwayDone>('worldAwayDone', [since, until])
}

/** 0566: the danger of a trip she is about to send (`world.course_risk`, the HQ board's own reading): the highest danger level
 *  (1-5) of the waters of the harbours named (16 at most) and the richest bounty pirate there (null with none). */
export function worldCourseRisk(codes: string[]): Promise<RpcResult<HqRisk>> {
  return call<HqRisk>('worldCourseRisk', [codes])
}

/** What your company holds in every city (0176): the register's rows, a share's price now, the dividends. */
export function worldHoldings(): Promise<RpcResult<Holdings>> {
  return call<Holdings>('worldHoldings')
}

/** 0561: the voyage log, the Report's one read: her fleets' last stops, newest first, bundled by stop. `before` is a page's `next_before`. */
export function worldReportLog(before: string | null = null, limit = 50): Promise<RpcResult<ReportLog>> {
  return call<ReportLog>('worldReportLog', [before, limit])
}

/** The report (0286): the company's ledger by the design's sections and by point, over day / week / all. */
export function worldReport(span: ReportSpan = 'week'): Promise<RpcResult<Report>> {
  return call<Report>('worldReport', [span])
}

/** The periods a history graph offers (0316), in the order the picker shows them. */
export const HISTORY_PERIODS: readonly HistoryPeriod[] = ['day', 'week', 'month']

/** One subject's history by period (0316): one daily row per subject, a week and a month are those rows grouped. */
export function worldHistory<P>(what: HistoryWhat, subject: string | null, period: HistoryPeriod): Promise<RpcResult<History<P>>> {
  return call<History<P>>('worldHistory', [what, subject, period])
}

// ── THE STATS TAB (0214): six reads over the fifteen-minute rollup ──────────────────────────────
/** The world's money by holder, this period's and the last day's minted / removed / moved and trade,
 *  and the series over `hours` (1..720). */
/** 0246: `span` (1d 1w 1m 1y all) draws the series from the tier it lives in, as `worldPriceSeries`; null = `hours` of fine rows. */
export function worldStatsOverview(hours: number | null = null, span: PriceSpan | null = null): Promise<RpcResult<StatsOverview>> {
  return call<StatsOverview>('worldStatsOverview', [hours, span])
}
/** Every good across every market that sells it: price and its moves, traded units, stock vs normal. */
export function worldStatsMarkets(): Promise<RpcResult<StatsMarkets>> {
  return call<StatsMarkets>('worldStatsMarkets')
}
/** Every harbour with its purse and day-figures, served to everyone (0223). */
export function worldStatsCities(): Promise<RpcResult<StatsCities>> {
  return call<StatsCities>('worldStatsCities')
}
/** One harbour: its overview and its full detail, served to everyone (0223). */
export function worldStatsCity(portId: string, span: PriceSpan | null = null): Promise<RpcResult<StatsCity>> {
  return call<StatsCity>('worldStatsCity', [portId, span])
}
/** 0305: a harbour's people for the Stats city page: the hall's block plus its rank among all harbours and the kept day of 10-minute steps. {} for a harbour with no population row. */
export function worldStatsCityPeople(portId: string): Promise<RpcResult<StatsCityPeople>> {
  return call<StatsCityPeople>('worldStatsCityPeople', [portId])
}
/** The merchant companies' day: where their fleets are, what they earned, the best and the worst. */
export function worldStatsMerchants(span: PriceSpan | null = null): Promise<RpcResult<StatsMerchants>> {
  return call<StatsMerchants>('worldStatsMerchants', [span])
}
/** 0419: the merchants, the navy, the pirates and the cargo ships, from the newest Stats count and its last 24 hours. */
export function worldStatsFleets(): Promise<RpcResult<StatsFleets>> {
  return call<StatsFleets>('worldStatsFleets')
}
/** 0431: every navy, pirate or cargo ship of one kind, from the newest Stats count: her state and her 7 days, and the kind's 24 h and 7 d. */
export function worldStatsFleetList(kind: StatsFleetKindId): Promise<RpcResult<StatsFleetList>> {
  return call<StatsFleetList>('worldStatsFleetList', [kind])
}
/** 0431: one navy, pirate or cargo ship's Stats page: where she is, her ships, her 24 h and 7 d, her last lines (a cargo ship's gold rows). */
export function worldStatsFleet(fleetId: string): Promise<RpcResult<StatsFleetPage>> {
  return call<StatsFleetPage>('worldStatsFleet', [fleetId])
}
/** Your week — best sales, how much traded — and the leaderboard by rank and name. */
export function worldStatsMe(): Promise<RpcResult<StatsMe>> {
  return call<StatsMe>('worldStatsMe')
}
/** The live figures this second (0224): money by holder, fleets at sea, trades since the last count. */
export function worldStatsNow(): Promise<RpcResult<StatsNow>> {
  return call<StatsNow>('worldStatsNow')
}
/** The news, newest first (0347): `world` (importance 2+) or `cities` (yours); ids above `after`, below `before`. */
export function worldNewsFeed(filter: NewsFilter, after: number | null = null, before: number | null = null, limit = 50): Promise<RpcResult<NewsFeed>> {
  return call<NewsFeed>('worldNewsFeed', [filter, after, before, limit])
}
/** The news a chart is about between two instants (0347); a null bound is open. */
export function worldNewsMarks(chart: NewsChart, portId: string | null, goodId: string | null, from: string | null, to: string | null = null): Promise<RpcResult<NewsMarks>> {
  return call<NewsMarks>('worldNewsMarks', [chart, portId, goodId, from, to])
}
/** Every money move after `after` (0235, owner row 219): both books, newest first, at most `limit`. Null = the newest. */
export function worldMoneyFeed(after: string | null, limit = 50): Promise<RpcResult<MoneyFeed>> {
  return call<MoneyFeed>('worldMoneyFeed', [after, limit])
}

/** 0563 (owner row 406, Leg 3): ONE GOOD ACROSS THE CITIES SHE KNOWS A PRICE OF. Live where a fleet of hers or her HQ gives light, else
 *  the last price a fleet of hers saw, with its age. `fleetId` null: a row names the fleet of hers soonest there (of those carrying the
 *  good, when one does). `sort`: profit, near or price; every row carries every figure, so a face may sort again without asking.
 *  Dark `{on: false}`. */
export function worldGoodPrices(goodId: string, fleetId: string | null = null, sort: GoodPricesSort = 'profit'): Promise<RpcResult<GoodPrices>> {
  return call<GoodPrices>('worldGoodPrices', [goodId, fleetId, sort])
}

/** 0563: her pinned goods and the cap. Dark `{on: false}`. */
export function worldPins(): Promise<RpcResult<PinsView>> {
  return call<PinsView>('worldPins', [])
}

/** 0563: pin a good (`on` true) or take its pin off. Her fleets note a pinned good's price wherever they call. The server judges
 *  (E_PIN_FULL at the cap, E_NOT_IN_USE dark). */
export function cmdPinGood(goodId: string, on: boolean): Promise<RpcResult<PinSet>> {
  return call<PinSet>('cmdPinGood', [goodId, on])
}

/** 0325: the Levels page's one read: tracks, title, room, hulls, and regard while it is lit. */
export function worldLevels(): Promise<RpcResult<LevelsView>> {
  return call<LevelsView>('worldLevels', [])
}

/** Pay the caller's level crossings (0356): one `LEVEL_UP` event and its Reputation gift a level, once ever. Asked by the
 *  shell alone (worldStore), once, when a served level stands above its served mark. */
export function cmdLevelUp(): Promise<RpcResult<{ levels: LevelCrossing[] }>> {
  return call<{ levels: LevelCrossing[] }>('cmdLevelUp', [])
}

/** What the fleet page may offer for this fleet's ships (0321). `on` false while dark: the page draws nothing. */
export function worldShipMoves(fleetId: string): Promise<RpcResult<ShipMoves>> {
  return call<ShipMoves>('worldShipMoves', [fleetId])
}

/** Move a ship into `toFleetId`, or into a new fleet called `newName` (0321). Same port, no orders running; the server judges. */
export function cmdMoveShip(shipId: string, toFleetId: string | null, newName: string | null): Promise<RpcResult<ShipMoved>> {
  return call<ShipMoved>('cmdMoveShip', [shipId, toFleetId, newName])
}

/** The room a company has, and how more opens (0354). `on` false while fleet room is dark: nothing can be bought. */
export function worldHouseRoom(): Promise<RpcResult<HouseRoom>> {
  return call<HouseRoom>('worldHouseRoom', [])
}

/** Buy one step of room, for fleets or for ships in a fleet (0354). The price is the server's; dark it refuses E_NOT_IN_USE. */
export function cmdBuyRoom(kind: 'FLEET' | 'SHIP'): Promise<RpcResult<RoomBought>> {
  return call<RoomBought>('cmdBuyRoom', [kind])
}

/** The Gear face (0424): the starter pieces, their price, and each ship of `fleetId` (yours) with each piece's state. */
export function worldStarterGear(fleetId: string | null): Promise<RpcResult<StarterGear>> {
  return call<StarterGear>('worldStarterGear', [fleetId])
}

/** Buy a starter piece and fit it on a ship of the fleet (0424). The fleet must be docked at a harbour; the server judges the rest. */
export function cmdBuyStarter(fleetId: string, shipId: string, item: string): Promise<RpcResult<StarterBought>> {
  return call<StarterBought>('cmdBuyStarter', [fleetId, shipId, item])
}

/** The Land tab's one read (0455): the party, the skill's jobs as the server judges them now, the home Storage, the tools, who is
 *  on the land. Dark: `{enabled: false}`. */
export function worldLand(skill: string): Promise<RpcResult<LandView>> {
  return call<LandView>('worldLand', [skill])
}

/** Send the party on a job (0455). The server settles first and judges the level, the land's reach and whether the party is home. */
export function cmdLandSend(action: string): Promise<RpcResult<LandDone>> {
  return call<LandDone>('cmdLandSend', [action])
}

/** Collect what has come home (0455): goods into the home Storage, experience into the skill. */
export function cmdLandCollect(): Promise<RpcResult<LandDone>> {
  return call<LandDone>('cmdLandCollect', [])
}

/** Call the party home (0455): it turns back where it is with what it carries. */
export function cmdLandHome(): Promise<RpcResult<LandDone>> {
  return call<LandDone>('cmdLandHome', [])
}

/** Buy a tool for the party at the home city (0455). */
export function cmdLandTool(tool: string): Promise<RpcResult<LandDone>> {
  return call<LandDone>('cmdLandTool', [tool])
}

/** Buy the party's next mule at the home city (0458): more packs a trip from the next Send. */
export function cmdLandPack(): Promise<RpcResult<LandDone>> {
  return call<LandDone>('cmdLandPack', [])
}

/** Repeat on or off (0458): on, the party goes out again by itself; off, the trip under way is its last. */
export function cmdLandRepeat(on: boolean): Promise<RpcResult<LandDone>> {
  return call<LandDone>('cmdLandRepeat', [on])
}

/** Rename your company (0503). The name's rule is the server's (`public.company_name_refusal`, the one a founding is judged by); the
 *  first rename is free and a later one is refused in plain words until the owner decides the payment. */
export function cmdRenameCompany(name: string): Promise<RpcResult<CompanyRenamed>> {
  return call<CompanyRenamed>('cmdRenameCompany', [name])
}

/**
 * Report a problem (0577), signed in or out: the text, and a name and an email when signed out. The rate limit and the words of a refusal
 * are the server's.
 *
 * THE ONE DOOR A SIGNED-OUT VISITOR KNOCKS ON, so the one call that can come before the world is opened (live/worldStore.ts chooses the
 * server only after sign-in). It makes sure of the server itself: until 2026-12-21 a report from the sign-in screen of the live game
 * answered E_NO_BACKEND and was never sent. Choosing is idempotent (init.ts); a server that cannot be chosen answers as a fault.
 */
export async function cmdReportProblem(text: string, name: string | null, email: string | null): Promise<RpcResult<ProblemReported>> {
  if (!currentBackend()) {
    try {
      await initRpc()
    } catch (err) {
      return refused(fromError(err))
    }
  }
  return call<ProblemReported>('cmdReportProblem', [text, name, email])
}

/** What opening your next HQ in a city asks, and why not now (0512). */
export function worldHqOpen(port: string): Promise<RpcResult<HqOpenView>> {
  return call<HqOpenView>('worldHqOpen', [port])
}

/** Open your next HQ in a city (0512): its gold to that city, the Reputation spent. The server judges every need. */
export function cmdOpenHq(port: string): Promise<RpcResult<HqOpened>> {
  return call<HqOpened>('cmdOpenHq', [port])
}

/** The chart in squares as your company sees it (0591): the world's open squares and the ones you opened; null while the squares are dark. */
export function worldMySquares(): Promise<RpcResult<MySquares>> {
  return call<MySquares>('worldMySquares', [])
}

/** What opening one map square asks and brings (0591): its price, its harbours, and the server's reason when you cannot. */
export function worldSquareOffer(square: string): Promise<RpcResult<SquareOffer>> {
  return call<SquareOffer>('worldSquareOffer', [square])
}

/** Open one map square for coins (0591). The server judges: it must touch your map and your purse must cover its price. */
export function cmdOpenSquare(square: string): Promise<RpcResult<SquareOpened>> {
  return call<SquareOpened>('cmdOpenSquare', [square])
}

/** Close your company and found again (0509). `confirm` is your company's name, typed; the new name and country are the server's to judge. */
export function cmdRestartCompany(confirm: string, name: string, nation: string): Promise<RpcResult<CompanyRestarted>> {
  return call<CompanyRestarted>('cmdRestartCompany', [confirm, name, nation])
}

/** Rename a fleet of yours (0354). The name's rules are the server's: 3 to 24 letters, not one you already use. */
export function cmdRenameFleet(fleetId: string, name: string): Promise<RpcResult<FleetRenamed>> {
  return call<FleetRenamed>('cmdRenameFleet', [fleetId, name])
}

/** The caller's armadas (0367): groups of two to six of her fleets that sail and meet a raid as one. */
export function worldArmadas(): Promise<RpcResult<Armadas>> {
  return call<Armadas>('worldArmadas', [])
}

/** Form an armada of these fleets (0367); the first is the flagship fleet. All docked in one port; the server judges. */
export function cmdArmadaForm(fleetIds: readonly string[], name: string): Promise<RpcResult<ArmadaFormed>> {
  return call<ArmadaFormed>('cmdArmadaForm', [fleetIds, name])
}

/** Disband an armada (0367). Anywhere, at any time. */
export function cmdArmadaDisband(armadaId: string): Promise<RpcResult<ArmadaDisbanded>> {
  return call<ArmadaDisbanded>('cmdArmadaDisband', [armadaId])
}

/** Send an armada to a port on one order (0367): every fleet or none. */
export function cmdArmadaSail(armadaId: string, dest: string, path: [number, number][] | null, insured: boolean): Promise<RpcResult<ArmadaSailed>> {
  return call<ArmadaSailed>('cmdArmadaSail', [armadaId, dest, path, insured])
}

/** What `cmdArmadaSail` would do (0367): the same order run and thrown away: its arrival, speed and cost, or the refusal it would give. */
export function cmdPreviewArmadaSail(armadaId: string, dest: string, path: [number, number][] | null, insured: boolean): Promise<RpcResult<ArmadaSailed>> {
  return call<ArmadaSailed>('cmdPreviewArmadaSail', [armadaId, dest, path, insured])
}

/** What `cmdAttack` would do (0327): the real attack, rolled back: the words, or the refusal it would give. */
export async function cmdPreviewAttack(fleetId: string, targetId: string): Promise<RpcResult<AttackReceipt>> {
  const r = await call<{ estimate: AttackReceipt }>('cmdPreviewAttack', [fleetId, targetId])
  return r.ok ? ok(r.value.estimate) : r
}

/** Set a fleet's standing order when raiders close (0353): FIGHT, FLEE or PAY. It takes hold at her next departure. */
export function cmdRaidOrder(fleetId: string, order: RaidOrderWord): Promise<RpcResult<{ order: RaidOrderWord }>> {
  return call<{ order: RaidOrderWord }>('cmdRaidOrder', [fleetId, order])
}

/** The read beside the order's picker (0353): her order, her guns, her slip, what Pay costs, the raiders' word by danger. */
export function worldRaidRead(fleetId: string): Promise<RpcResult<RaidRead>> {
  return call<RaidRead>('worldRaidRead', [fleetId])
}

/** Her stance in a battle fought round by round (0357): FIGHT or FLEE. It takes hold from the next round. */
export function cmdBattleStance(battleId: string, stance: BattleStanceWord): Promise<RpcResult<BattleStanceReceipt>> {
  return call<BattleStanceReceipt>('cmdBattleStance', [battleId, stance])
}

/** The read the battle card polls (0357): her fleet's battle, its clock, her stance and the log so far. */
export function worldBattle(fleetId: string): Promise<RpcResult<BattleRead>> {
  return call<BattleRead>('worldBattle', [fleetId])
}

/** Every battle being fought, for the map's rings (0364). */
export function worldFights(): Promise<RpcResult<FightsRead>> {
  return call<FightsRead>('worldFights', [])
}

/** Any battle's log, for a watcher (0364): `world.battle`'s shape with `watch` true. */
export function worldFight(battleId: string): Promise<RpcResult<BattleRead>> {
  return call<BattleRead>('worldFight', [battleId])
}

/** A battle fought tick by tick (0435): its timeline, for the battle screen. Any signed-in reader. */
export function worldBattleTicks(battleId: string): Promise<RpcResult<BattleTicksRead>> {
  return call<BattleTicksRead>('worldBattleTicks', [battleId])
}

/** The battle closes now if its timeline's end has come (0435); the screen calls it when its playback ends. */
export function cmdBattleEnd(battleId: string): Promise<RpcResult<BattleEndReceipt>> {
  return call<BattleEndReceipt>('cmdBattleEnd', [battleId])
}

/** Your fleet attacks a cargo ship (0327). A battle opens; its end comes as a report. */
export function cmdAttack(fleetId: string, targetId: string, expectedVersion: number | null): Promise<RpcResult<AttackReceipt>> {
  return call<AttackReceipt>('cmdAttack', [fleetId, targetId, expectedVersion])
}

/** What `cmdTow` would do (0152) — the real tow, rolled back — or the refusal it would give
 *  (E_NOT_WRECKED, E_NOT_AT_PORT, E_NO_YARD, E_TOW_FUNDS with have / need in ducats). */
export async function cmdPreviewTow(fleetId: string): Promise<RpcResult<TowReceipt>> {
  const r = await call<{ estimate: TowReceipt }>('cmdPreviewTow', [fleetId])
  return r.ok ? ok(r.value.estimate) : r
}

/** Tow your wrecked fleet to the nearest harbour with a shipyard (0152); it lies docked there. */
export function cmdTow(fleetId: string, expectedVersion: number | null): Promise<RpcResult<TowReceipt>> {
  return call<TowReceipt>('cmdTow', [fleetId, expectedVersion])
}

/** What `cmdInvest` would do — the real buy, rolled back — or the refusal it would give
 *  (E_NOT_DOCKED, E_OVERSUBSCRIBED with have / need in shares, E_INVEST_MIN, …). */
export async function cmdPreviewInvest(portId: string, kind: WorkKind, shares: number): Promise<RpcResult<InvestReceipt>> {
  const r = await call<{ estimate: InvestReceipt }>('cmdPreviewInvest', [portId, kind, shares])
  return r.ok ? ok(r.value.estimate) : r
}

/** Buy `shares` of a city's next level of `kind` — your company pays the city; only while a fleet of
 *  yours lies docked there. */
export function cmdInvest(portId: string, kind: WorkKind, shares: number): Promise<RpcResult<InvestReceipt>> {
  return call<InvestReceipt>('cmdInvest', [portId, kind, shares])
}

/** EVERY HARBOUR'S FLAG (0143) — the country that holds it today and whether it is a home city.
 *  Read at the open, once an hour, and when a city panel opens; flags change once a day. */
export function worldAllegiance(): Promise<RpcResult<AllegianceView>> {
  return call<AllegianceView>('worldAllegiance', [])
}

/** Your company changes its country (0143) — once every seven days; it moves no money. */
export function cmdChangeCountry(nationCode: string): Promise<RpcResult<CountryChanged>> {
  return call<CountryChanged>('cmdChangeCountry', [nationCode])
}

/** What `cmdDonate` would do — the real gift, rolled back — or the refusal it would give
 *  (E_NOT_DOCKED, E_NOT_OFFERED, E_DONATE_MIN, E_DAY_CAP with the room left, …). */
export async function cmdPreviewDonate(portId: string, coin: number): Promise<RpcResult<DonateReceipt>> {
  const r = await call<{ estimate: DonateReceipt }>('cmdPreviewDonate', [portId, coin])
  return r.ok ? ok(r.value.estimate) : r
}

/** Give a city `coin` (0144) — it lands in the city's purse and counts as influence for your
 *  country there; only while a fleet of yours lies docked there. */
export function cmdDonate(portId: string, coin: number): Promise<RpcResult<DonateReceipt>> {
  return call<DonateReceipt>('cmdDonate', [portId, coin])
}

/** Pay a fine at a capital (0319): the server holds `coin` to what is owed and to your purse, and says what it took. */
export function cmdPayFine(portId: string, coin: number): Promise<RpcResult<FineReceipt>> {
  return call<FineReceipt>('cmdPayFine', [portId, coin])
}

/** The mayor sets the city's profit tax (0147) — 0 to the cap, once a day. */
export function cmdSetTax(portId: string, rate: number): Promise<RpcResult<TaxSet>> {
  return call<TaxSet>('cmdSetTax', [portId, rate])
}

/** Rank's Countries board (0148) — every country's cities and its biggest givers. */
export function worldNationStandings(): Promise<RpcResult<NationStandings>> {
  return call<NationStandings>('worldNationStandings', [])
}

/** Rank's houses' board (0467) — the merchant houses and the companies, by this week's profit. Dark: `{on: false}`. */
export function worldHousesWeek(): Promise<RpcResult<HousesWeek>> {
  return call<HousesWeek>('worldHousesWeek', [])
}

/** The world events (0469) — every famine, festival and blockade running or announced. Dark: `{on: false}`. */
export function worldWorldEvents(): Promise<RpcResult<WorldEvents>> {
  return call<WorldEvents>('worldWorldEvents', [])
}
