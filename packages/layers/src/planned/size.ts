// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Planned size model (M3a §8.2): from the planned population to household, lot and area targets.
import { BASE_LOT_WIDTH_M, DWELLINGS_PER_FLOOR, PLANNED_HOUSEHOLD_SIZE, PLANNED_LOT_D, PLANNED_LOT_W, PLANNED_MEAN_STOREYS, PLANNED_NET_SHARE, VILLA_MAX_SHARE } from "./tuning.ts";

export interface PlannedSizeOpts {
  /** Mean storeys of tenement lots (default PLANNED_MEAN_STOREYS). */
  meanStoreys?: number;
  /** Share of lots that are villas, 0..VILLA_MAX_SHARE (default 0). */
  villaShare?: number;
}

export interface PlannedSize {
  households: number;
  householdsPerLot: number;
  /** Residential lots in base-lot (15 m) equivalents, villas excluded. */
  lotsEquivalent: number;
  /** Residential lots at the mean planned width, villas included (the lot target of §6.5). */
  lots: number;
  villas: number;
  meanLotAreaM2: number;
  /** Target extension area A_t, m² (lot target × mean lot area / PLANNED_NET_SHARE). */
  targetAreaM2: number;
  /** Gross density of the extension at A_t, people per hectare. */
  densityPerHa: number;
}

export function plannedSize(population: number, opts: PlannedSizeOpts = {}): PlannedSize {
  const storeys = opts.meanStoreys ?? PLANNED_MEAN_STOREYS;
  const s = Math.min(Math.max(opts.villaShare ?? 0, 0), VILLA_MAX_SHARE);
  const households = population / PLANNED_HOUSEHOLD_SIZE;
  const meanW = (PLANNED_LOT_W.lo + PLANNED_LOT_W.hi) / 2;
  const meanD = (PLANNED_LOT_D.lo + PLANNED_LOT_D.hi) / 2;
  const hhPerLot = storeys * DWELLINGS_PER_FLOOR * (meanW / BASE_LOT_WIDTH_M);
  // N lots, of which s×N villas with one household each: H = (1−s)N·hhPerLot + sN.
  const lots = households / ((1 - s) * hhPerLot + s);
  const lotsEquivalent = (lots * (1 - s) * hhPerLot) / (storeys * DWELLINGS_PER_FLOOR);
  const meanLotAreaM2 = meanW * meanD;
  const targetAreaM2 = (lots * meanLotAreaM2) / PLANNED_NET_SHARE;
  return {
    households, householdsPerLot: hhPerLot, lotsEquivalent,
    lots, villas: lots * s, meanLotAreaM2, targetAreaM2, densityPerHa: population / (targetAreaM2 / 10_000),
  };
}
