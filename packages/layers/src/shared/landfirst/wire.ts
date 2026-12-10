// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Land-first wiring (M2 §6.5.1 steps 3–9, Amendment 20, Step 28e): turns a calibrated land-first result into the
// working street graph, blocks and lots that town.ts finishes. The approach routes keep their parts outside the
// footprint (from the frame to the outline entry); inside it the approach mains replace them. A main that runs over
// water becomes a crossing demand (§6.4): approach mains `through`, bridge mains `district`.
import { areaCentroid, bboxOfPolygon, dist, distPointSegment, distPolylineRing, isSimplePolygon, pointInPolygon, polygonArea, polygonsOverlap, qPolygon, qRing } from "@burgwright/core/geom";
import { difference, intersectionArea, union } from "../../geom2/boolean.ts";
import type { Polygon, Vec } from "@burgwright/core/geom";
import type { WaterBody } from "@burgwright/core";
import { arcLengths, closestOnPolyline, pointAt } from "../../geom2/util.ts";
import { cellAt, NB8 } from "./footprint.ts";
import type { Footprint } from "./footprint.ts";
import { addCrossingEdge, chooseCrossing, crossingParam, crossingTags } from "../crossings.ts";
import type { EdgeRole, GEdge, StreetGraph } from "../graph.ts";
import type { LotOut } from "../lots.ts";
import type { Site } from "../site.ts";
import type { StreetClass } from "@burgwright/core";
import type { LandFirstResult } from "./calibrate.ts";
import { HAIR_HULL_MIN, hullRatio, joinExact } from "./plots.ts";
import { insetReserve } from "../markets.ts";
import { COURTYARD_PLOT_MIN_M2 } from "../../tuning.ts";
import type { SiteMarket } from "./sites.ts";
import type { Plot } from "./plots.ts";
import type { SplitEdge } from "./split.ts";

/** One approach route as a polyline from its frame node to the market node, with its graph route index. */
export interface RoutePl { pl: Vec[]; route: number | undefined; frameNode: number }

/** Approach routes: shortest paths over live edges from the market node to every frame-edge node, frame end first. */
export function routePolylines(g: StreetGraph, marketNode: number): RoutePl[] {
  const adj = new Map<number, GEdge[]>();
  for (const e of g.live()) for (const n of [e.a, e.b]) (adj.get(n) ?? adj.set(n, []).get(n)!).push(e);
  const len = (e: GEdge): number => arcLengths(e.path).at(-1)!;
  const d = new Map<number, number>([[marketNode, 0]]);
  const prev = new Map<number, GEdge>();
  const done = new Set<number>();
  for (;;) {
    let u = -1, du = Infinity;
    for (const [n, x] of d) if (!done.has(n) && (x < du || (x === du && n < u))) { u = n; du = x; }
    if (u < 0) break;
    done.add(u);
    for (const e of adj.get(u) ?? []) {
      const v = e.a === u ? e.b : e.a;
      const nd = du + len(e);
      if (nd < (d.get(v) ?? Infinity) - 1e-9) { d.set(v, nd); prev.set(v, e); }
    }
  }
  const out: RoutePl[] = [];
  for (const n of g.nodes) {
    if (n.type !== "frameEdge" || !prev.has(n.id)) continue;
    const pl: Vec[] = [n.at];
    let route: number | undefined;
    for (let cur = n.id; prev.has(cur); ) {
      const e = prev.get(cur)!;
      route ??= e.route;
      const path = e.a === cur ? e.path : [...e.path].reverse();
      pl.push(...path.slice(1));
      cur = e.a === cur ? e.b : e.a;
    }
    out.push({ pl, route, frameNode: n.id });
  }
  return out;
}

export interface WireStats { entries: number; killed: number; crossings: number; noFront: number; edges: number }

/** The nearest point 1.5 m outside the water piece containing q (q itself if dry). */
function pushOut(site: Site, q: Vec): Vec {
  for (const w of site.water.near({ minX: q[0], minY: q[1], maxX: q[0], maxY: q[1] })) {
    if (!pointInPolygon(q, w.poly)) continue;
    let best: Vec | null = null, bd = Infinity;
    for (const r of [w.poly.outer, ...(w.poly.holes ?? [])]) {
      const c = closestOnPolyline(q, [...r, r[0]!] as Vec[]);
      if (c.d < bd) { bd = c.d; best = c.pt; }
    }
    if (best === null) return q;
    const d = Math.max(bd, 1e-6);
    return [best[0] + ((best[0] - q[0]) / d) * 1.5, best[1] + ((best[1] - q[1]) / d) * 1.5];
  }
  return q;
}

