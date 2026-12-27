// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE RPC CONTRACT — typed from the SQL, not from the design document
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Every field below was read out of supabase/migrations/ and then CONFIRMED against the payload a
// live chain actually returned (tests/rpc.surface.spec.ts asserts these shapes at runtime, so a
// migration that renames a key turns a spec red instead of turning a screen blank).
//
// Where DESIGN.md and the SQL disagree, THE SQL WINS and the difference is noted here:
//
//   * `world.snapshot()` carries NO player. The house's name, level, reputation and tax relief are
//     not served by any V0 read; `world.ledger()` serves the purse (`ducats`) and nothing else
//     about the player: the house's name, level and reputation are not served — see README §4.
//   * `world.market()` prices from `world.price()`, which returns ask/bid/mid. The fixture's
//     PortGood carries authored `affinity`, `drift`, `seasonMod`, `history7` and `event`; NONE of
//     those cross the RPC boundary. Price is derived server-side and the client is told the price.
//   * A port carries `crew_pool` but no crew RATE, no water/food price and no repair rate; those
//     live in world_config, which snapshot() serves only as an allow-list (no provisioning prices
//     in it). PROVISION/HIRE/REPAIR are priced by the server when the order runs.
//   * Fields are snake_case, because they are Postgres columns and a renaming layer in between
//     would be a second authority for what a field is called.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

// The refusal's two numbers are declared where a refusal is declared (result.ts), not a second
// time here — an order row carries the same shape the envelope does, because it is the same thing.
import type { Refusal, RefusalFigures } from './result'

// ── world.snapshot() ───────────────────────────────────────────────────────────────────────────

export interface SnapshotPort {
  id: string
  code: string
  name: string
  country: string
  /** Nation CODE (`PRT`), not id. Null where a port has no nation row. */
  nation: string | null
  lat: number
  lon: number
  /** Sea NAME, e.g. `Atlântico Ibérico`. */
  sea: string
  /** Region CODE, e.g. `IBE`. */
  region: string
  culture: string
  size_tier: number
  max_draft: number
  has_yard: boolean
  yard_tier: number
  has_academy: boolean
  /**
   * 0067 — WHAT THIS CITY KEEPS. A building is a row `(port, kind, tier)`, not a column, so a
   * seventh building is an INSERT and not a new field here. `has_yard` and `has_academy` above are
   * still the AUTHORED truth in `data/ports.json`; these rows are derived from them, and they are
   * what the game READS — a tier a player raises has nowhere to live in a boolean.
   *
   * Ask it through `src/domain/port` and never by hand: three screens used to each carry their own
   * `port.has_yard` check.
   */
  buildings: readonly PortBuilding[]
  is_ice_closed: boolean
  /** 0..0.08 — the Mayor's market tax (DESIGN H.3). */
  tax_rate: number
  crew_pool: number
  dev_industry: number
  dev_commerce: number
  dev_military: number
  /** 0036: HARBOUR is a settlement with a shore; SEA_PLACE is a named location in open water —
   *  same graph, same router, same arrival, and NOTHING ashore. The one served answer to
   *  "is there a quay here?" — a screen never derives it from other fields. */
  kind: 'HARBOUR' | 'SEA_PLACE'
  /** 0036: the lookout's line for a SEA_PLACE (the LANDFALL report speaks it); null for harbours. */
  approach: string | null
  /** 0076 — the one point of open water this port is reached from. See {@link PortRoadstead}. */
  roadstead: PortRoadstead
}

/**
 * 0076 — THE ROADSTEAD: the one point of open water a port is reached from, and how far off the
 * quay it lies. Two columns on `public.sea_reaches`, measured off the raster by the one snap rule
 * (`voyage.water_roadstead`), served on every port.
 *
 * IT IS NOT AN "ANCHORAGE". That word is already taken twice on this side of the wire —
 * `PortRole = 'anchorage'` on the chart means *one of your fleets lies in this port*, and
 * `FleetView.anchor` is a fleet's held sea point. A second meaning for it is the defect
 * `docs/NO_SPAGHETTI.md` §7B exists to prevent.
 *
 * NEVER NULL, and there is no fallback arm anywhere in the client for one: 0076 asserts a
 * `sea_reaches` row for every port — and asserts the port count is non-zero first, so the check
 * cannot pass over nothing — before anything relies on it.
 *
 * WHY IT MATTERS ON THE CLIENT: `cmd.do_sail` takes these two numbers as the course's endpoints
 * and grants a flat 25 nm of slack at each end. A client that still proposed a course from the
 * QUAY would hand the server a line beginning up to 67.7 nm from where it verifies she lies, and
 * every order for a port snapping further than `course_join_nm` (15 nm) would come back
 * `E_OFF_COURSE` — 139 of the world's 238 places, Lisbon among them. `src/domain/passage` is the
 * one module that reads it for that purpose.
 */
export interface PortRoadstead {
  lat: number
  lon: number
  /** How far the roads lie off the quay, in nautical miles (`sea_reaches.snap_nm`). 0 for a port
   *  whose own cell is sailable water: she IS her own roadstead, and that is the correct answer
   *  rather than a missing one (DESIGN_ROADSTEAD §2.4). */
  nm: number
}

/**
 * HOW RARE A GOOD IS — a SERVED word, decided by exactly one server function (0032's
 * `public.good_rarity`: how many ports produce the good, put through one threshold law). The
 * client renders it (`RarityMark` in the design system) and never computes it: a tier derived
 * client-side from price or producer counts would be a second authority that drifts the day
 * either input moves. It measures scarcity of SOURCE, not price — in this world every port
 * trades every good, so gold (22 producing ports) is dear and common, while glassware (one
 * port) is mid-priced and exotic.
 */
export type GoodRarity = 'common' | 'uncommon' | 'rare' | 'exotic'

/**
 * A TRADE GOOD'S PREMIUM CLASS — a SERVED number, 1 (basic) to 5 (luxury), decided by exactly one
 * server rule (0294's `public.good_class`: 1 plus the number of `good_class_edges` at or below the
 * good's base value). The client draws it (`GoodClassMark` in the design system) and never computes
 * it: a class derived here from `base_value` would be a second authority that drifts the day the
 * owner tunes the knob. It is a third idea, not a re-statement of the other two on the same row:
 * `rarity` is how few harbours MAKE the good, `tier` how it is produced (raw, or made in the Forge),
 * `class` how much a ton of it is WORTH — gold is dear and common, glassware is cheap and exotic.
 */
export type GoodClass = 1 | 2 | 3 | 4 | 5

export interface SnapshotGood {
  id: string
  code: string
  /** Historical local form — the name the market table prints. */
  name: string
  base_value: number
  bulk: number
  category: string
  perishable_pct_day: number
  /** Served by 0032 — see GoodRarity. Optional so the client does not break against a server
   *  that predates it (the same contract `VerbSpec.note` states for 0021). */
  rarity?: GoodRarity
  /** 0294 — the premium class, 1 (basic) to 5 (luxury); see GoodClass. Optional for the serve-order
   *  reason rarity is: a server older than this build serves none, and the client then draws NOTHING
   *  for it — never a class guessed from `base_value`. */
  class?: GoodClass
  /** 0281 (0280's column): 0 = a raw material a city produces, 1-3 = a crafted good the Forge
   *  makes from raw ingredients. Optional for the serve-order reason rarity is. */
  tier?: number
  /** 0281: `tier = 0`, served rather than derived by the client (0280's generated column). */
  is_raw?: boolean
  /** Cultures that will NOT trade it. Empty = traded everywhere (DESIGN B.4). */
  culture_mask: string[]
}

/** 0332: which ship of a crown's this class is (`public.crown_classes`, from the knobs). A label: no rule reads it. */
export type CrownHull = 'CARGO' | 'NAVY'

/** `to_jsonb(ship_classes)` — the whole row, so every column is here. */
export interface SnapshotShipClass {
  id: string
  code: string
  name: string
  family: string
  rig: string
  hold: number
  crew_required: number
  crew_max: number
  speed_kn: number
  durability: number
  guns: number
  draft: number
  build_hours: number
  build_cost: number
  tier: number
  /** 0074 / 0215 — what a hull fights and sails with, as the shipwright rates her (the class's own figures: no gear, no skill, no captain).
   *  Columns of the row, so they have ridden the snapshot since 0074; typed here since 0366, whose hulls are chosen by them. */
  armour?: number
  attack?: number
  accuracy?: number
  reach?: number
  sighting?: number
  /** 0215 — wave resistance (`ship_classes.wave`). */
  wave?: number
  /** 0130 — the shipbuilding line (`ship_lines.code`, e.g. "PRT"). Optional for the serve-order
   *  reason: a server before 0130 sends no key. */
  line?: string | null
  /** 0130 — the nation code whose flag the hull is shown under (the line's home nation), resolved
   *  through `nationByCode`. */
  line_nation?: string | null
  /** 0332 — a crown's ship; the key is absent on every other class. */
  crown?: CrownHull
  /** 0135 — `class_profile.size`: 1 small · 2 light · 3 medium · 4 heavy · 5 capital · 6 flagship. */
  size?: number | null
  /** 0135 — `class_profile.role`: trade · combat · explorer · support. */
  role?: string | null
  /** 0135 — `class_profile.tech`: T1 · T2 · F (famous). */
  tech?: string | null
}

/** The allow-listed knobs. `world_secret` is NOT among them and 0009 asserts that by value. */
export interface SnapshotConfig {
  /** THE CLOCK'S ONE RATE (DESIGN D.1): 192 since 0413, so a voyage-day is 86_400 / 192 = 450 real
   *  seconds. It governs sailing, provisions, wages and hazard checkpoints: everything
   *  `formatVoyageDays` prints. Read through lib/format `setServedClock`, never retyped. */
  time_compression: number
  /** 0413: a day of the game's clock (the top bar's date and hour, the Sun) is this many voyage-days
   *  (8): 86_400 x this / time_compression real seconds, one hour. Absent before 0413. */
  clock_voyage_days?: number
  /** 0413: where the game's clock stood when its rate last moved (public.clock_set): `day` is days
   *  since 1 January 1500 with the hour as its fraction, at the instant `at`. `{}` or absent: none. */
  clock_anchor?: { at?: string; day?: number; was?: number; is?: number } | null
  /** THE CALENDAR CLOCK (DESIGN D.1), served from 0028. How many REAL seconds one game-day is, the
   *  market's tick: 60 since 2026-10-30. It governs the daily trade cap and stock regeneration. A
   *  figure a person reads as a day is a REAL day and never comes from this (0312, 0317).
   *
   *  IT IS A DIFFERENT RATE FROM `time_compression`, AND THAT IS THE POINT. Both clocks call their
   *  unit a "day" and they are not the same length: a voyage-day is minutes, a game-day is the
   *  best part of an hour. Until 0028 only the voyage clock crossed the wire, so a screen served a
   *  figure in game-days could either print it on the wrong clock or not at all — and PortFair
   *  correctly printed not at all. Never convert one with the other's constant. */
  game_day_seconds: number
  order_queue_max: number
  fleet_max: number
  ship_max: number
  endurance_margin: number
  trade_step_tuns: number
  water_per_crew_day: number
  food_per_crew_day: number
  wage_per_crew_day: number
  /** The radius the reach table and the trade scan work in. The two advice bands that used to sit
   *  beside it left with the comparison itself in 0071 — there is no cut left to agree with. */
  neighbour_radius_nm: number
  /** 0455: THE LAND'S SWITCH (world_config land_enabled). False: the Land tab is not on the bar and every land door refuses.
   *  Absent before 0455. */
  land_enabled?: boolean
  /** 0492's switch (world_config assign_home_enabled), for the day a snapshot serves it: NO READ SERVES IT TODAY, so it is absent,
   *  and the Assign sheet then learns the switch from the door itself (corp/AssignSheet.tsx `useHomeDoor`). */
  assign_home_enabled?: boolean
  /** 0568's switch (world_config bring_home_enabled), for the day a snapshot serves it: NO READ SERVES IT TODAY, so it is absent, and
   *  the Cargo tab asks the door itself once (live/useBringHome.ts `useBringHomeDoor`). */
  bring_home_enabled?: boolean
}

export interface VerbArg {
  name: string
  /** `fleet` | `port` | `good` | `qty` | `price` | `number` | `enum` | `flag`. */
  type: string
  required: boolean
  /** The word that introduces this argument, e.g. `TO`, `VIA`, `AT`. */
  keyword?: string
  repeat?: boolean
  values?: string[]
  default?: string | number
  op?: string
}

export interface VerbSpec {
  verb: string
  args: VerbArg[]
  /** ONE LINE, 30-60 characters, in a captain's voice — "Put to sea and make for another port."
   *  It is printed on the verb's card, so it has to fit one. Migration 0021 cut these from 85-242
   *  characters (1,212 across the eight verbs, down to 309) after the owner's "too long
   *  explanation. this is a game, make it so." */
  help: string
  /** THE FINE PRINT THAT USED TO BE INSIDE `help`, and is still true: that a big order walks a
   *  stepped book ten tuns at a time, that FULL fills the stores, that hands beyond the idle men
   *  cost two and a half times. It belongs behind the info dot, never on the card.
   *
   *  Optional because it is served by 0021 onward and the client must not break against a server
   *  that predates it. 0021 PROVES each mechanic moved here rather than being deleted — it
   *  requires six phrases present in the old `help` to be present in the new `note`. */
  note?: string
}

/**
 * A NATION, served as a catalogue from 0028 — the one place a nation CODE becomes a name.
 *
 * Every payload in this game that mentions a nation says its code and only its code:
 * `SnapshotPort.nation`, `StandingRow.nation`. Before 0028 nothing on the wire could turn one into
 * a name, so a screen could only print "PRT" or grow its own lookup table — and a client-side
 * code -> name table is the second authority `portNameOf` (src/live/worldStore.ts:192-208) exists to
 * prevent, after the port version of it had been hand-written seven times.
 *
 * `PlayerHouse.nation_name` is still served beside your own house's `nation`, and 0028 asserts the
 * two say the same word, so the convenience field cannot drift away from this catalogue.
 */
export interface SnapshotNation {
  id: string
  code: string
  /** The name a player is shown. "Portugal", never "PRT". */
  name: string
  flag_char: string
  /** The port CODE of the capital, resolvable through `portByCode`. Null where none is authored. */
  capital: string | null
  /** GP1 (0187, docs/GREAT_POWERS.md): one of the great powers - the ten, and since W16 (0338) the pirates. The other
   *  thirteen are LOCAL RULERS of the cities they founded: never offered, never on the Countries board. */
  great: boolean
  /** W16 (0338): a great power a company may sail for (public.nation_joinable): the ten, and the pirates only when the
   *  owner sets `pirates_joinable`. The country picker lists exactly these; `great` is the Codex's word, not the picker's. */
  joinable: boolean
  /** 0512: a new company may choose it (cmd.found_house: joinable, and of Europe). */
  foundable: boolean
  /** 0380: the pirate power (public.pirate_power), the one great power with no crown: at war with every country. Optional: a
   *  server before 0380 does not serve it, and the picker then says nothing more than it did. */
  pirate?: boolean
}

export interface WorldSnapshot {
  ports: SnapshotPort[]
  goods: SnapshotGood[]
  /** DESIGN B.1, served from 0028. The one reading of what a nation code is called. */
  nations: SnapshotNation[]
  /** 0067 — what each kind of building is CALLED and what it DOES, once for the whole world. The
   *  names live with the buildings, never hard-coded on a screen. */
  building_kinds: SnapshotBuildingKind[]
  ship_classes: SnapshotShipClass[]
  config: SnapshotConfig
  /** The same eight verbs `cmd.verb_schema()` serves — one grammar, delivered with the world. */
  verbs: VerbSpec[]
  /** 0570 (owner row 413): THE MAP IN SQUARES, while the owner's switch `map_squares_on` is lit; null (or absent, before
   *  0570) when the chart is the whole world. Read only through src/chart/squares.ts `readMapSquares`. */
  map_squares?: SnapshotMapSquares | null
}

/** 0591 — `world.my_squares()`: the chart in squares as the caller's company sees it, in the snapshot's shape (read only through
 *  src/chart/squares.ts `readMapSquares`), with her next square's `price` and, on a shut square that touches her map and is of use
 *  to her, `for_sale`, `harbours` and `use` ('ports' or 'step'). Null while the squares are dark. */
export type MySquares = (SnapshotMapSquares & { company: boolean; price: number | null }) | null

/** 0591 — `world.square_offer(square)`: what opening one square asks and brings. `reach`: how many of its `harbours` a ship of hers
 *  could sail to at once. `refusal` null: the press would open it; else the door's own reason. */
export type SquareOffer =
  | { on: false }
  | { on: true; square: null }
  | {
      on: true
      square: string
      name: string
      open: boolean
      price: number | null
      harbours: number
      reach: number
      /** What the square would be to her: 'ports', 'step' (no harbour, leads to a square of ports) or 'none'; null with no company. */
      use: 'ports' | 'step' | 'none' | null
      refusal: { code: string; sentence: string; figures?: RefusalFigures } | null
      /** 0592: null when a ship she owns could use the square; else her best wave resistance and the least that would do. The square
       *  is still sold (a ship sold to her would do): the tray says this before she pays. Absent on a server before 0592. */
      hull?: { wave: number; needs_wave: number } | null
    }

/** 0591 — `cmd.open_square(square)`: the square opened, what it cost (the `step`th of her ladder), her purse after, and her chart as it now stands. */
export interface SquareOpened {
  square: string
  name: string
  price: number
  step: number
  purse: number
  squares: MySquares
}

/** 0570: the world in squares of `size` degrees, each by its south-west corner; `open` is the owner's. */
export interface SnapshotMapSquares {
  size: number
  squares: { id: string; name: string; lat: number; lon: number; open: boolean }[]
}

// ── world.sea_raster() / world.reach(port) — the free sea (0039) ───────────────────────────────

/** The navigable-water raster, packed. Unpack through `src/lib/sea` (`navFromServed`) — the one
 *  reading of the format on this side of the wire. */
export interface SeaRasterPayload {
  cols: number
  rows: number
  cell_deg: number
  bits_per_cell: number
  cells_base64: string
}

/** One place's sailed distances to everywhere: `{ code: nm }`, plus its own water approach. */
export interface ReachPayload {
  from: string
  snap_nm: number
  reaches: Record<string, number>
}

// ── world.market(port) ─────────────────────────────────────────────────────────────────────────

export interface MarketPort {
  id: string
  code: string
  name: string
  tax_rate: number
  /** Half-spread, derived from dev_commerce (DESIGN G.1). */
  spread: number
  culture: string
  dev_commerce: number
}

// ── world.inn(port) — who is drinking here today (0073) ────────────────────────────────────────

// ── world.captain_card(officer) — what a captain IS (0156, K4; docs/SKILLS_AND_CAPTAINS.md §4) ────

/** One trait a captain KNOWS, in the server's words. `lines` is what it does ("+7.5% speed"); only her
 *  job (the first) can be `in_use` today, and only if a rule reads it — otherwise `note` says why
 *  ("Not in use yet." / "Works when combat arrives." — the latter not served once `combat_bite` is on, 0168).
 *  `uses`: within her grade's trait slots. */
export interface CaptainTrait {
  code: string
  word: string
  focus_word: string
  pct: number
  lines: string[]
  uses: boolean
  in_use: boolean
  note: string | null
}

/** The card world.inn and world.officers compose onto every captain. Optional for the serve-order
 *  reason: a server before 0156 sends none of these keys. */
export interface CaptainCard {
  /** C / B / A / S (`captain_grades`), and its place on the ladder (C 1 … S 4). */
  grade?: string
  grade_ord?: number
  /** Traits in use at once, and traits known, at her grade (S: 5 / 10). */
  slots?: number
  known?: number
  /** Her job — a trait code — and its word ("Gem trader"). */
  job?: string
  job_word?: string
  focus?: string
  /** "Exploration" / "Trading" / "Combat". */
  focus_word?: string
  traits?: CaptainTrait[]
  languages?: string[]
  /** "Speaks Portuguese, Spanish" — the server's sentence. */
  speaks?: string
}

/** One officer in the room. `signed` is whether you already keep her, so nothing is offered twice. */
export interface InnGuest extends CaptainCard {
  code: string
  name: string
  /** Her job's code (0156: any of the 25 traits, not only the four live jobs). */
  specialty: string
  bonus_pct: number
  wage: number
  blurb: string
  /** Her nation's name, or null for someone who belongs to no crown. */
  nation: string | null
  /** The port she calls home — which is why she is likelier to be found near it. */
  home: string | null
  signed: boolean
}

export interface InnView {
  port_id: string
  has_inn: boolean
  /** The world's own day. Present so a screen can say WHEN this room was true. */
  game_day: number
  /** 0119 — which quarter hour's room this is (`world.inn_shift`). Optional for the serve-order
   *  reason: a server before 0119 sends no key. */
  shift?: number
  /** 0119 — ISO instant this room turns over and the captains move. Absent before 0119. */
  turns_at?: string
  present: InnGuest[]
}

// ── world.building_yard(port) — what this yard can lay down (0072) ─────────────────────────────

/** One material a hull wants, and how much of it is ashore in this city. */
export interface HullMaterial {
  /** The good's code, or the fitting's. */
  code: string
  name: string
  qty: number
  /** How much you keep HERE — in the warehouse for a good, in your store for a fitting. */
  have: number
}

export interface YardHull {
  /** `ship_classes.code`. */
  class: string
  name: string
  tier: number
  note: string
  /** The yard tier she wants. */
  yard_tier: number
  /** The yard's LABOUR, in ducats — not the price of a ship. */
  ducats: number
  hold: number
  speed_kn: number
  crew_required: number
  durability: number
  draft: number
  /** 0276 — how far (per cent, ±) a NEW hull of this class may stray from the figures above (the
   *  normal band, `public.ship_variety_band`; the rare Poor and Fine go beyond). The yard says it
   *  before you build; the roll itself stays blind. Absent from a server older than 0276. */
  variety_pct?: number
  /** Whether THIS yard is good enough — its tier AND (0130) its country. The server's rule,
   *  never re-derived here. */
  buildable: boolean
  /** 0130 — the hull's line code, its name ("The Netherlands"), and the nation code whose flag it
   *  is shown under. Optional: a server before 0130 sends none. */
  line?: string | null
  line_name?: string | null
  line_nation?: string | null
  /** 0332 — a crown's ship; the key is absent on every other hull. */
  crown?: CrownHull
  /** 0130 — the tier half of `buildable`: this yard's level is high enough. */
  tier_ok?: boolean
  /** 0130 — the country half: null where this port's country builds the hull, else the server's
   *  own refusal sentence (`public.yard_wrong_country`, the one cmd.do_build raises as E_WRONG_YARD).
   *  Printed as served, never rebuilt here. */
  wrong_yard?: string | null
  /** 0133 — the skills this hull needs that you lack: cmd.do_build's own E_NEEDS_SKILL sentence
   *  ("Nau / Carrack needs Portuguese Medium Hulls IV"), or null. `buildable` already folds it in.
   *  Printed as served. Optional: a server before 0133 sends none; null while skills do not bite. */
  needs?: string | null
  /** 0159 — `class_profile.tech` (T1 · T2 · F), for the yard's T2 badge. Optional: a server before 0159 sends none. */
  tech?: string | null
  /** 0166 — a famous ship (tech F) the company already keeps: cmd.do_build's own E_FAMOUS_HELD sentence
   *  ("Golden Hind is a famous ship, and a company keeps only one of each: yours is the Pelican."), served only
   *  where it applies; `buildable` already folds it in. Printed as served. */
  famous_held?: string
  /** 0184 — a hull a part of which no workshop makes (a famous ship while her famous gear waits on the owner):
   *  cmd.do_build's own E_NOT_BUILDABLE sentence (public.hull_unmade), served only where it applies;
   *  `buildable` already folds it in. Printed as served. */
  unmade?: string
  goods: HullMaterial[]
  items: HullMaterial[]
}

export interface BuildingYardView {
  port_id: string
  /** This city's building-yard tier, or null where it lays down nothing. */
  tier: number | null
  hulls: YardHull[]
  /** 0465 — the yard takes an order: served ONLY while yard_order_enabled is lit (absent dark, so no Order is offered). */
  order?: YardOrderCard
}

/** 0465 — an order a company keeps at a yard (public.hull_orders), as world.building_yard serves it. */
export interface YardOrder {
  id: string
  /** `ship_classes.code` and the class's served name. */
  class: string
  name: string
  price: number
  ordered_at: string
  ready_at: string
  /** Whether ready_at has passed, at the read's instant (the screen counts down to ready_at itself). */
  ready: boolean
}

/** 0465 — world.building_yard's `order` key (public.hull_order_card). */
export interface YardOrderCard {
  on: true
  fee_pct: number
  /** Your open order at THIS yard, or null (one a yard). */
  open: YardOrder | null
  /** Your open orders at other yards. */
  elsewhere: { port: string; port_name: string; class: string; name: string; ready_at: string; ready: boolean }[]
}

/** 0465 — world.hull_quote(port, class): what an order costs this company here and the wait; `{on: false}` dark. `price` null where
 *  no harbour sells a good she takes (`short` names them). */
export type HullQuote =
  | { on: false }
  | {
      on: true
      class: string
      labour?: number
      materials?: number
      fee?: number
      price: number | null
      minutes?: number
      short?: string | null
      /** 0472 (first_hour_enabled): her second hull; the fee was raised so the price is at least first_hull_order_floor. Absent dark. */
      first?: boolean
    }

/** 0465 — cmd.order_hull's answer. */
export interface HullOrdered {
  ok: true
  order: string
  class: string
  name: string
  price: number
  minutes: number
  ready_at: string
  purse: number
}

/** 0465 — cmd.launch_hull's answer. */
export interface HullLaunched {
  ok: true
  ship: string
  name: string
  class: string
  fleet: string
}

/** 0556 — world.starter_fleet(port): the starter fleet's offer to this company at this harbour; `{on: false}` dark. `open`: she may
 *  buy it here now (her purse is the door's to judge); shut, `why` is the server's code (E_STARTER_TAKEN, E_NOT_FIRST, E_FLEET_MAX,
 *  E_NO_BUILDING_YARD, E_NO_HOUSE; 0585: E_HULL_NOT_YET, a starter hull above the tier sold, public.hull_shut). `name` is the hull's class name, `crew` the hands she comes with. */
/** 0572 — world.week_prices(): her week (owner row 411). `on`: the price list turns weekly (the owner's switch). `week` this week's start
 *  (Monday 00:00 Korean time), `next` the next turn. `earned` / `last`: her PROFIT by fleet id this week and last (0583: the sum of her sales'
 *  `trip_net`, the one profit of 0474; a cargo bought and not sold moves nothing; a fleet with no sale has no key); served dark too. While a list stands: `list` the week
 *  it was taken for, `turned_at`, the week's news ids.
 *  0584, THE WEEK IS KEPT ON THE SERVER: `plans` / `last_plans` are the plan she sent for each fleet this week and last (`cmd.plan_week`),
 *  the same on every device; `last` is the kept result of last week once the week's close has run (`last_kept`), the same figure. */
export interface WeekPrices {
  on: boolean
  now: string
  week: string
  next: string
  earned: Record<string, number>
  last: Record<string, number>
  last_kept: boolean
  plans: Record<string, WeekPlan>
  last_plans: Record<string, WeekPlan>
  list?: string
  turned_at?: string
  news?: number[]
}

/** A plan she sent for one fleet in one week (0584, `public.fleet_weeks`): her kept stops (port CODES, in order), her plan's profit at the
 *  prices she knew (her own arithmetic, domain/route `planFigures`; the server keeps it and never judges it), and when she sent it. */
export interface WeekPlan {
  stops: string[]
  planned: number
  at: string
  /** 0603: the sum of every plan she sent for this fleet in the week (what stands beside the week's Earned; a plan cut short counts
   *  for what it earned), and how many. */
  week?: number
  n?: number
}

/** `cmd.plan_week` (0584): her plan for this fleet this week, kept. Sent again in the week, it replaces the one before. */
export interface PlanWeekResult {
  ok: true
  week: string
  fleet: string
  stops: string[]
  planned: number
  at: string
}

/** 0576 — world.week_news(): the weekly price turn's news lines (kind WEEK_PRICE, the two lists' own biggest rise and fall), for the list
 *  standing now, in the news shape; `items` empty dark, with no list or on the first list. */
export interface WeekNews {
  on: boolean
  week: string | null
  items: NewsItem[]
}

/** 0572 — world.port_prices(port): one city's prices she knows. `{on: false}` dark (seen prices off). `live`: the city is in her light
 *  and the rows are its listed prices now; else they are what her fleets last saw there, `age_s` real seconds ago. `buy` null: the city
 *  does not sell the good. */
export interface PortPriceRow {
  good: string
  name: string
  buy: number | null
  sell: number | null
  live: boolean
  age_s: number
}
export type PortPrices =
  | { on: false }
  | { on: true; port: { id: string; code: string; name: string }; live: boolean; rows: PortPriceRow[]; clock: { now: string } }

/** 0589 — world.sale_totals(fleet, sales): what each planned sale pays, by the server's one rule (a city pays less for a good the more of
 *  it was sold there this week). `{on: false}` dark: the tray adds up the listed prices. A row an asked sale, in order: `live` the city is
 *  in her light and `total` is what the sale pays now; else `total` is the price her fleets saw walked down the same rule (an estimate);
 *  null: no price is known. */
export interface SaleAsk {
  port: string
  good: string
  units: number
  /** 0599: the real seconds from now to her arrival at that stop, as the plan knows it (whole minutes). A world event's price is counted
   *  only if she arrives while it runs. Absent: the sale is priced as of now. */
  in_s?: number
  /** 0600, for a sale's NET (all four, or no net is told): what the lot cost her; the plan's stop it is sold at (0: where she lies);
   *  her cargo at cost as she arrives there (the dock fee is charged on it); and the sea-days of every leg sailed from the plan's
   *  start to that stop, as the server quoted them (her crew's wages are owed by the day at sea). */
  cost?: number
  stop?: number
  hold?: number
  legs?: number[]
  /** 0605: the sale is the route's `SELL <good> ALL DELIVER`: it delivers the harbour's open ship job for the good, if one is open when
   *  she lands. Absent: a plain sale. No client sends it yet (the Send tray's third choice on a stop). */
  deliver?: boolean
}
export interface SaleTotal extends SaleAsk {
  total: number | null
  live: boolean
  /** 0600: what the sale will leave: `total` less the lot's cost, the tax, the wages owed by then and the dock fee of the call (the
   *  sale's own trip_net, public.trip_net_of). Null: not asked with its four figures, or no total. A storm is not in it. */
  net?: number | null
  /** 0605, on a sale asked with `deliver` where a job will be open when she lands: the job's bonus on the units it takes (`delivers`);
   *  it is in `net`, by public.trip_net_of. `total` is the whole lot's: what the job does not take is sold plain in the same line.
   *  Absent: no job by then, a plain sale. */
  bonus?: number
  delivers?: number
  /** 0603: the units of the sale the day's limit takes, when that is fewer than asked (`total` and `net` are for these). */
  takes?: number
}

/** 0603 — world.plan_buys(fleet, plan): a step of her plan, in order: coin a sale before it brings (`gain`, as world.sale_totals told
 *  it), or a buy: her wish (`units`; 0 asks only the most) and the units of it her hold takes there by her plan (`room`). */
export type PlanStep = { gain: number } | { port: string; good: string; units: number; room?: number }
/** What a planned buy will really take: `most` the most that fits, `bound` what sets it (hold, stock, daily cap, purse), `fit` her wish held to it, `why` what
 *  held it (the server's word: hold, stock, daily cap, purse; null when her wish fits), `cost` the lot's own price for `fit` units.
 *  `live`: the quay's own quote; else the price her fleets saw, flat. No price known: most, fit and cost null. */
export interface PlanBuy {
  port: string
  good: string
  units: number
  most: number | null
  bound: string | null
  fit: number | null
  why: string | null
  cost: number | null
  live: boolean
}
export interface PlanBuys {
  on: true
  buys: PlanBuy[]
}
export type SaleTotals = { on: false } | { on: true; sales: SaleTotal[] }

/** 0569 — world.first_cargo(): the good bought for a new company at her founding (public.first_cargo_load), `{on: false}` dark. Lit,
 *  `good` is null when none was bought (`why`: E_NO_GAIN, or the buy's refusal) or she was founded before it. `sell_at` is where it sold
 *  best when it was bought; where it sells best NOW is world.best_sales' `on_board` row (Trade reads that). */
export type FirstCargo =
  | { on: false }
  | {
      on: true
      good: string | null
      name?: string
      units?: number
      paid?: number
      port?: string
      sell_at?: string
      seconds?: number
      profit?: number
      fleet?: string
      at?: string
      why?: string
    }

export type StarterFleet =
  | { on: false }
  | { on: true; open: boolean; why: string | null; price: number; class: string; name: string; crew: number }

/** 0556 — cmd.buy_starter_fleet's answer: the new fleet (named by the server), her ship, what was paid and the purse after. */
export interface StarterFleetBought {
  ok: true
  fleet_id: string
  fleet: string
  ship: string
  class: string
  port: string
  price: number
  crew: number
  purse: number
}

// ── world.yard_sources(port, class) — where each material of a hull is had nearest (0349) ────────

/** The nearest harbour that sells a material (a good) or makes it (a fitting), from THIS yard. `port`,
 *  `name` and `miles` are null where no harbour does (a famous hull's part waits on the owner). */
export interface YardSource {
  /** The good's code, or the fitting's — the `HullMaterial.code` it answers. */
  code: string
  /** The harbour's code. */
  port: string | null
  name: string | null
  /** Sailed miles from this yard (`sea_reaches`); 0 for the yard itself, null where unknown. */
  miles: number | null
  /** 0358, a good's row: the recipe's count, the good's weight a unit, and what the named seller asks for one now
   *  (`world.price(port, good).ask`; null where no harbour sells it). Absent before 0358. */
  qty?: number
  bulk?: number
  ask?: number | null
  /** 0358, a fitting's row: the goods it is made of, one row per `item_recipes` row. Absent before 0358. */
  inputs?: YardInput[]
}

