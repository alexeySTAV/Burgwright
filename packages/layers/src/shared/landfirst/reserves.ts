// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
// Promoted from spike M2/land-first (landfirst2.ts steps 2 and 4a).
//
// Land-first reserves (M2 §6.5.1 step 7, Amendment 20, Step 28d):
//  - market back lane: the plaza's hull offset by one market-row depth, kept where it runs on town land; the plots
//    between plaza and lane front the plaza (plots.ts). Laid before the block split (split.ts `lanes`).
//  - churchyards: one piece each, a whole small block or an octagon cut from a block on its street side, so never
//    across the outline; a rest piece left without frontage joins the churchyard, or the block is refused.
//  - parks: whole small blocks of PARK_AREA_M2, PARK_GAP_M apart, up to PARK_SHARE of the footprint.
// There are no garden belts (Amendment 23): a plot's back is its own garden tail (plots.ts partition).
import { streamFor } from "@burgwright/core";
import { areaCentroid, distPointSegment, pointInPolygon, polygonArea } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { cos, sin } from "@burgwright/core/math";
import { difference, intersectConvex, union } from "../../geom2/boolean.ts";
import { rdp } from "../../geom2/simplify.ts";
import { sausage } from "../../geom2/buffer.ts";
import { closestOnPolyline, convexHull, dot, norm, obb, slice, sub } from "../../geom2/util.ts";
import {
  CATHEDRAL_POPULATION, CHURCHYARD_R_M, ESPLANADE_MAX_M, CHURCHYARD_WHOLE_BLOCK, LF_WIDTH, MARKET_ROW_M, PARISH_POPULATION, PARK_AREA_M2,
  PARK_GAP_M, PARK_MAX_HALF_W_M, PARK_MIN_MARKET_M, PARK_PER_M2, PARK_SHARE, STRIP_FRONT_MIN_M, STRIP_MERGE_M, STRIP_MIN_M,
} from "../../tuning.ts";
import type { Footprint } from "./footprint.ts";
import { SegGrid, buildGraph, stripThickness } from "./split.ts";
import type { Block, SplitResult, SplitStreet } from "./split.ts";

const dst = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
/** A castle ring lane is added only for a citadel with no street within this many metres (or a central one). */
const CASTLE_LANE_STREET_M = 20;
/** A citadel is central when its centre lies within this share of the footprint's equivalent radius of the plaza. */
const CASTLE_CENTRAL_R = 0.35;
const plLen = (pl: readonly Vec[]): number => { let s = 0; for (let i = 1; i < pl.length; i++) s += dst(pl[i - 1]!, pl[i]!); return s; };

function distToPolys(p: Vec, polys: readonly Polygon[]): number {
  let d = Infinity;
  for (const q of polys) for (const r of [q.outer, ...(q.holes ?? [])]) for (let i = 0; i < r.length; i++) d = Math.min(d, distPointSegment(p, r[i]!, r[(i + 1) % r.length]!));
  return d;
}

/** Convex ring offset outward by d (mitred, miters capped at 2d). Input CCW or CW. */
function offsetConvex(ring: readonly Vec[], d: number): Vec[] {
  let r = [...ring];
  let a2 = 0;
  for (let i = 0; i < r.length; i++) { const p = r[i]!, q = r[(i + 1) % r.length]!; a2 += p[0] * q[1] - q[0] * p[1]; }
  if (a2 < 0) r = r.reverse();
  const n = r.length, out: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = r[(i - 1 + n) % n]!, p1 = r[i]!, p2 = r[(i + 1) % n]!;
    const e0 = norm(sub(p1, p0)), e1 = norm(sub(p2, p1));
    const n0: Vec = [e0[1], -e0[0]], n1: Vec = [e1[1], -e1[0]];
    const b = norm([n0[0] + n1[0], n0[1] + n1[1]]);
    const k = Math.min(2, 1 / Math.max(0.5, dot(b, n0)));
    out.push([p1[0] + b[0] * d * k, p1[1] + b[1] * d * k]);
  }
  return out;
}