/** Edge props of a split edge in the working graph. */
function propsOf(e: SplitEdge, lf: LandFirstResult, routes: readonly RoutePl[]): { cls: StreetClass; role: EdgeRole; depth: number; width: number; route?: number } {
  switch (e.role) {
    case "main": {
      const m = lf.ms.mains[e.main!];
      const route = m?.kind === "approach" && m.route !== undefined ? routes[m.route]?.route : undefined;
      return { cls: "street", role: m?.kind === "approach" ? "approach" : "main", depth: 0, width: e.widthM, ...(route !== undefined ? { route } : {}) };
    }
    case "plaza": return { cls: "street", role: "plaza", depth: 0, width: 1 };
    case "track": return { cls: "path", role: "track", depth: 3, width: e.widthM };
    case "back": return { cls: "lane", role: "lane", depth: 2, width: e.widthM };
    case "quay": return { cls: "quay", role: "quay", depth: 0, width: e.widthM };
    default: return { cls: e.cls, role: "growth", depth: e.cls === "street" ? 1 : 2, width: e.widthM };
  }
}

/**
 * Adds an edge along `path` between nodes a and b; stretches over water become crossing edges (bank to bank) with the
 * given demand. Returns the number of crossings made.
 */
function addAlong(g: StreetGraph, site: Site, fp: Footprint, a: number, b: number, path: readonly Vec[], p: ReturnType<typeof propsOf>, demand: "through" | "district", ctx: { population: number; capital: boolean }): number {
  if (site.water.crossedBy(path).length === 0) { g.edge(a, b, path, p); return 0; }
  const cum = arcLengths(path as Vec[]);
  const L = cum.at(-1)!;
  const pts: Vec[] = [];
  for (let s = 0; s < L; s += 2) pts.push(pointAt(path as Vec[], s, cum).pt);
  pts.push(path[path.length - 1]!);
  const wet = pts.map((q) => site.water.at(q, false));
  // A wet stretch that does not reach another bank (a graze along the bank, or a wet end) is no crossing: its points
  // are pushed out of the water instead (Step 28e: false minor bridges along the bank).
  const bankOf = (q: Vec): number => {
    const k = cellAt(fp.grid, q);
    if (k < 0) return -1;
    if (fp.bank[k]! >= 0) return fp.bank[k]!;
    const i0 = k % fp.grid.nx, j0 = (k - i0) / fp.grid.nx;
    for (const [di, dj] of NB8) { const a2 = i0 + di, b2 = j0 + dj; if (a2 >= 0 && b2 >= 0 && a2 < fp.grid.nx && b2 < fp.grid.ny && fp.bank[b2 * fp.grid.nx + a2]! >= 0) return fp.bank[b2 * fp.grid.nx + a2]!; }
    return -1;
  };
  for (let i = 0; i < pts.length; i++) {
    if (wet[i] === null) continue;
    let j = i;
    while (j + 1 < pts.length && wet[j + 1] !== null) j++;
    const ba = i > 0 ? bankOf(pts[i - 1]!) : -1, bb = j + 1 < pts.length ? bankOf(pts[j + 1]!) : -1;
    const graze = i === 0 || j + 1 >= pts.length || (ba >= 0 && ba === bb) || (j - i + 1) * 2 < 8;
    if (graze) for (let k = i; k <= j; k++) { pts[k] = pushOut(site, pts[k]!); wet[k] = null; }
    i = j;
  }
  if (wet.every((x) => x === null)) { g.edge(a, b, [g.nodes[a]!.at, ...pts.slice(1, -1), g.nodes[b]!.at], p); return 0; }
  let made = 0;
  let cur = a;
  let run: Vec[] = [pts[0]!];
  for (let i = 1; i < pts.length; i++) {
    if (wet[i] === null) { run.push(pts[i]!); continue; }
    // Wet stretch i..j: bank points pts[i-1] and pts[j+1].
    let j = i;
    while (j + 1 < pts.length && wet[j + 1] !== null) j++;
    if (j + 1 >= pts.length) { run.push(...pts.slice(i)); break; }
    // Bank nodes ≥ 1 m from the water, so rounding to the 0.1 m grid cannot put them in it (INV-05).
    let ia = i - 1, ib = j + 1;
    while (ia > 1 && site.waterDist(pts[ia]!, 2) < 1) ia--;
    while (ib < pts.length - 2 && site.waterDist(pts[ib]!, 2) < 1) ib++;
    if (ia < i - 1) run.length = Math.max(1, run.length - (i - 1 - ia));
    j = ib - 1;
    const bankA = pts[ia]!, bankB = pts[ib]!;
    const na = run.length >= 2 ? g.node(bankA) : cur;
    if (run.length >= 2) g.edge(cur, na, run, p);
    const nb = g.node(bankB);
    const body = wet[i] as WaterBody;
    const river = body.type === "river" && body.centreline !== undefined;
    const sPos = river ? crossingParam(body, bankA, bankB) : 0;
    const ch = chooseCrossing(g, body, sPos, dist(bankA, bankB), demand, { population: ctx.population, capital: ctx.capital, trunk: false });
    if (addCrossingEdge(g, na, nb, ch, crossingTags(ch, demand, sPos, ctx.population), body.id, p.cls === "path" ? "lane" : p.cls, p.depth) !== null) made++;
    cur = nb;
    run = [bankB];
    i = j + 1;
  }
  if (run.length >= 2 || cur !== b) g.edge(cur, b, run.length >= 2 ? [...run.slice(0, -1), g.nodes[b]!.at] : [g.nodes[cur]!.at, g.nodes[b]!.at], p);
  return made;
}

