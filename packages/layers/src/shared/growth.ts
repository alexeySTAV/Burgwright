// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:parish2001
//
// Streets-first growth (M2 §6.5.1 step 4, ideas from Parish & Müller 2001): side streets spawn from
// existing streets at intervals, alternating sides, roughly perpendicular; each one snaps to a node or
// edge it meets (forming loops), stops at water, reserved sites, steep slopes, the frame and the growth
// radius, and becomes a parent itself up to a maximum depth. Spawn points are taken nearest-first from
// the centre, so the town grows in rings; growth stops once the street frontage would hold the target.
import type { Rng, StreetClass } from "@burgwright/core";
import { dist, rectContainsPoint } from "@burgwright/core/geom";
import type { Vec } from "@burgwright/core/geom";
import { add, arcLengths, dirOf, angleOf, perp, pointAt, rot, slice } from "../geom2/util.ts";
import { checkAbort } from "../robust.ts";
import type { GEdge, StreetGraph } from "./graph.ts";
import type { Obstacles } from "./obstacles.ts";
import type { Site } from "./site.ts";

export interface GrowthOptions {
  centre: Vec;
  /** Growth starts within this radius and widens in rings (+15% each) up to maxRadius. */
  radius: number;
  maxRadius?: number;
  spacing: readonly [number, number];
  length: readonly [number, number];
  /** Max deviation from perpendicular (radians). */
  jitter: number;
  snap: number;
  maxDepth: number;
  classFor(depth: number): StreetClass;
  maxSlope: number;
  /** Stop when frontage (both sides, metres) reaches this. */
  frontageTarget: number;
  /** Clearance kept from obstacles (m). */
  clearance: number;
  rng: Rng;
  signal?: AbortSignal;
  /** Which existing edges may spawn children (default: all live non-crossing edges). */
  parents?(e: GEdge): boolean;
  /** Take spawn points in random order instead of nearest-first (scattered settlements). */
  spread?: boolean;
  /** Distance used for rings and limits (default: Euclidean from centre); a town passes ρ · R_core. */
  metric?: (p: Vec) => number;
}

interface Cand { p: Vec; dir: Vec; depth: number; d: number; seq: number }

/** Total street frontage (both sides, m) of live, non-crossing edges. */
export function frontage(g: StreetGraph): number {
  let s = 0;
  for (const e of g.live()) if (e.crossing === undefined && e.cls !== "quay") s += 2 * arcLengths(e.path).at(-1)!;
  return s;
}

