// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Buffers: a polyline (optionally with a radius per vertex) becomes the union of one convex "capsule"
// per segment — the hull of the two end discs — so joins and caps are round. Through boolean.ts.
import type { Polygon, Vec } from "@burgwright/core/geom";
import { isCCW, isSimpleRing } from "@burgwright/core/geom";
import { cos as cosT, sin as sinT } from "@burgwright/core/math";
import { difference, fromPc, union } from "./boolean.ts";
import { circle, circleSides, convexHull } from "./util.ts";

/** Convex hull of disc(a, ra) ∪ disc(b, rb), as a ring (CCW). */
export function capsule(a: Vec, b: Vec, ra: number, rb: number, tol = 0.25, minSides = 8): Vec[] {
  const na = circleSides(ra, tol, minSides, 48);
  const nb = circleSides(rb, tol, minSides, 48);
  return convexHull([...circle(a, ra, na), ...circle(b, rb, nb)]);
}

/** Capsule rings of a polyline buffered by radius r (a number or one radius per vertex). */
export function capsules(pl: readonly Vec[], r: number | readonly number[], tol = 0.25, minSides = 8): Polygon[] {
  const rad = (i: number): number => (typeof r === "number" ? r : r[i]!);
  const out: Polygon[] = [];
  if (pl.length === 1) out.push({ outer: circle(pl[0]!, rad(0), circleSides(rad(0), tol)) });
  for (let i = 1; i < pl.length; i++) out.push({ outer: capsule(pl[i - 1]!, pl[i]!, rad(i - 1), rad(i), tol, minSides) });
  return out;
}

/** The buffer of a polyline as clean polygons. */
export function bufferPolyline(pl: readonly Vec[], r: number | readonly number[], tol = 0.25): Polygon[] {
  return union(capsules(pl, r, tol));
}

/**
 * The polygons grown by r (their union with a band of width r around every ring). Subtracting a
 * grown shape leaves a gap of about r, which absorbs the 0.1 m re-quantization of shared boundaries,
 * so neighbours never overlap by rounding.
 */
export function grow(polys: readonly Polygon[], r: number): Polygon[] {
  const parts: Polygon[] = [...polys];
  for (const p of polys) for (const ring of [p.outer, ...(p.holes ?? [])]) parts.push(...capsules([...ring, ring[0]!], r, 0.05));
  return union(parts);
}

/** The polygon minus a band of width r along its boundary (a cheap inward offset). */
export function shrink(p: Polygon, r: number): Polygon[] {
  const fast = shrinkConvex(p, r);
  if (fast !== null) return fast;
  const band: Polygon[] = [];
  for (const ring of [p.outer, ...(p.holes ?? [])]) band.push(...capsules([...ring, ring[0]!], r, 0.05));
  return difference(p, band);
}

/**
 * Fast path of shrink for a strictly convex polygon without holes: its inward offset is the
 * intersection of the edge half-planes moved in by r (Sutherland–Hodgman against the polygon
 * itself). Returns null when the polygon is not convex or the result is degenerate (the general
 * path then decides).
 */