/**
 * Wires the land-first streets into `g`: splits each approach route where its main enters the footprint, kills the
 * route inward of those points, adds the split's edges (mains, plaza edge, cuts, lanes, quays, tracks) and widens the
 * approach routes outside to the main width. Returns the plaza node (the new market node) and the entry nodes.
 */
export function wireStreets(g: StreetGraph, site: Site, lf: LandFirstResult, routes: readonly RoutePl[], marketNode: number, o: { population: number; capital: boolean; roadW: number }): { marketNode: number; entries: number[]; stats: WireStats } {
  const stats: WireStats = { entries: 0, killed: 0, crossings: 0, noFront: 0, edges: 0 };
  const entries: number[] = [];
  const entryAt = new Map<number, number>();
  for (const m of lf.ms.mains) {
    if (m.kind !== "approach") continue;
    const h = g.nearestEdge(m.path[0]!, 15, (e) => e.crossing === undefined);
    if (h === null) continue;
    // Near an end of the route edge (often a bridge's bank node) the end itself is the entry: no stub edge (INV-05).
    const Lh = arcLengths(h.e.path).at(-1)!;
    // A split point in the water (a route edge grazing the river by a bridge) moves to the edge's nearer end.
    const wetAt = site.water.at(pointAt(h.e.path, h.s, arcLengths(h.e.path)).pt, false) !== null;
    const dry = (k: number): boolean => site.water.at(g.nodes[k]!.at, false) === null;
    let n = h.s < 6 || (wetAt && h.s < Lh / 2) ? h.e.a : h.s > Lh - 6 || wetAt ? h.e.b : g.split(h.e.id, h.s, "junction");
    if (!dry(n)) { const alt = [h.e.a, h.e.b].filter(dry).sort((x, y) => dist(g.nodes[x]!.at, m.path[0]!) - dist(g.nodes[y]!.at, m.path[0]!))[0]; if (alt === undefined) continue; n = alt; }
    entries.push(n);
    entryAt.set(m.id, n);
  }
  stats.entries = entries.length;
  // Kill everything reachable from the market without passing an entry node.
  const stop = new Set(entries);
  const seen = new Set([marketNode]);
  const stack = [marketNode];
  const kill = new Set<number>();
  while (stack.length > 0) {
    const u = stack.pop()!;
    if (stop.has(u)) continue;
    for (const e of g.edgesAt(u)) {
      kill.add(e.id);
      const v = e.a === u ? e.b : e.a;
      if (!seen.has(v)) { seen.add(v); stack.push(v); }
    }
  }
  for (const id of [...kill].sort((x, y) => x - y)) g.kill(id);
  stats.killed = kill.size;
  // Routes outside take the main width (ribbon plots front them at roadW / 2 + 0.5).
  for (const e of g.live()) if (e.role === "approach" && e.crossing === undefined) e.width = Math.max(e.width, o.roadW);
  // The split's edges.
  const at = new Map(lf.split.nodes.map((n) => [n.id, n.at]));
  const nodeOf = (id: string): number => g.node(at.get(id)!, "junction");
  let plazaNode = -1;
  const outerOf = new Map<number, Vec>();
  for (const m of lf.ms.mains) if (m.kind === "approach") outerOf.set(m.id, m.path[0]!);
  for (const e of lf.split.edges) {
    const p = propsOf(e, lf, routes);
    let a = nodeOf(e.from);
    let b = nodeOf(e.to);
    const path = [...e.path];
    // A track ending on an approach route joins it there.
    if (e.role === "track") {
      const end = path[path.length - 1]!;
      const h = g.nearestEdge(end, 3, (x) => x.role === "approach" && x.crossing === undefined);
      if (h !== null) { b = g.split(h.e.id, h.s, "junction"); path[path.length - 1] = g.nodes[b]!.at; }
    }
    if (a === b) continue;
    const demand = e.role === "main" && lf.ms.mains[e.main!]?.kind === "approach" ? "through" : "district";
    stats.crossings += addAlong(g, site, lf.fp, a, b, path, p, demand, o);
    stats.edges++;
    if (e.role === "plaza" && plazaNode < 0) plazaNode = a;
  }
  // Each approach main's outer end meets its route's entry node.
  for (const [mid, n] of entryAt) {
    const q = outerOf.get(mid)!;
    const host = g.node(q, "junction");
    if (host !== n && dist(g.nodes[host]!.at, g.nodes[n]!.at) > 0.05) {
      const m = lf.ms.mains[mid]!;
      // The route ended a few metres past the main's outer end, on the main itself: a link back would run over the main
      // (Step 29g). The route joins the main there instead, and the main's piece outside the join is dropped.
      const along = g.edgesAt(host).filter((x) => x.alive && (x.role === "main" || x.role === "approach") && x.crossing === undefined && x.a !== n && x.b !== n)
        .map((x) => ({ x, c: closestOnPolyline(g.nodes[n]!.at, x.path) })).filter((o2) => o2.c.d <= 1.5).sort((p1, p2) => p1.c.d - p2.c.d)[0];
      if (along !== undefined && dist(g.nodes[n]!.at, g.nodes[host]!.at) < 8) {
        const xn = g.split(along.x.id, along.c.s, "junction");
        if (xn !== host) for (const piece of g.edgesAt(xn)) if (piece.alive && (piece.a === host || piece.b === host) && (piece.role === "main" || piece.role === "approach")) g.kill(piece.id);
        const rt = m.route !== undefined ? routes[m.route]?.route : undefined;
        // The route ends within a metre of the main's outer end (the split snapped to it): the route's last edge is re-ended at
        // the main's node, so no 0.1 m stub lets the route overshoot the node and cross the main (Step 32b3).
        if (xn === host && xn !== n && dist(g.nodes[xn]!.at, g.nodes[n]!.at) <= 1 && retarget(g, n, host)) continue;
        if (xn !== n && dist(g.nodes[xn]!.at, g.nodes[n]!.at) > 0.05) g.edge(n, xn, [g.nodes[n]!.at, g.nodes[xn]!.at], { cls: "street", role: "approach", depth: 0, width: o.roadW, ...(rt !== undefined ? { route: rt } : {}) });
        continue;
      }
      const route = m.route !== undefined ? routes[m.route]?.route : undefined;
      g.edge(n, host, [g.nodes[n]!.at, g.nodes[host]!.at], { cls: "street", role: "approach", depth: 0, width: o.roadW, ...(route !== undefined ? { route } : {}) });
    }
  }
  return { marketNode: plazaNode >= 0 ? plazaNode : marketNode, entries, stats };
}

