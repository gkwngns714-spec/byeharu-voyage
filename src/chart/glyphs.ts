// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THREE GLYPHS AND NO MORE — DESIGN §E.5, as numbers.
//
//   1. THE PORT      a triangle. Two weights, never two shapes: QUIET for a port no fleet of yours
//                    is using, LOUD (larger, filled, brass, labelled) for one that is. §E.5: "▲ a
//                    port, ▲ filled + label a fleet at anchor" — so a fleet at anchor IS the loud
//                    port plus its name, not a fourth thing drawn on top of a third. Both weights
//                    are ranked by `size_tier` on TWO channels — how big the mark is
//                    (`portMarkScale`) and how firm its line is (`portStrokeWidth`) — so Lisboa and
//                    a Curaçao roadstead read as the same shape at different ranks instead of as
//                    two identical dots. One column, two channels, no second idea of importance.
//   2. THE FLEET     a dot on the dotted track, for a fleet at sea.
//   3. THE DESTINATION  a ring around the port a fleet is bound for.
//
// Nothing else goes on this chart. No rival PLAYER (NPC ships are drawn, and may be attacked: docs/DESIGN.md J.3), no hazard zone, no wind arrow, no grid, no compass
// rose, no scale bar with tick marks — every one of those is a thing to explain, and §E.5 asks for
// a chart you understand without being told.
//
// 0076 ADDED A FOURTH MARK, and it is written here rather than left to be discovered: THE
// ROADSTEAD, the one point of open water a port is reached from (OWNER_REQUESTS row 72, "create a
// point there"). It earns its place on the sheet under the same test the three above pass — it is
// a thing you understand without being told, because it is drawn at the far end of a dotted line
// out of the harbour it belongs to, and because after 0076 the track of a real voyage STARTS and
// ENDS there. A chart that showed a ship leaving from a point it never marked would be the thing
// needing explanation. It is FURNITURE, not a glyph in §E.5's sense: faint ink like the coastline,
// never brass, and it says nothing about whether a fleet of yours is anywhere near it.
//
// ── 2026-09-13, OWNER ROW 90: "map should be much more graphic... it is too blank" ─────────────
// The three-glyph austerity above was measured out of the game the way §E.5's "no fill" was: the
// audit in docs/MAP_ATMOSPHERE.md counted THREE fills on the whole opening frame. So the sheet
// became a PICTURE, and this file stays the one authority for every mark on it:
//   · THE FLEET AT SEA IS A SHIP — `shipPath`, a hull pointing along her course heading. The dot
//     is gone; `shipHalfLength` replaces `fleetDotRadius` as the fleet mark's size (one name, one
//     number — tests/chart.ink.spec.ts moved its pin deliberately).
//   · THE COURSE ENDS IN AN ARROWHEAD — `arrowPath`, at the far end of the water ahead.
//   · A GREAT HARBOUR WEARS A RING — `greatPortRingRadius`, round a tier-`GREAT_PORT_TIER` mark, so
//     the hierarchy is SEEN at the opening frame and not only measured.
//   · THE COAST'S WEIGHT SCALES WITH ZOOM — `coastStrokeWidth(spanX)`: a hairline over the globe,
//     a firm line at a harbour approach. The COLOURS do not move (the ink spec pins them).
//   · THE SHALLOWS, THE RELIEF, THE GRATICULE AND THE SEA NAMES are furniture like the roadstead:
//     their pixel sizes are here (`shallowHaloPx`, `reliefPx`, `graticuleStroke`, `seaNameSize`,
//     `oceanNameSize`, `seaNameSpacingEm`), their inks are tokens in src/index.css, and the
//     decision of WHERE they go is data (./seaNames.ts, ./labels.ts).
// Nothing here decides; every number is a size, and every position is the server's.
//
// ── 2026-10-11, OWNER ROW 120: "the ships, higher ships will have different graphics, such as in
//    size, two ships grouping, different graphics completely etc." ───────────────────────────────
// The fleet mark stopped being ONE hull at ONE size. `hullPath` draws the three hulls this world
// sails as three silhouettes, `GLYPH.hullHalfLength` sizes them off their burthen, and `hullGroup`
// draws a fleet of several AS several. Two channels, kept apart, neither needing a legend — see
// the block above `hullHalfLengthOf` for the whole of it, including the one zoom at which a group
// collapses back to her flagship. `shipPath` and `shipHalfLength` did not move: they are the hull
// with no class named, which is what every merchant is until `world.sea_traffic` serves one.
//
// SIZES ARE IN CSS PIXELS AND STAY THERE. The layers multiply each by `unitsPerPx`, so a glyph is
// the same size on screen at every zoom — the paper scales, the marks on it do not. The floor is
// legibility on a 390 px phone, which is what these numbers were chosen against:
//   · loud port  10 px across, 9 px tall            · a hull 5.7–10.7 px bow to stern (halved
//                                                     2026-10-14 at the owner's word), in an 8 px halo
//   · quiet port 7.2 px across                      · labels 13 px mono (10.5 until 2026-11-15)
//     (both are the TIER-3 size; `portMarkScale` runs them from 0.60× to 1.40× — 4.3 px to 10.1 px
//      across for a quiet mark — and `portStrokeWidth` runs the line from 0.70 px to 1.58 px)
//   · the reach a tap has for a glyph is `hitRadius`, DERIVED below rather than typed
// ═══════════════════════════════════════════════════════════════════════════════════════════════

// The chart's own word for a served ship class lives with the rest of the read model; what each
// class LOOKS like is this file's, and this is the only thing it imports.
import type { HullClass } from './mapTypes'
import { readHullTiersWith } from '../components/ui'
import { KIND_TIER_HALF_LENGTH, SHIP_TIERS, countMarkOf, fleetCountMark, kindTierHull, shipTierOf, type CountMark, type KindFamily, type ShipFamily, type ShipTier } from './shipShapes'

/**
 * THE TOUCH FLOOR, in CSS pixels — the smallest a target may be for a finger.
 *
 * 44 is WCAG 2.5.5 (Target Size, AAA) and Apple's HIG; Android/Material asks 48. It is the
 * EDGE-TO-EDGE size of a target, so half of it — 22 px — is how far from the point they aimed at
 * a finger may still land. The design system already builds every control to the same floor
 * (`Button.tsx`'s `min-h-11` / `h-11 w-11`); this is the same fact for a thing drawn on a
 * chart, where there is no element to give a minimum height to.
 */
export const TOUCH_TARGET_PX = 44

/** The loud (in-use) port triangle's half-width at tier 3, in CSS pixels. Named out of the table
 *  below because the reach a tap has is DERIVED from it and an object cannot read itself. */
const LOUD_PORT_HALF_WIDTH_PX = 5

/** Where a name starts, measured from the mark it belongs to. Named for the same reason. */
const LABEL_GAP_X_PX = 9