/** 0358: one good a fitting is made of, with its nearest seller. `qty` is the recipe's count times the number of that
 *  fitting the hull takes. `good` is the good's name; `name` is the seller's, as on a `YardSource`. */
export interface YardInput {
  code: string
  good: string
  qty: number
  bulk: number
  port: string | null
  name: string | null
  miles: number | null
  ask: number | null
}

export interface YardSources {
  port_id: string
  class: string
  /** Where each good is SOLD nearest (cmd.do_buy's roster and culture gates). */
  goods: YardSource[]
  /** Where each fitting is MADE nearest (cmd.do_make's workstation and made-only-in gates). */
  items: YardSource[]
}

// ── world.warehouse(port, fleet) — what this city is keeping for you (0070) ────────────────────

/** One line of a shed, or one line of a hold — the same shape, because the screen moves between them. */
export interface StoredGood {
  good: string
  name: string
  qty: number
  bulk: number
  /** Space taken, qty x bulk. Present on what is ashore; a hold line does its own arithmetic. */
  tuns?: number
}

export interface WarehouseView {
  port_id: string
  /** This city's warehouse tier, or null where it keeps none. */
  tier: number | null
  /** Tuns it holds in total. */
  cap: number
  /** Tuns of it you are using. */
  used: number
  stored: StoredGood[]
  /** What the named fleet is carrying, or empty when none was named. */
  aboard: StoredGood[]
}

// ── world.workstation(port, fleet) — what this city can make (0068) ───────────────────────────

/** One input of a recipe, and what the named fleet has of it aboard. */
export interface RecipeLine {
  good: string
  name: string
  qty: number
  /** Tuns in her hold, or null when no fleet was named. */
  aboard: number | null
}

/** One fitting, as this city sees it. */
export interface WorkstationItem {
  code: string
  name: string
  slot: string
  /** DESIGN 1.3 — every fitting buys one stat and spends another. Carried on the row. */
  buys: string
  spends: string
  note: string
  volume: number
  /** The workstation tier a city needs to make it. */
  ws_tier: number
  /** Whether YOU can make it HERE: this city's workstation is good enough AND (0135) nothing it needs
   *  of your skills is missing — cmd.do_make's own verdict. The server's rule, never re-derived here. */
  makeable: boolean
  /** 0135 — this city's workstation tier alone, so the screen can say which of the two closed it. */
  tier_ok?: boolean
  /** How many you already own in this city — items have a LOCATION. */
  owned_here: number
  /** 0133 — the skills it needs that you lack: the E_NEEDS_SKILL sentence cmd.do_make (0135) and the
   *  fit both refuse with ("Hemp Canvas needs Rigging II — ship skills are not in use yet"), or null.
   *  Printed as served. */
  needs?: string | null
  /** 0159 (S15) — a Named item is made only in its own city: the server's sentence ("Lisbon-cast Brass Guns
   *  are made only in Lisbon") where THIS city is not it, else null. `makeable` already folds it in. */
  made_only_in?: string | null
  recipe: RecipeLine[]
}

export interface WorkstationView {
  port_id: string
  /** This city's workstation tier, or null where it keeps none. */
  tier: number | null
  items: WorkstationItem[]
}

// ── world.goods_forge(port) — the City page's Forge (0281) ────────────────────────────────────
//
// THE GOODS economy, not the item/fitting one: a crafted TRADE good (goods.tier 1-3) made out of
// the raw goods (goods.tier 0) stored in this city, from public.goods_recipes (0280). The client
// prints `can_forge` and never works it out — it is the same rule cmd.forge_good applies.

/** One input of a goods recipe, and how much of it is IN THIS CITY'S STORAGE. */
export interface ForgeIngredient {
  good: string
  name: string
  /** The ingredient's own tier (always below the product's). */
  tier: number
  /** Units the recipe asks for, for ONE product. */
  qty: number
  /** Units of it ashore here now. */
  have: number
}

/** 0517: the ONE city that wants a made good: it pays `mult` times its normal price for `left` more units today (of `per_day`). */
export interface PremiumCity {
  /** The city's code. */
  port: string
  name: string
  mult: number | string
  /** Sailed miles from the good's nearest maker. */
  nm: number | string
  per_day: number | string
  /** Units your company made and has not sold at a premium. */
  made: number | string
  /** What the city still takes today, of anyone's. */
  left: number | string
  /** The lesser of `made` and `left`: what she can sell at the premium now. */
  mine: number | string
}

/** One crafted good the Forge can make, with its recipe as this city sees it. */
export interface ForgeRecipe {
  /** `SnapshotGood.id` — what cmd.forge_good takes (a uuid, not the code). */
  product_id: string
  product: string
  name: string
  /** The product's tier, 1-3. */
  tier: number
  bulk: number
  /** Every ingredient is ashore here in its quantity — the server's verdict, never re-derived. */
  can_forge: boolean
  ingredients: ForgeIngredient[]
  /** 0517: the one city that pays the premium for it. Absent when none, and dark. */
  premium?: PremiumCity
}

export interface ForgeView {
  port_id: string
  /** A fleet of yours lies DOCKED here — storage is only reachable from one (0070). */
  docked: boolean
  /** Every crafted good with a recipe, by tier then name. */
  recipes: ForgeRecipe[]
}

/** cmd.forge_good's receipt: what was made, and the ingredients that left the shed. */
export interface ForgeReceipt {
  ok: true
  product: string
  name: string
  qty: number
  spent: { good: string; qty: number }[]
  stored_here: number
}

/** 0067 — what a kind of building is called and what it does. Served once, read by every screen. */
export interface SnapshotBuildingKind {
  kind: BuildingKind
  name: string
  /** One sentence: what a player can do here. */
  does: string
}

/** 0067 — one building standing in one city. `kind` is a row in `public.building_kinds`. */
export interface PortBuilding {
  kind: BuildingKind
  /** 1..5 — how good this city is at it. Where "some cities can craft" lives. */
  tier: number
}

/** The seven kinds a city can keep. `shipyard` REPAIRS; `building_yard` BUILDS. Never one word. */
export type BuildingKind =
  | 'market'
  | 'warehouse'
  | 'workstation'
  | 'building_yard'
  | 'inn'
  | 'shipyard'
  | 'academy'

export interface MarketGood {
  good_id: string
  code: string
  name: string
  category: string
  /** Served by 0032 from the SAME authority as `SnapshotGood.rarity` — one rule, two callers, so
   *  a market row never needs a code→catalogue join to say one word. Optional for the same
   *  serve-order reason. */
  rarity?: GoodRarity
  /** 0294 — the same premium class as `SnapshotGood.class`, from the same rule. */
  class?: GoodClass
  /** 0281 — the same two fields as `SnapshotGood`, from the same columns (0280). */
  tier?: number
  is_raw?: boolean
  /** What the player PAYS (ask). */
  buy: number
  /** What the player RECEIVES (bid). */
  sell: number
  mid: number
  /**
   * 0071 — HOW FAR THIS PRICE CAN TRAVEL, low and high, at this quay today. Priced through the one
   * expression with the drift term held at each end of its own band and every other term of this
   * row left as it is.
   *
   * It replaces `pct_nbr`, and the difference is the whole point: a range is a FACT about this
   * good here, where a neighbour comparison was an ANSWER about somewhere else. The owner:
   * *"price range when pressed for more info, no nearby price info needed"*.
   */
  range_lo: number
  range_hi: number
  /** 0564 — WHAT THIS GOOD USUALLY COSTS AT THIS QUAY: the one price expression with the market's own swing at rest (the stock at its
   *  normal level, no drift, no season, no glut; `world.usual_mid`). `mid / usual` is how dear or cheap it is here NOW; the client
   *  divides and computes nothing else. Optional for the serve-order reason `rarity` is (a server before 0564 sends none). */
  usual?: number
  /** 0589 — THE SHARE OF ITS LIST THE CITY PAYS FOR THE NEXT UNIT SOLD NOW, after what was sold there this week (under 1; `sell` already
   *  carries it). Absent while the city pays its list (and always while `price_fall_enabled` is dark). */
  fall?: number
  stock: number
  stock_target: number
  /** 0..6 — the six-block stock meter. */
  stock_band: number
  /** False when the port's culture refuses the good outright (B.4). It is a fact, not a price. */
  available: boolean
  /**
   * 0061 — IS THIS GOOD ON THIS CITY'S QUAY? A city trades 4-10 goods (the owner,
   * docs/OWNER_REQUESTS.md row 48) and `public.port_offers` is the one authority for which. A row
   * with `offered: false` is in the payload only because a fleet of yours lies here CARRYING it:
   * it may be SOLD on this quay and it may never be bought, and `cmd.do_buy` refuses it with
   * E_UNAVAILABLE. Optional for the serve-order reason `rarity` is.
   */
  offered?: boolean
  /** 0255 (E6b, CLOSED_ECONOMY §4b): THE CITY WANTS THIS GOOD — it pays this multiple of the sell price (from its purse)
   *  for `wanted_left` more units this period. Absent when it does not (always, while city wants are dark). */
  wanted?: number | string
  wanted_left?: number | string
  /** 0517: this made good's one premium city. Absent when it has none (always, while premium goods are dark). */
  premium?: PremiumCity
}

/**
 * ONE ROW OF `world.trade_routes()` (0019) — a good, the reachable port that pays most for it, and
 * what the voyage is worth.
 *
 * EVERY MONEY FIGURE HERE CAME OUT OF `world.quote()`, the same function a committed BUY and SELL
 * execute at, at the quantity named in `qty`. `nm` is the SAILED distance over the water
 * (`sea_reaches`, 0038 — derived from the raster, Arctic closed), never a straight line.
 * `profit` is the TRADE's margin — a voyage
 * also owes its crew's wages each day at sea (paid out of the sale's profit since 0128), and that is
 * deliberately not folded in here (see the migration header): `days` is printed beside it.
 */
export interface TradeRoute {
  good_id: string
  code: string
  name: string
  to: { id: string; code: string; name: string }
  /** The quantity every figure in this row was priced at. */
  qty: number
  outlay: number
  proceeds: number
  profit: number
  return_pct: number | null
  buy_price: number
  sell_price: number
  /** Sailed distance over the water, from the same table the endurance gate reads. */
  nm: number
  /** Null when no fleet was named — there is no speed to divide by, so no days to quote. */
  days: number | null
  profit_per_day: number | null
  profit_per_nm: number
}

/** What the read searched under, reported rather than assumed. */
export interface TradeRoutesBasis {
  /** `fleet` — priced at what this fleet can afford and carry. `default` — at `tuns`. */
  qty_from: 'fleet' | 'default'
  tuns: number
  /** The sailed radius searched, in nm; null when the caller pinned a destination. */
  radius_nm: number | null
  /** The port code the scan was pinned to, or null when it looked everywhere in reach. */
  to: string | null
  ports_considered: number
  goods_cap: number
  keep_per_good: number
  routes_found: number
}

export interface TradeRoutes {
  from: { id: string; code: string; name: string } | null
  fleet: { id: string; name: string; speed_kn: number; here: boolean } | null
  basis: TradeRoutesBasis
  routes: TradeRoute[]
}

/** The prices' own clock (0029), served beside the prices so a countdown has one author. */
export interface MarketClock {
  /** The server's reading of "now" at the instant this payload was made — the same per-payload
   *  fact `BuffsView.now` is. ISO timestamptz. */
  now: string
  /** The instant the drift walk next steps the whole market (`public.next_drift_change_at`).
   *  ISO timestamptz. A countdown is SUBTRACTION against this and `now` — it must never be
   *  recomputed from `slot_seconds` and a wall clock (that is a second authority for "when do
   *  prices change", wrong by the elapsed slot time on every read and silently wrong the day the
   *  cadence knob moves — migration 0029 measures both). When the countdown reaches zero the
   *  client RE-ASKS `world.market()`; the re-ask is itself what steps the market where pg_cron
   *  is absent, so assuming instead of re-asking shows prices the server no longer serves.
   *  Another captain's trade or stock regeneration can nudge an individual price sooner; the
   *  scheduled walk moves at this instant and not before. */
  next_change_at: string
}

/** 0255 (E6b): one good a city wants now (world.market `wants`). */
export interface CityWant {
  good_id: string
  code: string
  name: string
  mult: number | string
  left: number | string
}

export interface MarketView {
  /** Null when the port id does not exist. */
  port: MarketPort | null
  goods: MarketGood[]
  clock: MarketClock
  /** 0255 (E6b): the goods this city wants now, at a premium. Absent when none (always, while dark). */
  wants?: CityWant[]
}

/** world.buy_capacity(fleet, good) — the most this fleet can ACTUALLY take on here, priced through
 *  the same stepped quote a committed trade uses, and the word for what stops her. A ceiling worked
 *  out on the client from the spot price is always too high: buying moves the market (§G.2). */
export interface BuyCapacity {
  max_qty: number
  est_total: number
  /** `hold` · `stock` · `daily cap` · `purse` · `at sea` — a phrase for the caption, not a code. */
  bound_by: string
}

/** `world.crew_cost(fleet, crew)` — migration 0086. What a crew of `crew` costs per voyage-day at
 *  sea, from `public.crew_wages`, the ONE sum `voyage.settle` adds to what the fleet owes, once
 *  per settled voyage-day; since 0128 it is paid only out of a sale's profit. Both rations are served so the
 *  screen never guesses which one a day will charge (the tick decides, from what is aboard). */
export interface CrewCost {
  /** The count priced — the argument, or the crew aboard now when none was given. */
  crew: number
  /** Ducats per voyage-day on full rations. */
  per_day: number
  /** Ducats per voyage-day on short rations (`short_rations_wage_mult`, 0001). */
  per_day_short_rations: number
}

// ── world.haggle_state(fleet, good) · cmd.haggle(fleet, good, side) — migration 0022 ───────────
//
// EVERY FIELD BELOW WAS READ OUT OF `20260818000022_a_bargain_is_struck_on_the_quay.sql`, from the
// `jsonb_build_object` that produces it (`:610-635` for the read, `:534-557` for the verb) — not
// inferred from the shape of `buy_capacity`, which it resembles but does not copy.
//
// WHAT A BARGAIN IS, IN ONE LINE: a concession off the PORT'S SPREAD — never off the mid. The mid
// is what a good is worth and is the same for every house on the quay; 0022 refuses to let a
// negotiation touch it, because `world.market()`'s %NBR, the price history and `trade_routes`
// would then each be reporting a different world.

/** She is not alongside, so there is nobody to bargain with. The server's own two-key answer. */
export interface HaggleAshore {
  docked: false
  attempts_max: number
  /** The server's sentence — "She is at sea. A bargain is struck on the quay." Render it as-is. */
  why: string
}

/** She is alongside: the whole state of the bargaining for one good at this port, today. */
export interface HaggleOnQuay {
  docked: true
  /** Port and good CODES. */
  port: string
  good: string
  day: number
  /** HOW MUCH NEGOTIATION CAN BE DONE — the literal answer, and the server's count, never ours. */
  attempts_used: number
  attempts_left: number
  attempts_max: number
  wins: number
  /** The bargain currently HELD, as a fraction of the port's spread, and the same as a percentage. */
  concession: number
  concession_pct: number
  concession_max: number
  concession_max_pct: number
  /** What one more win would add, in percentage points of the spread. */
  step_pct: number
  /** The odds of the NEXT attempt — read from `public.haggle_odds`, the same authority
   *  `cmd.haggle` rolls against, so the panel cannot promise what the verb will not do. */
  next_odds: number
  next_odds_pct: number
  /** 0161 — which of her captains speaks this port's language, in the server's words ("Ana de Sousa
   *  speaks Portuguese here: +5% bargain odds"); null when nobody does, or while captain traits are off.
   *  Absent before 0161. */
  language_line?: string | null
  /** The port's PUBLISHED spread, and the spread THIS house executes at — purser and bargain
   *  already folded in by `world.spread_effective`, which is what `world.quote` itself calls. */
  spread_published: number
  spread_effective: number
  spread_floor: number
  /** True when the stack has reached `haggle_spread_floor_frac` × published and can go no lower. */
  at_floor: boolean
  /** "the next trade of this good at this port, or the day's end" — the server's own words. */
  spent_on: string
  /** 0506 — present only while `bargain_total_enabled` is lit: a bargain is then a share of HER TOTAL
   *  (5 % a win, ten tries a day), not of the spread. Absent: the fields above are the whole rule. */
  bargain?: HaggleBargain
}

/** 0506 — `world.haggle_state`'s `bargain` key (`public.bargain_state`). Every figure is the server's. */
export interface HaggleBargain {
  /** What a win is a share of: her total for that trade. */
  of: 'total'
  /** What one won try adds, and the most ten can add, in per cent of her total. */
  step_pct: number
  most_pct: number
  /** What she holds unspent now, in per cent of her total. */
  held_pct: number
  /** The side the day's row is on (one side a good a city a day); null before her first try. */
  side: 'buy' | 'sell' | null
  /** The chance of her FIRST try of a day (each later try is half the one before). */
  first_odds: number
  /** What her buy and her sale of this good here are multiplied by now (1 = no bargain; the other
   *  side of a won bargain is charged it back the same day). */
  buy_factor: number
  sell_factor: number
  /** The tries a standing job of this fleet may make a day (0: none, or below Negotiation 8). */
  job_tries: number
}

export type HaggleState = HaggleAshore | HaggleOnQuay

/**
 * What ONE attempt returns. A refusal never arrives here: `cmd.haggle` answers a refusal as
 * `{ok:false, error_code, error_message, fixes}` in the payload, which `fromPayload()` turns into
 * a `Refusal` before a caller ever sees it — so E_NOT_DOCKED, E_NO_STOCK, E_NO_CARGO and
 * E_HAGGLE_SPENT reach the screen in the server's own words, with the server's own fixes.
 *
 * THE ATTEMPT IS SPENT BEFORE THE ROLL IS TAKEN and the roll is keyed on the attempt INDEX
 * (0022:508-518), so a retry is a genuinely different draw that has already cost a chance. There is
 * no sequence of calls that re-rolls one draw, and nothing on this side should pretend otherwise.
 */
export interface HaggleAttempt {
  ok: true
  won: boolean
  good: string
  good_name: string
  port: string
  side: 'buy' | 'sell'
  /** The odds this attempt was rolled against — read BEFORE the attempt was spent. */
  odds: number
  /** 1-based: which attempt of the day this was. */
  attempt: number
  attempts_max: number
  attempts_left: number
  concession: number
  concession_pct: number
  concession_max_pct: number
  next_odds: number
  spread_published: number
  spread_effective: number
  /** The sentence a player reads, won or lost. Written by the server; never composed here. */
  message: string
}

// ── world.fleets() ─────────────────────────────────────────────────────────────────────────────

export type FleetStatus = 'DOCKED' | 'ANCHORED' | 'SAILING' | 'REPAIRING' | 'ADRIFT' | 'UNABLE_TO_SAIL' | 'IN_BATTLE' | 'ROUNDS'

/** 0074 — one fitting mounted on a hull. It has LEFT the player's store at the port to be here. */
export interface MountedFitting {
  code: string
  name: string
  /** rig · weapon · ground-tackle · steering · hull · lookout · flourish — the item's TYPE word. Since
   *  0132 it is not a capacity: a fitting goes in its RACK (`FleetShip.racks`). */
  slot: string
  qty: number
}

/** 0132 — one mounted UNIT in a rack, with what it costs of the two fitting budgets. */
export interface ShipRackUnit {
  code: string
  name: string
  /** The item's TYPE word (glyph), as `MountedFitting.slot`. */
  slot: string
  deck: number
  hands: number
  /** 0158 (S13) — served only while gear wear bites (`gear_wear_bite`), and only for a piece that wears
   *  (`public.unit_wear_card`): its wear 0-100, how well its buys work (per cent), and the server's own
   *  words ("12% worn · works at 94%", "New"). Absent: nothing to draw. */
  wear?: number
  works_pct?: number
  wear_words?: string
  /** 0163 (S16) — the perks it carries, in the server's words ("Precise II · +6 accuracy"). Absent: none. */
  perks?: { code: string; rank: number; words: string }[]
  /** 0163 — for a unit that may be augmented (grade III and better, T2, Country, Famous): the perks that fit
   *  it, the kit each costs (a rank r costs r kits) and each rank's words. Absent for any other unit. */
  perk_options?: { code: string; word: string; kit: string; ranks: string[] }[]
}

/** 0163 (S16) — a line's set on one ship (`world.ship_set_card`): pieces carried of 4, and each bonus with
 *  whether it is in force, in the server's words. */
export interface ShipSet {
  line: string
  name: string
  pieces: number
  of: number
  bonuses: { pieces: number; in_force: boolean; words: string }[]
}

/** 0163 — what cmd.augment_fitting answers when the perk is on. */
export interface AugmentedFitting {
  ship: string
  item: string
  perk: string
  rank: number
  sentence: string
}

/** 0158 (S13) — what a REPAIR also repaired of the fleet's gear (`public.gear_repair_quote`): the worn
 *  units, their share of the cost, and the server's words ("4 worn fittings repaired too"). Served in
 *  cmd.do_repair's reply and its REPAIRING event only while gear wear bites and something was worn. */
export interface GearRepair {
  units: number
  cost: number
  words: string
}

/** 0132 — one gear RACK of a hull (`world.ship_racks`): the word the player reads, how many places
 *  are open now and how many a level opens later (`at_level`, null when none), and the units in it. */
export interface ShipRack {
  /** high · mid · low · refit · flourish (`public.gear_racks.code`). */
  rack: string
  word: string
  open: number
  locked: number
  at_level: number | null
  fitted: ShipRackUnit[]
}

/** 0133 — ONE bonus a company's skill gives this hull (`world.skill_bonuses`, by source): the skill and
 *  level, and the server's own words for both — `source` "Portuguese Medium Hulls III", `effect`
 *  "+12% sighting". Rendered as served; the client derives no per cent and no word. */
export interface ShipBonus {
  skill: string
  level: number
  stat: string
  pct: number
  source: string
  effect: string
}

/** 0132 — a hull's two fitting budgets (`world.ship_budget`): Deck and Hands, used out of max. */
export interface ShipBudget {
  deck: { used: number; max: number }
  hands: { used: number; max: number }
}

/** 0276 — her own six factors as `world.ship_view` serves them (`ships.roll_*`): each is her class's
 *  figure × this, fixed at her commission. 1.000 = the class figure (every pre-0276 hull, every
 *  famous ship). `stores` is rolled and stored but nothing reads it until the stores-space slice. */
export interface ShipRoll {
  hold: number
  speed: number
  stores: number
  durability: number
  crew_max: number
  handling: number
}

export interface FleetShip {
  id: string
  name: string
  /** Ship class NAME (`Barca`), not code. */
  class: string
  /** 0124 — the class CODE (`barca`), served beside the name by `world.ship_view`. Optional for one
   *  release: a server older than 0124 does not serve it. */
  class_code?: string
  is_flagship: boolean
  durability: number
  max_durability: number
  crew: number
  crew_required: number
  crew_max: number
  /**
   * HOW MANY TUNS FIT — the STOWED capacity, `public.ship_hold_capacity(ship)` (0017:156): the
   * rated hull stretched by the quartermasters posted to her fleet. The key keeps its old name
   * deliberately (0017 says so in its own header), so every reader that already said `hold` reads
   * the effective figure without having to know an officer exists.
   */
  hold: number
  /** What the shipwright built — `ship_classes.hold`, before any officer. For a card that wants to
   *  show the hull itself rather than what she can be made to carry. */
  hold_rated: number
  /**
   * 0074 — WHAT SHE ACTUALLY MAKES, and what the shipwright rated her at. Same shape as
   * `hold`/`hold_rated` above: `speed` is `voyage.ship_speed`, which now reads the FITTED hull.
   */
  speed: number
  speed_rated: number
  /**
   * 0276 — HER OWN ROLL, fixed at her commission (`ships.roll_*`, six factors; 1.000 for every hull
   * built before 0276 and every famous ship), her grade word ('fine' / 'poor' / null, derived by
   * `public.ship_grade`), and the class's own figures beside the rolled ones. Absent from a server
   * older than 0276: no bracket, no word, nothing derived.
   */
  roll?: ShipRoll
  grade?: string | null
  class_hold?: number
  class_speed?: number
  class_durability?: number
  class_crew_max?: number
  class_handling?: number
  /** The six stats a hull did not have until 0074, effective — base plus everything mounted. */
  handling: number
  armour: number
  attack: number
  accuracy: number
  reach: number
  sighting: number
  /** 0215 — her WAVE RESISTANCE (docs/SEA_CONDITIONS_AND_REGIONS.md §3): the class's figure plus what is
   *  mounted (anchors, planking, sheathing, …), `world.ship_stat(ship, 'wave')`. Optional for one release: a
   *  server older than 0215 does not serve it. */
  wave?: number
  /** What is mounted on her right now. */
  fittings: MountedFitting[]
  /** How many places she has in each gear RACK (0132: high · mid · low · refit · flourish; before
   *  0132 it was keyed by the seven item kinds). */
  slots: Record<string, number>
  /** 0132 — her racks, each with its word, open / locked places and the units in it. Optional for one
   *  release: a server older than 0132 does not serve them (the panel falls back to `slots`). */
  racks?: ShipRack[]
  /** 0132 — her Deck and Hands, used out of max. Optional for one release, as `racks`. */
  budget?: ShipBudget
  /** 0133 — what your company's skills add to her, by source. `[]` while skills do not bite; absent
   *  from a server before 0133. */
  bonuses?: ShipBonus[]
  /** 0163 (S16) — her set progress, only where she carries a set piece. */
  sets?: ShipSet[]
  /** How many captains she can seat (class_cabins: 3 on a small hull, up to 8). */
  cabins: number
  /** 0157 — her cabins, seat by seat, and who sits in each (`world.ship_seats`). Optional for the
   *  serve-order reason: a server before 0157 sends none. */
  seats?: ShipSeats
  /** 0127 — slots a higher level opens, by kind: how many, and the level that opens the first. */
  slots_locked?: Record<string, { count: number; at_level: number }>
  /** 0127 — her level on the one curve (`public.level_from_points`), and her experience in points:
   *  `xp_from` is where this level began, `next_level_at` where the next begins (null at the top).
   *  Optional for one release: a server older than 0127 does not serve them. */
  level?: number
  xp?: number
  xp_from?: number
  next_level_at?: number | null
  /** goods CODE → tuns aboard. `{}` when empty. Water and food are stores, not cargo. */
  cargo: Record<string, number>
  /** Tuns occupied, bulk applied. */
  cargo_tuns: number
  water_t: number
  food_t: number
  /** 0345 (owner row 221) — her STORES SPACE in tuns, served only while `ship_stores_separate` is lit: water and
   *  food then live in it and take no cargo room. Absent: they share the hold, as before. */
  stores_cap?: number
}

/** The closed-form position of DESIGN D.2 — computed, never simulated. 0039: the point sits on
 *  the served COURSE (linear along its segment — the same interpolation the server's water law
 *  samples), so the glyph is always ON the drawn line. */
export interface VoyagePosition {
  seg_index: number
  leg_frac: number
  nm_done: number
  total_nm: number
  lat: number
  lon: number
  /**
   * 0075 — THE LENGTH OF THE LEG SHE IS ON, in nautical miles, read off the FROZEN path the same
   * function measured. It is what lets the chart advance `leg_frac` between reads instead of
   * letting the marker teleport once every three seconds, and it is served rather than measured
   * here for one reason: a client that ran its own great-circle over `course` would be a SECOND
   * measurement of a course the server has already measured, and the two need not agree.
   *
   * Optional only for serve-order — a build talking to a server older than 0075 draws a marker
   * that steps, which is what every build did until now.
   */
  seg_nm?: number
}

/**
 * ONE SEA HER COURSE STILL HAS TO CROSS (migration 0055), served in sailing order on
 * `FleetVoyage.waters`. Everything here except `nm_to` is FROZEN AT DEPARTURE — `voyage.depart`
 * stores the verified segments and each one carries its own `sea_id` — so the list cannot drift
 * while she sails, and nothing on it is a prediction: no rng stream is touched to produce it.
 */
export interface VoyageWater {
  /** Sea CODE — `MED`, `STR`. */
  sea: string
  name: string
  /** 1 (home waters) … 5 (deadly): `seas.danger_level`, authored per sea by 0040 — and the SAME
   *  column the per-sea encounter mix is keyed on, so what is shown and what will decide her
   *  weather are one number rather than two authorities. */
  danger: number
  /** The sea's character in plain words — a NAME, not a sentence (`seas.note`). */
  note: string
  /** Sailed nautical miles she must still make good before she enters it. 0 for the one she is in. */
  nm_to: number
  /** How much of her remaining passage lies in it. */
  nm_in: number
  /** True for the water she is in right now — always exactly the first row. */
  now: boolean
}

/** 0323 — one battle's hold on a voyage: the two instants she stood still between (`voyage.holds_served`). */
export interface VoyageHold {
  from: string
  until: string
}

export interface FleetVoyage {
  id: string
  /** Destination port CODE — null when she is bound for a bare point of open water (0039). */
  to: string | null
  /** [lat, lon] of the open-water destination; null when `to` names a port. */
  dest_point: [number, number] | null
  /** THE WHOLE COURSE she sails, [[lat, lon], …] — the chart draws exactly this polyline and
   *  nothing of its own (src/chart/route.ts). */
  course: [number, number][]
  /** ISO timestamp. */
  eta: string
  /**
   * 0063 — WHEN SHE LEFT, ISO. The anchor of the movement model: `voyage.progress_nm` measures
   * every mile from it (0006:575-589). It is SERVED because it cannot be derived here — `eta`
   * MOVES (a hazard delays her, a fair wind gives hours back, `voyage.recompute_eta` re-derives
   * it when a knob moves), so arrival minus duration is not departure. Optional for the
   * serve-order reason `waters` is: a build talking to a server that predates 0063 simply draws
   * no elapsed figure.
   */
  departed_at?: string
  total_nm: number
  nm_done: number
  /** THE WATERS SHE STILL HAS TO CROSS (0055), in sailing order. Optional only for the sake of a
   *  build talking to a server older than 0055; the chain always serves it, empty on arrival. */
  waters?: VoyageWater[]
  position: VoyagePosition | null
  /** 0323 — the battles that held her, served only when there are any. She stands still between each pair (domain/fleet/hold). */
  holds?: VoyageHold[]
}

export type OrderStatus = 'pending' | 'active' | 'done' | 'failed' | 'cancelled' | 'skipped'

export interface QueuedOrder {
  id: string
  /** 1-based, and the number `CANCEL <n>` addresses. */
  seq: number
  /** THE STRING the player typed or tapped. */
  text: string
  verb: string
  status: OrderStatus
  error_code: string | null
  error_message: string | null
  /**
   * The two numbers behind a FAILED order's refusal, served from `public.orders.error_figures`
   * (migration 0050). The queue is where a halted fleet is read, so the halt gets the same bar the
   * refusal itself got — never a second, prose-only rendering of the same event.
   */
  figures: RefusalFigures | null
  /** Verb-shaped result of a completed order (`{qty, good, total, avg_price}` for BUY, …). */
  result: Record<string, unknown> | null
  /** 0500: when the order ran (a refused one: when it was refused); null while it waits. */
  at?: string | null
}

/** 0157 — one cabin of a ship: the server's word for it, and the captain in it (null: empty). */
export interface ShipSeat {
  seat: number
  /** captain / trading / exploration / combat */
  cabin: string
  /** "Captain's cabin", "Trade cabin", … */
  cabin_word: string
  captain: {
    code: string
    name: string
    grade: string
    job_word: string
    /** What her job is worth in this cabin: 100, or the off-focus rate (50). */
    rate_pct: number
  } | null
}

/** 0157 — `world.ship_seats`: the cabins, and whether their rates count yet (`note` says so when not). */
export interface ShipSeats {
  rates_in_use: boolean
  note: string | null
  list: ShipSeat[]
}

/** 0157 — `world.crew_bonuses`: what the captains add to a fleet, by source and in total, in the
 *  server's words. The client prints both and adds nothing. */
export interface CrewBonuses {
  lines: { captain: string; trait: string; cabin_word: string; effect: string; line: string }[]
  totals: { effect: string; pct: number; line: string }[]
}

/** 0160 — one of her three levels: the level in force (capped at your company's), her own, her
 *  points and where the next level starts; `cap_line` is the server's sentence when the cap holds her. */
export interface CaptainLevel {
  track: string
  word: string
  level: number
  own: number
  points: number
  next_at: number
  cap_line: string | null
}

/** 0160 — one of YOUR captains (`world.captains`): her card, her grade now, the traits she uses, where
 *  she sits, her levels and whether she is homesick — every word the server's. */
export interface YourCaptain extends CaptainCard {
  code: string
  name: string
  active: string[]
  ship: string | null
  fleet: string | null
  cabin_word: string | null
  /** Ashore, or her ship is docked: her traits (and seat) may change. */
  can_change: boolean
  /** 0527/0528 (absent while the works are dark): her works, and the land party she leads (null: none). */
  works?: CaptainWork[]
  upgrades?: CaptainUpgrade[]
  party?: number | null
  levels: CaptainLevel[]
  homesick: { days: number; line: string } | null
  /** 0162 — her next promotion: the grade, the level and items it needs, what you keep where her ship is
   *  docked (null ashore or at sea), and the server's line. Null at the top grade; absent before 0162. */
  promote?: {
    to: string
    level_needed: number
    level: number
    item: string
    item_name: string
    items_needed: number
    items_here: number | null
    port: string | null
    line: string
  } | null
}

