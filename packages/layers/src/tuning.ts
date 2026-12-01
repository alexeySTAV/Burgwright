// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Every M2 tunable in one place (M2 §4 "Visual quality", "Historical size constants"; §8.2; §6.4).
// Each constant states the invariant it must keep. [VERIFY] marks historical-plausibility values that
// Alexey (setting knowledge) and the M2 agent (plausibility) confirm before M2 is done.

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
/** Share of town lots that are civic, religious or commercial. Invariant: a minority. [VERIFY] */
export const NON_RESIDENTIAL_SHARE = 0.12;
/** Built area = lots × mean lot area / this. Invariant: gross density of a walled town is about
 *  150–300 people/ha, of a village 10–40 people/ha. [VERIFY] */
export const BUILT_FRACTION = 0.65;
/** Outside the envelope, lots grow only along approach roads, at most this share of all lots, each
 *  arm at most SUBURB_ARM_RCORE × R_core long (amendment 1 §6.5.1 step 6). [VERIFY] */
export const SUBURB_SHARE = 0.12;
export const SUBURB_ARM_RCORE = 0.5;
/** A radial main street that meets another street is carried on past it, at most this many pieces
 *  (§6.5.1 step 5, Step 23n). [VERIFY-free, geometry] */
export const RADIAL_HOPS = 4;
/** walls: "auto" builds a wall from this population. Invariant: most towns past market-town size
 *  were walled. [VERIFY] */
export const WALLS_AUTO_POPULATION = 2_000;
/** A cathedral from this population; about one parish church per PARISH_POPULATION. [VERIFY] */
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
  core: { width: [6, 9], depth: [24, 36] },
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

/** One extra market per this many people (§6.5.4, FR-35): a pre-industrial market served ~10–15k. [VERIFY] */
export const MARKET_EXTRA_POPULATION = 12_000;
/** Markets keep this far apart (m), the main market included; a fish market lies within MARKET_WATER_REACH of water. */
export const MARKET_SPACING = 250;
export const MARKET_WATER_REACH = 150;
/** A secondary market's merged lot area (m²). */
export const MARKET_AREA: readonly [number, number] = [600, 1500];

// --- Served streets and bridges (§6.4, §6.5.1 step 9; amendment 7) ---------------------------------
/** A town bridge keeps only if each bridgehead has a kept lot this close (m): a bridgehead street stub (~70 m, ward-city s13) plus a lot depth. Raised from 60 by amendment 7 step 18b2. [VERIFY] */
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
export const REPLOT_MIN_SHARE = 0.25;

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
