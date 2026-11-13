// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Registers the built-in strategies, presets, invariants and operations into the default registries.
import { addInvariant, addPreset, addStrategy, defaultRegistries } from "./registry.ts";
import type { Registries } from "./registry.ts";
import { BUILTIN_INVARIANTS } from "./invariants/builtin.ts";
import { BUILTIN_OPERATIONS } from "./ops/builtin-ops.ts";
import { addOperation } from "./ops/registry.ts";
import { baseEmpty } from "./strategies/base-empty.ts";
import { testHamlet } from "./strategies/test-hamlet.ts";
import { PRESET_EMPTY, PRESET_TEST_HAMLET } from "./presets.ts";

/** Adds every built-in strategy, preset, invariant and operation to `reg` (internal; tests use it). */
export function registerBuiltins(reg: Registries): Registries {
  addStrategy(reg, baseEmpty);
  addStrategy(reg, testHamlet);
  addPreset(reg, PRESET_EMPTY);
  addPreset(reg, PRESET_TEST_HAMLET);
  for (const inv of BUILTIN_INVARIANTS) addInvariant(reg, inv);
  for (const op of BUILTIN_OPERATIONS) addOperation(reg, op);
  return reg;
}

registerBuiltins(defaultRegistries);
