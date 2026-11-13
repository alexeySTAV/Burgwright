// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Coordinate quantization (FR-07): every stored coordinate sits on a 0.1 m grid.
import type { Polygon, Polyline, Rect, Ring, Vec } from "./types.ts";

export const QUANTUM_M = 0.1;
const INV = 10; // 1 / QUANTUM_M, kept as an exact integer

/** Rounds to the nearest 0.1 m (ties toward +∞, as Math.round); never returns -0. */
export function q(x: number): number {
  const r = Math.round(x * INV) / INV;
  return r === 0 ? 0 : r;
}

/** True if x is already on the grid (q(x) === x). */
export function isQuantized(x: number): boolean {
  return Number.isFinite(x) && q(x) === x;
}

export const qVec = (v: readonly number[]): Vec => [q(v[0]!), q(v[1]!)];
export const qRing = (r: readonly (readonly number[])[]): Ring => r.map(qVec);
export const qPolyline = qRing as (r: readonly (readonly number[])[]) => Polyline;
export function qPolygon(p: { outer: readonly (readonly number[])[]; holes?: readonly (readonly (readonly number[])[])[] }): Polygon {
  const out: Polygon = { outer: qRing(p.outer) };
  if (p.holes !== undefined) out.holes = p.holes.map(qRing);
  return out;
}
export const qRect = (r: Rect): Rect => ({ minX: q(r.minX), minY: q(r.minY), maxX: q(r.maxX), maxY: q(r.maxY) });
