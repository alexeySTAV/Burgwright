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

/** Width of the river across its centreline at arc length s, with the bank ends; null if unusable.
 */
export function measureSite(site: Site, river: WaterBody, s: number, cum: readonly number[]): CrossingSite | null {
  const cl = river.centreline as Vec[];
  const { pt, dir } = pointAt(cl, s, cum);
  const n = perp(dir);
  const reach = (river.widthM ?? 30) * 3 + 20;
  const a = add(pt, n, -reach), b = add(pt, n, reach);
  const pos: { t: number }[] = [], neg: { t: number }[] = [];
  for (const poly of river.area as Polygon[]) {
    // Islands are not generated, but holes still count as water: the line must cross the outer ring only.
    {
      const ring = poly.outer;
      for (let i = 0; i < ring.length; i++) {
        const h = segIntersect(a, b, ring[i]!, ring[(i + 1) % ring.length]!);
        if (h === null) continue;
        const t = (h.t - 0.5) * 2 * reach;
        (t >= 0 ? pos : neg).push({ t });
      }
    }
  }
  pos.sort((x, y) => x.t - y.t);
  neg.sort((x, y) => y.t - x.t);
  if (pos.length === 0 || neg.length === 0) return null;
  const tPos = pos[0]!.t, tNeg = neg[0]!.t;
  const spans = tPos - tNeg;
  const e1 = add(pt, n, tNeg - 3), e2 = add(pt, n, tPos + 3);
  const f = site.frame;
  const inner = { minX: f.minX + 5, minY: f.minY + 5, maxX: f.maxX - 5, maxY: f.maxY - 5 };
  if (!rectContainsPoint(inner, e1) || !rectContainsPoint(inner, e2)) return null;
  for (const e of [e1, e2]) if (site.water.at(e, false) !== null || site.waterSeg.nearest(e, 2) < 2) return null;
  const only = (p: Vec, q: Vec): boolean => {
    const crossed = site.water.crossedBy([p, q]);
    return crossed.length === 1 && crossed[0]!.id === river.id;
  };
  if (!only(e1, e2)) return null;
  return { over: river.id, at: pt, widthM: spans, ends: [e1, e2], s };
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
  const better = (c: CrossingSite, b: CrossingSite | null): boolean =>
    b === null || c.widthM < b.widthM - 0.05 || (Math.abs(c.widthM - b.widthM) <= 0.05 && dist(c.at, centre) < dist(b.at, centre));
  for (let s = Math.max(0, s0 - S); s <= Math.min(total, s0 + S); s += 5) {
    const c = measureSite(site, river, s, cum);
    if (c === null) continue;
    if (better(c, best)) best = c;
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

/**
 * Extra bridges after growth (§6.4): pairs of street-class-or-higher dead ends on opposite banks of a
 * river, within 1.5 × its width (+ the clearance both streets keep from the water) of each other, in
 * descending class order, until the bridge cap is reached. Returns the number added.
 */
export function addExtraBridges(g: import("./graph.ts").StreetGraph, site: Site, cap: number, clearance: number): number {
  let bridges = countBridges(g);
  if (bridges >= cap) return 0;
  const deg = g.degrees();
  const ends = g.nodes.filter((n) => (deg.get(n.id) ?? 0) === 1 && n.type !== "frameEdge" && n.type !== "landing" && n.type !== "bridgeHead").map((n) => {
    const e = g.edgesAt(n.id)[0]!;
    return { n, rank: CLASS_RANK_OF[e.cls] ?? 0 };
  }).filter((x) => x.rank >= 2).sort((a, b) => b.rank - a.rank || a.n.id - b.n.id);
  let added = 0;
  const used = new Set<number>();
  for (const river of site.water.bodies) {
    if (river.type !== "river") continue;
    const W = river.widthM ?? 30;
    for (const a of ends) {
      if (bridges >= cap) return added;
      if (used.has(a.n.id)) continue;
      for (const b of ends) {
        if (b.n.id <= a.n.id || used.has(b.n.id)) continue;
        if (dist(a.n.at, b.n.at) > 1.5 * W + 2 * clearance) continue;
        if (sideOf(river, a.n.at) === sideOf(river, b.n.at)) continue;
        const crossed = site.water.crossedBy([a.n.at, b.n.at]);
        if (crossed.length !== 1 || crossed[0]!.id !== river.id) continue;
        if (g.firstHit([a.n.at, b.n.at], 0.3, new Set([...g.edgesAt(a.n.id), ...g.edgesAt(b.n.id)].map((e) => e.id))) !== null) continue;
        a.n.type = "bridgeHead";
        b.n.type = "bridgeHead";
        g.edge(a.n.id, b.n.id, [a.n.at, b.n.at], { cls: "street", role: "crossing", depth: 1, crossing: { type: "bridge", over: river.id } });
        used.add(a.n.id);
        used.add(b.n.id);
        bridges++;
        added++;
        break;
      }
    }
  }
  return added;
}
const CLASS_RANK_OF: Record<string, number> = { path: 0, lane: 1, street: 2, quay: 2, highway: 3, avenue: 3, boulevard: 4 };

/** Bridges for the cap: every live bridge edge counts once. */
export function countBridges(g: import("./graph.ts").StreetGraph): number {
  return g.live().filter((e) => e.crossing?.type === "bridge").length;
}
