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
/** Base lot width for lot equivalents (§8.2: 15 m wide at the mean depth). */
export const BASE_LOT_WIDTH_M = 15;
/** §8.2 (Amendment 3): floor area per dwelling, m² — year ≥ 1850: 55, wealth ≥ 0.7: 150; before 1850: 70. Invariant: a
 *  5-storey front house holds about 8–14 households, with side wing and rear range about 20–35. [VERIFY] */
export const DWELLING_M2 = { modern: 55, rich: 150, early: 70 } as const;
/** §8.2: share of gross floor area that is dwellings (stairs, walls, shops excluded). [VERIFY] */
export const DWELLING_USABLE_SHARE = 0.8;
/** Storey band of planned tenement lots by year (era.to) and style (§6.9, §6.10); ring and percée frontage add one. */
export const plannedStoreys = (year: number, baroque: boolean): [number, number] => (baroque ? [2, 3] : year < 1850 ? [3, 4] : year < 1890 ? [4, 5] : [5, 6]);
/** Mean depth of a planned lot (lots run to the block's medial line, §6.5), m: measured mean lot area ÷ mean width
 *  17 m over the six §7.3 presets (Step 24d: 640–680 m² modern, 467 m² baroque). [VERIFY] */
export const PLANNED_MEAN_LOT_D = { modern: 33, baroque: 23.5 } as const;
/** Share of tenement lots with wealth ≥ 0.7 (ring and percée frontage, by parks and water), measured 0.07–0.13 at
 *  Step 24d; they hold fewer, larger dwellings (§8.2). [VERIFY] */
export const PLANNED_RICH_SHARE = 0.3;
/** Expected villa share of planned lots when the villa quarter is laid (year ≥ 1860, not baroque; §6.9), measured
 *  0.07–0.08 at Step 24d. [VERIFY] */
export const PLANNED_VILLA_SHARE = { fromYear: 1860, share: 0.07 } as const;
/** Villas are at most this share of lots, 1 household each. Invariant: a minority. [VERIFY] */
export const VILLA_MAX_SHARE = 0.15;
/** Gross density band of the extension, people per hectare (check, not a rule). [VERIFY] */
export const PLANNED_DENSITY_PER_HA = { min: 250, max: 500 } as const;

// --- Layout (§6) --------------------------------------------------------------------------------
/** Share of extension area that ends up as perimeter-lot ground (the rest: streets, courtyards, squares,
 *  cut-outs round kept lower blocks). Measured at 0.26 on ring-city and open-town-1900 (Step 7), set to
 *  0.38 to leave room for narrower lots (the mean planted lot is about 250 m2, not 357); gross density then about 400 people/ha, inside the 250-500 band of §8.2. [VERIFY] */
export const PLANNED_NET_SHARE = 0.3;
/** Ring boulevard width (class `boulevard`), m. Invariant: wider than any avenue. [VERIFY] */
export const RING_WIDTH_M = 40;
/** Ring is left open (a hull offset) from this population. [VERIFY] */
export const RING_OPEN_MIN_POPULATION = 20_000;
/** Avenue width, m. Invariant: narrower than the ring, wider than a street. [VERIFY] */
export const AVENUE_WIDTH_M = 26;
/** Tensor-field radial decay σ, m: weight exp(−d²/σ²). [VERIFY] */
export const FIELD_DECAY_M = 350;
/** Planned lot width range U[lo, hi] m (wealth-scaled). [VERIFY] */
export const PLANNED_LOT_W = { lo: 12, hi: 22 } as const;
/** Percée corridor width, m. [VERIFY] */
export const PERCEE_WIDTH_M = 24;

// --- Size model and extension area (§6.2, §8.2; Step 3) -----------------------------------------
/** Area-growth raster cell, m (§6.2 step 3). */
export const AREA_CELL_M = 20;
/** Cells steeper than this (rise/run) are never part of E. Invariant: streets and perimeter blocks
 *  stay buildable. [VERIFY] */