/**
 * The market back lane (§6.5.1 step 7): runs of the plaza hull offset by MARKET_ROW_M + half a lane, kept where they
 * lie inside the footprint (≥ 6 m from its edge) and outside the citadel. Runs under 30 m are dropped.
 */
export function backLane(fp: Footprint, plaza: Polygon, citadel: Polygon | null): Vec[][] {
  const ring = offsetConvex(convexHull(plaza.outer), MARKET_ROW_M + LF_WIDTH.lane / 2);
  const pts: Vec[] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!, n = Math.max(1, Math.ceil(dst(a, b) / 3));
    for (let t = 0; t < n; t++) pts.push([a[0] + ((b[0] - a[0]) * t) / n, a[1] + ((b[1] - a[1]) * t) / n]);
  }
  const ok = pts.map((p) => fp.polygon.some((q) => pointInPolygon(p, q)) && distToPolys(p, fp.polygon) >= 6 && !(citadel !== null && (pointInPolygon(p, citadel) || distToPolys(p, [citadel]) < 6)));
  const runs: Vec[][] = [];
  if (ok.every((x) => x)) runs.push([...pts, pts[0]!]);
  else {
    const st0 = ok.findIndex((x) => !x);
    let cur: Vec[] = [];
    for (let q = 1; q <= pts.length; q++) {
      const i = (st0 + q) % pts.length;
      if (ok[i]) cur.push(pts[i]!);
      else { if (cur.length > 0) runs.push(cur); cur = []; }
    }
    if (cur.length > 0) runs.push(cur);
  }
  return runs.filter((r) => plLen(r) >= 30).map((r) => rdp(r, 0.5));
}

/**
 * The castle ring lane (Step 28n, INV-T2): a lane round the citadel (its esplanade reserve plus half a lane and 0.5 m), kept
 * where it lies inside the footprint (≥ 6 m from its edge), STRIP_MIN_M + half a lane clear of the plaza (strip floor,
 * Amendment 27; was 8 m + a lane) and clear of `avoid` (water).
 * Without it a central castle can sit in one frontless block, walled by yards (walled-town s14: 39 % reached).
 */
export function castleLane(fp: Footprint, plaza: Polygon, citadel: Polygon | null, avoid: readonly Polygon[], streets: readonly (readonly Vec[])[] = [], esplanadeM = ESPLANADE_MAX_M): Vec[][] {
  if (citadel === null) return [];
  // Step 28p: only where needed (a lane moves the random stream of seeds that do not need it): a central citadel, or one with no street within CASTLE_LANE_STREET_M.
  const cc = areaCentroid(citadel), pc = areaCentroid(plaza);
  const fpR = Math.sqrt(fp.polygon.reduce((t, q) => t + polygonArea(q), 0) / Math.PI);
  const central = dst(cc, pc) < CASTLE_CENTRAL_R * fpR;
  const near = streets.some((st) => { for (let i = 1; i < st.length; i++) for (const q of citadel.outer) if (distPointSegment(q, st[i - 1]!, st[i]!) <= CASTLE_LANE_STREET_M) return true; return false; });
  if (!central && near) return [];
  const ring = offsetConvex(convexHull(citadel.outer), esplanadeM + LF_WIDTH.lane / 2 + 0.5);
  const pts: Vec[] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!, n = Math.max(1, Math.ceil(dst(a, b) / 3));
    for (let t = 0; t < n; t++) pts.push([a[0] + ((b[0] - a[0]) * t) / n, a[1] + ((b[1] - a[1]) * t) / n]);
  }
  const ok = pts.map((p) => fp.polygon.some((q) => pointInPolygon(p, q)) && distToPolys(p, fp.polygon) >= 6 && distToPolys(p, [plaza]) >= STRIP_MIN_M + LF_WIDTH.lane / 2 && (avoid.length === 0 || distToPolys(p, avoid) >= 3));
  const runs: Vec[][] = [];
  if (ok.every((x) => x)) runs.push([...pts, pts[0]!]);
  else {
    const st0 = ok.findIndex((x) => !x);
    let cur: Vec[] = [];
    for (let q = 1; q <= pts.length; q++) {
      const i = (st0 + q) % pts.length;
      if (ok[i]) cur.push(pts[i]!);
      else { if (cur.length > 0) runs.push(cur); cur = []; }
    }
    if (cur.length > 0) runs.push(cur);
  }
  return runs.filter((r) => plLen(r) >= 30).map((r) => rdp(r, 0.5));
}

