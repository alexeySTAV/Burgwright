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

const ERA = { from: 1100, to: 1800 };
const base = (params: object = {}) => ({ id: "base", kind: "base", strategy: "base.water", params: params as never, era: ERA });
const village = (params: object) => ({ id: "village", kind: "village", strategy: "village.forms", params: params as never, era: ERA });

export const PRESET_HAMLET: Preset = {
  id: "hamlet",
  summary: "Hamlet (800 × 800 m): a few farmsteads at a crossroads, P 25",
  frame: square(800),
  layers: [base(), village({ population: 25, form: "hamlet" })],
};
export const PRESET_VILLAGE: Preset = {
  id: "village",
  summary: "Village (1 600 × 1 600 m), form auto, P 300",
  frame: square(1600),
  layers: [base(), village({ population: 300, form: "auto" })],
};
export const PRESET_RIVER_VILLAGE: Preset = {
  id: "river-village",
  summary: "River village (1 600 × 1 600 m): one 20–33 m river, form auto, P 250 — crossings are fords or ferries",
  frame: square(1600),
  layers: [base({ rivers: [{ id: "r1", enter: 1, widthM: 33 }] }), village({ population: 250, form: "auto" })],
};

// Reserved layer kind "fields" (M2 FR-61, §11): farmland becomes its own layer between base and
// village/town, e.g. { id: "fields", kind: "fields", strategy: "fields.<name>", params: {} }.
// Not generated in M2; villages already leave the land outside their lots free.

export const M2_PRESETS: readonly Preset[] = [PRESET_M2_SMOKE, PRESET_HAMLET, PRESET_VILLAGE, PRESET_RIVER_VILLAGE];
