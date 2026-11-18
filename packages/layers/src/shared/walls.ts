// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Town walls (M2 FR-33): the wall line is the smoothed outline of the core blocks, open where it
// comes near water (so it ends at the bank); every street-class or higher edge crossing it gets a
// gate (a `gate` node splitting the edge); lanes and paths that would cross it are cut back, and
// any street fragment left cut off from the town (and not reaching the frame) is removed.
import type { Rng } from "@burgwright/core";
import { dist, qVec } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { chaikinRing } from "../geom2/chaikin.ts";
import { rdp } from "../geom2/simplify.ts";
import { arcLengths, convexHull, resample, segIntersect, slice } from "../geom2/util.ts";
import { CLASS_RANK, cleanPath } from "./graph.ts";
import type { StreetGraph } from "./graph.ts";
import type { Site } from "./site.ts";

export interface WallLine {
  path: Vec[];
  closed: boolean;
}

/** Distance from water within which the wall is left open (m). [VERIFY] */
export const WALL_OPEN_NEAR_WATER_M = 15;

/**
 * The wall ring (FR-33, amendment 1): convex hull of the core points, offset outward by `offset`
 * metres, simplified to 8–20 vertices, each vertex pulled inward by up to 5% of its radius, then one
 * smoothing pass. Roughly convex, never following suburb arms, never a perfect polygon.
 */
export function convexWallRing(points: readonly Vec[], centre: Vec, offset: number, rng: Rng): Vec[] {
  const hull = convexHull(points);
  if (hull.length < 3) return [];
  // Offset outward: push each hull vertex away from the centre... robustly, by the bisector.
  const n = hull.length;
  let off: Vec[] = hull.map((b, i) => {
    const a = hull[(i + n - 1) % n]!, c = hull[(i + 1) % n]!;
    const n1 = perpOut(a, b), n2 = perpOut(b, c);
    const bis = normV([n1[0] + n2[0], n1[1] + n2[1]]);
    const k = Math.max(0.3, bis[0] * n1[0] + bis[1] * n1[1]);
    return [b[0] + (bis[0] * offset) / k, b[1] + (bis[1] * offset) / k];
  });
  // Simplify to at most 20 vertices; subdivide to at least 8.
  let tol = 1;
  while (off.length > 20 && tol < 500) {
    off = rdp([...off, off[0]!], tol).slice(0, -1);
    tol *= 1.5;
  }
  while (off.length < 8) {
    const out: Vec[] = [];
    for (let i = 0; i < off.length; i++) {
      const a = off[i]!, b = off[(i + 1) % off.length]!;
      out.push(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    }
    off = out;
  }
  const noisy = off.map((v): Vec => {
    const k = 1 - rng.float(0, 0.05);
    return [centre[0] + (v[0] - centre[0]) * k, centre[1] + (v[1] - centre[1]) * k];
  });
  return chaikinRing(noisy, 1).map(qVec);
}

const perpOut = (a: Vec, b: Vec): Vec => normV([b[1] - a[1], -(b[0] - a[0])]); // right of a→b = outward of a CCW ring
const normV = (v: Vec): Vec => {
  const l = Math.sqrt(v[0] * v[0] + v[1] * v[1]) || 1;
  return [v[0] / l, v[1] / l];
};

/** The wall line(s) along a closed outline, left open where it nears water, a crossing or the frame. */
export function wallLines(outline: readonly Vec[], site: Site, avoid: readonly (readonly Vec[])[] = []): WallLine[] {
  if (outline.length < 3) return [];
  const pts = resample([...outline, outline[0]!], 5).slice(0, -1).map(qVec);
  const f = site.frame;
  // Open near water, near the frame, and where a bridge, ford or ferry passes (they never get gates).
  const near = (p: Vec): boolean => avoid.some((pl) => pl.some((_, i) => i > 0 && segDistW(p, pl[i - 1]!, pl[i]!) < 12));
  const wet = pts.map((p) => near(p) || site.waterDist(p, WALL_OPEN_NEAR_WATER_M) < WALL_OPEN_NEAR_WATER_M || p[0] <= f.minX + 2 || p[0] >= f.maxX - 2 || p[1] <= f.minY + 2 || p[1] >= f.maxY - 2);
  if (!wet.some((w) => w)) return [{ path: cleanPath(rdp([...pts, pts[0]!], 0.5).slice(0, -1)), closed: true }];
  const n = pts.length;
  const start = wet.indexOf(true);
  const out: WallLine[] = [];
  let cur: Vec[] = [];
  for (let k = 1; k <= n; k++) {
    const i = (start + k) % n;
    if (wet[i]) {
      if (cur.length >= 2) out.push({ path: cur, closed: false });
      cur = [];
    } else cur.push(pts[i]!);
  }
  return out
    .map((w) => ({ path: cleanPath(rdp(w.path, 0.5)), closed: false }))
    .filter((w) => w.path.length >= 2 && arcLengths(w.path).at(-1)! >= 40);
}

const ringArea = (r: readonly Vec[]): number => {
  let s = 0;
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!, b = r[(i + 1) % r.length]!;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s / 2);
};