/**
 * Moves the live, non-crossing route edges at node `n` to end at node `to` instead (their last vertex becomes `to`'s
 * position). Refuses (false) unless every live edge at `n` is such a route edge that does not already end at `to`.
 */
function retarget(g: StreetGraph, n: number, to: number): boolean {
  const es = g.edgesAt(n).filter((x) => x.alive);
  if (es.length === 0 || es.some((x) => x.crossing !== undefined || (x.role !== "approach" && x.role !== "main") || x.a === to || x.b === to || x.a === x.b)) return false;
  for (const x of es) {
    const tail = x.a === n;
    const path = tail ? [g.nodes[to]!.at, ...x.path.slice(1)] : [...x.path.slice(0, -1), g.nodes[to]!.at];
    const props = { cls: x.cls, width: x.width, role: x.role, depth: x.depth, ...(x.name !== undefined ? { name: x.name } : {}), ...(x.route !== undefined ? { route: x.route } : {}), ...(x.tags !== undefined ? { tags: x.tags } : {}) };
    g.kill(x.id);
    g.edge(tail ? to : x.a, tail ? x.b : to, path, props);
  }
  return true;
}

/** The lot's boundary is within the edge's half width + 0.9 m (INV-06 with margin). */
export const frontsOn = (e: GEdge, p: Polygon): boolean => distPolylineRing(e.path, p.outer) <= e.width / 2 + 0.9;

/** The live non-crossing edge the polygon fronts, searched from `pts` (nearest first); null if none. */
export function frontEdge(g: StreetGraph, poly: Polygon, pts: readonly Vec[], r = 14): GEdge | null {
  for (const p of pts) {
    const h = g.nearestEdge(p, r, (e) => e.crossing === undefined && frontsOn(e, poly));
    if (h !== null) return h.e;
  }
  return null;
}

export type LfKind = Plot["kind"] | "garden" | "unbuildable" | "ribbon" | "shanty" | "market" | "esplanade";

export interface WiredLots {
  blocks: Polygon[];
  lots: LotOut[];
  /** Keyed by the lot polygon (re-plotting copies lots but keeps their polygons). */
  kind: Map<Polygon, LfKind>;
  church: Map<Polygon, "church" | "cathedral">;
  /** Secondary-market reserves (step 5b), keyed by the lot polygon. */
  markets: Map<Polygon, SiteMarket>;
  noFront: number;
  joined: number;
  slivers: number;
}