/** 0162 — what cmd.promote_captain answers. */
export interface PromotedCaptain {
  officer: string
  grade: string
  sentence: string
}

export interface CaptainsView {
  captains: YourCaptain[]
  /** 0529, 0530 (each absent while its switch is dark): her captain places; her HONOR BADGES. */
  places?: CaptainPlaces
  honor?: number
}

/** 0337 — ONE PART of a stat: an effect her seat adds, in per cent (`pct`), as `public.crew_terms` gives it for her, and the server's own words for it (`line`, "+9.5% speed"; null when there is nothing to say).
 *  `pct` is null where there is no crew to read: she sits nowhere, or it is a ship effect while combat is off. 0 is a true zero: she sits and the role is not hers. */
export interface CaptainPart {
  effect: string
  pct: number | null
  line: string | null
}

/** 0337 — one of her five stats: her level in its track (`level`; null for Care, and for a signing with no experience row) and the parts she adds. */
export interface CaptainStat {
  stat: 'gunnery' | 'boarding' | 'seamanship' | 'trade' | 'care'
  track: 'combat' | 'exploration' | 'trading' | null
  level: number | null
  parts: CaptainPart[]
}

/** 0337 — A CAPTAIN'S SHEET (`world.captain_stats`, docs/WORLD_POWERS.md 2.4): YOUR signing of one captain, derived and stored nowhere. null when you keep no such captain. */
export interface CaptainStatsView {
  code: string
  seated: boolean
  stats: CaptainStat[]
}

/** 0355 — ONE SKILL of one of your captains (`world.captain_skills`): its step of her grade's ceiling, what the steps add (`pct_now`, per cent of the skill's own
 *  value), what the next step costs in Reputation (null at the ceiling), whether a rule reads it today, and whether the door would take a step now. When it would
 *  not, `why` is the server's sentence, `why_code` its code and `figures` the have / need it served. Nothing here is computed by the client. */
export interface CaptainSkill {
  trait: string
  word: string
  rank: number
  max: number
  pct_now: number
  cost: number | null
  in_use: boolean
  can: boolean
  why: string | null
  why_code: string | null
  figures: { have: number; need: number; unit: string } | null
}

/** 0355 — YOUR signing of one captain: the company's Reputation and her skills in her kit's order. null when you keep no such captain. */
export interface CaptainSkillsView {
  code: string
  reputation: number
  skills: CaptainSkill[]
}

/** 0355 — what cmd.captain_skill_up answers: the step she now stands at, what it cost and the Reputation left. */
export interface CaptainSkillUp {
  officer: string
  trait: string
  rank: number
  max: number
  cost: number
  reputation: number
  sentence: string
}

/** 0527 — ONE WORK of one of your captains (`world.captains().works`, absent while the works are dark): her level on the long curve, where it began and where the
 *  next begins (null at the top), and what the level gives a party she leads: a shorter round, fewer of the crew lost, one round in `forage` that gives provisions. */
export interface CaptainWork {
  work: string
  word: string
  level: number
  xp: number
  from: number
  next_at: number | null
  time_pct: number
  crew_pct: number
  forage: number | null
  /** 0533 (absent while the badges are dark): her upgrades' share of what her crew carries and of her party's attack. */
  carry_pct?: number
  attack_pct?: number
}

/** 0529 — the company's captain places (`world.captains().places`, absent while dark). `next`: null past the last place; `open` false: not priced yet, no figure served. */
export interface CaptainPlaces {
  places: number
  used: number
  next:
    | { place: number; open: false }
    | { place: number; open: true; total_level: number; reputation: number; ducats: number; have: { total_level: number; reputation: number; ducats: number } }
    | null
}

/** 0534 — WHAT IS ASKED of a land expedition: gathering (`target` a mining job) or a raid (a foe), the hands, the provisions in tons (absent: the server's own), where it
 *  stops and what then. */
export interface LandAsk {
  work: 'land_gather' | 'land_raid'
  target: string
  crew: number
  stores?: number
  stop?: { crew?: number; rounds?: number }
  then?: 'home' | 'repeat'
}

/** 0534 — the card of one Send: a round's cost and yield, the rounds there can be and what stops them, the bill. No odds are served. */
export interface LandCard {
  work: string
  target: string
  word: string
  level: number
  crew: number
  cap: number
  min: number
  seconds: number
  lead: number
  carry: number
  stores: number
  use: number
  units?: number
  xp: number
  rp: number
  forage: number | null
  cost: { hands: number }
  most: number
  why: string
  hire: number
  bill: { hire: number; stores: number; wages: number }
  total: number
}

/** 0534 — a Send the server would refuse: its code and sentence. */
export interface LandShort {
  short: { code?: string; error_code?: string; sentence?: string; error_message?: string; figures?: { have: number; need: number; unit: string } | null }
}

/** 0534 — one line of an expedition's log, newest last. */
export interface LandLogLine {
  r: number
  at: string
  crew: number
  xp: number
  gold: number
  units: number
  fed: boolean
  result: number
}

/** 0534 — one party's run. */
export interface LandRun {
  party: number
  captain: string | null
  name: string | null
  crew: number
  stores: number
  work: string
  word: string | null
  target: string
  state: 'out' | 'home'
  ended: string | null
  sent_at: string
  home_at: string
  rounds: number
  most: number
  why: string
  seconds: number
  lead: number
  min: number
  then: string
  cost: { hands: number }
  carry: { hands?: number; xp?: number; gold?: number; rp?: number; units?: number; won?: number; paid?: number }
  log: LandLogLine[]
  waiting: Record<string, number>
}

/** 0534 — `world.land_expedition(code, ask)`. `on` false: dark, nothing else is served. `targets`, `cap` and `card` only with a captain named. */
export interface LandExpeditionView {
  on: boolean
  company?: boolean
  now?: string
  raids?: boolean
  runs?: LandRun[]
  cap?: number
  targets?: { work: 'land_gather' | 'land_raid'; target: string; word: string; level: number; open: boolean }[]
  card?: LandCard | LandShort | null
}

/** 0534 — what cmd.land_expedition answers. */
export interface LandSent {
  officer?: string
  rounds: number
  home_at: string
  paid?: number
  sentence: string
}

/** 0533 — one upgrade of one of your captains (`world.captains().upgrades`, absent while the badges are dark): `cost` is the next rank's price in HONOR BADGES, null at the top. */
export interface CaptainUpgrade {
  upgrade: string
  word: string
  rank: number
  top: number
  pct: number
  cost: number | null
}

/** 0533 — what cmd.captain_upgrade answers. */
export interface CaptainUpgraded {
  officer: string
  upgrade: string
  rank: number
  top: number
  cost: number
  honor: number
  sentence: string
}

/** 0529 — what cmd.captain_place answers. */
export interface CaptainPlaceOpened {
  places: number
  sentence: string
}

/** 0529 — what cmd.captain_dismiss answers. */
export interface CaptainDismissed {
  officer: string
  sentence: string
}

/** 0528 — what cmd.captain_land answers: the land party she leads (null: none), in one sentence. */
export interface CaptainAshore {
  officer: string
  party: number | null
  sentence: string
}

/** 0160 — what cmd.captain_traits_set answers. */
export interface TraitsSet {
  officer: string
  traits: string[]
  sentence: string
}

/** 0157 — what cmd.seat_captain answers: where she now sits, in one sentence. */
export interface SeatedCaptain {
  officer: string
  ship: string | null
  seat: number | null
  sentence: string
}

/** 0354: what a fleet adds up to (`public.fleet_totals`): sums of her ships' own served figures, the wage authority's figure for a day, and her slowest ship. */
export interface FleetTotals {
  ships: number
  attack: number
  hull: number
  hull_max: number
  crew: number
  crew_required: number
  crew_max: number
  /** The names of her ships with fewer hands than they need. */
  short_crew: string[]
  /** `public.fleet_wage`: what her crew costs a day at sea, in ducats (to 4 places; a cargo, navy or pirate ship reads 0). */
  wages_day: number
  /** Null for a fleet with no ship. */
  slowest: { id: string; name: string; speed: number } | null
}

export interface FleetView {
  /** 0354: the fleet's totals. Absent before 0354. */
  totals?: FleetTotals
  /** 0157 — what the captains seated in her ships add (`world.crew_bonuses`). Absent before 0157. */
  crew?: CrewBonuses
  id: string
  name: string
  status: FleetStatus
  /** Bump this into cmd.issue() as `expected_version` to make double-issue impossible (F.3). */
  version: number
  /** Port CODE while docked; null at sea and at open anchor. */
  port: string | null
  /** [lat, lon] while ANCHORED at a bare point of open water (0039); null otherwise. */
  anchor: [number, number] | null
  busy_until: string | null
  /** 0333: in a battle you started, when the first ship of the other side's country gets there. Absent when none will. */
  navy_at?: string
  /** 0432: after a battle she was set upon in, no pirate raids her until this instant (peace_after_flee_minutes). Absent otherwise. */
  peace_until?: string
  /** 0237 — her port time: she may not sail before this instant (a SAIL sent now waits in her queue). Served only
   *  while she is in it, and only while the economy is closed. */
  ready_at?: string
  /** Formation speed in knots, slowest ship first (B.3). */
  speed_kn: number
  endurance_days: number
  /** 0215 — the fleet's WAVE RESISTANCE, `public.fleet_wave(fleet)`: the floor of the average of her hulls'
   *  `wave` (a nau and two barcas read 21). A zone whose `wave_min` is above it is closed to her once the sea
   *  conditions bite (docs/SEA_CONDITIONS_AND_REGIONS.md). Null for a fleet with no hull; absent before 0215. */
  wave?: number | null
  /**
   * ROOM FOR THE NEXT PARCEL, IN TUNS — `public.fleet_free_hold(fleet)` (0017:183), and THE ONE
   * ANSWER to it. It is the same reading `cmd.do_buy` checks against and `public.fleet_load`
   * places into, so what a screen prints and what a BUY refuses on cannot disagree.
   *
   * WHY IT IS A FIELD AND NOT A CLIENT FOLD. It was computed three times on this side — in
   * `domain/fleet/derive.ts`, in `features/command/fleetLimits.ts` and in `MarketScreen`, whose
   * copy subtracted only the cargo and forgot the water and the food, so it had over-reported the
   * free hold since the day it was written. Three spellings of one subtraction is exactly the
   * duplication 0017 folded on the server; the client's answer is now to READ this.
   */
  free_hold: number
  /**
   * WHAT THE CARGO ABOARD COST — goods CODE → the AVERAGE ducats paid per tun of that good, for
   * every good aboard whose cost is KNOWN. `public.fleet_cargo_basis_map(fleet)` (0081), the wire
   * shape of the one reading `public.fleet_cargo_basis`, which `cmd.do_sell` realises profit
   * against. A good aboard that is NOT a key here came aboard without a price (everything aboard
   * on the day 0081 landed; a parcel a probe hand-loaded), and a screen prints NOTHING for it —
   * never zero. The unit is the average because a hold does not keep its parcels apart: a buy
   * blends into it, a sale leaves it unchanged. Nothing on the client folds one: the price a
   * screen prints is this, and the profit a screen prints is the server's own `profit`.
   */
  cargo_basis: Record<string, number>
  /** What this fleet's posted officers are actually worth, per specialty, in PERCENT — already
   *  summed within the specialty and clamped at `officer_bonus_cap_pct` by
   *  `public.fleet_officer_bonus` (0015). Nothing on the client sums `Officer.bonus_pct` itself. */
  officer_pct: Record<OfficerSpecialty, number>
  voyage: FleetVoyage | null
  ships: FleetShip[]
  queue: QueuedOrder[]
}

// ── world.ledger(cursor, limit) ────────────────────────────────────────────────────────────────

export interface LedgerEvent {
  id: string
  /** `FOUNDED` · `TRADE_BUY` · `TRADE_SELL` · `DEPARTED` · `VOYAGE_REPORT` · `WAGES` · … */
  kind: string
  payload: Record<string, unknown>
  /** ISO timestamp. */
  at: string
  /** Null for an event that moved no money. */
  ducats_delta: number | null
  balance_after: number | null
}

export interface LedgerPage {
  events: LedgerEvent[]
  /** Pass back as `cursor` for the next page. Null when the page is the last one. */
  next_cursor: string | null
  /** The purse. Absent (undefined) only when there is no signed-in player at all. */
  ducats?: number
  /** Σ ledger.ducats_delta — must equal `ducats`; the chain enforces it with a trigger. */
  ledger_sum?: number
}

// ── cmd.* ──────────────────────────────────────────────────────────────────────────────────────

export interface ParsedCommand {
  verb: string
  args: Record<string, unknown>
  fleet_id: string
}

export interface PreviewResult {
  ok: true
  parsed: ParsedCommand
  /** Present when the verb was really executed and rolled back. Verb-shaped. */
  estimate?: Record<string, unknown>
  /** CANCEL / CLEAR act at once; there is nothing to estimate. */
  immediate?: boolean
  /** The fleet is at sea, so the order is queueable rather than executable now. */
  queued?: boolean
}

// ── the manifest (0083) ────────────────────────────────────────────────────────────────────────
//
// SEVERAL LINES AT ONE QUAY, LANDING TOGETHER OR NOT AT ALL, receipted as one. `cmd.preview_basket`
// runs the real verbs and rolls them back; `cmd.trade_basket` commits them inside one savepoint.
// Every figure below is READ from the server's leaves inside that transaction — the purse after,
// the hold after, the trading points — never summed on this side of the wire. Numerics may arrive
// as numbers or as strings by transport (lib/json.ts), so `readManifestReceipt` (./manifest.ts)
// normalises them ONCE at the boundary and every caller reads numbers.

/** 0564 — one line of a basket that did NOT go through (`cmd.trade_each`): its place in what was sent, what it asked, and the
 *  server's own refusal (code, sentence, figures, fixes). */
export interface TradeEachRefused {
  /** The line's 0-based place in the lines sent. */
  index: number
  side: 'buy' | 'sell' | null
  /** The good's code as sent ('' when the line named none). */
  good: string
  /** The good's name; null when the code is no good of this world. */
  name: string | null
  qty: number | null
  refusal: Refusal
}

/** 0564 — what `cmd.trade_each` answers: the receipt of the lines that went through (null when none did; each line's `index` is
 *  its place in what was sent), and the lines that did not, each with its reason. `dry`: run and rolled back, nothing moved. */
export interface TradeEach {
  ok: true
  dry: boolean
  receipt: ManifestReceipt | null
  refused: TradeEachRefused[]
  /** The fleet's version after the call (unchanged by a dry run, or when no line went through). */
  version: number | null
}

/** One line of a manifest as the CLIENT stages it: an exact `goods.code`, whole tuns. */
export interface ManifestLine {
  side: 'buy' | 'sell'
  good: string
  qty: number
}

/** One line as the server EXECUTED it. `index` is the line's position in the input array; the
 *  array itself comes back in execution order (sells first, then buys). */
export interface ManifestReceiptLine {
  index: number
  side: 'buy' | 'sell'
  good: string
  name: string
  qty: number
  /** What the purse moved by for this line — the ONLY figure it moved by. */
  total: number
  avg_price: number
  /** `world.quote`'s breakdown of `total`: at mid, the tax, the quay's cut, what the bargain saved. */
  mid_total: number
  tax_total: number
  spread_total: number
  haggle_saved: number
  concession_spent: number
  /** A sale's cost basis per tun, its cost and its profit (0081); null when not on record, and
   *  always null on a buy. */
  basis: number | null
  cost: number | null
  profit: number | null
  /** 0564 — the rest of what the sale itself answered (`cmd.do_sell`), forwarded by the runner as said: the profit tax, the wages
   *  this sale paid, the dock fee of this call, the coin after tax and wages (`net`), and `trip_net`, THE ONE PROFIT of the trip
   *  (0490: profit - tax - wages - dock fee), the figure the arrival card and the Report print. A bill shows `trip_net`, never its
   *  own subtraction. Null on a bought line, where a sale had no known cost, and from a server before 0564. */
  tax: number | null
  wages: number | null
  dock_fee: number | null
  net: number | null
  trip_net: number | null
}

/**
 * 0087 — THE REQUEST a delivery met, as the receipt carries it. The premium is the board's own
 * figure for the lot (`premium_ducats` on the row), paid as its own ledger movement beside the
 * sale; `totals.premium` says the same number and `totals.net` has it in.
 */
export interface ReceiptContract {
  id: string
  good: string
  name: string
  qty: number
  premium_pct: number
  premium_per_unit: number
  premium: number
  expires_day: number
}

export interface ManifestReceipt {
  ok: true
  /** `manifest` from the basket (0083); `fulfil` from a delivery (0087) — 0083's receipt with the
   *  sale as its one line, the premium on the totals, and `contract` beside it. */
  kind: 'manifest' | 'fulfil'
  port: string
  fleet: string
  game_day: number
  /** ISO timestamp. */
  at: string
  lines: ManifestReceiptLine[]
  totals: {
    goods_at_mid: number
    tax: number
    spread: number
    haggle_saved: number
    /** Null when any sold line's basis was not on record. */
    profit: number | null
    bought: number
    sold: number
    /** 0087 — the request's premium, paid as its own PREMIUM movement. 0 on a basket. */
    premium: number
    /** `sold − bought` (+ `premium` on a delivery) — what the purse moved by, signed. */
    net: number
  }
  /** Present on a delivery's receipt (`kind: 'fulfil'`). */
  contract?: ReceiptContract
  /** READ back from `players.ducats`, before and after. */
  purse: { before: number; after: number }
  /** `public.fleet_free_hold` before and after; `tuns_delta` is what the hold took ON (negative
   *  when she lightened). */
  hold: { free_before: number; free_after: number; tuns_delta: number }
  trading: {
    points_before: number
    points_after: number
    delta: number
    level_before: number
    level_after: number
    turnover_after: number
  }
  /** Present on a COMMITTED receipt: the fleet's version after the bump. Absent on a preview. */
  version?: number
}

export interface ManifestPreview {
  ok: true
  estimate: ManifestReceipt
}

// ── the request board (0087) — world.contracts(port) ───────────────────────────────────────────
//
// A PORT ASKS FOR WHAT IT DOES NOT SELL: N units of a good not on its roster, open until a day on
// the calendar clock, paying a premium per unit over the mid it was posted at when the WHOLE lot
// lands. Every figure below was read out of `20260818000087_…sql`'s `world.contracts` and is the
// server's: the client prints them and never sizes, prices or expires a request itself.

export interface TradeRequest {
  id: string
  /** The good's CODE, and its name and category as the market rows carry them. */
  good: string
  name: string
  category: string
  /** The same served tier `MarketGood.rarity` carries (0032's `good_rarity`). */
  rarity?: GoodRarity
  /** 0294 — the same premium class `MarketGood.class` carries. */
  class?: GoodClass
  /** Tons one unit takes (`goods.bulk`), so a tray can say what the lot does to the ship. */
  bulk: number
  /** 0311 — what the budget still pays for, in units. A delivery may be part of it, from any house. */
  qty: number
  /** 0311 — this quay's live bid for the good, what `world.market` serves as `sell`. */
  sale_price: number
  /** 0311 — THE price each: `sale_price` plus the bonus, served as one figure. The client adds nothing. */
  price_each: number
  /** The bonus as a fraction of the posting mid (0.12 = 12%), and per unit, fixed at posting. */
  premium_pct: number
  premium_per_unit: number
  /** 0311 — WHAT IS LEFT of the request's budget, in ducats. */
  premium_ducats: number
  /** 0466 — 'city': the harbour's own request, sized by its budget; 'hold': a load a small ship can carry, with a deadline of hours.
   *  Absent before 0466 (read as 'city'). */
  size?: 'city' | 'hold'
  /** 0466, 0598 — a hold job's whole pay, served as one figure: what the sale of the units left pays now (world.quote's total: the week's
   *  fall walked) plus the bonus on them; null on a city's request. Before 0598 it was the units x (the next unit's price + the bonus). */
  total?: number | null
  /** 0598 — a hold job's city cannot pay for the whole sale now (its purse is short): a delivery is then cut or refused. Absent before 0598. */
  city_short?: boolean | null
  /** 0473 — a hold job's harbour that sells the good (the nearest a Barca sails to and back in half the time the job stands), and a Barca's
   *  real sailing seconds to it from this harbour, served; null on a city's request (and absent from a server before 0473). */
  from?: { code: string; name: string; nm: number | null; sail_seconds: number | null } | null
  mid_at_post: number
  /** Calendar days (`world.game_day`): posted, and the first day it is no longer open. */
  posted_day: number
  expires_day: number
  /** `expires_day − today`, at least 1 for an open request. */
  days_left: number
  /** The instant it closes, ISO — `expires_day` on the calendar clock. Printed relative to now,
   *  the way the fair row prints its end; never as "days" the voyage clock would be read on. */
  expires_at: string
}

export interface RequestBoard {
  /** The port's CODE, or null for an id the world does not know. */
  port: string | null
  game_day: number
  /** How many calendar days a request stays open — the knob, served. */
  deadline_days: number
  /** The OPEN requests, soonest to close first. */
  contracts: TradeRequest[]
}

/** 0288 — ONE of the caller's standing BUY orders at a port (world.requests). `qty` and `escrow`
 *  are what is LEFT of it; a fill sells the merchant's goods to the house at `unit_price`. */
export interface MarketRequestRow {
  id: string
  good_id: string
  /** The good's code (the market's own key), served. */
  code: string
  name: string
  qty: number
  unit_price: number
  escrow: number
  created_at: string
}

/** 0288 — `world.requests(port)`: the caller's own open requests there, and the server's answer to
 *  "is this my home city" (the same reading cmd.request_place enforces, so the door and the gate
 *  can never disagree). */
export interface PortRequests {
  home: boolean
  requests: MarketRequestRow[]
}

/** 0288 — the placement's answer: the row as it now stands. */
export interface RequestPlacement {
  request: { id: string; qty: number; unit_price: number; escrow: number }
}

/** 0288 — the cancel's answer: how much of the escrow came back. */
export interface RequestCancel {
  refund: number
}

/**
 * The order as `cmd.issue()` reports it back — NOT a full QueuedOrder. The issue payload carries
 * six fields and deliberately omits `text` and `verb`: the caller just supplied the text, and the
 * queue in the same response carries both for every order that is still live.
 */
export interface IssuedOrder {
  id: string
  seq: number
  status: OrderStatus
  error_code: string | null
  error_message: string | null
  /** As on QueuedOrder — the refusal's figures, served (0050), never derived from the sentence. */
  figures: RefusalFigures | null
  result: Record<string, unknown> | null
}

export interface IssueResult {
  ok: true
  order: IssuedOrder
  queue: QueuedOrder[]
  /** The fleet's version AFTER the issue. Carry it into the next call. */
  version: number
  fixes: string[]
  error_code: null
  error_message: null
}

export interface CancelResult {
  ok: true
  /** The `seq` that was cancelled. */
  cancelled: number
  queue: QueuedOrder[]
}

export interface ClearResult {
  ok: true
  /** How many pending orders were dropped. */
  cancelled: number
  /** A voyage already at sea keeps sailing — RECALL is not a V0 verb. */
  active_left_running: boolean
  note: string | null
  queue: QueuedOrder[]
}

/**
 * What `cmd.divert()` hands back when a sailing fleet answers her helm (0039). She turns WHERE
 * SHE IS: `at` is the "lat,lon" of the turn, and the onward passage to `dest` is already under
 * way — the refusals (E_NOT_SAILING, E_NO_SUCH_PORT, E_SAME_DEST, E_LAND…) arrive as a `Refusal`
 * as usual.
 */
export interface DivertResult {
  ok: true
  /** "lat,lon" of the point she turned at. */
  at: string
  /** The port CODE she was bound for, or "open sea". */
  was: string
  /** The port CODE — or "lat,lon" point — she now makes for. */
  dest: string
  queue: QueuedOrder[]
}

/**
 * What `cmd.found_house()` hands back when a captain signs the book (0011).
 *
 * There is no uid in the request and none in the reply: the server took the identity from the JWT,
 * so a client can only ever have founded its own house. A refusal arrives as a `Refusal` through
 * the usual `RpcResult`, never as a field on this — E_ALREADY_FOUNDED, E_NAME_TAKEN, E_BAD_NAME,
 * E_NO_SUCH_NATION and E_NOT_SIGNED_IN are the five the migration can raise; 0187 adds E_MINOR_POWER
 * (a local ruler, or the pirates until `pirates_joinable` is set: not a power a company may sail for).
 */
export interface FoundedHouse {
  player_id: string
  company_name: string
  nation: string
}

// ── 0013-0016: the record, the house, the roster and the school ─────────────────────────────────

/** The spans a price chart can ask for (0226): the fine record for a day, the hourly open/high/low/close
 *  for a week or a month, the daily for a year or for ever. The server picks the tier by span. */
export type PriceSpan = '1d' | '1w' | '1m' | '1y' | 'all'

/** One point of a good's price at a city, BOTH SIDES (0226): `ask` is what the city asks a unit (null
 *  where it does not sell the good — 0061), `bid` what it pays. On the folded tiers (`hour`, `day`) ask
 *  and bid are the period's CLOSE and the `_lo` / `_hi` fields its low and high; the fine tier carries
 *  none of them. */
export interface PricePoint {
  at: string
  ask: number | null
  bid: number
  ask_lo?: number | null
  ask_hi?: number | null
  bid_lo?: number
  bid_hi?: number
  /** The city's stock at the sample, on the fine tier only (0183's strip). */
  stock?: number
}

/** `world.price_series(port, good, span)` — THE chart read (0226): one good at one city over a span,
 *  oldest point first, from the tier the span lives in. `recording` false means the record does not
 *  keep this pair yet (a city that does not sell the good, never asked for): the store presses
 *  `cmd.watch_price` once and the next tick starts the line. `points` is `[]` until then. */
export interface PriceSeries {
  port: string
  good: string
  span: PriceSpan
  tier: 'fine' | 'hour' | 'day'
  /** How many real seconds one point spans: the drift slot, an hour, or a day. */
  step_seconds: number
  now: string
  /** The city sells the good, so every point carries an ask. */
  offered: boolean
  recording: boolean
  points: PricePoint[]
}

/** One trade in `world.city_good_trades` (0227): a company bought from or sold to the city. */
export interface CityGoodTrade {
  at: string
  /** The company's name — a player's or a merchant's. */
  company: string
  merchant: boolean
  /** The caller's own company. */
  own: boolean
  /** The company's side: it bought from the city, or sold to it. */
  side: 'bought' | 'sold'
  qty: number
  /** Price each. */
  price: number
  total: number
}

/** `world.city_good_trades(port, good, limit)` (0227, owner row 211): a city's trades of one good over
 *  the last `days`, newest first. */
export interface CityGoodTrades {
  port: string
  good: string
  now: string
  days: number
  trades: CityGoodTrade[]
}

/** `cmd.watch_price(port, good)` (0226): the record now keeps this pair. */
export interface WatchPriceResult {
  recording: boolean
  /** True when the press added (or refreshed) a watch; false for a pair the city sells, recorded anyway. */
  watched: boolean
  pairs: number
  evicted: number
}

/** Fame, DERIVED from the append-only record every time it is asked (0014) — never a stored
 *  counter, so it cannot drift from the ledger it is computed from. */
export interface PlayerFame {
  trade: number
  exploration: number
  total: number
  ports_reached: number
  turnover: number
}

/** 0215 — one zone of the sea conditions (`public.sea_zones` + its boxes on the sea raster). */
export interface SeaZone {
  code: string
  name: string
  /** The title a captain needs to enter it (1–8 today). */
  title_min: number
  /** The fleet wave resistance it asks (0 on home waters, 70 on the open Pacific). */
  wave_min: number
  /** Requirement order: the first zone that refuses, in this order, is the one named. */
  ord: number
  /** 0396 — how many harbours lie in it. Absent before 0396 is deployed. */
  harbours?: number
  /** The boxes that cut it out of its raster sea(s); a box with no bounds is the rest of that sea. */
  boxes: Array<{
    sea: string
    ord: number
    lat_min: number | null
    lat_max: number | null
    lon_min: number | null
    lon_max: number | null
  }>
}

/** 0215 — `world.sea_conditions()`: the zones, the caller's title, her fleets' wave, and the switch. The client
 *  prints these and derives none (docs/SEA_CONDITIONS_AND_REGIONS.md). */
export interface SeaConditions {
  /** Whether the conditions bite yet (`sea_conditions_bite`); false = the zones are a reading only. */
  bite: boolean
  /** The caller's title, or null for no company. */
  title: { level: number; name: string | null; max: number } | null
  titles: Array<{ level: number; name: string }>
  zones: SeaZone[]
  fleets: Array<{
    id: string
    name: string
    wave: number | null
    /** 0396 — the code of the harbour she lies at; null at sea. Absent before 0396 is deployed. */
    port?: string | null
    /** 0396 — ONLY the zones that refuse her, keyed by zone code: each is the one rule's own figures for that zone
     *  (`public.sea_refusal`), with which of the two asks is short. A zone not here is open to her. Served whether
     *  or not the conditions bite (`bite` says if it binds). Absent before 0396 is deployed. */
    seas?: Record<string, SeaRefusal['figures']>
  }>
  /** How often a course is sampled for the zones it crosses, in nautical miles (`sea_sample_nm`). */
  sample_nm: number
  /** 0396 — the codes of the countries whose capital lies in a sea that asks a title: while the conditions bite no
   *  company is founded under one (`cmd.found_house` answers E_FAR_POWER). Absent before 0396 is deployed. */
  far_powers?: string[]
  /** 0396 — her capital's sea (the capital of the country she sails for now). Seas that ask the same title are her HOME
   *  WATERS: they never ask her title (`public.sea_floor`, `public.sea_judge`). Null with no company. Absent before 0396. */
  home_sea?: { code: string; name: string; title_min: number } | null
}

/** 0396 — `world.sea_zone_map()`: where each sea lies. The grid is the sea raster's (row 0 the north edge, column 0
 *  at -180, `cell_deg` a cell). `runs[row]` is "value:count,value:count,…" across that row; `codes[value]` is the
 *  zone's code, and value 0 (`codes[0]` null) is land or water with no zone. */
export interface SeaZoneMap {
  cols: number
  rows: number
  cell_deg: number
  codes: Array<string | null>
  runs: string[]
}

/** The signed-in house, reading itself (0014). */
export interface PlayerHouse {
  id: string
  company_name: string
  nation: string | null
  nation_name: string | null
  ducats: number
  company_level: number
  /** 0215 — THE TITLE, derived (`public.title_level`): the lower of her Trading and Exploration levels, capped at
   *  `title_max` (11). Before 0215 this was a stored column nothing moved (always 1). */
  title_level: number
  /** 0215 — the title's name (`public.title_names`), e.g. "Master" at 3. Absent before 0215. */
  title_name?: string | null
  founded_at: string
  fleets: number
  ships: number
  /** Where her first fleet lies, or null while every fleet is at sea. There is no home port in this
   *  game, so this is reported as what it is rather than as a base. */
  lying_at: string | null
  fame: PlayerFame
  /** 0069 — the three tracks. Fame is one number for a board; a LEVEL is what promotion requires. */
  levels: PlayerLevels
  /** 0143 — when the company may next change its country (`cmd.change_country`), or null: it may now. */
  nation_change_at: string | null
  /** 0503: how many times the company has taken a new name (`cmd.rename_company`). Absent before 0503. */
  renames?: number
  /** 0503: true while her next rename is free (the first is; a later one waits for the owner's decision on payment). Absent before 0503. */
  rename_free?: boolean
  /** 0509: her HQ cities (`public.hq_card`). Absent before 0509. */
  hq?: HqCard
  /** 0509: the Restart press (`public.restart_card`); null while dark, absent before 0509. */
  restart?: RestartCard | null
  /** 0241 (owner row 230): what the company owes the cities (dock fees, a SAIL's stores on credit) — absent at 0. */
  owed?: number
  /** 0241: true while a SAIL's stores may run on credit (the economy closed) — absent otherwise. */
  on_credit?: boolean
  /** 0352 — her Reputation (`public.reputation_card`). Absent before 0352. */
  reputation?: ReputationCard
}

/** 0509 — `public.hq_card`: `at` the first HQ's harbour code (null: none on record), `list` every one in slot order, `next` what the
 *  next HQ asks (null while dark). */
export interface HqCard {
  at: string | null
  list: { slot: number; port: string; since: string }[]
  next: { slot: number; total_level: number | null; ducats: number | null; reputation: number | null } | null
}

/** 0512 — `world.hq_open(port)`: what opening her next HQ in that city asks (each need with what she has), and why not now (null: she may press).
 *  Dark: {on: false}. `refusal` is cmd.refusal's shape ({code, sentence, figures?}). */
export type HqOpenView =
  | { on: false }
  | {
      on: true
      slot: number | null
      set: boolean
      needs: Record<'level' | 'ducats' | 'reputation', { have: number; need: number | null }>
      refusal: { code: string; sentence: string; figures?: RefusalFigures } | null
    }

/** 0512 — `cmd.open_hq(port)`: the slot opened, the city, her purse after, and her HQ list as it now stands. */
export interface HqOpened {
  slot: number
  port: string
  purse: number
  hq: HqCard
}

/** 0509 — `public.restart_card`. `refusal` null: she may restart now; else why not, in the server's words. `nations`: codes. */
export interface RestartCard {
  refusal: { code: string; sentence: string } | null
  nations: string[]
}

/** 0509 — `cmd.restart_company`: the new company, and what the closed one left. Refusals: E_NOT_IN_USE, E_CONFIRM, E_NOT_EUROPE,
 *  E_BAD_NAME, E_NAME_TAKEN, E_RESTART_TODAY, E_IN_BATTLE, E_CONTRACT_OUT, E_NO_HARBOUR, E_BUSY. */
export interface CompanyRestarted {
  player_id: string
  company_name: string
  nation: string
  closed: { ducats: number; port: string; debts_paid: number; dividends: number; requests: number; contracts_cancelled: number; contracts_failed: number; fleets: number; ships: number }
}