/** Glyph metrics in CSS pixels. */
export const GLYPH = {
  quietPortHalfWidth: 3.6,
  quietPortHeight: 6.4,
  loudPortHalfWidth: LOUD_PORT_HALF_WIDTH_PX,
  loudPortHeight: 9,
  destinationRingRadius: 11,
  /**
   * THE SHIP (row 90): half the hull's length, bow to stern, in CSS pixels. Replaces
   * `fleetDotRadius` (4.4): the mark is longer than the dot was wide because a hull has a heading
   * and a dot has none.
   *
   * HALVED 2026-10-14 (owner: *"make the each ship size smaller by half"*): 6.5 → 3.25, so the
   * class-less hull is 6.5 px overall where it was 13, inside a halo of 8 px where it was 16. ONE
   * knob — the three class hulls below and the halo are anchored on this number, so every ship on
   * every surface (the Map tab, SAIL's small chart, the minimap at its own 0.8×) halved with it,
   * and the hit reach (`hitRadius`, `TOUCH_TARGET_PX`) did not move: a tap still means her at the
   * same distance, only the drawing is smaller.
   */
  shipHalfLength: 3.25,
  /**
   * HOW LONG EACH OF THE THREE HULLS IS DRAWN, centre to bow, in CSS px (owner row 120, 2026-10-11:
   * *"the ships, higher ships will have different graphics, such as in size, two ships grouping,
   * different graphics completely etc."*).
   *
   *   barca 2.85 (5.7 px overall) · carlat 3.25 (6.5 px) · nau 5.35 (10.7 px)
   *   (before the 2026-10-14 halving: 5.7 / 6.5 / 10.7 centre to bow)
   *
   * THE MIDDLING HULL KEEPS `shipHalfLength`, so the three halve together with it. The other two
   * are that number times the CUBE ROOT of the tonnage ratio, because a hull's length grows as the
   * cube root of her burthen — which is why a 400-tun carrack is not six barcas long:
   * (60/90)^⅓ = 0.874 and (400/90)^⅓ = 1.645 against the 60 / 90 / 400 tuns the shipwright rates
   * the three at (`…0003_the_real_world_and_the_water_between_it.sql:2089-2091`).
   *
   * THOSE TONNAGES ARE PROSE HERE AND NOT A TABLE, ON PURPOSE. `ship_classes.hold` is the server's
   * column and this file keeps no second copy of it (docs/NO_SPAGHETTI.md §1): these three are
   * GLYPH SIZES, like every other number in this file, and the arithmetic above is the record of
   * why they are these three and not three others. If the shipwright ever re-rates a hull the mark
   * does not silently drift — somebody moves a pin here, deliberately, and says so (§6).
   *
   * 1.88× bow to stern and ~3.1× in ink from the barca to the nau. `portMarkScale`'s header is the
   * measure that was applied: a difference you READ across a room, not one you could measure if it
   * occurred to you to try — its own ramp was widened to 1.75× for exactly that reason.
   *
   * 0135 — BY SIZE, NOT BY CODE (Wave A: 55 hulls). The three pins are now the SIZES the live three
   * stand for — small 2.85 (the barca), light 3.25 (the carlat), medium 5.35 (the nau) — and a fourth,
   * heavy 6.1 = 3.25 × (600/90)^⅓, the heavy archetype's 600 tons against the carlat's 90 by the
   * same cube-root rule. Every hull of a size is drawn at its size's length (`hullShapeOf`).
   *
   * 0138 — CAPITAL AND FLAGSHIP (S14 Wave B, 70 hulls), by the same rule off their trade archetypes:
   * capital 7.0 = 3.25 × (900/90)^⅓, flagship 8.3 = 3.25 × (1500/90)^⅓ (the nau da carreira's 900 tons
   * and the carraca grande's 1,500).
   */
  hullHalfLength: { 1: 2.85, 2: 3.25, 3: 5.35, 4: 6.1, 5: 7.0, 6: 8.3 } as Record<HullSize, number>,
  /**
   * THE CARGO SHIP (0310, docs/CITY_CONVOYS.md section 2): 5.8, 8 % over the nau (5.35) that most merchants
   * are and just under the heavy galleon (6.1) (owner 2026-11-06: *"reduce size like normal ship but slightly
   * bigger"*, then *"change the size smaller too"*; it was 9, then 7). Her beam (`cargoHullPath`, 0.8 of her half-length against a merchant's 0.5)
   * keeps her the stoutest hull on the sheet. Not off her burthen: the map draws her by her kind.
   */
  cargoHullHalfLength: 5.8,
  /** THE NAVY SHIP (0331, docs/WORLD_POWERS.md section 9): 7, a capital hull's length on a narrow beam (0.34 of it), so she reads as a dart among tubs. */
  navyHullHalfLength: 7,
  /** THE PIRATE SHIP (0339, docs/WORLD_POWERS.md section 9): 7, the navy's length on a fuller beam (0.42) with a forked stern, so she reads as a fish-tail where the navy reads as a dart. */
  pirateHullHalfLength: 7,
  /** The halo round a lone class-less hull — halved with `shipHalfLength` (8 → 4), since
   *  `hullGroupHalo` sizes every halo off that ratio. */
  fleetHaloRadius: 4,
  /** The ring round a GREAT harbour's mark (row 90): 1.9× the loud tier-5 half-width as drawn
   *  (`markGrowth` included; 9.5 before it), so it clears the triangle at every weight and is still
   *  inside the destination ring (r 11). */
  greatPortRingRadius: 10.6,
  /** THE ARROWHEAD at the end of the water ahead: its half-width, in px. */
  arrowHalfWidth: 4,
  /**
   * 0076 — THE ROADSTEAD MARK: a small HOLLOW circle on the one point of open water a port is
   * reached from, at the far end of its dotted helper line (./RoadsteadsLayer.tsx).
   *
   * 2.6 px is the quiet harbour mark's 3.6 px half-width less its stroke, so at the tier the two
   * ramps are centred on the roads read as SMALLER than the port they belong to (5.2 px across
   * against 7.2). It has to be none of the three round things already on this sheet, and radius is
   * the channel it uses: the destination ring is r 11 dashed brass, the fleet dot r 4.4 FILLED
   * brass and haloed, and this is the smallest, hollow, in ink rather than brass — because a
   * roadstead is true of every harbour whether a fleet of yours uses it or not.
   */
  roadsteadRadius: 2.6,
  /**
   * 0076 — HOW SEPARATED THE ROADS MUST LOOK BEFORE THEY ARE DRAWN, in CSS pixels.
   *
   * 6 px is `2 × loudPortHalfWidth × portMarkScale(1)` — the full width of the SMALLEST mark this
   * chart draws in its loud weight. A helper line shorter than a port mark is not a helper, it is
   * a smudge on the mark it leaves, so below this the pair is not drawn at all.
   *
   * IT IS A RULE ABOUT THE PICTURE, AND IT IS IN PIXELS BECAUSE THE PICTURE IS. On this
   * equirectangular sheet a degree is the same length everywhere, so the same nautical mile buys
   * more line the further from the equator a harbour lies: at the opening frame (12° across a
   * 390 px phone) 6 px is 0.185°, which is 11.1 nm at the equator and under 6 nm in the Baltic.
   * Measured on this world (tests/map.roadsteads.spec.ts): of the 159 harbours with roads off the
   * quay, NONE draws with the whole world in one frame, 132 draw at the opening frame, and all 159
   * draw at the tightest zoom. Zoom is the precision control it already was (see `hitRadius`).
   */
  roadsteadMinPx: 6,
  /**
   * HOW FAR FROM A GLYPH A TAP STILL MEANS THAT GLYPH — 38 px, and every term is measured.
   *
   * ── WHAT IT WAS, AND THE DEFECT IT SHIPPED (measured 2026-08-25) ────────────────────────────
   * It was `22` with the comment *"half the touch target: 22 px radius = a 44 px tappable
   * circle"*. That arithmetic treats the MARK'S CENTRE as the thing the player aims at, and on
   * the running app it is not. Driven in a real browser at 1389×900, on the seeded world:
   *
   *     Cadiz  mark centre x=959.6   ·  its name "Cadiz" runs x=968.6 … 1000.1
   *     → the centre of the word is 24.8 px from the mark, and a tap there returned
   *       OPEN SEA 36.4°N 6.4°W — a plausible-looking panel for a different act.
   *     Walked outwards from the mark: 18 px selected Cadiz, 22 px was open sea.
   *
   * The harbour a player sees is the mark AND its name. Under the old number the NAME — much the
   * larger half of it, and the half you read — lay entirely outside the harbour's own target,
   * and missing it was silent: you got a free-coordinate destination beside the port instead of
   * a refusal or a miss. `docs/OWNER_REQUESTS.md:102`: *"A button that landed on the wrong port
   * would be worse than no button."* This is that, one step quieter.
   *
   * ── THE DERIVATION ──────────────────────────────────────────────────────────────────────────
   *     labelGapX                  9 px   where the name starts, measured from the mark
   *   + TOUCH_TARGET_PX / 2       22 px   how far a finger lands from the point it aimed at
   *   + the largest mark's half-extent    the mark has a BODY: loudPortHalfWidth × portMarkScale(5)
   *                               7 px    = 5 × 1.4, and the DOM measured that mark 14.00 px wide
   *   ────────────────────────────────
   *                               38 px
   *
   * Checked against the names the running app actually drew (their own centres, from the mark):
   * Cadiz 24.8, Porto 24.8, Lisbon 27.9, Malaga 27.9, Sevilla 31.0 — every one inside 38 with
   * room to spare, so **a tap on a harbour's name selects that harbour**.
   *
   * ── WHAT IT DOES NOT FIX, STATED RATHER THAN HALF-BUILT ─────────────────────────────────────
   * A long name has a tail outside the reach: `Strait of Gibraltar` measured 119.6 px wide, so
   * its far end is 129 px from the mark. The honest fix for that is not a bigger radius — it is
   * hit-testing the label's own BOX, which needs the label PLAN (./labels.ts, planned inside
   * ChartCanvas against the selection and the chrome). Recomputing that plan at tap time would be
   * a second author of where a name is, and the two could disagree about which names were even
   * printed. It stays one authority and one radius until the plan is lifted for both.
   *
   * ── WHAT IT COSTS, AND WHY THAT IS THE RIGHT TRADE ──────────────────────────────────────────
   * Free-sea pinpointing (0039) is unchanged everywhere that is not near a drawn harbour, and
   * near one it is a zoom away: the reach is 38 CSS px at EVERY zoom, so it covers 70 nm on the
   * opening frame and 9 nm four steps in. Zoom is the precision control it always was. Nothing
   * here can pick the WRONG harbour — nearest still wins (./hitTest.ts).
   */
  // `portMarkScale` is a hoisted function declaration below, so the ramp has ONE author and this
  // term reads it rather than restating `0.4 + 0.2 × 5`.
  hitRadius: LABEL_GAP_X_PX + TOUCH_TARGET_PX / 2 + LOUD_PORT_HALF_WIDTH_PX * portMarkScale(5),
  /**
   * A DOT'S REACH (row 104, 2026-09-18: *"when i zoom out i see dot, when i click i see
   * coordinates. it should be the corresponding city or location"*). Half the touch floor and
   * nothing more: a dot has no name to the right of it and no mark width, so the whole reach is
   * the thumb's own. A name whose mark is within this same distance of the thumb beats any dot
   * (./hitTest.ts) — the measured Cádiz/Sanlúcar theft row 94 recorded, and the reason dots had
   * no tap at all until now.
   */
  dotHitRadius: TOUCH_TARGET_PX / 2,
  /** A harbour's or a fleet's name, in CSS px. 10.5 until 2026-11-15 (the owner: *"the names of the cities as well as
   *  regions, countries, flags, should be bigger"*): +24 %, and the flag beside it grows with it (labels.ts FLAG_HEIGHT_EM
   *  is in ems of this size). Bigger names collide sooner; the planner (./labels.ts) hides the lesser one, never overprints. */
  labelSize: 13,
  /** A STOP ON A PRESSED SHIP'S PATH OR A PLANNED ROUTE (./ShipPathLayer.tsx): the numbered disc's radius.
   *  Here because two files read it: the layer draws it, and ./ChartCanvas.tsx keeps every name off it. */
  pathStopDiscPx: 8,
  /** A GREAT harbour's name (row 90): one size up from the rest, so the marks' hierarchy reaches
   *  the names. 12 until 2026-11-15, +25 % with `labelSize`. A sea is told from a port by its spaced, thinned water type and
   *  not by its size any more. */
  greatLabelSize: 15,
  labelGapX: LABEL_GAP_X_PX,
  labelLineHeight: 12,
  /** The halo stroke that keeps a label readable where it crosses a coastline. 3.5 until 2026-11-15; it grew with the
   *  names (4 px round a 13 px letter is the same share of the letter 3.5 was of 10.5 less a little: the halo separates the
   *  name from land and sea, it is not a box). */
  labelHaloWidth: 4,
  /** Hairline weights, drawn with vector-effect: non-scaling-stroke so they never fatten on zoom.
   *  `coastStroke` is the coast's weight over the GLOBE — the floor `coastStrokeWidth` rises from. */
  coastStroke: 0.9,
  trackStroke: 1.4,
  /** the planned course, as the mock draws it: thick red dashes (px) on a cream halo 5 px wider */
  planStroke: 3.4,
  glyphStroke: 1.2,
  /**
   * THE SHALLOWS (row 90): three bands of paler water hugging every coast, drawn as non-scaling
   * strokes of the land path UNDER the land body, widest first. In px so the band is the same
   * width at every zoom — a shore has shallows whether you are looking at the globe or a bay.
   *
   * [10, 6, 3] since 2026-11-15 (the owner: *"the outer layer of map is too thick"*). Was [40, 22, 10]: a stroke is
   * centred on the coast, so the widest band reached 20 px out to sea from every shore (measured off Portugal at
   * 1440×900 and at 390×844: 21 px of paler water against a 1.4 px coast line), a blue rim fourteen times the line it
   * hugged, and the thick outer layer the owner saw round every coast. Now 5 px at the most, a fine rim under the line.
   */
  shallowHaloPx: [10, 6, 3],
  /** THE RELIEF: the inner shadow along the coast, clipped to the land. Non-scaling. */
  reliefPx: 6,
  /** THE GRATICULE: one hairline per 15° of latitude and longitude, quieter than the coast. */
  graticuleStroke: 0.7,
  graticuleStepDeg: 15,
  /** SEA NAMES: light type on the water. An ocean is set larger than a sea, and both are spaced
   *  the way a chart sets water — a cartographic convention, not UI copy (docs/MAP_ATMOSPHERE.md
   *  §6 records the one exception to docs/UI_DIRECTION.md §4.1 this is). */
  seaNameSize: 11.5,
  oceanNameSize: 14,
  seaNameSpacingEm: 0.14,
  /** A REGION'S NAME (row 93), set on its tint while the filter is on: above an ocean's, spaced
   *  like water — it is ground, and a bigger piece of ground than a sea. 13 until 2026-11-15 (+23 %, the owner's order). */
  regionNameSize: 16,
  /** A SEA ZONE'S NAME (the Seas filter, 2026-11-15): a place's size, not water's. */
  zoneNameSize: 11,
  /** The border between two sea zones: a dashed hairline, quieter than the coast. */
  zoneBorderStroke: 0.9,
  /**
   * THE DOT (row 94, 2026-09-14: "all the ports in the game when i zoom out, it can be a dot"):
   * a harbour below this zoom's full-mark tier is drawn as a filled dot of this radius, in the
   * quiet ink, with no name. 1.6 px — the smallest thing on the sheet after the roadstead ring
   * (hollow, 2.6), so 224 of them on the globe read as a scatter of ports and not as marks.
   * 1.8 since 2026-11-15 (the owner: *"city icon slightly bigger"*, +12.5 %); the lights round it are
   * sized off it with their scales lowered by the same share, so a harbour's LIGHT did not grow.
   */
  portDotRadius: 1.8,

  /**
   * THE HARBOUR LIGHT (owner row 125, 2026-10-12): *"when i zoom out, i want cities to be bright
   * light, in a dark map, visually beautiful"* — and since 2026-10-14 it is lit BY THE SUN
   * (./sun.ts): full on the night side, out by day, dimming through the twilights. The size is
   * this file's; whether it burns is the almanac's.
   *
   * A HARBOUR'S LIGHT is two circles and no filter: a small bright CORE, and a HALO several times
   * its radius at low opacity, which is what makes a point read as a light rather than a dot. An
   * SVG blur filter would look better and cost a repaint of the filtered region on every drift
   * frame — `docs/MAP_ATMOSPHERE.md` §7 measured the frame budget at twelve wheel-zoom steps and
   * this chart has up to 252 harbours on it, so two circles it is.
   *
   * The CORE keeps `portDotRadius` — the dot row 94 already drew — so nothing moves position or
   * grows; what is added is the light around it.
   */
  harbourLightHaloScale: 8,
  /**
   * THE MIDDLE RING. A light is not a dot with one ring round it — that is a dot with a smudge,
   * which is exactly what the first cut of row 125 drew and what the owner said was not lights:
   * at the globe a harbour came out a 1.6 px core inside a 5.4 px halo at 20% ink, and on a dark
   * sheet that reads as a slightly fuzzy speck. What makes a point read as a SOURCE of light is
   * falloff, and falloff needs at least two steps: a wide faint bloom, a tighter brighter glow,
   * and the hard core inside them both. Three circles, still no SVG filter — ./PortsLayer.tsx
   * says why a filter is not affordable here, and three circles that do not move are cheaper than
   * one filtered region that repaints.
   */
  harbourLightGlowScale: 3.55,
  /** How far a tier-5 entrepôt out-burns a tier-1 coast. The halo scales by this between them, so
   *  the great ports read first on a wide sheet and a one-quay coast is a faint spark — which is
   *  the owner's "bright light" without a legend and without a second colour. */
  harbourLightTierSpread: 0.55,
  /**
   * THE RIDING LIGHT a ship wears (owner, 2026-10-13: *"i see no blue markers for ship"*; lit by
   * the sun since 2026-10-14 like the harbours'): two circles under the hull, sized off the group's
   * halo — the bloom at `shipLightBloomScale` × the halo, the glow at `shipLightGlowScale` × it.
   * 1.25 and not 1.6 for the bloom: at a close phone zoom the wider glow made a mark 110 px across,
   * over a quarter of a 390 px glass (tests/map.hulls.spec.ts:449, before the hulls halved).
   */
  shipLightBloomScale: 1.25,
  shipLightGlowScale: 0.9,
  /**
   * AN ISLET (row 92): the speck of land drawn under a harbour whose island the 110m coast file
   * has no polygon for at all (Malta, Bermuda, the Azores… 28 of them, ./landfall.ts). A filled
   * circle in the land token with the coast's stroke, 4 px — under the quiet mark's 7.2 px width
   * and inside the great ring, so it is ground under the mark, never a mark of its own.
   */
  isletRadius: 4,
  /**
   * HOW MUCH BIGGER A CITY'S MARK IS DRAWN THAN THE RAMPS ABOVE SAY (2026-11-15, the owner: *"city icon slightly
   * bigger"*): 1.12, applied where the triangle and the lozenge are drawn (./PortsLayer.tsx). A drawing size only: the
   * tap's reach (`hitRadius`) and the roads' floor (`roadsteadMinPx`) stay derived from the ramps they were measured on.
   */
  markGrowth: 1.12,
} as const