export interface GateRec {
  wall: number;
  node: number;
}

/**
 * Splits gated edges at the wall and cuts back the others; returns the gates. Edges with a crossing
 * never cross a wall (the wall is open near water), so they are left alone.
 */
export function gatesAndCuts(g: StreetGraph, walls: readonly WallLine[], keepNode: number): GateRec[] {
  const gates: GateRec[] = [];
  const gateNodes = new Set<number>();
  const cuts: { wall: number; pt: Vec; a: number; b: number; pa: Vec[]; pb: Vec[]; props: { cls: import("@burgwright/core").StreetClass; width: number; role: import("./graph.ts").EdgeRole; depth: number }; done?: boolean }[] = [];
  const pass = (final: boolean): void => {
  walls.forEach((w, wi) => {
    const path = w.closed ? [...w.path, w.path[0]!] : w.path;
    for (let guard = 0; guard < 5000; guard++) {
      let found: { pt: Vec; eid: number; es: number } | null = null;
      outer: for (let i = 1; i < path.length; i++) {
        const a = path[i - 1]!, b = path[i]!;
        const r: Rect = { minX: Math.min(a[0], b[0]), minY: Math.min(a[1], b[1]), maxX: Math.max(a[0], b[0]), maxY: Math.max(a[1], b[1]) };
        for (const { e, i: k } of g.segmentsNear(r)) {
          if (!e.alive || e.crossing !== undefined) continue;
          const h = segIntersect(a, b, e.path[k - 1]!, e.path[k]!);
          if (h === null) continue;
          // A crossing at (or right next to) a gate on this very edge is that gate.
          if ((gateNodes.has(e.a) && dist(g.nodes[e.a]!.at, h.pt) < 1.5) || (gateNodes.has(e.b) && dist(g.nodes[e.b]!.at, h.pt) < 1.5)) continue;
          const cum = arcLengths(e.path);
          found = { pt: h.pt, eid: e.id, es: cum[k - 1]! + h.u * (cum[k]! - cum[k - 1]!) };
          break outer;
        }
      }
      if (found === null) break;
      const e = g.edges[found.eid]!;
      // Streets get gates; in the final pass (after posterns) any remaining crossing is gated too.
      if (CLASS_RANK[e.cls] >= 2 || final) {
        const n = g.split(found.eid, found.es, "gate");
        g.nodes[n]!.type = "gate";
        gateNodes.add(n);
        gates.push({ wall: wi, node: n });
      } else if (found.es <= 0.6 || found.es >= arcLengths(e.path).at(-1)! - 0.6) {
        // The lane touches the wall at one of its ends (a junction): pull only this lane back.
        const j = found.es <= 0.6 ? e.a : e.b;
        const r = cutBack(g, found.eid, j, 5);
        const props = { cls: e.cls, width: e.width, role: e.role, depth: e.depth };
        if (!final && r !== null) cuts.push({ wall: wi, pt: g.nodes[j]!.at, a: j, b: r.end, pa: [g.nodes[j]!.at, g.nodes[j]!.at], pb: r.removed, props });
      } else {
        const x = g.split(found.eid, found.es);
        const props = { cls: e.cls, width: e.width, role: e.role, depth: e.depth };
        const ends: { end: number; removed: Vec[] }[] = [];
        for (const piece of g.edgesAt(x)) {
          const r = cutBack(g, piece.id, x, 5);
          if (r !== null) ends.push(r);
        }
        // A cut that did not remove the crossing point (degenerate) must not loop forever.
        if (g.edgesAt(x).length > 0) for (const p of g.edgesAt(x)) g.kill(p.id);
        if (!final && ends.length === 2) cuts.push({ wall: wi, pt: g.nodes[x]!.at, a: ends[0]!.end, b: ends[1]!.end, pa: ends[0]!.removed, pb: ends[1]!.removed, props });
      }
    }
  });
  };
  pass(false);
  // A cut that left part of the town cut off is restored through a postern gate instead.
  for (let guard = 0; guard < cuts.length + 1; guard++) {
    const comp = components(g);
    const main = new Set<number>();
    const keepC = comp.get(keepNode);
    for (const [n, c] of comp) if (c === keepC || frameComps(g, comp).has(c)) main.add(n);
    const fix = cuts.find((c) => !c.done && (main.has(c.a) !== main.has(c.b)));
    if (fix === undefined) break;
    fix.done = true;
    const gn = g.node(fix.pt, "gate");
    g.nodes[gn]!.type = "gate";
    g.edge(fix.a, gn, fix.pa, fix.props);
    g.edge(fix.b, gn, fix.pb, fix.props);
    gates.push({ wall: fix.wall, node: gn });
  }
  // Posterns follow the old lane, so they cannot cross elsewhere; a final pass catches any crossing left.
  pass(true);
  removeIsland(g, keepNode);
  return gates;
}