/** Street frontage (both sides, m) of live non-crossing segments whose midpoint lies within r of c. */
export function frontageWithin(g: StreetGraph, c: Vec, r: number): number {
  let s = 0;
  for (const e of g.live()) {
    if (e.crossing !== undefined || e.cls === "quay") continue;
    for (let i = 1; i < e.path.length; i++) {
      const a = e.path[i - 1]!, b = e.path[i]!;
      if (dist([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c) <= r) s += 2 * dist(a, b);
    }
  }
  return s;
}

const metricOf = (o: GrowthOptions): ((p: Vec) => number) => o.metric ?? ((p) => dist(p, o.centre));

/** Street frontage (both sides, m) of live non-crossing segments whose midpoint satisfies `inside`. */
export function frontageInside(g: StreetGraph, inside: (p: Vec) => boolean): number {
  let s = 0;
  for (const e of g.live()) {
    if (e.crossing !== undefined || e.cls === "quay") continue;
    for (let i = 1; i < e.path.length; i++) {
      const a = e.path[i - 1]!, b = e.path[i]!;
      if (inside([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) s += 2 * dist(a, b);
    }
  }
  return s;
}

export function growStreets(g: StreetGraph, site: Site, obstacles: Obstacles, o: GrowthOptions): number {
  const heap = new CandHeap();
  let seq = 0;
  const seeded = new Set<string>();
  let pass = 0;
  const seedEdge = (e: GEdge): void => {
    if (seeded.has(`${pass}:${e.id}`) || e.crossing !== undefined || e.depth >= o.maxDepth || (o.parents !== undefined && !o.parents(e))) return;
    seeded.add(`${pass}:${e.id}`);
    const cum = arcLengths(e.path);
    const total = cum[cum.length - 1]!;
    let s = o.rng.float(o.spacing[0], o.spacing[1]) / 2;
    let side = o.rng.chance(0.5) ? 1 : -1;
    while (s < total - 15) {
      if (s > 15) {
        const { pt, dir } = pointAt(e.path, s, cum);
        const n = perp(dir);
        const d: Vec = [n[0] * side, n[1] * side];
        const dd = metricOf(o)(pt);
        heap.push({ p: pt, dir: rot(d, o.rng.float(-o.jitter, o.jitter)), depth: e.depth + 1, d: o.spread === true && dd <= o.radius ? o.rng.float(0, o.radius) : dd, seq: seq++ });
        side = -side;
      }
      s += o.rng.float(o.spacing[0], o.spacing[1]);
    }
  };
  for (const e of g.live()) seedEdge(e);
  let added = 0;
  const maxR = o.maxRadius ?? o.radius;
  let ringR = o.radius;
  let addedAtPass = -1;
  let fr = frontageInside(g, (p) => metricOf(o)(p) <= maxR);
  const f = site.frame;
  const inner = { minX: f.minX + 20, minY: f.minY + 20, maxX: f.maxX - 20, maxY: f.maxY - 20 };
  for (;;) {
    checkAbort(o.signal);
    if (fr >= o.frontageTarget) break;
    if (heap.size === 0 || heap.peek().d > ringR) {
      // The ring is exhausted: widen it (rings of increasing radius) and re-seed every live edge.
      // Once the ring is at its limit, keep re-seeding (fresh random spawn points) while a pass still adds streets.
      if (pass >= 30 || (ringR >= maxR && added === addedAtPass)) break;
      addedAtPass = added;
      ringR = Math.min(maxR, ringR * 1.15);
      pass++;
      for (const e of g.live()) seedEdge(e);
      continue;
    }
    // Nearest-first (ties by creation order): growth proceeds in rings.
    const c = heap.pop();
    const host = g.nearestEdge(c.p, 0.6, (e) => e.crossing === undefined);
    if (host === null) continue;
    // Too close to an existing junction on the host?
    if (g.nodesNear(c.p, 12).length > 0) continue;
    const L = o.rng.float(o.length[0], o.length[1]);
    const bend = o.rng.float(-0.2, 0.2);
    const mid = add(c.p, rot(c.dir, bend / 2), L / 2);
    const end = add(mid, rot(c.dir, bend), L / 2);
    let path: Vec[] = [c.p, mid, end];
    // Stops: obstacles (with clearance), frame, radius, slope.
    const cut = stopAt(path, site, obstacles, o, inner);
    if (cut < 25) continue;
    path = slice(path, 0, cut);
    const from = g.split(host.e.id, host.s, "junction");
    const cls = o.classFor(c.depth);
    const eid = g.grow(from, path, { cls, role: "growth", depth: c.depth }, o.snap, 20);
    if (eid === null) continue;
    added++;
    const ne = g.edges[eid]!;
    fr += 2 * arcLengths(ne.path).at(-1)!;
    seedEdge(ne);
  }
  void angleOf;
  void dirOf;
  void rectContainsPoint;
  return added;
}

/** Arc length at which a proposed street must stop. */
function stopAt(path: Vec[], site: Site, obstacles: Obstacles, o: GrowthOptions, inner: { minX: number; minY: number; maxX: number; maxY: number }): number {
  const cum = arcLengths(path);
  const total = cum[cum.length - 1]!;
  let limit = total;
  const hit = obstacles.firstHit(path);
  if (hit !== null) limit = Math.min(limit, hit - o.clearance);
  for (let s = 0; s <= limit; s += 5) {
    const p = pointAt(path, s, cum).pt;
    if (!(p[0] > inner.minX && p[0] < inner.maxX && p[1] > inner.minY && p[1] < inner.maxY)
      || metricOf(o)(p) > (o.maxRadius ?? o.radius) || (s > 10 && site.slope(p) > o.maxSlope) || (s > 5 && obstacles.distance(p, o.clearance) < o.clearance)) {
      limit = Math.max(0, s - 5);
      break;
    }
  }
  return limit;
}

/** Min-heap of spawn candidates by (distance key, creation order). */
class CandHeap {
  private a: Cand[] = [];
  get size(): number {
    return this.a.length;
  }
  private lt(i: number, j: number): boolean {
    const x = this.a[i]!, y = this.a[j]!;
    return x.d < y.d || (x.d === y.d && x.seq < y.seq);
  }
  peek(): Cand {
    return this.a[0]!;
  }
  push(c: Cand): void {
    const a = this.a;
    a.push(c);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.lt(i, p)) break;
      [a[i], a[p]] = [a[p]!, a[i]!];
      i = p;
    }
  }
  pop(): Cand {
    const a = this.a;
    const top = a[0]!;
    const last = a.pop()!;
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && this.lt(l, m)) m = l;
        if (r < a.length && this.lt(r, m)) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m]!, a[i]!];
        i = m;
      }
    }
    return top;
  }
}