/**
 * THE LAND BY DAY, DOWN THE SHEET (2026-10-14, ./sun.ts): the day body's gradient stops as
 * (latitude, `--color-chart-day-<token>`). The Earth's broad bands as a satellite shows them, and
 * nothing finer — a tint keyed on the one coordinate the sheet already has, so it promises no
 * terrain the data does not hold. Symmetric about the equator except that the south's arid belt
 * is narrower and its ice begins sooner, which is also true of the Earth. The colours are the
 * tokens' (src/index.css); this table is only WHERE each one lies.
 */
const DAY_ICE = 'var(--color-chart-day-ice)'
const DAY_BOREAL = 'var(--color-chart-day-boreal)'
const DAY_TEMPERATE = 'var(--color-chart-day-temperate)'
const DAY_ARID = 'var(--color-chart-day-arid)'
const DAY_TROPIC = 'var(--color-chart-day-tropic)'

export const DAY_LAND_BANDS: readonly { readonly lat: number; readonly token: string }[] = [
  { lat: 90, token: DAY_ICE },
  { lat: 72, token: DAY_ICE },
  { lat: 60, token: DAY_BOREAL },
  { lat: 45, token: DAY_TEMPERATE },
  { lat: 30, token: DAY_ARID },
  { lat: 20, token: DAY_ARID },
  { lat: 8, token: DAY_TROPIC },
  { lat: -8, token: DAY_TROPIC },
  { lat: -20, token: DAY_ARID },
  { lat: -30, token: DAY_ARID },
  { lat: -45, token: DAY_TEMPERATE },
  { lat: -55, token: DAY_BOREAL },
  { lat: -65, token: DAY_ICE },
  { lat: -90, token: DAY_ICE },
]

/**
 * THE COAST'S WEIGHT, FOR THIS ZOOM (row 90). Over the globe a hairline (`GLYPH.coastStroke`);
 * at the tightest zoom the chart allows, nearly twice that. Logarithmic in the span, because
 * zoom is: one press of + is the same step everywhere on the range, so the pen should thicken by
 * the same amount per press. Only the WEIGHT moves — the ink is the pinned token.
 */
export function coastStrokeWidth(spanX: number): number {
  const span = Number.isFinite(spanX) && spanX > 0 ? spanX : 360
  const t = Math.min(1, Math.max(0, (Math.log(360) - Math.log(span)) / (Math.log(360) - Math.log(1.5))))
  return GLYPH.coastStroke + 0.8 * t
}

/**
 * THE SHIP (row 90) — a hull centred on the origin with its BOW UP (−y), `halfLength` px long
 * from centre to bow. The layer places and turns it with a transform (`translate · rotate ·
 * scale`) so ONE path serves every fleet at every zoom, and the turn is the course's heading.
 * A hull and not a ship-shaped icon: at 13 px there is room for one clear silhouette, and a
 * pointed bow is what says "she is going that way" without a word.
 */
