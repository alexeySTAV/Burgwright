// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Plugins the CLI registers at startup (§7.7, amendment 3 C4). Each entry adds strategies, presets,
// operations, invariants or migrations to the registries it is given. M2 adds @burgwright/layers.
import type { Registries } from "@burgwright/core";
import { registerLayers, setLayersClock } from "@burgwright/layers";

export type Plugin = (reg: Registries) => void;

/** Registers the M2 layers and gives them the CLI's monotonic clock (duration_ms in logs only, M2 §9a). */
function layersPlugin(reg: Registries): void {
  setLayersClock(() => performance.now());
  registerLayers(reg);
}

export const PLUGINS: readonly Plugin[] = [layersPlugin];
