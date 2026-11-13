// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Measures: signed area, orientation, centroid, bbox, polyline length and midpoint.
import type { Polygon, Polyline, Rect, Ring, Vec } from "./types.ts";

/** Signed area by the shoelace formula; > 0 for counter-clockwise rings (y up). */
export function ringSignedArea(r: readonly Vec[]): number {
  let s = 0;
  const n = r.length;
  for (let i = 0; i < n; i++) {
    const a = r[i]!;
    const b = r[(i + 1) % n]!;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

export const isCCW = (r: readonly Vec[]): boolean => ringSignedArea(r) > 0;

/** Unsigned area of a polygon: |outer| − Σ|holes|. */
export function polygonArea(p: Polygon): number {
  let a = Math.abs(ringSignedArea(p.outer));
  for (const h of p.holes ?? []) a -= Math.abs(ringSignedArea(h));
  return a;
}

/** Number of distinct vertices of a ring. */
export function distinctVertexCount(r: readonly Vec[]): number {
  const seen = new Set<string>();
  for (const v of r) seen.add(`${v[0]},${v[1]}`);
  return seen.size;
}

/** Area centroid of a polygon (holes subtracted); the vertex mean of the outer ring if degenerate. */
export function areaCentroid(p: Polygon): Vec {
  let A = 0;
  let cx = 0;
  let cy = 0;
  const add = (r: readonly Vec[], sign: number): void => {
    const n = r.length;
    // Translate to the first vertex for numerical stability.
    const o = r[0]!;
    const ringA = Math.sign(ringSignedArea(r)) || 1;
    for (let i = 0; i < n; i++) {
      const a = r[i]!;
      const b = r[(i + 1) % n]!;
      const ax = a[0] - o[0];
      const ay = a[1] - o[1];
      const bx = b[0] - o[0];
      const by = b[1] - o[1];
      const cr = ax * by - bx * ay;
      A += (sign * ringA * cr) / 2;
      cx += (sign * ringA * (ax + bx + 3 * o[0]) * cr) / 6;
      cy += (sign * ringA * (ay + by + 3 * o[1]) * cr) / 6;
    }
  };
  if (p.outer.length === 0) return [0, 0];
  add(p.outer, 1);
  for (const h of p.holes ?? []) if (h.length > 0) add(h, -1);
  if (Math.abs(A) < 1e-9) return vertexMean(p.outer);
  return [cx / A, cy / A];
}

export function vertexMean(r: readonly Vec[]): Vec {
  if (r.length === 0) return [0, 0];
  let x = 0;
  let y = 0;
  for (const v of r) {
    x += v[0];
    y += v[1];
  }
  return [x / r.length, y / r.length];
}

export function polylineLength(pl: readonly Vec[]): number {
  let s = 0;
  for (let i = 1; i < pl.length; i++) s += dist(pl[i - 1]!, pl[i]!);
  return s;
}

/** The point halfway along a polyline by length; the first point for zero-length lines. */
export function polylineMidpoint(pl: readonly Vec[]): Vec {
  if (pl.length === 0) return [0, 0];
  const half = polylineLength(pl) / 2;
  let acc = 0;
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1]!;
    const b = pl[i]!;
    const d = dist(a, b);
    if (acc + d >= half && d > 0) {
      const t = (half - acc) / d;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
    acc += d;
  }
  return [pl[0]![0], pl[0]![1]];
}

export function dist(a: Vec, b: Vec): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return Math.sqrt(dx * dx + dy * dy);
}

export function bboxOfPoints(pts: readonly Vec[]): Rect | null {
  if (pts.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p[0] < minX) minX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] > maxY) maxY = p[1];
  }
  return { minX, minY, maxX, maxY };
}

export const bboxOfPolygon = (p: Polygon): Rect | null => bboxOfPoints(p.outer);

export function rectUnion(a: Rect | null, b: Rect | null): Rect | null {
  if (a === null) return b;
  if (b === null) return a;
  return {
    minX: Math.min(a.minX, b.minX),
    minY: Math.min(a.minY, b.minY),
    maxX: Math.max(a.maxX, b.maxX),
    maxY: Math.max(a.maxY, b.maxY),
  };
}

export const rectsIntersect = (a: Rect, b: Rect): boolean =>
  a.minX <= b.maxX && b.minX <= a.maxX && a.minY <= b.maxY && b.minY <= a.maxY;

export const rectContainsPoint = (r: Rect, p: Vec): boolean =>
  p[0] >= r.minX && p[0] <= r.maxX && p[1] >= r.minY && p[1] <= r.maxY;

export const rectContainsRect = (outer: Rect, inner: Rect): boolean =>
  inner.minX >= outer.minX && inner.maxX <= outer.maxX && inner.minY >= outer.minY && inner.maxY <= outer.maxY;

export const expandRect = (r: Rect, d: number): Rect => ({ minX: r.minX - d, minY: r.minY - d, maxX: r.maxX + d, maxY: r.maxY + d });

export const pointRect = (p: Vec): Rect => ({ minX: p[0], minY: p[1], maxX: p[0], maxY: p[1] });

export type { Polyline, Ring };
