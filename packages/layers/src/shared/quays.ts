// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Quays (M2 FR-36): `quay` street edges running 4.5 m inland along the bank nearest the market, of a
// length scaled by population, and along the landward sides of a harbour basin; inserted planarly and
// tied to nearby dead ends so lots behind them front the quay.
import type { WaterBody } from "@burgwright/core";
import { dist, pointInPolygon } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { rdp } from "../geom2/simplify.ts";
import { add, arcLengths, closestOnPolyline, norm, perp, resample, slice, sub } from "../geom2/util.ts";
import type { StreetGraph } from "./graph.ts";
import type { Obstacles } from "./obstacles.ts";
import type { Site } from "./site.ts";

/** Offset of a quay's centreline from the bank (half its 8 m width plus 0.5 m). */
export const QUAY_OFFSET_M = 4.5;

/** Quay length (m) for a population. Invariant: a quay front grows with trade. [VERIFY] */
export const quayLength = (population: number): number => Math.min(1500, Math.max(120, population / 20));

/** A polyline QUAY_OFFSET_M inland from a water polygon's outer ring, near `near`, of up to `length`. */
function bankLine(site: Site, w: Polygon, near: Vec, length: number, avoid: Obstacles): Vec[] | null {
  const ring = resample([...w.outer, w.outer[0]!], 4);
  const c = closestOnPolyline(near, ring);
  const cum = arcLengths(ring);
  const total = cum[cum.length - 1]!;
  const s0 = Math.max(0, c.s - length / 2), s1 = Math.min(total, c.s + length / 2);
  const piece = slice(ring, s0, s1, cum);
  if (piece.length < 2) return null;
  const off: Vec[] = [];
  for (let i = 0; i < piece.length; i++) {
    const a = piece[Math.max(0, i - 1)]!, b = piece[Math.min(piece.length - 1, i + 1)]!;
    let n = perp(norm(sub(b, a)));
    if (pointInPolygon(add(piece[i]!, n, 1), w)) n = [-n[0], -n[1]];
    off.push(add(piece[i]!, n, QUAY_OFFSET_M));
  }
  // Keep the longest stretch whose points stay dry and clear and whose segments enter no water.
  const ok = off.map((p) => site.waterDist(p, QUAY_OFFSET_M - 1) >= QUAY_OFFSET_M - 1 && !avoid.contains(p) && rectIn(site, p));
  let best: Vec[] = [];
  let cur: Vec[] = [];
  for (let i = 0; i < off.length; i++) {
    const segOk = cur.length === 0 || (site.water.crossedBy([cur[cur.length - 1]!, off[i]!]).length === 0 && avoid.firstHit([cur[cur.length - 1]!, off[i]!]) === null);
    if (ok[i] && segOk) cur.push(off[i]!);
    else {
      if (cur.length > best.length) best = cur;
      cur = ok[i] ? [off[i]!] : [];
    }
  }
  if (cur.length > best.length) best = cur;
  if (best.length < 2) return null;
  let line = rdp(best, 1);
  for (let i = 1; i < line.length; i++) if (site.water.crossedBy([line[i - 1]!, line[i]!]).length > 0 || avoid.firstHit([line[i - 1]!, line[i]!]) !== null) { line = best; break; }
  return arcLengths(line).at(-1)! >= 40 ? line : null;
}

const rectIn = (site: Site, p: Vec): boolean => p[0] > site.frame.minX + 5 && p[0] < site.frame.maxX - 5 && p[1] > site.frame.minY + 5 && p[1] < site.frame.maxY - 5;

/** The quay centrelines (bank nearest the market, harbour basins); land-first towns pass them to the block split (Step 28e). */
export function quayLines(site: Site, market: Vec, population: number, avoid: Obstacles): Vec[][] {
  const lines: Vec[][] = [];
  // The bank nearest the market (sea, river, lake), excluding basins.
  let best: { w: WaterBody; poly: Polygon; d: number } | null = null;
  for (const piece of site.water.pieces) {
    if (piece.body.type === "basin" || piece.body.type === "pond") continue;
    const d = closestOnPolyline(market, [...piece.poly.outer, piece.poly.outer[0]!]).d;
    if (best === null || d < best.d) best = { w: piece.body, poly: piece.poly, d };
  }
  if (best !== null) {
    const l = bankLine(site, best.poly, market, quayLength(population), avoid);
    if (l !== null) lines.push(l);
  }
  // Harbour basins: quays along their landward sides.
  for (const piece of site.water.pieces) {
    if (piece.body.type !== "basin") continue;
    const ring = piece.poly.outer;
    let perim = 0;
    for (let i = 0; i < ring.length; i++) perim += dist(ring[i]!, ring[(i + 1) % ring.length]!);
    const l = bankLine(site, piece.poly, closestOnPolyline(market, [...ring, ring[0]!]).pt, perim, avoid);
    if (l !== null) lines.push(l);
  }
  return lines;
}

