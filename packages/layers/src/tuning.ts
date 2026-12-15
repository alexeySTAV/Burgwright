// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Every M2 tunable in one place (M2 §4 "Visual quality", "Historical size constants"; §8.2; §6.4).
// Each constant states the invariant it must keep. [VERIFY] marks historical-plausibility values that
// Alexey (setting knowledge) and the M2 agent (plausibility) confirm before M2 is done.
import { streamFor } from "@burgwright/core";

// --- Robustness (§9b) -------------------------------------------------------------------------
/** Deterministic attempts per feature before a strategy refuses. [OVERRIDE IF NEEDED] */
export const MAX_ATTEMPTS = 8;

// --- Planner / size model (§7.1, §8.2) -----------------------------------------------------------
/** Below this population the planner builds a village. Invariant: a village of this size still has
 *  one church and a few dozen farms; towns start at market-town size. [VERIFY] */
export const VILLAGE_MAX_POPULATION = 800;
/** Largest population organic.* accepts (measured against §13; lowered if the target is missed). */
export const ORGANIC_MAX_POPULATION = 80_000;
/** People per household. Invariant: a pre-industrial household is 4–6 people. [VERIFY] */
export const HOUSEHOLD_SIZE = { village: 5.0, town: 4.5 } as const;
/** Households per residential lot. Invariant: a lot holds 1–2 households; denser in the core. [VERIFY] */
export const HOUSEHOLDS_PER_LOT = { core: 1.8, suburb: 1.2 } as const;
/** Share of village households that farm; the rest live in cottages. Invariant: most farm. [VERIFY] */
export const VILLAGE_FARM_SHARE = 0.85;
/** Share of town lots that are civic, religious or open (shops are `shop=1` on residential plots, Amendment 23). Invariant: a minority. [VERIFY] */
export const NON_RESIDENTIAL_SHARE = 0.04;
/** Built area = lots × mean lot area / this. Invariant: gross density of a walled town is about
 *  150–300 people/ha, of a village 10–40 people/ha. [VERIFY] */
export const BUILT_FRACTION = 0.65;
/** Outside the envelope, lots grow only along approach roads, at most this share of all lots, each
 *  arm at most SUBURB_ARM_RCORE × R_core long (amendment 1 §6.5.1 step 6). [VERIFY] */
export const SUBURB_SHARE = 0.12;
export const SUBURB_ARM_RCORE = 0.5;
/** walls: "auto" builds a wall from this population. Invariant: most towns past market-town size
 *  were walled. [VERIFY] */
export const WALLS_AUTO_POPULATION = 2_000;
/** A cathedral from this population; about one parish church per PARISH_POPULATION. [VERIFY] */
/** Share of `castleSite: auto` draws that give a central castle (castle-town; FR-34) [VERIFY]. */
export const CASTLE_CENTRAL_SHARE = 0.5;
/** Central castle: candidates within this share of R_core of the approach-route minimum; plaza polygon within CASTLE_PLAZA_MAX_M of the castle, at least CASTLE_PLAZA_MIN_M. */
export const CASTLE_CENTRAL_RCORE = 0.25;
/** Edge castle: its distance from the market as a share of the envelope radius (the footprint then wraps it; INV-T2). */
export const CASTLE_EDGE_RADIUS = 0.55;
export const CASTLE_PLAZA_MAX_M = 250;
export const CASTLE_PLAZA_MIN_M = 100;
/** Castle area (m², FR-34, Amendment 27): P < CASTLE_SMALL_P 0.5–2 ha, above 1.5–6 ha, rising with P. */
export const CASTLE_SMALL_P = 5_000;
export const CASTLE_AREA_SMALL: readonly [number, number] = [5_000, 20_000];
export const CASTLE_AREA_LARGE: readonly [number, number] = [15_000, 60_000];
/** Open esplanade round a castle (m from its wall, a `yard` lot tagged esplanade=1): 15-30 m, drawn per castle (FR-34, Amendment 28; RF R14, inferred from Lincoln). INV-T2 measures from its outer edge. */
export const ESPLANADE_MIN_M = 15;
export const ESPLANADE_MAX_M = 30;
/** The castle's esplanade width (m), from stream [seed, layer, "esplanade", castleId]. */
export function esplanadeWidth(seed: string, layer: string, castleId = "castle"): number {
  return streamFor(seed, layer, "esplanade", castleId).float(ESPLANADE_MIN_M, ESPLANADE_MAX_M);
}
export const CATHEDRAL_POPULATION = 20_000;
export const PARISH_POPULATION = 3_000;
/** Share of the population in a requested shantytown. Invariant: a small minority. [VERIFY] */
export const SHANTY_SHARE = 0.06;
/** A village church from this population (§6.5.3). [VERIFY] */
export const VILLAGE_CHURCH_POPULATION = 150;
/** CityParams port + coast from this population also gets a harbour basin (§6.7). [VERIFY] */
export const HARBOUR_BASIN_POPULATION = 5_000;