/** 0352 — one row of the Reputation book, as the card serves it. `delta` is positive for an earn, negative for a spend. */
export interface ReputationRow {
  seq: number
  kind: string
  delta: number
  at: string
}

/** 0352 — `public.reputation_card`: the balance, what the capped kinds earned today against the day's cap, the newest
 *  book row's number, and the 8 newest rows (newest first). A company that has earned nothing reads zeros. */
export interface ReputationCard {
  balance: number
  today: number
  cap: number
  seq: number
  recent: ReputationRow[]
  /** 0356 — the level of each track whose crossing was PAID (`public.house_level_marks`; no row reads 1). Not a level: a
   *  level is `PlayerHouse.levels`. A served level above its mark is a crossing `cmd.level_up` will pay. Absent before 0356. */
  level_marks?: { trading: number; exploration: number; combat: number }
  /** 0356 — the gift a level (`rep_level_per_level`): reaching level L pays `level_gift × L`. 0: no gift. Absent before 0356. */
  level_gift?: number
}

/** 0356 — one level crossing as `public.level_marks_settle` paid it: the `LEVEL_UP` event's payload, and a row of `cmd.level_up`'s answer. */
export interface LevelCrossing {
  /** A level's code (`public.level_skills`): trading, exploration, combat, and since 0411 the levels raised by doing. */
  track: string
  level: number
  /** The Reputation the crossing booked (0 while the gift is off). */
  reputation: number
}

/** One track of DESIGN 8. `level` is the same curve for all three, so "level 4" means one amount
 *  of work whichever word comes before it. */
export interface LevelTrack {
  points: number
  level: number
}

export interface PlayerLevels {
  trading: LevelTrack & { turnover: number }
  exploration: LevelTrack & { ports_reached: number; nm_sailed: number }
  /** 0127: derived from the pirates her voyages saw off; `playable` true. Before 0127 it read zero
   *  with `playable: false` (migration 0035, deliberately). */
  combat: LevelTrack & { playable: boolean }
}

/** `world.player()`. `player` is NULL for a signed-in account that has not signed the book yet —
 *  a STATE, not a refusal, which is why it is not an error result. */
export interface PlayerView {
  player: PlayerHouse | null
}

export type OfficerSpecialty = 'NAVIGATOR' | 'QUARTERMASTER' | 'SURGEON' | 'PURSER'

export interface Officer extends CaptainCard {
  code: string
  name: string
  /** Her job's code (0156: any of the 25 traits); `takes_effect` says whether a rule reads it. */
  specialty: string
  bonus_pct: number
  wage: number
  blurb: string
  port: string | null
  nation: string | null
  /** FALSE when no rule reads this specialty yet (0015 wires NAVIGATOR only). A card that hid this
   *  would be selling a bonus that does nothing — the UI must print it. */
  takes_effect: boolean
  hired: boolean
  /** The fleet they serve in, by NAME, or null for an officer ashore. */
  fleet: string | null
  /** 0157 — the ship and the cabin she sits in (null ashore). Absent before 0157. */
  ship?: string | null
  seat?: number | null
  /** 0127 — the level of YOUR signing of her (per signing), null when you have not signed her.
   *  Absent on a server older than 0127. */
  level?: number | null
}

export interface OfficerRoster {
  /** The most any one fleet may gain from officers of one specialty, in percent. */
  bonus_cap_pct: number
  specialties_read: OfficerSpecialty[]
  officers: Officer[]
}

/** 0131: `NONE` — a catalogue skill that changes nothing yet (docs/SHIPS_AND_SKILLS.md §5.2; S11). */
export type SkillEffect = 'ENDURANCE' | 'SPEED' | 'TRADE_CAP' | 'SPREAD' | 'NONE'

/** A refusal value as the server serves it inside a read (cmd.refusal, 0050). */
export interface ServedRefusal {
  code: string
  sentence: string
  figures?: RefusalFigures
}

/** One prerequisite of a skill (0131): `met` is the server's comparison with the level held now. */
export interface SkillPrereq {
  code: string
  name: string
  level: number
  /** 0 = always needed; rows sharing a choice > 0 need any one of them. */
  choice: number
  met: boolean
}

export interface Skill {
  code: string
  name: string
  effect: SkillEffect
  pct_per_level: number
  blurb: string
  /** 0 when never studied. Since 0131 a queued level counts the instant its finish passes. */
  level: number
  /** What adding the next level costs (the enrolment, or 0 once enrolled), or null at the ceiling. */
  next_cost: number | null
  /** FALSE when no rule reads this effect yet. */
  takes_effect: boolean
  // ── 0131 (docs/SHIPS_AND_SKILLS.md §5): every answer below is the server's ──
  group: string
  rank: number
  prereqs: SkillPrereq[]
  enrolled: boolean
  enrol_cost: number | null
  /** "Taught at any academy." — null once enrolled. */
  enrol_where: string | null
  /** A docked fleet of yours that can enrol here now, or null. */
  enrol_fleet: string | null
  /** Why no docked fleet can enrol (the verb's own refusal), or null. */
  enrol_refusal: ServedRefusal | null
  can_enrol: boolean
  /** The highest level of this skill already in the queue, or null. */
  queued_to: number | null
  /** The level that would be added next, or null at the ceiling. */
  next_level: number | null
  sp: number
  sp_next: number | null
  /** Real seconds the next level takes to train. */
  train_seconds: number | null
  can_queue: boolean
  /** Why the next level cannot be queued (the verb's own refusal), or null. */
  queue_refusal: ServedRefusal | null
}

/** One entry of the training queue (0131): served, in order, unfinished only. */
export interface SkillQueueEntry {
  pos: number
  code: string
  name: string
  level: number
  starts_at: string
  finishes_at: string
}

export interface SkillGroup {
  code: string
  name: string
}

export interface SkillBook {
  max_level: number
  base_cost: number
  effects_read: SkillEffect[]
  skills: Skill[]
  // ── 0131 ──
  groups: SkillGroup[]
  queue: SkillQueueEntry[]
  queue_max: number
  sp_per_hour: number
  /** When the last queued level finishes, or null with an empty queue. */
  eta: string | null
  now: string
}

/** What `cmd.skill_queue_set` / `cmd.study_skill` hand back on success (0131). */
export interface SkillQueueSet {
  queue: SkillQueueEntry[]
  eta: string | null
}

/** What `cmd.skill_enroll` hands back on success (0131). */
export interface SkillEnrolled {
  skill: string
  name: string
  paid: number
  port: string
}

// ── the board (0025) ───────────────────────────────────────────────────────────────────────────

/**
 * ONE HOUSE'S LINE ON THE BOARD. Four things and no fifth: a name, a nation, a standing, and the
 * fames the standing is computed from.
 *
 * WHAT IS DELIBERATELY ABSENT, and why it is absent HERE as well as on the server: no purse, no
 * cargo, no fleet, no ship, no port, no ledger line. DESIGN J.1 makes the order book the only PvP
 * surface, so another house's purse and the harbour her fleet lies in are not colour — they say
 * what she can afford to corner and where to be waiting. `public.standings` carries RLS with NO
 * policy and NO grant to any client role, so this shape is what the server can physically hand
 * over, not a subset a screen politely asks for.
 */
export interface StandingRow {
  /** Competition rank: two houses level are BOTH 1st and the next is 3rd. */
  position: number
  /** True when at least one other house shares this position. */
  tied: boolean
  company_name: string
  nation: string
  trade_fame: number
  exploration_fame: number
  total_fame: number
  ports_reached: number
  is_you: boolean
  /** 0148 — the cities this company is mayor of (names). */
  mayor_of?: string[]
}

/**
 * THE BOARD IS SETTLED, NOT LIVE, and it says so. `settled_at`/`age_seconds` are what let a screen
 * print "as of four minutes ago" instead of implying a figure that moves while you read it — your
 * OWN figures stay live through `world.player()`, which is the one place a house reads itself.
 *
 * `season` is null and stays null until something records a boundary. It is carried rather than
 * omitted so that the day seasons land, no payload shape changes.
 */
export interface StandingsBoard {
  settled_at: string | null
  age_seconds: number | null
  board_slot: number | null
  slot_seconds: number
  houses: number
  board_size: number
  season: null
  board: StandingRow[]
  /** Your line even when you are off the end of the board; null before the book is signed. */
  you: (Omit<StandingRow, 'company_name' | 'nation' | 'is_you'> & { on_board: boolean }) | null
  /** Present only on an empty world — a STATE with its reason, never a refusal. */
  why?: string
}

/** One row of `world.houses_week()` (0467): a merchant house or a company, by this week's profit. */
export interface HouseWeekRow {
  position: number
  tied: boolean
  company_name: string
  nation: string | null
  /** True for a company (a player's), false for a merchant house. */
  company: boolean
  /** The week's profit (0594): the sum of the house's sales' trip profit over the week of `public.week_start`, HQ's Earned. */
  net: number
  is_you: boolean
}

/**
 * `world.houses_week()` (0467) — Rank's houses' board: the merchant houses and the companies with a login, by this week's profit.
 * Dark (`houses_board_enabled` false) the server answers `{on: false}` and nothing else.
 */
export interface HousesWeek {
  on: boolean
  week?: string
  /** The ledger is counted up to here (the history job's mark); `age_seconds` is measured by the server. */
  through?: string | null
  age_seconds?: number | null
  houses?: number
  board_size?: number
  board?: HouseWeekRow[]
  /** Your line, wherever you stand; null when you are not on the board (no company, or no login). */
  you?: {
    position: number
    tied: boolean
    net: number
    on_board: boolean
    /** The house just ahead of you and how far: null when you lead. */
    ahead: { name: string; gap: number } | null
    /** 0473 — your figure is counted in the read (the other rows are the history job's, `through` / `age_seconds`). */
    live?: boolean
  } | null
  /** 0594 — present only while this week's count is not whole (it began after the week did): then `you` is null and `board` empty,
   *  and `next` is the turn the first whole week starts at. */
  since?: string | null
  next?: string
  /** 0594 — present (true) only just after a turn, until the job's count has reached the new week: `you` is null and `board` empty. */
  starting?: boolean
  /** 0594 — last week, once it ended counted whole; null or absent otherwise (a later restart of the count does not take it away). */
  last?: HousesLastWeek | null
}

/** Last week of `world.houses_week()` (0594): its top three, how many houses, and your final place. */
export interface HousesLastWeek {
  week: string
  houses: number
  /** The top three, in the served order. */
  board: HouseWeekRow[]
  /** Your final line; null when you were not on last week's board. */
  you: {
    position: number
    tied: boolean
    net: number
    ahead: { name: string; gap: number } | null
    /** Your place the week before that, when it was counted whole too. */
    before?: { position: number; houses: number }
  } | null
}

// ── what is on at the quay (0026) ──────────────────────────────────────────────────────────────

/** The one effect a timed modifier may reach today. Speed is absent ON PURPOSE: `voyage.depart`
 *  freezes a fleet's speed into `voyages.speed_profile`, and a modifier that moved a frozen number
 *  would be folded into a stored total the moment she sailed. */
export type BuffEffect = 'SPREAD' | 'WANT' | 'TOLL'   // 0469: WANT (a city pays a multiple for goods of a kind) and TOLL (points on the cut)

/** An authored kind of thing that can be on — the calendar is DATA, so magnitude, duration, season
 *  length and chance all live on this row rather than in a knob table beside it. */
export interface BuffKind {
  code: string
  name: string
  subject_kind: string
  effect: BuffEffect
  magnitude_pct: number
  /** How long one runs, in real seconds (0317). */
  duration_seconds: number
  /** The calendar half. NULL in BOTH of these means "this kind is not on a calendar" — a buff some
   *  other rule awards (0026:173-176 makes that a CHECK). Nothing authored today is in that state,
   *  which is exactly why the null branch has to be handled rather than assumed away. */
  season_seconds: number | null
  chance_per_season: number | null
  blurb: string
  /** False when no rule reads this effect yet. Nothing authored today is false. */
  takes_effect: boolean
}

/** A kind that is actually on, at one port, between two instants. */
export interface RunningBuff {
  code: string
  name: string
  effect: BuffEffect
  magnitude_pct: number
  blurb: string
  starts_at: string
  ends_at: string
  /** Inside its window right now. A row outside its window moves nothing. */
  live: boolean
  takes_effect: boolean
}

export interface PortBuffs {
  code: string
  name: string
  /** The port's cut AFTER anything running — the published figure every captain sees. */
  spread_published: number
  buff_pct: number
  running: RunningBuff[]
}

/**
 * Reading this winds the calendar where pg_cron is absent (0009's catch-up idiom) — but SINCE 0028
 * IT IS NO LONGER THE ONLY THING THAT DOES. `world.fleets()`, the read AppShell makes every thirty
 * seconds, winds it too, so a fair happens whether or not anybody opens a quay. Both call the one
 * writer, `public.tick_buff_calendar`; neither decides when a fair happens.
 */
export interface BuffsView {
  now: string
  effects_read: BuffEffect[]
  cap_pct: number
  kinds: BuffKind[]
  /** Null when asked without a port — the catalogue with nobody's quay attached. */
  port: PortBuffs | null
}

// ── the world events (0469) ─────────────────────────────────────────────────────────────────────

/** A famine, a festival or a blockade the server has named at a harbour (`world.world_events`). */
export type WorldEventCode = 'FAMINE' | 'FESTIVAL' | 'BLOCKADE'

export interface WorldEvent {
  id: string
  code: WorldEventCode
  effect: BuffEffect
  /** A WANT's multiple (the city pays this times the price for goods of `categories`); null for a TOLL. */
  mult: number | string | null
  /** A TOLL's points of the price added to the port's cut; null for a WANT. */
  toll_pct: number | string | null
  categories: string[]
  port_id: string
  port_code: string
  port_name: string
  starts_at: string
  ends_at: string
  /** On now (it has started); otherwise announced. The server's reading at `now`. */
  live: boolean
}

/** Dark (`world_events_enabled` false): `{on: false}` and nothing else. */
export interface WorldEvents {
  on: boolean
  now?: string
  events?: WorldEvent[]
}

/** What `cmd.hire_officer` / `cmd.study_skill` (0166: `cmd.post_officer` is retired — `cmd.seat_captain` seats) hand back. A refusal arrives as
 *  a `Refusal` through the usual `RpcResult`, never as a field here. */
export interface HiredOfficer {
  officer: string
  name: string
  specialty: OfficerSpecialty
  bonus_pct: number
  fleet: string | null
  paid: number
}

/** 0131: the Academy button enrols (if needed) and QUEUES the next level — no level is sold at once. */
export interface StudiedSkill extends SkillQueueSet {
  skill: string
  name: string
  /** The level added to the queue. */
  level: number
  /** The enrolment paid by this press, or 0. */
  paid: number
}

// ── STANDING ROUTES (0092) ──────────────────────────────────────────────────────────────────────
// A route is a loop of harbours that writes its fleet's next orders into the ONE queue whenever the
// queue runs dry in port; the executor that runs them is the same one a typed order meets. Every
// figure below — a lap's sold / bought / wages / net, when the next lap may start — is SERVED by
// `world.standing_routes()`. Nothing on this side adds, subtracts or predicts any of it.

/** One trade line at a stop, as saved. `good` null on a SELL = everything on board. */
export interface StandingRouteLine {
  ord: number
  kind: 'SELL' | 'BUY'
  /** Good CODE, or null for "sell everything". */
  good: string | null
  /** Units; null = ALL. */
  qty: number | null
  /** BUY: the Max price each. SELL: an explicit floor. */
  price_limit: number | null
  /** SELL only: the floor is what it cost (the served basis). */
  at_profit: boolean
}

export interface StandingRouteStop {
  ord: number
  /** Port CODE. */
  port: string
  /** The proposed course of the leg FROM this stop TO the next — [[lat, lon], …]. */
  course: [number, number][]
  repair: boolean
  /** 0096: hire back to `crew_required` before sailing on (`HIRE n`, rendered by the one tail).
   *  Optional for serve-order: a server older than 0096 does not serve it. */
  crew_up?: boolean
  lines: StandingRouteLine[]
}

/** One closed lap, every figure served (0092 §6: summed from the executors' own results). */
export interface StandingRouteLap {
  lap_no: number
  started_at: string
  closed_at: string | null
  stops_done: number
  sold: number
  bought: number
  supplies: number
  repairs: number
  /** Paid out of the sales' profit, never past it (0128). */
  wages: number
  net: number
  /** The refused trade lines that were stepped over, in the server's own words. */
  skipped: { port?: string; line: string; verb?: string; code: string; sentence?: string }[]
}

/** Derived on the server, never stored: `stopped` IS a failed order in the fleet's queue; `blocked`
 *  (0093) is a fleet that cannot move on by itself (unable to sail, adrift, anchored). */
export type StandingRouteState = 'off' | 'unassigned' | 'paused' | 'stopped' | 'blocked' | 'waiting' | 'sailing' | 'in_port'

export type StandingRoutePausedReason =
  | 'player'
  | 'reserve'
  | 'losing'
  | 'off_route'
  | 'error'
  | 'edited'
  /** 0096 — the world's own pauses of a MERCHANT route (docs/NPC_TRADERS.md §4.5); a player's
   *  route never carries them, but the word table is one. */
  | 'dark'
  | 'laid_up'

export interface StandingRoute {
  id: string
  name: string
  reserve: number
  stop_after_losing_laps: number
  fleet: { id: string; name: string } | null
  cursor: number
  lap_no: number
  /** 0096: this route's own pace (null = the knob). Read-only; the editor never writes it. */
  laps_per_game_day?: number | null
  state: StandingRouteState
  paused_reason: StandingRoutePausedReason | null
  /** When a paced route may start its next lap (ISO time), or null. */
  next_lap_at: string | null
  /** The halted order's refusal when `state` is `stopped`. */
  stopped: { seq: number; line: string; code: string; sentence?: string; figures?: RefusalFigures } | null
  /** The stop the fleet is at or bound for, by port CODE. */
  heading_to: string | null
  stops: StandingRouteStop[]
  /** The lap in progress, if one is open. */
  lap: { lap_no: number; started_at: string; stops_done: number; skipped: number } | null
  /** The last ten closed laps, newest first. */
  laps: StandingRouteLap[]
  /** 0278 (the month): the one earnings reading, composed into the book — the fold and the tray print
   *  `laps_done` / `total` from it, never a figure they made themselves. Money is all-time. */
  earnings: RouteEarnings
}

/** What `world.standing_routes()` serves: the company's routes and the knobs they live under. */
export interface StandingRouteBook {
  /** The dark-first switch. False: every verb refuses E_UNAVAILABLE and no route moves. */
  enabled: boolean
  max: number
  stop_max: number
  line_max: number
  laps_per_game_day: number
  routes: StandingRoute[]
}

/** The payload `cmd.standing_route_save` takes for one stop. */
export interface StandingRouteStopDraft {
  port: string
  course: [number, number][]
  repair?: boolean
  crew_up?: boolean
  lines: { kind: 'SELL' | 'BUY'; good?: string | null; qty?: number | null; price_limit?: number | null; at_profit?: boolean }[]
}

export interface StandingRouteSaved {
  ok: true
  id: string
  name: string
  stops: number
}

export interface StandingRouteDeleted {
  ok: true
  deleted: string
}

export interface StandingRouteAssigned {
  ok: true
  route: string
  fleet: string | null
}

export interface StandingRoutePaused {
  ok: true
  route: string
  paused: boolean
}

// ── MERCHANTS (0099, docs/NPC_TRADERS.md §7) ───────────────────────────────────────────────────
// A merchant company is a company the world keeps (`players.is_npc`). These are the ONLY shapes in
// which one reaches a client: where its fleets are (`world.sea_traffic`) and one fleet's card
// (`world.npc_fleet_card`). Neither carries a queue, a cost basis, a version or a ledger line.

/** The nation family a merchant's hull is inked in (`npc_houses.ink`, authored world data). 0341: and 'pir', a merchant of the Brethren. */
export type MerchantInk = 'prt' | 'esp' | 'nld' | 'eng' | 'han' | 'ita' | 'ott' | 'east' | 'pir'

/** One merchant fleet on the sea, in the voyage shape the chart already draws. At sea `voyage` is
 *  the CURRENT SEGMENT only (two points, `position.seg_index` 0) — all the drift needs. */
export interface TrafficFleet {
  id: string
  company: string
  nation_code: string | null
  ink: MerchantInk
  name: string
  status: FleetStatus
  /** Hulls in the fleet. */
  ships: number
  /**
   * WHAT THOSE HULLS ARE — `ship_classes.code` per hull, FLAGSHIP FIRST then the order she was
   * built in (0102, owner row 120). As long as `ships`.
   *
   * CODES, not names: a code is the server's own identifier and a name is prose that may be
   * re-worded or translated, and the chart was carrying a name-to-class table for `world.fleets`
   * for exactly that reason. A code the client does not know draws the class-less hull rather than
   * the nearest guess — the lesser answer may be lesser, never wrong.
   */
  hulls: string[]
  /** Port CODE she lies in, or null at sea. */
  port: string | null
  /** The SERVED roadstead of that port, [lat, lon] — where the chart draws her at anchor. */
  roadstead: [number, number] | null
  anchor: [number, number] | null
  /** No `id`: a served voyage id would be a callable handle. */
  voyage: Omit<FleetVoyage, 'id'> | null
  /** When her next lap may start (ISO), while she is held in port; else null. */
  next_lap_at: string | null
  /**
   * HER LOOP, THINNED FOR DRAWING — `[lat, lon]` points, or null (0111, owner row 125: *"major
   * fleet shoud also show the routes as well"*). Served only for a fleet of `fleet_lane_min_ships`
   * hulls or more that has a standing route; null for everyone else, and null is a real answer, not
   * a missing key.
   *
   * NOT A COURSE AND NOT SAILABLE. `voyage.course` beside it is her real, raster-verified leg;
   * this is the WHOLE loop decimated to `fleet_lane_points_max` points, and between two of them
   * the straight segment crosses land. It exists to be drawn at a span where a continent is forty
   * pixels wide. Nothing may sail it, measure a distance from it, or derive a position on it — the
   * server will not even let a client ask for one (`public.route_lane` is revoked from every client
   * role), and the only reason it is on the wire at all is that the chart cannot invent it.
   */
  lane: [number, number][] | null
  /** 0310: served on a crown's cargo ship, 0331: and on a navy ship, 0339: and on a pirate ship, alone, so a merchant's row is what it always was. Absent = a merchant. */
  kind?: 'CARGO_SHIP' | 'NAVY' | 'PIRATE'
}

/**
 * ONE MERCHANT'S VOYAGE AS ITS FROZEN FACTS (0118, `world.sea_roster`): the whole course, each leg's
 * nm, departure and the served eta. No computed position: the client places her in time
 * (`src/live/seaRoster.ts`), so the server never walks 800 voyages day by day on every beat.
 */
export interface RosterVoyage {
  to: string | null
  dest_point: [number, number] | null
  course: [number, number][]
  /** One per segment of `course`, in nautical miles, off the same frozen path. */
  legs_nm: number[]
  eta: string
  total_nm: number
  departed_at: string
  /** 0323 — the battles that held her, served only when there are any: a roster row is placed from frozen facts, and these are among them. */
  holds?: VoyageHold[]
}

/** One roster row — `world.sea_traffic`'s row with the voyage served as its frozen facts. */
export interface RosterFleet extends Omit<TrafficFleet, 'voyage'> {
  voyage: RosterVoyage | null
}

/** `world.sea_roster(p_since)` (0118): every merchant (`full`), or the ones whose state moved. */
export interface SeaRoster {
  enabled: boolean
  at: string
  full: boolean
  fleets: RosterFleet[]
}

export interface SeaTraffic {
  /** The dark-first switch (`npc_traders_enabled`). False: `fleets` is empty. */
  enabled: boolean
  at: string
  fleets: TrafficFleet[]
  /**
   * EVERY merchant fleet in the world, not only the ones in `fleets` (0102). The read carries a
   * cap (`sea_traffic_max`) and, when it was handed a window, only what that window could see; at
   * the roster the owner asked for (row 118) serving them all on every beat is not a read anyone
   * should pay for to look at one sea.
   */
  total: number
  /** `total` minus what was served — the window and the cap in one number. A read that truncates
   *  silently is a read that teaches the player the sea is empty, so it never does. */
  omitted: number
}

/**
 * WHAT A MERCHANT IS DOING AT ONE HARBOUR (0104, owner row 121: *"By clicking the city, i get to
 * see what trading ships started, resting, ending etc."*). DERIVED by the server from her route's
 * stops and cursor, its hold and its pause, and from where her fleet is — never stored, and never
 * recomputed here. The words are spelled once, in `src/features/port/MerchantsHere.tsx`.
 */
export type MerchantDoing = 'laid_up' | 'resting' | 'starting' | 'ending' | 'passing' | 'away'

/**
 * One row of `world.port_merchants` — a TRAFFIC ROW plus what she is doing here and the loop that
 * brings her. It EXTENDS `TrafficFleet` on purpose: one type and one writer of the line beside a
 * merchant's name (`src/live/merchantLine.ts`), so PORT and MAP cannot drift in words.
 *
 * MINUS `lane`, WHICH THIS READ DOES NOT SERVE. 0111 added that key to `world.sea_traffic` for the
 * chart to draw a major fleet's route at a wide zoom; `world.port_merchants` (0104) was not changed
 * and should not be — a harbour's list of merchants is prose and a table, not a chart, and it
 * already serves `stops` (port CODES in sailing order), which is what a reader at a quay wants.
 * Omitted rather than inherited, because inheriting it would have the type PROMISE a key the server
 * never sends: nothing reads it off a PortMerchant today, and the point of saying so here is that
 * the first person who tries gets a compile error instead of `undefined`.
 */
export interface PortMerchant extends Omit<TrafficFleet, 'lane'> {
  doing: MerchantDoing
  /**
   * HER TOTAL LEVEL (0113, owner 2026-10-13: *"a list, showing the total level"*): the company's
   * four skills — the levels docs/WORDS.md calls **Skills** — summed by the server through
   * `public.skill_level`. 0 for a company that has studied nothing; never null. A server that has
   * not applied 0113 sends no key at all, and `src/live/merchantWords.ts` `levelOf` reads that
   * absence as "not served" rather than as nought.
   */
  level: number
  /** Her whole loop, port CODES in sailing order (2 to 8 of them). Codes only — the baked courses
   *  are served on the card, for the one fleet a player tapped. */
  stops: string[]
}

/** `world.port_merchants(p_port)` — which merchants this harbour concerns, read at a tap. Not the
 *  beat: `world.sea_traffic` is the beat's read and it must not grow (migration 0104's header). */
export interface PortMerchants {
  /** The dark-first switch (`npc_traders_enabled`). False: `merchants` is empty. */
  enabled: boolean
  at: string
  /** The harbour asked about, by CODE. */
  port: string | null
  merchants: PortMerchant[]
}

/**
 * ONE LANE on the route board (0106, owner row 115). Hers or a merchant's, never another
 * captain's — DESIGN §E.5 keeps other players off the chart and the board is not a loophole.
 */
export interface RouteBoardRow {
  id: string
  name: string
  /** The caller's own route. Hers carry no `company` — she knows whose they are. */
  mine: boolean
  /** A merchant company's route (`players.is_npc`). */
  merchant: boolean
  company: string | null
  nation_code: string | null
  ink: MerchantInk | null
  /** Port CODES in loop order; the loop closes back on the first. */
  stops: string[]
  stop_count: number
  /**
   * How far one lap sails, nautical miles — `public.route_nm`, the sum of the loop's BAKED leg
   * courses measured by `voyage.segments_from_course`. Never a straight line between harbours.
   *
   * NULL when the server will not say: a baked course the two sea rasters disagree about makes
   * `voyage.segments_from_course` raise, and a board of every route in the world must not be one
   * faulted loop away from serving nothing (0106). Print the absence and rank it last.
   */
  nm: number | null
  /** How many distinct regions the loop touches. Two or more is a route that crosses a world. */
  regions: number
  /** The server's own word for what the route is doing (`public.standing_route_state`). */
  state: string
  /** Whether a fleet is on it. A route with no fleet is a plan, not a lane. */
  assigned: boolean
  /**
   * WHAT THIS LANE ASKS OF ANY CAPTAIN (0108, owner row 117) — `public.route_requirement`, the
   * inverse of the gate `public.passage_gate` refuses by. `navigation` is the smallest level
   * whose reach covers the loop's longest leg, and null when a leg is unmeasured (a course the
   * sea disputes). There is no `exploration` any more: 0218 (owner row 204) removed the region door.
   */
  requires: { navigation: number | null }
  /**
   * True when YOU could not sail this loop today. The same rule the gate refuses by, read
   * forward against your own levels — and carried on a MERCHANT'S lane too: merchants are
   * exempt from the gates, so this cannot mean "she may not". It means you may not, which is
   * the useful reading of another house's carreira.
   */
  closed: boolean
  earnings: RouteEarnings
}

/** `world.route_board` (0106) — every lane the caller may know of, with the figures to rank them
 *  by. Capped at `route_board_max`; her own routes are never the ones dropped. */
export interface RouteBoard {
  at: string
  /** The merchant switch. False: the board is her own routes, which is all the world then holds. */
  merchants: boolean
  routes: RouteBoardRow[]
  /** Every route the caller may know of, not only the ones served. */
  total: number
  /** `total` minus what was served. A read that truncates silently teaches the player the world is
   *  smaller than it is, so it never does. */
  omitted: number
}

/** `public.route_earnings` — a route's laps, summed by the server. Never summed here. */
export interface RouteEarnings {
  /** Σ net of the laps closed in the last 24 real hours. */
  day: number
  day_laps: number
  /** The oldest of those laps' close (ISO), or null. */
  day_since: string | null
  /** True once a whole real day of laps is held — before that `day` is "so far today". */
  day_full: boolean
  /**
   * Average net of the last seven closed laps, and NULL until TWO have closed. A lap closes on
   * arrival home BEFORE the home stop's own SELL runs, so a leg's cargo is bought on lap N and
   * sold on lap N+1: one closed lap is a purchase with no sale and says nothing about what a lap
   * earns (`public.route_earnings` carries the derivation). Print the absence, never the figure.
   */
  lap: number | null
  /** How many closed laps `lap` stands on (0-7). */
  lap_basis: number
  /** The last seven nets, NEWEST FIRST. */
  laps_recent: number[]
  /** 0278 (the month): EVERY closed lap ever — money and laps are all-time, never reset. */
  laps_done: number
  /** 0278: every month of the lap book, summed (zeros while none closed). Served by the server; the
   *  month itself is never computed on the client. */
  total: { laps: number; net: number; sold: number; bought: number; supplies: number; repairs: number; wages: number }
}


export interface MerchantOfficer {
  name: string
  specialty: OfficerSpecialty
  bonus_pct: number
  nation: string | null
  home_port: string | null
}

export interface MerchantSkill {
  code: string
  name: string
  level: number
  max: number
}

/** `world.insurance()` (0213) — the caller's insured voyages under way, and the last ten the insurance
 *  paid on. `keep_pct` is the share of a loss the owner keeps (the deductible): the insurance pays the rest. */
export interface InsuranceView {
  keep_pct: number
  active: {
    voyage_id: string
    fleet_id: string
    fleet: string
    /** The insuring city's CODE: the harbour she sailed from. */
    port: string
    /** Where she is bound (a CODE), or null for a point of open sea. */
    to: string | null
    eta: string
    /** {good code: units} insured. */
    cargo: Record<string, number>
    /** The cargo's worth (its cost basis) when insured, and what insuring it cost. */
    value: number
    price: number
    paid: number
    short: number
  }[]
  paid: {
    voyage_id: string
    fleet: string
    port: string
    lost_value: number
    paid: number
    short: number
    at: string
  }[]
}

/** `world.npc_fleet_card(fleet)` — everything a player may know about ONE merchant fleet. */
export interface MerchantCard {
  company: {
    name: string
    nation_code: string | null
    ink: MerchantInk
    blurb: string
    master: string
    /** The company's purse. A merchant has no privacy; its fortune rising and falling is the show. */
    fortune: number
    /** 0213: the refound is retired; her insurance stands behind her cargo — the losses it paid her
     *  (claims, ducats) and what the insuring cities could not cover (short). */
    insurance: { claims: number; paid: number; short: number }
    /** 0123: her stakes in cities, by harbour, largest first. Absent on a server before 0123. */
    invested?: { port: string; name: string; paid: number }[]
    /** 0145 — her influence, by city and the country it counts for, most first. */
    influence?: { port: string; name: string; nation: string; points: number }[]
    /** 0234 — her newest capital gift (her starting money, from her country's capital). Absent until she has one. */
    last_gift?: { port: string; name: string; ducats: number; at: string }
  }
  fleet: {
    id: string
    name: string
    status: FleetStatus
    port: string | null
    roadstead: [number, number] | null
    anchor: [number, number] | null
    /** The FULL voyage — the tapped fleet alone, so the chart can draw her leg. No `id`: a served
     *  voyage id is a callable handle (`voyage.position(uuid)` is executable by authenticated), and
     *  0099's own header says the card must not serve one. */
    voyage: Omit<FleetVoyage, 'id'> | null
  }
  route: {
    name: string
    stops: string[]
    /** HER WHOLE LOOP, leg by leg, in sailing order — each `course` the BAKED water path that leg
     *  sails, which is what the chart draws. Served on the card alone (0099): a loop is hundreds of
     *  points and `world.sea_traffic` is read on every beat. */
    legs: { from: string; to: string; course: [number, number][] }[]
    lap_no: number
    state: StandingRouteState
    next_lap_at: string | null
    paused_reason: StandingRoutePausedReason | null
    last_skipped: StandingRouteLap['skipped']
  } | null
  earnings: RouteEarnings | null
  /** 0124 — ONE SERVED SHIP TYPE: `world.ship_view`, as your own fleet's ships are served, less what
   *  a stranger is not — her id and her water and food. (Before 0124 the card built its own poorer
   *  object, with no slots and no stats; the panel still renders that, its keys being optional there.) */
  ships: Omit<FleetShip, 'id' | 'water_t' | 'food_t' | 'stores_cap'>[]
  officers: MerchantOfficer[]
  skills: MerchantSkill[]
}