export function shipPath(halfLength: number): string {
  const l = halfLength
  const beam = l * 0.42
  return (
    `M0 ${-l}` +
    `L${beam} ${-l * 0.15}` +
    `L${beam * 0.85} ${l * 0.85}` +
    `L${-beam * 0.85} ${l * 0.85}` +
    `L${-beam} ${-l * 0.15}Z`
  )
}

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// OWNER ROW 120 — A FLEET'S MARK READS WHAT SHE IS
//
//   *"the ships, higher ships will have different graphics, such as in size, two ships grouping,
//    different graphics completely etc."*  (2026-10-11)
//
// Before this, one `shipPath` at one `shipHalfLength` stood for a fleet, whether that fleet was a
// single 60-tun barca or three 400-tun naus. Two channels answer it, and they are kept apart so
// neither can be mistaken for the other — which is `docs/MAP_ATMOSPHERE.md` §4's rule ("any new
// mark that needs a legend" was rejected) and `portStrokeWidth`'s ("a second meaning on one
// channel is how a chart comes to need a legend"):
//
//   WHAT SHE IS   the hull CLASS sets the silhouette (`hullPath`) and the size
//                 (`GLYPH.hullHalfLength`). Three shapes, not one shape scaled.
//   HOW MANY      the COUNT sets how many marks are drawn (`hullGroup`): one hull, two hulls, or
//                 a group of three for a squadron. Never a number, never a badge.
//
// NEITHER CHANNEL NEEDS TELLING. A bigger, heavier mark is a bigger ship; three hulls where there
// was one is three ships. There is nothing here a legend could add.
//
// ONE RENDERER FOR BOTH FLEETS AND MERCHANTS. ./FleetsLayer.tsx draws the merchants and your own
// fleets through these same two functions — the merchants in their nation ink with no halo, yours
// in the gold with one, which is how "yours" stayed loud before row 120 and still is. A second
// arrangement for the other list is the copy this section exists to forbid.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// 0135 / 0138 — TWELVE SILHOUETTES, NOT SEVENTY (docs/SHIPS_AND_SKILLS.md §8, S12 + S14)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// A hull's silhouette is its RIG FAMILY × its SIZE: `square` (square and mixed rigs — the ship
// rig, with a castle) or `fore` (lateen and oared — the fore-and-aft hulls, galleys and dhows),
// at sizes 1-6 (small, light, medium, heavy, capital, flagship — 0138 added the last two; a size
// above flagship draws as flagship). The three live hulls are three of the twelve, unchanged: the barca is `fore-1`, the caravela latina `fore-2`,
// the nau `square-3`. Both facts are SERVED — `ship_classes.rig` and `class_profile.size` on
// `world.snapshot().ship_classes` (0135) — and the world store hands them to
// `registerHullClasses`; this file only decides what each of the twelve looks like. Until a
// snapshot has named a code, the three live codes keep their pins (the FALLBACK), and a code no
// one has named draws the class-less hull, as an unknown class always has.

/** The six sizes a silhouette is drawn at (`class_profile.size`, clamped to 1-6). */
export type HullSize = 1 | 2 | 3 | 4 | 5 | 6
/** A silhouette: rig family × size. */
type ClassShape = `${'fore' | 'square'}-${HullSize}`
/** 2026-11-16: a kind's hull at a tier (./shipShapes.ts): `pirate-3` is a pirate frigate. */
type KindTierShape = `${KindFamily}-${ShipTier}`
export type HullShape = ClassShape | 'cargo' | 'navy' | 'pirate' | KindTierShape

/** The served facts a silhouette is read from — `world.snapshot().ship_classes` rows. */
export interface HullClassFacts {
  readonly code: string
  readonly rig: string
  readonly tier: number
  readonly size?: number | null
}

/**
 * THE CARGO SHIP'S HULL, AS THE ONE WORD THE CHART USES FOR A HULL (0310). No served class has this code:
 * ./liveWorld.ts names it for a row the server marks `kind: CARGO_SHIP`, and from there she goes through
 * `hullGroup` and `hullPath` like anyone. So ./FleetsLayer.tsx learned nothing about her hull.
 */
export const CARGO_HULL: HullClass = 'cargo-ship'
/** 0331: THE NAVY SHIP'S, on the same terms: ./liveWorld.ts names it for a row the server marks `kind: NAVY`. */
export const NAVY_HULL: HullClass = 'navy-ship'
/** 0339: THE PIRATE SHIP'S, on the same terms: ./liveWorld.ts names it for a row the server marks `kind: PIRATE`. */
export const PIRATE_HULL: HullClass = 'pirate-ship'
const KIND_PLAIN: Readonly<Record<KindFamily, HullClass>> = { cargo: CARGO_HULL, navy: NAVY_HULL, pirate: PIRATE_HULL }
/**
 * 2026-11-16 (owner: *"every pirate ship's graphic is same. the one with stronger ships ... should have different graphics"*):
 * A KIND'S HULL AT A TIER, as the chart's word for it, on the same terms as the three above: no served class has this
 * code, ./liveWorld.ts names it from the class the server says she sails (`hullTierOf`). Tier null (a class no snapshot
 * has named) is the kind's plain hull above, which claims no tier.
 */
export function kindHull(family: KindFamily, tier: ShipTier | null): HullClass {
  return tier === null ? KIND_PLAIN[family] : `${KIND_PLAIN[family]}:${tier}`
}

/**
 * W0a (docs/WORLD_POWERS.md section 9) — EVERY KIND OF SHIP HAS ITS LOOK, IN THIS ONE TABLE, and nothing else
 * on the chart names a kind. `hull` pins a silhouette when the kind has one of her own (otherwise the class
 * she sails draws it), `mark` is the solid shape laid on her deck (`kindMarkPath`), `fill` says how her day
 * hull is inked (`token`: the one colour she wears, day and night, whatever her nation; null = a merchant's own
 * rule, the pale deck by day and the Regions filter's ink), `minHalfLength` is
 * the shortest she is ever drawn, and `thin` whether the widest views may drop her.
 *
 * WHY A KIND HAS A COLOUR OF HER OWN (owner 2026-11-06: *"unify the color of cargoship"*): by day every
 * merchant is the pale deck, so a kind that must be told from them wears ONE token, the same by day and by
 * night, and not her nation's (`--color-cargo-hull`, `--color-navy-hull`, src/index.css). The renderer reads `token`
 * and nothing else; the spec reads the real figures (tests/map.kinds.spec.ts).
 */
export type ShipKind = 'merchant' | 'cargo' | 'navy' | 'pirate' | 'pirateMerchant' | 'yours'
/** A solid shape laid over a hull, drawn by `kindMarkPath`. */
export type KindMark = 'bars' | 'stripe' | 'x'
export interface KindLook {
  readonly hull: HullShape | null
  readonly mark: KindMark | null
  readonly fill: { readonly token: string | null }
  readonly minHalfLength: number
  readonly thin: boolean
}
export const KIND_LOOK: Readonly<Record<ShipKind, KindLook>> = {
  merchant: { hull: null, mark: null, fill: { token: null }, minHalfLength: 0, thin: true },
  cargo: { hull: 'cargo', mark: 'bars', fill: { token: 'var(--color-cargo-hull)' }, minHalfLength: GLYPH.cargoHullHalfLength, thin: false },
  navy: { hull: 'navy', mark: 'stripe', fill: { token: 'var(--color-navy-hull)' }, minHalfLength: GLYPH.navyHullHalfLength, thin: false },
  // 0339 (docs/WORLD_POWERS.md section 9.3): the pirate ship, red by day and by night (`--color-pirate-hull`), a fork-sterned hull of her own and an X on her deck.
  pirate: { hull: 'pirate', mark: 'x', fill: { token: 'var(--color-pirate-hull)' }, minHalfLength: GLYPH.pirateHullHalfLength, thin: false },
  // 0341 (W18, docs/WORLD_POWERS.md 9.3 "Pirate merchant"): a MERCHANT of the Brethren. The class she sails draws her silhouette (hull null, as a merchant),
  // she wears the pirates' one colour (the ship's token) with the ship's X across her deck, is never thinned, and is drawn at the ship's floor so the X stays 2 px.
  pirateMerchant: { hull: null, mark: 'x', fill: { token: 'var(--color-pirate-hull)' }, minHalfLength: GLYPH.pirateHullHalfLength, thin: false },
  yours: { hull: null, mark: null, fill: { token: null }, minHalfLength: 0, thin: false },
}
/** The kind a served merchant row is: the server marks a cargo ship, a navy ship or a pirate ship and no other (a merchant row has no key);
 *  0341: a merchant house in the pirates' ink (`npc_houses.ink` 'pir', served) is a pirate merchant. */
export const shipKindOf = (merchant: { readonly cargo?: true; readonly navy?: true; readonly pirate?: true; readonly ink?: string }): ShipKind =>
  merchant.cargo ? 'cargo' : merchant.navy ? 'navy' : merchant.pirate ? 'pirate' : merchant.ink === 'pir' ? 'pirateMerchant' : 'merchant'

const LIVE_SHAPES: Readonly<Record<string, HullShape>> = {
  barca: 'fore-1',
  carlat: 'fore-2',
  nau: 'square-3',
  [CARGO_HULL]: KIND_LOOK.cargo.hull!,
  [NAVY_HULL]: KIND_LOOK.navy.hull!,
  [PIRATE_HULL]: KIND_LOOK.pirate.hull!,
  ...Object.fromEntries(
    (['cargo', 'navy', 'pirate'] as const).flatMap((family) => SHIP_TIERS.map((tier): [string, HullShape] => [kindHull(family, tier), `${family}-${tier}`])),
  ),
}
let servedShapes: ReadonlyMap<string, HullShape> = new Map()
let servedTiers: ReadonlyMap<string, ShipTier> = new Map()

/** The silhouette of a rig and a size — the one rule. */
export function hullShapeFor(rig: string, size: number): HullShape {
  const family = rig === 'square' || rig === 'mixed' ? 'square' : 'fore'
  const s = Math.min(6, Math.max(1, Math.round(Number.isFinite(size) ? size : 1))) as HullSize
  return `${family}-${s}`
}

/** THE SERVED CLASSES — called by the world store with each snapshot's `ship_classes`. */
export function registerHullClasses(classes: readonly HullClassFacts[]): void {
  servedShapes = new Map(classes.map((c) => [c.code, hullShapeFor(c.rig, c.size ?? c.tier)]))
  servedTiers = new Map(classes.map((c) => [c.code, shipTierOf(c.size ?? c.tier)]))
}

/** A served class code → her tier (./shipShapes.ts `shipTierOf`, off the same served size her silhouette reads), or null for a code no snapshot has named. */
export function hullTierOf(cls: HullClass | null): ShipTier | null {
  return cls === null ? null : (servedTiers.get(cls) ?? null)
}
// the design system's FleetPicture draws each hull at this same tier: one rule, handed down (it may not import the chart)
readHullTiersWith(hullTierOf)

