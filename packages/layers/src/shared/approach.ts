// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:astar
//
// Approach routing (M2 FR-30, §6.3): entry points on non-sea frame edges at least 60° apart (seen from
// the frame centre), routed by A* over the terrain grid (cost = length × (1 + 40·slope²)) to a target
// node, crossing rivers only at sites chosen by crossings.ts. Paths are simplified (RDP 2 m), smoothed
// (2 Chaikin passes) and re-checked against water; a later route that meets the network merges there.
import type { Rng, WaterBody } from "@burgwright/core";
import { dist } from "@burgwright/core/geom";
import type { Vec } from "@burgwright/core/geom";
import { atan2 } from "@burgwright/core/math";
import { astar } from "../geom2/astar.ts";
import { chaikin } from "../geom2/chaikin.ts";
import { SegmentIndex } from "../geom2/segindex.ts";
import { rdp } from "../geom2/simplify.ts";
import { angleDiff, arcLengths, closestOnPolyline, slice } from "../geom2/util.ts";
import { fail } from "../robust.ts";
import type { AttemptFailure } from "../robust.ts";
import { BRIDGE_PARAMS } from "../tuning.ts";
import { nodePos } from "../water/terrain.ts";
import { addCrossingEdge, chooseCrossing, chooseSite, crossingParam, crossingTags, sideOf } from "./crossings.ts";
import type { CrossingSite, CrossingType } from "./crossings.ts";
import { CLASS_WIDTH, StreetGraph } from "./graph.ts";
import type { Obstacles } from "./obstacles.ts";
import type { Site } from "./site.ts";

export interface CrossingRecord {
  site: CrossingSite;
  type: CrossingType;
  edge: number;
  nodes: [number, number];
}

export interface ApproachOptions {
  count: number;
  population: number;
  /** Graph node every route ends at (the market or a plaza perimeter node). */
  target: number;
  reserved: Obstacles;
  /** Radius around the target inside which parallel roads are discouraged. */
  builtRadius: number;
  rng: Rng;
  /** The route is a trunk road (lowers popMin, rules out fords; §6.4). Default false. */
  trunk?: boolean;
  /** The settlement is a capital (great rivers may be bridged). Default false. */
  capital?: boolean;
  /** Debug log for demand fallbacks. */
  debug?: (msg: string, fields: Record<string, unknown>) => void;
  /**
   * Route index stamped on the approach edges this call grows (default: the entry's index). Set at
   * creation, so the pieces of another route's edge that a route splits where it joins keep their own
   * route (and given-road name, FR-85; Step 23m).
   */
  route?: number;
}

export interface ApproachResult {
  entries: Vec[];
  crossings: CrossingRecord[];
  routes: number[][];
}

/** Default number of approaches (§6.3): 2 (+2 for a hub) + 1 per river, at most 6. */
export const defaultApproaches = (rivers: number, hub = false): number => Math.min(6, 2 + (hub ? 2 : 0) + rivers);

/** Minimum separation of generated entries (amendment 1 §6.3). */
export const ENTRY_MIN_SEP = (50 * Math.PI) / 180;

/** True if 3+ bearings form a symmetric fan: every angular gap within ±15° of 360°/n (FR-84). */
export function isSymmetricFan(bearings: readonly number[]): boolean {
  if (bearings.length < 3) return false;
  const a = [...bearings].map((x) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)).sort((x, y) => x - y);
  const even = (2 * Math.PI) / a.length;
  const tol = (15 * Math.PI) / 180;
  for (let i = 0; i < a.length; i++) {
    const gap = (i + 1 < a.length ? a[i + 1]! : a[0]! + 2 * Math.PI) - a[i]!;
    if (Math.abs(gap - even) > tol) return false;
  }
  return true;
}

/**
 * Entry points on the frame boundary (§6.3, amendment 1): random bearings from the frame centre at
 * least 50° apart, re-drawn while they form a symmetric fan, each snapped to the nearest frame point
 * that is clear of water.
 */
