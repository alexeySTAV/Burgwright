// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Built-in presets (FR-18). Frames are centred on the origin.
import type { Preset } from "./generate/types.ts";

export const PRESET_EMPTY: Preset = {
  id: "empty",
  summary: "Empty frame (400 × 400 m); base.empty can add a straight river: --params {\"base\":{\"river\":true}}",
  frame: { minX: -200, minY: -200, maxX: 200, maxY: 200 },
  layers: [{ id: "base", kind: "base", strategy: "base.empty", params: {} }],
};

export const PRESET_TEST_HAMLET: Preset = {
  id: "test-hamlet",
  summary: "Test hamlet (800 × 800 m): crossroads, 4–12 lots, protected chapel; optional river via base params",
  frame: { minX: -400, minY: -400, maxX: 400, maxY: 400 },
  layers: [
    { id: "base", kind: "base", strategy: "base.empty", params: {} },
    { id: "hamlet", kind: "village", strategy: "test.hamlet", params: {} },
  ],
};
