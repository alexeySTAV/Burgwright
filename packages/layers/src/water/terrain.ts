// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Terrain convention used by every M2 (and later) layer: heights are samples at the grid NODES
// origin + (col · cellM, row · cellM), row-major; between nodes the surface is bilinear; outside the
// grid it is clamped to the nearest edge. The same sampler backs INV-W1 and the generator's repair
// pass, so the generator's guarantee and the invariant agree bit for bit.
import type { Terrain } from "@burgwright/core";
import { q } from "@burgwright/core/geom";
import type { Rect, Vec } from "@burgwright/core/geom";

export interface Grid {
  cellM: number;
  ox: number;
  oy: number;
  cols: number;
  rows: number;
}

/** Grid covering the frame: cellM = clamp(side / 200, 4, 60) on the 0.1 m grid (M2 §6.2 step 1). */
export function frameGrid(f: Rect): Grid {
  const side = Math.max(f.maxX - f.minX, f.maxY - f.minY);
  const cellM = q(Math.min(60, Math.max(4, side / 200)));
  return { cellM, ox: f.minX, oy: f.minY, cols: Math.ceil((f.maxX - f.minX) / cellM - 1e-9) + 1, rows: Math.ceil((f.maxY - f.minY) / cellM - 1e-9) + 1 };
}

export const gridOf = (t: { cellM: number; origin: readonly number[]; cols: number; rows: number }): Grid => ({ cellM: t.cellM, ox: t.origin[0]!, oy: t.origin[1]!, cols: t.cols, rows: t.rows });
export const nodePos = (g: Grid, i: number): Vec => [g.ox + (i % g.cols) * g.cellM, g.oy + Math.floor(i / g.cols) * g.cellM];

/** The 4 nodes and bilinear weights around p (clamped to the grid). */
export function stencil(g: Grid, p: Vec): { idx: [number, number, number, number]; w: [number, number, number, number] } {
  const fx = Math.min(Math.max((p[0] - g.ox) / g.cellM, 0), g.cols - 1);
  const fy = Math.min(Math.max((p[1] - g.oy) / g.cellM, 0), g.rows - 1);
  const x0 = Math.min(Math.floor(fx), g.cols - 2 < 0 ? 0 : g.cols - 2);
  const y0 = Math.min(Math.floor(fy), g.rows - 2 < 0 ? 0 : g.rows - 2);
  const x1 = Math.min(x0 + 1, g.cols - 1);
  const y1 = Math.min(y0 + 1, g.rows - 1);
  const tx = fx - x0;
  const ty = fy - y0;
  return {
    idx: [y0 * g.cols + x0, y0 * g.cols + x1, y1 * g.cols + x0, y1 * g.cols + x1],
    w: [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty],
  };
}

export function sampleHeights(g: Grid, heights: ArrayLike<number>, p: Vec): number {
  const { idx, w } = stencil(g, p);
  return heights[idx[0]]! * w[0] + heights[idx[1]]! * w[1] + heights[idx[2]]! * w[2] + heights[idx[3]]! * w[3];
}

/** Height at p on a stored Terrain. */
export const heightAt = (t: Terrain | { cellM: number; origin: readonly number[]; cols: number; rows: number; heights: readonly number[] }, p: Vec): number =>
  sampleHeights(gridOf(t), t.heights, p);

/** Slope (rise over run) at p, by central differences over one cell. */
export function slopeAt(t: { cellM: number; origin: readonly number[]; cols: number; rows: number; heights: readonly number[] }, p: Vec): number {
  const c = t.cellM;
  const gx = (heightAt(t, [p[0] + c / 2, p[1]]) - heightAt(t, [p[0] - c / 2, p[1]])) / c;
  const gy = (heightAt(t, [p[0], p[1] + c / 2]) - heightAt(t, [p[0], p[1] - c / 2])) / c;
  return Math.sqrt(gx * gx + gy * gy);
}

/** Sample points every `step` metres along a polyline, from its start (INV-W1). */
export function samplePoints(pl: readonly Vec[], step: number): Vec[] {
  const out: Vec[] = [];
  let carry = 0;
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1]!;
    const b = pl[i]!;
    const L = Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
    let s = carry;
    while (s <= L) {
      out.push([a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L]);
      s += step;
    }
    carry = s - L;
  }
  const last = pl[pl.length - 1]!;
  const prev = out[out.length - 1];
  if (prev === undefined || prev[0] !== last[0] || prev[1] !== last[1]) out.push([last[0], last[1]]);
  return out;
}

/** Tolerance of INV-W1 (M2 §7.4). */
export const W1_TOLERANCE_M = 0.1;