export const AREA_SLOPE_MAX = 0.1;
/** Slope cost added to the growth score, metres of distance per unit slope. [VERIFY] */
export const AREA_SLOPE_COST_M = 200;
/** Clearance kept from any water body, m. */
export const AREA_WATER_CLEARANCE_M = 3;
/** Frame margin E never enters, m. */
export const AREA_FRAME_MARGIN_M = 100;
/** Avenue pull in the growth score (§6.2 step 3): the ring distance of a cell far from every approach
 *  avenue counts (1 + this) times; on ring-style presets the deepest sector is then about that many
 *  times the shallowest. [VERIFY at CP-M3a2] */
export const AREA_AVENUE_WEIGHT = 2;
/** Distance from an approach avenue at which the avenue pull is spent, m (wedge half-width). */
export const AREA_AVENUE_REACH_M = 600;
/** Smoothing closing radius, m (one closing of 40 m: dilate then erode by this). */
export const AREA_CLOSE_M = 40;
/** Components of E below this area are dropped, m². */
export const AREA_MIN_COMPONENT_M2 = 20_000;
/** Old built area: closing +8 / −4 m (FR-38 method), landmark lot hole margin. */
export const OLD_AREA_GROW_M = 8;
export const OLD_AREA_SHRINK_M = 4;
export const LANDMARK_HOLE_M = 5;
/** Infill (§6.2 step 4, Amendment 2): a kept lower block's interior is the block minus its lots grown by
 *  this, m; a dry, gentle interior piece of at least INFILL_MIN_M2 makes the block eligible. */
export const INFILL_LOT_BUFFER_M = 8;
export const INFILL_MIN_M2 = 20_000;
/** Lower-layer district uses that are NOT part of the old built area O (§6.2 step 1). */
export const OLD_AREA_EXCLUDED_USES: readonly string[] = ["suburb", "shanty", "farmstead"];
/** Offset of the provisional straight ring line from O, m (until the real ring, Step 4). */
export const PROVISIONAL_RING_OFFSET_M = 20;
/** Re-grow iterations to hit A_t, and the acceptable area band around it (§6.5 uses ±10% for lots). */
export const AREA_MAX_ATTEMPTS = 8;
export const AREA_TOLERANCE = 0.03;

// --- Ring and avenues (§6.3; Step 4) ------------------------------------------------------------
/** Ring centreline simplification (RDP, m) and Chaikin passes. [VERIFY] */
export const RING_RDP_M = 2;
export const RING_CHAIKIN_PASSES = 2;
/** The ring stops this far short of water. Invariant: INV-05 (no edge enters water). [VERIFY] */
export const RING_WATER_STOP_M = 3;
/** Unwalled ring: hull offset (m) and outward noise as a share of the mean radius (§6.3 says inward;
 *  inward would put the corridor over kept core lots, so the noise only moves the ring outward). [VERIFY] */
export const RING_OPEN_OFFSET_M = 25;
export const RING_OPEN_NOISE = 0.04;
/** The ring bends outward in steps of RING_BEND_STEP_M up to RING_BEND_MAX_M to clear a landmark lot
 *  by RING_LANDMARK_CLEAR_M + RING_BEND_SLACK_M (the slack covers smoothing). Invariant: INV-P4. [VERIFY] */
export const RING_BEND_STEP_M = 5;
export const RING_BEND_MAX_M = 60;
export const RING_LANDMARK_CLEAR_M = 5;
export const RING_BEND_SLACK_M = 3;
/** Ring runs shorter than this, or with no junction to the street graph, are dropped. [VERIFY] */
export const RING_MIN_RUN_M = 40;
/** A gate's ring junction lies within this distance of the gate (INV-P3). */
export const GATE_JUNCTION_MAX_M = 20;
/** A gate link carries role=gate-link, or role=ring with link=gate when the gate is far from the ring (strategy.ts). INV-P5 and the served-street pass share this. */
export const isGateLink = (tags: Readonly<Record<string, string>> | undefined): boolean => tags?.["role"] === "gate-link" || (tags?.["role"] === "ring" && tags?.["link"] === "gate");
/** Lot overlap with a corridor that counts (m²) — INV-P4 and the matching demolition. */
export const CORRIDOR_OVERLAP_M2 = 1;
/** Strategy-side demolition threshold: stricter than INV-P4 so quantizing paths cannot leave a borderline sliver (M3a Step 13b). */
export const STRICT_M2 = 0.25;
/** Approach pieces shorter than this take the neighbouring zone. [VERIFY] */
export const AVENUE_MIN_PIECE_M = 8;
/** Near a demolished gate the ring is pulled in by RING_PIN_PULL_M and does not bend, within
 *  RING_PIN_NEAR_M of it, fading out over RING_PIN_FADE_M. Invariant: INV-P3 (junction within 20 m). [VERIFY] */