export function chooseEntries(site: Site, count: number, rng: Rng): Vec[] {
  const f = site.frame;
  const step = Math.max(10, site.grid.cellM * 2);
  const cands: { p: Vec; a: number }[] = [];
  const push = (p: Vec): void => {
    if (site.waterDist(p, 40) < 40) return;
    cands.push({ p, a: atan2(p[1] - site.centre[1], p[0] - site.centre[0]) });
  };
  const m = Math.max(30, site.side * 0.05);
  for (let x = f.minX + m; x <= f.maxX - m; x += step) { push([x, f.minY]); push([x, f.maxY]); }
  for (let y = f.minY + m; y <= f.maxY - m; y += step) { push([f.minX, y]); push([f.maxX, y]); }
  if (cands.length === 0) return [];
  let best: { p: Vec; a: number }[] = [];
  for (let tries = 0; tries < 40; tries++) {
    const chosen: { p: Vec; a: number }[] = [];
    for (let k = 0; k < count; k++) {
      // A random bearing, then the nearest clear candidate keeping the separation.
      const want = rng.float(-Math.PI, Math.PI);
      let pick: { p: Vec; a: number } | null = null;
      let pd = Infinity;
      for (const c of cands) {
        if (chosen.some((o) => angleDiff(o.a, c.a) < ENTRY_MIN_SEP - 1e-9)) continue;
        const d = angleDiff(c.a, want);
        if (d < pd - 1e-12) { pd = d; pick = c; }
      }
      if (pick !== null) chosen.push(pick);
    }
    if (chosen.length > best.length) best = chosen;
    if (chosen.length === count && !isSymmetricFan(chosen.map((c) => c.a))) { best = chosen; break; }
  }
  return best.sort((x, y) => x.a - y.a).map((c) => c.p);
}

export function routeApproaches(g: StreetGraph, site: Site, entries: readonly Vec[], opts: ApproachOptions): ApproachResult | AttemptFailure {
  const crossings: CrossingRecord[] = [];
  const routes: number[][] = [];
  const target = g.nodes[opts.target]!.at;
  const roads = new SegmentIndex(Math.max(30, site.grid.cellM * 2));
  for (const e of g.live()) roads.addPolyline(e.path);
  for (let k = 0; k < entries.length; k++) {
    const entry = entries[k]!;
    const route: number[] = [];
    // Rivers between the entry and the target, ordered from the entry.
    // Rivers the straight line crosses, plus rivers with the entry and the target on opposite banks.
    const crossed = new Set(site.water.crossedBy([entry, target]).filter((w) => w.type === "river").map((w) => w.id));
    const rivers = site.water.bodies.filter((w) => w.type === "river" && w.centreline !== undefined && (crossed.has(w.id) || sideOf(w, entry) !== sideOf(w, target)));
    const ordered = rivers
      .map((w) => ({ w, d: dist(entry, closestOnPolyline(entry, w.centreline as Vec[]).pt) }))
      .sort((a, b) => a.d - b.d || (a.w.id < b.w.id ? -1 : 1));
    const legs: { to: Vec; crossing: CrossingRecord | null }[] = [];
    let cur = entry;
    for (const { w } of ordered) {
      const rec = crossingFor(g, site, w, cur, target, crossings, opts);
      if (rec === null) return fail(`no crossing site on ${w.id} for approach ${k}`);
      const near = sideOf(w, rec.site.ends[0]) === sideOf(w, cur) ? 0 : 1;
      legs.push({ to: rec.site.ends[near], crossing: rec });
      cur = rec.site.ends[1 - near]!;
    }
    legs.push({ to: target, crossing: null });
    let from = g.node(entry, "frameEdge");
    let pos = entry;
    let merged = false;
    for (const leg of legs) {
      const endNode = leg.crossing === null ? opts.target : leg.crossing.nodes[leg.crossing.site.ends[0] === leg.to ? 0 : 1];
      // A route that runs into the network stops there if that part reaches the target; if it ran into
      // a fragment that does not (yet), it carries on from the junction.
      let reached = false;
      for (let hop = 0; hop < 6 && !reached && !merged; hop++) {
        const path = routeLeg(site, pos, leg.to, opts.reserved, roads, target, opts.builtRadius);
        if (path === null) return fail(`approach ${k} finds no dry path`);
        const eid = g.grow(from, path, { cls: "highway", role: "approach", depth: 0, route: opts.route ?? k }, 1, 1);
        if (eid === null) { merged = true; break; }
        route.push(eid);
        const e = g.edges[eid]!;
        roads.addPolyline(e.path);
        if (e.b === endNode) reached = true;
        else if (reachable(g, e.b, opts.target)) merged = true;
        else { from = e.b; pos = g.nodes[e.b]!.at; }
      }
      if (merged || !reached) break;
      if (leg.crossing === null) break;
      route.push(leg.crossing.edge);
      const far = leg.crossing.nodes[leg.crossing.site.ends[0] === leg.to ? 1 : 0];
      from = far;
      pos = g.nodes[far]!.at;
    }
    routes.push(route);
  }
  // A crossing planned for a route that merged into another before reaching it is left unused: drop it.
  const deg = g.degrees();
  for (const c of crossings) {
    if (c.nodes.every((n) => (deg.get(n) ?? 0) <= 1)) g.kill(c.edge);
  }
  return { entries: [...entries], crossings: crossings.filter((c) => g.edges[c.edge]!.alive), routes };
}

