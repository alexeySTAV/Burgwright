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
import { convexHull, dot, norm, obb, sub } from "../../geom2/util.ts";
import {
  CATHEDRAL_POPULATION, CHURCHYARD_R_M, CHURCHYARD_WHOLE_BLOCK, LF_WIDTH, MARKET_ROW_M, PARISH_POPULATION, PARK_AREA_M2,
  PARK_GAP_M, PARK_MAX_HALF_W_M, PARK_MIN_MARKET_M, PARK_PER_M2, PARK_SHARE,
} from "../../tuning.ts";
import type { Footprint } from "./footprint.ts";
import { SegGrid } from "./split.ts";
import type { Block, SplitResult } from "./split.ts";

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
 * The castle ring lane (Step 28n, INV-T2): a lane round the citadel (its 4 m reserve plus half a lane and 0.5 m), kept
 * where it lies inside the footprint (≥ 6 m from its edge), clear of the plaza (8 m + a lane) and of `avoid` (water).
 * Without it a central castle can sit in one frontless block, walled by yards (walled-town s14: 39 % reached).
 */
export function castleLane(fp: Footprint, plaza: Polygon, citadel: Polygon | null, avoid: readonly Polygon[], streets: readonly (readonly Vec[])[] = []): Vec[][] {
  if (citadel === null) return [];
  // Step 28p: only where needed (a lane moves the random stream of seeds that do not need it): a central citadel, or one with no street within CASTLE_LANE_STREET_M.
  const cc = areaCentroid(citadel), pc = areaCentroid(plaza);
  const fpR = Math.sqrt(fp.polygon.reduce((t, q) => t + polygonArea(q), 0) / Math.PI);
  const central = dst(cc, pc) < CASTLE_CENTRAL_R * fpR;
  const near = streets.some((st) => { for (let i = 1; i < st.length; i++) for (const q of citadel.outer) if (distPointSegment(q, st[i - 1]!, st[i]!) <= CASTLE_LANE_STREET_M) return true; return false; });
  if (!central && near) return [];
  const ring = offsetConvex(convexHull(citadel.outer), 4 + LF_WIDTH.lane / 2 + 0.5);
  const pts: Vec[] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!, n = Math.max(1, Math.ceil(dst(a, b) / 3));
    for (let t = 0; t < n; t++) pts.push([a[0] + ((b[0] - a[0]) * t) / n, a[1] + ((b[1] - a[1]) * t) / n]);
  }
  const ok = pts.map((p) => fp.polygon.some((q) => pointInPolygon(p, q)) && distToPolys(p, fp.polygon) >= 6 && distToPolys(p, [plaza]) >= 8 + LF_WIDTH.lane && (avoid.length === 0 || distToPolys(p, avoid) >= 3));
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
  stats: { churchyards: number; churchWhole: number; churchOctagon: number; churchRefused: number; parks: number; parkM2: number };
}

/** Churchyards and parks on the split's blocks (§6.5.1 step 7). Blocks are returned sorted by id. */
export function placeReserves(inp: ReservesInput): Reserves {
  const { split, fp, market, population: P } = inp;
  const rng = streamFor(inp.seed, inp.layer, "reserves");
  const sg = new SegGrid(split.streets);
  split.streets.forEach((_, i) => sg.add(i));
  const frontOf = (a: Vec, b: Vec): number => { const nb = sg.nearest([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 1.6); return nb === null ? -1 : nb.si; };
  const hasFront = (p: Polygon): boolean => p.outer.some((a, i) => { const b = p.outer[(i + 1) % p.outer.length]!; return dst(a, b) > 2 && frontOf(a, b) >= 0; });
  const touchesPlaza = (p: Polygon): boolean => p.outer.some((a, i) => { const b = p.outer[(i + 1) % p.outer.length]!; const si = frontOf(a, b); return si >= 0 && split.streets[si]!.role === "plaza"; });
  const blocks: ResBlock[] = split.blocks.map((b) => ({ ...b, kind: "plots", marketRow: touchesPlaza(b.polygon) }));
  const stats = { churchyards: 0, churchWhole: 0, churchOctagon: 0, churchRefused: 0, parks: 0, parkM2: 0 };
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
  return { blocks, stats };
}
