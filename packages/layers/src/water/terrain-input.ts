// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// External terrain (M2 FR-85, §7.2, amendment 1): a height grid that replaces the synthetic relief
// (resampled bilinearly to the layer grid), or hints (downhill direction and slope, base elevation,
// relief class) that shape it. Water from the WaterSpec is carved or raised afterwards; the caller's
// terrain never drops a requested water feature.
import type { Json } from "@burgwright/core";
import type { Rect } from "@burgwright/core/geom";
import { cos, sin } from "@burgwright/core/math";
import { sampleHeights } from "./terrain.ts";
import type { Grid } from "./terrain.ts";

export type TerrainInput =
  | { grid: { cellM: number; origin: [number, number]; cols: number; rows: number; heights: number[] } }
  | { hints: { slopeDir?: number; slopePct?: number; elevationM?: number; relief?: "flat" | "rolling" | "hilly" } };

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const fin = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
export const MAX_TERRAIN_CELLS = 1_000_000;

export function parseTerrainInput(raw: Json | undefined, frame: Rect): { ok: true; t: TerrainInput | null } | { ok: false; errors: { path: string; message: string }[] } {
  if (raw === undefined || raw === null) return { ok: true, t: null };
  const bad = (path: string, message: string) => ({ ok: false as const, errors: [{ path, message }] });
  if (!isObj(raw)) return bad("terrain", "must be { grid } or { hints }");
  const keys = Object.keys(raw);
  if (keys.length !== 1 || (keys[0] !== "grid" && keys[0] !== "hints")) return bad("terrain", "must be { grid } or { hints }");
  if (isObj(raw["grid"])) {
    const gr = raw["grid"];
    const cellM = gr["cellM"], origin = gr["origin"], cols = gr["cols"], rows = gr["rows"], heights = gr["heights"];
    if (!fin(cellM) || cellM <= 0) return bad("terrain.grid.cellM", "must be a positive number");
    if (!Array.isArray(origin) || origin.length !== 2 || !origin.every(fin)) return bad("terrain.grid.origin", "must be [x, y]");
    if (!Number.isSafeInteger(cols) || !Number.isSafeInteger(rows) || (cols as number) < 2 || (rows as number) < 2) return bad("terrain.grid", "cols and rows must be integers ≥ 2");
    if ((cols as number) * (rows as number) > MAX_TERRAIN_CELLS) return bad("terrain.grid", `at most ${MAX_TERRAIN_CELLS} cells`);
    if (!Array.isArray(heights) || heights.length !== (cols as number) * (rows as number) || !heights.every((h) => fin(h) && Math.abs(h as number) < 20000)) return bad("terrain.grid.heights", "must be cols × rows finite heights in metres");
    const o = origin as number[];
    const ex = o[0]! + ((cols as number) - 1) * cellM, ey = o[1]! + ((rows as number) - 1) * cellM;
    if (o[0]! > frame.minX || o[1]! > frame.minY || ex < frame.maxX || ey < frame.maxY) return bad("terrain.grid", "must cover the frame");
    return { ok: true, t: { grid: { cellM, origin: [o[0]!, o[1]!], cols: cols as number, rows: rows as number, heights: heights as number[] } } };
  }
  if (isObj(raw["hints"])) {
    const h = raw["hints"];
    for (const k of Object.keys(h)) if (!["slopeDir", "slopePct", "elevationM", "relief"].includes(k)) return bad(`terrain.hints.${k.slice(0, 40)}`, "unknown key");
    if (h["slopeDir"] !== undefined && !fin(h["slopeDir"])) return bad("terrain.hints.slopeDir", "must be a finite number");
    if (h["slopePct"] !== undefined && (!fin(h["slopePct"]) || h["slopePct"] < 0 || h["slopePct"] > 15)) return bad("terrain.hints.slopePct", "must be 0..15");
    if (h["elevationM"] !== undefined && (!fin(h["elevationM"]) || Math.abs(h["elevationM"]) > 5000)) return bad("terrain.hints.elevationM", "must be −5000..5000");
    if (h["relief"] !== undefined && !["flat", "rolling", "hilly"].includes(h["relief"] as string)) return bad("terrain.hints.relief", 'must be "flat", "rolling" or "hilly"');
    return { ok: true, t: { hints: h as never } };
  }
  return bad("terrain", "must be { grid } or { hints }");
}

/** Base heights at the layer's nodes before water is carved (a given grid, or relief shaped by hints). */
export function baseHeights(g: Grid, t: TerrainInput, relief: (x: number, y: number, amp: number) => number, centre: [number, number]): Float64Array {
  const N = g.cols * g.rows;
  const h = new Float64Array(N);
  if ("grid" in t) {
    const src = { cellM: t.grid.cellM, ox: t.grid.origin[0], oy: t.grid.origin[1], cols: t.grid.cols, rows: t.grid.rows };
    for (let i = 0; i < N; i++) h[i] = sampleHeights(src, t.grid.heights, [g.ox + (i % g.cols) * g.cellM, g.oy + Math.floor(i / g.cols) * g.cellM]);
    return h;
  }
  const hi = t.hints;
  const A = hi.relief === "flat" ? 3 : hi.relief === "hilly" ? 50 : 15;
  const base = hi.elevationM ?? A + 1;
  const d = hi.slopeDir !== undefined ? [cos(hi.slopeDir * Math.PI), sin(hi.slopeDir * Math.PI)] : [0, 0];
  const k = (hi.slopePct ?? 0) / 100;
  for (let i = 0; i < N; i++) {
    const x = g.ox + (i % g.cols) * g.cellM, y = g.oy + Math.floor(i / g.cols) * g.cellM;
    h[i] = base + relief(x, y, A) - k * ((x - centre[0]) * d[0]! + (y - centre[1]) * d[1]!);
  }
  return h;
}
