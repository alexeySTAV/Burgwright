// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// planFromCityParams (M2 FR-71, §6.7): FMG's decoded CityParams v1 fields → a SettlementRequest.
// Pure and total: every input maps to a request (out-of-range values are clamped); choices the
// contract leaves to "the stream" are drawn from streamFor(seed, "cityParams", …).
import { streamFor } from "@burgwright/core";
import { HARBOUR_BASIN_POPULATION, ORGANIC_MAX_POPULATION } from "../tuning.ts";
import type { SettlementRequest } from "./plan.ts";
import type { WaterSpec } from "../water/spec.ts";

/** The decoded field set of docs/external/fmg-city-params-v1.md §2. */
export interface CityParamsV1 {
  seed: string;
  name: string;
  population: number;
  size: number;
  coast: boolean;
  river: boolean;
  farms: boolean;
  citadel: boolean;
  urbanCastle: boolean;
  hub: boolean;
  plaza: boolean;
  temple: boolean;
  walls: boolean;
  shantytown: boolean;
  port: boolean;
  sea?: number;
}

const norm2 = (d: number): number => ((d % 2) + 2) % 2;

export function planFromCityParams(p: CityParamsV1): SettlementRequest {
  const seed = typeof p.seed === "string" ? p.seed.slice(0, 256) : String(p.seed);
  const rng = (k: string) => streamFor(seed, "cityParams", k);
  const population = Math.min(ORGANIC_MAX_POPULATION, Math.max(1, Math.round(Number.isFinite(p.population) ? p.population : 1)));
  // `size` (MFCG 6–100) is redundant with population here: ignored (§6.7, STUBS).
  const water: WaterSpec = {};
  const hasCoast = p.coast === true;
  const sea = hasCoast ? norm2(Number.isFinite(p.sea) ? (p.sea as number) : rng("sea").float(0, 2)) : null;
  if (sea !== null) water.coast = { dir: sea, shape: rng("coast shape").pick(["straight", "bay", "headland"] as const) };
  if (p.river === true) {
    const enter = sea !== null ? norm2(sea + 1 + rng("river").float(-0.15, 0.15)) : norm2(rng("river").float(0, 2));
    water.rivers = [sea !== null ? { id: "r1", enter, exit: "coast" } : { id: "r1", enter }];
  }
  const hasWater = hasCoast || p.river === true;
  const req: SettlementRequest = { seed, population };
  if (typeof p.name === "string" && p.name.length > 0) req.name = p.name.slice(0, 120);
  if (Object.keys(water).length > 0) req.water = water;
  if (p.farms === true) req.farms = true;
  if (p.citadel === true) req.citadel = true;
  if (p.citadel === true && p.urbanCastle === true) req.citadelInside = true;
  if (p.hub === true) req.approaches = 4;
  req.plaza = p.plaza === true;
  req.temple = p.temple === true;
  req.walls = p.walls === true ? "wall" : "none";
  if (p.shantytown === true) req.shanty = true;
  // A port needs water; an inland "port" flag without coast or river is dropped (DECISIONS).
  if (p.port === true && hasWater) {
    req.port = true;
    if (hasCoast && population >= HARBOUR_BASIN_POPULATION) req.water = { ...water, harbour: { on: "coast" } };
  }
  return req;
}
