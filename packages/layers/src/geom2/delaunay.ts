// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:bowyer-watson; ref:lloyd
//
// Bowyer–Watson Delaunay triangulation, Voronoi cells as intersections of half-planes bounded by the
// Delaunay neighbours' bisectors (clipped to a rectangle), and Lloyd relaxation.
import type { Rect, Vec } from "@burgwright/core/geom";
import { areaCentroid, clipConvexToRect } from "@burgwright/core/geom";

export interface Triangulation {
  points: Vec[];
  /** Triangles as point index triples, CCW, sorted. */
  triangles: [number, number, number][];
}

function circum(a: Vec, b: Vec, c: Vec): { x: number; y: number; r2: number } {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  if (Math.abs(d) < 1e-12) return { x: 0, y: 0, r2: Infinity };
  const a2 = a[0] * a[0] + a[1] * a[1];
  const b2 = b[0] * b[0] + b[1] * b[1];
  const c2 = c[0] * c[0] + c[1] * c[1];
  const x = (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d;
  const y = (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d;
  return { x, y, r2: (a[0] - x) ** 2 + (a[1] - y) ** 2 };
}

/** Delaunay triangulation of distinct points (insertion in the given order; O(n²) worst case). */
export function delaunay(points: readonly Vec[]): Triangulation {
  const pts: Vec[] = points.map((p) => [p[0], p[1]]);
  const n = pts.length;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) { minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]); maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]); }
  const d = Math.max(maxX - minX, maxY - minY, 1) * 20;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const all: Vec[] = [...pts, [cx - d, cy - d], [cx + d, cy - d], [cx, cy + d]];
  type T = { a: number; b: number; c: number; x: number; y: number; r2: number };
  const mk = (a: number, b: number, c: number): T => ({ a, b, c, ...circum(all[a]!, all[b]!, all[c]!) });
  let tris: T[] = [mk(n, n + 1, n + 2)];
  for (let i = 0; i < n; i++) {
    const p = all[i]!;
    const bad: T[] = [];
    const keep: T[] = [];
    for (const t of tris) ((p[0] - t.x) ** 2 + (p[1] - t.y) ** 2 < t.r2 * (1 - 1e-12) ? bad : keep).push(t);
    const edges = new Map<string, [number, number]>();
    for (const t of bad) {
      for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]] as [number, number][]) {
        const k = u < v ? `${u},${v}` : `${v},${u}`;
        if (edges.has(k)) edges.delete(k);
        else edges.set(k, [u, v]);
      }
    }
    for (const k of [...edges.keys()].sort()) {
      const [u, v] = edges.get(k)!;
      keep.push(mk(u, v, i));
    }
    tris = keep;
  }
  const out: [number, number, number][] = [];
  for (const t of tris) {
    if (t.a >= n || t.b >= n || t.c >= n) continue;
    const [a, b, c] = [t.a, t.b, t.c];
    const o = (all[b]![0] - all[a]![0]) * (all[c]![1] - all[a]![1]) - (all[b]![1] - all[a]![1]) * (all[c]![0] - all[a]![0]);
    const tri: [number, number, number] = o > 0 ? [a, b, c] : [a, c, b];
    // Rotate so the smallest index is first, for a canonical order.
    while (tri[0] !== Math.min(...tri)) tri.push(tri.shift()!);
    out.push(tri);
  }
  out.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
  return { points: pts, triangles: out };
}

/** Delaunay neighbours of every point, sorted. */
export function neighbours(t: Triangulation): number[][] {
  const nb = t.points.map(() => new Set<number>());
  for (const [a, b, c] of t.triangles) {
    nb[a]!.add(b).add(c);
    nb[b]!.add(a).add(c);
    nb[c]!.add(a).add(b);
  }
  return nb.map((s) => [...s].sort((x, y) => x - y));
}

/** Clips a convex ring by the half-plane of points nearer to p than to q. */
function clipBisector(ring: Vec[], p: Vec, q: Vec): Vec[] {
  const m: Vec = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const nx = q[0] - p[0], ny = q[1] - p[1];
  const side = (v: Vec): number => (v[0] - m[0]) * nx + (v[1] - m[1]) * ny; // ≤ 0: p's side
  const out: Vec[] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
    const sa = side(a), sb = side(b);
    if (sa <= 0) out.push(a);
    if ((sa < 0 && sb > 0) || (sa > 0 && sb < 0)) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/** Voronoi cell (convex ring, CCW) of every point, clipped to `bounds`. */
export function voronoiCells(points: readonly Vec[], bounds: Rect): Vec[][] {
  const t = delaunay(points);
  const nb = neighbours(t);
  const box: Vec[] = [[bounds.minX, bounds.minY], [bounds.maxX, bounds.minY], [bounds.maxX, bounds.maxY], [bounds.minX, bounds.maxY]];
  return t.points.map((p, i) => {
    let cell = clipConvexToRect(box, bounds);
    for (const j of nb[i]!) {
      cell = clipBisector(cell, p, t.points[j]!);
      if (cell.length < 3) break;
    }
    return cell;
  });
}

/** Lloyd relaxation: moves the points selected by `movable` to their cell centroids, `passes` times. */
export function lloyd(points: readonly Vec[], bounds: Rect, passes: number, movable: (i: number) => boolean = () => true): Vec[] {
  let pts: Vec[] = points.map((p) => [p[0], p[1]]);
  for (let k = 0; k < passes; k++) {
    const cells = voronoiCells(pts, bounds);
    pts = pts.map((p, i) => (movable(i) && cells[i]!.length >= 3 ? areaCentroid({ outer: cells[i]! }) : p));
  }
  return pts;
}