function components(g: StreetGraph): Map<number, number> {
  const adj = new Map<number, number[]>();
  for (const e of g.live()) {
    (adj.get(e.a) ?? adj.set(e.a, []).get(e.a)!).push(e.b);
    (adj.get(e.b) ?? adj.set(e.b, []).get(e.b)!).push(e.a);
  }
  const comp = new Map<number, number>();
  let c = 0;
  for (const start of [...adj.keys()].sort((a, b) => a - b)) {
    if (comp.has(start)) continue;
    comp.set(start, c);
    const stack = [start];
    while (stack.length > 0) for (const v of adj.get(stack.pop()!)!) if (!comp.has(v)) { comp.set(v, c); stack.push(v); }
    c++;
  }
  return comp;
}

function frameComps(g: StreetGraph, comp: Map<number, number>): Set<number> {
  const s = new Set<number>();
  for (const [n, c] of comp) if (g.nodes[n]!.type === "frameEdge") s.add(c);
  return s;
}

/**
 * Shortens edge `eid` by `by` metres at its end touching node `at` (removes it whole if too short);
 * returns the new end node and the removed path, from that node to `at`.
 */
function cutBack(g: StreetGraph, eid: number, at: number, by: number): { end: number; removed: Vec[] } | null {
  const e = g.edges[eid]!;
  const L = arcLengths(e.path).at(-1)!;
  g.kill(eid);
  if (L - by < 8) return e.a === at ? { end: e.b, removed: [...e.path].reverse() } : { end: e.a, removed: [...e.path] };
  const props = { cls: e.cls, width: e.width, role: e.role, depth: e.depth, ...(e.name !== undefined ? { name: e.name } : {}), ...(e.route !== undefined ? { route: e.route } : {}) };
  if (e.a === at) {
    const piece = slice(e.path, by, L);
    const n = g.node(piece[0]!, "end");
    g.edge(n, e.b, piece, props);
    return { end: n, removed: slice(e.path, 0, by).reverse() };
  }
  const piece = slice(e.path, 0, L - by);
  const n = g.node(piece[piece.length - 1]!, "end");
  g.edge(e.a, n, piece, props);
  return { end: n, removed: slice(e.path, L - by, L) };
}

/** Removes every live component not connected to `keep` that does not reach the frame. */
export function removeIsland(g: StreetGraph, keep: number): number {
  const adj = new Map<number, number[]>();
  for (const e of g.live()) {
    (adj.get(e.a) ?? adj.set(e.a, []).get(e.a)!).push(e.id);
    (adj.get(e.b) ?? adj.set(e.b, []).get(e.b)!).push(e.id);
  }
  const comp = new Map<number, number>();
  let c = 0;
  for (const start of [...adj.keys()].sort((a, b) => a - b)) {
    if (comp.has(start)) continue;
    const stack = [start];
    comp.set(start, c);
    while (stack.length > 0) {
      const u = stack.pop()!;
      for (const eid of adj.get(u)!) {
        const e = g.edges[eid]!;
        for (const v of [e.a, e.b]) if (!comp.has(v)) { comp.set(v, c); stack.push(v); }
      }
    }
    c++;
  }
  const keepC = comp.get(keep);
  const reaches = new Set<number>();
  for (const [n, k] of comp) if (g.nodes[n]!.type === "frameEdge") reaches.add(k);
  let removed = 0;
  for (const e of g.live()) {
    const k = comp.get(e.a)!;
    if (k !== keepC && !reaches.has(k)) { g.kill(e.id); removed++; }
  }
  return removed;
}

function segDistW(p: Vec, a: Vec, b: Vec): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.sqrt((a[0] + dx * t - p[0]) ** 2 + (a[1] + dy * t - p[1]) ** 2);
}