// --- Crossings (§6.4) ----------------------------------------------------------------------------
/** Demand-driven crossings (§6.4, amendment 8). Source: docs/research/medieval-bridges.md. All values [VERIFY]. */
export const BRIDGE_PARAMS = {
  /** Water classes by width at the site (m): minor < minorMaxM; small ≤ smallMaxM; medium ≤ mediumMaxM; large ≤ largeMaxM; else great. */
  minorMaxM: 8, smallMaxM: 30, mediumMaxM: 100, largeMaxM: 300,
  /** Budget cost by class and the monopoly multiplier. Invariant: cost is non-decreasing in width. */
  cost: { minor: 0, small: 1, medium: 4, large: 10, great: 30 },
  monopoly: { minor: 1, small: 1, medium: 1, large: 2, great: 3 },
  /** Population needed for the first bridge, by class (a trunk road lowers medium and large). Great needs a capital. */
  popMin: { small: 300, medium: 2_000, large: 8_000, great: 30_000 },
  popMinTrunk: { small: 300, medium: 800, large: 4_000, great: 30_000 },
  /** Budget points per person for further bridges: P / budgetPop. */
  budgetPop: 3_000,
  /** Approach crossings closer than this (m) merge into one demand. */
  mergeM: 400,
  /** A through demand must lie this far (m) along the river from every existing bridge. */
  throughApartM: 1_000,
  /** Spacing along the centreline: max(spacingMinM, spacingPerWidth × w); small rivers (class small) spacingSmallM. */
  spacingMinM: 200, spacingPerWidth: 4, spacingSmallM: 120,
  /** A second bridge over a large river needs this population. */
  secondLargePop: 15_000,
  /** Straddle: smaller bank holds this many people; no bridge within axisM of the bank's main-street axis. */
  straddleBankPop: 600, axisM: 250,
  /** District: a built district across the water holds this many people. */
  districtPop: 1_200,
  /** Timber if w < timberMaxW or P < timberMaxPop, else stone. */
  timberMaxW: 20, timberMaxPop: 3_000,
  /** Fallbacks: ford for w ≤ fordMaxW (non-trunk); pontoon for w > pontoonMinW on a trunk road with P ≥ pontoonPop. */
  fordMaxW: 30, pontoonMinW: 100, pontoonPop: 15_000,
  /** Sites within this distance (m) of a demand's ideal point are scored. */
  siteReachM: 300,
  /** Site score weights: −w/w_min − dMain·dMainW/100 + onRoute·routeW + nearCastleMarket·nearW. */
  dMainW: 0.5, routeW: 0.5, nearW: 0.3, nearM: 150,
} as const;
/** Ford width limit (kept for callers that need it). */
export const FORD_MAX_RIVER_WIDTH_M = BRIDGE_PARAMS.fordMaxW;
/** Half-window along the bank searched for the narrowest crossing: max(3 × width, 150 m). */
export const crossingSearchM = (widthM: number): number => Math.max(3 * widthM, 150);

// --- Lot dimensions (§6.5.1 step 6, §6.5.3) ---------------------------------------------------------
/** Frontage width and depth ranges (m) per lot class. Invariant: the core is narrow and deep (burgage
 *  plots), suburbs wider and shallower, farms 20–40 × 60–120 m. [VERIFY] */
export const LOT_DIMS = {
  core: { width: [5.2, 7.2], depth: [20, 28] },
  suburb: { width: [8, 12], depth: [20, 32] },
  shanty: { width: [4, 7], depth: [8, 16] },
  farm: { width: [20, 40], depth: [60, 120] },
  cottage: { width: [10, 16], depth: [20, 35] },
} as const;
/** Share of town households living in the core (the rest in suburbs), for the lot target. [VERIFY] */
export const CORE_HOUSEHOLD_SHARE = 0.6;
/** Households per shantytown lot. [VERIFY] */
export const SHANTY_HOUSEHOLDS_PER_LOT = 1;

/** Kept town lots need at least this many kept neighbours within 50 m, else they are dropped as comb tips
 *  or strays (amendment 1: compact cores). Invariant: raising it tightens the outline, lowers lot yield. */
export const SPARSE_NEIGHBOURS = 10;

// --- Wealth (§6.5.5, §8.2) --------------------------------------------------------------------------
/** Wealth bonuses (§6.5.5): facing the market, on an approach or main street, on a port's waterfront. */
export const WEALTH_BONUS = { market: 0.2, street: 0.15, waterfront: 0.1 } as const;
/** Merchant-class threshold (§8.2): roughly the top 15–25% of core lots. [VERIFY] */
export const WEALTH_MERCHANT = 0.7;
/* Building-derivation constants (§6.6: REAR_WING_P, REAR_WING_DEPTH_M, BACKHOUSE_MIN_DEPTH_M, BACKHOUSE_P,
 * BACKHOUSE_COURT_M) live in packages/core/src/derive/rules.ts (core cannot import layers). Invariant they
 * serve: built cover 50–70% of core and 25–45% of suburb block area (test/built-cover.test.ts). */