export function shrinkConvex(p: Polygon, r: number): Polygon[] | null {
  if (p.holes !== undefined && p.holes.length > 0) return null;
  const ring = isCCW(p.outer) ? p.outer : [...p.outer].reverse();
  const n = ring.length;
  if (n < 3) return null;
  const lines: { a: Vec; d: Vec }[] = [];
  for (let i = 0; i < n; i++) {
    const a = ring[i]!, b = ring[(i + 1) % n]!, c = ring[(i + 2) % n]!;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    if ((dx * (c[1] - b[1]) - dy * (c[0] - b[0])) <= 1e-9) return null; // reflex or collinear vertex
    const L = Math.sqrt(dx * dx + dy * dy);
    if (!(L > 1e-9)) return null;
    // Left normal (inward for CCW) times r moves the line inward.
    lines.push({ a: [a[0] - (dy / L) * r, a[1] + (dx / L) * r], d: [dx / L, dy / L] });
  }
  let pts: Vec[] = ring.map((v) => [v[0], v[1]] as Vec);
  for (const { a, d } of lines) {
    const next: Vec[] = [];
    const side = (q: Vec): number => d[0] * (q[1] - a[1]) - d[1] * (q[0] - a[0]);
    for (let k = 0; k < pts.length; k++) {
      const q = pts[k]!, w = pts[(k + 1) % pts.length]!;
      const sq = side(q), sw = side(w);
      if (sq >= 0) next.push(q);
      if ((sq >= 0) !== (sw >= 0)) {
        const t = sq / (sq - sw);
        next.push([q[0] + (w[0] - q[0]) * t, q[1] + (w[1] - q[1]) * t]);
      }
    }
    pts = next;
    if (pts.length < 3) return null;
  }
  const out = pts.filter((v, i) => { const w = pts[(i + 1) % pts.length]!; return Math.abs(v[0] - w[0]) + Math.abs(v[1] - w[1]) > 1e-6; });
  if (out.length < 3 || !isSimpleRing(out)) return null;
  const area = Math.abs(out.reduce((s, v, i) => { const w = out[(i + 1) % out.length]!; return s + v[0] * w[1] - w[0] * v[1]; }, 0)) / 2;
  if (area < 0.01) return null;
  return fromPc([[out.map((v) => [v[0], v[1]] as [number, number])]]);
}

/**
 * The buffer of a polyline as ONE ring when that is easy: miter offsets on both sides (turns under
 * 60°) and half-disc caps; otherwise (sharp turns, self-touching result) its capsules. Far fewer
 * vertices and self-intersections than per-segment capsules, so unions are much faster.
 */
export function sausage(pl: readonly Vec[], r: number, tol = 0.25): Polygon[] {
  const pts = pl.filter((p, i) => i === 0 || p[0] !== pl[i - 1]![0] || p[1] !== pl[i - 1]![1]);
  if (pts.length < 2) return capsules(pts.length === 1 ? pts : pl, r, tol);
  const n = pts.length;
  const dirs: Vec[] = [];
  for (let i = 1; i < n; i++) {
    const dx = pts[i]![0] - pts[i - 1]![0], dy = pts[i]![1] - pts[i - 1]![1];
    const L = Math.sqrt(dx * dx + dy * dy);
    dirs.push([dx / L, dy / L]);
  }
  const left: Vec[] = [], right: Vec[] = [];
  for (let i = 0; i < n; i++) {
    let nx: number, ny: number, k = 1;
    if (i === 0 || i === n - 1) {
      const d = dirs[i === 0 ? 0 : n - 2]!;
      nx = -d[1]; ny = d[0];
    } else {
      const a = dirs[i - 1]!, b = dirs[i]!;
      const cosT = a[0] * b[0] + a[1] * b[1];
      if (cosT < 0.5) return capsules(pts, r, tol); // turn > 60°
      const bx = -a[1] - b[1], by = a[0] + b[0];
      const bl = Math.sqrt(bx * bx + by * by);
      nx = bx / bl; ny = by / bl;
      k = 1 / Math.max(0.5, nx * -a[1] + ny * a[0]);
    }
    left.push([pts[i]![0] + nx * r * k, pts[i]![1] + ny * r * k]);
    right.push([pts[i]![0] - nx * r * k, pts[i]![1] - ny * r * k]);
  }
  const m = Math.max(4, Math.ceil(circleSides(r, tol, 8, 48) / 2));
  const cap = (c: Vec, d: Vec): Vec[] => {
    // Half disc from the right side round the front to the left side, at end c heading d.
    const out: Vec[] = [];
    for (let j = 1; j < m; j++) {
      const t = -Math.PI / 2 + (Math.PI * j) / m;
      const ct = cosT(t), st = sinT(t);
      out.push([c[0] + r * (d[0] * ct - d[1] * st), c[1] + r * (d[1] * ct + d[0] * st)]);
    }
    return out;
  };
  const dEnd = dirs[n - 2]!, dStart = dirs[0]!;
  const ring: Vec[] = [...right, ...cap(pts[n - 1]!, dEnd), ...left.reverse(), ...cap(pts[0]!, [-dStart[0], -dStart[1]])];
  const poly: Polygon = { outer: isCCW(ring) ? ring : ring.reverse() };
  return isSimpleRing(poly.outer) ? [poly] : capsules(pts, r, tol);
}