/** A served class code → its silhouette, the live three's pins when no snapshot named it, or null. */
export function hullShapeOf(cls: HullClass | null): HullShape | null {
  if (cls === null) return null
  return servedShapes.get(cls) ?? LIVE_SHAPES[cls] ?? null
}

const sizeOfShape = (shape: ClassShape): HullSize => Number(shape.slice(-1)) as HullSize
const KIND_TIER = /^(cargo|navy|pirate)-([1-4])$/
/** A kind's hull at a tier, read back out of its shape; null for every other shape. */
function kindTierOf(shape: HullShape): { readonly family: KindFamily; readonly tier: ShipTier } | null {
  const m = KIND_TIER.exec(shape)
  return m ? { family: m[1] as KindFamily, tier: Number(m[2]) as ShipTier } : null
}

/**
 * HOW LONG THIS HULL IS DRAWN, centre to bow, in CSS px. A class the server did not name is the
 * class-less hull at `shipHalfLength` — the mark this chart drew before row 120, which says
 * nothing about her class because nothing is known about it (./mapTypes.ts `FleetHulls`).
 */
export function hullHalfLengthOf(cls: HullClass | null): number {
  const shape = hullShapeOf(cls)
  if (shape === null) return GLYPH.shipHalfLength
  if (shape === 'cargo') return GLYPH.cargoHullHalfLength
  if (shape === 'navy') return GLYPH.navyHullHalfLength
  if (shape === 'pirate') return GLYPH.pirateHullHalfLength
  const kind = kindTierOf(shape)
  if (kind) return KIND_TIER_HALF_LENGTH[kind.family][kind.tier - 1]
  return GLYPH.hullHalfLength[sizeOfShape(shape as ClassShape)]
}

/**
 * ONE HULL, AS A SILHOUETTE — centred on the origin, BOW UP (−y), closed, `halfLength` px from
 * centre to bow. Placed and turned by the layer with one transform, exactly as `shipPath` is, so
 * one path serves every hull of that class at every zoom.
 *
 * THE THREE ARE DIFFERENT SHAPES AND NOT ONE SHAPE SCALED, and each one is the thing a sailor
 * would have recognised her by across a harbour:
 *
 *   barca   a coaster, DOUBLE-ENDED and slim — pointed at both ends, her beam a third of her
 *           half-length, widest forward of amidships. A spindle. No castle, because she had none.
 *   carlat  the caravela latina — slim forward and then the RAISED POOP: the after quarter steps
 *           out and ends in a wide square transom. One step, aft only.
 *   nau     the carrack — BROAD, and stepped at BOTH ends: a forecastle shoulder behind the stem
 *           and the great after-castle. Her beam is over half her half-length, so she reads heavy
 *           before her length is noticed.
 *
 * WHAT DOES MOST OF THE READING IS THE SIZE, AND THAT IS STATED RATHER THAN HOPED FOR. At 11 px a
 * barca has no room for a castle to be seen; at 21 px the nau's two are plain. So the silhouettes
 * CONFIRM a hierarchy the size already carries — the same division of labour `portMarkScale` and
 * `portStrokeWidth` make for the harbours, two channels off one column.
 *
 * NEITHER OF THE SHAPES ALREADY SPOKEN FOR IS REUSED. A triangle is a port and a lozenge is a sea
 * place (`trianglePath`, `lozengePath`): both are drawn AXIS-ALIGNED and HOLLOW, where every hull
 * here is FILLED and turned to a heading, and the barca's spindle is half the relative beam of the
 * lozenge the port ramps draw. A circle is a destination, a roadstead, an islet or a halo.
 */
export function hullPath(cls: HullClass | null, halfLength: number = hullHalfLengthOf(cls)): string {
  return hullShapePath(hullShapeOf(cls), halfLength)
}

/** Every hull string this chart has built, by shape and length: about 1,500 fleets re-render on a zoom step, and none of them builds a path twice. */
const hullPaths = new Map<string, string>()

/**
 * A SILHOUETTE BY ITS SHAPE (2026-11-16), for a caller that holds no served class: the battle stage and the Codex
 * key draw a family and a tier (`familyHullShape`). `hullPath` is this, after resolving the class. Built once a
 * shape and length.
 */
export function hullShapePath(shape: HullShape | null, halfLength: number): string {
  const key = `${shape}@${halfLength}`
  let d = hullPaths.get(key)
  if (d === undefined) {
    d = buildHullPath(shape, halfLength)
    hullPaths.set(key, d)
  }
  return d
}

/** The merchants' four, of the twelve they sail: the coaster, the light square-rigger, the carrack, the flagship. */
const MERCHANT_TIER_SHAPE: readonly ClassShape[] = ['square-1', 'square-2', 'square-3', 'square-6']
/** The silhouette a family draws at a tier: a kind's own hull, a merchant's (and yours) one of the class silhouettes. */
export function familyHullShape(family: ShipFamily, tier: ShipTier): HullShape {
  return family === 'merchant' || family === 'yours' ? MERCHANT_TIER_SHAPE[tier - 1] : `${family}-${tier}`
}

function buildHullPath(shape: HullShape | null, l: number): string {
  // THE CLASS-LESS HULL IS `shipPath` AND NOT A NINTH SILHOUETTE. One hull-with-no-class on this
  // chart, drawn by the function the minimap and row 90's whole measurement already use.
  if (shape === null) return shipPath(l)
  if (shape === 'cargo') return cargoHullPath(l)
  if (shape === 'navy') return navyHullPath(l)
  if (shape === 'pirate') return pirateHullPath(l)
  const kind = kindTierOf(shape)
  if (kind) return kindTierHull(kind.family, kind.tier, l)
  if (shape !== 'fore-1' && shape !== 'fore-2' && shape !== 'square-3') return waveAHullPath(shape as ClassShape, l)
  if (shape === 'fore-1') {
    const b = l * 0.33
    return (
      `M0 ${-l}` +
      `L${b} ${-l * 0.2}` +
      `L${b * 0.55} ${l * 0.55}` +
      `L0 ${l}` +
      `L${-b * 0.55} ${l * 0.55}` +
      `L${-b} ${-l * 0.2}Z`
    )
  }
  if (shape === 'fore-2') {
    const b = l * 0.42
    return (
      `M0 ${-l}` +
      `L${b} ${-l * 0.15}` +
      `L${b * 0.95} ${l * 0.45}` +
      `L${b * 1.15} ${l * 0.55}` +
      `L${b * 1.15} ${l * 0.9}` +
      `L${-b * 1.15} ${l * 0.9}` +
      `L${-b * 1.15} ${l * 0.55}` +
      `L${-b * 0.95} ${l * 0.45}` +
      `L${-b} ${-l * 0.15}Z`
    )
  }
  const b = l * 0.52
  return (
    `M0 ${-l}` +
    `L${b * 0.55} ${-l * 0.72}` +
    `L${b * 0.74} ${-l * 0.6}` +
    `L${b} ${-l * 0.1}` +
    `L${b} ${l * 0.5}` +
    `L${b * 1.12} ${l * 0.58}` +
    `L${b * 1.12} ${l * 0.95}` +
    `L${-b * 1.12} ${l * 0.95}` +
    `L${-b * 1.12} ${l * 0.58}` +
    `L${-b} ${l * 0.5}` +
    `L${-b} ${-l * 0.1}` +
    `L${-b * 0.74} ${-l * 0.6}` +
    `L${-b * 0.55} ${-l * 0.72}Z`
  )
}

/** A symmetric closed hull from its starboard half, bow (0, −l) first, listed bow → stern. */
function mirrored(half: readonly (readonly [number, number])[]): string {
  const right = half.map(([x, y]) => `L${x} ${y}`).join('')
  const left = [...half].reverse().filter(([x]) => x !== 0).map(([x, y]) => `L${-x} ${y}`).join('')
  return `M${half[0][0]} ${half[0][1]}${right.slice(right.indexOf('L', 1))}${left}Z`
}

/**
 * 0135 — THE FIVE SILHOUETTES WAVE A ADDED (the three above are the live three's). Each is the
 * thing a sailor would know across a harbour, and none is another shape scaled:
 *
 *   square-1  a small square-rigged coaster or pinnace — short and BEAMY, a rounded bow and a flat
 *             transom. No castle.
 *   square-2  a light square-rigger (the caravela redonda, the zabra, the buss) — a FORECASTLE
 *             shoulder behind the stem and a plain square stern: the nau's bow without its castle aft.
 *   square-4  the heavy galleon — the BEAKHEAD: a narrow spur ahead of the forecastle, a long broad
 *             body and the great stepped after-castle wider than the hull.
 *   fore-3    a medium galley, xebec or dhow — LONG and slim, a ram spur at the bow, a pointed stern.
 *   fore-4    a heavy fore-and-aft hull (the baştarda, the atakebune, the panokseon) — long, with the
 *             BOX CASTLE bulging amidships.
 *
 * 0138 — THE FOUR WAVE B ADDED (capital and flagship, S14), drawn at their own longer lengths:
 *
 *   square-5  a capital ship of the line (the nau da carreira, the Manila galleon, the East Indiaman) —
 *             the beakhead spur, a forecastle shoulder, a long parallel waist and a broad stepped stern
 *             gallery: the heavy galleon's plan with a second step aft.
 *   square-6  a flagship (the carraca grande, the galeón real, the Great Ship) — the broadest hull on the
 *             chart: a blunt raised forecastle, a wide waist and a towering after-castle in two steps,
 *             its stern squared off flat.
 *   fore-5    a capital fore-and-aft hull (the galleass, the great junk, the ō-atakebune) — long and
 *             full, a short ram, a SPONSON of oar-ports or castle along both sides amidships, a rounded stern.
 *   fore-6    the great galley (the Baştarda-i Hümayun) — the longest, slimmest hull: a long ram, an
 *             outrigger of oars down the whole waist, a raised poop at the stern.
 */