/** One secondary market per this many people above MARKET_BASE_POPULATION, at most MARKET_EXTRA_MAX (FR-35, Amendment 27; RF R15). [VERIFY] */
export const MARKET_EXTRA_POPULATION = 2_000;
export const MARKET_BASE_POPULATION = 3_000;
export const MARKET_EXTRA_MAX = 5;
/** Secondary markets wanted for population P: clamp(floor((P − 3 000) / 2 000), 0, 5). */
export const extraMarkets = (P: number): number => Math.max(0, Math.min(MARKET_EXTRA_MAX, Math.floor((P - MARKET_BASE_POPULATION) / MARKET_EXTRA_POPULATION)));
/** Markets keep this far apart (m), the main market included; aim MARKET_SPACING, never under MARKET_SPACING_MIN (40 m, RF §7); a fish market lies within MARKET_WATER_REACH of water. [Amendment 27] */
export const MARKET_SPACING = 120;
export const MARKET_SPACING_MIN = 40;
/** A secondary market's centre lies within this many metres of the main market where a site allows (else any distance). */
export const MARKET_REACH_M = 420;
export const MARKET_WATER_REACH = 150;
/** A secondary market's merged lot area (m²). */
export const MARKET_AREA: readonly [number, number] = [600, 3000];
/** Median secondary-market area (m2, FR-35); each market draws its target from 600–3 000 around it. */
export const MARKET_AREA_MEDIAN = 1500;

// --- Served streets and bridges (§6.4, §6.5.1 step 9; amendment 7) ---------------------------------
/** A town bridge keeps only if each bridgehead has a kept lot this close (m): a bridgehead street stub (~70 m) plus a lot depth. Raised from 60 by amendment 7 step 18b2. [VERIFY] */
export const BRIDGE_LOT_REACH = 120;
/** A house-less connector street is removed with the lot-bearing stub it alone links when that stub has at most this many edges. [VERIFY] */
export const STUB_EDGES = 2;
/** Stub removals together may drop at most this share of a town's lots (the size target holds within 10%). [VERIFY] */
export const STUB_LOT_SHARE = 0.03;
/** ... and never below this share of the size target: 0.9 of the band plus ~3% for lots that are not counted residential (§13). [VERIFY] */
export const STUB_FLOOR = 0.93;
/**
 * Selection overshoot: town selection takes this multiple of the residential target as base plots, because
 * stub removal, served pruning and the market / civic lots that merge several plots take about 3% of the
 * residential frontage afterwards, so the finished count sits in the middle of the FR-21 band. [VERIFY]
 */
export const LOT_SELECT_BIAS = 1.03;
/** Infill (Step 19b3) stops once selected plus infill base-plot equivalents exceed the selection by this share of the target. [VERIFY] */
export const INFILL_OVER = 0.02;
/** The cover pass (FR-32) grows a civic lot to at most this multiple of its rule's largest area (§6.5.6: placement caps it at 1.3×). [VERIFY] */
export const CIVIC_COVER_CAP = 1.3;
/** A strip lot needs at least min(this, a quarter of its chord) metres of street front, else it is a back lot reaching the street through a wedge (INV-06). [VERIFY] */
export const FRONT_SPAN_M = 1.5;
/** A yard (subdivide remainder) drops arms narrower than this (m) that run along the block edge behind its
 *  strips: their land is freed (FR-32) and the block's lots stay one simple union (INV-L3; haussmann-city s16). */
export const YARD_ARM_M = 0.5;
/** ...and at least this long (m, half the arm's perimeter); shorter bits are corners, kept. */
export const YARD_ARM_LEN_M = 2;
/** A strip lot whose ring passes within this distance (m) of itself, with land on both sides, is pinched (a back
 *  lot reaching its front through a neck, grid-port s9): it keeps the part on its street (FR-32, INV-L1). */
export const LOT_NECK_M = 0.15;
/** Each side of a neck holds at least this much land (m²); less is a spike or a corner, not a neck. */
export const LOT_NECK_SIDE_M2 = 1;
/** A re-cut lot (§6.5.5) holds at least this share of its frontage's part of the run's base land, else the run
 *  keeps its base lots (a sliver at the run's wedge end, city s5). */
/** Courtyard house (FR-40, §6.6): a merchant house on a plot of at least this area (m2). */
export const COURTYARD_PLOT_MIN_M2 = 600;

// --- Households per slot (§6.5.5, Amendment 23/24) -------------------------------------------------
/** Household draw weights by street rank 1..4 (§6.5.5 table; spike weights). Invariant: cottages and row houses are the
 *  majority; merchant houses about 5% and inns about 3% of town households (RESEARCH §3). [VERIFY] */
