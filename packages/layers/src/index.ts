// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Public API of @burgwright/layers (M2 FR-01): the era layers as a plugin over @burgwright/core.
// registerLayers adds the M2 strategies, presets and invariants to a registry set.
import { defaultRegistries, registerPreset, registerStrategy } from "@burgwright/core";
import type { Registries } from "@burgwright/core";
import { M2_PRESETS } from "./presets.ts";
import { baseWater } from "./water/base-water.ts";

export { setLayersClock } from "./robust.ts";

/** Adds every M2 strategy, preset and invariant to `reg` (default: the process-wide registries). */
export function registerLayers(reg: Registries = defaultRegistries): void {
  registerStrategy(baseWater, reg);
  for (const p of M2_PRESETS) registerPreset(p, reg);
}
