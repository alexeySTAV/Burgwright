// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 presets (§7.3). Layer ids: base, village, town (§8.1). Frames are centred on the origin.
import type { Preset } from "@burgwright/core";

const square = (side: number) => ({ minX: -side / 2, minY: -side / 2, maxX: side / 2, maxY: side / 2 });

/** Build Step 1 smoke preset: base.water, flat, no water. */
export const PRESET_M2_SMOKE: Preset = {
  id: "m2-smoke",
  summary: "M2 smoke test (800 × 800 m): base.water with flat relief and no water",
  frame: square(800),
  layers: [{ id: "base", kind: "base", strategy: "base.water", params: { relief: "flat" } }],
};

export const M2_PRESETS: readonly Preset[] = [PRESET_M2_SMOKE];