export const HOUSEHOLD_WEIGHTS: readonly (readonly (readonly [string, number])[])[] = [
  [["shop-house", 50], ["row-house", 12], ["workshop", 8], ["cottage", 2], ["merchant", 12], ["inn", 4], ["smithy", 0], ["hall-house", 5]],
  [["shop-house", 30], ["row-house", 28], ["workshop", 20], ["cottage", 8], ["merchant", 4], ["inn", 4], ["smithy", 4], ["hall-house", 0]],
  [["shop-house", 12], ["row-house", 40], ["workshop", 15], ["cottage", 25], ["merchant", 0], ["inn", 0], ["smithy", 2], ["hall-house", 0]],
  [["shop-house", 0], ["row-house", 15], ["workshop", 10], ["cottage", 70], ["merchant", 0], ["inn", 0], ["smithy", 0], ["hall-house", 0]],
];
/** Planned wide plots: frontage ranges (m) of a merchant house and an inn, and the widest courtyard-aiming plot. [VERIFY] */
export const MERCHANT_W_M: readonly [number, number] = [10, 16];
export const INN_W_M: readonly [number, number] = [12, 22];
export const COURTYARD_W_MAX_M = 22;
/** Wharf mix on quay frontage (§6.6): merchant house, warehouse, shop house. [VERIFY] */
export const WHARF_MIX: readonly (readonly [string, number])[] = [["merchant", 40], ["warehouse", 30], ["shop-house", 30]];
/** A block between a street and a quay is cut as through plots when its depth is at most this multiple of the depth cap (§6.5.1 step 8). */
export const THROUGH_DEPTH_FACTOR = 1;
/** A smithy is weighted x2 within this distance (m) of a gate. */
export const SMITHY_GATE_M = 60;
/** Households that carry a ground-floor shop (`shop=1`). */
export const SHOP_HOUSEHOLDS: readonly string[] = ["shop-house", "merchant", "inn", "smithy", "hall-house"];

// --- Covered blocks (FR-32, INV-L3; amendment 12, Step 23e) ------------------------------------------
/** A block keeps the land of its street face within this distance (m) of its lots, plus every area its lots
 *  enclose; land farther out (fields beyond the town edge, along roads to the frame) is not block. [VERIFY] */
export const COVER_REACH_M = 4;
/** Freed block land with at least this much street frontage (m) and area (m²) becomes a garden (`yard`,
 *  `garden=1`) unless a neighbour on the same street takes it (FR-32). [VERIFY] */
export const GARDEN_MIN_FRONT_M = 4;
export const GARDEN_MIN_M2 = 40;
/** A neighbour on the same street takes freed frontage land up to this frontage length (m); wider gaps become gardens. [VERIFY] */
export const COVER_MERGE_FRONT_M = 6;
/** Freed land without frontage and larger than this (m²) is shared among the lots around it along their
 *  frontage bands, each lot reaching at most half-way across; smaller pieces go whole to the longest neighbour. [VERIFY] */
export const COVER_SPLIT_M2 = 25;

// --- Land-first footprint and main streets (§6.5.1 steps 3–4, Amendment 20, Step 28b) ------------------
/** Raster cell of the footprint growth and of main-street routing (m). */
export const FOOTPRINT_CELL_M = 8;
/** Growth cost multiplier of a water cell: growth may continue past water onto another bank, water is never footprint. [VERIFY] */
export const WATER_COST = 2.5;
/** Land steeper than this (rise/run) is never footprint (citadel cells excepted). */
export const FOOTPRINT_MAX_SLOPE = 0.12;
/** Growth may pass steep land at this cost multiplier (it is not added). [VERIFY] */
export const FOOTPRINT_STEEP_COST = 7;
/** Growth cost noise: 1 + amp·n², n = fBm of the cell centre / scaleM (octaves), from stream [seed, layer, "footprint"]. [VERIFY] */
export const FOOTPRINT_NOISE = { scaleM: 300, amp: 2.2, octaves: 3 } as const;
/** Cells within routeM of an approach route cost × factor, so growth leans along the roads. [VERIFY] */
export const FOOTPRINT_ROUTE = { routeM: 40, factor: 0.45 } as const;
/** Morphological closing radius (m) that rounds the grown raster before holes are filled. [VERIFY-free, geometry] */
export const FOOTPRINT_CLOSE_M = 60;
/** Pieces (per bank, other than the largest, or under this share of A_core) are dropped and their area regrown. */
export const MIN_PIECE_SHARE = 0.05;
/** Outline: RDP tolerance (m) of the traced raster boundary, then Chaikin rounds. */
export const FOOTPRINT_RDP_M = 6;
export const FOOTPRINT_CHAIKIN = 2;
/** The footprint polygon area hits A_core within this relative error (the cell count is iterated). */
export const FOOTPRINT_AREA_TOL = 0.005;
/** Main streets: total mains (approach + bridge + field) for P < MAINS_CITY_POPULATION, and above. [VERIFY] */
export const MAINS_TOWN = 4;
export const MAINS_CITY = 7;
export const MAINS_CITY_POPULATION = 20_000;
/** At most this many mains end on the plaza; the others end on a main at least MARKET_ROW_M from it. [VERIFY] */
export const MARKET_MAINS_MAX = 5;
/** Market-row plot depth (m): the plaza's back lane distance and the nearest a capped main may join another. */
export const MARKET_ROW_M = 50;
/** Market-ring corner (m): a plaza/main corner square of this size is the plaza plots'; main plots beside it are this deep, plaza plots run on to the back lane (§6.5.1 step 7). */
export const MARKET_CORNER_M = 36;
/** A plaza-front plot in a market-ring block under this mean depth (m) merges into its corner neighbour of another series. */
export const MARKET_SHALLOW_M = 16;
/** A plaza-front piece under this area (m2) and under 25 m mean depth is an apex triangle: no plot, its land is remainder (Step 32b2). */
export const MARKET_APEX_M2 = 150;
/** Main routing cost per metre: 1 + slopeK·slope; a water cell costs water; outside the footprint × outside. [VERIFY] */
export const MAIN_ROUTE_COST = { slopeK: 20, water: 6, outside: 2 } as const;
/** A cell whose neighbourhood holds two water bodies (a confluence: their polygons overlap) costs this times more: no crossing edge can lie over just one of them (Step 28i). */
export const MAIN_CONFLUENCE_COST = 8;
/** Mains spacing (Step 32b2, §6.5.1 step 7): a later main that comes within this many raster cells (STRIP_MIN_M / FOOTPRINT_CELL_M, rounded up) of an earlier one, at least MARKET_ROW_M from the plaza, joins it instead of running on beside it. */
export const MAIN_SPACING_CELLS = 6;
/** A piece is reached by a main that runs at least min(share·√area, maxM) metres inside it. */
export const MAIN_REACH = { share: 0.5, maxM: 80 } as const;
/** Field-main tracks (class path) outside the outline: length (m), most turn from outward (rad), wiggle (m). [VERIFY] */
export const TRACK_LEN_M: readonly [number, number] = [100, 200];
export const TRACK_MAX_TURN = Math.PI / 3;
export const TRACK_WIGGLE_M = 6;

