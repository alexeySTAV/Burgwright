// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Plugins the CLI registers at startup (§7.7, amendment 3 C4). Each entry adds strategies, presets,
// operations, invariants or migrations to the registries it is given. Empty in M1; a plugin milestone
// (e.g. M2's @burgwright/layers) appends its register function here:
//   import { registerLayers } from "@burgwright/layers";
//   export const PLUGINS = [registerLayers];
import type { Registries } from "@burgwright/core";

export type Plugin = (reg: Registries) => void;

export const PLUGINS: readonly Plugin[] = [];