export type ReserveKind = "plots" | "church" | "park";

export interface ResBlock extends Block {
  kind: ReserveKind;
  /** Churchyard: church or cathedral. */
  church?: "church" | "cathedral";
  /** Touches the plaza edge (market-row block). */
  marketRow: boolean;
  /** A main/plaza-front strip thinner than STRIP_MIN_M: one row of plots, from the main to the street behind
   *  (§6.5.1 step 7 Thin strips, Amendment 27). */
  oneRow?: boolean;
}

export interface ReservesInput {
  split: SplitResult;
  fp: Footprint;
  market: Vec;
  population: number;
  /** Stream [seed, layer, "reserves"]. */
  seed: string;
  layer: string;
}

export interface Reserves {
  blocks: ResBlock[];
  stats: { churchyards: number; churchWhole: number; churchOctagon: number; churchRefused: number; parks: number; parkM2: number; thinMerged: number; thinKept: number; oneRow: number };
}

/** Churchyards and parks on the split's blocks (§6.5.1 step 7). Blocks are returned sorted by id. */
export function placeReserves(inp: ReservesInput): Reserves {
  const { split, fp, market, population: P } = inp;
  const rng = streamFor(inp.seed, inp.layer, "reserves");
  const sg = new SegGrid(split.streets);
  split.streets.forEach((_, i) => sg.add(i));
  const frontOf = (a: Vec, b: Vec): number => { const nb = sg.nearest([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 1.6); return nb === null ? -1 : nb.si; };
  const onMain = (a: Vec, b: Vec): boolean => { const si = frontOf(a, b); return si >= 0 && (split.streets[si]!.role === "main" || split.streets[si]!.role === "plaza"); };
  const hasFront = (p: Polygon): boolean => p.outer.some((a, i) => { const b = p.outer[(i + 1) % p.outer.length]!; return dst(a, b) > 2 && frontOf(a, b) >= 0; });
  const touchesPlaza = (p: Polygon): boolean => p.outer.some((a, i) => { const b = p.outer[(i + 1) % p.outer.length]!; const si = frontOf(a, b); return si >= 0 && split.streets[si]!.role === "plaza"; });
  const blocks: ResBlock[] = split.blocks.map((b) => ({ ...b, kind: "plots", marketRow: touchesPlaza(b.polygon) }));
  const stats = { churchyards: 0, churchWhole: 0, churchOctagon: 0, churchRefused: 0, parks: 0, parkM2: 0, thinMerged: 0, thinKept: 0, oneRow: 0 };
  const fpArea = fp.polygon.reduce((t, p) => t + polygonArea(p), 0);

  // Churchyards: the main church (cathedral from CATHEDRAL_POPULATION) nearest the market, then parishes spread out.
  const types: ("church" | "cathedral")[] = [P >= CATHEDRAL_POPULATION ? "cathedral" : "church"];
  for (let k = 0; k < Math.max(0, Math.floor(P / PARISH_POPULATION) - 1); k++) types.push("church");
  const placed: Vec[] = [];
  for (const type of types) {
    const r = CHURCHYARD_R_M[type], want = Math.PI * r * r;
    const cands = blocks.map((b, i) => ({ b, i, c: areaCentroid(b.polygon), A: polygonArea(b.polygon) }))
      .filter((x) => x.b.kind === "plots" && !x.b.marketRow && x.A >= 0.6 * want && fp.polygon.some((q) => pointInPolygon(x.c, q)));
    const score = (x: { c: Vec }): number => placed.length === 0 ? -dst(x.c, market) : Math.min(...placed.map((p) => dst(p, x.c))) - 0.3 * dst(x.c, market);
    cands.sort((x, y) => score(y) - score(x) || (x.b.id < y.b.id ? -1 : 1));
    let done = false;
    for (const x of cands.slice(0, 8)) {
      const B = x.b.polygon;
      if (x.A <= CHURCHYARD_WHOLE_BLOCK * want && (B.holes ?? []).length === 0) {
        x.b.kind = "church"; x.b.church = type; placed.push(x.c); stats.churchWhole++; done = true; break;
      }
      // Octagon on the block's street side, nearest the centroid.
      let bp: Vec | null = null, bd = Infinity;
      for (let i = 0; i < B.outer.length; i++) {
        const a = B.outer[i]!, b = B.outer[(i + 1) % B.outer.length]!;
        if (dst(a, b) < 6 || frontOf(a, b) < 0) continue;
        const d = distPointSegment(x.c, a, b);
        if (d < bd) { bd = d; const e = sub(b, a), l2 = dot(e, e), t = l2 === 0 ? 0 : Math.max(0, Math.min(1, dot(sub(x.c, a), e) / l2)); bp = [a[0] + e[0] * t, a[1] + e[1] * t]; }
      }
      if (bp === null) continue;
      const inward = norm(sub(x.c, bp));
      const c: Vec = [bp[0] + inward[0] * r * 0.8, bp[1] + inward[1] * r * 0.8];
      const oct: Vec[] = [];
      for (let k = 0; k < 8; k++) oct.push([c[0] + 1.1 * r * cos((k * Math.PI) / 4 + Math.PI / 8), c[1] + 1.1 * r * sin((k * Math.PI) / 4 + Math.PI / 8)]);
      let cy = intersectConvex(B, oct).sort((p, q) => polygonArea(q) - polygonArea(p))[0];
      if (cy === undefined || (cy.holes ?? []).length > 0 || polygonArea(cy) < 0.4 * want) continue;
      const rest = difference(B, cy).filter((p) => polygonArea(p) > 0.5);
      if (Math.abs(rest.reduce((t, p) => t + polygonArea(p), 0) + polygonArea(cy) - x.A) > 2) { stats.churchRefused++; continue; }
      // Rest pieces without frontage (or tiny) join the churchyard; the churchyard must stay one piece without holes.
      const keep: Polygon[] = [];
      let ok = true;
      for (const p of rest) {
        if (polygonArea(p) > 40 && hasFront(p)) { keep.push(p); continue; }
        const u = union(cy, p);
        if (u.length !== 1 || (u[0]!.holes ?? []).length > 0) { ok = false; break; }
        cy = u[0]!;
      }
      if (!ok || keep.length === 0) { stats.churchRefused++; continue; }
      // Strip floor (§6.5.1 step 5b, Amendment 27): a rest piece fronting a main or the plaza keeps STRIP_MIN_M (or the
      // block's own thickness); otherwise the churchyard moves on along its candidates.
      const tB = stripThickness(B, onMain).t;
      if (keep.some((p) => { const s = stripThickness(p, onMain); return s.len >= STRIP_FRONT_MIN_M && s.t < STRIP_MIN_M && s.t < 0.9 * tB; })) { stats.churchRefused++; continue; }
      const id = x.b.id;
      blocks.splice(x.i, 1,
        { id: `${id}.cy`, polygon: cy, g: x.b.g, maxAreaM2: x.b.maxAreaM2, depth: x.b.depth + 1, kind: "church", church: type, marketRow: false },
        ...keep.map((p, k) => ({ id: `${id}.r${k}`, polygon: p, g: x.b.g, maxAreaM2: x.b.maxAreaM2, depth: x.b.depth + 1, kind: "plots" as ReserveKind, marketRow: touchesPlaza(p) })));
      placed.push(areaCentroid(cy));
      stats.churchOctagon++; done = true; break;
    }
    if (done) stats.churchyards++;
  }

  // Parks: whole small blocks away from the market, spread out, edge-leaning.
  const info = blocks.map((b) => { const c = areaCentroid(b.polygon); return { c, A: polygonArea(b.polygon), o: obb(b.polygon.outer), pri: rng.float(0, 1) }; });
  const maxParks = Math.max(1, Math.min(6, Math.round(fpArea / PARK_PER_M2) + 1));
  const parkAt: Vec[] = [];
  const order = blocks.map((_, i) => i).sort((a, b) => (info[b]!.pri + 0.5 * blocks[b]!.g) - (info[a]!.pri + 0.5 * blocks[a]!.g) || a - b);
  for (const i of order) {
    if (stats.parks >= maxParks || stats.parkM2 >= PARK_SHARE * fpArea) break;
    const b = blocks[i]!, bi = info[i]!;
    if (b.kind !== "plots" || b.marketRow || (b.polygon.holes ?? []).length > 0 || bi.A < PARK_AREA_M2[0] || bi.A > PARK_AREA_M2[1] || bi.o.halfWid > PARK_MAX_HALF_W_M) continue;
    if (b.g < 0.25 || dst(bi.c, market) < PARK_MIN_MARKET_M || parkAt.some((p) => dst(p, bi.c) < PARK_GAP_M)) continue;
    b.kind = "park"; stats.parkM2 += bi.A; stats.parks++; parkAt.push(bi.c);
  }
  blocks.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  thinStrips(split, blocks, stats);
  return { blocks, stats };
}

/** Roles of a lesser street a thin strip may be merged across (never a main, spine, approach, quay, plaza or track). */
const LESSER = new Set(["cut", "through", "back"]);

/** Connected parts of the street graph (tracks excluded). */
function components(streets: readonly SplitStreet[]): number {
  const g = buildGraph(streets.filter((s) => s.role !== "track"));
  const up = new Map<string, string>();
  const find = (x: string): string => { let r = x; while (up.has(r) && up.get(r) !== r) r = up.get(r)!; up.set(x, r); return r; };
  for (const n of g.nodes) up.set(n.id, n.id);
  for (const e of g.edges) { const a = find(e.from), b = find(e.to); if (a !== b) up.set(a < b ? b : a, a < b ? a : b); }
  return new Set(g.nodes.map((n) => find(n.id))).size;
}

/**
 * Thin strips (§6.5.1 step 7, Amendment 27): a plots block fronting a main or the plaza (≥ STRIP_FRONT_MIN_M) whose strip
 * thickness is under STRIP_MERGE_M is merged with the blocks across its lesser back street (the street most of its
 * strip rays end on): that street is removed between the junctions round the strip and its carriageway joins the
 * block. Refused (the strip is kept, counted in `thinKept`) when the back is no lesser street, another street ends on
 * the removed stretch, a reserve lies across, the union is not one piece, or the removal would disconnect the street
 * graph (DECISIONS 32b: no path passage). Blocks still under STRIP_MIN_M afterwards take one row (`oneRow`).
 * Mutates `split` (streets, nodes, edges) and `blocks` (sorted by id).
 */
function thinStrips(split: SplitResult, blocks: ResBlock[], stats: Reserves["stats"]): void {
  const tried = new Set<string>();
  for (let guard = 0; guard < 200; guard++) {
    const streets = split.streets;
    const sg = new SegGrid(streets);
    streets.forEach((_, i) => sg.add(i));
    const near = (a: Vec, b: Vec): number => { const nb = sg.nearest([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 1.6); return nb === null ? -1 : nb.si; };
    const onMain = (a: Vec, b: Vec): boolean => { const si = near(a, b); return si >= 0 && (streets[si]!.role === "main" || streets[si]!.role === "plaza"); };
    let B: ResBlock | undefined, hits = new Map<number, number>();
    for (const b of blocks) {
      if (b.kind !== "plots" || tried.has(b.id)) continue;
      const h = new Map<number, number>(), s = stripThickness(b.polygon, onMain, h);
      if (s.len >= STRIP_FRONT_MIN_M && s.t < STRIP_MERGE_M) { B = b; hits = h; break; }
    }
    if (B === undefined) break;
    tried.add(B.id);
    if (!mergeOne(split, blocks, B, hits, near)) stats.thinKept++;
    else { stats.thinMerged++; tried.delete(B.id); }
  }
  // One row (Amendment 27): a main/plaza-front block still under STRIP_MIN_M.
  const sg = new SegGrid(split.streets);
  split.streets.forEach((_, i) => sg.add(i));
  const onMain = (a: Vec, b: Vec): boolean => { const nb = sg.nearest([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 1.6); return nb !== null && (split.streets[nb.si]!.role === "main" || split.streets[nb.si]!.role === "plaza"); };
  for (const b of blocks) {
    if (b.kind !== "plots") continue;
    const s = stripThickness(b.polygon, onMain);
    if (s.len >= STRIP_FRONT_MIN_M && s.t < STRIP_MIN_M) { b.oneRow = true; stats.oneRow++; }
  }
}

function mergeOne(split: SplitResult, blocks: ResBlock[], B: ResBlock, hits: Map<number, number>, near: (a: Vec, b: Vec) => number): boolean {
  const streets = split.streets, o = B.polygon.outer;
  // The back street: the street most strip-ray length ends on. A wedge whose rays end on another main or the plaza is
  // merged across the lesser street that closes it instead (its longest lesser side, then the next).
  const w = new Map<number, number>();
  for (const [m, l] of hits) { const si = m < 0 ? -1 : near(o[m]!, o[(m + 1) % o.length]!); w.set(si, (w.get(si) ?? 0) + l); }
  let back = -1, bw = 0;
  for (const [k, l] of [...w.entries()].sort((x, y) => x[0] - y[0])) if (l > bw) { bw = l; back = k; }
  if (back >= 0 && LESSER.has(streets[back]!.role)) return mergeAcross(split, blocks, B, back, near);
  if (back >= 0 && streets[back]!.role !== "main" && streets[back]!.role !== "plaza") return false;
  const side = new Map<number, number>();
  for (let i = 0; i < o.length; i++) { const a = o[i]!, b = o[(i + 1) % o.length]!, si = near(a, b); if (si >= 0 && LESSER.has(streets[si]!.role)) side.set(si, (side.get(si) ?? 0) + dst(a, b)); }
  for (const [si] of [...side.entries()].sort((x, y) => y[1] - x[1] || x[0] - y[0])) if (mergeAcross(split, blocks, B, si, near)) return true;
  return false;
}

function mergeAcross(split: SplitResult, blocks: ResBlock[], B: ResBlock, si: number, near: (a: Vec, b: Vec) => number): boolean {
  const streets = split.streets, o = B.polygon.outer;
  const st = streets[si]!;
  let pl = st.pl;
  const L = plLen(pl);
  // A closed ring (the back lane round the plaza): start it at the middle of its longest stretch away from B, so the
  // stretch along B does not straddle the seam (Step 32b2).
  if (dst(pl[0]!, pl[pl.length - 1]!) < 0.5) {
    const ss: number[] = [];
    for (let i = 0; i < o.length; i++) {
      const a = o[i]!, b = o[(i + 1) % o.length]!;
      if (dst(a, b) < 0.5 || near(a, b) !== si) continue;
      ss.push(closestOnPolyline(a, pl).s, closestOnPolyline(b, pl).s);
    }
    if (ss.length < 2) return false;
    ss.sort((x, y) => x - y);
    let gi = ss.length - 1, gap = ss[0]! + L - ss[ss.length - 1]!;
    for (let i = 0; i + 1 < ss.length; i++) if (ss[i + 1]! - ss[i]! > gap) { gap = ss[i + 1]! - ss[i]!; gi = i; }
    const mid = (ss[gi]! + gap / 2) % L;
    let k = 0, kd = Infinity, acc = 0;
    for (let i = 0; i < pl.length - 1; i++) { const d = Math.abs(acc - mid); if (d < kd) { kd = d; k = i; } acc += dst(pl[i]!, pl[i + 1]!); }
    if (k > 0) pl = [...pl.slice(k), ...pl.slice(1, k + 1)];
  }
  // The stretch of the back street along B, widened to the junctions round it.
  let s0 = Infinity, s1 = -Infinity;
  for (let i = 0; i < o.length; i++) {
    const a = o[i]!, b = o[(i + 1) % o.length]!;
    if (dst(a, b) < 0.5 || near(a, b) !== si) continue;
    for (const p of [a, b]) { const s = closestOnPolyline(p, pl).s; s0 = Math.min(s0, s); s1 = Math.max(s1, s); }
  }
  if (!(s1 > s0) || s1 - s0 > 0.6 * L) return false;
  const tS = [0, L, ...st.ts.map((t) => closestOnPolyline(t, pl).s)].sort((x, y) => x - y);
  const sLo = Math.max(...tS.filter((s) => s <= s0 + 2)), sHi = Math.min(...tS.filter((s) => s >= s1 - 2));
  if (!isFinite(sLo) || !isFinite(sHi) || sHi - sLo < 4) return false;
  if (tS.some((s) => s > sLo + 0.5 && s < sHi - 0.5)) return false;
  const mid = slice(pl, sLo, sHi);
  // The blocks across: plots blocks (not B) with an edge on the removed stretch.
  const across: ResBlock[] = [];
  for (const b of blocks) {
    if (b === B) continue;
    const r = b.polygon.outer;
    const on = r.some((a, i) => { const c = r[(i + 1) % r.length]!; return dst(a, c) > 0.5 && closestOnPolyline([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], mid).d <= st.widthM / 2 + 1.6; });
    if (!on) continue;
    if (b.kind !== "plots") return false;
    across.push(b);
  }
  if (across.length === 0) return false;
  // The street without the stretch: the two remaining pieces, T points shared out.
  const ts0 = st.ts.filter((t) => closestOnPolyline(t, pl).s <= sLo + 0.5), ts1 = st.ts.filter((t) => closestOnPolyline(t, pl).s >= sHi - 0.5);
  const rest: SplitStreet[] = [];
  if (sLo > 0.5) rest.push({ ...st, pl: slice(pl, 0, sLo), ts: ts0 });
  if (L - sHi > 0.5) rest.push({ ...st, pl: slice(pl, sHi, L), ts: ts1 });
  const next = [...streets.slice(0, si), ...rest, ...streets.slice(si + 1)];
  if (components(next) > components(streets)) return false;
  // The carriageway of the stretch, less every other street's carriageway.
  const others = next.filter((x) => x.role !== "track" && x.widthM > 0).flatMap((x) => sausage(x.pl, x.widthM / 2));
  const R = difference(sausage(mid, st.widthM / 2 + 0.3), ...others);
  const u = union(B.polygon, ...across.map((b) => b.polygon), ...R).filter((p) => polygonArea(p) > 1);
  if (u.length !== 1) return false;
  // Commit.
  streets.splice(0, streets.length, ...next);
  const g = buildGraph(streets);
  split.nodes = g.nodes; split.edges = g.edges;
  const gone = new Set(across);
  const merged: ResBlock = { ...B, polygon: u[0]!, marketRow: B.marketRow || across.some((b) => b.marketRow) };
  const keep = blocks.filter((b) => !gone.has(b)).map((b) => (b === B ? merged : b));
  blocks.splice(0, blocks.length, ...keep);
  return true;
}
