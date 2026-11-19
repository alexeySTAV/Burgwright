// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — mapwright@07d2476 src/mapwright (size presets: population drives lot counts and footprint)
//
// The size model (M2 FR-20, §8.2): population, form → households, target lot counts by type, lot
// dimensions, storeys and the built-area estimate that sizes the frame and the growth radius.
import {
  BUILT_FRACTION, CORE_HOUSEHOLD_SHARE, CORE_MEAN_W15, SUBURB_MEAN_W15, expectedWidth, HOUSEHOLD_SIZE, HOUSEHOLDS_PER_LOT, LOT_DIMS, NON_RESIDENTIAL_SHARE, SHANTY_HOUSEHOLDS_PER_LOT,
  SHANTY_SHARE, VILLAGE_CHURCH_POPULATION, VILLAGE_FARM_SHARE,
} from "../tuning.ts";

export interface SizePlan {
  form: "village" | "town";
  population: number;
  households: number;
  /** Residential lots: town houses (core + suburb) or village cottages. Excludes shanty lots. */
  residential: number;
  /** Shantytown lots (residential, tag informal=1). */
  shanty: number;
  /** Farmstead lots (villages). */
  farm: number;
  /** Civic, religious, commercial lots (towns), or church + green (villages). */
  nonResidential: number;
  /** residential + shanty + farm: the FR-21 target. */
  target: number;
  total: number;
  meanLotAreaM2: number;
  builtAreaM2: number;
  builtDiameterM: number;
  storeys: { core: [number, number]; suburb: [number, number]; village: [number, number] };
}

const mid = (r: readonly [number, number] | readonly number[]): number => (r[0]! + r[1]!) / 2;
const area = (d: { width: readonly number[]; depth: readonly number[] }): number => mid(d.width) * mid(d.depth);

export function sizePlan(population: number, form: "village" | "town", opts: { shanty?: boolean } = {}): SizePlan {
  const P = Math.max(1, population);
  if (form === "village") {
    const households = Math.max(1, Math.round(P / HOUSEHOLD_SIZE.village));
    const farm = Math.max(1, Math.round(households * VILLAGE_FARM_SHARE));
    const residential = households - farm;
    const nonResidential = P >= VILLAGE_CHURCH_POPULATION ? 1 : 0;
    const lotArea = farm * area(LOT_DIMS.farm) + residential * area(LOT_DIMS.cottage);
    const total = farm + residential + nonResidential;
    const builtAreaM2 = lotArea / BUILT_FRACTION;
    return {
      form, population: P, households, residential, shanty: 0, farm, nonResidential, target: farm + residential, total,
      meanLotAreaM2: lotArea / Math.max(1, farm + residential), builtAreaM2, builtDiameterM: 2 * Math.sqrt(builtAreaM2 / Math.PI),
      storeys: { core: [1, 2], suburb: [1, 1], village: [1, 1] },
    };
  }
  const shantyPeople = opts.shanty === true ? P * SHANTY_SHARE : 0;
  const households = Math.max(1, Math.round(P / HOUSEHOLD_SIZE.town));
  const shantyHh = Math.round(shantyPeople / HOUSEHOLD_SIZE.town);
  const mainHh = households - shantyHh;
  const residential = Math.max(1, Math.round(mainHh * (CORE_HOUSEHOLD_SHARE / HOUSEHOLDS_PER_LOT.core + (1 - CORE_HOUSEHOLD_SHARE) / HOUSEHOLDS_PER_LOT.suburb)));
  const shanty = Math.round(shantyHh / SHANTY_HOUSEHOLDS_PER_LOT);
  const nonResidential = Math.round(((residential + shanty) * NON_RESIDENTIAL_SHARE) / (1 - NON_RESIDENTIAL_SHARE));
  // Mean lot area under the wealth width curve (§6.5.5): expected width × mean depth.
  const meanLotAreaM2 = CORE_HOUSEHOLD_SHARE * expectedWidth(CORE_MEAN_W15) * mid(LOT_DIMS.core.depth) + (1 - CORE_HOUSEHOLD_SHARE) * expectedWidth(SUBURB_MEAN_W15) * mid(LOT_DIMS.suburb.depth);
  const total = residential + shanty + nonResidential;
  const builtAreaM2 = ((residential + nonResidential) * meanLotAreaM2 + shanty * area(LOT_DIMS.shanty)) / BUILT_FRACTION;
  return {
    form, population: P, households, residential, shanty, farm: 0, nonResidential, target: residential + shanty, total,
    meanLotAreaM2, builtAreaM2, builtDiameterM: 2 * Math.sqrt(builtAreaM2 / Math.PI),
    storeys: { core: [2, 3], suburb: [1, 2], village: [1, 1] },
  };
}

/** Frame side for a built diameter: clamp(round100(2.5 × D + 400), 600, 24 000) (§7.1). */
export const frameSide = (builtDiameterM: number): number => Math.min(24_000, Math.max(600, Math.round((2.5 * builtDiameterM + 400) / 100) * 100));
