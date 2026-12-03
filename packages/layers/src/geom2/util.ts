// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Small vector and polyline helpers shared by the M2 geometry (geom2) and the strategies.
import { dist, isCCW, ringSignedArea } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { atan2, cos, sin } from "@burgwright/core/math";
import { PROBE } from "../probe.ts";

export const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k];
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
export const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k];
export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1];
export const cross = (a: Vec, b: Vec): number => a[0] * b[1] - a[1] * b[0];
export const len = (a: Vec): number => Math.sqrt(a[0] * a[0] + a[1] * a[1]);
export const lerp = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const perp = (a: Vec): Vec => [-a[1], a[0]];
export function norm(a: Vec): Vec {
  const l = len(a);
  return l === 0 ? [1, 0] : [a[0] / l, a[1] / l];
}
export const dirOf = (ang: number): Vec => [cos(ang), sin(ang)];
export const angleOf = (v: Vec): number => atan2(v[1], v[0]);
export const rot = (v: Vec, ang: number): Vec => {
  const c = cos(ang);
  const s = sin(ang);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c];
};
export const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);
export const sameVec = (a: Vec, b: Vec): boolean => a[0] === b[0] && a[1] === b[1];
/** Smallest absolute difference between two angles, in [0, π]. */
export function angleDiff(a: number, b: number): number {
  let d = (a - b) % (2 * Math.PI);
  if (d < 0) d += 2 * Math.PI;
  return d > Math.PI ? 2 * Math.PI - d : d;
}

/** Closest point on segment ab to p, with its parameter t ∈ [0, 1]. */
export function closestOnSegment(p: Vec, a: Vec, b: Vec): { pt: Vec; t: number; d: number } {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  let t = l2 === 0 ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2;
  t = clamp(t, 0, 1);
  const pt: Vec = [a[0] + dx * t, a[1] + dy * t];
  return { pt, t, d: dist(p, pt) };
}

/** Closest point on a polyline: the point, segment index, distance, and arc length s at it. */
export function closestOnPolyline(p: Vec, pl: readonly Vec[]): { pt: Vec; seg: number; d: number; s: number } {
  let best = { pt: pl[0]!, seg: 0, d: Infinity, s: 0 };
  let acc = 0;
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1]!;
    const b = pl[i]!;
    const c = closestOnSegment(p, a, b);
    const L = dist(a, b);
    if (c.d < best.d) best = { pt: c.pt, seg: i - 1, d: c.d, s: acc + c.t * L };
    acc += L;
  }
  return best;
}

/** Cumulative arc lengths of a polyline (s[0] = 0). */
export function arcLengths(pl: readonly Vec[]): number[] {
  const s = [0];
  for (let i = 1; i < pl.length; i++) s.push(s[i - 1]! + dist(pl[i - 1]!, pl[i]!));
  return s;
}

/** Point and unit tangent at arc length s along a polyline (clamped to its ends). */
export function pointAt(pl: readonly Vec[], s: number, cum: readonly number[] = arcLengths(pl)): { pt: Vec; dir: Vec; seg: number } {
  const total = cum[cum.length - 1]!;
  const t = clamp(s, 0, total);
  let i = 1;
  while (i < pl.length - 1 && cum[i]! < t) i++;
  const a = pl[i - 1]!;
  const b = pl[i]!;
  const L = cum[i]! - cum[i - 1]!;
  const u = L === 0 ? 0 : (t - cum[i - 1]!) / L;
  return { pt: lerp(a, b, u), dir: norm(sub(b, a)), seg: i - 1 };
}

/** The sub-polyline between arc lengths s0 < s1. */
export function slice(pl: readonly Vec[], s0: number, s1: number, cum: readonly number[] = arcLengths(pl)): Vec[] {
  const out: Vec[] = [pointAt(pl, s0, cum).pt];
  for (let i = 1; i < pl.length - 1; i++) if (cum[i]! > s0 && cum[i]! < s1) out.push([pl[i]![0], pl[i]![1]]);
  out.push(pointAt(pl, s1, cum).pt);
  return out;
}

/** Resamples a polyline at a spacing ≤ step (keeps both ends). */
export function resample(pl: readonly Vec[], step: number): Vec[] {
  const cum = arcLengths(pl);
  const total = cum[cum.length - 1]!;
  const n = Math.max(1, Math.ceil(total / step));
  const out: Vec[] = [];
  for (let i = 0; i <= n; i++) out.push(pointAt(pl, (total * i) / n, cum).pt);
  return out;
}