/** 0437: public.cargo_ship_state's word. LOADED: gold on board. RETURNING: nothing on board, away from home (her next leg is home).
 *  HOME: docked at her home, nothing on board. LAID_UP: retired. */
export type CargoShipState = 'LOADED' | 'RETURNING' | 'HOME' | 'LAID_UP'

/** 0310: `world.cargo_ship_card(fleet)`, one crown's cargo ship. `to` and `eta` while she sails. `funds` is what she
 *  carries now; `next` the stops after this one, five at most; `stops_left` how many there are. */
export interface CargoShipCard {
  fleet: { id: string; name: string; status: FleetStatus; port: string | null }
  nation_code: string | null
  home: string
  funds: number
  /** 0437: what she is doing with her gold, one word (public.cargo_ship_state). With nothing on board the card prints the word, not 0 gold. */
  state?: CargoShipState
  to: string | null
  eta: string | null
  next: string[]
  stops_left: number
  ships: Omit<FleetShip, 'id' | 'water_t' | 'food_t' | 'stores_cap'>[]
  /** 0327: served, true, only while attacks are lit. Absent, the card offers no Attack. */
  attack?: true
}

/** 0331: `world.navy_ship_card(fleet)`, one crown's navy ship. `to` and `eta` while she sails; `next` her patrol's stops after this one, five at most. */
export interface NavyShipCard {
  fleet: { id: string; name: string; status: FleetStatus; port: string | null }
  nation_code: string | null
  station: string
  /** 0333: ESCORT and REINFORCE, a battle's call. 0340: HUNT, the most dangerous sea in reach, lit with the pirates. Each has its word, `map.mission_*`. */
  mission: 'PATROL' | 'ESCORT' | 'REINFORCE' | 'HUNT'
  laid_up: boolean
  to: string | null
  eta: string | null
  next: string[]
  ships: Omit<FleetShip, 'id' | 'water_t' | 'food_t' | 'stores_cap'>[]
  /** 0333: served, true, only while attacks are lit, as a cargo ship's. */
  attack?: true
  /** 0340: her last fight with a pirate ship (docs/WORLD_POWERS.md 6.4), served only after one: when, how it went (`map.fight_*`), the pirate ship's name, the sea's code. */
  fought?: { at: string; result: 'WON' | 'LOST' | 'DREW' | 'SUNK'; foe: string; sea: string | null }
}

/** 0339: `world.pirate_ship_card(fleet)`, one pirate ship of the Brethren. `home` her port; `haunt` the harbour of this cruise while she is out; `to` and `eta` while she sails. */
export interface PirateShipCard {
  fleet: { id: string; name: string; status: FleetStatus; port: string | null }
  nation_code: string | null
  home: string
  /** 0414: a roster fleet's name in Korean, and her house's two names; null for one of 0339's lone ships. Names are data, shown whole. */
  name_ko?: string | null
  house?: string | null
  house_ko?: string | null
  haunt: string | null
  /** HOME: at or bound for her home; CRUISE: out on her sea. Each has its word, `map.mission_*`. */
  mission: 'HOME' | 'CRUISE'
  laid_up: boolean
  to: string | null
  eta: string | null
  ships: Omit<FleetShip, 'id' | 'water_t' | 'food_t' | 'stores_cap'>[]
  /** served, true, only while attacks are lit, as a navy ship's. */
  attack?: true
}

// ── 0471: BOUNTIES ON NAMED PIRATES ──────────────────────────────────────────────────────────────
// `world.pirate_bounties()`. Dark (`pirate_bounties_enabled` false, or the pirates dark) it answers `{on: false}`. Her name is three
// served parts (an epithet code, a given name, her home's CODE), composed in each language by src/live/bountyWords.ts.

/** A ship a named pirate took: when, her name, her house. */
export interface BountyTook {
  at: string
  ship: string | null
  house: string | null
}

/** One standing bounty: a named pirate still free. */
export interface BountyRow {
  slot: number
  /** Her fleet id (the map's PIRATE row, `world.pirate_ship_card`). */
  fleet: string
  epithet: string
  given: string
  /** The English name, as a report writes it. */
  name: string
  /** Port CODES: her home, and the harbour that posts and pays the bounty. */
  home: string
  poster: string | null
  /** The sea she is in now (a served sea name); null on her way home or in port. */
  sea: string | null
  laid_up: boolean
  named_at: string
  /** The bounty now, in coin (the server's `bounty_value`). */
  value: number
  taken: number
  took: BountyTook[]
}

/** One bounty collected. */
export interface BountyClaim {
  epithet: string
  given: string
  name: string
  home: string | null
  house: string | null
  is_you: boolean
  paid: number
  at: string
}

export interface PirateBounties {
  on: boolean
  rates?: { base: number; per_hour: number; per_ship: number; cap: number; respawn_hours: number }
  bounties?: BountyRow[]
  claims?: BountyClaim[]
  /** Your own claims, by battle. */
  mine?: { battle: string; epithet: string; given: string; name: string; home: string | null; paid: number; at: string }[]
}

/** A starter step's code (0476, world_config `first_voyages_steps`): what `have` / `need` count. */
export type FirstVoyageCode = 'deliver' | 'profit' | 'trading' | 'captain' | 'hull'

/** `world.first_voyages()` (0476): the starter chain. Dark `{on: false}`; a merchant, an old company or the chain done `{on, open: false}`. */
export interface FirstVoyages {
  on: boolean
  open?: boolean
  /** The step she is on (1-based), of `of`. */
  step?: number
  of?: number
  /** Steps paid, once the chain is done. */
  done?: number
  code?: FirstVoyageCode
  /** Her figure for the step and what it must reach (requests delivered, trade profit, the Trading mark, captains, ships with orders). */
  have?: number | null
  need?: number
  /** What the step pays, coin and Reputation. */
  ducats?: number
  reputation?: number
  /** Her capital (and its realm) cannot pay yet: the step is met and waits. */
  waiting?: boolean
  /** The deliver step: the hold job to take, bought at `from` and delivered to `port`; a Barca's seconds from her capital. */
  job?: {
    id: string
    port: { code: string; name: string }
    from: { code: string; name: string }
    good: { code: string; name: string }
    qty: number
    nm: number
    sail_seconds: number
    expires_at: string
  } | null
  /** The steps this read paid. */
  just?: { step: number; code: FirstVoyageCode; ducats: number; reputation: number }[]
}

/** An EARLY_SIGHTING event's payload, and `world.early_sighting().report` (0477): a weak pirate's sighting, told once at its close. */
export interface EarlySightingReport {
  fleet: string | null
  battle_id: string | null
  /** The pirate's fleet name. */
  pirate: string | null
  /** The raid's end: EVADED, DRIVEN_OFF, RANSOM, PLUNDERED, or NO_FIGHT. */
  outcome: string
  /** Her standing order as the fight opened: FIGHT, FLEE or PAY. */
  order: string | null
  /** The ransom that left her purse. */
  lost: number
  hull_lost: number
  hull_max: number
  crew_lost: number
  insured: boolean
  /** What the insurer paid back (insured), and what it would pay back of `lost` ((1 - keep_pct) of it). */
  insurance_paid: number
  insurance_back: number
  keep_pct: number
  /** She had guns that could fire; with none, `guns_outcome` is the same fight's end with her hulls armed like the pirate's. */
  guns: boolean
  guns_outcome: string | null
  /** Port CODE she was bound for. */
  to: string | null
}

/** `world.early_sighting()` (0477). Dark `{on: false}`; lit her row's state (null: none set) and, once told, its report. */
export interface EarlySighting {
  on: boolean
  state?: 'due' | 'open' | 'done' | 'missed' | null
  report?: EarlySightingReport | null
}

/** A logbook set finished now (0478): every harbour of a region (`code` a region code), or every good of a kind (`code` a category). */
export interface LogbookSetDone {
  set: 'region' | 'kind'
  code: string
  /** The served name (a region's; a kind's is its code). */
  name: string
  /** The Reputation it paid (0 when Reputation was off). */
  rep: number
}

/** `logbook.found` on a VOYAGE_REPORT (0478): a first harbour, THE "DISCOVERED" MOMENT. */
export interface LogbookFound {
  /** Port CODE. */
  port: string
  /** Region CODE and its served name, and her harbours of it / its harbours, this one counted. */
  region: string | null
  region_name: string | null
  n: number
  of: number
  /** All the harbours she has made. */
  harbours: number
  /** Sea CODE, and whether it is the first harbour she has made in it. */
  sea: string | null
  sea_new: boolean
  /** Up to three goods the harbour is known for (`public.port_specialties`), the most valuable first: good CODES. */
  specialty: string[]
}

/** `logbook` on a VOYAGE_REPORT (0478): a first harbour and / or the sets it finished. */
export interface LogbookArrival {
  found?: LogbookFound
  sets?: LogbookSetDone[]
}

/** `logbook` on a SOLD event (0478): a first sale of a good ("New: Cinnamon · Spice 3 / 22") and the sets it finished. */
export interface LogbookSale {
  /** Good CODE and its kind (category); her goods of that kind / the kind's goods; all the goods she has sold. */
  good: string
  kind: string
  n: number
  of: number
  goods: number
  sets?: LogbookSetDone[]
}

/** `world.logbook()` (0478). Dark `{on: false}`; lit with no company `{on, company: false}`; lit her firsts. Every list is served in
 *  order and every count is the server's: the page draws them, it works nothing out. */
export type LogbookView =
  | { on: false }
  | { on: true; company: false }
  | {
      on: true
      company: true
      totals: Record<'harbours' | 'goods' | 'seas' | 'hulls' | 'captains', { n: number; of: number }>
      /** Each region: its harbours (port codes, by name), hers of them, whether the set is finished. */
      regions: { code: string; name: string; n: number; of: number; done: boolean; harbours: string[] }[]
      /** Each goods kind (category): its goods (codes, the most valuable first), hers of them, whether the set is finished. */
      kinds: { code: string; n: number; of: number; done: boolean; goods: string[] }[]
      /** Each hull family: its classes (codes, by tier), hers of them. */
      families: { code: string; n: number; of: number; hulls: string[] }[]
      captains: { code: string; name: string }[]
      seas: { code: string; name: string }[]
      /** What she has of each, as codes. */
      seen: Record<'harbours' | 'goods' | 'hulls' | 'captains' | 'seas', string[]>
      sets: { done: number; of: number }
      /** The reward knobs: a set's Reputation, a finished region's dock-fee cut there, each finished kind's cut everywhere (shares). */
      reward: { rep: number; region_cut: number; kind_cut: number }
    }

/** `world.chart()` (0526, the fog). Dark `{on: false}`: the map is drawn whole. Lit with no company `{on, company: false}`. Lit, hers:
 *  how far her fleets see, her charted squares and the harbours of her logbook. The client draws them; prices are not gated by it. */
export type ChartFogView =
  | { on: false }
  | { on: true; company: false }
  | {
      on: true
      company: true
      /** The radius of sight round each of her fleets, in nautical miles (the knob and her NAVIGATION level; the server's). */
      sight_nm: number
      rows: number
      cols: number
      /** Her bitmap in base64, 8,100 bytes: bit row * 360 + col, row = floor(90 - lat), col = floor(lon + 180), low bit first.
       *  Null before her first arrival or backfill. */
      cells: string | null
      backfilled: boolean
      /** The harbour codes of her logbook: the cities she has made. */
      cities: string[]
    }

/** One good on her mastery ladder (0479): its level 1-10, her units sold of it, the units its level began at and the next level's
 *  (null at the top). */
export interface GoodMastery {
  /** Good CODE and its kind (category). */
  good: string
  kind: string
  level: number
  units: number
  at: number
  next: number | null
}

/** `mastery` on a SOLD event (0479): her level of the good after the sale; `from` the level before it, `up` whether it rose. */
export interface MasterySale {
  good: string
  level: number
  from: number
  units: number
  at: number | null
  next: number | null
  up: boolean
}

/** `world.goods_mastery()` (0479). Dark `{on: false}`; lit with no company `{on, company: false}`; lit her ladder. Every figure is the
 *  server's: the faces draw it. */
export type GoodsMasteryView =
  | { on: false }
  | { on: true; company: false }
  | {
      on: true
      company: true
      /** Each good she has sold, the highest level first (then the most units). */
      goods: GoodMastery[]
      /** Her specialty: the first of `goods`, null before her first sale. */
      specialty: GoodMastery | null
      /** The units each level 1..top begins at. */
      ladder: number[]
      /** The top level (the ladder's length): a good there is named in gold. */
      top: number
      /** What a level adds: to her sale price, to her day's allowance (shares). */
      price_step: number
      cap_step: number
    }

/** 0480: a trade run's risk: the highest danger level (1-5) of the waters of the harbours it calls at, and the richest bounty pirate
 *  whose home or sea is on it (null with none). */
export interface HqRisk {
  danger: number
  bounty: number | null
  pirate: string | null
}

/** 0485: a hull's role (a tag on the hull). */
export type ShipRole = 'guard' | 'fast' | 'hold'

/** 0485: why a role is the pick: the raids her fleets were in (guard), her standing jobs and carried contracts (fast), her routes (hold). */
export type ShipRoleWhy = 'raids' | 'jobs' | 'routes'

/** 0485: the ladder's step (the goal card's line): her ships, then her fleets working by themselves, then her fleets with a captain. */
export type LadderStep = 'ships' | 'routes' | 'captains'

/** `world.ship_roles()` (0485). Dark `{on: false}`; lit with no company `{on, company: false}`; lit her hulls' roles, slots and ladder. */
export type ShipRolesView =
  | { on: false }
  | { on: true; company: false }
  | {
      on: true
      company: true
      ships: number
      /** The role slots her hulls open (each from `free_from` on, up to three), and how many are set. */
      slots: number
      used: number
      guard: number
      fast: number
      hold: number
      max: number
      free_from: number
      /** What each role gives: the guard's weight on her miles, the fast hull's and the big hold's share. */
      gain: Record<ShipRole, number>
      hulls: { ship: string; fleet: string; name: string; hull: string; role: ShipRole | null; can: boolean }[]
      /** The best role for a new hull, why, and (with a slot free) the hull it fits best. */
      pick: { role: ShipRole; why: ShipRoleWhy; n: number; ship: string | null }
      /** The role the next hull should fill; null when the next hull opens no slot or she has her five. */
      next: ShipRole | null
      ladder: {
        step: LadderStep | null
        have: number | null
        of: number | null
        ships: { have: number; of: number }
        routes: { have: number; of: number }
        captains: { have: number; of: number }
      }
    }

/** 0486: an event a long trip meets (`world.sea_choices()`): a storm, a wreck or a strange sail. */
export type SeaChoiceKind = 'storm' | 'wreck' | 'sail'

/** 0486: one option of an event, as the server's one table serves it: the odds of the good end, the coin of each end (a loss negative),
 *  the expected coin, and whether it is the safe default. */
export interface SeaOption {
  key: string
  p: number
  win: number
  lose: number
  ev: number
  safe: boolean
}

/** 0486: the end of a settled choice: the option, whether it came good, the coin that moved (cut to a purse), the coin of its end. */
export interface SeaOutcome {
  option: string
  good: boolean
  amount: number
  full: number
  /** 0554: `order` is her fleet's standing answer, given at her departure. */
  by: 'you' | 'default' | 'order'
  kind: SeaChoiceKind
}

/** 0486: one choice at sea. `id` is her voyage's; `deadline` her arrival (her answer, or the safe default, applies then). 0597: no `best`. */
export interface SeaChoice {
  id: string
  kind: SeaChoiceKind
  fleet: string
  fleet_name: string | null
  from: string | null
  to: string | null
  appears_at: string
  deadline: string
  stake: number
  danger: number
  guns: number
  options: SeaOption[]
  chosen: string | null
  state: 'open' | 'settled' | 'lapsed'
  by: 'you' | 'default' | 'order' | null
  outcome: SeaOutcome | null
  settled_at: string | null
}

/** `world.sea_choices()` (0486). Dark `{on: false}`; lit with no company `{on, company: false}`; lit her open and lately settled choices. */
export type SeaChoicesView =
  | { on: false }
  | { on: true; company: false }
  | { on: true; company: true; open: SeaChoice[]; recent: SeaChoice[] }

/** 0554, 0597 `world.sea_orders(fleet, cargo, to, from)` (`from` null: her next trip, `cargo` what the plan buys where she lies; `from` a
 *  harbour's code: a later trip of the plan, `cargo` the whole cargo she carries on it): her fleet's standing answer to each kind of sea choice that can be met (0597: a
 *  storm alone), with the kind's options at the stake this cargo sets and, for a storm, the level of her harbours' waters (`to`: the
 *  code of the harbour she sails for). Dark, not her fleet, or a company still in her first sales: `{on: false}`. */
export type SeaOrdersView =
  | { on: false }
  | {
      on: true
      /** What an event on this trip would be played for (her cargo at cost and the plan's, at the server's share). */
      stake: number
      /** The share of long trips that meet an event, and the shortest trip that can (real seconds). */
      chance: number
      min_s: number
      /** 0597: the storm's danger: the higher authored level (1-5) of the sea she leaves and the sea she makes. */
      level?: number
      /** 0597: a trip of this many real seconds or more meets a storm at `chance`; a shorter one in proportion to its length. */
      full_s?: number
      kinds: { kind: SeaChoiceKind; order: string; options: SeaOption[] }[]
    }

/** `cmd.sea_order` committed. */
export interface SeaOrderSet {
  ok: true
  kind: SeaChoiceKind
  option: string
}

/** `cmd.sea_choose` committed. */
export interface SeaChosen {
  ok: true
  choice: string
  option: string
}

/** 0613: the next dive of a wreck, as `public.wreck_next` reads it: the read serves it and the door draws by it. */
export interface WreckNext {
  /** The dive's number: the press names it, so a second press of the same dive draws nothing. */
  n: number
  /** The chance it brings goods up. */
  p: number
  /** The units it brings up (cut to what her free hold takes beside the pile). */
  units: number
  good: string
  /** What a failure takes from her flagship, in per cent of her best hull. */
  hull_pct: number
  hull: number
  /** False: not offered (`why`: her hold is full, or her hull is too low to risk a failure). */
  can: boolean
  why: 'hold' | 'hull' | null
}

/** 0613: one wreck her fleet sighted (`world.wrecks()`). `id` is her voyage's; `deadline` her arrival (a pile not taken is put aboard then). */
export interface Wreck {
  id: string
  fleet: string
  fleet_name: string | null
  good: string
  good_name: string | null
  /** Units found and not yet aboard. */
  pile: number
  dives: number
  state: 'open' | 'taken' | 'lost' | 'passed'
  by: 'you' | 'arrival' | null
  /** Shown from this instant (the row is served from her departure). */
  appears_at: string
  deadline: string
  /** The last dive: `good` true with the `units` it brought up, or false with the pile `lost` and the hull taken. */
  last: { n: number; good: boolean; units?: number; lost?: number; hull_pct?: number; p: number } | null
  /** Null once the wreck has ended, or when nothing is deeper. */
  next: WreckNext | null
}

/** `world.wrecks()` (0613). Dark `{on: false}`; lit with no company `{on, company: false}`; lit: the wrecks of her voyages under way. */
export type WrecksView = { on: false } | { on: true; company: false } | { on: true; company: true; open: Wreck[] }

/** `cmd.wreck_dive` and `cmd.wreck_take` committed. `again`: the press was already answered (a second press, another tab): nothing was drawn. */
export interface WreckPressed {
  ok: true
  again: boolean
  /** A dive that was drawn now: it brought goods up. */
  good?: boolean
  wreck: Wreck
}

/** `cmd.set_ship_role` committed. */
export interface ShipRoleSet {
  ok: true
  ship: string
  role: ShipRole | null
  was: ShipRole | null
}

/** 0484: one racing country this week: the contested cities it leads, its points, its place. */
export interface NationRaceRow {
  nation: string
  cities: number
  points: number
  place: number
}

/** `world.nation_race()` (0484). Dark `{on: false}`; lit with no company `{on, company: false}`; lit her country's race this week. */
export type NationRaceView =
  | { on: false }
  | { on: true; company: false }
  | {
      on: true
      company: true
      week: number
      starts_at: string
      ends_at: string
      nations: NationRaceRow[]
      /** Each contested city someone scored in this week, and its leader. */
      cities: { port: string; nation: string; points: number }[]
      /** Her country, her points this week, her place among its companies (null with none), and whether it races. */
      mine: { nation: string | null; points: number; place: number | null; racing: boolean }
      /** A champion of the last settled week holds the title until the next settles. */
      title: { week: number; nation: string | null } | null
      last: { week: number; winner: string | null; champions: { name: string; points: number }[] } | null
      perk: { fee_cut: number }
      rates: { sale_per: number; job_mult: number; gift_mult: number }
    }

/** One plain line of the company's rate (0493, `public.company_rate_line`): its ledger kinds' sum over the last 24 hours. */
export interface HqRateLine {
  /** The line's code: trade, wages, tow, invest, ... (`other` for a kind the server does not name). */
  line: string
  total_24h: number
  per_hour: number
  count: number
  /** A purchase made once (investing, a hull, hiring): left out of the per-hour figure. */
  one_time: boolean
}

/** `world.company_rate()` (0493 `public.company_rate_for`, the one rate authority). `per_hour` and `net_24h` are her running
 *  lines only; the keys after `since` are absent from a server before 0493. */
export interface HqRate {
  per_hour: number
  net_24h: number
  since: string
  one_time_24h?: number
  /** Every line's sum: 0480's old figure. */
  all_24h?: number
  /** The lines the headline names: up to two running lines, her largest losses under zero, else her largest gains. */
  top?: string[]
  /** Running lines first, then one time; in each the largest loss first. */
  lines?: HqRateLine[]
  /** 0501 (cargo_at_cost_enabled lit; absent dark): her cargo read at cost. The trade line is then her sales less the recorded cost
   *  of what she sold, and `net_24h + one_time_24h + cargo.net_24h = all_24h`. */
  cargo?: HqRateCargo
}

/** `rate.cargo` (0501, `public.cargo_rate_for`): the coin she put into goods in the last 24 hours that is neither sold nor lost. */
export interface HqRateCargo {
  /** bought - cost_sold - lost, floored at 0: the goods she bought and still holds, at what she paid. */
  at_cost: number
  /** The same figure as the ledger signs it (coin out is negative); positive when she sold or lost goods bought before the window. */
  net_24h: number
  bought: number
  cost_sold: number
  lost: number
  /** Lost cargo is recorded from this instant (0501's deploy); `exact` once the whole window lies after it. */
  exact_since: string
  exact: boolean
}

/** 0483: who posted a courier contract. */
export type CourierPoster = 'house' | 'city' | 'company'

/** 0483: how a contract settled (public.courier_settle). */
export interface CourierOutcome {
  how: 'deliver' | 'fail' | 'lapse' | 'cancel'
  why?: string | null
  returned?: number
  lost?: number
  reward?: number
  collateral?: number
}

/** 0483: one of her courier contracts, posted or carried (public.courier_rows). */
export interface CourierContract {
  id: string
  status: 'open' | 'taken' | 'delivered' | 'failed' | 'lapsed' | 'cancelled'
  poster: CourierPoster
  good: string
  qty: number
  from: string
  to: string
  nm: number
  value: number
  reward: number
  collateral: number
  /** The delivery window, real seconds from the take. */
  window: number
  posted_at: string
  expires_at: string
  taken_at: string | null
  deliver_by: string | null
  settled_at: string | null
  fleet: string | null
  fleet_name: string | null
  /** A taken contract now: deliver, late or wait; null otherwise. */
  state: 'deliver' | 'late' | 'wait' | null
  outcome: CourierOutcome | null
}

/** `world.courier_contracts()` (0483). Dark `{on: false}`; lit with no company `{on, company: false}`. */
export type CourierContractsView =
  | { on: false }
  | { on: true; company: false }
  | {
      on: true
      company: true
      /** Open contracts in the world. */
      open: number
      posted: CourierContract[]
      carried: CourierContract[]
      limits: { post_max: number; carry_max: number; hours_min: number; hours_max: number }
    }

/** 0481: a standing fleet job's kind: repeat her best run, a fixed route, carry the Land's output to the yard; 0519 rounds; 0568 `fetch`:
 *  bring a city's Storage home (one trip, set by cmd.bring_home). */
export type FleetJobKind = 'best' | 'fixed' | 'land' | 'round' | 'fetch'

/** 0481: a job's settings as served (each kind its own): a fixed route's good and harbours, the Land haul's yard and good. */
export interface FleetJobParams {
  good?: string
  /** 0601: the units of the good a fixed run buys (what she planned, or what the trip she repeats bought). Absent: all her hold takes. */
  units?: number
  buy?: string
  sell?: string
  stops?: string[]
  to?: string
  /** 0492 (assign_home_enabled): how a fixed run ends: 'sell' at `sell` (the default), or 'store' into the home warehouse (the server
   *  then sets `sell` to her home harbour). Absent on a job set without it. */
  end?: 'sell' | 'store'
  /** 0492: how many loaded runs (1-999); absent or null: until stopped. */
  times?: number | null
  /** 0492: the runs still to start, as served (counted down from `times`). */
  left?: number | null
  /** 0516 (passive_settings_enabled): buy under, sell over, the crew and the days of stores to hold, stop under a profit, stop over a
   *  damage in per cent. Absent: not set. */
  under?: number
  over?: number
  crew?: number
  days?: number
  stop_profit?: number
  stop_damage?: number
  /** 0568: a bring-home job's Storage city (a port CODE); `to` is then her home harbour and `end` 'store'. */
  from?: string
  /** 0519: a job of rounds: the work, the base (a port CODE), what she takes, when she stops, and what then. */
  work?: string
  base?: string
  ammo?: number
  stop?: RoundStop
  then?: 'repeat' | 'home'
}

/** 0516: one fleet's room for a job's settings, as served: her hold, what is left of it, and the least and most crew. */
export interface JobRoom {
  hold: number
  left: number
  crew: number
  crew_min: number
  crew_max: number
}

/** 0518: the stop rule a run is sent with: the least hands, the days of stores kept, the rounds. */
export interface RoundStop {
  crew?: number
  days?: number
  rounds?: number
  /** 0521: the hull, in per cent of whole, a combat run ends under (60 when absent). */
  hull?: number
}

/** 0519: what a Send would freeze: the cost of one round (hands a fraction, food and water in tuns) and the most rounds, and what stops them. */
export interface RoundTerms {
  seconds: number
  crew0: number
  crew: number
  food: number
  water: number
  /** 0520: units of Gunpowder and of Shot and Ball a round; 0521: the mean share of her hull a combat round costs. */
  ammo?: number
  hull?: number
  /** 0521: her guns' attack in a combat quote (0: none). */
  guns?: number
  min: number
  days: number
  /** 0535: the hull, in per cent, a combat run ends under (hers, or the server's); null at sea: no limit. */
  hull_stop?: number | null
  most: number
  why: 'food' | 'water' | 'crew' | 'rounds' | 'cap'
  level: number
}

/** 0519: one fleet's run as served (world.rounds). No odds are served. */
export interface RoundRun {
  fleet: string
  work: string
  kind: 'combat' | 'sea'
  word: string
  sea: string
  state: 'out' | 'home'
  sent_at: string
  /** null while a combat run is out: what it will meet is not told (0521); so are `most` and `why`. */
  stop_at: string | null
  ended: string | null
  rounds: number
  most: number | null
  why: string | null
  next_at: string | null
  seconds: number
  cost: { food: number; water: number; crew: number; ammo?: number; hull?: number }
  stop: RoundStop
  carry: Record<string, unknown>
  log: { r: number; at: string; crew: number; hull?: number; won?: 0 | 1 }[]
}

export type RoundsView =
  | { on: false }
  | { on: true; company: false }
  | {
      on: true
      company: true
      now: string
      /** 0524: what each fleet carries home, and what a capital gives for one (null: dark). */
      artifacts?: { tiers: { tier: string; gold: number; rp: number }[]; kept: { fleet: string; tier: 'uncommon' | 'rare' | 'very_rare'; qty: number }[] } | null
      /** 0535: the seas a docked fleet may be sent to work, the nearest base of each; its own first. */
      seas?: { sea: string; name: string; base: string; nm: number; pirates: boolean; /** real seconds of the sail there */ seconds: number; /** more legs than a normal chain: listed, not to be chosen */ far: boolean }[]
      runs: RoundRun[]; works: { work: string; kind: 'combat' | 'sea'; word: string; skill: string; level: number; open: boolean; terms: RoundTerms | null }[] }

/** 0481: what a job did last: a run it started (its note), a wait for nothing to do, or the code it stopped on. */
export interface FleetJobLast {
  at: string
  ok?: boolean
  wait?: string
  code?: string
  sentence?: string | null
  kind?: FleetJobKind
  good?: string | null
  from?: string
  to?: string
  units?: number | null
  profit?: number
  seconds?: number
}

/** 0481: one fleet's job in the away report. */
export interface FleetJobRow {
  fleet: string
  fleet_name: string
  kind: FleetJobKind
  params: FleetJobParams
  /** stopped (it waits for her), working (at sea or orders queued), waiting (nothing to do now). */
  state: 'working' | 'waiting' | 'stopped'
  fleet_state: string
  /** Runs started since she last read the report. */
  runs: number
  /** Her fleet's ledger since then (coin in less coin out). */
  earned: number
  last: FleetJobLast | null
  paused: string | null
  since: string
  seen_at: string
  next_at: string | null
}

/** `world.away_report()` (0481). Dark `{on: false}`; lit with no company `{on, company: false}`; lit her jobs. */
export type FleetJobsReport =
  | { on: false }
  | { on: true; company: false }
  | {
      on: true
      company: true
      jobs: FleetJobRow[]
      since: string | null
      runs: number
      earned: number
      /** 0496: her land parties with a job or a haul waiting (absent before 0496). */
      parties?: AwayPartyRow[]
    }

/** 0567: what an item of `world.needs_me()` is about. One a fleet at most, the first that is true in this order: stopped, waiting,
 *  wrecked, route, cargo, idle. */
export type NeedKind = 'stopped' | 'waiting' | 'stale' | 'wrecked' | 'route' | 'choice' | 'cargo' | 'collect' | 'shed' | 'storage' | 'idle'

/** 0567: one thing she can act on now. */
export interface NeedItem {
  kind: NeedKind
  /** Her fleet (every kind but collect, shed and storage). */
  fleet?: string
  /** The fleet's name. */
  name?: string
  /** The port CODE: where her fleet lies, the party's home, the full Storage's city. */
  port?: string
  /** stopped / waiting: the job's code; stale: its wait (low | range); route: why the game paused it; collect: cap | done; shed: E_SHED_FULL. */
  code?: string
  /** stopped / waiting / stale: the job's last word, the server's ("prices low"). */
  sentence?: string
  /** stale: when the wait began (the last time her fleet did anything: its job set, her last order, her last arrival). A job that
   *  waits on prices longer than the knob `needs_stale_wait_minutes` (60) is stale. */
  since?: string
  /** cargo: the goods aboard; storage: what she keeps there; collect: the turns home; shed: the units waiting. */
  n?: number
  /** storage: the city's cap. */
  cap?: number
  /** collect / shed: the worker id (`party:<n>`). */
  party?: string
  /** choice: its id (the voyage's), its kind and her arrival. */
  choice?: string
  what?: 'storm' | 'wreck' | 'sail'
  until?: string
}

/** 0571: one step of the guided first week (`public.quest_chain()`): `act` is done by a fact she wrote, `look` is a screen to look at
 *  (done once the next act step is; the client may let her pass it), `goal` is the chain's end. */
export interface QuestStep {
  id: string
  /** The step's place in the chain (0581). */
  ord: number
  kind: 'act' | 'look' | 'goal'
  done: boolean
  /** 0581: on the sail step alone, until she has sailed: the harbour code her first cargo sells at (the game's one free answer). */
  city?: string
}

/** `world.quests()` (0571). Signed out or a merchant: `{company: false, steps: []}`; hidden by her: `hidden: true` and no step. */
export type QuestsView =
  | { company: false; steps: [] }
  | { company: true; hidden: boolean; at: string; steps: QuestStep[] }

/** `cmd.hide_quests(hidden)` (0571). */
export interface QuestsHidden {
  ok: true
  hidden: boolean
}

/** `world.needs_me()` (0567). Signed out or a merchant: `{company: false, items: []}`. */
export type NeedsView =
  | { company: false; items: [] }
  | { company: true; at: string; /** the least seconds between two asks when nothing of hers moved */ ask_s: number; items: NeedItem[] }

/** 0496: one land party in the away report (`public.away_parties_for`): what came home while she was away and why it stands. */
export interface AwayPartyRow {
  /** The worker id `world.actions` takes: `party:<n>`. */
  party: string
  action: string | null
  good: string | null
  state: 'working' | 'waiting' | 'stopped'
  phase: string | null
  since: string | null
  seen_at: string | null
  /** Turns come home that no press has booked yet (Collect books them). */
  turns_home: number
  turns_booked: number
  in_packs: number
  waiting: number
  xp_due: number
  /** cap: the away cap; shed_full: a haul waits for room; done: its last trip is home. */
  stop: 'cap' | 'shed_full' | 'done' | null
  next_home_at: string | null
}

// ── 0496: THE WORKERS AND THEIR ACTIONS (docs/design/hq-corp-2026-11-24.md A2.1, B3) ─────────────────────────────
// `world.workers()` is HQ's one list of who does what; `world.actions(worker)` is the Assign sheet's options. Every figure
// is the server's: the client draws a row and the bar between two served stamps, and computes nothing.