export const RING_PIN_PULL_M = 4;
export const RING_PIN_NEAR_M = 10;
export const RING_PIN_FADE_M = 40;
/** The bend around a landmark fades at one metre per RING_BEND_SLOPE metres along the ring. [VERIFY] */
export const RING_BEND_SLOPE = 1;

// §6.4 planned street network (Step 6), all [VERIFY] at CP-M3a.
/** Radial basis weight by style (§6.4); the radial basis has no decay (DECISIONS.md). */
export const RADIAL_WEIGHT = { grid: 0, radial: 1.5, mixed: 0.6 } as const;
/** Planned street widths (§6.4): major streamlines that are not avenues, and minor streamlines. */
export const PLANNED_MAJOR_STREET_M = 18;
export const PLANNED_MINOR_STREET_M = 14;
/** Graph clean-up (§6.4): RDP tolerance, node snap radius, dangling-edge minimum, junction angle. */
export const NET_RDP_M = 1;
export const NET_SNAP_M = 6;
export const NET_DANGLE_MIN_M = 20;
export const NET_JUNCTION_MIN_DEG = 25;
/** Lookahead joining of a dangling streamline end onto a ring or avenue (§6.4). */
export const NET_JOIN_M = 40;
/** A streamline stays at least max(dsep/2, anchor width/2 + this) from a ring or avenue it does not cross. */
export const NET_ANCHOR_CLEAR_EXTRA_M = 5;
/** A near-anchor run that crosses the anchor is a crossing if no longer than this × dsep/2 (≈ 2/sin 25°). */
export const NET_CROSS_MAX_FACTOR = 4.7;

// --- Blocks and lots (§6.5; Step 7) --------------------------------------------------------------
/** Lane inserted through a block whose courtyard remainder exceeds this, m² (FR-32 lane rule). [VERIFY] */
export const YARD_MAX_M2 = 4000;
/** Width of an inserted lane, m. [VERIFY] */
export const LANE_WIDTH_M = 6;
/** A lane that would cross a standing wall ends this far short of it, m (FR-33, Step 21e). [VERIFY] */
export const LANE_WALL_CLEAR_M = 4;
/** Lots are pulled this far off the carriageway edge so rounding never overlaps a street. */
export const LOT_FRONT_PULL_M = 0.5;
/** Smallest planned lot, m². */
export const LOT_MIN_AREA_M2 = 60;
/** Residential lot count must be within this share of the §8.2 target (prune above, regrow below). [VERIFY] */
export const LOT_TARGET_BAND = 0.1;
/** A first attempt this far (or less) below the target is accepted; further below, E is re-grown toward the middle of the band (Step 21d). */
export const LOT_ACCEPT = 0.03;
/** A final count this far above the target is accepted; above, the attempt is repeated with the measured loss (Step 21d). */
export const LOT_ACCEPT_OVER = 0.05;
/** Below this share of the target the planned layer logs WARN (§6.5, Amendment 2). */
export const LOT_WARN_SHARE = 0.5;
/** Block pruning (§6.5) stops once the planned lot count is within this share above the target. */
export const PRUNE_STOP = 0.02;
/** E grows by this share per regrow attempt (§6.5). */
export const REGROW_SHARE = 0.1;
/** A re-grow aims this share above the lot target (pruning trims an overshoot; a shortfall costs another attempt). [VERIFY] */
export const REGROW_AIM = 0.04;
/** A re-grow grows E by at most this factor per attempt. [VERIFY] */
export const REGROW_MAX = 3;