/** Id of the quay edge nearest p within 15 m (a block edge lies a kerb offset from the centreline), or -1. */
function quayEdgeAt(g: StreetGraph, p: Vec): number {
  let best = -1, bd = 15;
  g.live().forEach((e) => { if (e.role !== "quay") return; for (let k = 1; k < e.path.length; k++) { const d = distPointSegment(p, [e.path[k - 1]![0], e.path[k - 1]![1]], [e.path[k]![0], e.path[k]![1]]); if (d < bd) { bd = d; best = e.id; } } });
  return best;
}

/** Plots → LotOut (strips: plots, ribbons, shanty, churchyards; yards: gardens, back yards, parks) on their blocks. */
export function wireLots(g: StreetGraph, lf: LandFirstResult, shanty: readonly Plot[]): WiredLots {
  const blocks: Polygon[] = [];
  const bIdx = new Map<string, number>();
  for (const b of lf.reserves.blocks) { bIdx.set(b.id, blocks.length); blocks.push(b.polygon); }
  const lots: LotOut[] = [];
  const kind = new Map<Polygon, LfKind>();
  const church = new Map<Polygon, "church" | "cathedral">();
  let noFront = 0, slivers = 0;
  const all = [...lf.plots.map((p) => ({ p, sh: false })), ...shanty.map((p) => ({ p, sh: true }))];
  const fronted = new Map<Plot, GEdge>();
  for (const { p } of all) {
    const pts: Vec[] = p.front !== null ? [[p.front.a[0] + p.front.u[0] * p.widthM / 2, p.front.a[1] + p.front.u[1] * p.widthM / 2], p.front.a, ...p.polygon.outer] : [...p.polygon.outer];
    const e = polygonArea(p.polygon) >= ORPHAN_M2 ? frontEdge(g, p.polygon, pts) : null;
    if (e !== null) fronted.set(p, e);
  }
  // A lot with no street (back land, a garden belt that meets no street, a sliver) joins the fronted lot of its block
  // it shares the longest boundary with (FR-32: every lot has a valid frontage; §6.5.1 step 8: back land joins the
  // plot it touches). Lots are on one grid with shared vertices, so the join is exact.
  const merged = new Set<Plot>();
  const polyOf = new Map<Plot, Polygon>(all.map(({ p }) => [p, p.polygon]));
  const byBlock = new Map<string, Plot[]>();
  for (const { p } of all) if (p.block !== null) (byBlock.get(p.block) ?? byBlock.set(p.block, []).get(p.block)!).push(p);
  for (let round = 0; round < 3; round++) {
    let changed = false;
    for (const { p } of all) {
      if (fronted.has(p) || merged.has(p) || p.block === null) continue;
      let best: Plot | null = null, bl = 0.5;
      for (const q of byBlock.get(p.block) ?? []) {
        if (q === p || merged.has(q) || !fronted.has(q)) continue;
        const l = sharedLen(polyOf.get(p)!, polyOf.get(q)!);
        if (l > bl) { bl = l; best = q; }
      }
      if (best === null) continue;
      let j = joinExact(polyOf.get(best)!, polyOf.get(p)!);
      // Several shared chains (a yard wrapping a corner): the clipper's union, if it is one hole-free ring.
      if (j === null) {
        const u = union(polyOf.get(best)!, polyOf.get(p)!);
        if (u.length === 1 && (u[0]!.holes ?? []).length === 0 && isSimplePolygon(u[0]!)) j = { outer: u[0]!.outer };
        // The clipper's rounding may move shared vertices onto a neighbour (INV-L1): refuse such a union.
        if (j !== null) {
          const jj = j;
          if ((byBlock.get(p.block) ?? []).some((q) => q !== p && q !== best && !merged.has(q) && intersectionArea(jj, polyOf.get(q)!) > 0.05)) j = null;
        }
      }
      // Step 31b2: a union that reads as a body with a hair-thin tail is no lot; the land stays unmerged.
      if (j === null || hullRatio(j.outer) < HAIR_HULL_MIN) continue;
      polyOf.set(best, j);
      merged.add(p);
      changed = true;
    }
    if (!changed) break;
  }
  for (const { p, sh } of all) {
    if (merged.has(p)) continue;
    let poly0 = polyOf.get(p)!;
    // A ring that rounding left self-touching is resolved by the clipper; its largest piece is kept.
    if (!isSimplePolygon(poly0)) poly0 = union(poly0).filter((x) => (x.holes ?? []).length === 0).sort((x, y) => polygonArea(y) - polygonArea(x))[0] ?? poly0;
    // A sliver no lot could take is cut out of its block (FR-32's unplottable freed land).
    if (polygonArea(poly0) < ORPHAN_M2) { slivers++; continue; }
    const poly = poly0;
    const c = areaCentroid(poly);
    let e = fronted.get(p) ?? null;
    // A lot that fronts no street and could join no lot that does (a block with no frontage left) is freed land cut
    // out of its block (FR-32): it would break INV-06.
    if (e === null) { noFront++; continue; }
    let block: number;
    if (p.block !== null && bIdx.has(p.block)) block = bIdx.get(p.block)!;
    else { block = blocks.length; blocks.push(poly); }
    const strip = p.kind === "plot" || p.kind === "churchyard";
    const l: LotOut = { poly, block, edge: e.id, kind: strip ? "strip" : "yard", frontM: p.frontM, at: p.front?.a ?? c, ...(p.wealth !== undefined ? { wealth: p.wealth } : {}), ...(p.household !== undefined ? { household: p.household } : {}), ...(p.rank !== undefined ? { rank: p.rank } : {}) };
    if (p.backAt !== undefined) { const q = quayEdgeAt(g, p.backAt); if (q >= 0) l.back = q; }
    if (p.cornerAt !== undefined) { const h = g.nearestEdge(p.cornerAt, 14, (x) => x.crossing === undefined); if (h !== null && h.e.id !== e.id) l.corner = h.e.id; }
    if (p.household === "merchant" && strip && polygonArea(poly) >= COURTYARD_PLOT_MIN_M2) l.courtyard = true;
    // Block strip plots carry their frontage run, so the wealth re-plot (§6.5.5) re-cuts them; ribbons, shanty and
    // churchyards are not re-plotted.
    if (p.kind === "plot" && !sh && !p.ribbon && p.block !== null && p.front !== null && p.chord !== undefined) {
      l.chord = { run: p.chord.run, o: p.front.a, u: p.front.u, x0: p.chord.x0, x1: p.chord.x1 };
    }
    lots.push(l);
    kind.set(poly, sh ? "shanty" : p.ribbon ? "ribbon" : p.unbuildable === true ? "unbuildable" : p.garden ? "garden" : p.kind);
    if (p.kind === "churchyard") church.set(poly, p.church ?? "church");
  }
  const markets = new Map<Polygon, SiteMarket>();
  for (const m of lf.sites?.markets ?? []) {
    const poly = insetReserve(m.poly);
    const e = frontEdge(g, poly, [poly.outer[0]!, poly.outer[1]!, ...poly.outer]);
    if (e === null) continue;
    const a = poly.outer[0]!, b = poly.outer[1]!;
    blocks.push(poly);
    lots.push({ poly, block: blocks.length - 1, edge: e.id, kind: "strip", frontM: dist(a, b), at: a });
    kind.set(poly, "market");
    markets.set(poly, m);
  }
  // The castle esplanade (FR-34): the reserve round the citadel, one yard lot on its own block fronting the ring lane (if a street lies within reach).
  if (lf.esplanade != null) {
    const ep = lf.esplanade;
    const poly = { ...insetReserve({ outer: ep.outer }), ...(ep.holes !== undefined ? { holes: ep.holes } : {}) };
    // Without a ring lane (a street already passes the castle) the esplanade fronts the nearest street instead.
    let e = frontEdge(g, poly, [...poly.outer], 22);
    if (e === null) { let bd = 90; for (const p of poly.outer) { const h = g.nearestEdge(p, bd, (x) => x.crossing === undefined); if (h !== null && h.d < bd) { bd = h.d; e = h.e; } } }
    if (e !== null) {
      blocks.push(poly);
      lots.push({ poly, block: blocks.length - 1, edge: e.id, kind: "yard", frontM: 0, at: poly.outer[0]! });
      kind.set(poly, "esplanade");
    }
  }
  return { blocks, lots, kind, church, markets, noFront, joined: merged.size, slivers };
}

