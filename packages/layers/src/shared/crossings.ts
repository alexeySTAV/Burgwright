// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Crossings (M2 Step 9 / §6.4, amendment 8): where a road crosses a river (the narrowest site within the
// search window, ties to the site nearer the centre), which type (bridge, ford, ferry, pontoon) by the
// demand rules (water class, first bridge by popMin, budget, spacing, navigation, fallbacks), the
// straddle and district demands of a built town, and the straight crossing edge between two bank ends.
import type { WaterBody } from "@burgwright/core";
import { dist, pointStrictlyInPolygon, rectContainsPoint } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { add, arcLengths, closestOnPolyline, perp, pointAt, resample, segIntersect } from "../geom2/util.ts";
import { BRIDGE_PARAMS, crossingSearchM } from "../tuning.ts";
import { CLASS_WIDTH } from "./graph.ts";
import type { GEdge, StreetGraph } from "./graph.ts";
import type { Site } from "./site.ts";

export type CrossingType = "bridge" | "ford" | "ferry";
export type WaterClass = "minor" | "small" | "medium" | "large" | "great";
export type DemandKind = "through" | "straddle" | "district";

export interface CrossingSite {
  over: string;
  /** Centreline point, river width there, and the two bank ends (3 m outside the banks). */
  at: Vec;
  widthM: number;
  ends: [Vec, Vec];
  s: number;
}

/** Water class by width at the site (§6.4). */
export function waterClass(w: number): WaterClass {
  const p = BRIDGE_PARAMS;
  return w < p.minorMaxM ? "minor" : w <= p.smallMaxM ? "small" : w <= p.mediumMaxM ? "medium" : w <= p.largeMaxM ? "large" : "great";
}

export interface CrossCtx { population: number; capital: boolean; trunk: boolean }
export interface Choice {
  kind: CrossingType;
  pontoon: boolean;
  minor: boolean;
  cls: WaterClass;
  cost: number;
  w: number;
  /** Why a demand did not become a bridge: popMin, budget, spacing, water (not a river). */
  reason?: string;
}

/** Bridges that count against the budget and spacing: demand-tagged bridges (pontoons included), not minor ones. */
export const majorBridges = (g: StreetGraph): GEdge[] => g.live().filter((e) => e.crossing?.type === "bridge" && e.tags?.["demand"] !== undefined);

function fallbackChoice(river: WaterBody, w: number, c: CrossCtx, cls: WaterClass, cost: number, reason: string): Choice {
  const p = BRIDGE_PARAMS;
  const base = { cls, cost, w, reason, minor: false };
  if (river.type === "river" && w <= p.fordMaxW && !c.trunk) return { ...base, kind: "ford", pontoon: false };
  if (river.type === "river" && w > p.pontoonMinW && c.trunk && c.population >= p.pontoonPop) return { ...base, kind: "bridge", pontoon: true };
  return { ...base, kind: "ferry", pontoon: false };
}

/**
 * Type of the crossing for one demand at a site of width w (§6.4): minor water is always bridged; the
 * first bridge needs popMin; further bridges need the through-distance (through demands), the spacing,
 * and budget P/3000 (and P ≥ 15 000 for a second bridge on a large river); otherwise a fallback.
 */
export function chooseCrossing(g: StreetGraph, river: WaterBody, s: number, w: number, demand: DemandKind, c: CrossCtx): Choice {
  const p = BRIDGE_PARAMS;
  const cls = waterClass(w);
  if (river.type === "river" && cls === "minor") return { kind: "bridge", pontoon: false, minor: true, cls, cost: 0, w };
  const cost = p.cost[cls] * p.monopoly[cls];
  const bridge: Choice = { kind: "bridge", pontoon: false, minor: false, cls, cost, w };
  if (river.type !== "river") return fallbackChoice(river, w, c, cls, cost, "water");
  const existing = majorBridges(g);
  if (existing.length === 0) {
    const min = (c.trunk ? p.popMinTrunk : p.popMin)[cls === "minor" ? "small" : cls];
    if ((cls === "great" && !c.capital) || c.population < min) return fallbackChoice(river, w, c, cls, cost, "popMin");
    return bridge;
  }
  const mine = existing.filter((e) => e.crossing!.over === river.id);
  const need = cls === "small" ? p.spacingSmallM : Math.max(p.spacingMinM, p.spacingPerWidth * w);
  for (const m of mine) {
    const gap = Math.abs(Number(m.tags!["s"]) - s);
    if (gap < need || (demand === "through" && gap <= p.throughApartM)) return fallbackChoice(river, w, c, cls, cost, "spacing");
  }
  if (cls === "large" && mine.length >= 1 && c.population < p.secondLargePop) return fallbackChoice(river, w, c, cls, cost, "budget");
  const first = existing.reduce((b, e) => (e.id < b.id ? e : b));
  const used = existing.filter((e) => e !== first).reduce((t, e) => t + Number(e.tags!["cost"] ?? 0), 0);
  if (used + cost > c.population / p.budgetPop) return fallbackChoice(river, w, c, cls, cost, "budget");
  return bridge;
}