// --- Post-1800 crossings (§6.7; Step 9) -----------------------------------------------------------
/** Budget points per person of the planned population, fresh per planned layer. Monopoly is 1 for every class. [VERIFY] */
export const PLANNED_BRIDGE_BUDGET_POP = 3000;
/** Spacing from every other bridge: max(PLANNED_BRIDGE_SPACING_MIN_M, PLANNED_BRIDGE_SPACING_PER_W × w). [VERIFY] */
export const PLANNED_BRIDGE_SPACING_MIN_M = 150;
export const PLANNED_BRIDGE_SPACING_PER_W = 2;
/** popMin by water class on the total city population after 1800 (great needs no capital). [VERIFY] */
export const PLANNED_BRIDGE_POP_MIN = { minor: 0, small: 0, medium: 1000, large: 3000, great: 15000 } as const;
/** Iron if the span is at least this wide and the layer starts at or after the year, else stone. [VERIFY] */
export const PLANNED_IRON_MIN_W_M = 40;
export const PLANNED_IRON_MIN_YEAR = 1820;
/** Grid demand: a street end this close to a bank "reaches" it; the far side must hold planned lots or
 *  a street within GRID_FAR_BANK_M of the far bank and GRID_LATERAL_M of the continued line. */
export const GRID_BANK_REACH_M = 25;
export const GRID_LATERAL_M = 60;
export const GRID_FAR_BANK_M = 150;
/** An old crossing on an avenue counts as in the extension when within this distance of the avenue axis. */
export const UPGRADE_AVENUE_M = 30;

/** Baroque (§6.10, Amendment 3): E only takes cells within ±90° of the gate road's direction, seen from the main market (cos ≥ 0). */
export const BAROQUE_GROW_COS = 0;
/** Baroque (§6.10, §9b): sides (gate roads, best first) a capital tries for its palace fan before refusing. */
export const BAROQUE_FAN_SIDES = 4;
/** Baroque INV-P7: planned lots without `from` lie within ±100° [VERIFY] of the gate road's direction (cos 100°). */
export const BAROQUE_SIDE_COS = -0.17365;
/** Baroque INV-P7: a fan avenue has an end within this distance of the palace's forecourt square, m. */
export const BAROQUE_FAN_APEX_M = 40;
/** Baroque (§6.10): width of the short street from the fan apex to the palace front. */
export const FORECOURT_WIDTH_M = 14;

// --- Step 24a: planned-block checks (§6.4, §6.5, §7.4 INV-P6, §8.2); constants only, no generation use yet ---
/** Thinnest lot depth (§6.5); a block thinner than 2 × this + 8 m cannot hold two rows of lots. [VERIFY] */
export const PLANNED_LOT_D_MIN = 16;
/** INV-P6: yard share of a planned block; year >= 1850: 0.25, baroque and villa blocks (and earlier years): 0.5. [VERIFY] */
export const PLANNED_YARD_MAX_SHARE = { modern: 0.25, other: 0.5 } as const;
/** §8.2 gross density band of E (median over seeds): year >= 1870 300–800, else 200–500 people/ha. [VERIFY] */
export const PLANNED_DENSITY_BAND = { lateFrom: 1870, late: { min: 300, max: 800 }, early: { min: 200, max: 500 } } as const;

// --- Step 24b: block separations and lot depth (§6.4 Separation, §6.5) ---
/** Streamline separation dsep per family, drawn once per layer U[lo, hi] m (§6.4, Amendment 3). [VERIFY] */
export const BLOCK_LONG_M = { lo: 150, hi: 250 } as const;
export const BLOCK_SHORT_M = { lo: 100, hi: 140 } as const;
/** Baroque (§6.10): Mannheim / Vienna-scale blocks. [VERIFY] */
export const BAROQUE_BLOCK_LONG_M = { lo: 90, hi: 130 } as const;
export const BAROQUE_BLOCK_SHORT_M = { lo: 70, hi: 95 } as const;
/** Deepest planned lot (§6.5): lots run to the block's centre line, clamped to [PLANNED_LOT_D_MIN, this]. [VERIFY] */
export const PLANNED_LOT_D_MAX = { modern: 45, baroque: 40 } as const;
/** A centre-band remainder at least this large (m²) and not on a street is the block's `yard`; smaller ones join a lot. */
export const YARD_MIN_M2 = 150;

// --- Step 24d: sweep checks (§6.4 block shape, §6.5 built cover; checks, not rules) ---
/** §6.5 built cover (footprints ÷ block area), median per preset: year ≥ 1850 45–70%, before 1850 (baroque included)
 *  25–45%, villa blocks 10–25%. [VERIFY] */
