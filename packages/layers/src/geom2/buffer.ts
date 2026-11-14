// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Buffers: a polyline (optionally with a radius per vertex) becomes the union of one convex "capsule"
// per segment — the hull of the two end discs — so joins and caps are round. Through boolean.ts.
import type { Polygon, Vec } from "@burgwright/core/geom";
import { isCCW, isSimpleRing } from "@burgwright/core/geom";
import { cos as cosT, sin as sinT } from "@burgwright/core/math";
import { difference, union } from "./boolean.ts";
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
  const band: Polygon[] = [];
  for (const ring of [p.outer, ...(p.holes ?? [])]) band.push(...capsules([...ring, ring[0]!], r, 0.05));
  return difference(p, band);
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