/** Edge tags of a crossing (all strings): the demand, class, centreline position, span, cost, material. */
export function crossingTags(ch: Choice, demand: DemandKind, s: number, population: number): Record<string, string> {
  const t: Record<string, string> = { class: ch.cls, s: String(Math.round(s)), w: String(Math.round(ch.w * 10) / 10), cost: String(ch.cost) };
  if (ch.minor) { t["minor"] = "1"; return t; }
  t["demand"] = demand;
  if (ch.kind === "bridge") t["material"] = ch.w < BRIDGE_PARAMS.timberMaxW || population < BRIDGE_PARAMS.timberMaxPop ? "timber" : "stone";
  if (ch.pontoon) t["pontoon"] = "1";
  return t;
}

/** Adds the crossing edge between two nodes (retyping them bridgeHead or landing); null if the edge is degenerate. */
export function addCrossingEdge(g: StreetGraph, a: number, b: number, ch: Choice, tags: Record<string, string>, over: string, cls: GEdge["cls"], depth: number): number | null {
  const nodeType = ch.kind === "bridge" ? "bridgeHead" : "landing";
  const width = ch.kind === "ford" ? Math.max(2, CLASS_WIDTH[cls]) : CLASS_WIDTH[cls];
  const eid = g.edge(a, b, [g.nodes[a]!.at, g.nodes[b]!.at], { cls, width, role: "crossing", depth, crossing: { type: ch.kind, over }, tags });
  // Retype the ends only once the edge exists: a landing without a ford/ferry edge breaks INV-08.
  if (eid !== null) { g.nodes[a]!.type = nodeType; g.nodes[b]!.type = nodeType; }
  return eid;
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


// --- Straddle and district demands (§6.4) -------------------------------------------------------------
const STREET_RANK = new Set(["street", "highway", "avenue", "boulevard"]);

export interface DemandOptions {
  population: number;
  capital: boolean;
  /** The market's graph node (the town's main component) and position. */
  marketNode: number;
  market: Vec;
  citadel?: Vec | null;
  /** Radius round the market inside which streets count as built. */
  radius: number;
  /** Growth clearance from water (m): bridge candidates are nodes at most 1.5 w + 2 clearance apart. */
  clearance: number;
  /** Extra candidate node pairs across a river. */
  pairs?: { a: number; b: number; river: string }[];
  /** Land-first (Step 28e): a bridgehead stub is allowed only where this accepts it (never through partitioned lots). */
  stubOk?: (stub: readonly Vec[]) => boolean;
  debug?: (msg: string, fields: Record<string, unknown>) => void;
}

interface Demand {
  kind: "straddle" | "district";
  ideal: Vec;
  pop: number;
  /** Straddle: the river and the smaller bank's side, and the axis polylines. */
  river: WaterBody | null;
  side: 1 | -1;
  axis: Vec[][];
  nodes: Set<number> | null;
  route: number | null;
}

const edgeLen = (e: GEdge): number => { let l = 0; for (let i = 1; i < e.path.length; i++) l += dist(e.path[i - 1]!, e.path[i]!); return l; };
const midOf = (e: GEdge): Vec => e.path[Math.floor(e.path.length / 2)]!;

/**
 * Straddle and district demands of a built town (§6.4): per river whose smaller bank holds ≥ 600 people,
 * one demand per main-street axis on that bank with no crossing within 250 m; per built district of
 * ≥ 1 200 people reached by no bridge, one demand. Demands are served by descending population served
 * per cost; each becomes a bridge, or by the fallback rules a ford, pontoon or ferry (reason logged).
 * Returns how many crossings were added.
 */
export function addDemandBridges(g: StreetGraph, site: Site, o: DemandOptions): { bridges: number; fallbacks: number } {
  const out = { bridges: 0, fallbacks: 0 };
  const P = o.population;
  const p = BRIDGE_PARAMS;
  const rivers = site.water.bodies.filter((w) => w.type === "river" && w.centreline !== undefined).sort((a, b) => (a.id < b.id ? -1 : 1));
  const demands: Demand[] = [];
  const built = (e: GEdge): boolean => e.alive && e.crossing === undefined && e.role !== "quay" && dist(midOf(e), o.market) <= o.radius;
  const total = g.live().filter(built).reduce((t, e) => t + edgeLen(e), 0);
  if (total <= 0) return out;
  const anyCrossing = (river: WaterBody): GEdge[] => g.live().filter((e) => e.crossing?.over === river.id && (e.tags?.["demand"] !== undefined || e.tags?.["minor"] !== undefined));
  for (const river of rivers) {
    const cl = river.centreline as Vec[];
    const side = (pt: Vec): 1 | -1 => sideOf(river, pt);
    const len: Record<string, number> = { "1": 0, "-1": 0 };
    const near = g.live().filter(built);
    for (const e of near) len[String(side(midOf(e)))]! += edgeLen(e);
    const small: 1 | -1 = len["1"]! <= len["-1"]! ? 1 : -1;
    const Ps = (P * len[String(small)]!) / total;
    if (Ps < p.straddleBankPop) continue;
    const bank = near.filter((e) => side(midOf(e)) === small);
    // The bank's main-street axes: its street-class riverfront, in order along the river; a point more than
    // axisM from every crossing (and from the demands already placed) makes a demand.
    const front: { pt: Vec; s: number; d: number }[] = [];
    for (const e of bank) {
      if (!STREET_RANK.has(e.cls) && !(e.role === "main" || e.role === "approach")) continue;
      for (const pt of resample(e.path, 25)) {
        const c = closestOnPolyline(pt, cl);
        if (c.d <= 200) front.push({ pt, s: c.s, d: c.d });
      }
    }
    front.sort((x, y) => x.s - y.s || x.d - y.d);
    const placed: Vec[] = anyCrossing(river).map(midOf);
    const mine: Demand[] = [];
    for (const f of front) {
      if (placed.some((q) => dist(q, f.pt) < p.axisM)) continue;
      placed.push(f.pt);
      mine.push({ kind: "straddle", ideal: f.pt, pop: 0, river, side: small, axis: [], nodes: null, route: null });
    }
    for (const dm of mine) dm.pop = Ps / mine.length;
    demands.push(...mine);
  }
  // Districts: land regions (graph without crossing edges) with no bridge, away from the market's region.
  {
    const parent = new Map<number, number>();
    const find = (x: number): number => { let r = x; while ((parent.get(r) ?? r) !== r) r = parent.get(r)!; let c = x; while (c !== r) { const n = parent.get(c)!; parent.set(c, r); c = n; } return r; };
    for (const e of g.live()) {
      if (e.crossing !== undefined) continue;
      parent.set(e.a, parent.get(e.a) ?? e.a); parent.set(e.b, parent.get(e.b) ?? e.b);
      const ra = find(e.a), rb = find(e.b);
      if (ra !== rb) parent.set(ra, rb);
    }
    const marketRoot = parent.has(o.marketNode) ? find(o.marketNode) : -1;
    const bridged = new Set<number>();
    for (const e of g.live()) if (e.crossing?.type === "bridge") { if (parent.has(e.a)) bridged.add(find(e.a)); if (parent.has(e.b)) bridged.add(find(e.b)); }
    const regions = new Map<number, { nodes: Set<number>; len: number; frame: boolean }>();
    for (const e of g.live()) {
      if (e.crossing !== undefined) continue;
      const r = find(e.a);
      const reg = regions.get(r) ?? regions.set(r, { nodes: new Set(), len: 0, frame: false }).get(r)!;
      reg.nodes.add(e.a); reg.nodes.add(e.b);
      if (built(e)) reg.len += edgeLen(e);
      if (g.nodes[e.a]!.type === "frameEdge" || g.nodes[e.b]!.type === "frameEdge") reg.frame = true;
    }
    for (const [r, reg] of [...regions.entries()].sort((x, y) => x[0] - y[0])) {
      if (r === marketRoot || reg.frame || bridged.has(r)) continue;
      const pop = (P * reg.len) / total;
      if (pop < p.districtPop) continue;
      // Not a district already reached by a straddle demand across its bank.
      const pts = [...reg.nodes].map((n) => g.nodes[n]!.at);
      if (demands.some((d) => d.kind === "straddle" && d.river !== null && pts.every((pt) => sideOf(d.river!, pt) === d.side))) continue;
      const ideal = pts.reduce((b, pt) => (dist(pt, o.market) < dist(b, o.market) ? pt : b));
      demands.push({ kind: "district", ideal, pop, river: null, side: 1, axis: [], nodes: reg.nodes, route: null });
    }
  }
  const rank = (d: Demand): number => {
    const w = d.river?.widthM ?? 30;
    const cls = waterClass(w);
    return d.pop / Math.max(0.5, p.cost[cls] * p.monopoly[cls]);
  };
  demands.sort((a, b) => rank(b) - rank(a) || a.ideal[0] - b.ideal[0] || a.ideal[1] - b.ideal[1]);
  for (const d of demands) {
    if (d.kind === "straddle" && anyCrossing(d.river!).some((e) => dist(midOf(e), d.ideal) < p.axisM)) continue;
    const res = serveDemand(g, site, o, d, rivers);
    out.bridges += res.bridge ? 1 : 0;
    out.fallbacks += res.fallback ? 1 : 0;
  }
  return out;
}

/** A street stub from a bridge end to the nearest street (at most this long, m). */
const STUB_MAX_M = 120;

function serveDemand(g: StreetGraph, site: Site, o: DemandOptions, d: Demand, rivers: WaterBody[]): { bridge: boolean; fallback: boolean } {
  const p = BRIDGE_PARAMS;
  const none = { bridge: false, fallback: false };
  const mains = (e: GEdge): boolean => e.role === "main" || e.role === "approach";
  const streetEdge = (e: GEdge): boolean => e.crossing === undefined && STREET_RANK.has(e.cls) && e.role !== "quay";
  const eligible = (n: number): boolean => {
    const nd = g.nodes[n]!;
    if (nd.type === "frameEdge" || nd.type === "landing" || nd.type === "bridgeHead") return false;
    return g.edgesAt(n).some(streetEdge);
  };
  /** A candidate: either two existing nodes (a, b) or a measured site whose ends are joined to streets by stubs. */
  type Cand = { river: WaterBody; s: number; w: number; mid: Vec; score: number; a?: number; b?: number; cs?: CrossingSite };
  const cands: Cand[] = [];
  const tryRivers = d.river !== null ? [d.river] : rivers;
  const anodes = g.nodes.filter((n) => dist(n.at, d.ideal) <= p.siteReachM && eligible(n.id) && (d.nodes === null || d.nodes.has(n.id)));
  for (const river of tryRivers) {
    const cl = river.centreline as Vec[];
    const cum = arcLengths(cl);
    const wR = river.widthM ?? 30;
    const lim = 1.5 * wR + 2 * o.clearance + 20;
    for (const a of anodes) {
      const sa = sideOf(river, a.at);
      if (d.river !== null && sa !== d.side) continue;
      for (const b of g.nodes) {
        if (b.id === a.id || (d.nodes !== null && d.nodes.has(b.id))) continue;
        const span = dist(a.at, b.at);
        if (span > lim || !eligible(b.id) || sideOf(river, b.at) === sa) continue;
        const mid: Vec = [(a.at[0] + b.at[0]) / 2, (a.at[1] + b.at[1]) / 2];
        cands.push({ river, s: closestOnPolyline(mid, cl).s, w: wR, mid, score: 0, a: a.id, b: b.id });
      }
    }
    for (const pr of o.pairs ?? []) {
      if (pr.river !== river.id || !eligible(pr.a) || !eligible(pr.b)) continue;
      const na = g.nodes[pr.a]!, nb = g.nodes[pr.b]!;
      if (dist(na.at, d.ideal) > p.siteReachM && dist(nb.at, d.ideal) > p.siteReachM) continue;
      if (d.nodes !== null && !d.nodes.has(pr.a) && !d.nodes.has(pr.b)) continue;
      if (d.river !== null && sideOf(river, na.at) !== d.side && sideOf(river, nb.at) !== d.side) continue;
      if (cands.some((c) => c.a !== undefined && ((c.a === pr.a && c.b === pr.b) || (c.a === pr.b && c.b === pr.a)))) continue;
      const mid: Vec = [(na.at[0] + nb.at[0]) / 2, (na.at[1] + nb.at[1]) / 2];
      cands.push({ river, s: closestOnPolyline(mid, cl).s, w: wR, mid, score: 0, a: pr.a, b: pr.b });
    }
    // Measured sites along the bank within reach of the ideal point.
    const total = cum[cum.length - 1]!;
    const s0 = closestOnPolyline(d.ideal, cl).s;
    for (let s = Math.max(0, s0 - p.siteReachM); s <= Math.min(total, s0 + p.siteReachM); s += 20) {
      const cs = measureSite(site, river, s, cum);
      if (cs === null || dist(cs.at, d.ideal) > p.siteReachM + 30) continue;
      cands.push({ river, s, w: cs.widthM, mid: cs.at, score: 0, cs });
    }
  }
  if (cands.length === 0) { o.debug?.("demand has no site", { kind: d.kind, at: d.ideal }); return none; }
  const wMin = Math.max(1, Math.min(...cands.map((c) => c.w)));
  for (const c of cands) {
    const n = g.nearestEdge(c.mid, 400, mains);
    const dMain = n === null ? 400 : n.d;
    const ends = c.cs !== undefined ? c.cs.ends : [g.nodes[c.a!]!.at, g.nodes[c.b!]!.at];
    const onRoute = ends.some((e) => { const h = g.nearestEdge(e, 40, mains); return h !== null; }) ? 1 : 0;
    const nearCM = dist(c.mid, o.market) < p.nearM || (o.citadel != null && dist(c.mid, o.citadel) < p.nearM) ? 1 : 0;
    c.score = -c.w / wMin - p.dMainW * dMain / 100 + p.routeW * onRoute + p.nearW * nearCM;
  }
  cands.sort((x, y) => y.score - x.score || x.s - y.s);
  let firstReason: { reason: string; type: string } | null = null;
  for (const c of cands.slice(0, 120)) {
    const ch = chooseCrossing(g, c.river, c.s, c.w, d.kind, { population: o.population, capital: o.capital, trunk: false });
    if (ch.reason !== undefined) { firstReason ??= { reason: ch.reason, type: ch.kind }; continue; }
    const made = c.cs !== undefined ? buildSite(g, site, c.river, c.cs, d, ch, streetEdge, o) : buildPair(g, site, c, ch, d.kind, o.population, o.stubOk);
    if (!made) continue;
    return { bridge: true, fallback: false };
  }
  if (firstReason !== null) {
    o.debug?.("demand fell back", { demand: d.kind, over: d.river?.id ?? null, at: [Math.round(d.ideal[0]), Math.round(d.ideal[1])], reason: firstReason.reason, type: firstReason.type });
    return { bridge: false, fallback: true };
  }
  o.debug?.("demand has no clear site", { kind: d.kind, at: d.ideal });
  return none;
}

function commitBridge(g: StreetGraph, a: number, b: number, c: { river: WaterBody; s: number }, ch: Choice, kind: DemandKind, population: number): boolean {
  const eid = addCrossingEdge(g, a, b, ch, crossingTags(ch, kind, c.s, population), c.river.id, "street", 1);
  if (eid === null) return false;
  // The streets at the bridgeheads are kept by the dead-end pruning, so the crossing never ends in open land.
  for (const n of [a, b]) for (const e of g.edgesAt(n)) if (e.crossing === undefined && e.role === "growth") e.role = "crossing";
  return true;
}

function buildPair(g: StreetGraph, site: Site, c: { river: WaterBody; s: number; a?: number; b?: number }, ch: Choice, kind: DemandKind, population: number, landOk?: (pl: readonly Vec[]) => boolean): boolean {
  const A = g.nodes[c.a!]!, B = g.nodes[c.b!]!;
  const own = new Set([...g.edgesAt(c.a!), ...g.edgesAt(c.b!)].map((e) => e.id));
  const crossed = site.water.crossedBy([A.at, B.at]);
  if (crossed.length !== 1 || crossed[0]!.id !== c.river.id) return false;
  if (g.firstHit([A.at, B.at], 0.3, own) !== null) return false;
  if (landOk !== undefined && !landOk([A.at, B.at])) return false;
  return commitBridge(g, c.a!, c.b!, c, ch, kind, population);
}

/** A bridge on a measured site: each end joined by a short street stub (≤ STUB_MAX_M, dry, planar) to the nearest street. */
function buildSite(g: StreetGraph, site: Site, river: WaterBody, cs: CrossingSite, d: Demand, ch: Choice, streetEdge: (e: GEdge) => boolean, o: DemandOptions): boolean {
  const inK = (e: GEdge): boolean => d.nodes !== null && d.nodes.has(e.a);
  for (const flip of [false, true]) {
    const ends: [Vec, Vec] = flip ? [cs.ends[1], cs.ends[0]] : cs.ends;
    // For a district the first end is on the district's side.
    const acc = (k: number) => (e: GEdge): boolean => streetEdge(e) && sideOf(river, midOf(e)) === sideOf(river, ends[k]!) && (d.nodes === null || (k === 0 ? inK(e) : !inK(e)));
    if (d.nodes === null && flip) break;
    const hits = ends.map((end, k) => g.nearestEdge(end, STUB_MAX_M, acc(k)));
    if (hits[0] === null || hits[1] === null) continue;
    let ok = true;
    for (let k = 0; k < 2; k++) {
      const h = hits[k]!;
      const stub = [ends[k]!, h.pt];
      const fh = g.firstHit(stub, 0.3, new Set([h.e.id]));
      if (site.water.crossedBy(stub).length > 0 || (fh !== null && fh.s < dist(stub[0]!, stub[1]!) - 0.5)) ok = false;
      if (ok && o.stubOk !== undefined && !o.stubOk(stub)) { ok = false; o.debug?.("demand bridge: stub through lots refused", { len: Math.round(dist(stub[0]!, stub[1]!)) }); }
    }
    if (!ok) continue;
    if (hits[0]!.e.id === hits[1]!.e.id && dist(hits[0]!.pt, hits[1]!.pt) < 1) continue;
    const nodes: number[] = [];
    for (let k = 0; k < 2; k++) {
      // Recompute after the first split (edge ids may have changed).
      const h = k === 0 ? hits[0]! : g.nearestEdge(ends[1], STUB_MAX_M, acc(1));
      if (h === null) return false;
      const host = g.split(h.e.id, h.s, "junction");
      const bn = g.node(ends[k]!); // typed by addCrossingEdge on success, so an abandoned attempt leaves no stray landing
      // The stub runs from the junction as split (up to 0.5 m from the hit point, which the check above
      // allows for): it must not cross a street there either (ring-city s10, Step 23m).
      if (g.firstCrossing([g.nodes[host]!.at, ends[k]!]) !== null) return false;
      if (g.edge(host, bn, [g.nodes[host]!.at, ends[k]!], { cls: "street", role: "crossing", depth: 1 }) === null && dist(g.nodes[host]!.at, ends[k]!) > 0.5) return false;
      nodes.push(bn);
    }
    void o;
    return commitBridge(g, nodes[0]!, nodes[1]!, { river, s: cs.s }, ch, d.kind, o.population);
  }
  return false;
}

/**
 * Navigation (§6.4): on a river with a quay, no bridge lies downstream of the port head (the quay's
 * upstream end); such bridges fall back to a ford or ferry (reason `navigation`). The lowest bridge
 * above the head is tagged drawSpan=1. Returns the number of crossings demoted.
 */
export function applyNavigation(g: StreetGraph, site: Site, population: number, debug?: (msg: string, fields: Record<string, unknown>) => void): number {
  let demoted = 0;
  const quays = g.live().filter((e) => e.role === "quay");
  if (quays.length === 0) return 0;
  for (const river of site.water.bodies) {
    if (river.type !== "river" || river.centreline === undefined) continue;
    const cl = river.centreline as Vec[];
    const reach = (river.widthM ?? 30) / 2 + 60;
    let head = Infinity;
    for (const q of quays) for (const pt of q.path) {
      const c = closestOnPolyline(pt, cl);
      if (c.d <= reach) head = Math.min(head, c.s);
    }
    if (head === Infinity) continue;
    let lowest: GEdge | null = null;
    for (const e of g.live()) {
      if (e.crossing?.type !== "bridge" || e.crossing.over !== river.id || e.tags?.["s"] === undefined || e.tags["minor"] !== undefined) continue;
      const s = Number(e.tags["s"]);
      if (s > head) {
        const w = Number(e.tags["w"] ?? 30);
        const fb = fallbackChoice(river, w, { population, capital: false, trunk: false }, waterClass(w), 0, "navigation");
        e.crossing = { type: fb.kind, over: river.id };
        const t = e.tags;
        delete t["material"];
        if (fb.pontoon) t["pontoon"] = "1"; else delete t["pontoon"];
        for (const n of [e.a, e.b]) g.nodes[n]!.type = fb.kind === "bridge" ? "bridgeHead" : "landing";
        debug?.("demand fell back", { demand: t["demand"] ?? "minor", over: river.id, s, reason: "navigation", type: fb.kind });
        demoted++;
      } else if (lowest === null || s > Number(lowest.tags!["s"])) lowest = e;
    }
    if (lowest !== null) lowest.tags!["drawSpan"] = "1";
  }
  return demoted;
}
