// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Every M3a tunable in one place (M3a §4 "Historical constants", §6, §7.2, §8.2). All are starting
// values for Alexey's review at CP-M3a; each states the invariant it must keep. [VERIFY]

// --- Planner limits (§7.1, §8.2) ----------------------------------------------------------------
/** Largest city the planner accepts. Invariant: a 300k city generates inside the §13 time target;
 *  above it the planner refuses naming stub `capital-density`. [VERIFY] */
export const CITY_MAX_POPULATION = 300_000;
/** Smallest planned layer. Invariant: smaller towns grow organically, not by a plan. [VERIFY] */
export const PLANNED_MIN_POPULATION = 3_000;
/** Baroque (Neustadt) roll probability by city kind. Invariant: Neustädte were a princely or
 *  large-town affair. [VERIFY] */
export const BAROQUE_P = { capital: 0.5, large: 0.15, largeMinPopulation: 20_000, other: 0 } as const;
/** Years the ring (post-demolition) and baroque planned layers start. Invariant: wall demolitions
 *  ran 1840s–1870s; baroque Neustädte from about 1700. [VERIFY] */
export const RING_START = 1840;
export const BAROQUE_START = 1700;
/** Baroque window (§7.2 step 3): rolled for 1650 ≤ y < 1800. [VERIFY] */
export const BAROQUE_MIN_YEAR = 1650;
export const BAROQUE_MAX_YEAR = 1800;
/** Share of P kept in the core in a baroque city. Invariant: the Neustadt is the smaller part. [VERIFY] */
export const BAROQUE_CORE_SHARE = 0.8;

// --- Growth model (§7.2) ------------------------------------------------------------------------
/** Core share by year, linear between points; 1.0 before the first. Invariant: non-increasing in
 *  year (P_core non-increasing for fixed P and flags). [VERIFY] */
export const CORE_SHARE_POINTS: readonly (readonly [number, number])[] = [[1800, 0.9], [1850, 0.55], [1880, 0.35], [1900, 0.25], [1930, 0.2]];
/** Core-share penalties and floor. Invariant: even a capital or industrial city keeps an old core. [VERIFY] */
export const CORE_SHARE_CAPITAL = -0.05;
export const CORE_SHARE_INDUSTRIAL = -0.05;
export const CORE_SHARE_FLOOR = 0.12;
/** `planned: "force"` takes at least this share of P from the core. [VERIFY] */
export const FORCE_PLANNED_SHARE = 0.2;
/** Industry share of the planned remainder by flags (0 before INDUSTRY_START). Invariant: M3b moves
 *  round(R × share) to its layer; in M3a it is folded into planned with a note. [VERIFY] */
export const INDUSTRY_START = 1850;
export const INDUSTRY_SHARE = { industrial: 0.35, port: 0.2, other: 0.1 } as const;
/** `style: auto` weights (grid, mixed, radial) for a capital and for any other city (§7.1). [VERIFY] */
export const STYLE_WEIGHTS = {
  capital: { radial: 0.5, mixed: 0.3, grid: 0.2 },
  other: { grid: 0.5, mixed: 0.35, radial: 0.15 },
} as const;
/** rail.from: 1..4 directions at least this many degrees apart (§7.1). [VERIFY] */
export const RAIL_MAX_DIRS = 4;
export const RAIL_MIN_SEPARATION_DEG = 30;
/** Percées allowed (§7.1, §6.8). [VERIFY] */
export const PERCEES_MAX = 3;
/** Default percées (§6.8): none before this year; a capital gets 2, a city of at least the population 1. [VERIFY] */
export const PERCEES_MIN_YEAR = 1853;
export const PERCEES_CITY_POPULATION = 150_000;

// --- Planned size model (§8.2) ------------------------------------------------------------------
/** People per household in 1900. Invariant: 4–4.5. [VERIFY] */
export const PLANNED_HOUSEHOLD_SIZE = 4.3;
/** Dwellings per floor at the 15 m base lot width (proportional to width). Invariant: a 5-storey
 *  tenement holds about 8–14 households. [VERIFY] */
export const DWELLINGS_PER_FLOOR = 2;
export const BASE_LOT_WIDTH_M = 15;
/** Villas are at most this share of lots, 1 household each. Invariant: a minority. [VERIFY] */
export const VILLA_MAX_SHARE = 0.15;
/** Gross density band of the extension, people per hectare (check, not a rule). [VERIFY] */
export const PLANNED_DENSITY_PER_HA = { min: 250, max: 500 } as const;

// --- Layout (§6) --------------------------------------------------------------------------------
/** Share of extension area that is streets, courtyards and squares. Invariant: leaves a built block
 *  share of 45%. [VERIFY] */
export const PLANNED_NET_SHARE = 0.55;
/** Ring boulevard width (class `boulevard`), m. Invariant: wider than any avenue. [VERIFY] */
export const RING_WIDTH_M = 40;
/** Ring is left open (a hull offset) from this population. [VERIFY] */
export const RING_OPEN_MIN_POPULATION = 20_000;
/** Avenue width, m. Invariant: narrower than the ring, wider than a street. [VERIFY] */
export const AVENUE_WIDTH_M = 26;
/** Tensor-field radial decay σ, m: weight exp(−d²/σ²). [VERIFY] */
export const FIELD_DECAY_M = 350;
/** Planned lot width range U[lo, hi] m (wealth-scaled) and depth range, m. [VERIFY] */
export const PLANNED_LOT_W = { lo: 12, hi: 22 } as const;
export const PLANNED_LOT_D = { lo: 16, hi: 26 } as const;
/** Percée corridor width, m. [VERIFY] */
export const PERCEE_WIDTH_M = 24;