// ---- Land-first block split (M2 §6.5.1 step 6, Amendment 20, Step 28c). Pairs are [core, edge], read along the
// density gradient g = smoothstep(GRADIENT_RANGE) of d / R_core (d = distance to the plaza). [VERIFY]
export const BLOCK_AREA_CORE = 8_000;
export const BLOCK_AREA_EDGE = 26_000;
/** Max block length (m) and half-width (m, plot-depth limit; a block may be 2·halfW·1.15 wide). */
export const BLOCK_LEN_M: readonly [number, number] = [150, 250];
export const BLOCK_HALF_W_M: readonly [number, number] = [40, 54];
/** d / R_core range over which g runs 0 → 1. */
export const GRADIENT_RANGE: readonly [number, number] = [0.3, 0.95];
/** A cell under this area (m²) is never split. */
export const BLOCK_MIN_SPLIT_M2 = 1_500;
/** A land-first cell whose mean width 2·A/perimeter is under this (m) holds no plot: unplottable land, not a block
 *  (FR-32; a 1 m sliver between a main and the outline on river-town s1, Step 28e3). */
export const BLOCK_MIN_MEAN_W_M = 3;
/** Minimum plot depth (m) of a core plot (Amendment 23). Invariant: the median core plot depth is 25–40 m, so a core
 *  piece needs 2 × PLOT_DEPTH_MIN_M between opposite frontages. [VERIFY] */
export const PLOT_DEPTH_MIN_M = 20;
/** Score added to a cut candidate that leaves a core piece thinner than 2 × PLOT_DEPTH_MIN_M (heavy: above the 300 of a sharp junction). */
export const THIN_PENALTY = 400;
/** Strip floor (Amendment 27, RF §6.1 R4–R5): land between a main/plaza frontage and the next street, reserve edge or
 *  outline, along the frontage normal, is at least this (m); a cut that would leave a thinner main-front piece is
 *  rejected, and reserves keep their edge this far from a main they do not front. Aim 55–90 m. */
export const STRIP_MIN_M = 45;
/** Strip aim (m): cut candidates are tried first at this floor, then at STRIP_MIN_M (Amendment 27: aim 55–90 m). */
export const STRIP_AIM_M = 55;
/** A main/plaza-front piece still thinner than this (m) after reserves is merged across its lesser back street;
 *  a piece of STRIP_MERGE_M–STRIP_MIN_M takes one row of plots (Amendment 27). */
export const STRIP_MERGE_M = 35;
/** Main/plaza frontage (m) a piece needs before the strip floor applies to it. */
export const STRIP_FRONT_MIN_M = 10;
/** Cuts at gradient g below this are the core (thickness rule). */
export const CORE_G = 0.6;
/** Per-cell size factor range (stream [seed, layer, "split", cellId]). */
export const BLOCK_SIZE_FACTOR: readonly [number, number] = [0.7, 1.4];
/** New cut ends stay this far (m) from other junctions (soft, scored). */
export const JUNCTION_SPACING_M = 20;
/** Share of cut ends continued across the street they land on (4-way crosses). */
export const THROUGH_CUT_SHARE = 0.08;
/** Square cut ends (Amendment 28): a cut meets the street it lands on at CUT_ANGLE_MIN_DEG..(180 - it). */
export const CUT_ANGLE_MIN_DEG = 75;
/** Bends: up to ±share of the cut length (lane, street), plus a lane wiggle of up to min(maxM, perM·length). */
export const CUT_BEND = { lane: 0.16, street: 0.06, wiggleMaxM: 3, wigglePerM: 0.03 } as const;
/** A cut ending on streets at both ends, at least this long (m) and at split depth ≤ maxDepth, is a street. */
export const STREET_CUT = { minM: 90, maxDepth: 4 } as const;
/** A lane that would reach the outline (or any non-street edge) stops one plot depth (m) inside it. */
export const EDGE_LANE_STOP_M = 30;
/** Carriageway widths (m): mains (town, city ≥ MAINS_CITY_POPULATION), cut streets (town, city), lanes. */
export const LF_WIDTH = { main: [9, 11], street: [7, 8], lane: 4.5 } as const;
/** Orientation field: noise scale (m) and weight, radial-to-plaza weight, main tangent weight k·m/(m + d). */
export const ORIENT_FIELD = { scaleM: 230, noise: 1, radial: 0.6, mainK: 1.6, mainM: 40 } as const;