/** Where an action's figures come from: her own completed runs, a served quote, a land job's frozen terms, or nothing yet (nulls). */
export type ActionBasis = 'runs' | 'quote' | 'terms' | 'none'

/** Goods on one side of an action's completion. `basis`: the cost a unit is stored at (bring home). */
export interface ActionItem {
  good: string
  units: number
  basis?: number
}

/** THE ONE SHAPE of an action (`public.action_shape`): a sea run, a land job, a make job. */
export interface WorkerAction {
  /** sea:best | sea:near (0499) | sea:fixed:<good>:<buy>:<sell>:<sell|store> | sea:haul:<yard> | land:<job>. A running action and its option share it. */
  id: string
  kind: 'sea' | 'gather' | 'make'
  skill: string
  /** The level it needs. */
  level: number
  /** One completion in real seconds. A sea run: the WHOLE cycle, the sail back and the dock turns in it. Null: not priced. */
  interval_s: number | null
  inputs: { coin: number; items: ActionItem[] }
  outputs: { coin: number; items: ActionItem[] }
  /** Experience a completion. */
  xp: { skill: string; xp: number }[]
  /** Sea: `total` (tax, wages, stores, dock fees, the sail back) and the sail back's parts. Empty ashore. */
  cost: {
    total?: number
    wages?: number
    stores?: number
    dock_fee?: number
    back?: { wages: number; stores: number; dock_fee: number }
  }
  /** Coin a completion, after every cost. */
  net: number | null
  /** Coin an hour. One completion's net over its interval; a run that repeats (`day`): its day's coin over its day's seconds. Null: no
   *  rate is served (not priced yet; the Best run, whose every run is another sale). */
  per_hour: number | null
  xp_per_hour: number | null
  items_per_hour: number | null
  basis: ActionBasis
  /** A sea run set to repeat, over one game day by the server's own rules (`public.run_day`): the whole runs the day's allowance, the
   *  quay's stock and the day's length take, the coin they leave (every run after the first priced into the press of the runs before
   *  it), their seconds, and what stops her. `net` and `interval_s` stay ONE run's. */
  /** 0498 (jobs_wait_enabled lit): `stop` low: the day ends at the first run that would leave no profit (the job waits there), and
   *  `runs` may be 0. */
  day?: { runs: number; coin: number; seconds: number; stop: 'allowance' | 'time' | 'low' }
  /** Sea: what `cmd.set_fleet_job(fleet, job.kind, job.params)` takes. */
  job?: { kind: FleetJobKind; params: Record<string, unknown> }
  /** Land: what `cmd.land_send(action)` takes. */
  action?: string
  good?: string
  buy?: string
  sell?: string
  end?: 'sell' | 'store'
  units?: number
  /** 0499, the near round (sea:near): the miles of her round, the harbour she comes back to (a CODE), and its plain words
   *  ("Trade near Lisbon"). It carries no rate (basis none) until her own runs give one. */
  within?: number
  base?: string
  sentence?: string
  /** Sea: false for the Best run (one way: its next run starts where it sold). */
  returns?: boolean
  /** Sea: true for the Best run (each run picks its own sale; the figures are the sale it would take now). */
  varies?: boolean
  left?: number
  have?: number
  region?: string
  home?: boolean
  via?: string
  over_cap?: boolean
  crowd?: number
  can?: number
  last?: number
}

/** The served stamps a worker's bar is drawn between. */
export interface WorkerProgress {
  from: string | null
  to: string | null
  /** Sea: out | back | way | port. Land: the party's phase (out, march, digging, back, in, returning, home). */
  leg: string
  from_port?: string
  to_port?: string
  turns_home?: number
  in_packs?: number
}

/** One worker: a fleet or a land party. */
export interface WorkerRow {
  /** fleet:<uuid> | party:<n>: what `world.actions` takes. */
  id: string
  kind: 'fleet' | 'party'
  fleet?: string
  name: string | null
  at: string | null
  state: 'idle' | 'working' | 'waiting' | 'stopped'
  /** A fleet's one state (port, sea, battle, laid_up, wrecked); a party's phase. */
  worker_state: string
  action: WorkerAction | null
  progress: WorkerProgress | null
  stop: { code: string; sentence: string | null } | null
  /** 0498: why a job that is NOT stopped waits, and when it is asked again (low: the run's quote leaves no profit now). Absent before 0498. */
  /** 0500: code E_FLAGSHIP_DISABLED (her flagship cannot sail) or E_CREW_SHORT (a ship lacks hands, where crew can be hired): the job
   *  waits for her repair or her hire and goes on by itself. */
  wait?: { code: string; sentence: string; retry_at: string } | null
  runs: number
  /** Whole runs of hers the `runs` basis was read from (0: not enough yet). */
  measured: number
}

/** `world.workers()` (0496). Ask no more than once in `ask_s` seconds, and once after a command or when a stamp passes. */
export type WorkersView =
  | { company: false; workers: [] }
  | { company: true; now: string; ask_s: number; away_cap_hours: number; workers: WorkerRow[]; /** 0516: a fixed job may carry settings (absent: dark). */ settings?: Record<string, JobRoom> }

/** `world.actions(worker)` (0496): only what the server would take. Ask when the Assign sheet opens, never on a timer. */
export type WorkerActionsView =
  | { company: false; options: [] }
  | {
      company: true
      worker: string
      kind: 'fleet' | 'party' | null
      now: string
      ask_s: number
      options: WorkerAction[]
      /** Her door is shut for every option (dark, a route, the party out, a haul waiting): no option is served. */
      closed: { code: string; sentence: string } | null
      /** Single runs past the first eight were left out (by count, in a stable order; never by the clock). The Best run, Bring home,
       *  Trade nearby and land jobs are never left out. A read that took too long answers `closed` E_SLOW instead. */
      cut: boolean
      at?: string | null
      ms: number
    }

/** `cmd.set_fleet_job` committed. */
export interface FleetJobSet {
  ok: true
  fleet: string
  kind: FleetJobKind
  params: FleetJobParams
}

/** The `bounty` a BATTLE_REPORT (and a battle's result) carries when a company collected (0471). */
export interface BountyPaid {
  name: string
  epithet: string
  given: string
  home: string | null
  poster: string | null
  paid: number
  value: number
}

// ── 0121: ONE FLEET'S TRADING, LAP BY LAP (owner, 2026-10-15) ───────────────────────────────────
// *"by clicking fleet, i want to be able to click on laps, so far, a lap and so on which tells me
// what the ship has bought and sold, where it sold, and so on."* `world.fleet_trades(fleet)` — a
// merchant's (switch on) or the caller's own. Every figure is the server's; nothing is summed here.

/** One good on one side of one stop: how much, at what (total ÷ qty, the server's), for how much. */
export interface TradeLine {
  good: string
  qty: number
  /** Null only for a zero quantity, which the server never records. */
  price: number | null
  total: number
}

/** One harbour she called at in a lap, in sailing order, and what she did there. */
export interface TradeStop {
  port: string
  sold: TradeLine[]
  bought: TradeLine[]
}

/** One CLOSED lap with every figure of its net (0116):
 *  net = sold − bought − supplies − repairs − wages + stock_out − stock_in. */
export interface TradeLap {
  lap_no: number
  started_at: string
  closed_at: string
  sold: number
  bought: number
  supplies: number
  repairs: number
  /** Paid out of the sales' profit, never past it (0128). */
  wages: number
  /** The cargo she carried INTO the lap, at cost — the previous closed lap's `stock_out`. */
  stock_in: number
  /** The cargo aboard when the lap closed, at cost; the next lap sells it. */
  stock_out: number
  net: number
  /** Null when the lap is older than the newest seven — its sums are kept, its trades are not. */
  stops: TradeStop[] | null
}

/** One good at one harbour over the day's laps, summed by the server. */
export interface TradeDayGood {
  port: string
  good: string
  sold_qty: number
  sold_total: number
  bought_qty: number
  bought_total: number
}

/** The laps closed in the last 24 real hours — `RouteEarnings.day`'s window — totalled. */
export interface TradeDay {
  since: string | null
  /** True once a whole real day of laps is held (`RouteEarnings.day_full`). */
  full: boolean
  laps: number
  /** How many of those laps still carry their trades — `goods` is summed over these alone. */
  laps_traded: number
  sold: number
  bought: number
  supplies: number
  repairs: number
  /** Paid out of the sales' profit, never past it (0128). */
  wages: number
  stock_in: number
  stock_out: number
  net: number
  goods: TradeDayGood[]
}

export interface FleetTrades {
  route: { name: string; stops: string[] } | null
  /** The newest seven closed laps, NEWEST FIRST — the same seven, in the same order, as
   *  `RouteEarnings.laps_recent`, so the sheet's pill i is `laps[i]`. */
  laps: TradeLap[]
  /** The lap under way: what she has traded so far. */
  open: { lap_no: number; started_at: string; stops: TradeStop[] } | null
  day: TradeDay | null
}

// ── 0123 — THE TOWN HALL (docs/ECONOMY_LOOP.md §5) ──────────────────────────────────────────────

export type WorkKind = 'docks' | 'market' | 'production' | 'inn'

/** One of a city's four works: what is built, and what the next level offers. */
export interface CityWork {
  kind: WorkKind
  level: number
  level_max: number
  /** What the next level costs whole, or null once the work is fully built. */
  next_cost: number | null
  /** One share of the next level, or of a finished work's open lot (0313); null when it sells none. */
  share_price: number | null
  /** Shares still for sale, of the next level or of a finished work's open lot (0313) — 0 while the city's books are closed. */
  offered: number
  subscribed: number
}

/** 0278 (the month): one giver on the city's board. `world.town_hall` serves the ALL-TIME giving (every
 *  month summed — money stays); `world.city_history` serves the same shape for one month at a time
 *  (invested = SHARE, donated = DONATION). */
export interface CityInvestor {
  name: string
  merchant: boolean
  invested: number
  donated: number
  total: number
}

/** `world.town_hall(port)` — one harbour's purse, its last full day's book, its works, who invested. */
/** 0237 (docs/CLOSED_ECONOMY.md §4c) — what a harbour asks a company: how her country stands with the city's holder,
 *  the factor that puts on her profit tax and dock fee, and the fee (`public.port_dues`). */
export interface PortDues {
  stance: 'home' | 'ally' | 'peace' | 'rival' | 'war'
  factor: number
  /** The dock fee for the cargo in question (the base alone when none is named). */
  fee: number
  fee_base: number
  fee_pct: number
  prep_seconds: number
  /** 0319 (docs/WORLD_POWERS.md §2.1) — what this country thinks of your company. Served only while `regard_enabled` is lit, for a human company, in a city a country holds. */
  regard?: PortRegard
}

/** 0319: `factor` is already inside `PortDues.factor`. `fine`: what you may pay here, 0 away from the capital. */
export interface PortRegard {
  score: number
  band: RegardBand
  factor: number
  fine: number
  /** 0334 (docs/WORLD_POWERS.md §5.3): whole hours left of this country's WANTED mark on you. Absent without one. */
  wanted_hours?: number
}

export type RegardBand = 'honoured' | 'friendly' | 'neutral' | 'wary' | 'hostile'

export interface TownHallView {
  port: string
  /** 0310: what the nearest cargo ship will pay this city, served only while one is bound here and it is short.
   *  `stops`: how many she makes first. `eta`: only while this is her very next stop. */
  funds_on_way?: { ducats: number; stops: number; eta: string | null }
  /** False while the city purses are dark (0122): nothing is offered, nothing moves a purse. */
  enabled: boolean
  purse: {
    ducats: number
    reserve: number
    /** 1 at or above the reserve; falls toward 0.5 as the purse empties (what the city bids). */
    bid_factor: number
    rolled_at: string | null
    seeded_at: string | null
    /** The tax on the PROFIT of a sale here (lit), as a fraction. */
    tax_rate: number
  }
  /** 0317: the last 24 hours by kind, as of the last count. */
  day: { in: Record<string, number>; out: Record<string, number> }
  works: CityWork[]
  /** 0275 (docs/WEEKLY_ROLLOVER.md): THIS week's givers (the board resets weekly; the share register does not). */
  investors: CityInvestor[]
  you: { docked: boolean; holdings: { kind: WorkKind; shares: number; paid: number; owed: number }[] }
  /** 0144 — who holds the city, each country's influence there, and Donate. */
  influence: CityInfluence
  /** 0234 — the capital's newest gifts to broke merchants. Absent until this city has given one. */
  gifts?: TownHallGift[]
  /** 0237 — what this harbour asks the signed-in company (stance, tax factor, dock fee). Closed economy only. */
  dues?: PortDues
  /** 0304 — the city's people (public.town_hall_people). Absent for a harbour with no population row. */
  people?: TownHallPeople
}

/** 0304 — a harbour's people: the population now (rounded), its real-world figure c. 1650 and that figure's year, the tax its people pay
 *  the city a UTC day (from the CURRENT population), the last 10-minute step and why, and the change over the kept day of steps. */
export interface TownHallPeople {
  population: number
  baseline: number
  year: number
  per_day: number
  kind: 'GROW' | 'HOLD' | 'SHRINK'
  /** INVEST / FAMINE / WAR (PIRATES / STORM once they have a source) on a step; CEILING / FLOOR when a bound stopped it; null when quiet. */
  reason: 'INVEST' | 'FAMINE' | 'WAR' | 'PIRATES' | 'STORM' | 'CEILING' | 'FLOOR' | null
  day_change: number
}

/** 0234 — one capital gift: the company, her starting money, when, and the realm harbour called for it (or null). */
export interface TownHallGift {
  name: string
  ducats: number
  at: string
  called_from: string | null
}

/** 0278 — one month of a city's giving, as `world.city_history` serves it. */
export interface CityHistoryWeek {
  /** The month's number — `world.month_of`'s; printed, never computed. */
  month: number
  /** The instant the month began and the instant the next one begins (`world.month_start`'s). */
  starts: string
  ends: string
  /** The month that is now. */
  current: boolean
  /** Σ of everything given to the city that month. */
  total: number
  investors: CityInvestor[]
}

/** `world.city_history(port, months)` (0278) — the city's giving by month: the current month and the
 *  past eight, newest first. The table keeps every month; the door serves nine. Months, dates and
 *  totals are served; the client prints them and computes none of them. */
export interface CityHistoryView {
  port: string
  /** The current month's number. */
  month: number
  months: CityHistoryWeek[]
}

/** 0144 (docs/INFLUENCE.md I2) — the Town Hall's influence block. */
export interface CityInfluence {
  /** The country that holds the city today (`public.port_nation`), or null: no country. */
  holder: string | null
  /** A home city never changes hands (OWNER O1). */
  home: boolean
  since: string | null
  /** Donate is offered (the influence race and the city purses are on). */
  open: boolean
  /** 0146 — when the daily count next runs (null while the race is off). */
  next_count: string | null
  /** Each country's influence here, most first: points and the share of all (0..1). */
  shares: { nation: string; points: number; share: number }[]
  /** Yours, for the country you sail for now — null for a viewer with no company. */
  you: {
    nation: string | null
    points: number
    given_today: number
    cap: number
    min: number
    /** 0147 — the profit tax you pay here (half where your country holds the city, while lit). */
    tax_rate: number
    /** 0147 — you are this city's mayor. */
    mayor: boolean
  } | null
  /** 0147 — the city's mayor and the rate the mayor set (null: the city's own). */
  mayor: { name: string; merchant: boolean; since: string; tax_rate: number | null; tax_set_at: string | null } | null
}

/** `cmd.donate` — the gift (also the dry run's `estimate`). */
export interface DonateReceipt {
  port: string
  amount: number
  purse: number
  points: number
  given_today: number
  cap: number
}

/** 0321: `world.ship_moves`: where this fleet's ships may go. `on` false while dark, or for a fleet not yours. */
export type ShipMoves =
  | { on: false }
  | { on: true; targets: { id: string; name: string; empty: boolean }[]; can_new: boolean }

/** 0354: one row of a room ladder (`public.room_steps`): a level rung, or a price. `open`: reached, or bought. `next`: the price a press would buy now. */
export type RoomStep =
  | { how: 'level'; tracks: string[]; level: number; open: boolean }
  | { how: 'gold'; price: number; open: boolean; next: boolean; can_pay: boolean }

/** 0354: one kind of room. `have` is what the caps enforce now, `ladder` what the steps add up to (the same while lit), `top` the most there is.
 *  `price` is the next step's, null at the top or when only a level opens more. */
export interface RoomLadder {
  have: number
  ladder: number
  top: number
  free: number
  used: number
  bought: number
  full: boolean
  price: number | null
  steps: RoomStep[]
  /** 0433: her level on this ladder (Trading for fleets; the greater of Seamanship and Command for ships): a rung reads have / need. */
  level?: number
}

/** 0354: `world.house_room`. `on` false: fleet room is not lit, nothing can be bought and the rungs do not count yet. */
export type HouseRoom =
  | { company: false; on: boolean }
  | { company: true; on: boolean; purse: number; fleets: RoomLadder; ships: RoomLadder; hulls: { have: number; used: number } }

/** 0354: `cmd.buy_room`: one step bought, what it cost, the purse after, and the two caps as they now stand. */
export interface RoomBought {
  kind: 'FLEET' | 'SHIP'
  step: number
  price: number
  purse: number
  fleet_max: number
  fleet_ship_max: number
}

/** 0424: one starter piece (`world.starter_gear`): its rack and the rack's word, the item's words, its price in ducats, what it costs
 *  of Deck and Hands, and its effects in the server's words ("+30 attack", "−4 handling"). */
export interface StarterPiece {
  code: string
  name: string
  rack: string
  word: string
  buys: string
  spends: string
  note: string
  price: number
  deck: number
  hands: number
  effects: string[]
  /** The same effects as figures, in the same order (a Korean screen words them: src/live/gearWords.ts). */
  fx: { stat: string; delta: number }[]
}

/** 0424: one piece's state on one ship: she carries it, it can go on, every place of its rack is taken, or her hull has none. */
export type StarterState = 'fitted' | 'open' | 'full' | 'no_place'

/** 0424: `world.starter_gear(fleet)`: the pieces, the purse, whether the fleet is docked at a harbour (and which), and each ship's state
 *  for each piece. `ships` is empty for no fleet, or a fleet not yours. */
export interface StarterGear {
  purse: number | null
  here: boolean
  port: string | null
  items: StarterPiece[]
  ships: { id: string; name: string; class: string; pieces: Record<string, StarterState> }[]
}

/** 0424: `cmd.buy_starter`: the piece fitted, its price, and her purse after. */
export interface StarterBought {
  ship: string
  item: string
  name: string
  price: number
  purse: number
  port: string
}

/** 0367 (docs/ARMADA.md): one armada. `fleets` are fleet ids, the flagship fleet first; their names, ships and totals are `world.fleets()`'s.
 *  `state`: PORT (all docked in one port: she may be sent), SEA (all at sea), APART (anything else: disband and form again). */
export interface ArmadaView {
  id: string
  name: string
  flagship: string
  fleets: string[]
  state: 'PORT' | 'SEA' | 'APART'
  port: string | null
  speed_kn: number
}

/** 0367: `world.armadas`. `on` false: armadas are switched off and none can be formed or sent. `max`: the most fleets in one. */
export interface Armadas {
  on: boolean
  max: number
  raid_scale: number
  armadas: ArmadaView[]
}

/** 0367: `cmd.armada_form`. */
export interface ArmadaFormed {
  armada_id: string
  name: string
  fleets: string[]
}

/** 0367: `cmd.armada_disband`. */
export interface ArmadaDisbanded {
  armada_id: string
  name: string
}

/** 0367: `cmd.armada_sail`. `cost` is what the order costs (every fleet's supplies and insurance): what left the purse plus `on_credit`, the part left owed. `dry` true: nothing was kept. */
export interface ArmadaSailed {
  armada_id: string
  name: string
  eta: string
  speed_kn: number
  lead_voyage_id: string
  dry: boolean
  cost: number
  on_credit: number
  voyages: { fleet_id: string; fleet: string; voyage_id: string; total_nm: number }[]
}

/** 0503: `cmd.rename_company`. `changed` false: her own name again, nothing written and nothing counted. Refusals: E_BAD_NAME
 *  (not 3 to 24 letters and digits with single spaces), E_NAME_TAKEN (a country, a place, a trade good or another company, in any
 *  case), E_RENAME_PAID (her free rename is used; a later one is not available yet). */
export interface CompanyRenamed {
  from: string
  to: string
  changed: boolean
  renames: number
  rename_free: boolean
}

/** 0577: `cmd.report_problem`. Refusals: E_REPORT_EMPTY, E_REPORT_LONG, E_REPORT_EMAIL, E_REPORT_SLOW (the rate limit). */
export interface ProblemReported {
  ok: true
}

/** 0354: `cmd.rename_fleet`. `changed` false: the same name again, nothing written. */
export interface FleetRenamed {
  fleet_id: string
  from: string
  to: string
  changed: boolean
}

/** 0321: `cmd.move_ship`. `empty`: the fleet she left has no ships now. */
export interface ShipMoved {
  ship: string
  from: string
  to: string
  fleet_id: string
  port: string
  new_fleet: boolean
  empty: boolean
}

/** 0327: her side's word (`public.attack_word`) and her funds' band (`public.funds_band`). Words, never a forecast and never the figure. */
export type AttackWord = 'weaker' | 'even' | 'stronger' | 'far_stronger'
export type AttackFunds = 'none' | 'light' | 'heavy'

/** 0327: `cmd.preview_attack`'s estimate, and `cmd.attack`'s receipt. The press adds the battle and the fleet's version. */
export interface AttackReceipt {
  fleet: string
  target: string
  nation: string
  nm: number
  word: AttackWord
  funds: AttackFunds
  resolves_at: string
  /** 0333: minutes until the first of her country's ships would reach the fight. Absent when none would. */
  navy_minutes?: number
  /** 0395: present when the fleet is of an armada and others of her fleets are there: every one of them fights, the
   *  `word` above is read with all of them, and `fleets` are their names, the fleet that attacks first. */
  armada?: { name: string; fleets: string[]; ships: number }
  battle_id?: string
  version?: number
}

/** 0319: `cmd.pay_fine` — what was paid (held to what is owed and to your purse), and what is left. */
export interface FineReceipt {
  port: string
  amount: number
  purse: number
  score: number
  band: RegardBand
  owed: number
}

/** `cmd.invest` — the stake bought (also the dry run's `estimate`). */
export interface InvestReceipt {
  port: string
  kind: WorkKind
  shares: number
  price: number
  cost: number
  completed: boolean
  level: number
  subscribed: number
  purse: number
  /** 0456: what this buy adds to the daily coupon (`public.coupon_day_of`); an "up to": the city pays it only from its surplus and the day's profit. */
  coupon_day: number
}

// ── 0152: a wreck is towed to a shipyard ───────────────────────────────────────────────────────

/** `public.tow_for`'s answer — the tow done (`cmd.tow`) or the tow quoted (`cmd.preview_tow`'s
 *  `estimate`). Every figure is the server's; `sentence` is its own words for what happens. */
export interface TowReceipt {
  fleet: string
  /** port codes */
  from: string
  to: string
  to_name: string
  /** sailed miles, the reach table's; 0 when it lies at a shipyard already */
  nm: number
  fee: number
  purse: number
  sentence: string
}

// ── 0143: a city flies a flag (docs/INFLUENCE.md I1) ───────────────────────────────────────────

/** One harbour's flag — the country that holds it today (null: no country), and whether it is a
 *  HOME city, one that never changes hands (OWNER O1). */
export interface PortAllegiance {
  port: string
  nation: string | null
  home: boolean
  since: string
  /** GP1 (0187): the city's LOCAL RULER — the minor power that founded it (`public.port_ruler`), or
   *  null. It holds no influence; it is who the city's own people are. */
  ruler: string | null
}

/** `world.allegiance()` — every harbour's flag. */
export interface AllegianceView {
  at: string
  ports: PortAllegiance[]
}

/** `cmd.change_country(code)` — the company now sails for `nation`; the next change opens at
 *  `nation_change_at`. */
export interface CountryChanged {
  nation: string
  nation_name: string
  nation_change_at: string | null
}

/** `cmd.set_tax` (0147) — the rate the mayor set. */
export interface TaxSet {
  port: string
  tax_rate: number
}

/** `world.nation_standings()` (0148) — Rank's Countries board, most cities first. */
export interface NationStandings {
  at: string
  countries: {
    nation: string
    held: number
    home: number
    won: number
    won_week: number
    top: { name: string; merchant: boolean; points: number }[]
  }[]
}

// ── 0170 / 0171: THE COMMAND DESK (docs/COMMAND_DESK.md §7) ──────────────────────────────────────

/** One point of a served estimate: the price on the asked side, and its band. At k = 0 the band is
 *  the price itself (now is known). */
export interface OutlookPoint {
  at: string
  value: number
  lo: number
  hi: number
  /** The city's stock at that instant, as public.price_path steps it (0183). */
  stock?: number
}

/** When the estimate is best ahead — served only when its gain beats the band there (0171's rule). */
export interface OutlookBest {
  at: string
  value: number
  gain_pct: number
}

/** `world.price_outlook(port, good, slots, side)` (0170) — a good's estimated price at one city. */
export interface PriceOutlook {
  port: string
  good: string
  side: 'mid' | 'ask' | 'bid'
  slot_seconds: number
  now: string
  horizon_slots: number
  band_z: number
  /** The server's words: "If nobody else trades here". */
  assumes: string
  /** The server's words for what is held as now (the port fee, the tax, the purse). */
  held: string
  points: OutlookPoint[]
  /** The city's normal stock for the good — the level the price is centred on (0183). */
  stock_target?: number | null
  best: OutlookBest | null
  /** The fairs that fall in the window (a fair moves the port fee). */
  events: { code: string; name: string; effect: string; from: string; to: string }[]
  clock: { now: string; next_change_at: string }
}

// ── 0185: WHY THIS PRICE (docs/PRICE_FACTORS.md §5) ─────────────────────────────────────────────

/** One term of a market price, as its multiplier on the price (1 = no effect). */
export type PriceTermKey = 'haul' | 'affinity' | 'taste' | 'stock' | 'drift' | 'season' | 'development' | 'band' | 'glut'
export interface PriceTerm {
  key: PriceTermKey
  mult: number
  /** haul: the sailing distance from the good's nearest maker. */
  nm?: number | null
  /** taste: its two halves — the region's appetite for the kind of good, the faith's for the good. */
  region?: number
  faith?: number
  /** stock: what the market holds and its depth. */
  stock?: number
  target?: number
}

/** `world.price_why(port, good)` (0185) — the market price and every term it is made of. The terms
 *  multiply back to `mid` (base × each mult). */
export interface PriceWhy {
  port: string
  good: string
  base: number
  mid: number
  ask: number
  bid: number
  faith: { code: string; name: string } | null
  region: string | null
  /** 0191: the signed-in company's own standing here — its rank among the city's givers and the share of
   *  the spread it is spared (0 past rank 5 or while the race is off); null with no points here. */
  stake?: { rank: number; shave: number } | null
  /** 0196: the signed-in company's own profit tax here — the city's rate (`base`), the company's (`rate`, both
   *  world.tax_rate), how its power stands with the city's holder and the holder's flag (null for a free city).
   *  Null with no company signed in, or while the city's purse is dark. */
  tariff?: {
    base: number
    rate: number
    stance: 'home' | 'ally' | 'peace' | 'rival' | 'war'
    holder: { code: string; name: string } | null
  } | null
  terms: PriceTerm[]
  fee: { spread: number; tax: number; bid_factor: number; profit_tax: number }
  /** 0190, 0317: what changed hands here in the last 24 hours (bought + sold), as of the last count. */
  volume?: { units: number }
  clock: { now: string; next_change_at: string }
}

/** The estimate where a row would be reached: the first served point at or after the arrival. */
export interface OutlookAtArrival {
  value: number
  lo: number
  hi: number
}

/** The passage THIS fleet can sail to a row's city (0188): her captain's reach a leg and her stores,
 *  provisioning at each stop. `miles` / `days` / `net` describe that passage. */
export interface BoardPassage {
  /** The harbours called at between, in order ([] direct); null when no passage within reach exists. */
  stops?: string[] | null
  /** What the DIRECT leg would ask when it is past her reach: the least Navigation that sails it
   *  (null when no level does) and that level's reach. Null when the direct leg is within reach. */
  needs?: { navigation: number | null; reach_nm: number } | null
  /** Her captain's reach AND her stores carry every leg. */
  sailable?: boolean
  /** The passage's longest leg. */
  longest_leg?: { miles: number; days: number } | null
  /** 0219 — what the seas on this row's route ask (null when there is no leg: the city she is at). Absent before
   *  0219. Served while the sea conditions are dark too: the refusal is then what the rule WILL answer. */
  sea?: BoardSea | null
  /** 0231 — why no passage within her stores reaches the city (`voyage.leg_refusal`): E_ENDURANCE for the least
   *  longest leg a passage within her navigation would ask. Null when a passage reaches it, or when her navigation
   *  (not her stores) is what shuts it. Absent before 0231. */
  shut?: BoardShut | null
}

/** 0231 — a leg her stores cannot carry: the leg's days at sea, the days of supplies it asks, and the days her hold
 *  can carry beside her cargo. The client prints these; it never compares them. */
export interface BoardShut {
  code: string
  sentence: string
  figures?: {
    nm: number
    leg_days: number
    need_days: number
    carry_days: number
    cap_nm: number | null
    /** 0238 — a sell row bought first: the buy city, when the way there is past her stores (no seller is within them). */
    buy_at?: string
    buy_at_name?: string
    /** 0345 — lit only: the stores have their own space, so the leg is short of STORES, not of hold room. */
    stores_space?: boolean
  }
}

/** 0219 — what a board row's seas ask (`public.sea_routes`): the most any leg of the route asks, and the one
 *  rule's verdict (`public.sea_refusal`) for her title and her fleet's wave. 0402: lit, the verdict is the sail door's
 *  own for the fleet in hand, with her two floors (`public.sea_judge`). The client prints these; it never compares them. */
export interface BoardSea {
  /** The zone that refuses, else the route's most demanding zone. */
  zone: string
  zone_name: string
  /** The most any leg of the route asks (`public.sea_leg_asks`); null when the server has no figure for a leg. */
  needs_title: number | null
  needs_wave: number | null
  /** E_SEA_CLOSED when she holds less than a sea on the route asks, else null. */
  refusal: SeaRefusal | null
}

/** 0215 — the sea rule's refusal: the first zone that refuses, what it asks and what she holds. */
export interface SeaRefusal {
  code: string
  sentence: string
  figures: {
    zone: string
    zone_name: string
    needs_title: number
    needs_wave: number
    /** Null for a merchant (no title) or a fleet with no hull. */
    title?: number | null
    wave?: number | null
    /** 0396 — which of the two asks is above hers (false when her figure is null). Absent before 0396 is deployed. */
    short_title?: boolean
    short_wave?: boolean
  }
}

/** A city that sells the good (0171 good_board `buy`). */
export interface BoardBuyRow extends BoardPassage {
  port: string
  name: string
  /** The fleet is docked there. */
  here: boolean
  /** What the asked amount fills there (stock-limited), and what it costs (world.quote, buy). */
  units: number
  cost: number
  price_each: number | null
  stock: number
  /** The city's normal stock — the level the price is centred on (0183). */
  stock_target?: number
  miles: number | null
  /** THE WHOLE TRIP THERE in voyage-days: the sailing AND the calls on the way (0361; before it, the sailing alone). */
  days: number | null
  /** 0361 — the sailing alone, and the real seconds she lies in port on the way (0 while the economy is open). */
  sail_days?: number | null
  stop_seconds?: number | null
  arrive_at: string | null
  at_arrival: OutlookAtArrival | null
  best: OutlookBest | null
  /** THE PASSAGE SHE CAN SAIL (0188): the harbours between, in order (every leg within her captain's reach);
   *  null when no chain of legs within reach gets there. */
  stops?: string[] | null
  /** The Navigation a DIRECT leg there would need, with that level's reach; null when it is within her reach
   *  (navigation null: no level reaches it). */
  needs?: PassageNeeds | null
  /** Every leg within her captain's reach AND her stores (she provisions at each stop) — 0188. */
  sailable?: boolean
  /** The passage's longest leg. */
  longest_leg?: { miles: number; days: number } | null
  /** 0225 — the supplies the passage there asks (see BoardSellRow). */
  supplies?: BoardSupplies | null
}

