// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Planned size model (M3a §8.2, Amendment 3): from the planned population to household, lot and area targets.
// Households per lot follow the expected footprint of the §6.6 perimeter derivation for the lot's width, depth,
// year and wealth, times storeys × 0.8 ÷ the dwelling size.
import {
  BASE_LOT_WIDTH_M, DWELLING_M2, DWELLING_USABLE_SHARE, PLANNED_HOUSEHOLD_SIZE, PLANNED_LOT_W, PLANNED_MEAN_LOT_D, PLANNED_NET_SHARE, PLANNED_RICH_SHARE, PLANNED_VILLA_SHARE, VILLA_MAX_SHARE,
  plannedStoreys,
} from "./tuning.ts";

export interface PlannedSizeOpts {
  /** Year the planned layer is built up to (era.to; default 1900): sets storeys, derivation rules, dwelling size. */
  year?: number;
  /** Baroque style (§6.10): shallower lots, storeys 2–3, no villas. */
  baroque?: boolean;
  /** Mean storeys of tenement lots (default: the middle of plannedStoreys(year, baroque)). */
  meanStoreys?: number;
  /** Share of lots that are villas, 0..VILLA_MAX_SHARE (default PLANNED_VILLA_SHARE when villas are laid, else 0). */
  villaShare?: number;
}

export interface PlannedSize {
  households: number;
  householdsPerLot: number;
  /** Residential lots in base-lot (15 m wide at the mean depth) equivalents, villas excluded. */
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

/** §6.6 front range depth U[12, 16] (mean 14), capped at 0.8 of the lot depth; court minimum 5.3 m. */
const FRONT_D = 14, COURT = 5.3;

/** Expected footprint (m²) of a perimeter lot W wide and D deep (§6.6 means): front range, then by year and wealth a
 *  side wing (7 m) with a rear range (10 m) on lots deeper than 35 m, a wing to 70% of the rest, or an outbuilding
 *  (8 m deep, 75% of the width, probability 0.5) before 1850. Corner lots are not modelled. */
export function expectedFootprint(W: number, D: number, year: number, wealth: number): number {
  const d = Math.min(0.8 * D, FRONT_D);
  let fp = W * d;
  const rest = D - d;
  if (year >= 1850 && wealth < 0.7) {
    let tEnd = D;
    if (D > 35 && W >= 2 * COURT && rest - 10 >= COURT) { fp += W * 10; tEnd = D - 10; }
    const ww = Math.min(7, W - COURT);
    if (ww >= 4 && tEnd - d >= 4) fp += ww * (tEnd - d);
  } else if (year >= 1850) {
    const ww = Math.min(7, W - COURT);
    if (ww >= 4 && 0.7 * rest >= 4) fp += ww * 0.7 * rest;
  } else if (rest - COURT >= 4) {
    fp += 0.5 * Math.min(8, rest - COURT) * 0.75 * W;
  }
  return fp;
}

/** §8.2 households per lot: expected footprint × storeys × 0.8 ÷ DWELLING_M2 (by year and wealth). */
export function householdsPerLot(W: number, D: number, storeys: number, year: number, wealth: number): number {
  const dw = year < 1850 ? DWELLING_M2.early : wealth >= 0.7 ? DWELLING_M2.rich : DWELLING_M2.modern;
  return (expectedFootprint(W, D, year, wealth) * storeys * DWELLING_USABLE_SHARE) / dw;
}

export function plannedSize(population: number, opts: PlannedSizeOpts = {}): PlannedSize {
  const year = opts.year ?? 1900, baroque = opts.baroque === true;
  const [s0, s1] = plannedStoreys(year, baroque);
  const storeys = opts.meanStoreys ?? (s0 + s1) / 2;
  const villasLaid = year >= PLANNED_VILLA_SHARE.fromYear && !baroque;
  const s = Math.min(Math.max(opts.villaShare ?? (villasLaid ? PLANNED_VILLA_SHARE.share : 0), 0), VILLA_MAX_SHARE);
  const households = population / PLANNED_HOUSEHOLD_SIZE;
  const meanW = (PLANNED_LOT_W.lo + PLANNED_LOT_W.hi) / 2;
  const meanD = baroque ? PLANNED_MEAN_LOT_D.baroque : PLANNED_MEAN_LOT_D.modern;
  const rich = year >= 1850 && !baroque ? PLANNED_RICH_SHARE : 0;
  const mix = (W: number): number => (1 - rich) * householdsPerLot(W, meanD, storeys, year, 0.5) + rich * householdsPerLot(W, meanD, storeys, year, 0.85);
  const hhPerLot = mix(meanW);
  // N lots, of which s×N villas with one household each: H = (1−s)N·hhPerLot + sN.
  const lots = households / ((1 - s) * hhPerLot + s);
  const lotsEquivalent = (lots * (1 - s) * hhPerLot) / mix(BASE_LOT_WIDTH_M);
  const meanLotAreaM2 = meanW * meanD;
  const targetAreaM2 = (lots * meanLotAreaM2) / PLANNED_NET_SHARE;
  return {
    households, householdsPerLot: hhPerLot, lotsEquivalent,
    lots, villas: lots * s, meanLotAreaM2, targetAreaM2, densityPerHa: population / (targetAreaM2 / 10_000),
  };
}