// --- Land-first reserves, plots, calibration (§6.5.1 steps 7–9, Amendment 20, Step 28d) ----------------
/** Churchyard radius (m): parish/town church, cathedral. Invariant: a churchyard is one piece in one block. [VERIFY] */
export const CHURCHYARD_R_M = { church: 22, cathedral: 36 } as const;
/** A block at most this × the churchyard's area becomes the churchyard whole; larger blocks get an octagon. */
export const CHURCHYARD_WHOLE_BLOCK = 1.7;
/** Parks: whole small blocks of this area (m²), at least PARK_GAP_M apart, at most PARK_MAX_HALF_W_M half-wide
 *  (so a park never makes a hole over HOLE_MAX_R_M), 1–6 per town (one per PARK_PER_M2 of footprint, + 1). [VERIFY] */
export const PARK_AREA_M2: readonly [number, number] = [1_200, 5_500];
export const PARK_GAP_M = 250;
export const PARK_MAX_HALF_W_M = 22;
export const PARK_PER_M2 = 350_000;
export const PARK_MIN_MARKET_M = 150;
/** Greens (parks; garden belts are gone, Amendment 23) as a share of the footprint: [min, target, max]; only the max
 *  binds (parks take at most it, no lower bound); parks take PARK_SHARE of it. [VERIFY] */
export const GREEN_SHARE: readonly [number, number, number] = [0.03, 0.05, 0.08];
export const PARK_SHARE = 0.015;
// --- Series strip plots (§6.5.1 step 8, Amendment 23) ------------------------------------------------------------
/** Plot depth cap (m) by rank 1-4: land past it on a street no series fronts becomes a croft. [VERIFY] */
export const PLOT_DEPTH_MAX_M: readonly [number, number, number, number] = [45, 40, 30, 30];
/** Depth aim (m) by rank 1-4: a point belongs to the plot with the smallest d / DEPTH_AIM_M[rank] (Amendment 25). [VERIFY] */
export const DEPTH_AIM_M: readonly [number, number, number, number] = [37, 32, 22, 22];
/** Series module range (m) by rank 1-4 (Amendment 25): ranks 1-2 in [4.5, 6.5], ranks 3-4 in [3.6, 5]. Invariant: median plot
 *  width rank 1 6-7.5, rank 2 5.5-7.5, ranks 3-4 4.5-6 m (BR §2). [VERIFY] */
export const SERIES_W_M: readonly (readonly [number, number])[] = [[4.5, 6.5], [4.5, 6.5], [3.6, 5], [3.6, 5]];
/** Plot width clamp (m): a series under the minimum is no series; a plot is at most the maximum. */
export const PLOT_W_CLAMP_M: readonly [number, number] = [3.5, 14];
/** Ordinary household plots are drawn at least this wide (m) where their type's range allows, so 95% of formal plots are 4-12 m (§6.5.1 step 8 invariant). */
export const PLOT_W_FORMAL_MIN_M = 4;
/** Plot width = module × fraction, weights from Conzen's Alnwick Table I (raw 0.5a-1.75a renormalised to 96) plus BR's 2a at 4. */
export const SERIES_FRACTIONS: readonly (readonly [number, number])[] = [[0.5, 6], [0.75, 8], [1, 33], [1.25, 16], [1.5, 18], [1.75, 15], [2, 4]];
/** Frontage range (m) of a household type's plot (BR §3); merchant and inn use their planned ranges. */
export const TYPE_FRONT_M: Readonly<Record<string, readonly [number, number]>> = {
  cottage: [3.3, 5.5], "row-house": [3.3, 6.5], "shop-house": [5, 9], workshop: [4.5, 8], smithy: [4.5, 7], "hall-house": [7, 10], warehouse: [5, 10],
};
/** Neighbouring side lines are relaxed until they differ by at most this (°); a plot's two sides by at most PLOT_FAN_MAX_DEG. */
export const SIDE_RELAX_DEG = 8;
export const PLOT_FAN_MAX_DEG = 15;
/** A strip ends where its converging sides narrow it below this share of its frontage. */
export const STRIP_NARROW = 0.6;
/** Corner plots: plots of mean depth under CORNER_SHALLOW_M (m) merge with a touching plot, up to CORNER_MAX_FRONT_M of
 *  frontage in all; a corner whose sides meet at under V_APEX_DEG (°) is a V apex. [VERIFY] */