/** A crossing record rebuilt from a live crossing edge (an earlier routeApproaches call made it). */
function recordOf(g: StreetGraph, e: ReturnType<StreetGraph["live"]>[number]): CrossingRecord {
  const a = e.path[0]!, b = e.path[e.path.length - 1]!;
  const site: CrossingSite = { over: e.crossing!.over, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], widthM: Number(e.tags?.["w"] ?? dist(a, b) - 6), ends: [a, b], s: Number(e.tags?.["s"] ?? 0) };
  void g;
  return { site, type: e.crossing!.type, edge: e.id, nodes: [e.a, e.b] };
}

/**
 * The crossing for an approach road over a river (§6.4): a crossing of this river within mergeM along
 * it is shared (the roads bend to it); otherwise a `through` demand at the narrowest site becomes a bridge, a
 * ford, a pontoon or a ferry by chooseCrossing.
 */
function crossingFor(g: StreetGraph, site: Site, w: WaterBody, from: Vec, target: Vec, crossings: CrossingRecord[], opts: ApproachOptions): CrossingRecord | null {
  const s0 = crossingParam(w, from, target);
  const sOf = (e: ReturnType<StreetGraph["live"]>[number]): number => Number(e.tags?.["s"] ?? Infinity);
  const onRiver = g.live().filter((e) => e.crossing?.over === w.id && e.tags?.["s"] !== undefined);
  const nearEdge = onRiver.find((e) => Math.abs(sOf(e) - s0) < BRIDGE_PARAMS.mergeM);
  if (nearEdge !== undefined) return crossings.find((c) => c.edge === nearEdge.id) ?? (() => { const r = recordOf(g, nearEdge); crossings.push(r); return r; })();
  const cs = chooseSite(site, w, s0, target);
  if (cs === null) return onRiver[0] !== undefined ? recordOf(g, onRiver[0]) : null;
  const near2 = onRiver.find((e) => Math.abs(sOf(e) - cs.s) < BRIDGE_PARAMS.mergeM);
  if (near2 !== undefined) return crossings.find((c) => c.edge === near2.id) ?? (() => { const r = recordOf(g, near2); crossings.push(r); return r; })();
  const choice = chooseCrossing(g, w, cs.s, cs.widthM, "through", { population: opts.population, capital: opts.capital === true, trunk: opts.trunk === true });
  if (choice.reason !== undefined) opts.debug?.("demand fell back", { demand: "through", over: w.id, s: Math.round(cs.s), w: Math.round(cs.widthM), reason: choice.reason, type: choice.kind });
  const nodeType = choice.kind === "bridge" ? "bridgeHead" : "landing";
  const n0 = g.node(cs.ends[0], nodeType);
  const n1 = g.node(cs.ends[1], nodeType);
  const eid = addCrossingEdge(g, n0, n1, choice, crossingTags(choice, "through", cs.s, opts.population), w.id, "highway", 0);
  if (eid === null) return null;
  const rec: CrossingRecord = { site: { ...cs, ends: [g.nodes[n0]!.at, g.nodes[n1]!.at] }, type: choice.kind, edge: eid, nodes: [n0, n1] };
  crossings.push(rec);
  return rec;
}

