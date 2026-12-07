// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Landmark footprints: the largest rectangle (up to a wanted size) set back from a lot's frontage that
// fits inside the lot, in the lot's own frame; and a convex footprint fitting check for reserved sites.
import { dist, distPointSegment, isCCW, isSimpleRing, pointInPolygon, pointOnRingBoundary, polygonEdges, qVec, segmentsCrossProperly } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { pow } from "@burgwright/core/math";

const onOrIn = (v: Vec, p: Polygon): boolean => pointInPolygon(v, p) || [p.outer, ...(p.holes ?? [])].some((r) => pointOnRingBoundary(v, r));

export function ringInside(ring: readonly Vec[], p: Polygon): boolean {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
    if (!onOrIn(a, p) || !onOrIn([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], p)) return false;
    for (const [c, d] of polygonEdges(p)) if (segmentsCrossProperly(a, b, c, d)) return false;
  }
  return true;
}

/** A rectangle footprint in the lot (long side perpendicular to the street), or null. */
export function footprintIn(lot: Polygon, frontage: readonly Vec[], want: [number, number], setback = 2): Polygon | null {
  const ring = lot.outer;
  let best = 0, bestD = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
    if (dist(a, b) < 3) continue;
    const m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let d = Infinity;
    for (let k = 1; k < frontage.length; k++) d = Math.min(d, distPointSegment(m, frontage[k - 1]!, frontage[k]!));
    if (d < bestD) { bestD = d; best = i; }
  }
  const a = ring[best]!, b = ring[(best + 1) % ring.length]!;
  const L = dist(a, b);
  const u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const n: Vec = [-u[1], u[0]];
  for (let k = 0; k < 8; k++) {
    const w = Math.min(want[0], L - 2) * pow(0.88, k);
    const d = want[1] * pow(0.88, k);
    if (w < 4 || d < 4) break;
    const s0 = (L - w) / 2;
    const P = (s: number, t: number): Vec => qVec([a[0] + u[0] * s + n[0] * t, a[1] + u[1] * s + n[1] * t]);
    let r = [P(s0, setback), P(s0 + w, setback), P(s0 + w, setback + d), P(s0, setback + d)];
    if (!isCCW(r)) r = r.reverse();
    if (isSimpleRing(r) && ringInside(r, lot)) return { outer: r };
  }
  return null;
}