export const CORNER_SHALLOW_M = 6.5;
export const CORNER_MAX_FRONT_M = 32;
export const V_APEX_DEG = 75;
/** A croft needs this much frontage (m) on its street. */
export const CROFT_MIN_W_M = 6;
/** Street rank: quay frontage within RANK1_QUAY_M (m) of the market, mains within RANK1_RCORE × R_core are rank 1; blocks
 *  with g ≥ RANK4_G are rank 4. [VERIFY] */
export const RANK1_QUAY_M = 150;
export const RANK1_RCORE = 0.4;
export const RANK4_G = 0.8;
/** Street rank from the frontage value V (§6.5.1 step 8, Amendment 25): rank 1 at V >= V1, rank 4 below V4 (length quantiles of V per town). */
export const RANK1_SHARE = 0.14; // Amendment 25: shares of the frontage inside the outline, by decision (Alexey 2026-12-09)
export const RANK4_SHARE = 0.17;
/** Rich slots (§6.5.5, Amendment 26): a rank 1-2 slot with w >= the (1 - RICH_SLOT_PCT) quantile of W over the rank 1-2 frontage samples draws from RICH_MIX. Tune within 0.15-0.25. [VERIFY] */
export const RICH_SLOT_PCT = 0.25;
export const RICH_MIX: readonly (readonly [string, number])[] = [["merchant", 60], ["inn", 35], ["shop-house", 5]];
/** Courtyard gate (Amendment 25): percentile of W over the same rank 1-2 samples. */
export const W_COURTYARD_PCT = 0.98;
/** Frontage series end where the boundary turns by more than this (degrees). */
export const FRONTAGE_TURN_DEG = 13;
/** Informal (shanty) plot widths (m): no module (§6.5.1 step 8). */
export const INFORMAL_W_M: readonly [number, number] = [4, 6];
/** Shanty paths (FR-37, Step 29f): footway width (m, ≥ 1.5), and the share of the shanty plots on the road row (the rest line the paths). [VERIFY] */
export const SHANTY_PATH_W_M = 2;
export const SHANTY_ROAD_ROW_SHARE = 0.67;
/** Suburb ribbons: share of the lot budget, arm length ≤ RIBBON_ARM_RCORE × R_core, plot width and depth (m). [VERIFY] */
export const RIBBON_SHARE = 0.05;
export const RIBBON_ARM_RCORE = 0.5;
export const RIBBON_W_M: readonly [number, number] = [10, 14];
export const RIBBON_D_M: readonly [number, number] = [40, 56];
/** The ranges in force (a test varies them to check ribbons stay valid across the whole range, Step 28e5c2). */
export const ribbonRange: { w: readonly [number, number]; d: readonly [number, number] } = { w: RIBBON_W_M, d: RIBBON_D_M };
/** Calibration: at most this many A_core rescaling passes; stop early within CALIB_TOL of the target. The doc says 2;
 *  4 (DECISIONS 28d, open question) because the count is a noisy function of A_core (±8% between neighbouring areas). */
/** Land-first calibration target × this: the model's FR-21 count (residential lots only) against the pass measure. 1.05
 *  at Step 28e, when non-residential was 12% of the lots; with 4% civic/religious/open (Step 29c2) the pass measure
 *  and the model agree to a few percent. [VERIFY] */
export const LF_COUNT_BIAS = 1.0;
export const CALIB_PASSES = 6;
export const CALIB_TOL = 0.02;
/** Calibration: a next A_core within this log-ratio of a tried one is replaced by the bracket's middle (Step 28e3). */
export const CALIB_STALL = 0.03;
// --- Land-first repair pass (§6.5.1, INV-L1/L2/L3, Step 28e3c) ----------------------------------------------
/** Overlap (m²) between blocks, between lots, or of a lot outside its block, that the repair pass removes. */
export const REPAIR_OVERLAP_M2 = 0.02;
/** A block losing an overlap is cut this far (m) clear of the winner: the difference's 0.1 m rounding must not re-open it (INV-L2, Step 28f4b). */
export const REPAIR_CLEAR_M = 0.1;
/** Uncovered block land (m², block minus its lots) above which free pieces are looked for. */
export const REPAIR_GAP_M2 = 0.2;
/** Smallest free piece (m²) handed to a lot. */
export const REPAIR_PIECE_M2 = 0.01;
/** Repair rounds (clip, overlaps, free land): rounding can reopen hair overlaps or gaps that the next round removes. */
export const REPAIR_ROUNDS = 4;
/** Overlap land goes to the lot whose frontage is nearer by more than this (m); else to the larger lot. */
export const REPAIR_FRONT_TIE_M = 0.5;
/** A free piece's edge lies along a lot's edge within this distance (m). */
export const REPAIR_SHARED_M = 0.06;
/** Free land thinner than this (mean width 2A/perimeter, m; FR-32's COVER_THIN_M) is cut out of its block, not given to a lot. */
export const REPAIR_THIN_M = 0.75;
/** A block is cut to its lots' land when free land no lot can take exceeds this share of INV-L3's tolerance. */
export const REPAIR_CUT_SHARE = 0.5;
/** Final pass (Step 28k): rounds of audit → fix; the last round uses the rule that cannot fail (merge / drop). */
export const REPAIR_FINAL_ROUNDS = 8;
/** Final pass clearance ladder (m): exact cut, then cuts this far clear of the winner (≥ 0.1 m survives the 0.1 m grid). */
export const REPAIR_FINAL_CLEAR: readonly number[] = [0, 0.1, 0.2, 0.4];