/** A harbour that buys the good (0171 good_board `sell`). Only `quoted` rows carry the money. */
export interface BoardSellRow extends BoardPassage {
  port: string
  name: string
  /** The market price there now (world.mid_price). */
  mid: number
  quoted: boolean
  /** The city's stock and its normal level (0183). */
  stock?: number
  stock_target?: number
  miles: number | null
  /** THE WHOLE TRIP THERE in voyage-days, from where she is and through the buy city when the good is bought first:
   *  the sailing AND the calls on the way (0361; before it, the sailing alone). */
  days: number | null
  /** 0361 — the sailing alone, and the real seconds she lies in port on the way (0 while the economy is open). */
  sail_days?: number | null
  stop_seconds?: number | null
  arrive_at: string | null
  units: number | null
  price_each: number | null
  proceeds: number | null
  cost: number | null
  profit_tax: number | null
  /** Inside `proceeds` already — shown, never subtracted again. */
  port_fee: number | null
  /** What her crew will be owed over the trip: the day's wage for every day begun on every leg (0361, as
   *  `voyage.settle` owes it and `world.trip_cost` says it; before it, the wage times the days with their fraction). */
  wages: number | null
  /** 0361 — THE TRIP'S DOCK FEES: `public.port_fee` of every harbour she calls at, the last included, on the cargo
   *  aboard then (0 while the economy is open). It is taken off `profit`. Absent before 0361. */
  dock_fee?: number | null
  net: number | null
  net_per_ton: number | null
  /** WHAT THE TRIP LEAVES: `net` less the trip's supplies (`supplies.cost`) and, from 0361, its dock fees
   *  (`dock_fee`). Null when a part is unknown. Absent before 0225. */
  profit?: number | null
  cap_left: number | null
  at_arrival: OutlookAtArrival | null
  best: OutlookBest | null
  request: { premium_pct: number; days_left: number } | null
  /** 0237 — her standing at the destination and the country factor on its tax. Closed economy only. Its `fee` is the
   *  destination's for the parcel alone: the trip's dock fee is `dock_fee` (0361), and that is the one Trade prints. */
  dues?: PortDues
  /** THE PASSAGE SHE CAN SAIL (0188): the harbours between, in order (every leg within her captain's reach);
   *  null when no chain of legs within reach gets there. */
  stops?: string[] | null
  /** The Navigation a DIRECT leg there would need, with that level's reach; null when it is within her reach
   *  (navigation null: no level reaches it). */
  needs?: PassageNeeds | null
  /** Every leg within her captain's reach AND her stores (she provisions at each stop) — 0188. */
  sailable?: boolean
  /** The passage's longest leg. */
  longest_leg?: { miles: number; days: number } | null
  /** 0225 — THE SUPPLIES THIS PASSAGE ASKS, from `public.supply_need` (the same rule `cmd.do_sail` buys by):
   *  the days of stores its longest leg needs at the sail door's margin, what topping her casks up to them costs
   *  now (0 when they already cover it), and whether they fit her hold beside what she carries. Null when the
   *  row has no passage. Absent before 0225. 0361: `cost` is THE WHOLE TRIP'S supplies, her casks walked along it
   *  (topped up before every leg, each leg's days eaten), as `world.trip_cost` says them; `days` and `fits` are
   *  still the longest leg's. */
  supplies?: BoardSupplies | null
}

/** 0225 `public.supply_need(fleet, days)`: the stores a passage asks, what they cost, whether they fit. */
export interface BoardSupplies {
  days: number
  cost: number
  fits: boolean
  /** Sell rows, when the good is bought first: the units of it that fit beside these stores (the capacity basis less
   *  their tuns) — what a BUY may load and still sail this leg. Null on the hold basis. */
  units_fit?: number | null
}

/** The Navigation a leg needs (0188 public.passage_needs). */
export interface PassageNeeds {
  navigation: number | null
  reach_nm: number
}

/** `world.good_board(good, fleet, from, qty)` (0171) — one good at every city, for your fleet. */
export interface GoodBoard {
  good: string
  fleet: {
    id: string
    name: string
    /** At sea (0183): `via` is the nearest harbour the board runs from, `miles_left` the miles to it. */
    where: { kind: 'docked' | 'sailing' | 'at_sea'; port: string | null; via?: string | null; miles_left?: number; eta?: string }
    speed_kn: number
    wage_per_day: number
  }
  qty: { units: number; basis: 'on_board' | 'asked' | 'capacity' | 'step'; tons: number; bought_at: string | null; cost_each: number | null }
  buy: BoardBuyRow[]
  sell: BoardSellRow[]
  /** How many of the dearest cities are priced in full (the knob good_board_quoted). */
  quoted: number
  /** 0251: how many of the NEAREST cities she can sail to are priced in full too (the knob good_board_quoted_near). */
  quoted_near?: number
  /** Her captain's reach (0188); null for a company that sails without one. */
  reach?: { navigation: number; reach_nm: number } | null
  /** The stores (0188): days at sea her casks carry now, and the margin a leg must leave. 0231: `carry_days`, the
   *  days of supplies her hold can carry beside her cargo (every SAIL tops up to them): the longest leg she sails. */
  supplies?: { days: number; margin: number; carry_days?: number | null }
  /** 0219 — whether the sea conditions bite, and the title and wave the rows' `sea` was judged for. */
  sea?: { bite: boolean; title: number | null; wave: number | null }
  assumes: string
  clock: { now: string; next_change_at: string }
}

/** 0351: the other sale of a good `world.best_sales` serves beside its answer — the one within her purse with the
 *  biggest TOTAL profit (the far choice), when it is another city than the answer's. A world.good_board row's figures. */
export interface FarSale {
  port: string
  units: number | null
  profit: number | null
  days: number | null
  /** What the buy costs (for her cargo: what it cost her). */
  cost: number | null
  /** The real seconds to that sale (the served row's own arrival). */
  seconds: number | null
}

/** One good aboard, as 0560 `world.fleet_hold` serves it. A key the server does not know is ABSENT (never a zero, never a dash). */
export interface FleetHoldRow {
  good: string
  units: number
  /** What she paid a unit (the same average `FleetView.cargo_basis` serves); 0: not bought (a Land haul, spoils); absent: unknown. */
  paid_each?: number
  /** That times the units, whole: the cost `cmd.do_sell` counts for a sale of all of it. */
  paid?: number
  /** The harbour it is sold at (port CODE), and how that is known: her queued SELL, her fixed job, her destination, or where she lies.
   *  Both absent when no harbour is known or that harbour does not trade the good; then no sale is served either. */
  sell_at?: string
  by?: 'order' | 'job' | 'bound' | 'here'
  /** `world.quote` there for all her units, at the harbour's stock and price now: the average a unit, and the total. */
  sale_each?: number
  sale?: number
  /** The profit tax on sale less paid, at her rate there; and sale less paid less tax (no wages, no dock fee). Absent when her cost is unknown. */
  tax?: number
  profit?: number
}

/** 0560 `world.fleet_hold(fleet)`: her own fleet's hold. `fleet` null: signed out, or not her fleet. */
export interface FleetHold {
  fleet: string | null
  now?: string
  cargo: FleetHoldRow[]
}

/** 0348 `world.best_sales(fleet, port)` — one good's best sale from the city in hand. Every figure is a
 *  world.good_board row's: a good NOT aboard is bought at the city for `units` and sold at `port`; a good aboard
 *  (`basis` on_board) is her cargo sold there.
 *  0351: the answer is the sale with the best profit PER DAY among the sales within her purse; `units` is the tray's
 *  own Max (world.buy_capacity's authority) where she lies and anything but her hold binds it, else what fits beside
 *  the stores of that leg. The keys 0351 added are optional: a server before it does not serve them. */
export interface BestSale {
  good: string
  basis: GoodBoard['qty']['basis']
  /** The city it sells best at (port CODE); null when no city she can sail to is priced, or none is within her purse. */
  port: string | null
  units: number | null
  /** The served profit — the trip tray's `profit` row for the same units, to the coin. */
  profit: number | null
  days: number | null
  /** The profit is above nought. */
  pays: boolean
  /** 0351: what the buy costs — the trip tray's total for the same units. */
  cost?: number | null
  /** 0351: the real seconds to that sale (the served row's own arrival). */
  seconds?: number | null
  /** 0351: sales are priced, and none is within her purse (`port` is null). */
  short?: boolean
  /** 0433: her purse, and what the best full load needs (its buy and stores), when that load is beyond her purse: the sale
   *  named (if any) is then sized to the most she can pay for. Null or absent otherwise. */
  have?: number | null
  need?: number | null
  /** 0351: the dearest sale within her purse, when it is another city; null when the answer is that sale. */
  far?: FarSale | null
  /** 0475 (near_choice_enabled): the harbour this card left for `port`, its harbour holding enough cards already (a real choice). */
  spread?: string
  /** 0475: while she has a near horizon (the first hour), whether the sale named is within it; false: no near sale pays (marked, not hidden). */
  near?: boolean
  /** 0475: a SECOND good bought here for the same harbour, for the room and coin the load leaves (its profit: sale less buy, tax, dock fee). */
  top?: TopUp
}

/** 0475 `world.best_sales` `top`: the second good a light load can take to the same harbour. */
export interface TopUp {
  /** The good's CODE. */
  good: string
  units: number
  /** What the buy costs (world.quote's total). */
  cost: number
  /** The sale there less the buy, the profit tax and the dock fee the larger cargo adds. */
  profit: number
}

/** 0348 `world.best_sales(fleet, port)`: every good the city sells, by code. `cut`: the server's time budget ran
 *  out and the goods after it are not answered. */
export interface BestSales {
  port: string
  goods: BestSale[]
  cut: boolean
  clock: { now: string; next_change_at: string }
}

/** How `world.good_prices` orders its rows (0563). */
export type GoodPricesSort = 'profit' | 'near' | 'price'

/** One harbour of `world.good_prices` (0563). */
export interface GoodPriceRow {
  /** The harbour's code, id and name. */
  port: string
  port_id: string
  name: string
  /** What the city asks a unit; null where it does not sell the good. */
  buy: number | null
  /** What the city pays a unit. */
  sell: number | null
  /** true: in her light now, the market's price now. false: the last price a fleet of hers saw. */
  live: boolean
  /** When it was seen (null when live) and how many real seconds ago (0 when live). */
  seen_at: string | null
  age_s: number
  /** The fleet the next figures are for; null when none of hers can name a time. */
  fleet: string | null
  /** The stored sailed miles and the least real seconds to be there (no resupply call, no shut sea, no stay in port). Null: no time. */
  nm: number | null
  seconds: number | null
  /** What that fleet carries of the good and its cost a unit (null: no cost on record). */
  units: number
  paid: number | null
  /** units x (sell - paid) at the LISTED price: not the sale's bill. Null with nothing aboard, no cost or no sell price. */
  profit: number | null
  best_buy: boolean
  best_sell: boolean
}

/** `world.good_prices(good, fleet, sort)` (0563): one good across the cities she knows a price of. Dark: `{on: false}`. */
export type GoodPrices =
  | { on: false }
  | {
      on: true
      good: { id: string; code: string; name: string }
      pinned: boolean
      /** The fleet asked for, or null. */
      fleet: string | null
      /** The units of the good aboard the fleet asked for (all her fleets when none was). */
      held: number
      sort: GoodPricesSort
      /** What the rows are ordered by: `price` is `sell` (highest first) when she carries the good, else `buy` (lowest first). */
      sorted_by: 'profit' | 'near' | 'sell' | 'buy'
      /** false: the fog is dark, so every harbour is live. */
      fog: boolean
      /** How many real days a seen price is kept. */
      keep_days: number
      rows: GoodPriceRow[]
      clock: { now: string }
    }

/** `world.pins()` (0563): her pinned goods, the newest first. Dark: `{on: false}`. */
export type PinsView =
  | { on: false }
  | { on: true; company: false }
  | { on: true; company: true; cap: number; goods: { good_id: string; code: string; name: string; pinned_at: string }[] }

/** `cmd.pin_good` committed (0563): `pins` is how many she holds now. */
export interface PinSet {
  ok: true
  good: string
  pinned: boolean
  pins: number
}

/** One line of a plan (0175): a line of the grammar, and a SAIL's proposed course. */
export interface PlanLine {
  text: string
  path?: [number, number][] | null
}

/** `cmd.issue_lines` (0175) — the plan's lines, queued together. A refusal names its `line`. */
export interface IssueLinesResult {
  ok: true
  orders: { id: string; seq: number; status: string; text: string; error_code: string | null; error_message: string | null }[]
  queue: QueuedOrder[]
  version: number
}

/** The turn of `cmd.replace_lines` (0582): a fleet under way makes for a port (`dest`, its id) or a point of open sea (`point`), on the
 *  proposed course `path`: cmd.divert's own arguments. */
export interface RouteTurn {
  dest: string | null
  point: { lat: number; lon: number } | null
  path: [number, number][] | null
}

/** `cmd.replace_lines` (0582): her new route in place of what she was doing. Refused, nothing of hers moved. */
export interface ReplaceLinesResult {
  ok: true
  queue: QueuedOrder[]
  version: number
}

/** One holding (0176): your shares in one work of one city. */
export interface Holding {
  port: string
  name: string
  kind: WorkKind
  shares: number
  /** What you paid for them (the coupon's base). */
  paid: number
  /** Coupons the city has set aside for you, collected when a fleet of yours makes this harbour. */
  owed: number
  level: number
  level_max: number
  /** A share's price there now (world.town_hall's leaf); null at the top level when no lot is on sale (0313). */
  share_price: number | null
}

/** `world.holdings()` (0176) — what your company holds in every city. */
/** 0562: a port as world.cargo names it. */
export interface CargoPort {
  id: string
  code: string
  name: string
}

/** 0562: ONE LINE OF GOODS in a hold or a Storage (world.cargo). `paid` is what a unit cost her (null: not known; 0: from the Land),
 *  `cost` the line's (units x paid, null when not known). `bid` is the city's bid for a unit NOW (world.price's bid: the board's, not a
 *  sale's; null where there is no such bid). `value` is units x bid when `value_by` is 'bid'; what the line cost when 'paid' (no port, or
 *  the city does not trade the good); 0 when 'none' (no bid and no known cost). */
export interface CargoLine {
  good_id: string
  good: string
  name: string
  category: string
  bulk: number
  qty: number
  tuns: number
  paid: number | null
  cost: number | null
  bid: number | null
  value: number
  value_by: 'bid' | 'paid' | 'none'
}

/** 0562: ONE FLEET in world.cargo. `state` is public.fleet_state's word (the one rule); `alongside` is whether cargo can be landed,
 *  taken up or moved to another fleet now (public.fleet_alongside). `port`: where she lies (null at sea). `voyage`: the passage she is
 *  on (null in port; `to` null when she sails for a point of water). `valued_at`: the port code her cargo is valued at (where she lies,
 *  else where she sails for; null: no such port, lines valued at cost). `hold` in tons: cap, cargo aboard, stores that take cargo
 *  room, free room (public.fleet_free_hold's figure). `ships_worth`: her hulls at what they would sell for (0568: half the build price, less wear). */
export interface CargoFleet {
  id: string
  name: string
  status: FleetStatus
  state: string | null
  alongside: boolean
  port: CargoPort | null
  voyage: { from: CargoPort | null; to: CargoPort | null; departed_at: string; eta: string } | null
  valued_at: string | null
  hold: { cap: number; cargo: number; stores: number; free: number }
  ships: number
  ships_worth: number
  cost: number
  value: number
  goods: CargoLine[]
}

/** 0562: ONE CITY'S STORAGE in world.cargo (only cities where she keeps something). `cap` and `used` in tons. */
export interface CargoStorage {
  port_id: string
  port: string
  name: string
  cap: number
  used: number
  cost: number
  value: number
  goods: CargoLine[]
}

/** 0562 (owner row 406, Leg 2): EVERYTHING SHE HOLDS AND WHAT IT IS WORTH: world.cargo(), one read when the Cargo tab opens.
 *  `worth.total` = coin + cargo + storage + ships. It settles no voyage: a fleet whose arrival is due reads at sea until world.fleets. */
export interface CargoRead {
  at: string
  worth: { coin: number; cargo: number; storage: number; ships: number; total: number }
  fleets: CargoFleet[]
  storage: CargoStorage[]
}

/** 0568: what cmd.bring_home answers. `fleet`: the fleet sent (the nearest free one when none was named); `from` / `to`: the Storage's
 *  city and her home harbour (port codes); `started`: 1 = she is under way (or loading, if she lay there); 0 or less = the job is set
 *  and the tick starts it. `params`: the job's settings as kept (one trip: `times` 1, `left` counted down). */
export interface BringHome {
  ok: true
  fleet: string
  fleet_name: string
  from: string
  to: string
  started: number
  params: FleetJobParams
}

/** 0562: what cmd.move_cargo answers. `asked`: the units asked (all she carried when none were named); `qty`: what the taker's hold
 *  took (the rest stays); `basis`: what a unit cost, carried over; `left` / `aboard`: what the giver and the taker carry of it after;
 *  `from_free` / `to_free`: their free room in tons after. */
export interface CargoMove {
  ok: true
  result: {
    good: string
    from: string
    to: string
    port: string
    asked: number
    qty: number
    basis: number | null
    left: number
    aboard: number
    from_free: number
    to_free: number
  }
}

export interface Holdings {
  enabled: boolean
  rows: Holding[]
  held: number
  owed: number
  /** Dividends collected, this game day and the last full one. */
  paid: { today: number; yesterday: number }
  day: number
}

/** One line of a report (0286): a ledger kind, its one word (the server's fallback for an unlisted
 *  kind), and its sum over the span. */
export interface ReportLine {
  kind: string
  word: string
  ducats: number
}

/** One section of the report (0286) — the design's fixed table of kinds (docs/COMMAND_REDESIGN.md §4). */
export interface ReportSection {
  id: 'trade' | 'crew' | 'supplies' | 'repairs' | 'insurance' | 'invest' | 'ships' | 'other'
  ducats: number
  lines: ReportLine[]
}

/** Where the money moved (0286): a port while docked, else a voyage at sea, else Earlier (no point:
 *  the pre-0284 history and the kinds whose event names no fleet). Earlier is always last. */
export type ReportPlace =
  | { kind: 'port'; id: string | null; code: string | null; name: string | null; ducats: number; lines: ReportLine[] }
  | {
      kind: 'voyage'
      id: string
      from: string | null
      to: string | null
      from_name: string | null
      to_name: string | null
      day: number | null
      ducats: number
      lines: ReportLine[]
    }
  | { kind: 'earlier'; ducats: number; lines: ReportLine[] }

/** One bar of the report's day axis (0286, 0317): a real UTC day (`public.real_day`) and its net; Today/Week arrive zero-filled. */
export interface ReportDay {
  day: number
  net: number
}

/** 0316: how a history graph groups its days. Spoken by `HISTORY_PERIODS`, which the page's picker offers. */
export type HistoryPeriod = 'day' | 'week' | 'month'
/** 0316: whose history. `city` is named by port code, `good` by good code, `company` by a merchant company's name; `world` and `me` by nothing. */
export type HistoryWhat = 'world' | 'city' | 'good' | 'company' | 'me'

/** One period of `world.history('world')`. A holder is the period's last day's; a flow its sum, null where 0214's old retention lost it. */
export interface HistoryWorldPoint {
  at: string
  players: number
  merchants: number
  cities: number
  set_aside: number
  minted: number | null
  removed: number | null
  sold: number | null
  bought: number | null
}

/** One period of `world.history('city')`. */
export interface HistoryCityPoint {
  at: string
  purse: number
  income: number | null
  spending: number | null
  profit: number | null
}

/** One period of `world.history('good')`: the mean market price, and units sold and bought. Null: no market that period, or a day 0214's old retention thinned. */
export interface HistoryGoodPoint {
  at: string
  open: number | null
  high: number | null
  low: number | null
  close: number | null
  sold: number | null
  bought: number | null
}

/** One period of `world.history('me' | 'company')`: gold in and gold out. */
export interface HistoryCompanyPoint {
  at: string
  earned: number
  lost: number
}

/** `world.history(what, subject, period)`: the newest 120 periods of one subject, oldest first. */
export interface History<P> {
  what: HistoryWhat
  subject: string | null
  period: HistoryPeriod
  points: P[]
}

/** 0561 `world.report_log(before, limit)`: one trade line of a stop, a line a good. `good` is the served NAME (as a ledger event's). */
export interface ReportLogTrade {
  good: string
  qty: number
  /** total / qty, to the hundredth. */
  each: number
  total: number
  /** A sale's profit: the server's trip_net (0579; the one profit, after its tax, wages and dock fee), else the event's own profit (an event before 0474); null when the event said none. Absent on a buy. */
  profit?: number | null
}

/** Other money of a stop, summed by ledger kind (TAX, PORT_FEE, WAGES, PROVISION, ...); `word` is the server's own word for the kind. */
export interface ReportLogMoney {
  kind: string
  word: string
  ducats: number
}

/** One stop of the voyage log: a fleet's arrival at a harbour (or where she started, before her first voyage), and what was done there. */
export interface ReportLogStop {
  kind: 'arrival' | 'start'
  /** The voyage that brought her; null for a start. */
  voyage: string | null
  fleet_id: string
  fleet: string
  /** Null for an arrival at a point of open sea. */
  port: { code: string; name: string } | null
  from: { code: string; name: string } | null
  departed_at: string | null
  /** When she arrived (a start: when the fleet was made). ISO. */
  at: string
  nm: number | null
  /** The leg's days that were not quiet, by kind (STORM, PIRATES, ...), in the order met. */
  sea: string[]
  bought: ReportLogTrade[]
  sold: ReportLogTrade[]
  money: ReportLogMoney[]
}

/** 0561 `world.report_log(before, limit)`: her fleets' last stops, newest first. `next_before` asks the older page; null when none. */
export interface ReportLog {
  now: string
  limit: number
  stops: ReportLogStop[]
  next_before: string | null
}

/** The report's three spans, in real UTC days (0317). */
export type ReportSpan = 'day' | 'week' | 'all'

/** `world.report(span)` (0286) — the company's whole record by section and point, per read. */
export interface Report {
  span: ReportSpan
  day: number
  total: number
  sections: ReportSection[]
  places: ReportPlace[]
  days: ReportDay[]
}

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE STATS TAB (0214) — the world's figures, written every fifteen minutes by public.tick_stats
// into its own tables and served by six reads. Every number here is a SUM of what an authority
// already said (a purse, a flow, a trade, a recorded price); nothing is decided client-side.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** One money flow's kind, in the player's words: `side` says whether the world printed it
 *  (`minted`), burned it (`removed`) or it changed hands (`moved`). */
export interface StatsFlowLine {
  kind: string
  word: string
  side: 'minted' | 'removed' | 'moved'
  ducats: number
}

export interface StatsHolders {
  players: number
  merchants: number
  cities: number
  /** Request escrow and dividends set aside, not yet collected. */
  set_aside: number
  total: number
}

/** 0311 — what the flow lines cannot say: the money open requests hold now, and the bonus paid to houses in the last 24 h. */
export interface StatsBonus {
  held: number
  paid: number
}

export interface StatsPeriod {
  since: string | null
  minted: number
  removed: number
  moved: number
  sold: number
  bought: number
  units: number
  trades: number
  flows: StatsFlowLine[]
}

export interface StatsWorldPoint {
  at: string
  /** 0246: slots this point folds (1 on the fine tier; up to 4 an hour, 96 a day). */
  n?: number
  players: number
  merchants: number
  cities: number
  set_aside: number
  minted: number
  removed: number
  moved: number
  sold: number
  bought: number
}

/** `world.stats_overview(hours)`. `at` null = the job has not written a row yet. */
export interface StatsOverview {
  /** 0232: the server's now() — the instant every figure is from. */
  at: string | null
  /** 0232: the last count, whose quarter hours the figures add their minutes to; null before the first. */
  counted_at: string | null
  age_seconds: number | null
  slot_seconds: number
  hours: number
  /** 0246: the span asked for, echoed; null = the legacy `hours` window. */
  span?: string | null
  holders: StatsHolders | null
  period: StatsPeriod | null
  day: StatsPeriod | null
  /** 0311 — the world's bonus money; absent before the first count. */
  bonus?: StatsBonus
  series: StatsWorldPoint[]
}

/** One good across every market that sells it (`world.stats_markets`). Mids are null for a good
 *  no city sells; the `_1h/_1d/_7d` mids are null until the record is that old. */
export interface StatsGood {
  code: string
  name: string
  category: string
  mid: number | null
  markets: number
  stock: number
  stock_target: number
  sold: number
  bought: number
  mid_1h: number | null
  mid_1d: number | null
  mid_7d: number | null
  sold_1d: number
  bought_1d: number
  sold_ducats_1d: number
  bought_ducats_1d: number
  /** The newest 24 recorded mids, oldest first. */
  spark: number[]
}

export interface StatsMarkets {
  /** 0232: the server's now() — the instant every figure is from. */
  at: string | null
  /** 0232: the last count, whose quarter hours the figures add their minutes to; null before the first. */
  counted_at: string | null
  age_seconds: number | null
  slot_seconds: number
  goods: StatsGood[]
}

/** A harbour in `world.stats_cities`, served to everyone (0223; the owner: "all the info without
 *  investment"). The figures (`purse` onwards) are absent only before the job's first rollup row. */
export interface StatsCityRow {
  id: string
  code: string
  name: string
  nation: string | null
  purse?: number
  works?: number
  income_1d?: number
  spending_1d?: number
  taxes_1d?: number
  sold_1d?: number
  bought_1d?: number
  /** 0244: the region's code (0003) and the part of the world it lies in (public.region_area). */
  region?: string
  area?: StatsArea | null
  /** 0244: Σ paid in by every investor there. */
  invested?: number
  /** 0244: the caller holds shares there. */
  mine?: boolean
  /** 0244: Σ units in its market as of the last count; null before the first count after 0244. */
  stock?: number | null
}

/** 0244: public.region_area's eight answers. */
export type StatsArea = 'europe' | 'africa' | 'middle_east' | 'india' | 'se_asia' | 'east_asia' | 'americas' | 'oceania'

export interface StatsCities {
  /** 0232: the server's now() — the instant every figure is from. */
  at: string | null
  /** 0232: the last count, whose quarter hours the figures add their minutes to; null before the first. */
  counted_at: string | null
  age_seconds: number | null
  slot_seconds: number
  cities: StatsCityRow[]
}

export interface StatsCityGood {
  code: string
  name: string
  category: string
  mid: number | null
  stock: number | null
  stock_target: number | null
  mid_1d: number | null
  sold_1d: number
  bought_1d: number
  spark: number[]
}

/** `world.stats_city(port)`, served to everyone (0223): `overview` and `detail` are both present once the
 *  job has written the city's first rollup row. */
export interface StatsCity {
  city: { id: string; code: string; name: string; nation: string | null }
  /** 0232: the server's now(). */
  at: string | null
  /** 0232: the last count of this city; null before the first. */
  counted_at: string | null
  age_seconds: number | null
  slot_seconds: number
  span?: string | null
  overview?: {
    purse: number
    works: { kind: string; level: number }[]
    income_1d: number
    spending_1d: number
    taxes_1d: number
    sold_1d: number
    bought_1d: number
    flows_1d: StatsFlowLine[]
    /** 0311 — this city's bonus money. */
    bonus?: StatsBonus
    series: { at: string; n?: number; purse: number; income: number; spending: number }[]
    top_sold: { code: string; name: string; units: number; ducats: number }[]
    top_bought: { code: string; name: string; units: number; ducats: number }[]
  }
  detail?: { goods: StatsCityGood[] }
}

/** `world.stats_city_people(port)` (0305): the hall's people block (TownHallPeople) + rank (1 = most people) of `of` harbours + the kept
 *  day of steps, oldest first. An empty object (no `population`) for a harbour with no population row. */
export type StatsCityPeople = Partial<TownHallPeople> & {
  rank?: number
  of?: number
  series?: { at: string; population: number }[]
}

export interface StatsMerchantHouse {
  name: string
  nation: string | null
  day: number
  laps: number
}

/** 0244: one merchant company as the server packs it: [name, nation, purse, fleets, earned 24 h, laps 24 h]. */
export type StatsMerchantRow = [name: string, nation: string | null, purse: number, fleets: number, day: number, laps: number]

export interface StatsMerchants {
  /** 0232: the server's now() — the instant every figure is from. */
  at: string | null
  /** 0232: the last count, whose quarter hours the figures add their minutes to; null before the first. */
  counted_at: string | null
  age_seconds: number | null
  slot_seconds: number
  houses?: number
  /** 0448: where the fleets are is the COUNT's tally (public.fleet_tally's merchants), the same figures as the Ships face's card. */
  fleets?: number
  ships?: number
  sea?: number
  port?: number
  battle?: number
  laid_up?: number
  wrecked?: number
  ships_by?: Record<StatsFleetState, number>
  purse?: number
  profit_day?: number
  laps_day?: number
  losing_pct?: number
  top?: StatsMerchantHouse[]
  bottom?: StatsMerchantHouse[]
  /** 0244: every merchant company, richest first. */
  list?: StatsMerchantRow[]
  span?: string | null
  series: { at: string; n?: number; profit_day: number; purse: number; sailing: number; laid_up: number; losing_pct: number }[]
}

/** 0448: THE ONE COUNT of a kind of ship (public.fleet_tally), as the Stats count stored it. Every counted fleet is in ONE of the five states:
 *  fleets = sea + port + battle + laid_up + wrecked, always, and ships = the sum of `ships_by`. The five count FLEETS. No face adds them up. */
export interface StatsFleetTally {
  fleets: number
  ships: number
  sea: number
  port: number
  battle: number
  laid_up: number
  wrecked: number
  /** the SHIPS in each state */
  ships_by: Record<StatsFleetState, number>
}

/** 0419: one kind of ship on the Ships face: its tally. */
export type StatsFleetKind = StatsFleetTally

/** 0419: world.stats_fleets — the merchants, the navy, the pirates and the cargo ships, from the newest Stats count (twice an hour), with the
 *  last 24 hours of its windows summed from `day_from`. Before the first count only `at` and `counted_at` (null). */
export interface StatsFleets {
  at: string
  counted_at: string | null
  day_from?: string | null
  merchants?: (StatsFleetKind & { houses: number; profit_day: number | null; laps_day: number | null }) | null
  navy?: StatsFleetKind & { fights_day: number; sunk_day: number; nations: [code: string, fleets: number, ships: number][] }
  pirates?: StatsFleetKind & {
    roster: number
    wrecks_day: number
    reborn_day: number
    plunder_day: number
    raids_paid_day: number
    homes: [code: string, name: string, fleets: number, ships: number][]
  }
  cargo?: StatsFleetKind & { tuns: number; tuns_at_sea: number; funds: number }
  /** 0427: the battles of the last 24 hours: raids pirates opened on merchants, won by the pirates, held by the merchants, the navy came to;
   *  players' attacks; and the navy's fights with pirate ships. Absent before 0427. */
  battles?: { raids_day: number; won_day: number; held_day: number; navy_day: number; attacks_day: number; navy_fights_day: number; fled_day?: number }
}

/** 0431: the three kinds the faces Navy, Pirates and Cargo list (the server's words). */
export type StatsFleetKindId = 'NAVY' | 'PIRATE' | 'CARGO'

/** 0431: a fleet's book over a window, numbers by key (public.fleet_book): upkeep, repairs, refits, fights, won, lost, sunk (pirates she sank),
 *  hull (hull lost), wrecks, stops, fines, prizes, raids, raids_won, raids_lost, loot (ransom + gold), ransom, gold, paid, navy_fights, attacked,
 *  held, loaded, delivered, returned, looted and their `_n` counts. A key that never happened is absent (read it as 0). */
export type StatsFleetFigs = Partial<Record<string, number>>

/** 0448: the one state of a fleet, by the server's one rule (public.fleet_state_of): laid up, else wrecked, else in a battle, else at sea, else
 *  in port. */
export type StatsFleetState = 'sea' | 'port' | 'battle' | 'laid_up' | 'wrecked'

/** 0431: one fleet in a kind's list, as the newest Stats count saw her, with her 7 days. */
export interface StatsFleetListRow {
  id: string
  name: string
  /** a roster pirate's Korean name */
  name_ko?: string
  /** her country's code (the pirates' for a pirate) */
  nation?: string
  /** her home (a pirate, a cargo ship) or station (a navy ship), a port code */
  home?: string
  ships: number
  state: StatsFleetState
  week: StatsFleetFigs
}

/** 0431: world.stats_fleet_list — the face of one kind from the newest Stats count (four an hour). Before the first count only `at`, `kind` and
 *  `counted_at` (null). `since` is the book's first hour inside the 7 days (the book starts with 0431). */
export interface StatsFleetList extends Partial<StatsFleetTally> {
  at: string
  kind: StatsFleetKindId
  counted_at: string | null
  day?: StatsFleetFigs
  week?: StatsFleetFigs
  since?: string | null
  list?: StatsFleetListRow[]
}

/** 0431: one line of a fleet's page (public.fleet_lines), newest first. `kind` says which keys are there. */
export interface StatsFleetLine {
  at: string
  kind: 'FIGHT' | 'STOP' | 'BATTLE' | 'RAID' | 'TAKE' | 'REFIT'
  /** FIGHT, STOP, BATTLE, RAID: the other side's name */
  foe?: string
  /** FIGHT: NAVY or PIRATE (the other side); the navy's country on a pirate's line */
  foe_kind?: string
  nation?: string
  /** her side of it */
  result?: 'WON' | 'LOST' | 'DREW'
  /** FIGHT: she sank the foe; she was wrecked */
  sank?: boolean
  wrecked?: boolean
  hull?: number
  sea?: string
  /** STOP: the fine paid and the prize taken */
  fine?: number
  prize?: number
  outcome?: string
  /** BATTLE, RAID: the battle's kind and her side */
  battle?: string
  side?: string
  how?: string
  /** TAKE: RANSOM or LOOT, how much, from whom */
  amount?: number
  victim?: string
  victim_kind?: string
  /** REFIT: the cost and her home */
  cost?: number
  port?: string
}

/** 0431: one gold row of a cargo ship (public.convoy_cargo), newest first: `from` is where the load was taken on, `after` the seconds since. */
export interface StatsCargoRow {
  at: string
  stage: 'LOADED' | 'DELIVERED' | 'RETURNED' | 'LOOTED'
  port: string
  ducats: number
  from?: string
  after?: number
}

/** 0431: world.stats_fleet — one navy, pirate or cargo ship's Stats page. */
export interface StatsFleetPage {
  at: string
  kind: StatsFleetKindId
  id: string
  name: string
  name_ko?: string
  house?: string
  house_ko?: string
  nation?: string
  home?: string
  mission?: string
  state: StatsFleetState
  /** voyage.where_now: SAILING, DOCKED, ... */
  status?: string
  port?: string
  from?: string
  to?: string
  departed?: string
  eta?: string
  ships: { name: string; class: string; class_code: string; flagship: boolean; hull: number; hull_max: number | null; crew: number }[]
  day: StatsFleetFigs
  week: StatsFleetFigs
  /** her first hour in the book inside the 7 days, and the book's own first (the book starts with 0431) */
  since?: string | null
  book_from?: string | null
  lines: StatsFleetLine[]
  cargo?: { aboard: number; state?: CargoShipState; load: { port: string; ducats: number; at: string } | null; rows: StatsCargoRow[] }
}

