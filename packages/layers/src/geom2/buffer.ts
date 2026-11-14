// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Buffers: a polyline (optionally with a radius per vertex) becomes the union of one convex "capsule"
// per segment — the hull of the two end discs — so joins and caps are round. Through boolean.ts.
import type { Polygon, Vec } from "@burgwright/core/geom";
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
