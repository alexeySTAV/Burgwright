// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Public API of @burgwright/layers (M2 FR-01): the era layers as a plugin over @burgwright/core.
// registerLayers adds the M2 strategies, presets and invariants to a registry set.
import { defaultRegistries, registerInvariant, registerPreset, registerStrategy } from "@burgwright/core";
import type { Registries } from "@burgwright/core";
import { M2_PRESETS, M3A_PRESETS, PRESET_PLANNED_CITY } from "./presets.ts";
import { baseWater } from "./water/base-water.ts";
import { villageForms } from "./strategies/village.ts";
import { organicStreets } from "./strategies/organic-streets.ts";
import { plannedExtension } from "./planned/strategy.ts";
import { WATER_INVARIANTS } from "./water/invariants.ts";
import { LOT_INVARIANTS } from "./shared/invariants.ts";
import { PLANNED_INVARIANTS } from "./planned/invariants.ts";
import { INVT1, INVT2, INVT3 } from "./invariants/holes.ts";

export { setLayersClock } from "./robust.ts";
export { setLayersProbe } from "./probe.ts";
export type { LayersProbe } from "./probe.ts";
export { buildLandValueField, landValueFromModel, registerAttractor, attractorSpec, streetFactor } from "./shared/landvalue/index.ts";
export type { AttractorSource, FieldContext, LandValueField, AttractorSpec } from "./shared/landvalue/index.ts";
export type { WaterSpec } from "./water/spec.ts";
export type { TerrainInput } from "./water/terrain-input.ts";
export { cultureProfile, cultureIds } from "./culture/index.ts";
export type { CultureProfile } from "./culture/index.ts";
export { planSettlement } from "./planner/plan.ts";
export { planFromCityParams } from "./planner/cityparams.ts";
export type { CityParamsV1 } from "./planner/cityparams.ts";
export type { SettlementRequest, PlanResult } from "./planner/plan.ts";
export { planCity } from "./planner/city.ts";
export type { CityRequest } from "./planner/city.ts";

/** Adds every M2 strategy, preset and invariant to `reg` (default: the process-wide registries). */
export function registerLayers(reg: Registries = defaultRegistries): void {
  registerStrategy(baseWater, reg);
  registerStrategy(villageForms, reg);
  registerStrategy(organicStreets, reg);
  registerStrategy(plannedExtension, reg);
  for (const p of M2_PRESETS) registerPreset(p, reg);
  registerPreset(PRESET_PLANNED_CITY, reg);
  for (const p of M3A_PRESETS) registerPreset(p, reg);
  for (const inv of [...WATER_INVARIANTS, ...LOT_INVARIANTS, ...PLANNED_INVARIANTS, INVT1, INVT2, INVT3]) registerInvariant(inv, reg);
}