/** One money move in `world.money_feed` (0235): one purse's gain or loss. Both ends of a sale are two moves.
 *  Since 0586 a company's rows are the caller's own only; a city's rows are still everyone's. */
export interface MoneyMove {
  /** 'L' + ledger id or 'F' + flow id — unique; the list's dedupe key. */
  key: string
  at: string
  /** The caller's own company's name, or a city's (0586: never another company's). */
  who: string
  holder: 'company' | 'merchant' | 'city'
  /** The caller's own company. */
  own: boolean
  kind: string
  /** The server's word for the kind (stats_flow_words), else the kind itself. */
  word: string
  /** minted / moved / removed (stats_flow_words); null for a kind it does not name. */
  side: 'minted' | 'moved' | 'removed' | null
  /** Signed, on the holder's purse. Never 0. */
  delta: number
}

/** `world.money_feed(after, limit)` (0235, owner row 219): the moves after `after`, newest first. */
export interface MoneyFeed {
  now: string
  moves: MoneyMove[]
}

/** `world.stats_now()` (0224): the live figures this second — money by holder, fleets at sea, and the trades
 *  since the last count. `counted_at` is when the last count folded the journal. `at` is the server's own clock
 *  at the answer (the Stats header prints it). */
export interface StatsNow {
  at: string
  players: number
  merchants: number
  cities: number
  set_aside: number
  total: number
  at_sea: number
  at_sea_merchants: number
  /** 0310: served only while a cargo ship exists. `funds_at_sea` is a part of `set_aside`, not a new sum. */
  cargo_ships?: number
  funds_at_sea?: number
  /** 0331: served only while a navy ship is at work. */
  navy_ships?: number
  /** 0339: served only while a pirate ship is at work. */
  pirate_ships?: number
  since_count: { trades: number; units: number; sold: number; bought: number }
  counted_at: string
  counted_through: string
  drift: Record<string, number>
  /** 0229 (docs/CLOSED_ECONOMY.md §7): the closed economy's watch figures; null before the first count. */
  watch?: StatsWatch | null
  /** 0347: the newest news row's id (null before the first). The News face asks `world.news_feed` when it moves. */
  news_head?: number | null
}

/** A word of a news headline (0347, `world_news.detail.words`): plain text, the two languages, or a proper name the
 *  client localises (`properName(kind, key, name)`). */
export type NewsWord = string | number | { en: string; ko: string } | { kind: 'port' | 'nation' | 'good'; key: string; name: string }

/** One news item (0347, `public.news_item`): its kind's two headline templates (`{name}` filled from `detail.words`),
 *  importance 3 headline · 2 notable · 1 local, and the widest place it shows. */
export interface NewsItem {
  id: number
  at: string
  kind: string
  importance: number
  scope: 'world' | 'power' | 'port' | 'good' | 'company'
  port_id: string | null
  good_id: string | null
  company_id: string | null
  power: string | null
  en: string
  ko: string
  detail: { words?: Record<string, NewsWord>; before?: NewsWord; after?: NewsWord; [key: string]: unknown }
}

/** `world.news_feed(filter, after, before, limit)` (0347): newest first, at most 50; `head` is the newest id of all. */
export interface NewsFeed {
  filter: NewsFilter
  items: NewsItem[]
  head: number | null
}
export type NewsFilter = 'world' | 'cities'

/** `world.news_marks(chart, port, good, from, to)` (0347): the news a chart is about inside its window, newest first. */
export interface NewsMarks {
  chart: NewsChart
  items: NewsItem[]
}
export type NewsChart = 'price' | 'city' | 'world' | 'merchants'

/** `world.stats_now().watch` (0229): the newest count's watch figures, its new money, and the world total's
 *  move over 24 h. The count's own figures are absent on a count made before 0229. */
export interface StatsWatch {
  at: string
  new_slot: number
  new_day: number
  total_day_ago: number | null
  day_ago_at: string | null
  total_delta_day: number | null
  under_reserve?: number
  under_thin?: number
  thin?: number
  broke?: number
  gifts?: number
  gifts_ducats?: number
  /** A fraction (0.026 = 2.6 %); null when no price stepped in the hour. */
  swing_p50?: number | null
  swing_p90?: number | null
  swing_steps?: number
}

/** `world.stats_me()`: your week and the leaderboard — rank and name only, never a purse. */
export interface StatsMe {
  best_trades: { at: string; good: string; qty: number; total: number; profit: number; fleet: string }[]
  trades_7d: number
  sold_7d: number
  bought_7d: number
  leaderboard: {
    players: number
    you: number | null
    board: { rank: number; name: string; nation: string | null; is_you: boolean }[]
  }
}

/** 0325: one cut of points into a level (`public.level_line`): where this level began and where the next does (null at the cap). */
export interface LevelCut {
  points: number
  level: number
  from: number
  next_at: number | null
}

/** 0411: one thing that raises a level, as `public.level_activity_terms` reads it: `xp` experience for every `per` units of `unit`.
 *  `most`: at most this much a grant. `once`: paid once ever for its thing. `at_gain`: only when it made a gain.
 *  `voyage_nm`: only on a voyage of at least this many miles into a port. `word` is the server's English sentence. */
export interface LevelActivity {
  code: string
  word: string
  unit: 'each' | 'ducats' | 'nm' | 'day'
  xp: number
  per: number
  most: number | null
  once: boolean
  at_gain: boolean
  voyage_nm: number | null
}

/** 0411: what a level gives, read from the rule that applies it (`public.level_benefits`). `level` null = every level.
 *  gift: `n` x the level in Reputation. captain_cap: her captains' level in this track may rise to hers. promote: a captain's
 *  promotion to `grade` asks this level. fleet: one more fleet. title: the title `name`, held with `with` at the same level; `opens` the seas it opens.
 *  perk (0417, `public.level_perks`): at this level the benefit `perk` grows by `amount`; `total` is what it is worth from this level on
 *  (`unit` pct_less / pct_more: per cent; count: a whole number). `word` is the server's English sentence. */
export type LevelBenefit =
  | { level: null; kind: 'gift'; n: number }
  | { level: null; kind: 'captain_cap' }
  | { level: number; kind: 'promote'; grade: string }
  | { level: number; kind: 'fleet' }
  | { level: number; kind: 'title'; name: string; with: string; opens: string[] }
  | { level: number; kind: 'perk'; perk: string; unit: 'pct_less' | 'pct_more' | 'count'; word: string; amount: number; total: number }

/** 0411: one level of the company on the Levels page. `kept` record: counted by `public.player_progress` from her whole record
 *  (Trading, Exploration, Combat: no grant rows, `today`, `cap` and `recent` are null). `kept` book: granted by doing
 *  (`public.level_grant`), at most `cap` a day. `counted` false: nothing raises it now (combat while it is not playable; the switch off). */
export interface LevelSkill extends LevelCut {
  code: string
  word: string
  kept: 'record' | 'book'
  counted: boolean
  today: number | null
  cap: number | null
  activities: LevelActivity[]
  benefits: LevelBenefit[]
  recent: Array<{ activity: string; xp: number; at: string }> | null
  /** 0455: sea (the sea game's levels) or land (a land skill, served only while the land is lit). Absent before 0455. */
  side?: 'sea' | 'land'
  /** 0455: this skill's top level (20 on the short curve, 100 on the long). Absent before 0455: the card's `top`. */
  top?: number
  /** 0455: the Reputation gift is paid every this many levels (1 at sea, 5 on land), n x level / gift_every. */
  gift_every?: number
  /** 0455: a long skill's own experience table, `curve[L - 1]` where level L begins; null for a short skill (the card's `curve`). */
  curve?: number[] | null
}

/** 0411: `public.level_skills_card`. `curve[L - 1]` is the experience at which level L begins, up to `top`. */
export interface LevelSkillsCard {
  on: boolean
  top: number
  curve: number[]
  skills: LevelSkill[]
}

/** 0325: `world.levels()`. `bite` is levels_bite: false means a hull's or a captain's level changes no stat, slot or bonus yet. */
export type LevelsView =
  | { company: false }
  | {
      company: true
      bite: boolean
      /** 0411: every level of the company, raised by doing: the page's tiles, the experience table, activities and benefits. */
      level_skills: LevelSkillsCard
      tracks: {
        trading: LevelCut & { turnover: number }
        exploration: LevelCut & { ports_reached: number; nm_sailed: number }
        combat: LevelCut & { playable: boolean }
      }
      skills: { seamanship: { level: number; max: number } }
      /** `next.opens`: the sea zones that ask that title; `seas_bite` is sea_conditions_bite: false means no zone asks it yet. */
      title: { level: number; name: string | null; max: number; next: { level: number; name: string; opens: string[] } | null; seas_bite: boolean }
      /** The room as it stands now (`public.earned_caps`); `counted` is fleet_room_bite. */
      room: { fleet_max: number; fleet_ship_max: number; earned: boolean; fleets: number; counted: boolean }
      ships: Array<LevelCut & { id: string; name: string; class: string; fleet: string; flagship: boolean; in_force: number }>
      /** Only while regard_enabled; null while it is dark. */
      regard: Array<{ code: string; name: string; flag: string; score: number; band: RegardBand }> | null
    }

/** 0346 (owner row 209, docs/ROUTE_BUILDER.md B1) — one leg asked of `world.route_legs`: harbour codes (from null when she
 *  starts at sea) and the course the one course author proposed (null: the server measures the sailed miles). */
export interface RouteLegAsk {
  from: string | null
  to: string
  course: [number, number][] | null
  /** 0606 — the tons of goods her plan carries on this leg. Asked with it, a leg that leaves a harbour answers the `days` it will
   *  take at that load (the speed rule is the server's alone); absent: her speed as she is now. */
  load?: number
}

/** 0346 — one leg as the server judged it. `shut` is `voyage.leg_refusal` (the one leg judge), null when open; `via` the
 *  harbours between, served only for a leg shut by its length or its stores. The client prints these; it never compares them. */
export interface RouteLeg {
  from: string | null
  to: string
  nm: number | null
  days: number | null
  /** 0606 — the real seconds a call at this leg's harbour takes before she can sail on (0 while the economy is open). Absent
   *  before 0606 is deployed. */
  stop_s?: number
  supplies: { days: number; cost: number; fits: boolean } | null
  shut: ServedRefusal | null
  via: string[] | null
  /** 0396 — lit only, for a leg shut by its length or its stores with no harbours between: the sea on the direct
   *  course that refuses her (`public.sea_gate`), or null when no sea does. Null in every other case and while the
   *  conditions are dark. Absent before 0396 is deployed. */
  sea?: ServedRefusal | null
}

/** 0346 — `world.route_legs`: the legs in the order asked. null when the fleet is not yours. */
export interface RouteLegs {
  legs: RouteLeg[]
}

/** 0360 (owner, 2026-11-13) — one leg of `world.trip_cost`: the days it sails, what its supplies cost when she gets to it
 *  (her casks walked along the trip), the dock fee of the harbour it ends at, and the real seconds she lies there before
 *  the next leg leaves (0 on the last). */
export interface TripCostLeg {
  from: string | null
  to: string
  nm: number | null
  days: number | null
  supplies: number | null
  dock_fee: number | null
  stop_seconds: number
}

/** 0360 — `world.trip_cost`: what a trip of SAILs takes and costs, every figure the server's. `days` is the whole trip in
 *  voyage-days: the sailing (`sail_days`) and the calls on the way (`stop_seconds`, real seconds). `total` is
 *  supplies + wages + dock fees. A figure is null when a leg could not be measured. null when the fleet is not yours. */
export interface TripCost {
  legs: TripCostLeg[]
  sail_days: number | null
  stop_seconds: number
  days: number | null
  supplies: number | null
  wages: number | null
  dock_fee: number | null
  total: number | null
}

/** 0353 (docs/COMBAT_LOG.md 1.1): how a raid ended, as its log says it. */
export type FightEnd =
  | 'STOOD' | 'SLIP' | 'BROKE' | 'THREW' | 'TERMS' | 'TAKEN' | 'GAVE' | 'FLED' | 'PAID'
  // 0357: a battle she started, from her deck (public.battle_log): no fight, the other got away, she broke off under
  // fire, thrown back at the boarding, the other paid, boarded. OPEN is a battle still being fought: no ending yet.
  | 'A_NONE' | 'A_LOST' | 'A_BROKE' | 'A_THROWN' | 'A_TERMS' | 'A_TOOK' | 'OPEN'
/** 0353: a fleet's standing order when raiders close. FIGHT is no row on the server. */
export type RaidOrderWord = 'FIGHT' | 'FLEE' | 'PAY'

/** 0353: one side's guns in one round of a log: how many hulls could fire, shots, hits, hull points dealt. */
export interface FightVolley {
  can: number
  fired: number
  hits: number
  dealt: number
}

/** 0353: one round of a raid's log. `hull` and `foeHull` are the hull LEFT after the round; `slip` the chance she
 *  rolled to get away, only on a round she ran. */
export interface FightRound {
  round: number
  range: 'L' | 'M' | 'C'
  you: FightVolley
  them: FightVolley
  hull: number
  foeHull: number
  /** Her ships struck this round: [ship index from 1, percent of her size]. */
  struck: [number, number][]
  slip: number | null
}

/** 0353: A RAID'S LOG (`voyage.raid_extras`, shape v 1), read by `parseFightLog` (src/live/fightLines.ts): the
 *  engine's own numbers. Kept for a company's raid only, in the day's payload and in the VOYAGE_REPORT's fight entry. */
export interface FightLog {
  order: RaidOrderWord
  /** A Pay that was refused before the fight, and why. */
  noPay: 'EMPTY' | 'NO_PAYEE' | null
  first: 'YOU' | 'THEY' | 'BOTH'
  /** 0357: the log of a battle SHE started, from her deck (`atk` on the server). False: a raid on her. */
  attacker: boolean
  foe: { name: string; ships: number; crew: number; hull: number; ship: string | null }
  you: { name: string; hull: number; full: number; crew: number }[]
  rounds: FightRound[]
  end: FightEnd
  board: { crew: number; foeCrew: number; ratio: number } | null
  after: { name: string; hull: number }[]
  /** 0367: an armada's raid: her fleets on this side, in the order of `you` (each takes the next `ships` rows of it). Null for a fleet that fought alone. */
  fleets: { name: string; ships: number }[] | null
}

/** 0353: what a raid day cost, beside its log in the report: the hands before and lost, the units carried off, the ransom paid. */
export interface FightLoss {
  crewBefore: number | null
  crew: number | null
  cargo: Record<string, number>
  ransom: number
}

/** 0353 `world.raid_read(fleet)`: the read beside the order's picker. `on` false (the switch is off, or the fleet is
 *  not the caller's): nothing else is served and no picker is drawn. A read of the sides, never a forecast. */
export interface RaidRead {
  on: boolean
  order?: RaidOrderWord
  /** Whether any hull of hers can fire. */
  guns?: boolean
  slip?: 'poor' | 'fair' | 'good'
  /** What Pay would cost now; 0 is nothing aboard. */
  pay?: number
  /** One row a danger level on the sea now: the raiders' word against her. */
  foes?: { danger: number; word: AttackWord }[]
}

/** 0357: her stance in a battle fought round by round. PAY is for a side set upon only. */
export type BattleStanceWord = 'FIGHT' | 'FLEE' | 'PAY'

/** 0357 `world.battle(fleet)`: the read the battle card polls: her fleet's latest battle fought round by round.
 *  `on` false (no such battle, or not her fleet): nothing else is served and no card is drawn. `log` is the fight so
 *  far from her deck, in a raid log's shape (v 1); while FIGHTING it has no ending. */
export interface BattleRead {
  on: boolean
  battle?: string
  status?: 'FIGHTING' | 'RESOLVED' | 'BROKEN_OFF'
  side?: 'ATTACKER' | 'DEFENDER'
  foe?: string | null
  word?: AttackWord | null
  started_at?: string
  resolves_at?: string
  /** The server's clock at the read: the countdown is drawn against it, never against the device's. */
  now?: string
  round_seconds?: number
  rounds?: number
  rounds_done?: number
  /** When the next round, or the boarding, is due. Null once closed. */
  next_at?: string | null
  /** LONG, MEDIUM or CLOSE; null at the boarding. */
  next_range?: string | null
  stance?: BattleStanceWord
  may?: BattleStanceWord[]
  log?: unknown
  outcome?: string | null
  loot?: number
  crew_lost?: number
  navy?: string | null
  /** 0395: an armada's battle (the side that attacked): her name, the fleet that attacked (`lead`), her fleets in the
   *  sheet's order and, once closed, each fleet's share. `stance` is then the side's: one press acts for all of them.
   *  Absent for a fleet that fights alone. */
  armada?: string | null
  lead?: string
  fleets?: BattleFleet[]
  shares?: BattleShare[]
  /** 0364 `world.fight(battle)`: true on a watcher's read. It has no stance, word, loot, hands or navy line; the log is
   *  from the deck of the side that attacked, and `you` names that side. */
  watch?: boolean
  you?: string | null
  /** 0364: the caller's own fleet in this battle, or null. */
  mine?: string | null
}

/** 0395: one fleet of an armada in her battle. */
export interface BattleFleet {
  id: string
  name: string
  ships: number
  lead: boolean
}

/** 0395: one fleet's share of an armada's battle: the gold counted to her (by the guns she brought; the purse is the
 *  company's one), the hands and the hull her own ships lost. */
export interface BattleShare {
  fleet: string
  name: string
  loot: number
  crew_lost: number
  hull_lost: number
}

/** 0364: one fleet of a battle on the map's read. `at` is [lat, lon], served while the battle is fought and she is there. */
export interface FightSide {
  fleet: string
  name: string
  side: 'ATTACKER' | 'DEFENDER'
  /** 0395: ARMADA is a fleet of the attacker's armada: she joined at the open and is there. */
  how: 'OPENED' | 'ESCORT' | 'CALLED' | 'ARMADA'
  kind: 'COMPANY' | 'MERCHANT' | 'CARGO_SHIP' | 'NAVY' | 'PIRATE'
  company: string | null
  nation: string | null
  ships: number
  /** 0450: her fleet's best hull level (public.ship_level). Absent from a server before 0450. */
  lv?: number
  here: boolean
  at?: [number, number]
}

/** 0364: one fight as the map draws it. `kind` BATTLE (public.fight_card: a timed battle, `fleets` and `ships` count the
 *  sides that are there), RAID (the caller's OWN raid day, just settled: served with its `log` and `loss`) or NAVY (a navy
 *  ship against a pirate ship, just fought: served with its `log`, cut to nine keys). Absent `kind` is a battle. */
export interface FightCard {
  id: string
  kind?: 'BATTLE' | 'RAID' | 'NAVY'
  /** What the ring is sized by: a battle's fleets that are there; a raid's fleet and its raiders' ships; a navy fight's ships. */
  size?: number
  status: 'FIGHTING' | 'RESOLVED' | 'BROKEN_OFF'
  lat: number
  lon: number
  started_at: string
  resolves_at: string
  /** RAID and NAVY: when the server stops serving it. */
  until?: string
  round_seconds?: number
  rounds?: number
  rounds_done: number
  /** RAID and NAVY: the whole log (shape v 1), read by `parseFightLog`. */
  log?: unknown
  /** RAID: what the day cost her, read by `parseFightLoss`. */
  loss?: unknown
  next_at: string | null
  fleets: number
  ships: number
  mine: string | null
  sides: FightSide[]
  /** How it ended, from the deck of the side that attacked; absent while it is fought. */
  end?: string | null
  /** 0435: the join circle's radius in nautical miles (centre: lat, lon). */
  reach_nm?: number
  /** 0435: a battle fought tick by tick (world.battle_ticks serves its timeline). */
  ticks?: boolean
}

/** 0364 `world.fights()`: the read the map polls. `on` false: attacks are dark and nothing is served. */
export interface FightsRead {
  on: boolean
  now?: string
  keep_seconds?: number
  /** How long a raid's or a navy fight's ring stays, in seconds (300). */
  raid_seconds?: number
  fights: FightCard[]
}

/** 0357 `cmd.battle_stance`: the stance kept, the round it takes hold from, and when that round is due. */
export interface BattleStanceReceipt {
  stance: BattleStanceWord
  round_next: number
  next_at: string
}


// ═══════════════════════════════════════════════════════════════════════════════════════════════
// 0435: A BATTLE FOUGHT TICK BY TICK (docs/design/tick-combat.md section 9: THE CONTRACT)
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** An ability's code (tick_abilities). */
export type TickAbilityCode = 'BS' | 'CH' | 'RK' | 'GR' | 'BR' | 'PT' | 'RN' | 'PY'

/** One ability's figures as the server serves them (`ab`). Ticks are `ms` long. */
export interface TickAbility {
  kind: 'basic' | 'threshold' | 'ultimate' | 'defence' | 'flee' | 'pay'
  cd?: number
  gain?: number
  cost?: number
  mult?: number
  acc?: number
  slow?: number
  crew?: number
  for?: number
  cut?: number
  mend?: number
}

/** One ship of a side: name, fleet name, hull at the start, max hull, tier, reload ticks, the tick she comes up, has guns. */
export interface TickShip {
  n: string
  fl: string | null
  h: number
  m: number
  t: number
  r: number
  f: number
  g: boolean
  /** 0450: her level (public.ship_level, frozen at the open). Absent before 0450. */
  lv?: number
}

/** 0450: one hull of the battle sheet as it was frozen (`world.battle_ticks().ships.a|b[i]`, the timeline's order): what
 *  the fight fights with (voyage.fleet_hulls) and her card (public.battle_hull_card). A battle opened before 0450 has no
 *  card: every field of it is optional, and the screen draws what there is. */
export interface BattleShipCard {
  name: string
  tier?: number
  /** her hull at the open, and her size */
  hull?: number
  maxd?: number
  crew?: number
  attack?: number
  accuracy?: number
  reach?: number
  armour?: number
  sighting?: number
  gunner?: string | null
  boarder?: string | null
  /** the tick she comes up (a ship called or joining) */
  from?: number
  lv?: number
  /** her class's name and its guns */
  cls?: string
  guns?: number
  /** the crew her class needs, and what she may carry */
  crew_need?: number
  crew_max?: number
  speed?: number
  handling?: number
  /** everything fitted: name, slot, wear (only when worn) */
  fit?: { n: string; s: string; w?: number }[]
  /** her captains: name and combat level */
  caps?: { n: string; lv: number }[]
  /** 0453: the Evasion level she sails with (her company's; a ship of the world: her hull's level), and what it is worth in a chase, per cent */
  ev?: number
  run?: number
}

/** An event: `[t, side, kind, ...]` (side 0 = a = DEFENDER side, 1 = b = ATTACKER side, -1 = neither). See section 9.3:
 *  shots `[t, s, 'A'|'BS'|'CH'|'RK'|'GR', i, j, dmg (0 = miss), crit 0|1, left]`; `[t, s, 'U', code, fury]`; `[t, s, 'P', i, amount, hull]`;
 *  `[t, s, 'X', chance_pct, away 0|1]`; `[t, s, 'J', i]`; `[t, s, 'S', i]`; `[t, 1, 'K']`; `[0, 0, 'L']`; `[0, 1, 'O']`;
 *  `[t, -1, 'B', ratio, surrender]`; `[t, -1, 'E', outcome]`. */
export type TickEvent = [number, number, string, ...(string | number | boolean)[]]

/** The timeline, version 1 (`battles.ticks`). */
export interface TickTimeline {
  v: 1
  ms: number
  w: number
  n: number
  first: 'A' | 'B' | 'BOTH'
  gcd: number
  k: number
  ranges: [string, number][]
  ab: Partial<Record<TickAbilityCode, TickAbility>>
  a: TickShip[]
  b: TickShip[]
  ai: { a: 'FIGHT' | 'FLEE' | 'PAY'; b: 'FIGHT' | 'FLEE' }
  e: TickEvent[]
  out: 'EVADED' | 'DRIVEN_OFF' | 'RANSOM' | 'PLUNDERED'
  /** The result in fight_sides' shape (rounds = the windows): read by parseFightLog through the server's log, never re-derived. */
  r: unknown
  /** 0450: the chance a run of each side would slip away, `[tick, per cent]` at each tick it changes (the server's own
   *  figure: level, her hull and crew, her failed attempts are in it). Absent before 0450. */
  rc?: { a: [number, number][]; b: [number, number][] }
}

export interface TickSide {
  fleet: string
  name: string
  side: 'ATTACKER' | 'DEFENDER'
  how: 'OPENED' | 'ESCORT' | 'CALLED' | 'ARMADA' | 'JOINED'
  kind: string
  nation: string | null
  company: string | null
  mine: boolean
}

/** `world.battle_ticks(p_battle)`: the battle screen's read. */
export interface BattleTicksRead {
  on: boolean
  battle?: string
  kind?: 'RAID' | 'ATTACK'
  status?: 'FIGHTING' | 'RESOLVED' | 'BROKEN_OFF'
  started_at?: string
  resolves_at?: string
  /** The server's clock: the tick now is floor((now - started_at) / ms). */
  now?: string
  /** Null: an old round-by-round battle; draw it with the round view. */
  ticks?: TickTimeline | null
  site?: { lat: number; lon: number }
  reach_nm?: number
  sides?: TickSide[]
  /** 0450: every hull of the sheet, side a (the DEFENDER side) and side b, in the timeline's order. Absent before 0450. */
  ships?: { a: BattleShipCard[]; b: BattleShipCard[] }
  mine?: string | null
  /** Null while it is fought. taken / loot / crew_lost are served to her own battle, or to everyone when no player's fleet is in it. */
  result?: {
    outcome: string
    fled: boolean
    b_fled: boolean
    paid: boolean
    taken: number | null
    loot: number | null
    crew_lost: number | null
    navy: string | null
  } | null
}

/** `cmd.battle_end(p_battle)`: the battle closes if its end has come. */
export interface BattleEndReceipt {
  ok: true
  status: 'FIGHTING' | 'RESOLVED' | 'BROKEN_OFF'
  resolves_at: string
}

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// 0455 — THE LAND (docs/design/land-2026-11.md; `world.land(skill)` and the four land doors)
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** A refusal value as the server builds it (`cmd.refusal`): the code, the sentence, and have / need when it is arithmetic. */
export interface ServedLandRefusal {
  code: string
  sentence: string
  figures?: { have: number; need: number; unit: string }
}

/** Where the party is, from `public.land_progress` at the read's instant. `turns` are turns home since the job's clock began;
 *  `new` those not yet booked (what Collect will bring); `in_packs` what it carries now. */
export interface LandProgress {
  state: 'home' | 'out' | 'returning'
  phase: 'home' | 'out' | 'march' | 'digging' | 'back' | 'in' | 'returning'
  turns: number
  new: number
  in_packs: number
  waiting: number
  trip?: number
  u?: number
  trips?: number
  next_home_at?: string | null
  home_at?: string
  stopped?: boolean
  stop_at?: string
  /** 0458: Repeat off, its last trip is home: the party is home and the next press ends the job. */
  done?: boolean
}

/** The terms a job was sent on (`public.land_terms`, frozen at Send): seconds a turn, the march, the passage each way, the packs,
 *  experience a turn, the chance of a second unit (per cent), the trip, and once called home when it is home and what it carries. */
export interface LandTerms {
  action: string
  skill: string
  level: number
  a: number
  m: number
  s: number
  p: number
  xp: number
  crowd: number
  trip: number
  home: boolean
  via: string | null
  nm: number | null
  tool: number
  sent: number
  home_at?: string
  carry?: number
  /** 0458: the rare finds frozen at Send (those of the land worked). */
  finds?: LandFind[]
  /** 0458: Repeat off: the trip after which the party comes home. 0461: a make job: the units it was sent for. */
  last?: number
  /** 0461: a make job: what it took a unit (good code -> qty and the cost it was taken at), and the cost a made unit is booked at. */
  take?: Record<string, { qty: number; basis: number | null }>
  basis?: number | null
}

/** 0461: a make job as `public.land_terms` judges it now: what one unit uses (have: in the home Storage) and how many it can make. */
export interface LandMake {
  can: number
  inputs: Array<{ code: string; qty: number; have: number }>
}

/** 0458: a rare find of a job: the good, one turn in how many. */
export interface LandFind {
  code: string
  one_in: number
}

/** One job of a skill for this company, as `public.land_terms` judges it now. */
export interface LandJob {
  code: string
  good: string
  level: number
  open: boolean
  short: ServedLandRefusal | null
  home: boolean
  region: string | null
  via: string | null
  nm: number | null
  s: number
  a: number
  m: number
  p: number
  xp: number
  crowd: number
  trip: number
  over_cap: boolean
  sold_at: string[]
  /** 0458: the rare finds of the land this job would be worked on (none where no gem lies). */
  finds: LandFind[]
  /** 0461: gather (on the land) or make (at home, from the home Storage); a make job's inputs and how many it can make. */
  kind: 'gather' | 'make'
  make: LandMake | null
}

export interface LandTool {
  code: string
  tool: string
  speed_pct: number
  price: number
  owned: boolean
}

/** 0455: `world.land(skill)`, the Land tab's one read. Dark: `{enabled: false}` and nothing else. */
export type LandView =
  | { enabled: false }
  | { enabled: true; company: false }
  | {
      enabled: true
      company: true
      /** 0461: the land skills open now (each behind land_enabled and its own switch): the Land tab's faces. */
      skills: string[]
      now: string
      purse: number
      home: { port: string; name: string; region: string }
      away_hours: number
      regions: Record<string, string>
      party: {
        action: string | null
        good: string | null
        region: string | null
        terms: LandTerms | null
        started_at: string | null
        progress: LandProgress
        waiting: number
        waiting_good: string | null
        xp_due: number
        tools: string[]
        /** 0458: mules bought, Repeat, and rare finds waiting for room (good code -> units). */
        mules: number
        repeat: boolean
        found_waiting: Record<string, number>
      }
      /** 0458: what a trip carries now, and the next mule (null: it has them all). */
      packs: { now: number; next: { packs: number; price: number } | null }
      skill: LevelCut & { code: string; top: number }
      jobs: LandJob[]
      stored: Record<string, number>
      tools: LandTool[]
      site: { region: string | null; parties: Array<{ company: string; from: string; mine: boolean; phase: LandProgress['phase'] }> }
    }

/** 0455: a land door's answer. Send: the trip and when it is home; Collect: what was booked; Call home: when it is home; a tool: its price. */
export interface LandDone {
  ok: true
  action?: string
  trip?: number
  home_at?: string
  carry?: number
  turns?: number
  units?: number
  waiting?: number
  xp?: number
  good?: string | null
  tool?: string
  price?: number
  purse?: number
  /** 0458: Collect: the rare finds booked or kept by this press (good code -> units); a mule: mules and packs; Repeat. */
  found?: Record<string, number>
  found_waiting?: Record<string, number>
  /** 0461: a make job that ended gave back the inputs of the units it did not make (good code -> units). */
  given_back?: Record<string, number>
  mules?: number
  packs?: number
  repeat?: boolean
}

/** 0566 (owner row 406, Leg 4) — one of the three fixes `cmd.make_ready` runs, in the order it runs them. */
export type ReadyFix = 'crew' | 'supplies' | 'repair'

/** 0566 — one line of `cmd.make_ready`'s answer: a fix that was due for one fleet. `ok`: it went through (or, on a dry run, would),
 *  with the verb's own `cost` and figures (`hired` hands; `endurance_days` after the casks are full; `sim_hours` in the yard).
 *  Not `ok`: `refusal` says why (the purse, no yard, no hands to be had), read by the one refusal reader. A fix not due is no line. */
export interface ReadyLine {
  fleet_id: string
  fleet: string
  fix: ReadyFix
  ok: boolean
  cost: number | null
  refusal: import('./result').Refusal | null
  hired?: number
  endurance_days?: number
  sim_hours?: number
  /** 0609, a supplies line: the days of stores asked (world_config make_ready_days) and the tons they take of her hold (0 where stores
   *  have their own space). Absent before 0609 (the fix filled her to the full mark). */
  days?: number
  hold_t?: number
}

/** `cmd.land_stores` (0612): one line a fleet of hers in port whose stores over the days she keeps take a twentieth of her hold or
 *  more. `days`: the days she holds now; `keep`: the days she keeps (world_config make_ready_days, never under her Repeat's longest
 *  leg); `tons`: what goes ashore; `hold`: her hold. A dry run answers the same lines and moves nothing. No coin is paid. */
export interface LandStoresLine {
  fleet_id: string
  fleet: string
  days: number
  keep: number
  tons: number
  hold: number
  water_t: number
  food_t: number
}
export interface LandStores {
  ok: true
  dry: boolean
  keep_days: number
  lines: LandStoresLine[]
}

/** `world.away_done(since, until)` (0609): each of her fleets with coin moved in the window, by their founding: the sales she landed
 *  (`runs`) and the coin her ledger rows came to (`earned`); `coin`: the same sum over every row of hers. */
export interface AwayDone {
  since: string
  until: string
  coin: number
  fleets: { fleet: string; fleet_name: string; runs: number; earned: number }[]
}

/** `cmd.move_stored` (0609): a STORE or TAKE run at once: the verb's own answer, and her fleet's version after it. */
export interface MoveStored {
  ok: true
  verb: 'STORE' | 'TAKE'
  result: Record<string, unknown>
  queue: QueuedOrder[]
  version: number
}

/** 0566 — `cmd.make_ready`'s answer: the bill (`dry`) or what was paid. `fleets`: how many of her fleets in port it looked at;
 *  `total`: the sum of the `ok` lines' costs; `purse`: before, and after those lines. */
export interface MakeReady {
  dry: boolean
  fleets: number
  lines: ReadyLine[]
  total: number
  purse: { before: number; after: number }
}