export const PLANNED_COVER_BAND = { modernFrom: 1850, modern: { min: 0.45, max: 0.7 }, early: { min: 0.25, max: 0.45 }, baroque: { min: 0.4, max: 0.6 }, villa: { min: 0.1, max: 0.25 } } as const;
/** §6.4 block shape over a preset's street-bounded planned perimeter blocks: median short side (baroque), median
 *  aspect, share thinner than 2 × PLANNED_LOT_D_MIN + 8 m. [VERIFY] */
export const PLANNED_BLOCK_SHAPE = { shortMin: 70, baroqueShortMin: 55, aspectMax: 2.5, thinMax: 0.1 } as const;

// ---- §6.4 Patchwork, diagonals and star squares [Amendment 3] (Step 25; all [VERIFY] at CP-M3a3) ----
/** §7.1: patchwork auto is on for non-capitals from this year (never baroque). */
export const PATCHWORK_MIN_YEAR = 1850;
/** Parcel ("former field") size band, ha, and the largest aspect of a cut parcel. */
export const PARCEL_MIN_HA = 6;
export const PARCEL_MAX_HA = 25;
export const PARCEL_MAX_ASPECT = 4;
/** Parcel grid angle jitter, degrees (± around its longest bounding road or edge). */
export const PARCEL_ANGLE_JITTER_DEG = 10;
/** Water-bank grids within this distance of a parcel join its field (m). */
export const PARCEL_WATER_M = 150;
/** A parcel border counts as on a bounding road when within this distance of the road's centreline (m). */
export const PARCEL_ROAD_TOL_M = 30;
/** Seam streets (class street, role=seam). */
export const SEAM_WIDTH_M = 14;
/** One diagonal per this many hectares of E (§6.4). */
export const DIAG_HA = 60;
/** Diagonal streets (class street, role=diagonal). */
export const DIAG_WIDTH_M = 18;
/** A diagonal candidate lies at least this share inside E. */
export const DIAG_INSIDE_SHARE = 0.9;
/** A diagonal meets both local grid families at least at this angle (degrees). */
export const DIAG_MIN_DEG = 25;
/** Diagonal candidates shorter than this are not taken (m). */
export const DIAG_MIN_M = 300;
/** §6.4 orientation invariant [Amendment 5]: with E >= minHa, the planned street length binned by orientation folded mod 90° (circular 10° bins) has >= `peaks` local maxima >= `peakSepDeg` apart, each holding >= `share` of the length. */
export const PATCHWORK_ORIENTATION = { minHa: 50, binDeg: 10, peaks: 2, peakSepDeg: 15, share: 0.1 } as const;

// ---- §6.4 corridor separation [Amendment 5] (Step 25b) ----
/** A streamline stops when it runs within the two half-widths + this of a ring, avenue, fan or kept lower street edge
 *  at < CORRIDOR_MAX_DEG to it (after the first CORRIDOR_SEP_M of travel from its seed): 2 × PLANNED_LOT_D_MIN + 8 m,
 *  so the strip between holds two lot depths. [VERIFY] */
export const CORRIDOR_GAP_M = 2 * PLANNED_LOT_D_MIN + 8;
/** Corridor separation applies only to runs at less than this angle to the corridor (degrees). */
export const CORRIDOR_MAX_DEG = 30;
/** Styles that get diagonals and star squares (§6.4, Amendment 5): not radial (its percées are its diagonals), not baroque. */
export const DIAG_STYLES: readonly string[] = ["grid", "mixed"];

// ---- §6.4 diagonal wedge rule (Step 25f, DECISIONS) ----
/** A diagonal candidate is skipped when a corner wedge it would cut off a grid block (triangle between the diagonal and
 *  two crossing streets that meet near by), inset by the street half-widths, is thinner than this and has at least
 *  half its boundary on planned streamline streets (seams and diagonals included): 2 × PLANNED_LOT_D_MIN + 8 m, the
 *  §6.4 thin bound. */
export const DIAG_WEDGE_MIN_M = 2 * PLANNED_LOT_D_MIN + 8;
/** Two crossing streets "meet near by" when both pass within this of their tangent intersection (m). */
export const DIAG_WEDGE_MEET_M = 15;
/** Wedges whose corner lies farther than this from the diagonal crossing are not tested (m). */
export const DIAG_WEDGE_REACH_M = 400;