/** Intersection parameters of segments p→p2 and q→q2 (proper or touching), or null if parallel/none. */
export function segIntersect(p: Vec, p2: Vec, q: Vec, q2: Vec): { t: number; u: number; pt: Vec } | null {
  if (PROBE !== null) PROBE.count("segIntersect", 1);
  const r = sub(p2, p);
  const s = sub(q2, q);
  const den = cross(r, s);
  if (Math.abs(den) < 1e-12) return null;
  const qp = sub(q, p);
  const t = cross(qp, s) / den;
  const u = cross(qp, r) / den;
  if (t < -1e-9 || t > 1 + 1e-9 || u < -1e-9 || u > 1 + 1e-9) return null;
  return { t, u, pt: add(p, r, t) };
}

/** Monotone-chain convex hull, CCW, without collinear points. */
export function convexHull(points: readonly Vec[]): Vec[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts.map((p) => [p[0], p[1]] as Vec);
  const cr = (o: Vec, a: Vec, b: Vec): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Vec[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cr(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Vec[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!;
    while (upper.length >= 2 && cr(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/** Regular n-gon approximating a circle, CCW. */
export function circle(c: Vec, r: number, n: number): Vec[] {
  const out: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    out.push([c[0] + r * cos(a), c[1] + r * sin(a)]);
  }
  return out;
}

/** Number of n-gon sides keeping the chord error under `tol` metres (at least `min`). */
export function circleSides(r: number, tol = 0.25, min = 8, max = 64): number {
  if (r <= tol) return min;
  const a = 2 * Math.sqrt(Math.max(0, 2 * r * tol - tol * tol)); // chord length for sagitta tol
  return clamp(Math.ceil((2 * Math.PI * r) / Math.max(a, 1e-6)), min, max);
}

export const ccw = (r: Vec[]): Vec[] => (isCCW(r) ? r : [...r].reverse());
export const cw = (r: Vec[]): Vec[] => (isCCW(r) ? [...r].reverse() : r);
export const rectPolygon = (r: Rect): Polygon => ({ outer: [[r.minX, r.minY], [r.maxX, r.minY], [r.maxX, r.maxY], [r.minX, r.maxY]] });
export const absArea = (r: readonly Vec[]): number => Math.abs(ringSignedArea(r));

/** Oriented rectangle polygon from centre, unit axis u, half extents. */
export function orientedRect(c: Vec, u: Vec, halfLen: number, halfWid: number): Vec[] {
  const v = perp(u);
  return ccw([
    add(add(c, u, -halfLen), v, -halfWid),
    add(add(c, u, halfLen), v, -halfWid),
    add(add(c, u, halfLen), v, halfWid),
    add(add(c, u, -halfLen), v, halfWid),
  ]);
}

/** Minimum-area-ish oriented bounding box via the hull edge directions: centre, unit axis, half sizes. */
export function obb(points: readonly Vec[]): { c: Vec; u: Vec; halfLen: number; halfWid: number } {
  const hull = convexHull(points);
  let best = { c: [0, 0] as Vec, u: [1, 0] as Vec, halfLen: 0, halfWid: 0, area: Infinity };
  const n = hull.length;
  for (let i = 0; i < Math.max(1, n); i++) {
    const a = hull[i] ?? points[0]!;
    const b = hull[(i + 1) % Math.max(1, n)] ?? a;
    const u = norm(sub(b, a));
    const v = perp(u);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of hull.length > 0 ? hull : points) {
      const pu = dot(p, u);
      const pv = dot(p, v);
      u0 = Math.min(u0, pu); u1 = Math.max(u1, pu); v0 = Math.min(v0, pv); v1 = Math.max(v1, pv);
    }
    const area = (u1 - u0) * (v1 - v0);
    if (area < best.area - 1e-9) {
      const cu = (u0 + u1) / 2;
      const cv = (v0 + v1) / 2;
      let hl = (u1 - u0) / 2, hw = (v1 - v0) / 2, uu = u;
      const c: Vec = [u[0] * cu + v[0] * cv, u[1] * cu + v[1] * cv];
      if (hw > hl) { [hl, hw] = [hw, hl]; uu = v; }
      best = { c, u: uu, halfLen: hl, halfWid: hw, area };
    }
  }
  return { c: best.c, u: best.u, halfLen: best.halfLen, halfWid: best.halfWid };
}