/**
 * Lots left with no street (their street was cut at the wall or removed) give their land to the lot of the same block
 * they share the longest boundary with (FR-32 freed land), if the join is one simple hole-free ring clear of the other
 * lots; the rest is freed land for the cover pass. Polygons change in place. Returns the number absorbed.
 */
export function absorbOrphans(orphans: readonly LotOut[], lots: readonly LotOut[]): number {
  let n = 0;
  for (const o of orphans) {
    const mates = lots.filter((q) => q.block === o.block);
    let best: LotOut | null = null, bl = 0.5;
    for (const q of mates) { const l = sharedLen(o.poly, q.poly); if (l > bl) { bl = l; best = q; } }
    if (best === null) continue;
    let j = joinExact(best.poly, o.poly);
    if (j === null) {
      const u = union(best.poly, o.poly);
      if (u.length === 1 && (u[0]!.holes ?? []).length === 0 && isSimplePolygon(u[0]!)) j = { outer: u[0]!.outer };
    }
    if (j === null || hullRatio(j.outer) < HAIR_HULL_MIN) continue;
    const jj = j;
    if (mates.some((q) => q !== best && intersectionArea(jj, q.poly) > 0.05)) continue;
    (best.poly as { outer: Vec[] }).outer = jj.outer.map((v): Vec => [v[0], v[1]]);
    n++;
  }
  return n;
}