function waveAHullPath(shape: ClassShape, l: number): string {
  if (shape === 'square-1') {
    const b = l * 0.4
    return mirrored([[0, -l], [b * 0.7, -l * 0.6], [b, -l * 0.1], [b, l * 0.75], [b * 0.85, l * 0.9], [0, l * 0.9]])
  }
  if (shape === 'square-2') {
    const b = l * 0.46
    return mirrored([[0, -l], [b * 0.6, -l * 0.78], [b * 0.8, -l * 0.62], [b, -l * 0.15], [b, l * 0.92], [0, l * 0.92]])
  }
  if (shape === 'square-4') {
    const b = l * 0.5
    return mirrored([[0, -l], [b * 0.18, -l * 0.86], [b * 0.6, -l * 0.74], [b * 0.78, -l * 0.64], [b, -l * 0.2],
      [b, l * 0.4], [b * 1.15, l * 0.48], [b * 1.15, l * 0.97], [0, l * 0.97]])
  }
  if (shape === 'fore-3') {
    const b = l * 0.3
    return mirrored([[0, -l], [b * 0.35, -l * 0.82], [b * 0.9, -l * 0.7], [b, -l * 0.3], [b, l * 0.55], [b * 0.75, l * 0.9], [0, l]])
  }
  if (shape === 'square-5') {
    const b = l * 0.5
    return mirrored([[0, -l], [b * 0.16, -l * 0.88], [b * 0.55, -l * 0.78], [b * 0.8, -l * 0.66], [b, -l * 0.3],
      [b, l * 0.3], [b * 1.08, l * 0.38], [b * 1.08, l * 0.62], [b * 1.14, l * 0.7], [b * 1.14, l * 0.97], [0, l * 0.97]])
  }
  if (shape === 'square-6') {
    const b = l * 0.51
    return mirrored([[0, -l], [b * 0.45, -l * 0.9], [b * 0.85, -l * 0.74], [b, -l * 0.5], [b, l * 0.25],
      [b * 1.06, l * 0.33], [b * 1.06, l * 0.55], [b * 1.12, l * 0.62], [b * 1.12, l], [0, l]])
  }
  if (shape === 'fore-5') {
    const b = l * 0.34
    return mirrored([[0, -l], [b * 0.4, -l * 0.86], [b, -l * 0.62], [b, -l * 0.42], [b * 1.3, -l * 0.36],
      [b * 1.3, l * 0.36], [b, l * 0.42], [b, l * 0.72], [b * 0.7, l * 0.92], [0, l * 0.98]])
  }
  if (shape === 'fore-6') {
    const b = l * 0.24
    return mirrored([[0, -l], [b * 0.3, -l * 0.78], [b, -l * 0.66], [b * 1.5, -l * 0.6], [b * 1.5, l * 0.6],
      [b, l * 0.66], [b, l * 0.78], [b * 1.3, l * 0.84], [b * 1.3, l * 0.97], [0, l * 0.97]])
  }
  // fore-4
  const b = l * 0.36
  return mirrored([[0, -l], [b * 0.8, -l * 0.7], [b, -l * 0.4], [b * 1.25, -l * 0.3], [b * 1.25, l * 0.3], [b, l * 0.4],
    [b, l * 0.8], [b * 0.6, l * 0.95], [0, l * 0.95]])
}

/**
 * 0310 — THE CARGO SHIP (owner, 2026-11-05: *"cargo ship? with different graphics. npc like merchants but
 * different."*). WIDE AND DEEP-BELLIED: a blunt bow and a beam four fifths of her half-length, which no
 * merchant has. A HIGH STERN: the waist tucks in and the after-castle steps out past the belly, ending in a
 * flat transom, so she is widest aft and reads as a tub with a castle on it at 18 px.
 *
 * NO HOLE IN HER (W0a): 0310's crown was cut out of the deck, 5.9 x 5 px at 1x, three points a pixel and a half
 * wide, and read as mush. What names her at 1x is two solid bars (`kindMarkPath`); the crown stays on her card.
 */
function cargoHullPath(l: number): string {
  const b = l * 0.8
  const hull = mirrored([[0, -l], [b * 0.56, -l * 0.92], [b * 0.88, -l * 0.66], [b, -l * 0.24], [b, l * 0.22],
    [b * 0.9, l * 0.42], [b * 1.08, l * 0.5], [b * 1.08, l], [0, l]])
  return hull
}

/**
 * 0331 — THE NAVY SHIP (W12, docs/WORLD_POWERS.md section 9): A LONG DART. A sharp bow, a beam 0.34 of her half-length, and a stern SWEPT back to two points,
 * so she reads as an arrow at 1x where the cargo ship reads as a tub. The design's 0.32 left the 2 px stripe almost her whole deck at 1x, and her colour with it; 0.36 and up fall under the
 * 20 % silhouette law against a nau at 1x (0.11 and 0.10, tests/map.kinds.spec.ts). 0.34 clears it, 0.27 at 1x and 0.24 at 2x.
 */
function navyHullPath(l: number): string {
  const b = l * 0.34
  return mirrored([[0, -l], [b * 0.62, -l * 0.55], [b, -l * 0.1], [b, l * 0.55], [b * 1.5, l], [b * 0.45, l * 0.72], [0, l * 0.72]])
}

/**
 * 0339 — THE PIRATE SHIP (W17, docs/WORLD_POWERS.md section 9: "crescent, forked stern"): A FISH. A raked bow that fills out fast to a full forebody (beam 0.46 of her
 * half-length, forward of amidships), a body that tapers to a narrow waist aft (0.4 of the beam), and a stern FORKED into two tips with a deep notch between them (the
 * notch's floor at 0.7 of her half-length, the tips 1.1 beams out), so she reads as a fish with a crescent tail at 1x where the navy is a straight dart and the cargo ship a tub.
 * The full bow and the pinched waist are what part her from the long parallel-sided capital hulls (fore-5, the galleass). tests/map.kinds.spec.ts measures her against
 * every other hull: at least 20 % of her area differs at 1x and 2x.
 */
function pirateHullPath(l: number): string {
  const b = l * 0.46
  return mirrored([[0, -l], [b * 0.55, -l * 0.78], [b, -l * 0.45], [b * 0.9, -l * 0.05], [b * 0.4, l * 0.55], [b * 1.1, l], [b * 0.5, l * 0.85], [0, l * 0.7]])
}

/**
 * THE MARK A KIND WEARS ON HER DECK, centred on her hull, bow up, solid (never a hole). `bars`: two bars across
 * the beam, each 0.36 of her half-length thick (2.1 px at the cargo ship's 5.8, so never under 2 px at her
 * `minHalfLength`), kept just inside the hull's outline so her keyline still runs round her. `stripe` (0331): one
 * stripe bow to stern, 2 px wide at her `minHalfLength`, down the middle of a beam of 4.8 px. `x` (0339): two bars
 * crossed at her centre, each 0.3 of her half-length thick (2.1 px at the pirate ship's 7) and 0.9 of it long; the
 * pirate merchant (0341) wears the same X at the same floor.
 */
export function kindMarkPath(mark: KindMark, halfLength: number): string {
  const l = halfLength
  const w = l * 0.8 * 0.86
  const t = l * 0.36
  const bar = (top: number) => `M${-w} ${top}L${w} ${top}L${w} ${top + t}L${-w} ${top + t}Z`
  switch (mark) {
    case 'bars':
      return bar(l * 0.12) + bar(l * 0.12 + t + l * 0.1)
    case 'stripe': {
      const half = l / 7
      return `M${-half} ${-l * 0.62}L${half} ${-l * 0.62}L${half} ${l * 0.62}L${-half} ${l * 0.62}Z`
    }
    case 'x': {
      // Each arm is a rectangle (half-length a along the arm, half-thickness h across it) turned by ±45°: its four corners, listed round.
      const a = l * 0.45
      const h = l * 0.15
      const s = Math.SQRT1_2
      const arm = (sign: 1 | -1) => {
        const pts: readonly (readonly [number, number])[] = [
          [-a, -h],
          [a, -h],
          [a, h],
          [-a, h],
        ]
        return 'M' + pts.map(([x, y]) => `${(x * s - sign * y * s).toFixed(3)} ${(sign * x * s + y * s).toFixed(3)}`).join('L') + 'Z'
      }
      return arm(1) + arm(-1)
    }
  }
}

/** One hull of a fleet's mark: which class, how long, and where she sits in the group — the offset
 *  in CSS px, in the FLEET'S OWN FRAME (bow up, −y), so the layer's one `rotate` turns the whole
 *  formation onto her course. */
export interface HullMark {
  readonly cls: HullClass | null
  readonly halfLength: number
  readonly dx: number
  readonly dy: number
}

/**
 * HOW MANY HULLS A GROUP EVER DRAWS — three, and the fourth is not a mark that was forgotten.
 *
 * A fleet holds one to eight hulls (0021). Three is the most a mark can SAY without being told:
 * one, two and three are read at a glance, and past that any count has to be counted — a four-hull
 * fleet and an eight-hull fleet would be two pictures nobody could tell apart, so the mark would be
 * promising a precision it cannot deliver. So the group says ONE, TWO, or A SQUADRON, which is
 * true of every fleet of four and over, and the sheet says how many (the fleet tray, the merchant
 * card). `docs/MAP_ATMOSPHERE.md` §4: no mark that needs a legend, and no mark that needs counting.
 *
 * It is also the ink budget. The roster is about to grow tenfold — ~400 merchants on the water —
 * and three is the ceiling on what that multiplies by.
 */
export const HULL_GROUP_MAX = 3

