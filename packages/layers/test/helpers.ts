// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Isolated test registries: the core built-ins (CONTRIBUTING "Testing conventions") plus the M2 layers.
import { createRegistries } from "@burgwright/core";
import type { Registries } from "@burgwright/core";
import { registerLayers } from "@burgwright/layers";
import { registerBuiltins } from "../../core/src/builtin.ts";

let cached: Registries | undefined;

export function fullRegistries(): Registries {
  if (cached !== undefined) return cached;
  const reg = registerBuiltins(createRegistries());
  registerLayers(reg);
  cached = reg;
  return reg;
}