/** A* leg from p to q over the terrain grid; null if no dry path exists. */
export function routeLeg(site: Site, p: Vec, q: Vec, reserved: Obstacles, roads: SegmentIndex | null, centre: Vec, builtRadius: number): Vec[] | null {
  const g = site.grid;
  const free = (i: number): boolean => site.blocked[i] === 0 && !reserved.contains(nodePos(g, i));
  const dry = (a: Vec, b: Vec): boolean => site.water.crossedBy([a, b]).length === 0 && reserved.firstHit([a, b]) === null;
  const snap = (x: Vec): number | null => {
    const cx = Math.round((x[0] - g.ox) / g.cellM), cy = Math.round((x[1] - g.oy) / g.cellM);
    const c: { i: number; d: number }[] = [];
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= g.cols || ny >= g.rows) continue;
      const i = ny * g.cols + nx;
      if (free(i)) c.push({ i, d: dist(nodePos(g, i), x) });
    }
    c.sort((a, b) => a.d - b.d || a.i - b.i);
    for (const { i } of c) if (dry(x, nodePos(g, i))) return i;
    return null;
  };
  const s = snap(p), t = snap(q);
  if (s === null || t === null) return null;
  const goal = nodePos(g, t);
  const H = site.terrain.heights;
  const near = (i: number): boolean => roads !== null && dist(nodePos(g, i), centre) < builtRadius && roads.nearest(nodePos(g, i), 2 * g.cellM) < 2 * g.cellM;
  const path = astar({
    cols: g.cols, rows: g.rows,
    cost: (a, b) => {
      if (!free(b)) return Infinity;
      const pa = nodePos(g, a), pb = nodePos(g, b);
      const L = dist(pa, pb);
      const sl = (H[b]! - H[a]!) / L;
      return L * (1 + 40 * sl * sl) * (near(b) ? 3 : 1);
    },
    heuristic: (a) => dist(nodePos(g, a), goal),
  }, s, t);
  if (path === null) return null;
  const raw: Vec[] = [p, ...path.map((i) => nodePos(g, i)), q];
  // Grid nodes may lie just outside the frame (large frames); points are clamped into it (no-op inside).
  const f = site.frame;
  const inFrame = (pl: Vec[]): Vec[] => pl.map((v): Vec => (v[0] < f.minX || v[0] > f.maxX || v[1] < f.minY || v[1] > f.maxY ? [Math.min(f.maxX, Math.max(f.minX, v[0])), Math.min(f.maxY, Math.max(f.minY, v[1]))] : v));
  for (const c0 of [chaikin(rdp(raw, 2), 2), rdp(raw, 2), raw]) {
    let ok = true;
    for (let i = 1; i < c0.length && ok; i++) if (!dry(c0[i - 1]!, c0[i]!)) ok = false;
    if (!ok) continue;
    const cand = inFrame(c0);
    for (let i = 1; i < cand.length && ok; i++) if (!dry(cand[i - 1]!, cand[i]!)) ok = false;
    if (ok) return cand;
  }
  return null;
}

/**
 * Approach edges are highways outside the built area and streets inside it (§6.3): splits approach
 * and crossing edges where they cross the circle of radius R around c.
 */