/** A lane or quay ending on a street under this angle (deg) bends square to it over LANE_JOIN_BEND_M (street-net criterion, Step 28f4b). */
export const LANE_JOIN_MIN_DEG = 62;
export const LANE_JOIN_BEND_M = 12.5;

// ---- Burgage plot layer (M2 §6.5.9, amendment 37). Constants fitted to the Alnwick and Ludlow OSM exemplars (spikes/M2/oracle B0/B1, D4).
/** Graph-distance breaks (m) between demand ranks 1|2, 2|3, 3|4 on an exemplar-sized town (mean of Alnwick and Ludlow quartiles). The module cuts at the settlement's own length-weighted distance quartiles (B1's breaks were those quartiles); these are the reference for the exemplar-size check and the fallback for an empty graph. */
export const BURGAGE_RANK_BREAKS_M = [351, 542, 721] as const;
/** Fronted share per side by street class and rank 1..4 (exemplar `frontage_per_side_share`; secondary = main, residential = street, service = lane). */
export const BURGAGE_FRONT_SHARE = {
  main: [0.339, 0.388, 0.213, 0.02],
  street: [0.478, 0.294, 0.158, 0.217],
  lane: [0.399, 0.259, 0.155, 0.107],
} as const;
/** Run-activity scale on the per-side frontage share (collisions and gaps eat some). */
export const BURGAGE_K_FRONT = 1.2;
/** Mean fronted run length (m). */
export const BURGAGE_RUN_M = 80;
/** Shortest run (m); fronted or not. */
export const BURGAGE_MIN_RUN_M = 12;
/** Rank step along an edge is sampled this often (m). */
export const BURGAGE_RANK_STEP_M = 10;
/** A rank with no sampled run still gets one on its longest street stretch if that is at least this long (m). */
export const BURGAGE_MIN_RANK_RUN_M = 20;
/** Street half-widths source: full carriageway width (m) by burgage class (B1 WID; market = plaza boundary street). */
export const BURGAGE_WIDTH_M = { market: 6, main: 8.5, street: 6.5, lane: 3.5, path: 2 } as const;
/** Rear-range share of frontage rays by class and rank 1..4 (exemplar `rear_range_share_of_frontage_rays`); B1 scales it by BURGAGE_REAR_K. */
export const BURGAGE_REAR_SHARE = {
  main: [0.209, 0.118, 0.079, 0.2],
  street: [0.198, 0.234, 0.137, 0.16],
  lane: [0.197, 0.254, 0.132, 0.215],
} as const;
export const BURGAGE_REAR_K = 2.2;
/** Share of plots amalgamated from 2-4 strips (scaled 1.3 on ranks 0-2, 0.7 beyond) and share of institutional-size plots. */
export const BURGAGE_AMALG = 0.2;
export const BURGAGE_HUGE = 0.022;
/** Share of plots (rank 1..4; rank 0 uses rank 1) attracting detached backland buildings, and attempts per plot. */
export const BURGAGE_BACKLAND = [0.85, 0.7, 0.4, 0.12] as const;
export const BURGAGE_BACKLAND_TRIES = 6;
/** Strip width (m) median/sigma/min/max for ranks 0-2 and 3-4; depth median ranks 0-2 / 3-4. */
export const BURGAGE_STRIP = { wCore: 7.6, wOuter: 7.8, wSigma: 0.28, wMin: 4.6, wMax: 14, dCore: 12, dOuter: 9.5, dSigma: 0.24, dMin: 6, dMax: 16 } as const;
/** Clearance (m) kept behind a footprint and around a backland building; landmark margin. */
export const BURGAGE_BACK_CLEAR_M = 1.4;
export const BURGAGE_LANDMARK_CLEAR_M = 1.2;

// ---- Burgage era phases (M2 §6.5.9, step 34c). Starting values, tuned by eye at CP-G-M2-era.
/** Phase boundaries (year) for the lowest-demand rank 4: institutive before Y1, repletive Y1-Y2, climax Y2-Y3, recessive from Y3. */
export const BURGAGE_Y1 = 1550;
export const BURGAGE_Y2 = 1780;
export const BURGAGE_Y3 = 1880;
/** Years earlier that Y1 and Y2 arrive per rank step towards the market (rank r is (4 - r) * DR earlier; Y3 is the same for all ranks, see DECISIONS). */
export const BURGAGE_DR = 50;
/** Institutive: front range depth as a share of the strip depth (min, span); repletive: share of plots with a rear range; climax: court fill depth share of the yard behind the front range (min, span). */
export const BURGAGE_INST_FRONT = [0.45, 0.2] as const;
export const BURGAGE_REPL_REAR = 0.75;
export const BURGAGE_CLIMAX_FILL = [0.7, 0.25] as const;
/** Yard depth (m) behind the built strip that completes the plot, ranks 0-2 / 3-4 (scaled 0.8-1.2). */
export const BURGAGE_YARD_M = [20, 12] as const;
