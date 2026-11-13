// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Plugins the CLI registers at startup (§7.7, amendment 3 C4). Each entry adds strategies, presets,
// operations, invariants or migrations to the registries it is given. M2 adds @burgwright/layers.
import type { Registries } from "@burgwright/core";
import { registerLayers } from "@burgwright/layers";

export type Plugin = (reg: Registries) => void;

export const PLUGINS: readonly Plugin[] = [registerLayers];