export function classifyByRadius(g: StreetGraph, c: Vec, R: number): void {
  splitAtRadius(g, c, R);
  for (const e of g.live()) {
    if (e.role !== "approach" && e.role !== "crossing") continue;
    const mid = slice(e.path, 0, arcLengths(e.path).at(-1)! / 2).at(-1)!;
    const inside = dist(mid, c) < R;
    e.cls = inside ? "street" : "highway";
    e.width = CLASS_WIDTH[e.cls];
    if (inside && e.role === "approach") e.role = "main";
  }
}

/** Splits approach edges where they cross the circle of radius R around c. */
export function splitAtRadius(g: StreetGraph, c: Vec, R: number): void {
  const f = (p: Vec): number => dist(p, c) - R;
  for (let guard = 0; guard < 10_000; guard++) {
    let did = false;
    for (const e of g.live()) {
      if (e.role !== "approach") continue;
      const cum = arcLengths(e.path);
      const total = cum[cum.length - 1]!;
      const at = (s: number): Vec => slice(e.path, 0, Math.max(0.001, Math.min(total, s)), cum).at(-1)!;
      let prevS = 0;
      let prevF = f(e.path[0]!);
      for (let s = Math.min(2, total); ; s = Math.min(total, s + 2)) {
        const fs = f(at(s));
        if (prevF * fs < 0 && Math.abs(prevF) > 0.2 && Math.abs(fs) > 0.2) {
          let lo = prevS, hi = s;
          for (let k = 0; k < 30; k++) {
            const m = (lo + hi) / 2;
            if (f(at(m)) * prevF > 0) lo = m; else hi = m;
          }
          const cut = (lo + hi) / 2;
          if (cut > 0.6 && cut < total - 0.6) {
            g.split(e.id, cut);
            did = true;
          }
          break;
        }
        if (Math.abs(fs) > 0.2) {
          prevS = s;
          prevF = fs;
        }
        if (s >= total) break;
      }
      if (did) break;
    }
    if (!did) break;
  }
}

/** Whether node a reaches node b over live edges. */
function reachable(g: StreetGraph, a: number, b: number): boolean {
  const adj = new Map<number, number[]>();
  for (const e of g.live()) {
    (adj.get(e.a) ?? adj.set(e.a, []).get(e.a)!).push(e.b);
    (adj.get(e.b) ?? adj.set(e.b, []).get(e.b)!).push(e.a);
  }
  const seen = new Set([a]);
  const stack = [a];
  while (stack.length > 0) {
    const u = stack.pop()!;
    if (u === b) return true;
    for (const v of adj.get(u) ?? []) if (!seen.has(v)) { seen.add(v); stack.push(v); }
  }
  return false;
}

/** Removes crossing edges left with no road on either end (planned for routes that merged or failed). */
export function dropOrphanCrossings(g: StreetGraph): void {
  // Components made only of crossing edges (e.g. parallel bridge edges left after pruning) go.
  const adj = new Map<number, GEdgeLike[]>();
  for (const e of g.live()) for (const n of [e.a, e.b]) (adj.get(n) ?? adj.set(n, []).get(n)!).push(e);
  const seen = new Set<number>();
  for (const start of [...adj.keys()].sort((x, y) => x - y)) {
    if (seen.has(start)) continue;
    const comp: GEdgeLike[] = [];
    const stack = [start];
    seen.add(start);
    while (stack.length > 0) {
      const n = stack.pop()!;
      for (const e of adj.get(n)!) {
        if (!comp.includes(e)) comp.push(e);
        const m = e.a === n ? e.b : e.a;
        if (!seen.has(m)) { seen.add(m); stack.push(m); }
      }
    }
    if (comp.every((e) => e.crossing !== undefined)) for (const e of comp) g.kill(e.id);
  }
}
type GEdgeLike = ReturnType<StreetGraph["live"]>[number];
