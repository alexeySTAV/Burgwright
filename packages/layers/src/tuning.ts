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
/** A bridge needs at least this population. [VERIFY] */
export const BRIDGE_MIN_POPULATION = 600;
/** Longest medieval bridge span considered. [VERIFY] */
export const MEDIEVAL_MAX_SPAN_M = 400;
/** A ford needs a river at most this wide. Invariant: ≥ M1 FORD_MIN_WIDTH_M (2 m). [VERIFY] */
export const FORD_MAX_RIVER_WIDTH_M = 25;
/** Bridge cap by population. Invariant: every bank holding ≥ 5% of the lots can get a bridge. [VERIFY] */
export function bridgeCap(population: number): number {
  return population < 1_000 ? 1 : population < 5_000 ? 2 : population < 20_000 ? 3 : population < 60_000 ? 5 : 7;
}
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
/** A non-approach street edge needs a kept lot within this distance (m) of its midpoint. [VERIFY] */
export const STREET_LOT_REACH = 60;
