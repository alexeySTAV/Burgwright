// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Clipping against an axis-aligned rectangle: convex polygons (half-plane clipping, one edge of the
// rectangle at a time) and lines (parametric slab test).
import type { Rect, Vec } from "./types.ts";

type Plane = { inside: (p: Vec) => boolean; cut: (a: Vec, b: Vec) => Vec };

function planes(r: Rect): Plane[] {
  const lerpX = (a: Vec, b: Vec, x: number): Vec => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
  const lerpY = (a: Vec, b: Vec, y: number): Vec => [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y];
  return [
    { inside: (p) => p[0] >= r.minX, cut: (a, b) => lerpX(a, b, r.minX) },
    { inside: (p) => p[0] <= r.maxX, cut: (a, b) => lerpX(a, b, r.maxX) },
    { inside: (p) => p[1] >= r.minY, cut: (a, b) => lerpY(a, b, r.minY) },
    { inside: (p) => p[1] <= r.maxY, cut: (a, b) => lerpY(a, b, r.maxY) },
  ];
}

/** Intersection of a convex polygon with a rectangle (possibly empty). */
export function clipConvexToRect(poly: readonly Vec[], r: Rect): Vec[] {
  let pts: Vec[] = poly.map((p) => [p[0], p[1]] as Vec);
  for (const pl of planes(r)) {
    if (pts.length === 0) break;
    const next: Vec[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % pts.length]!;
      const ia = pl.inside(a);
      const ib = pl.inside(b);
      if (ia) next.push(a);
      if (ia !== ib) next.push(pl.cut(a, b));
    }
    pts = next;
  }
  return pts;
}

/** The part of the infinite line through p with direction d that lies in r, as [t0, t1]; null if none. */
export function lineRectParams(p: Vec, d: Vec, r: Rect): [number, number] | null {
  let t0 = -Infinity;
  let t1 = Infinity;
  const axes: [number, number, number, number][] = [
    [p[0], d[0], r.minX, r.maxX],
    [p[1], d[1], r.minY, r.maxY],
  ];
  for (const [o, dir, lo, hi] of axes) {
    if (dir === 0) {
      if (o < lo || o > hi) return null;
      continue;
    }
    let a = (lo - o) / dir;
    let b = (hi - o) / dir;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
  }
  return t0 <= t1 ? [t0, t1] : null;
}

/** Removes consecutive duplicate points (including last == first). */
export function dedupeRing(r: readonly Vec[]): Vec[] {
  const out: Vec[] = [];
  for (const p of r) {
    const last = out[out.length - 1];
    if (last === undefined || last[0] !== p[0] || last[1] !== p[1]) out.push([p[0], p[1]]);
  }
  while (out.length > 1 && out[0]![0] === out[out.length - 1]![0] && out[0]![1] === out[out.length - 1]![1]) out.pop();
  return out;
}