/**
 * THE FORMATION — the flagship leading and the rest on her quarters, in units of the group's own
 * longest hull, in the fleet's own frame (bow up).
 *
 * THE FIRST PLACE IS THE ORIGIN, WHICH IS THE WHOLE REASON THIS IS SAFE. A one-hull fleet is drawn
 * at the served position to the pixel, exactly where she was drawn before row 120 — so the hit
 * test (`GLYPH.hitRadius`, ./hitTest.ts), the label anchor and the framing all go on reading one
 * position and none of them had to learn about a group.
 *
 * DETERMINISTIC, AND NOT BY HASHING ANYTHING. ./liveWorld.ts's `berthSlotOf` had to derive a
 * berth from a merchant's own id because a first cut took it from her place in the served list, and
 * hulls then moved whenever a neighbour docked. The lesson is the one applied here, and it is
 * applied by having NO free parameter at all: a fleet's arrangement is a pure function of her hull
 * list and her heading, both of which are hers. Nothing about another fleet appearing, leaving or
 * being selected can reach it, so there is no value to keep stable between reads.
 *
 * ±0.95 across and 1.35 astern leaves daylight between the two quarters at every class (a hull's
 * widest beam is 0.58 of her half-length, so the two astern are 1.90 apart on centres and 1.32
 * clear), and the keyline every hull already wears in the sea colour separates them where a turn
 * brings them together.
 */
const HULL_GROUP_PLACES: readonly { readonly ax: number; readonly ay: number }[] = [
  { ax: 0, ay: 0 },
  { ax: 0.95, ay: 1.35 },
  { ax: -0.95, ay: 1.35 },
]

/**
 * WHEN A GROUP STOPS BEING A GROUP AND BECOMES WEATHER — in chart units (degrees of longitude) per
 * CSS pixel, which is what `./FleetsLayer.tsx` is handed and, it turns out, the right measure.
 *
 * 0.115 °/px. Above it (pulled further back) a fleet draws her FLAGSHIP ALONE: the class channel
 * survives the collapse — a nau is still a big mark on the globe, which costs one mark either way
 * — and only the count channel is given up, because the count is what multiplies the ink.
 *
 * WHY A DENSITY AND NOT A SPAN. The other zoom rules on this chart are spans in degrees
 * (`LABEL_SPAN_LIMIT`, `SEA_NAME_SPAN_LIMIT`, `PORT_TIER_BANDS` in ./chartView.ts) because they
 * decide WHICH FEATURES OF THE WORLD are on the sheet, and that is a fact about the world. This
 * rule is about whether a mark's own parts are still telling them apart on the GLASS, and glyphs
 * are pixel-constant here (this file's header: "the paper scales, the marks on it do not"). A span
 * limit would therefore collapse the group on a phone and leave it drawn on a 1280 sheet showing
 * the same water at three times the room — the same picture judged two ways. Degrees per pixel is
 * the same judgement on both.
 *
 * THE NUMBER: 45° across a 390 px phone. 45° is `PORT_TIER_BANDS`' own boundary between "a sea"
 * and "the world" — the zoom at which this chart already decides it is looking at too much world
 * to draw the middling harbours — and 390 px is the narrowest glass the UI promises
 * (docs/UI_DIRECTION.md §6). So the group is drawn while the chart is looking at a coast or a sea
 * and not while it is looking at the world, and at 1280 px that same density is ~148° of span,
 * because 1280 px of glass really can hold three times the hulls.
 *
 * MEASURED, on the merchants-on world served by tests/npcOn.fixture.ts (76 merchant fleets,
 * `vite preview`, chromium, 2026-10-11), by `tests/map.hulls.spec.ts`:
 *
 *   390 px, opening frame   0.0382 °/px   13 merchant marks on the glass, 7 of them several hulls
 *   1280 px, same world     0.0116 °/px    7 marks, 5 of them several
 *   390 px, pulled to the globe             76 marks on the glass, EVERY ONE of them one hull
 *
 * That last row is the number this rule exists for: at the globe the sheet holds every merchant
 * there is, and three hulls each would be 228 marks on a 390 px phone. One each is 76, which is
 * what it was before row 120.
 *
 * THE 45 IS QUOTED, NOT OWNED — ./chartView.ts decides the tier bands and this file decides how a
 * mark is drawn. It is not imported because that would point the ink at the view, which is the
 * wrong way round for a file whose header says every number in it is a size; if the band ever
 * moves, this comment is the thread back. Named as a seam rather than tidied, the way
 * docs/NO_SPAGHETTI.md §7 asks.
 */
/**
 * THE LADDER HAS TWO RUNGS AND NO THIRD: hull silhouettes and squadrons · flagship only. Row 125's
 * third rung — past three times this density a fleet became an EMBER, a dot with a light and no
 * hull — was retired 2026-10-14 (owner: *"show ships when zoomed out"*): a ship is a ship at every
 * zoom, and what the widest sheet does with hundreds of them is thin them to one per cell
 * (./shipMarks.ts), never turn them into dots.
 */
export const HULL_GROUP_MAX_UNITS_PER_PX = 45 / 390

/**
 * A FLEET'S MARK — which hulls are drawn, how big each is, and where each sits, in CSS px in her
 * own frame. THE ONE ARRANGEMENT, for your fleets and for the merchants alike.
 *
 * An EMPTY list draws one class-less hull at the origin, which is the mark this chart drew before
 * row 120: a fleet the server said nothing about hulls for is still a fleet, and she is not
 * un-drawn and not guessed at.
 */
export function hullGroup(hulls: readonly (HullClass | null)[], unitsPerPx: number): readonly HullMark[] {
  const grouped = Number.isFinite(unitsPerPx) && unitsPerPx <= HULL_GROUP_MAX_UNITS_PER_PX
  const drawn = hulls.length === 0 ? [null] : hulls.slice(0, grouped ? HULL_GROUP_MAX : 1)
  // THE GROUP IS SPACED OFF ITS LONGEST HULL, so a barca leading two naus is not run down by them.
  const unit = Math.max(...drawn.map(hullHalfLengthOf))
  return drawn.map((cls, i) => ({
    cls,
    halfLength: hullHalfLengthOf(cls),
    dx: HULL_GROUP_PLACES[i].ax * unit,
    dy: HULL_GROUP_PLACES[i].ay * unit,
  }))
}

/**
 * THE HALO ROUND A FLEET OF YOURS — ONE circle for the whole group, in her own frame, in CSS px.
 *
 * The halo is how YOURS stays loud (docs/MAP_ATMOSPHERE.md §5: the merchants have none), and it is
 * the sea-coloured ground that keeps a hull legible where she crosses the land. So it has to hold
 * the hulls that are actually drawn: one circle on the group's centre, wide enough to enclose every
 * hull in it. A SINGLE hull gives back the circle that was there before row 120 to the pixel — the
 * centre is the origin and the radius `fleetHaloRadius` — because her offset is the origin and her
 * halo is `fleetHaloRadius / shipHalfLength` of her length, which for the class-less hull is 4
 * (8 before the 2026-10-14 halving).
 *
 * ONE CIRCLE AND NOT THREE, decided rather than defaulted: three circles at 70% sea would compound
 * where they overlap and their three gold rings would cross, which is a cluster of bubbles and not
 * a fleet. One ring round a squadron says the thing the halo exists to say, once. The cost is
 * stated: a player's three carracks wear a ~23 px disc (~46 before the halving), the largest mark
 * this chart draws — and that is the biggest thing a house can put on the water, there are never
 * many of them, and it is hers.
 */
export function hullGroupHalo(marks: readonly HullMark[]): { readonly cx: number; readonly cy: number; readonly r: number } {
  const halo = (halfLength: number) => (halfLength * GLYPH.fleetHaloRadius) / GLYPH.shipHalfLength
  const cx = marks.reduce((s, m) => s + m.dx, 0) / marks.length
  const cy = marks.reduce((s, m) => s + m.dy, 0) / marks.length
  const r = Math.max(...marks.map((m) => Math.hypot(m.dx - cx, m.dy - cy) + halo(m.halfLength)))
  return { cx, cy, r }
}

/** What a fleet's mark is made of, worked out once: her hulls, the circle round them, and the aftermost point drawn. */
export interface FleetMark {
  readonly marks: readonly HullMark[]
  readonly halo: { readonly cx: number; readonly cy: number; readonly r: number }
  /** Each hull's outline, in `marks`' order. THE FLAGSHIP'S CARRIES THE COUNT MARK (./shipShapes.ts `fleetCountMark`): the ships
   *  her mark does not draw are more shapes of the same path, so a fleet of several costs the sheet no element more. */
  readonly paths: readonly string[]
  /** How the ships not drawn are said astern, or null when every ship is drawn. */
  readonly count: CountMark | null
  /** How many ships she is. */
  readonly ships: number
}

const fleetMarks = new WeakMap<readonly (HullClass | null)[], Map<number, FleetMark>>()
const NO_HULLS: readonly (HullClass | null)[] = []

/**
 * A FLEET'S MARK, KEPT (2026-11-16). `hullGroup` and `hullGroupHalo` are pure in her hull list, in whether the glass
 * groups (`HULL_GROUP_MAX_UNITS_PER_PX`) and in her kind's floor (`minHalfLength`), so the answer is kept on the list
 * itself: a model's hull lists live from one read to the next, and every zoom step and pan in between re-renders about
 * 1,500 fleets without building one array. A new read brings new lists, and the old answers go with the old lists.
 */
export function fleetMark(hulls: readonly (HullClass | null)[] | undefined, unitsPerPx: number, minHalfLength: number): FleetMark {
  const list = hulls ?? NO_HULLS
  const grouped = Number.isFinite(unitsPerPx) && unitsPerPx <= HULL_GROUP_MAX_UNITS_PER_PX
  const key = minHalfLength * 2 + (grouped ? 1 : 0)
  let byKey = fleetMarks.get(list)
  if (!byKey) {
    byKey = new Map()
    fleetMarks.set(list, byKey)
  }
  let mark = byKey.get(key)
  if (!mark) {
    const marks = hullGroup(list, grouped ? 0 : Number.POSITIVE_INFINITY).map((m) => (m.halfLength >= minHalfLength ? m : { ...m, halfLength: minHalfLength }))
    const ships = Math.max(list.length, 1)
    const more = fleetCountMark(ships, marks.length, marks[0].halfLength, Math.max(...marks.map((m) => m.dy + m.halfLength)))
    mark = {
      marks,
      halo: hullGroupHalo(marks),
      paths: marks.map((m, i) => hullPath(m.cls, m.halfLength) + (i === 0 && more !== null ? more : '')),
      count: countMarkOf(ships, marks.length),
      ships,
    }
    byKey.set(key, mark)
  }
  return mark
}

