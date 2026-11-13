// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Registers the built-in strategies, presets, invariants and operations into the default registries.
import { addInvariant, addPreset, addStrategy, defaultRegistries } from "./registry.ts";
import { BUILTIN_INVARIANTS } from "./invariants/builtin.ts";
import { BUILTIN_OPERATIONS } from "./ops/builtin-ops.ts";
import { addOperation } from "./ops/registry.ts";
import { baseEmpty } from "./strategies/base-empty.ts";
import { testHamlet } from "./strategies/test-hamlet.ts";
import { PRESET_EMPTY, PRESET_TEST_HAMLET } from "./presets.ts";

addStrategy(defaultRegistries, baseEmpty);
addStrategy(defaultRegistries, testHamlet);
addPreset(defaultRegistries, PRESET_EMPTY);
addPreset(defaultRegistries, PRESET_TEST_HAMLET);
for (const inv of BUILTIN_INVARIANTS) addInvariant(defaultRegistries, inv);
for (const op of BUILTIN_OPERATIONS) addOperation(defaultRegistries, op);