/**
 * Final safety pass on the land-first lots (Step 28e): re-plotting and the clipper's 0.1 m rounding can leave a lot
 * self-touching or a thin sliver over a neighbour. A non-simple lot keeps its largest simple piece; of two lots that
 * overlap by more than 0.05 m², the smaller loses the overlap. Polygons are changed in place (lots and blocks share
 * them and maps are keyed by them). Returns the number of lots changed.
 */
export function tidyLots(lots: readonly LotOut[]): number {
  return tidyPolys([...new Set(lots.map((l) => l.poly))]);
}

/** tidyLots on bare polygons (also used on the blocks). */
export function tidyPolys(polys: readonly Polygon[]): number {
  // Simplicity is tested as assemble will see it, quantized: a near-duplicate vertex makes a non-simple ring only
  // then (city s1, Step 28e). Polygon identity is kept (maps are keyed by it).
  const dedupe = (r: readonly Vec[]): Vec[] => qRing(r).filter((v, i, a) => { const w = a[(i + a.length - 1) % a.length]!; return a.length < 2 || v[0] !== w[0] || v[1] !== w[1]; });
  const qd = (p: Polygon): Polygon => (p.holes !== undefined ? { outer: dedupe(p.outer), holes: p.holes.map(dedupe) } : { outer: dedupe(p.outer) });
  const lots = polys.map((poly) => ({ poly }));
  let changed = 0;
  const set = (poly: Polygon, to: Polygon): void => { (poly as { outer: Vec[] }).outer = to.outer.map((v): Vec => [v[0], v[1]]); delete (poly as { holes?: Vec[][] }).holes; changed++; };
  const best = (ps: readonly Polygon[]): Polygon | undefined => ps.filter((x) => (x.holes ?? []).length === 0 && isSimplePolygon(x)).sort((x, y) => polygonArea(y) - polygonArea(x))[0];
  for (const l of lots) {
    if (isSimplePolygon(l.poly) && isSimplePolygon(qPolygon(l.poly))) continue;
    const q = qd(l.poly);
    const b = isSimplePolygon(q) && (q.holes ?? []).length === 0 ? q : best(union(isSimplePolygon(l.poly) ? q : l.poly));
    if (b !== undefined) set(l.poly, b);
  }
  const bb = lots.map((l) => bboxOfPolygon(l.poly)!);
  const order = lots.map((_, i) => i).sort((a, b) => bb[a]!.minX - bb[b]!.minX || a - b);
  for (let x = 0; x < order.length; x++) {
    const i = order[x]!;
    for (let y = x + 1; y < order.length; y++) {
      const j = order[y]!;
      if (bb[j]!.minX > bb[i]!.maxX + 0.1) break;
      if (bb[j]!.minY > bb[i]!.maxY + 0.1 || bb[i]!.minY > bb[j]!.maxY + 0.1) continue;
      const A = lots[i]!.poly, B = lots[j]!.poly;
      if (A === B) continue;
      // Tested as assemble will see them, quantized: two vertices a few mm apart (a re-plot cut meeting a neighbour's
      // corner) can round 0.1 m apart and open a > 0.5 m² sliver overlap (INV-L1, city s1, Step 28e3).
      // An exact overlap the clipper measures as ~0 (a vertex 0.03 m inside a long neighbour edge: confluence s0) is
      // still an INV-L1 violation, so it goes to the weld too; only the difference fallback needs a measurable area.
      const qA = qPolygon(A), qB = qPolygon(B);
      if (!polygonsOverlap(qA, qB)) continue;
      const ov = intersectionArea(qA, qB);
      const [small, big] = polygonArea(A) <= polygonArea(B) ? [A, B] : [B, A];
      // First weld: the small lot's vertices within WELD_M of a vertex of the big one take that vertex (shared
      // vertices identical after quantizing); a clipped difference would round back onto the same grid point.
      const qs = qPolygon(small), qbv = qPolygon(big).outer;
      let moved = false;
      const key = (v: Vec): string => v[0] + "," + v[1];
      const inS = new Set(qs.outer.map(key)), inB = new Set(qbv.map(key));
      const wr = qs.outer.map((v): Vec => {
        if (inB.has(key(v))) return v;
        let bw: Vec | null = null, bd = WELD_M;
        for (const w of qbv) { const dd = dist(v, w); if (dd <= bd && !inS.has(key(w))) { bd = dd; bw = w; } }
        if (bw === null) return v;
        moved = true;
        return [bw[0], bw[1]];
      }).filter((v, k, a) => { const w = a[(k + a.length - 1) % a.length]!; return v[0] !== w[0] || v[1] !== w[1]; });
      const welded: Polygon = { outer: wr };
      // A weld or cut must not open an overlap with a third lot (confluence s0: the weld moved a vertex 0.1 m into the
      // long lot beside both; Step 28e3).
      const clear = (p: Polygon): boolean => {
        const pb = bboxOfPolygon(p)!;
        return lots.every((o, k) => o.poly === small || o.poly === big || bb[k]!.minX > pb.maxX || bb[k]!.maxX < pb.minX || bb[k]!.minY > pb.maxY || bb[k]!.maxY < pb.minY || !polygonsOverlap(p, qPolygon(o.poly)));
      };
      if (moved && wr.length >= 3 && isSimplePolygon(welded) && Math.abs(polygonArea(welded) - polygonArea(qs)) <= ov + 1 && intersectionArea(welded, qPolygon(big)) <= 0.05 && clear(welded)) {
        set(small, welded); const k = small === A ? i : j; bb[k] = bboxOfPolygon(small)!; continue;
      }
      if (ov <= 0.05) continue;
      const d = best(difference(qPolygon(small), qPolygon(big)));
      if (d !== undefined && polygonArea(d) >= 0.5 * polygonArea(small) && clear(d)) { set(small, d); const k = small === A ? i : j; bb[k] = bboxOfPolygon(small)!; }
    }
  }
  return changed;
}