/**
 * THE ARROWHEAD (row 90) — an open chevron whose TIP is the origin, pointing UP (−y), `halfWidth`
 * px each side. Placed and turned like the ship, so the water ahead ends in a point that says
 * where the passage is going. Open, not filled: it sits on the destination ring and must not
 * read as a fifth mark.
 */
export function arrowPath(halfWidth: number): string {
  const w = halfWidth
  return `M${-w} ${w * 1.4}L0 0L${w} ${w * 1.4}`
}

/** Degrees clockwise from north for the SVG `rotate()` that turns a bow-up glyph to point from
 *  `from` toward `to`, in chart units (y grows downward). Null when the two points coincide. */
export function headingDeg(from: { x: number; y: number }, to: { x: number; y: number }): number | null {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (dx === 0 && dy === 0) return null
  return (Math.atan2(dy, dx) * 180) / Math.PI + 90
}

/** `size_tier` as this file uses it: 1–5, and never NaN. Out-of-range or missing tiers CLAMP rather
 *  than vanish — bad data must not silently un-draw a port. One coercion, so the size ramp and the
 *  weight ramp below can never disagree about what tier a port is. */
function tierOf(sizeTier: number): number {
  return Number.isFinite(sizeTier) ? Math.min(5, Math.max(1, sizeTier)) : 3
}

/**
 * HOW BIG A PORT'S MARK IS, FOR ITS SIZE — the second half of the answer to 224 harbours (the
 * first is which ones wear their full mark at this zoom, and which are dots: PORT_TIER_BANDS in
 * ./chartView.ts).
 *
 *   tier 1 → 0.60×   tier 2 → 0.80×   tier 3 → 1.00×   tier 4 → 1.20×   tier 5 → 1.40×
 *
 * Against the quiet mark's 7.2 px width: 5.8 px for a small harbour, 7.2 for a middling one, 10.1
 * for a great one. Linear across the whole range, so a tier the world does not use today still
 * lands somewhere sensible.
 *
 * WHY THE RAMP WIDENED (2026-08-23). It was `0.7 + 0.12 × (tier − 1)`, and MEASURED on the running
 * chart at 390 px that drew a tier-3 mark 6.77 px wide against a tier-5 at 8.50 px — a 1.26× step
 * between two shapes otherwise identical in weight and in colour. 214 harbours drawn 26% apart is
 * 214 things said with equal emphasis, which emphasises nothing. Across the tiers the seeded world
 * actually uses (2, 3 and 5) the step is now 1.75×: a difference you read, rather than one you
 * could measure if it occurred to you to try.
 *
 * Size is only HALF the hierarchy. `portStrokeWidth` carries the other half — two channels, one
 * column, and no new idea of what makes a port important.
 */
export function portMarkScale(sizeTier: number): number {
  return 0.4 + 0.2 * tierOf(sizeTier)
}

/**
 * HOW FIRMLY A PORT'S MARK IS DRAWN, FOR ITS SIZE — the second channel, off the same column.
 *
 *   tier 1 → 0.70 px   tier 2 → 0.92 px   tier 3 → 1.14 px   tier 4 → 1.36 px   tier 5 → 1.58 px
 *
 * A great harbour is drawn with a firmer pen than a roadstead. It compounds with the size ramp
 * instead of competing with it: from tier 2 to tier 5 the mark grows 1.75× and its line thickens
 * 1.72×, so the great ports separate at a glance while the small ones stay perfectly legible.
 *
 * WHAT WAS REJECTED, and why. The obvious second channel is INK — fainter for a smaller port. It
 * was measured and dropped: the coast is now a real body (2.09 : 1 on the sea, see src/index.css)
 * and a hollow mark faded to ~55% ink sits on that land at 1.45 : 1, so the hierarchy would have
 * been bought by making the small ports hard to see, which is the opposite of the job. FILLING the
 * great ports was rejected more firmly still: a filled mark already MEANS "a fleet of yours is here
 * or bound here" (§E.5's loud/quiet split, ./PortsLayer.tsx), and a second meaning on one channel
 * is how a chart comes to need a legend.
 *
 * In CSS pixels like every other number in this file, and drawn with `vector-effect:
 * non-scaling-stroke`, so a hairline stays a hairline at 20×.
 */
export function portStrokeWidth(sizeTier: number): number {
  return 0.7 + 0.22 * (tierOf(sizeTier) - 1)
}

/**
 * A triangle centred on (x, y), apex up — the port mark. Slightly top-heavy (0.6 of the height
 * above the centre, 0.4 below) so its visual centre of mass sits on the coordinate rather than
 * above it.
 */
export function trianglePath(x: number, y: number, halfWidth: number, height: number): string {
  const up = height * 0.6
  const down = height * 0.4
  return `M${x} ${y - up}L${x + halfWidth} ${y + down}L${x - halfWidth} ${y + down}Z`
}

/**
 * A lozenge (diamond) centred on (x, y) — the SEA-PLACE mark (0036). A different SHAPE, not a
 * different weight or ink: the triangle already means "a town with a quay", and both of the other
 * channels are spoken for (weight = a fleet of yours is using it, ink was rejected for the small
 * ports — see portStrokeWidth's header). Symmetric about the coordinate because a bank or a strait
 * IS the coordinate — there is no town above the waterline for the mark to sit under. Sized off
 * the same ramps as the triangle, so the two families rank together at every zoom.
 */
export function lozengePath(x: number, y: number, halfWidth: number, height: number): string {
  const half = height * 0.5
  return `M${x} ${y - half}L${x + halfWidth} ${y}L${x} ${y + half}L${x - halfWidth} ${y}Z`
}

/**
 * HOW BRIGHT THIS HARBOUR BURNS, 0..1, from its `size_tier` (owner row 125). Linear between the
 * tiers the world actually uses rather than a curve: the tiers are already an editorial judgement
 * about how big a place is, and bending them again here would be this file having an opinion about
 * geography, which is `docs/MAP_ATMOSPHERE.md`'s rule against a second authority.
 */
export function harbourLightStrength(sizeTier: number): number {
  const t = Math.max(1, Math.min(5, Number.isFinite(sizeTier) ? sizeTier : 1))
  return (t - 1) / 4
}

/**
 * THE DENSITY SCALE — how big a mark that is a PICTURE (a hull, a harbour's light, the shallows) is drawn
 * on this glass, 1 down to `WIDE_SCALE.floor` (owner, 2026-11-14: *"fix the graphics overall, especially
 * map. it is weird"*).
 *
 * THE FAULT IT ENDS. Every one of those marks had one size in pixels at every zoom. That is right while
 * the chart looks at a coast and wrong once it looks at the world: on a 390 px phone the whole world is
 * 0.92 degrees a pixel, so a 14 px hull was 13 degrees long (bigger than Spain), 60 harbour lights 14 px
 * wide fused into one cream blot over Europe, and the 40 px shallows made a blue tube of every coast.
 * A 1280 px glass showing the same world has three times the room and did not have the fault, which is
 * why the scale reads the DENSITY (degrees a pixel) and not the span: the same water on a wide glass
 * keeps its marks.
 *
 * THE RULE. Full size while a phone holds 20 degrees or less (a coast), then falling evenly on the zoom's
 * own (log) scale to the floor at the whole world on that phone: 0.83 at 45 degrees (a sea), 0.69 at 90,
 * 0.54 at 180. A 1280 px glass reaches 0.72 at the whole world and no lower. One function, read by ./FleetsLayer.tsx (the merchants' hulls and their lamps),
 * the harbour lights below and ./CoastlineLayer.tsx (the shallows): nothing else may shrink a mark.
 * What is NOT scaled, on purpose: a fleet of yours (she is the thing you look for), a harbour's dot and
 * triangle, a battle's ring and every name: those are signs, and a sign keeps its size.
 */
export const WIDE_SCALE = { fromUnitsPerPx: 20 / 390, toUnitsPerPx: 360 / 390, floor: 0.4 } as const
export function wideScale(unitsPerPx: number): number {
  if (!Number.isFinite(unitsPerPx) || unitsPerPx <= WIDE_SCALE.fromUnitsPerPx) return 1
  const t = Math.min(1, Math.log(unitsPerPx / WIDE_SCALE.fromUnitsPerPx) / Math.log(WIDE_SCALE.toUnitsPerPx / WIDE_SCALE.fromUnitsPerPx))
  return 1 - (1 - WIDE_SCALE.floor) * t
}

/** The halo radius for a harbour light, in chart units. The brightest tier gets the widest bloom;
 *  `harbourLightTierSpread` is how much of the halo is tier-dependent and how much every harbour
 *  gets for free — a tier-1 spark is still a light, just a small one. */
export function harbourLightHalo(sizeTier: number, unitsPerPx: number): number {
  const base = GLYPH.portDotRadius * GLYPH.harbourLightHaloScale
  const lit = 1 - GLYPH.harbourLightTierSpread + GLYPH.harbourLightTierSpread * harbourLightStrength(sizeTier)
  return base * lit * unitsPerPx * wideScale(unitsPerPx)
}

/**
 * THE MIDDLE RING of a harbour light — between the bloom and the core, and the reason the mark
 * reads as a lit thing rather than a fuzzy dot (owner row 125, corrected 2026-10-12). Scaled by the
 * same tier strength as the bloom, so a great entrepôt grows at both steps together and the falloff
 * keeps its shape at every size.
 */
export function harbourLightGlow(sizeTier: number, unitsPerPx: number): number {
  const base = GLYPH.portDotRadius * GLYPH.harbourLightGlowScale
  const lit = 1 - GLYPH.harbourLightTierSpread + GLYPH.harbourLightTierSpread * harbourLightStrength(sizeTier)
  return base * lit * unitsPerPx * wideScale(unitsPerPx)
}