/** Builds the quays; returns the new quay edge ids. */
export function buildQuays(g: StreetGraph, site: Site, market: Vec, population: number, avoid: Obstacles, keepNode: number): number[] {
  const lines = quayLines(site, market, population, avoid);
  const crossings = new Set(g.live().filter((e) => e.crossing !== undefined).map((e) => e.id));
  const out: number[] = [];
  for (const line of lines) {
    // Never touch a crossing edge.
    const near = g.live().some((e) => e.crossing !== undefined && e.path.some((p) => closestOnPolyline(p, line).d < 3));
    if (near) {
      const cleaned = line.filter((p) => !g.live().some((e) => e.crossing !== undefined && closestOnPolyline(p, e.path).d < 6));
      if (cleaned.length < 2) continue;
      line.splice(0, line.length, ...cleaned);
    }
    const ids = g.insertSplitting(line, { cls: "quay", role: "quay", depth: 0, name: "The Quay" }, crossings);
    out.push(...ids);
    // Tie dead ends that stop short of the quay to it.
    const deg = g.degrees();
    for (const n of g.nodes) {
      if ((deg.get(n.id) ?? 0) !== 1 || n.type === "frameEdge" || n.type === "landing" || n.type === "bridgeHead") continue;
      const c = closestOnPolyline(n.at, line);
      if (c.d > 12 || c.d < 0.5) continue;
      const host = g.nearestEdge(c.pt, 0.5, (e) => e.role === "quay");
      if (host === null) continue;
      if (site.water.crossedBy([n.at, c.pt]).length > 0) continue;
      const m = g.split(host.e.id, host.s, "junction");
      if (m !== n.id && g.firstHit([n.at, g.nodes[m]!.at], 0.3, new Set(g.edgesAt(n.id).map((e) => e.id))) === null) {
        g.edge(n.id, m, [n.at, g.nodes[m]!.at], { cls: "lane", role: "lane", depth: 2 });
      }
    }
    // Make sure every piece of the quay reaches the town: link a disconnected piece's nearest node to
    // the nearest other street with a short street.
    for (const id of g.live().filter((x) => x.role === "quay").map((x) => x.id)) {
      const e = g.edges[id]!;
      const town = component(g, keepNode);
      if (!e.alive || town.has(e.a)) continue;
      let best: { from: number; pt: Vec; d: number } | null = null;
      for (const nd of [e.a, e.b]) {
        const tgt = g.nearestEdge(g.nodes[nd]!.at, 300, (x) => town.has(x.a) && x.role !== "quay" && x.crossing === undefined);
        if (tgt !== null && tgt.d > 0.5 && (best === null || tgt.d < best.d) && site.water.crossedBy([g.nodes[nd]!.at, tgt.pt]).length === 0 && avoid.firstHit([g.nodes[nd]!.at, tgt.pt]) === null) best = { from: nd, pt: tgt.pt, d: tgt.d };
      }
      if (best !== null) g.grow(best.from, [g.nodes[best.from]!.at, best.pt], { cls: "street", role: "growth", depth: 1 }, 2, 1);
    }
  }
  return out;
}

/** Nodes connected to `a` over live edges. */
function component(g: StreetGraph, a: number): Set<number> {
  const adj = new Map<number, number[]>();
  for (const e of g.live()) {
    (adj.get(e.a) ?? adj.set(e.a, []).get(e.a)!).push(e.b);
    (adj.get(e.b) ?? adj.set(e.b, []).get(e.b)!).push(e.a);
  }
  const seen = new Set([a]);
  const stack = [a];
  while (stack.length > 0) for (const v of adj.get(stack.pop()!) ?? []) if (!seen.has(v)) { seen.add(v); stack.push(v); }
  return seen;
}