/** Vertices of two overlapping lots closer than this (m) are welded by tidyPolys (Step 28e3). */
const WELD_M = 0.25;

/** Lots under this area (m²) are slivers: joined to a neighbour, never emitted (INV-03). */
const ORPHAN_M2 = 4;

/** Length of the boundary two lots share (segments of a whose midpoint lies on b's ring). */
function sharedLen(a: Polygon, b: Polygon): number {
  let t = 0;
  const r = a.outer;
  for (let i = 0; i < r.length; i++) {
    const p = r[i]!, q = r[(i + 1) % r.length]!;
    const m: Vec = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (distPolylineRing([m, m], b.outer) < 0.05) t += dist(p, q);
  }
  return t;
}

/** Point-in-footprint test. */
export const inPolys = (polys: readonly Polygon[], p: Vec): boolean => polys.some((q) => pointInPolygon(p, q));

/**
 * Corner tags follow the final plots (§6.5.1 step 8, Alexey 2026-12-11): after every plot pass, a household lot whose
 * outline has a vertex at its fronting kerb and within `CORNER_REACH_M` of another street's kerb carries `corner=` that
 * street (the nearest one); a lot that does not reach any loses a stale tag. Returns [tagged, dropped, added].
 */
export const CORNER_REACH_M = 5;
export function retagCorners(lots: readonly { area: Polygon; frontage: string; tags?: Record<string, string> }[], edges: readonly { id: string; path: readonly Vec[]; widthM: number; crossing?: unknown }[]): [number, number, number] {
  const byId = new Map(edges.map((e) => [e.id, e]));
  const dPath = (p: Vec, path: readonly Vec[]): number => { let d = Infinity; for (let i = 0; i + 1 < path.length; i++) d = Math.min(d, distPointSegment(p, path[i]!, path[i + 1]!)); return d; };
  let tagged = 0, dropped = 0, added = 0;
  for (const l of lots) {
    const t = l.tags;
    if (t === undefined || t["household"] === undefined || t["informal"] !== undefined || t["back"] !== undefined) continue;
    const fe = byId.get(l.frontage);
    if (fe === undefined) continue;
    const lim = fe.widthM / 2 + 1.2;
    const cv = l.area.outer.filter((p) => dPath(p, fe.path) <= lim);
    let best: string | null = null, bd = Infinity;
    const bb = bboxOfPolygon(l.area);
    if (cv.length > 0 && bb !== null) {
      const x0 = bb.minX, y0 = bb.minY, x1 = bb.maxX, y1 = bb.maxY;
      for (const e of edges) {
        if (e.id === l.frontage || e.crossing !== undefined || e.path.length < 2) continue;
        let px0 = Infinity, py0 = Infinity, px1 = -Infinity, py1 = -Infinity;
        for (const q of e.path) { px0 = Math.min(px0, q[0]); py0 = Math.min(py0, q[1]); px1 = Math.max(px1, q[0]); py1 = Math.max(py1, q[1]); }
        const r = CORNER_REACH_M + e.widthM / 2;
        if (px0 > x1 + r || px1 < x0 - r || py0 > y1 + r || py1 < y0 - r) continue;
        for (const p of cv) { const d = dPath(p, e.path) - e.widthM / 2; if (d <= CORNER_REACH_M && d < bd) { bd = d; best = e.id; } }
      }
    }
    const had = t["corner"];
    if (best === null) { if (had !== undefined) { delete t["corner"]; dropped++; } continue; }
    if (had === undefined) added++;
    t["corner"] = best;
    tagged++;
  }
  return [tagged, dropped, added];
}
