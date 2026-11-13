// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Strategy "base.water" (M2 FR-10…FR-14, §6.2): terrain plus the water bodies a WaterSpec asks for.
// Step 1 scaffold: flat terrain only; water synthesis arrives in build Step 5.
import type { LayerStrategy, Terrain } from "@burgwright/core";
import { runStrategy } from "../robust.ts";

export const baseWater: LayerStrategy = {
  id: "base.water",
  version: 1,
  kind: "base",
  params: {
    relief: { type: "enum", values: ["flat", "rolling", "hilly"], optional: true, doc: 'Relief amplitude class (default "rolling").' },
  },
  generate(ctx) {
    return runStrategy(ctx, "base.water", () => {
    const f = ctx.frame;
    const side = Math.max(f.maxX - f.minX, f.maxY - f.minY);
    const cellM = Math.min(60, Math.max(4, side / 200));
    const cols = Math.ceil((f.maxX - f.minX) / cellM) + 1;
    const rows = Math.ceil((f.maxY - f.minY) / cellM) + 1;
    const terrain: Terrain = { cellM, origin: [f.minX, f.minY], cols, rows, heights: new Array<number>(cols * rows).fill(5) };
    return { entities: {}, terrain, demolish: [] };
    });
  },
};
