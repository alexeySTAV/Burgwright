// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Crossings (M2 Step 9 / §6.4): where a road crosses a river (the narrowest site within the search
// window, ties to the site nearer the centre), which type (bridge, ford, ferry by the rule table), the
// bridge cap, and the straight crossing edge between two bank ends.
import type { WaterBody } from "@burgwright/core";
import { dist, pointStrictlyInPolygon, rectContainsPoint } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { add, arcLengths, closestOnPolyline, perp, pointAt, segIntersect } from "../geom2/util.ts";
import { BRIDGE_MIN_POPULATION, FORD_MAX_RIVER_WIDTH_M, MEDIEVAL_MAX_SPAN_M, crossingSearchM } from "../tuning.ts";
import type { Site } from "./site.ts";

export type CrossingType = "bridge" | "ford" | "ferry";

export interface CrossingSite {
  over: string;
  /** Centreline point, river width there, and the two bank ends (3 m outside the banks). */
  at: Vec;
  widthM: number;
  ends: [Vec, Vec];
  s: number;
}

/** The type rule table (§6.4). */
export function crossingType(population: number, widthM: number, water: WaterBody["type"]): CrossingType {
  if (water === "sea") return "ferry";
  if (population >= BRIDGE_MIN_POPULATION && widthM <= MEDIEVAL_MAX_SPAN_M) return "bridge";
  if (widthM <= FORD_MAX_RIVER_WIDTH_M && water === "river") return "ford";
  return "ferry";
}

/** Width of the river across its centreline at arc length s, with the bank ends; null if unusable. */
export function measureSite(site: Site, river: WaterBody, s: number, cum: readonly number[]): CrossingSite | null {
  const cl = river.centreline as Vec[];
  const { pt, dir } = pointAt(cl, s, cum);
  const n = perp(dir);
  const reach = (river.widthM ?? 30) * 3 + 20;
  const a = add(pt, n, -reach), b = add(pt, n, reach);
  let tPos = Infinity, tNeg = -Infinity, holePos = false, holeNeg = false;
  for (const poly of river.area as Polygon[]) {
    const rings: [readonly Vec[], boolean][] = [[poly.outer, false], ...(poly.holes ?? []).map((h): [readonly Vec[], boolean] => [h, true])];
    for (const [ring, hole] of rings)
      for (let i = 0; i < ring.length; i++) {
        const h = segIntersect(a, b, ring[i]!, ring[(i + 1) % ring.length]!);
        if (h === null) continue;
        const t = (h.t - 0.5) * 2 * reach;
        if (t >= 0 && t < tPos) { tPos = t; holePos = hole; }
        if (t < 0 && t > tNeg) { tNeg = t; holeNeg = hole; }
      }
  }
  if (!Number.isFinite(tPos) || !Number.isFinite(tNeg) || holePos || holeNeg) return null;
  const e1 = add(pt, n, tNeg - 3), e2 = add(pt, n, tPos + 3);
  const f = site.frame;
  const inner = { minX: f.minX + 5, minY: f.minY + 5, maxX: f.maxX - 5, maxY: f.maxY - 5 };
  if (!rectContainsPoint(inner, e1) || !rectContainsPoint(inner, e2)) return null;
  for (const e of [e1, e2]) if (site.water.at(e, false) !== null || site.waterSeg.nearest(e, 2) < 2) return null;
  const crossed = site.water.crossedBy([e1, e2]);
  if (crossed.length !== 1 || crossed[0]!.id !== river.id) return null;
  return { over: river.id, at: pt, widthM: tPos - tNeg, ends: [e1, e2], s };
}

/**
 * The narrowest usable site within ±crossingSearchM(width) of arc length s0 (5 m steps); ties go to
 * the site nearer `centre`. Null if none.
 */
export function chooseSite(site: Site, river: WaterBody, s0: number, centre: Vec): CrossingSite | null {
  const cl = river.centreline as Vec[];
  const cum = arcLengths(cl);
  const total = cum[cum.length - 1]!;
  const S = crossingSearchM(river.widthM ?? 30);
  let best: CrossingSite | null = null;
  for (let s = Math.max(0, s0 - S); s <= Math.min(total, s0 + S); s += 5) {
    const c = measureSite(site, river, s, cum);
    if (c === null) continue;
    if (best === null || c.widthM < best.widthM - 0.05 || (Math.abs(c.widthM - best.widthM) <= 0.05 && dist(c.at, centre) < dist(best.at, centre))) best = c;
  }
  return best;
}

/** Arc length on a river centreline nearest to where segment p→q crosses it (or nearest to p). */
export function crossingParam(river: WaterBody, p: Vec, q: Vec): number {
  const cl = river.centreline as Vec[];
  const cum = arcLengths(cl);
  for (let i = 1; i < cl.length; i++) {
    const h = segIntersect(p, q, cl[i - 1]!, cl[i]!);
    if (h !== null) return cum[i - 1]! + h.u * (cum[i]! - cum[i - 1]!);
  }
  return closestOnPolyline(p, cl).s;
}

/** Which side of a river centreline p lies on (+1 left of the flow, −1 right). */
export function sideOf(river: WaterBody, p: Vec): 1 | -1 {
  const cl = river.centreline as Vec[];
  const c = closestOnPolyline(p, cl);
  const a = cl[c.seg]!, b = cl[c.seg + 1]!;
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0 ? 1 : -1;
}

/** True if p is inside the river's polygons (strict). */
export const inRiver = (river: WaterBody, p: Vec): boolean => river.area.some((a) => pointStrictlyInPolygon(p, a as Polygon));
