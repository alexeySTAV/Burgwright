// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:vanegas2012; ref:conzen1960
// Plot series and burgage widths from Conzen; strips, mid-line ownership and corners from the repo's own spike
// spikes/M2/buildings (it3). The code is written fresh here; the rules are §6.5.1 step 8 (Amendment 23).
//
// Land-first plots (M2 §6.5.1 steps 7–9):
//  - series strip plots (Step 29b): each block's street frontage is cut into series (one street side, ended at bends
//    over FRONTAGE_TURN_DEG); each series draws a module and cuts plots of module × Conzen fraction (6–10 m); a plot is a
//    strip along relaxed street normals; a point belongs to the plot whose street line is nearer (bisector at corners,
//    mid-line between opposite series); shallow corner wedges merge into corner plots (V apices one plot); land no strip
//    reaches is split among the plots whose backs touch it; land past the depth cap on a street no series fronts is a
//    croft. Exact: all rings of a block on one vertex table, remainders traced from unmatched edges (no raster).
//  - suburb ribbons: plots along the approach routes just outside the footprint, each arm ≤ RIBBON_ARM_RCORE × R_core.
import { canHostBuilding, streamFor } from "@burgwright/core";
import { areaCentroid, distPointSegment, isSimpleRing, pointInPolygon, polygonArea, polygonsOverlap, qVec } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { acos, atan2, cos, sin } from "@burgwright/core/math";
import { difference, differencePieces, intersection, intersectConvex, union } from "../../geom2/boolean.ts";
import { arcLengths, closestOnPolyline, convexHull, dot, norm, obb, perp, pointAt, sub } from "../../geom2/util.ts";
import {
  CORNER_MAX_FRONT_M, CORNER_SHALLOW_M, CROFT_MIN_W_M, FRONTAGE_TURN_DEG, FOOTPRINT_MAX_SLOPE, PLOT_DEPTH_MAX_M, DEPTH_AIM_M, MARKET_CORNER_M, MARKET_SHALLOW_M, MARKET_APEX_M2, THROUGH_DEPTH_FACTOR, PLOT_FAN_MAX_DEG,
  RANK1_QUAY_M, RANK1_RCORE, RANK1_SHARE, RANK4_G, RANK4_SHARE, RICH_SLOT_PCT, W_COURTYARD_PCT, RIBBON_ARM_RCORE, ribbonRange, SERIES_FRACTIONS, SERIES_W_M, PLOT_W_CLAMP_M, PLOT_W_FORMAL_MIN_M, TYPE_FRONT_M,
  SIDE_RELAX_DEG, STRIP_NARROW, V_APEX_DEG, INFORMAL_W_M, SHANTY_PATH_W_M, COURTYARD_PLOT_MIN_M2, COURTYARD_W_MAX_M, INN_W_M, MERCHANT_W_M, SMITHY_GATE_M,
} from "../../tuning.ts";
import { INF, edt2, fillPolys } from "../outline.ts";
import type { Grid } from "../outline.ts";
import type { Site } from "../site.ts";
import type { LandValueField } from "../landvalue/index.ts";
import type { StreetEdge } from "@burgwright/core";
import { drawHousehold, drawWharf } from "../households.ts";
import { cellAt } from "./footprint.ts";
import type { Footprint } from "./footprint.ts";
import type { ResBlock } from "./reserves.ts";
import { SegGrid } from "./split.ts";
import type { SplitStreet } from "./split.ts";

export type PlotKind = "plot" | "yard" | "churchyard" | "park";

export interface Plot {
  id: string;
  /** Block id; null for ribbon plots (outside the footprint). */
  block: string | null;
  polygon: Polygon;
  kind: PlotKind;
  /** Yard tagged garden=1 (an unbuildable garden, or land the series partition could give no plot): a green. */
  garden: boolean;
  /** A garden that is a lot no sound footprint fits and no same-block neighbour could take (§6.6): exempt from the belt rule. */
  unbuildable?: boolean;
  /** Fronts the plaza (market row). */
  marketRow: boolean;
  /** Ribbon plot along an approach route (suburb zone). */
  ribbon: boolean;
  /** Frontage street index into the split's streets (-1: none, or the route for ribbons). */
  frontSi: number;
  /** Frontage frame: side start a, direction u along the frontage, inward normal nn; width along u. */
  front: { a: Vec; u: Vec; nn: Vec } | null;
  widthM: number;
  /** Frontage (m): boundary within 1.2 m of its frontage street's kerb (FR-21's measure); ribbons: widthM. */
  frontM: number;
  /** Frontage side index within its block (garden belts are joined per side). */
  side: number;
  g: number;
  church?: "church" | "cathedral";
  /** Strip plots: the frontage run the plot was cut on (§6.5.5): run id within the block, x range (m) along front.u
   *  from front.a. Adjacent strips of one run share their x bound exactly, so the wealth re-plot can re-cut the run. */
  chord?: { run: number; x0: number; x1: number };
  /** Street rank of the frontage (§6.5.1 step 8): 1 plaza/main near the market … 4 edge, lanes outside, ribbons. */
  rank?: number;
  /** Wealth of the plot's first slot (§6.5.5, from the land-value field): quantised to 0.01. */
  wealth?: number;
  /** Corner plot: the second frontage's street index and a point on it (§6.5.1 step 8, `corner=` tag). */
  corner?: number;
  cornerAt?: Vec;
  /** Corner plot at a V apex (sides converging past V_APEX_DEG). */
  vApex?: boolean;
  /** Through plot (§6.5.1 step 8 Waterfront): runs from its street to the quay; a point on the quay it reaches. */
  backAt?: Vec;
  /** Croft: land past the depth cap fronting a street no series fronts (rank 4). */
  croft?: boolean;
  /** A series of 10–12 m cut as one plot. */
  relaxed?: boolean;
  /** A shallow plot merged with a neighbour of its own series (no second frontage). */
  residual?: boolean;
  /** Largest angle (°) between the side lines of the strips the plot was cut from. */
  fanDeg?: number;
  /** Household type drawn for the plot's slot (§6.5.5). */
  household?: string;
  /** A merchant house on a plot of at least COURTYARD_PLOT_MIN_M2 (courtyard house, §6.6): never a civic site. */
  courtyard?: boolean;
  /** Shanty plot (§6.5.1 step 8): rank 4, 4–6 m wide, no module; `informal=1`. */
  informal?: boolean;
}

const dst = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
const lerp2 = (ab: readonly [number, number], t: number): number => ab[0] + (ab[1] - ab[0]) * Math.max(0, Math.min(1, t));
const mid = (r: readonly number[]): number => (r[0]! + r[1]!) / 2;
type BB = [number, number, number, number];
function bbox(p: Polygon): BB {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const v of p.outer) { x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); }
  return [x0, y0, x1, y1];
}
const bbTouch = (a: BB, b: BB, e: number): boolean => a[0] <= b[2] + e && b[0] <= a[2] + e && a[1] <= b[3] + e && b[1] <= a[3] + e;
/** Area over the area of the minimum-area bounding rectangle. */
export function rectness(p: Polygon): number {
  const o = obb(p.outer);
  const box = 4 * o.halfLen * o.halfWid;
  return box <= 0 ? 0 : polygonArea(p) / box;
}
function ccw(r: readonly Vec[]): Vec[] {
  let a = 0;
  for (let i = 0; i < r.length; i++) { const p = r[i]!, q = r[(i + 1) % r.length]!; a += p[0] * q[1] - q[0] * p[1]; }
  return a >= 0 ? [...r] : [...r].reverse();
}
/** Sutherland–Hodgman: the part of a convex ring where f(p) ≤ 0 (f affine). */
function clipHalf(poly: readonly Vec[], f: (p: Vec) => number): Vec[] {
  const out: Vec[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!, fa = f(a), fb = f(b);
    if (fa <= 0) out.push(a);
    if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
const quadAlong = (a: Vec, u: Vec, nn: Vec, s0: number, s1: number, d0: number, d1: number): Vec[] => [
  [a[0] + u[0] * s0 + nn[0] * d0, a[1] + u[1] * s0 + nn[1] * d0], [a[0] + u[0] * s1 + nn[0] * d0, a[1] + u[1] * s1 + nn[1] * d0],
  [a[0] + u[0] * s1 + nn[0] * d1, a[1] + u[1] * s1 + nn[1] * d1], [a[0] + u[0] * s0 + nn[0] * d1, a[1] + u[1] * s0 + nn[1] * d1],
];

/**
 * Exact clip of a simple ring by the half-plane h ≤ 0 (h affine), into every piece (a non-convex ring can leave
 * several). Points are never re-quantized, so pieces cut from one block share their cut vertices up to float noise
 * (joinExact welds them). Null on a degenerate pairing of the crossings (the caller falls back).
 */
const ON_LINE_M = 1e-7;
function clipHalfPieces(ring: readonly Vec[], h: (p: Vec) => number, d: Vec): Vec[][] | null {
  // Within ON_LINE_M of the line counts as on it (inside): a vertex the line grazes gives no float-noise crossing.
  const n = ring.length, hv = ring.map((p) => { const x = h(p); return Math.abs(x) < ON_LINE_M ? 0 : x; });
  interface Nd { p: Vec; kind: 0 | 1 | 2; mate: number }
  const nodes: Nd[] = [];
  let anyOut = false, anyIn = false;
  for (let i = 0; i < n; i++) {
    const a = ring[i]!, b = ring[(i + 1) % n]!, ha = hv[i]!, hb = hv[(i + 1) % n]!;
    if (ha <= 0) { nodes.push({ p: a, kind: 0, mate: -1 }); anyIn = true; } else anyOut = true;
    if ((ha <= 0) !== (hb <= 0)) {
      const t = ha / (ha - hb);
      nodes.push({ p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], kind: ha <= 0 ? 1 : 2, mate: -1 });
    }
  }
  if (!anyOut) return [[...ring]];
  if (!anyIn || nodes.length < 3) return [];
  const xs = nodes.map((nd, k) => k).filter((k) => nodes[k]!.kind !== 0);
  // At one point on the line (a vertex touching it, a pinch) the exit sorts first: the pair closes a zero-area loop.
  xs.sort((x, y) => dot(nodes[x]!.p, d) - dot(nodes[y]!.p, d) || nodes[x]!.kind - nodes[y]!.kind || x - y);
  if (xs.length % 2 !== 0) return null;
  for (let k = 0; k < xs.length; k += 2) {
    const ex = nodes[xs[k]!]!, en = nodes[xs[k + 1]!]!;
    if (ex.kind !== 1 || en.kind !== 2) return null;
    ex.mate = xs[k + 1]!;
  }
  const used = new Uint8Array(nodes.length), out: Vec[][] = [];
  for (let s0 = 0; s0 < nodes.length; s0++) {
    if (used[s0]) continue;
    const r: Vec[] = [];
    let k = s0, guard = 0;
    while (!used[k]) {
      used[k] = 1; r.push(nodes[k]!.p);
      k = nodes[k]!.kind === 1 ? nodes[k]!.mate : (k + 1) % nodes.length;
      if (++guard > nodes.length + 1) return null;
    }
    if (k !== s0) return null;
    const c = r.filter((v, q) => { const w = r[(q + 1) % r.length]!; return Math.abs(v[0] - w[0]) > ON_LINE_M || Math.abs(v[1] - w[1]) > ON_LINE_M; });
    if (c.length >= 3 && Math.abs(polygonArea({ outer: c })) > 1e-6) out.push(c);
  }
  return out;
}
/** Diagnostics: clips that fell back to the quantized intersectConvex. */
/** Smallest plot (area, and area over its longest extent) that is tagged through to a quay. */
const THROUGH_MIN_AREA_M2 = 150, THROUGH_MIN_SPAN_M = 3.5, THROUGH_REACH_M = 2;
/** Step 31b2i: a through plot is at least this big (a smaller one fits no street range plus a 4 m warehouse) and this compact (area / hull); 40 m2 left 12/14 through plots with a warehouse. */
const THROUGH_HULL_MIN = 0.7, THROUGH_MAX_AREA_M2 = 700;
export const clipStats = { fallback: 0 };
/** subject ∩ convex ring, exact (clipHalfPieces per edge, area-checked), else intersectConvex's quantized result. */
export function clipConvexExact(subject: Polygon, convex: readonly Vec[]): Polygon[] {
  if ((subject.holes ?? []).length > 0) return intersectConvex(subject, convex as Vec[]);
  const cv = ccw(convex);
  let pieces: Vec[][] = [ccw(subject.outer)];
  for (let i = 0; i < cv.length && pieces.length > 0; i++) {
    const a = cv[i]!, b = cv[(i + 1) % cv.length]!, e = sub(b, a);
    if (e[0] === 0 && e[1] === 0) continue;
    const d = norm(e);
    // Signed distance (m) to the edge's line, positive outside.
    const h = (p: Vec): number => -(d[0] * (p[1] - a[1]) - d[1] * (p[0] - a[0]));
    const next: Vec[][] = [];
    for (const r of pieces) {
      const pc = clipHalfPieces(r, h, d), pcOut = clipHalfPieces(r, (p) => -h(p), [-d[0], -d[1]]);
      const ar = polygonArea({ outer: r }), ain = (pc ?? []).reduce((t, x) => t + polygonArea({ outer: x }), 0), aout = (pcOut ?? []).reduce((t, x) => t + polygonArea({ outer: x }), 0);
      if (pc === null || pcOut === null || Math.abs(ain + aout - ar) > 1e-6 * Math.max(1, ar) || pc.some((x) => !isSimpleRing(x))) { clipStats.fallback++; return intersectConvex(subject, convex as Vec[]); }
      next.push(...pc);
    }
    pieces = next;
  }
  return pieces.map((r) => ({ outer: r }));
}
/** Two frontage sides are on one line when their normals agree within ~0.4° and the other's ends lie within SAME_LINE_M of the line. */
const SAME_LINE_COS = 0.99998;
const SAME_LINE_M = 0.15;
/** Welding / vertex-match tolerance of joinExact (m): float noise of the exact cuts (inputs are not quantized). */
const JOIN_TOL = 1e-4;
/** A union narrower than this (m) at a neck would pinch when rounded to the 0.1 m grid: the join is refused. */
const JOIN_NECK_M = 0.25;
/** No two non-adjacent vertices closer than `m`; no vertex within `m` of an edge it is not an end of (away from the edge's ends). */
function clearRing(r: readonly Vec[], m: number): boolean {
  const n = r.length;
  for (let i = 0; i < n; i++) {
    const v = r[i]!;
    for (let k = i + 2; k < n; k++) if ((k + 1) % n !== i && dst(v, r[k]!) < m) return false;
    for (let k = 0; k < n; k++) {
      if (k === i || (k + 1) % n === i) continue;
      const a = r[k]!, b = r[(k + 1) % n]!;
      if (distPointSegment(v, a, b) < m && dst(v, a) >= m && dst(v, b) >= m) return false;
    }
  }
  return true;
}
/** Inserts into r's edges the vertices of o lying within JOIN_TOL of them (off their ends). */
function weldInto(r: readonly Vec[], o: readonly Vec[]): Vec[] {
  const out: Vec[] = [];
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!, b = r[(i + 1) % r.length]!;
    out.push(a);
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    if (l2 < 1e-12) continue;
    const l = Math.sqrt(l2), hits: { t: number; v: Vec }[] = [];
    for (const v of o) {
      const t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / l2;
      if (t * l <= JOIN_TOL || (1 - t) * l <= JOIN_TOL) continue;
      if (Math.abs((v[0] - a[0]) * dy - (v[1] - a[1]) * dx) / l > JOIN_TOL) continue;
      hits.push({ t, v });
    }
    hits.sort((x, y) => x.t - y.t);
    for (const h of hits) out.push(h.v);
  }
  return out;
}
/**
 * Union of two hole-free polygons of one partition that share one contiguous boundary chain, without a boolean
 * operation: the result's ring is A's and B's unshared boundary, vertex for vertex (nothing is re-quantized, so it
 * cannot move into a neighbour). Null when they share no chain, several chains, or the result is not simple.
 */
export function joinExact(pa: Polygon, pb: Polygon): Polygon | null {
  if ((pa.holes ?? []).length > 0 || (pb.holes ?? []).length > 0) return null;
  const A = weldInto(ccw(pa.outer), pb.outer), B = weldInto(ccw(pb.outer), pa.outer);
  const na = A.length, nb = B.length;
  const same = (p: Vec, q: Vec): boolean => Math.abs(p[0] - q[0]) <= JOIN_TOL && Math.abs(p[1] - q[1]) <= JOIN_TOL;
  const idxB = (p: Vec): number => { for (let j = 0; j < nb; j++) if (same(B[j]!, p)) return j; return -1; };
  const shared: boolean[] = [];
  for (let i = 0; i < na; i++) {
    const j = idxB(A[(i + 1) % na]!);
    shared.push(j >= 0 && same(B[(j + 1) % nb]!, A[i]!));
  }
  const cnt = shared.filter(Boolean).length;
  if (cnt === 0 || cnt === na) return null;
  let i0 = -1, runs = 0;
  for (let i = 0; i < na; i++) if (shared[i] && !shared[(i - 1 + na) % na]) { runs++; i0 = i; }
  if (runs !== 1) return null;
  let i1 = i0;
  while (shared[(i1 + 1) % na]) i1 = (i1 + 1) % na;
  const aStart = A[i0]!, aEnd = A[(i1 + 1) % na]!;
  const jS = idxB(aStart), jE = idxB(aEnd);
  if (jS < 0 || jE < 0) return null;
  const ring: Vec[] = [];
  for (let k = (i1 + 1) % na; ; k = (k + 1) % na) { ring.push(A[k]!); if (k === i0) break; }
  for (let k = (jS + 1) % nb; k !== jE; k = (k + 1) % nb) ring.push(B[k]!);
  const clean = ring.filter((v, k) => { const w = ring[(k + 1) % ring.length]!; return v[0] !== w[0] || v[1] !== w[1]; });
  if (clean.length < 3 || !isSimpleRing(clean) || !clearRing(clean, JOIN_NECK_M)) return null;
  const res: Polygon = { outer: clean };
  if (Math.abs(polygonArea(res) - polygonArea(pa) - polygonArea(pb)) > 0.5) return null;
  return res;
}

/** A lot must read as one piece (Step 30j): its area is at least LOT_COMPACT_MIN of its convex hull's, so no tree of slivers joins a corner to a field. */
export const LOT_COMPACT_MIN = 0.6;
export function compactLot(ring: readonly Vec[]): boolean {
  const a = Math.abs(polygonArea({ outer: ring as Vec[] }));
  const h = Math.abs(polygonArea({ outer: convexHull(ring) }));
  let per = 0;
  for (let i = 0; i < ring.length; i++) per += dst(ring[i]!, ring[(i + 1) % ring.length]!);
  // And no sliver: a mean width (2 A / perimeter) of at least LOT_MEAN_WIDTH_MIN_M.
  return (h < 1e-9 || a / h >= LOT_COMPACT_MIN) && 2 * a >= LOT_MEAN_WIDTH_MIN_M * per;
}
export const LOT_MEAN_WIDTH_MIN_M = 3;
/** Relaxed area / hull ratio for the last pass that gives a leftover back to a neighbour rather than leaving a big garden. */
const LOT_HULL_RELAXED = 0.45;
export function hullRatio(ring: readonly Vec[]): number { const h = Math.abs(polygonArea({ outer: convexHull(ring) })); return h < 1e-9 ? 1 : Math.abs(polygonArea({ outer: ring as Vec[] })) / h; }
const ringLen = (r: readonly Vec[]): number => { let t = 0; for (let i = 0; i < r.length; i++) t += dst(r[i]!, r[(i + 1) % r.length]!); return t; };

/** The union of two touching plots as one simple ring without holes, by the clipper; null otherwise (Step 29b6). */
// joinLoose (area within 0.3 m2) was never reached after joinUnion (within 0.5 m2 on the same union); removed in Step 30k4.
/** The piece with every vertex within CAP_SNAP_M of the plot's ring moved onto it (the clipper's quantization leaves a 0.04 m gap along a shared back line). */
const CAP_SNAP_M = 0.15;
function snapTo(piece: Polygon, ring: readonly Vec[]): Polygon {
  const outer = piece.outer.map((v): Vec => {
    let d = CAP_SNAP_M, best: Vec | null = null;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!, b = ring[(i + 1) % ring.length]!, ab = sub(b, a), l2 = dot(ab, ab);
      const t = l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, dot(sub(v, a), ab) / l2));
      const c: Vec = [a[0] + t * ab[0], a[1] + t * ab[1]], dd = dst(v, c);
      if (dd < d) { d = dd; best = c; }
    }
    return best ?? v;
  });
  // A snap that moves the piece's area by more than a rounding error is no snap.
  return Math.abs(polygonArea({ outer }) - polygonArea(piece)) > 0.1 ? piece : { outer };
}
/** A union may differ from the sum of its parts by this much (m2): a 0.04 m offset along a 16 m shared back line is 0.6 m2 (Step 31b2d). */
const JOIN_AREA_TOL_M2 = 4;
function joinUnion(a: Polygon, b: Polygon): Polygon | null {
  // Boxes more than the clipper's snap apart cannot give one polygon (Step 33: most mergeUnbuildable candidates are far neighbours).
  const A = bbox(a), B = bbox(b);
  if (A[0] > B[2] + 0.3 || B[0] > A[2] + 0.3 || A[1] > B[3] + 0.3 || B[1] > A[3] + 0.3) return null;
  // Plots of one block touch along an edge or at a vertex: some vertex of one lies within the snap of the other's ring.
  const near = (p: readonly Vec[], q: readonly Vec[]): boolean => {
    for (const v of p) for (let i = 0; i < q.length; i++) if (distPointSegment(v, q[i]!, q[(i + 1) % q.length]!) <= 0.3) return true;
    return false;
  };
  if (!near(a.outer, b.outer) && !near(b.outer, a.outer)) return null;
  const u = union({ outer: a.outer }, { outer: b.outer });
  if (u.length !== 1 || (u[0]!.holes ?? []).length > 0) return null;
  const r = ccw(u[0]!.outer);
  if (!isSimpleRing(r) || Math.abs(polygonArea({ outer: r }) - polygonArea(a) - polygonArea(b)) > JOIN_AREA_TOL_M2) return null;
  return { outer: r };
}

/**
 * Unbuildable lots (§6.6, Amendment 22): a plot that cannot hold a sound footprint (core `canHostBuilding`) is merged into the
 * same-block plot with which it shares the longest boundary, when the union is a simple polygon that passes; the union keeps
 * that neighbour's id, kind and frontage. With no such neighbour it becomes a garden yard. Ribbon plots have no block, so
 * they only become gardens.
 */
export function mergeUnbuildable(plots: readonly Plot[], streets: readonly SplitStreet[], garden = true): { plots: Plot[]; merged: number; gardens: number } {
  const out: (Plot | null)[] = plots.map((p) => p);
  const path = (p: Plot): Vec[] => (p.frontSi >= 0 && p.frontSi < streets.length ? streets[p.frontSi]!.pl : []);
  const byBlock = new Map<string, number[]>();
  out.forEach((p, i) => { if (p !== null && p.block !== null && p.kind === "plot") byBlock.set(p.block, [...(byBlock.get(p.block) ?? []), i]); });
  let merged = 0, gardens = 0;
  // canHostBuilding of a plot's own polygon is asked once per candidate join: memoised per plot object.
  const hostMemo = new Map<Plot, boolean>();
  const hosts = (q: Plot): boolean => { let h = hostMemo.get(q); if (h === undefined) { h = canHostBuilding(q.polygon, path(q)); hostMemo.set(q, h); } return h; };
  const gardened = new Map<string, { i: number; p: Plot }[]>();
  for (let i = 0; i < out.length; i++) {
    const p = out[i];
    if (p === null || p === undefined) continue;
    // A pinch loop (`.kN`, Step 29b6) is a candidate too: it rejoins the lot it was cut from.
    const loop = p.kind === "yard" && p.unbuildable === true && p.block !== null && /\.k\d+$/.test(p.id);
    if (!loop && (p.kind !== "plot" || hosts(p))) continue;
    let best: { j: number; poly: Polygon; shared: number } | null = null;
    for (const j of p.block === null ? [] : byBlock.get(p.block) ?? []) {
      const q = out[j];
      if (j === i || q === null || q === undefined || q.kind !== "plot") continue;
      const u = joinExact(q.polygon, p.polygon) ?? joinUnion(q.polygon, p.polygon);
      // A union that is a tree of slivers is no lot (Step 30j): the sliver stays a garden instead of a tail on its neighbour.
      if (u === null || (!loop && !compactLot(u.outer))) continue;
      const shared = (ringLen(p.polygon.outer) + ringLen(q.polygon.outer) - ringLen(u.outer)) / 2;
      // The owner keeps its lot when it hosts a building alone (Step 29b6): the sliver is its back land, so the union
      // need not pass again on its own.
      if ((best === null || shared > best.shared + 1e-9) && (canHostBuilding(u, path(q)) || hosts(q))) best = { j, poly: u, shared };
    }
    if (best !== null) {
      const q = out[best.j]!;
      const { chord: _c, ...rest } = q;
      void _c;
      const m: Plot = { ...rest, polygon: best.poly };
      if (q.frontSi >= 0 && q.frontSi < streets.length) m.frontM = frontage(best.poly, streets[q.frontSi]!);
      out[best.j] = m;
      out[i] = null;
      merged++;
    } else if (garden) {
      const gl = gardened.get(p.block ?? "") ?? [];
      gardened.set(p.block ?? "", gl);
      gl.push({ i, p });
      out[i] = { ...p, kind: "yard", garden: true, unbuildable: true, marketRow: false };
      gardens++;
    }
  }
  // A block never becomes gardens only (INV-T3, Step 29b7): when every plot of a block was turned into a garden, its largest stays a plot.
  for (const [b, gs] of gardened) {
    if (b === "" || (byBlock.get(b) ?? []).some((j) => out[j]?.kind === "plot")) continue;
    let top = gs[0]!;
    for (const g of gs) if (polygonArea(g.p.polygon) > polygonArea(top.p.polygon)) top = g;
    out[top.i] = top.p;
    gardens--;
  }
  return { plots: out.filter((p): p is Plot => p !== null), merged, gardens };
}

/** FR-21's frontage: the boundary edges of p with both ends within 1.2 m of street st's kerb. */
export function frontage(p: Polygon, st: SplitStreet): number {
  const lim = st.widthM / 2 + 1.2;
  const near = (v: Vec): boolean => closestOnPolyline(v, st.pl).d <= lim;
  const o = p.outer, nr = o.map(near);
  let L = 0;
  for (let i = 0; i < o.length; i++) if (nr[i] && nr[(i + 1) % o.length]) L += dst(o[i]!, o[(i + 1) % o.length]!);
  return L;
}

// ---- Series strip plots (§6.5.1 step 8, Amendment 23) ------------------------------------------------------------

export interface PartitionInput {
  blocks: readonly ResBlock[];
  streets: readonly SplitStreet[];
  /** Main market and R_core (street rank, §6.5.1 step 8). */
  market: Vec;
  rCore: number;
  /** Streams [seed, layer, "series", blockId, sideIdx]. */
  seed: string;
  layer: string;
  /** Land-value field (§6.5.8) and the town outline: rank and wealth come from it. Absent: the old distance rank, no wealth tag. */
  field?: LandValueField | null;
  outline?: readonly Polygon[];
  /** Gate points (smithies are weighted x2 within SMITHY_GATE_M of one, §6.5.5). */
  gates?: readonly Vec[];
}

export interface PartitionStats {
  /** Town thresholds of the pass (§6.5.1 step 8): realised sample shares (%) of rank 1 and rank 4, V1, V4, W_merchant, W_courtyard. */
  rankShare1?: number; rankShare4?: number; rankV1?: number; rankV4?: number; wMerchant?: number; wCourtyard?: number;
  quantKept: number; quantPinched?: number; clipFallback: number;
  /** Series cut, plots cut, series with a relaxed width (one plot of 10–12 m). */
  series: number; strips: number; relaxed: number;
  /** Corner plots (two frontages), V apices among them, crofts, merges of a shallow plot into a same-series neighbour. */
  corners: number; vApex: number; crofts: number; residual: number;
  /** Remainder pieces split among ≥ 2 plots, given whole to one plot, left with no plot (yards). */
  remSplit: number; remWhole: number; noOwner: number;
  /** Block parts whose exact trace failed (remainder by the quantized clipper instead). */
  traceFallback: number;
  yards: number; noFrontBlocks: number;
  /** Largest angle (°) between a plot's two side lines. */
  maxFanDeg: number;
  /** Planned wide plots drawn (merchant house, inn), and those that fell back to a shop house (§6.5.5). */
  hhPlanned: number; hhFallback: number;
  /** Ordinary household slots, and those whose plot width could not be drawn within the type's frontage range (§6.5.1 step 8). */
  hhRangeN: number; hhRange: number;
}

const lerpT = (lo: number, hi: number, t: number): number => lo + (hi - lo) * t;
const deg = (d: number): number => (d * Math.PI) / 180;
const COS_RELAX = cos(deg(SIDE_RELAX_DEG));
const HALF_FAN = deg(PLOT_FAN_MAX_DEG / 2);
const COS_HALF_FAN = cos(HALF_FAN), SIN_HALF_FAN = sin(HALF_FAN);
const COS_FAN = cos(deg(PLOT_FAN_MAX_DEG));
const COS_V = cos(deg(180 - V_APEX_DEG));

export interface SlotOut { rank: number; wealth?: number; household: string }
/** Slot rank and wealth base at a frontage point, with the town's household gates (W_merchant, W_courtyard; Infinity: none). */
type SlotRes = { rank: number; W: number; wMer?: number; wCourt?: number };
type SlotFn = (si: number, p: Vec, g: number) => SlotRes;

/** The series walk (§6.5.5): each slot, in order, gets its wealth and rank at its frontage point, then its household,
 *  then its width: a module × Conzen fraction restricted to the household type's frontage range for ordinary types
 *  (§6.5.1 step 8, Plot widths and Type fits frontage), a planned wide plot for merchant houses and inns. A remainder
 *  under the plot minimum goes to the last plot; a type that cannot take the room left is redrawn once among the types that fit. */
function walkSeries(pts: readonly Vec[], cum: readonly number[], si: number, pre: string, sidx: number, g: number, inp: PartitionInput, slotOf: SlotFn, stats: PartitionStats): { w: number[]; relaxed: boolean; slots: SlotOut[] } {
  const L = cum[cum.length - 1]!;
  const [MINW, MAXW] = PLOT_W_CLAMP_M;
  if (L < MINW) return { w: [], relaxed: false, slots: [] };
  const w: number[] = [], planned: boolean[] = [], slots: SlotOut[] = [];
  const mkSlot = (q: number, u: number, first: boolean, last: boolean, allowPlanned: boolean): { sl: SlotOut; r: () => number; W: number; wCourt: number; redraw: (fits: (t: string) => boolean) => string } => {
    const at = pointAt(pts as Vec[], Math.max(0, Math.min(L, u)), cum as number[]).pt;
    const f = slotOf(si, at, g);
    const wealth = f.W < 0 ? undefined : Math.round(Math.min(1, Math.max(0, f.W + streamFor(inp.seed, inp.layer, "wealth", pre, String(sidx), String(q)).float(-0.05, 0.05))) * 100) / 100;
    const rs = streamFor(inp.seed, inp.layer, "household", pre, String(sidx), String(q));
    const near = (inp.gates ?? []).some((v) => dst(v, at) <= SMITHY_GATE_M);
    const quay = inp.streets[si]!.role === "quay";
    const ctx = { corner: first || last, nearGate: near, planned: allowPlanned, rich: (wealth ?? 0) >= (f.wMer ?? Infinity) };
    const household = quay ? drawWharf(rs.float(0, 1), allowPlanned) : drawHousehold(rs.float(0, 1), f.rank, wealth ?? 0, ctx);
    const redraw = (fits: (t: string) => boolean): string => quay ? (fits("shop-house") ? "shop-house" : "row-house") : drawHousehold(rs.float(0, 1), f.rank, wealth ?? 0, { ...ctx, rich: false, planned: false, fits });
    return { sl: { rank: f.rank, ...(wealth !== undefined ? { wealth } : {}), household }, r: () => rs.float(0, 1), W: wealth ?? 0, wCourt: f.wCourt ?? Infinity, redraw };
  };
  const add = (x: number, d: { sl: SlotOut }, p: boolean): void => { w.push(x); slots.push(d.sl); planned.push(p); };
  const rank0 = slotOf(si, pointAt(pts as Vec[], Math.min(L / 2, 4), cum as number[]).pt, g).rank;
  const rng = streamFor(inp.seed, inp.layer, "series", pre, String(sidx));
  const r = (): number => rng.float(0, 1);
  const mr = SERIES_W_M[Math.min(4, Math.max(1, rank0)) - 1]!;
  const m = lerpT(mr[0], mr[1], r());
  const rangeOf = (t: string): [number, number] => { const q = TYPE_FRONT_M[t] ?? [MINW, MAXW]; const b = Math.min(MAXW, q[1]); return [Math.min(b, Math.max(PLOT_W_FORMAL_MIN_M, q[0])), b]; };
  const fitsRoom = (room: number) => (t: string): boolean => { const [a, b] = rangeOf(t); return room >= a - 1e-9 && room <= b + 1e-9; };
  /** m × a Conzen fraction within the type's range (and at most maxX); no fraction fits: the nearest, clamped (ok false). */
  const fracWidth = (t: string, u: number, maxX: number): { x: number; ok: boolean } => {
    const [a, b0] = rangeOf(t), b = Math.min(b0, maxX);
    const fit = SERIES_FRACTIONS.filter(([f]) => m * f >= a - 1e-9 && m * f <= b + 1e-9);
    if (fit.length === 0) {
      let best = SERIES_FRACTIONS[0]!, bd = Infinity;
      for (const e of SERIES_FRACTIONS) { const dd = Math.abs(m * e[0] - (a + b) / 2); if (dd < bd - 1e-12) { bd = dd; best = e; } }
      return { x: Math.min(Math.max(b, MINW), Math.max(a, m * best[0])), ok: false };
    }
    const tot = fit.reduce((t0, [, x]) => t0 + x, 0);
    let y = u * tot;
    for (const [f, wt] of fit) { y -= wt; if (y < 0) return { x: m * f, ok: true }; }
    return { x: m * fit[fit.length - 1]![0], ok: true };
  };
  let s = 0;
  for (;;) {
    const room = L - s;
    if (room <= 1e-9) break;
    const q = w.length;
    const d = mkSlot(q, s + m / 2, q === 0, room < m + MINW + 1, room >= MERCHANT_W_M[0] - 1e-9);
    let width = 0, isPlanned = false;
    let hh = d.sl.household;
    if (hh === "merchant" || hh === "inn") {
      stats.hhPlanned++;
      const [a, b] = hh === "merchant" ? MERCHANT_W_M : INN_W_M;
      const court = hh === "merchant" && d.W >= d.wCourt;
      const maxW = court ? Math.max(b, COURTYARD_W_MAX_M) : b;
      let want = a + d.r() * (b - a);
      if (court) want = Math.max(want, Math.min(COURTYARD_W_MAX_M, COURTYARD_PLOT_MIN_M2 / (0.75 * PLOT_DEPTH_MAX_M[Math.min(4, Math.max(1, d.sl.rank)) - 1]!)));
      const step = m / 4;
      want = Math.min(maxW, Math.max(a, Math.round(want / step) * step));
      // A wide plot on a bend would fan past PLOT_FAN_MAX_DEG: it takes the widest width whose end normals stay within 80% of it.
      const bendOk = (t: number): boolean => dot(normalAtArc(pts, cum, s), normalAtArc(pts, cum, s + t)) >= cos(deg(0.8 * PLOT_FAN_MAX_DEG));
      while (want > a + 1e-9 && !bendOk(want)) want = Math.max(a, want - step);
      let take = bendOk(want) ? want : -1;
      const rest = room - take;
      if (take > 0 && rest > 1e-9 && rest < MINW) take = room <= maxW + 1e-9 ? room : room - MINW >= a - 1e-9 ? room - MINW : -1;
      if (take >= a - 1e-9 && take <= room + 1e-9 && bendOk(take)) { width = take; isPlanned = true; }
      else { stats.hhFallback++; hh = d.sl.household = "shop-house"; }
    }
    if (!isPlanned) {
      let [, tb] = rangeOf(hh);
      let fallback = false;
      if (room < rangeOf(hh)[0] - 1e-9) {
        // The room left cannot take the type's minimum: redraw once among the types that fit, then a row house or a cottage.
        const h2 = d.redraw(fitsRoom(room));
        if (fitsRoom(room)(h2)) hh = h2; else { hh = fitsRoom(room)("row-house") ? "row-house" : "cottage"; fallback = true; }
        d.sl.household = hh; [, tb] = rangeOf(hh);
      }
      const fw = fracWidth(hh, d.r(), room);
      let x = fw.x;
      if (!fw.ok) fallback = true;
      const rest = room - x;
      if (rest < PLOT_W_FORMAL_MIN_M - 1e-9) {
        // A remainder under the plot minimum goes to this plot, retyped once when it leaves the type's range.
        x = room > MAXW + 1e-9 ? room - PLOT_W_FORMAL_MIN_M : room;
        if (x > tb + 1e-9 && x <= MAXW) {
          const h2 = d.redraw(fitsRoom(x));
          if (fitsRoom(x)(h2)) { hh = h2; d.sl.household = h2; fallback = false; } else fallback = true;
        }
      }
      stats.hhRangeN++;
      // A range miss is a width outside the type's range; a width the Conzen fractions could not hit exactly but that lies in it is no miss (Step 31b3).
      { const [ra, rb] = rangeOf(hh); fallback = x < ra - 1e-9 || x > rb + 1e-9; }
      if (fallback) stats.hhRange++;
      width = x;
    }
    add(width, d, isPlanned);
    s += width;
  }
  return { w, relaxed: w.length === 1 && L > 10.5, slots };
}

/** The part of polyline `pts` between arc lengths s0 and s1 (cum = arcLengths(pts)). */
export function subPolyline(pts: readonly Vec[], cum: readonly number[], s0: number, s1: number): Vec[] {
  const out: Vec[] = [pointAt(pts as Vec[], s0, cum as number[]).pt];
  for (let i = 0; i < pts.length; i++) if (cum[i]! > s0 + 1e-6 && cum[i]! < s1 - 1e-6) out.push(pts[i]!);
  out.push(pointAt(pts as Vec[], s1, cum as number[]).pt);
  return out;
}

export interface SeriesPlanOpts {
  seed: string; layer: string;
  /** Stream key parts (a series is keyed by these, never by draw order). */
  key: readonly string[];
  quay?: boolean;
  gates?: readonly Vec[];
  /** Rank (§6.5.1 step 8) and wealth base W (-1: none) at a frontage point. */
  slot(p: Vec): { rank: number; W: number };
}

/** A series walk (§6.5.5) over a free polyline (infill edges, suburb ribbons): widths and per-slot rank, wealth, household. */
export function seriesPlan(pts: readonly Vec[], o: SeriesPlanOpts): { w: number[]; slots: SlotOut[] } {
  const cum = arcLengths(pts as Vec[]);
  const inp = { blocks: [], streets: [{ role: o.quay === true ? "quay" : "street" }], market: [0, 0], rCore: 1, seed: o.seed, layer: o.layer, ...(o.gates !== undefined ? { gates: o.gates } : {}) } as unknown as PartitionInput;
  const stats = { hhPlanned: 0, hhFallback: 0, hhRangeN: 0, hhRange: 0 } as PartitionStats;
  const [pre, ...rest] = o.key;
  const r = walkSeries(pts, cum, 0, pre!, Number(rest[0] ?? 0), 1, inp, (_si, p) => o.slot(p), stats);
  return { w: r.w, slots: r.slots };
}

/** Unit vector v pulled into the cone of half-angle HALF_FAN round c (both unit). */
function intoCone(v: Vec, c: Vec): Vec {
  if (dot(v, c) >= COS_HALF_FAN) return v;
  const w = sub(v, [c[0] * dot(v, c), c[1] * dot(v, c)]), l = Math.sqrt(dot(w, w));
  if (l < 1e-12) return c;
  return [c[0] * COS_HALF_FAN + (w[0] / l) * SIN_HALF_FAN, c[1] * COS_HALF_FAN + (w[1] / l) * SIN_HALF_FAN];
}

/** Inward unit normal of a CCW polyline at arc position u (the mean of both edges at a vertex). */
function normalAtArc(pl: readonly Vec[], cum: readonly number[], u: number): Vec {
  for (let i = 1; i < pl.length; i++) {
    if (u > cum[i]! + 1e-6 && i + 1 < pl.length) continue;
    const n = perp(norm(sub(pl[i]!, pl[i - 1]!)));
    if (Math.abs(u - cum[i]!) <= 1e-6 && i + 1 < pl.length) { const m = perp(norm(sub(pl[i + 1]!, pl[i]!))); return norm([n[0] + m[0], n[1] + m[1]]); }
    if (Math.abs(u - cum[i - 1]!) <= 1e-6 && i >= 2) { const m = perp(norm(sub(pl[i - 1]!, pl[i - 2]!))); return norm([n[0] + m[0], n[1] + m[1]]); }
    return n;
  }
  return perp(norm(sub(pl[pl.length - 1]!, pl[0]!)));
}

/** Sub-polyline between arc positions s0..s1. */
function cutPl(pl: readonly Vec[], cum: readonly number[], s0: number, s1: number): Vec[] {
  const out: Vec[] = [pointAt(pl, s0, cum).pt];
  for (let i = 1; i + 1 < pl.length; i++) if (cum[i]! > s0 + 1e-9 && cum[i]! < s1 - 1e-9) out.push(pl[i]!);
  out.push(pointAt(pl, s1, cum).pt);
  return out;
}

/** A convex ring without near-duplicate vertices (an edge of a few nm has no reliable direction for the exact clip). */
function cleanCell(c: readonly Vec[]): Vec[] {
  const out: Vec[] = [];
  for (const v of c) if (out.length === 0 || dst(out[out.length - 1]!, v) > 1e-6) out.push(v);
  while (out.length >= 2 && dst(out[0]!, out[out.length - 1]!) <= 1e-6) out.pop();
  return out;
}

/** Separating-axis overlap of two convex rings (interiors meet by more than `m`). */
function satMeet(A: readonly Vec[], B: readonly Vec[], m: number): boolean {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const a = P[i]!, b = P[(i + 1) % P.length]!, nx = b[1] - a[1], ny = a[0] - b[0], l = Math.sqrt(nx * nx + ny * ny);
    if (l < 1e-12) continue;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const q of A) { const d = (q[0] * nx + q[1] * ny) / l; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    for (const q of B) { const d = (q[0] * nx + q[1] * ny) / l; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
    if (a1 < b0 + m || b1 < a0 + m) return false;
  }
  return true;
}

// -- exact welding and tracing: every ring of a block part on one vertex table, shared boundaries as opposite edges --

/** Vertices closer than this (m) are one vertex (float noise of cuts computed from one line). */
const WELD_TOL = 1e-5;
interface Welded { pts: Vec[]; rings: number[][]; /** Per ring edge: index of the input ring edge it came from. */ src: number[][] }
function weldRings(rings: readonly (readonly Vec[])[]): Welded {
  const pts: Vec[] = [], hash = new Map<string, number[]>();
  const idOf = (p: Vec): number => {
    const ix = Math.floor(p[0] / WELD_TOL), iy = Math.floor(p[1] / WELD_TOL);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const k of hash.get(`${ix + dx},${iy + dy}`) ?? []) if (Math.abs(pts[k]![0] - p[0]) <= WELD_TOL && Math.abs(pts[k]![1] - p[1]) <= WELD_TOL) return k;
    pts.push(p);
    const kk = `${ix},${iy}`;
    let l = hash.get(kk); if (l === undefined) hash.set(kk, (l = [])); l.push(pts.length - 1);
    return pts.length - 1;
  };
  const ids = rings.map((r) => r.map(idOf));
  const C = 8, grid = new Map<string, number[]>();
  pts.forEach((p, k) => { const kk = `${Math.floor(p[0] / C)},${Math.floor(p[1] / C)}`; let l = grid.get(kk); if (l === undefined) grid.set(kk, (l = [])); l.push(k); });
  const outR: number[][] = [], outS: number[][] = [];
  for (const r of ids) {
    const o: number[] = [], s: number[] = [];
    for (let e = 0; e < r.length; e++) {
      const i = r[e]!, j = r[(e + 1) % r.length]!;
      o.push(i); s.push(e);
      if (i === j) continue;
      const a = pts[i]!, b = pts[j]!, dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, l = Math.sqrt(l2);
      const hits: { t: number; k: number }[] = [];
      for (let gx = Math.floor((Math.min(a[0], b[0]) - WELD_TOL) / C); gx <= Math.floor((Math.max(a[0], b[0]) + WELD_TOL) / C); gx++)
        for (let gy = Math.floor((Math.min(a[1], b[1]) - WELD_TOL) / C); gy <= Math.floor((Math.max(a[1], b[1]) + WELD_TOL) / C); gy++)
          for (const k of grid.get(`${gx},${gy}`) ?? []) {
            if (k === i || k === j) continue;
            const v = pts[k]!, t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / l2;
            if (t * l <= WELD_TOL || (1 - t) * l <= WELD_TOL) continue;
            if (Math.abs((v[0] - a[0]) * dy - (v[1] - a[1]) * dx) / l > WELD_TOL) continue;
            hits.push({ t, k });
          }
      hits.sort((x, y) => x.t - y.t || x.k - y.k);
      for (const h of hits) { o.push(h.k); s.push(e); }
    }
    // Repeated vertices and A–B–A spikes go.
    let rr = o.map((v, q) => [v, s[q]!] as [number, number]);
    for (let changed = true; changed && rr.length >= 3; ) {
      changed = false;
      for (let q = 0; q < rr.length && rr.length >= 3; q++) {
        const n = rr.length, cur = rr[q]![0], nx = rr[(q + 1) % n]![0], pv = rr[(q - 1 + n) % n]![0];
        if (cur === nx) { rr.splice((q + 1) % n, 1); changed = true; break; }
        if (pv === nx) { const pq = (q - 1 + n) % n, hi = Math.max(q, pq), lo = Math.min(q, pq); rr.splice(hi, 1); rr.splice(lo, 1); changed = true; break; }
      }
    }
    outR.push(rr.length >= 3 ? rr.map((x) => x[0]) : []);
    outS.push(rr.length >= 3 ? rr.map((x) => x[1]) : []);
  }
  return { pts, rings: outR, src: outS };
}

interface DEdge { a: number; b: number; tag: number }
/** Closed rings of a set of directed edges, the leftmost turn at every vertex (minimal faces, interior on the left).
 *  Null when an edge leads nowhere. */
function traceEdges(pts: readonly Vec[], edges: readonly DEdge[]): { ring: number[]; tags: number[]; area: number }[] | null {
  const out = new Map<number, number[]>();
  edges.forEach((e, k) => { let l = out.get(e.a); if (l === undefined) out.set(e.a, (l = [])); l.push(k); });
  const used = new Uint8Array(edges.length), res: { ring: number[]; tags: number[]; area: number }[] = [];
  for (let e0 = 0; e0 < edges.length; e0++) {
    if (used[e0]) continue;
    const ring: number[] = [], tags: number[] = [];
    let e = e0;
    for (let guard = 0; ; guard++) {
      if (guard > edges.length + 1) return null;
      used[e] = 1; ring.push(edges[e]!.a); tags.push(edges[e]!.tag);
      const u = edges[e]!.a, v = edges[e]!.b;
      const din = sub(pts[v]!, pts[u]!);
      let best = -1, bf = -Infinity;
      for (const k of out.get(v) ?? []) {
        if (used[k] && k !== e0) continue;
        const dout = sub(pts[edges[k]!.b]!, pts[v]!);
        const x = dot(din, dout), y = din[0] * dout[1] - din[1] * dout[0], s = Math.abs(x) + Math.abs(y);
        let f = s === 0 ? -3 : y >= 0 ? 1 - x / s : -(1 - x / s);
        if (edges[k]!.b === u) f = -2.5; // straight back: last resort
        if (f > bf || (f === bf && k < best)) { bf = f; best = k; }
      }
      if (best < 0) return null;
      if (best === e0) break;
      e = best;
    }
    let A = 0;
    for (let q = 0; q < ring.length; q++) { const p = pts[ring[q]!]!, w = pts[ring[(q + 1) % ring.length]!]!; A += p[0] * w[1] - w[0] * p[1]; }
    res.push({ ring, tags, area: A / 2 });
  }
  return res;
}
const ekey = (a: number, b: number): string => `${a}>${b}`;
/** Two plots of different series face each other when each frontage midpoint lies at most this far (m) behind the other's street line. */
const FACING_M = 0.5;

/** A split street as the land-value field sees it (§6.5.8 street factor): quay class, role main/plaza. */
const fedge = (st: SplitStreet): StreetEdge => ({ class: st.role === "quay" ? "quay" : st.cls, ...(st.role === "main" || st.role === "plaza" ? { tags: { role: st.role } } : {}) } as unknown as StreetEdge);

/** Per-town thresholds from the frontage samples (§6.5.1 step 8, Amendment 25): V1 and V4 are length quantiles of V
 *  (rank 1 share RANK1_SHARE, plaza first; rank 4 share RANK4_SHARE), wMer and wCourt percentiles of W. A sample is 1 m of
 *  one side of a non-path street inside the outline, taken every 2 m (Step 31b2h). */
export function frontageThresholds(streets: readonly SplitStreet[], fld: LandValueField, outside: (p: Vec) => boolean): { V1: number; V4: number; wMer: number; wCourt: number; n: number; share1: number; share4: number } {
  interface Sm { V: number; W: number; k: number; first: boolean; wide: boolean; quay: boolean; wide2: boolean }
  const all: Sm[] = [];
  for (const st of streets) {
    if (st.cls === "path" || st.pl.length < 2) continue;
    const fe = fedge(st), cum = arcLengths(st.pl), L = cum[cum.length - 1]!;
    const first = st.role === "plaza", wide2 = st.cls !== "lane", quay = st.role === "quay", wide = st.cls === "street" || st.role === "quay";
    for (let u = 1; u < L; u += 2) {
      const { pt, dir } = pointAt(st.pl, u, cum);
      const n = perp(dir);
      for (const sd of [1, -1]) {
        const q: Vec = [pt[0] + sd * n[0] * st.widthM / 2, pt[1] + sd * n[1] * st.widthM / 2];
        if (outside(q)) continue;
        const f = fld.frontage(q, fe);
        all.push({ V: f.V, W: f.W, k: all.length, first, wide, quay, wide2 });
      }
    }
  }
  const total = all.length;
  if (total === 0) return { V1: Infinity, V4: -Infinity, wMer: Infinity, wCourt: Infinity, n: 0, share1: 0, share4: 0 };
  // V1: plaza first, then highest V, over plaza / street-or-wider / quay samples, until RANK1_SHARE of all samples.
  const need1 = RANK1_SHARE * total;
  const pool = all.filter((x) => x.first || x.wide).sort((x, y) => (x.first !== y.first ? (x.first ? -1 : 1) : y.V - x.V || x.k - y.k));
  let V1 = Infinity;
  for (let i = 0; i < pool.length && i < need1; i++) { if (!pool[i]!.first) V1 = pool[i]!.V; }
  // V4: the lowest samples, RANK4_SHARE of all; V4 is the V of the first sample not taken, so V < V4 covers the taken ones.
  const asc = all.slice().sort((x, y) => x.V - y.V || x.k - y.k);
  const take4 = Math.min(total - 1, Math.max(0, Math.round(RANK4_SHARE * total)));
  const V4 = asc[take4]!.V;
  // W_merchant and W_courtyard: quantiles of W over the rank 1-2 samples (rank as in slotOf).
  const r12 = all.filter((x) => x.quay || (x.V >= V4 && (x.first || x.wide2))).map((x) => x.W).sort((x, y) => x - y);
  const at = (q: number): number => (r12.length === 0 ? Infinity : r12[Math.min(r12.length - 1, Math.floor(q * r12.length))]!);
  const share1 = (100 * all.filter((x) => x.V >= V4 && (x.first || (x.wide && x.V >= V1))).length) / total, share4 = (100 * all.filter((x) => x.V < V4).length) / total;
  return { V1, V4, wMer: at(1 - RICH_SLOT_PCT), wCourt: at(W_COURTYARD_PCT), n: total, share1, share4 };
}

/** Plot of the series partition before emission. */
interface SPlot {
  series: number; sub: number; idx: number; rank: number; wealth?: number; household?: string; si: number;
  /** Frontage piece (on the block ring), boundary points and side normals, chord normal and direction. */
  pts: Vec[]; a: Vec; e: Vec; nA: Vec; nB: Vec; c: Vec; u: Vec; F: number;
  quad: Vec[]; bb: BB; relaxed: boolean;
  /** Frontage extension behind the street line (m); side normals before the junction bisector replaced them. */
  ext: number; nA0: Vec; nB0: Vec;
  /** Frontage midpoint. */
  mid: Vec;
  /** Junction (index of the series starting there) on the plot's start / end side, -1: none. */
  jStart: number; jEnd: number;
  piece: Polygon | null; frontLen: number;
}

/** Full partition of every block into series strip plots (§6.5.1 step 8); churchyard and park blocks become one lot each. */
export function partition(inp: PartitionInput): { plots: Plot[]; stats: PartitionStats } {
  const sg = new SegGrid(inp.streets as SplitStreet[]);
  inp.streets.forEach((_, i) => sg.add(i));
  const fb0 = clipStats.fallback;
  const stats: PartitionStats = { quantKept: 0, clipFallback: 0, series: 0, strips: 0, relaxed: 0, corners: 0, vApex: 0, crofts: 0, residual: 0, remSplit: 0, remWhole: 0, noOwner: 0, traceFallback: 0, yards: 0, noFrontBlocks: 0, maxFanDeg: 0, hhPlanned: 0, hhFallback: 0, hhRangeN: 0, hhRange: 0 };
  const out: Plot[] = [];
  const cosTurn = cos(deg(FRONTAGE_TURN_DEG));
  const fld = inp.field ?? null;
  const outside = (p: Vec): boolean => inp.outline !== undefined && !inp.outline.some((q) => pointInPolygon(p, q));
  /** Rank (§6.5.1 step 8) and wealth base (§6.5.5) of a slot at frontage point p on street si. */
  const thr = fld !== null ? frontageThresholds(inp.streets, fld, outside) : null;
  if (thr !== null) { stats.rankShare1 = thr.share1; stats.rankShare4 = thr.share4; stats.rankV1 = thr.V1; stats.rankV4 = thr.V4; stats.wMerchant = thr.wMer; stats.wCourtyard = thr.wCourt; }
  const slotOf = (si: number, p: Vec, g: number): SlotRes => {
    const st = inp.streets[si]!;
    if (fld !== null && thr !== null) {
      const f = fld.frontage(p, fedge(st));
      const out = outside(p);
      const wide = st.cls !== "lane" && st.cls !== "path";
      let rank: number;
      if (out || f.V < thr.V4) rank = 4;
      else if (st.role === "plaza" || (wide && f.V >= thr.V1)) rank = 1;
      else rank = wide ? 2 : 3;
      if (st.role === "quay" && !out) rank = f.V >= thr.V1 ? 1 : 2; // FR-36: quay plots are rank 1-2
      return { rank, W: out ? Math.min(f.W * 0.6, 0.5) : f.W, wMer: thr.wMer, wCourt: thr.wCourt };
    }
    let rank = 4;
    if (g >= RANK4_G) rank = 4;
    else if (st.role === "plaza") rank = 1;
    else if (st.role === "quay") rank = dst(p, inp.market) <= RANK1_QUAY_M ? 1 : 2;
    else if (st.role === "main" && dst(p, inp.market) <= RANK1_RCORE * inp.rCore) rank = 1;
    else if (st.cls === "street") rank = 2;
    else rank = st.cls === "lane" ? 3 : 4;
    return { rank, W: -1 };
  };
  for (const blk of inp.blocks) {
    const base = { block: blk.id, garden: false, marketRow: false, ribbon: false, frontSi: -1, front: null, widthM: 0, frontM: 0, side: -1, g: blk.g };
    if (blk.kind === "church") { out.push({ ...base, id: `${blk.id}.cy`, polygon: blk.polygon, kind: "churchyard", ...(blk.church !== undefined ? { church: blk.church } : {}) }); continue; }
    if (blk.kind === "park") { out.push({ ...base, id: `${blk.id}.park`, polygon: blk.polygon, kind: "park" }); continue; }
    const parts = holeFree({ outer: ccw(blk.polygon.outer), ...(blk.polygon.holes !== undefined ? { holes: blk.polygon.holes } : {}) });
    for (const [pi, B0] of parts.entries()) {
      const pre = parts.length > 1 ? `${blk.id}.h${pi}` : blk.id;
      const res = partPlots({ outer: ccw(B0.outer) }, blk, pre, inp, sg, slotOf, cosTurn, stats);
      out.push(...res.map((p) => ({ ...base, ...p })));
    }
  }
  stats.clipFallback = clipStats.fallback - fb0;
  return { plots: out.filter((p) => polygonArea(p.polygon) >= 4 || meanWidth(p.polygon) > SLIVER_MIN_W_M), stats };
}

type PartOut = Omit<Plot, "block" | "g">;

function partPlots(B: Polygon, blk: ResBlock, pre: string, inp: PartitionInput, sg: SegGrid, slotOf: SlotFn, cosTurn: number, stats: PartitionStats): PartOut[] {
  const r = B.outer, n = r.length, g = blk.g;
  const capOf = (rank: number): number => PLOT_DEPTH_MAX_M[Math.min(4, Math.max(1, rank)) - 1]!;
  let capMemo: { c: Polygon; b: BB }[] | null = null;
  // Reach caps of the block (not unioned); a plot is differenced against the ones that touch its box only.
  const reachCovering = (poly: Polygon): Polygon[] => {
    capMemo ??= reachCaps(inp.streets, bbox(B)).map((c) => ({ c, b: bbox(c) }));
    const pb = bbox(poly);
    return capMemo.filter(({ b }) => b[0] <= pb[2] && b[2] >= pb[0] && b[1] <= pb[3] && b[3] >= pb[1]).map(({ c }) => c);
  };
  let reachSegs: [Vec, Vec][] | null = null;
  // Cheap test first: every vertex and edge midpoint of the ring within reach of a street segment means no far land.
  const withinReach = (ring: readonly Vec[]): boolean => {
    reachSegs ??= nearSegs(inp.streets, bbox(B));
    const lim = PLOT_REACH_M * 0.97;
    const ok = (v: Vec): boolean => { for (const [a, b] of reachSegs!) if (distPointSegment(v, a, b) <= lim) return true; return false; };
    for (let i = 0; i < ring.length; i++) { const a = ring[i]!, b = ring[(i + 1) % ring.length]!; if (!ok(a) || !ok([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) return false; }
    return true;
  };
  // Ring edges: the street each fronts (market-row blocks front the plaza, not the back lane), and the street each
  // lies on at all (crofts may front a back lane).
  const near: number[] = [], front: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = r[i]!, b = r[(i + 1) % n]!;
    const nb = dst(a, b) < 1e-9 ? null : sg.nearest([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 1.6);
    near.push(nb === null ? -1 : nb.si);
    front.push(nb === null || (blk.marketRow && inp.streets[nb.si]!.role === "back") ? -1 : nb.si);
  }
  // One row (§6.5.1 step 7 Thin strips, Amendment 27): in a main/plaza-front strip thinner than STRIP_MIN_M the plots run
  // from the main to the street behind; a lesser street edge facing the main frontage (opposite direction) is no frontage.
  if (blk.oneRow === true) {
    const isMain = (i: number): boolean => near[i]! >= 0 && (inp.streets[near[i]!]!.role === "main" || inp.streets[near[i]!]!.role === "plaza");
    let mx = 0, my = 0;
    for (let i = 0; i < n; i++) if (isMain(i)) { mx += r[(i + 1) % n]![0] - r[i]![0]; my += r[(i + 1) % n]![1] - r[i]![1]; }
    const ml = Math.sqrt(mx * mx + my * my);
    if (ml > 1e-9) for (let i = 0; i < n; i++) {
      if (front[i]! < 0 || isMain(i)) continue;
      const a = r[i]!, b = r[(i + 1) % n]!, l = dst(a, b);
      if (l > 1e-9 && ((b[0] - a[0]) * mx + (b[1] - a[1]) * my) / (l * ml) < -0.5) front[i] = -1;
    }
  }
  // Through plots (§6.5.1 step 8, Waterfront): a block between a street and a quay, at most THROUGH_DEPTH_FACTOR depth caps
  // across, is cut from the street side only; its plots run on to the quay (the unfronted quay edges stay their back).
  // A quay chain's link to its street is no quay (split.ts isLink): only the stretch between its body ends counts.
  const quayEdge = (i: number): boolean => {
    if (near[i]! < 0) return false;
    const st = inp.streets[near[i]!]!;
    if (st.role !== "quay") return false;
    if (st.body === undefined) return true;
    const m: Vec = [(r[i]![0] + r[(i + 1) % n]![0]) / 2, (r[i]![1] + r[(i + 1) % n]![1]) / 2];
    const s0 = closestOnPolyline(m, st.pl).s, b0 = closestOnPolyline(st.body[0], st.pl).s, b1 = closestOnPolyline(st.body[1], st.pl).s;
    return s0 >= Math.min(b0, b1) - 0.01 && s0 <= Math.max(b0, b1) + 0.01;
  };
  const throughQuay: number[] = [];
  if (inp.streets.some((s) => s.role === "quay") && front.some((f, i) => f >= 0 && quayEdge(i)) && front.some((f, i) => f >= 0 && !quayEdge(i) && inp.streets[f]!.role !== "back")) {
    const quayIdx = r.map((_, i) => i).filter((i) => quayEdge(i) && dst(r[i]!, r[(i + 1) % n]!) > 1e-9);
    const other = r.map((_, i) => i).filter((i) => front[i]! >= 0 && !quayEdge(i) && dst(r[i]!, r[(i + 1) % n]!) > 1e-9);
    const dm = (i: number): number => { const m: Vec = [(r[i]![0] + r[(i + 1) % n]![0]) / 2, (r[i]![1] + r[(i + 1) % n]![1]) / 2]; return Math.min(...other.map((j) => distPointSegment(m, r[j]!, r[(j + 1) % n]!))); };
    const capStreet = other.length === 0 ? 0 : capOf(slotOf(front[other[0]!]!, [(r[other[0]!]![0] + r[(other[0]! + 1) % n]![0]) / 2, (r[other[0]!]![1] + r[(other[0]! + 1) % n]![1]) / 2], g).rank);
    if (quayIdx.length > 0 && other.length > 0 && Math.max(...quayIdx.map(dm)) <= THROUGH_DEPTH_FACTOR * capStreet) {
      for (const i of quayIdx) { front[i] = -1; throughQuay.push(i); }
    }
  }
  // Series: runs of ring edges on one street, ended at bends over FRONTAGE_TURN_DEG (against the run's chord).
  interface Ser { pts: Vec[]; edges: number[]; si: number }
  const sers: Ser[] = [];
  let start = front.findIndex((f, i) => f >= 0 && (front[(i - 1 + n) % n]! !== f));
  if (start < 0) start = front.findIndex((f) => f >= 0);
  if (start >= 0) {
    let cur: (Ser & { dir: Vec }) | null = null;
    for (let q = 0; q < n; q++) {
      const i = (start + q) % n, a = r[i]!, b = r[(i + 1) % n]!;
      if (front[i]! < 0) { if (cur !== null) sers.push(cur); cur = null; continue; }
      if (dst(a, b) < 1e-9) { if (cur !== null) cur.edges.push(i); continue; }
      const d = norm(sub(b, a));
      if (cur !== null && (front[i] !== cur.si || dot(d, cur.dir) < cosTurn)) { sers.push(cur); cur = null; }
      if (cur === null) cur = { pts: [a], edges: [], si: front[i]!, dir: d };
      cur.pts.push(b); cur.edges.push(i);
      const chd = sub(b, cur.pts[0]!);
      if (Math.sqrt(dot(chd, chd)) > 5) cur.dir = norm(chd);
    }
    if (cur !== null) sers.push(cur);
  }
  const seriesOfEdge = new Array<number>(n).fill(-1);
  const plots: SPlot[] = [];
  const [x0, y0, x1, y1] = bbox(B);
  const D = Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2) + 10;
  // A through block (a quay behind it) is cut to its full depth: its strips run on to the quay (Step 31b2f).
  const stripDepth = (rank: number): number => (throughQuay.length > 0 ? D : Math.min(D, capOf(rank)));
  const plans = sers.map((s, sidx) => {
    const cum = arcLengths(s.pts), L = cum[cum.length - 1]!;
    // The series walk (§6.5.5): wealth, rank and household per slot, then the slot's width.
    return { cum, L, pl: walkSeries(s.pts, cum, s.si, pre, sidx, g, inp, slotOf, stats) };
  });
  // Junctions: where one planted series ends on the vertex the next starts, both end side lines run along the corner
  // bisector (§6.5.1 step 8: the corner is cut by the bisector, not by a wedge).
  const joinAt = new Map<number, Vec>();
  if (sers.length > 1) sers.forEach((s, sidx) => {
    const t = (sidx + 1) % sers.length, nx = sers[t]!;
    if (plans[sidx]!.pl.w.length === 0 || plans[t]!.pl.w.length === 0 || (s.edges[s.edges.length - 1]! + 1) % n !== nx.edges[0]) return;
    if (blk.marketRow && (inp.streets[s.si]!.role === "plaza") !== (inp.streets[nx.si]!.role === "plaza")) return; // market-ring corner: no bisector wedge
    const dA = norm(sub(s.pts[s.pts.length - 1]!, s.pts[s.pts.length - 2]!)), dB = norm(sub(nx.pts[1]!, nx.pts[0]!));
    const b: Vec = [-dA[1] - dB[1], dA[0] + dB[0]];
    if (Math.sqrt(dot(b, b)) > 1e-3) {
      // Weighted bisector (Amendment 25): the corner line is where d ÷ DEPTH_AIM_M agrees for both streets, so it tilts toward the lower-rank frontage's side.
      const nAv: Vec = [-dA[1], dA[0]], nBv: Vec = [-dB[1], dB[0]];
      const aA = DEPTH_AIM_M[Math.min(4, Math.max(1, plans[sidx]!.pl.slots[plans[sidx]!.pl.slots.length - 1]!.rank)) - 1]!, aB = DEPTH_AIM_M[Math.min(4, Math.max(1, plans[t]!.pl.slots[0]!.rank)) - 1]!;
      const det = nAv[0] * nBv[1] - nAv[1] * nBv[0];
      let jb = norm(b);
      if (Math.abs(det) >= 0.5) {
        const v: Vec = [(aA * nBv[1] - aB * nAv[1]) / det, (nAv[0] * aB - nBv[0] * aA) / det];
        const vn = Math.sqrt(dot(v, v));
        if (vn > 1e-9 && dot(norm(v), jb) >= cos(deg(30))) jb = norm(v);
      }
      joinAt.set(t, jb);
    }
  });
  sers.forEach((s, sidx) => {
    const { cum, L, pl } = plans[sidx]!;
    if (pl.w.length === 0) return;
    for (const i of s.edges) seriesOfEdge[i] = sidx;
    stats.series++;
    if (pl.relaxed) stats.relaxed++;
    const pos = [0];
    for (const w of pl.w) pos.push(pos[pos.length - 1]! + w);
    pos[pos.length - 1] = L;
    const at = pos.map((u) => pointAt(s.pts, u, cum).pt);
    const k = pl.w.length;
    const chordN = Array.from({ length: k }, (_, q) => perp(norm(sub(at[q + 1]!, at[q]!))));
    // Side lines along the local street normal, relaxed until neighbours differ by ≤ SIDE_RELAX_DEG.
    let nl = pos.map((u) => normalAtArc(s.pts, cum, u));
    for (let it = 0; it < 60; it++) {
      let worst = 1;
      for (let q = 0; q + 1 < nl.length; q++) worst = Math.min(worst, dot(nl[q]!, nl[q + 1]!));
      if (worst >= COS_RELAX) break;
      nl = nl.map((v, q) => { const p0 = nl[Math.max(0, q - 1)]!, p1 = nl[Math.min(nl.length - 1, q + 1)]!; return norm([p0[0] + 2 * v[0] + p1[0], p0[1] + 2 * v[1] + p1[1]]); });
    }
    // A plot's sides stay within PLOT_FAN_MAX_DEG: each side line lies within half of it of the chord normal of the
    // plots on both sides; where two plots' chords differ by more, the series breaks (the bisector rule takes over).
    let sub0 = 0;
    const nA: Vec[] = [], nB: Vec[] = [], subOf: number[] = [];
    for (let q = 0; q <= k; q++) {
      const cPrev = q > 0 ? chordN[q - 1]! : null, cNext = q < k ? chordN[q]! : null;
      if (cPrev !== null && cNext !== null && dot(cPrev, cNext) < COS_FAN) {
        nB.push(intoCone(nl[q]!, cPrev)); nA.push(intoCone(nl[q]!, cNext)); sub0++;
      } else if (cPrev !== null && cNext !== null) {
        let v = nl[q]!;
        if (dot(v, cPrev) < COS_HALF_FAN || dot(v, cNext) < COS_HALF_FAN) v = norm([cPrev[0] + cNext[0], cPrev[1] + cNext[1]]);
        nB.push(v); nA.push(v);
      } else if (cNext !== null) nA.push(intoCone(nl[q]!, cNext));
      else nB.push(intoCone(nl[q]!, cPrev!));
      if (q < k) subOf.push(sub0);
    }
    const jS = joinAt.get(sidx), jE = joinAt.get((sidx + 1) % sers.length);
    const nA00 = nA[0]!, nB00 = nB[k - 1]!;
    if (jS !== undefined) nA[0] = jS;
    if (jE !== undefined) nB[k - 1] = jE;
    for (let q = 0; q < k; q++) {
      const a = at[q]!, e = at[q + 1]!, c = chordN[q]!, u: Vec = [c[1], -c[0]], F = pl.w[q]!;
      const fpts = cutPl(s.pts, cum, pos[q]!, pos[q + 1]!);
      let ext = 0.5;
      for (const v of fpts) ext = Math.max(ext, 0.5 - dot(c, sub(v, a)));
      const na = nA[q]!, nb = nB[q]!;
      const { quad, bb: qb } = stripQuad(a, e, na, nb, ext, stripDepth(pl.slots[q]!.rank));
      const sl = pl.slots[q]!;
      plots.push({ series: sidx, sub: subOf[q]!, idx: q, rank: sl.rank, household: sl.household, ...(sl.wealth !== undefined ? { wealth: sl.wealth } : {}), si: s.si, pts: fpts, a, e, nA: na, nB: nb, c, u, F, quad, bb: qb, relaxed: pl.relaxed, ext, nA0: q === 0 ? nA00 : na, nB0: q === k - 1 ? nB00 : nb, mid: pointAt(s.pts, (pos[q]! + pos[q + 1]!) / 2, cum).pt, piece: null, frontLen: 0, jStart: q === 0 && jS !== undefined ? sidx : -1, jEnd: q === k - 1 && jE !== undefined ? (sidx + 1) % sers.length : -1 });
    }
  });
  if (plots.length === 0) {
    stats.noFrontBlocks++; stats.yards++;
    return [{ id: `${pre}.y0`, polygon: B, kind: "yard", garden: true, unbuildable: true, marketRow: false, ribbon: false, frontSi: -1, front: null, widthM: 0, frontM: 0, side: -1 }];
  }
  stats.strips += plots.length;
  // Ownership: a point belongs to the plot whose street line is nearer (other series: the bisector of the chord lines);
  // within one series, a strip stays between the side lines of the plots round it.
  const dP = (p: SPlot, x: Vec): number => dot(p.c, sub(x, p.a));
  const aimOf = (rank: number): number => DEPTH_AIM_M[Math.min(4, Math.max(1, rank)) - 1]!;
  const own = (): void => { for (const p of plots) {
    let cell: Vec[] = ccw(p.quad);
    for (const q of plots) {
      if (q === p || cell.length < 3 || !bbTouch(p.bb, q.bb, 0) || !satMeet(p.quad, q.quad, 1e-9)) continue;
      if ((p.jEnd >= 0 && p.jEnd === q.jStart) || (p.jStart >= 0 && p.jStart === q.jEnd)) continue;
      if (q.series === p.series && q.sub === p.sub) {
        if (Math.abs(q.idx - p.idx) <= 1) continue;
        if (q.idx > p.idx) { const t: Vec = [q.nA[1], -q.nA[0]]; cell = clipHalf(cell, (x) => dot(t, sub(x, q.a))); }
        else { const t: Vec = [q.nB[1], -q.nB[0]]; cell = clipHalf(cell, (x) => -dot(t, sub(x, q.e))); }
      } else if (blk.marketRow && dP(q, p.mid) >= -FACING_M && dP(p, q.mid) >= -FACING_M && (inp.streets[p.si]!.role === "plaza") !== (inp.streets[q.si]!.role === "plaza") && dot(p.c, q.c) > -0.6) {
        // Market-ring corner (§6.5.1 step 7): the plaza plots own everything but the main plots' strip of MARKET_CORNER_M
        // beside the corner square, so they run full depth and no bisector wedge forms.
        const [pl, mn] = inp.streets[p.si]!.role === "plaza" ? [p, q] : [q, p];
        const beyond = dP(mn, pl.mid) >= MARKET_CORNER_M;
        if (beyond) cell = clipHalf(cell, p === pl ? (x) => MARKET_CORNER_M - dP(mn, x) : (x) => dP(mn, x) - MARKET_CORNER_M);
        else cell = clipHalf(cell, p === pl ? (x) => dP(pl, x) - MARKET_CORNER_M : (x) => MARKET_CORNER_M - dP(pl, x));
      } else if (dP(q, p.mid) >= -FACING_M && dP(p, q.mid) >= -FACING_M) cell = clipHalf(cell, (x) => dP(p, x) / aimOf(p.rank) - dP(q, x) / aimOf(q.rank));
      else {
        // Not facing (a reflex corner: one frontage lies behind the other's street line): the lower plot's side line
        // nearer the other plot separates them.
        const [lo, hi] = q.series < p.series || (q.series === p.series && q.idx < p.idx) ? [q, p] : [p, q];
        const tA: Vec = [lo.nA[1], -lo.nA[0]], tB: Vec = [lo.nB[1], -lo.nB[0]];
        const useA = Math.abs(dot(tA, sub(hi.mid, lo.a))) < Math.abs(dot(tB, sub(hi.mid, lo.e)));
        // Inside lo: along(tA) ≥ 0 from a, along(tB) ≤ 0 from e.
        const f = useA ? (x: Vec): number => -dot(tA, sub(x, lo.a)) : (x: Vec): number => dot(tB, sub(x, lo.e));
        if (hi === p) cell = clipHalf(cell, (x) => -f(x));
        else cell = clipHalf(cell, f);
      }
    }
    if (cell.length < 3 || Math.abs(polygonArea({ outer: cell })) < 1e-6) continue;
    const pieces = clipConvexExact(B, cleanCell(cell));
    // The piece on the plot's own frontage.
    let best: Polygon | null = null, bl = 0.25;
    for (const pc of pieces) {
      let L = 0;
      const o = pc.outer;
      for (let i = 0; i < o.length; i++) {
        const v = o[i]!, w = o[(i + 1) % o.length]!, m: Vec = [(v[0] + w[0]) / 2, (v[1] + w[1]) / 2];
        if (distPolyline(m, p.pts) < 0.01) L += dst(v, w);
      }
      if (L > bl) { bl = L; best = pc; }
    }
    p.piece = best; p.frontLen = bl;
  } };
  own();
  // A junction pair whose pieces share no side (the street bends at the corner, so nearer-street-line ownership leaves
  // remainder between them) is no corner plot: both get their own street normals back (a plot's sides stay within
  // PLOT_FAN_MAX_DEG) and ownership runs again.
  // The check repeats after each ownership rerun: a rerun can drop a partner's piece, which breaks a pair kept before.
  for (let pass = 0; pass < 6; pass++) {
  let rerun = false;
  for (const p of plots) {
    if (p.jEnd < 0) continue;
    const q = plots.find((x) => x.jStart === p.jEnd);
    if (q === undefined) {
      p.nB = p.nB0; p.jEnd = -1;
      const sq = stripQuad(p.a, p.e, p.nA, p.nB, p.ext, stripDepth(p.rank));
      p.quad = sq.quad; p.bb = sq.bb;
      rerun = true;
      continue;
    }
    if (p.piece !== null && q.piece !== null && sharedLen(p.piece.outer, q.piece.outer) >= 0.5) continue;
    for (const [x, side] of [[p, "B"], [q, "A"]] as const) {
      if (side === "A") { x.nA = x.nA0; x.jStart = -1; } else { x.nB = x.nB0; x.jEnd = -1; }
      const sq = stripQuad(x.a, x.e, x.nA, x.nB, x.ext, stripDepth(x.rank));
      x.quad = sq.quad; x.bb = sq.bb;
    }
    rerun = true;
  }
  // A junction normal with no partner series ending there (the other side's series is absent) is no corner: the
  // plot keeps its own street normal, or it would fan past PLOT_FAN_MAX_DEG.
  for (const q of plots) {
    if (q.jStart < 0 || plots.some((p) => p.jEnd === q.jStart)) continue;
    q.nA = q.nA0; q.jStart = -1;
    const sq = stripQuad(q.a, q.e, q.nA, q.nB, q.ext, stripDepth(q.rank));
    q.quad = sq.quad; q.bb = sq.bb;
    rerun = true;
  }
  if (!rerun) break;
  for (const p of plots) p.piece = null;
  own();
  }
  // Market ring (Step 32b2): a plaza-front apex triangle (area under MARKET_APEX_M2, mean depth under 25 m) is
  // no plot: its land joins the remainder, which the plots whose backs touch it share (§6.5.1 step 8, Remainders).
  const live = plots.filter((p) => p.piece !== null && !(blk.marketRow && inp.streets[p.si]!.role === "plaza" && polygonArea(p.piece) < MARKET_APEX_M2 && polygonArea(p.piece) / Math.max(0.5, p.frontLen) < 25));
  // Exact remainder: the part ring and the plot pieces on one vertex table; ring edges no plot covers and plot edges
  // with no plot across them bound the remainder.
  const W1 = weldRings([r, ...live.map((p) => ccw(p.piece!.outer))]);
  const cntP = new Map<string, number>(), ownerOfEdge = new Map<string, number>();
  live.forEach((_, k) => { const rr = W1.rings[k + 1]!; for (let q = 0; q < rr.length; q++) { const kk = ekey(rr[q]!, rr[(q + 1) % rr.length]!); cntP.set(kk, (cntP.get(kk) ?? 0) + 1); ownerOfEdge.set(kk, k); } });
  const shared = new Map<string, number>();
  const addShared = (x: number, y: number, l: number): void => { const kk = x < y ? `${x},${y}` : `${y},${x}`; shared.set(kk, (shared.get(kk) ?? 0) + l); };
  const Bset = new Set<string>(), remE: DEdge[] = [];
  const br = W1.rings[0]!;
  for (let q = 0; q < br.length; q++) Bset.add(ekey(br[q]!, br[(q + 1) % br.length]!));
  for (let q = 0; q < br.length; q++) { const a = br[q]!, b = br[(q + 1) % br.length]!; if (!cntP.has(ekey(a, b))) remE.push({ a, b, tag: -1 - W1.src[0]![q]! }); }
  live.forEach((_, k) => {
    const rr = W1.rings[k + 1]!;
    for (let q = 0; q < rr.length; q++) {
      const a = rr[q]!, b = rr[(q + 1) % rr.length]!;
      const o = ownerOfEdge.get(ekey(b, a));
      if (o !== undefined) { if (o > k) addShared(k, o, dst(W1.pts[a]!, W1.pts[b]!)); continue; }
      if (!Bset.has(ekey(a, b))) remE.push({ a: b, b: a, tag: k });
    }
  });
  let rem = traceEdges(W1.pts, remE);
  const Btot = polygonArea(B), Ptot = live.reduce((t, p) => t + polygonArea(p.piece!), 0);
  if (rem !== null && (rem.some((x) => x.area < -1e-9) || Math.abs(rem.reduce((t, x) => t + x.area, 0) - (Btot - Ptot)) > 1e-3 * Math.max(1, Btot))) rem = null;
  // Corner plots (RESEARCH §4.1) and V apices: a shallow plot (mean depth under CORNER_SHALLOW_M) joins a touching plot,
  // a shallow one of another series first; the owner is the higher rank, then the longer frontage.
  const grp = live.map((_, k) => k);
  const find = (k: number): number => { while (grp[k] !== k) k = grp[k] = grp[grp[k]!]!; return k; };
  const gA = live.map((p) => polygonArea(p.piece!)), gF = live.map((p) => p.frontLen);
  const gSeries = live.map((p) => new Set([p.series])), gFrontOf = live.map((p) => new Map([[p.series, p.F]]));
  const gOwner = live.map((_, k) => k), gV = live.map(() => false), gCorner = live.map(() => false), gResid = live.map(() => false);
  // A corner group's depth is taken against its longest frontage (a square corner plot is not shallow).
  // In a market-row block a plaza-front group under MARKET_SHALLOW_M mean depth is a corner remnant too (§6.5.1 step 7, market-ring corners).
  const shallow = (k: number): boolean => gA[k]! / Math.max(0.5, ...gFrontOf[k]!.values()) < (blk.marketRow && inp.streets[live[gOwner[k]!]!.si]!.role === "plaza" ? MARKET_SHALLOW_M : CORNER_SHALLOW_M);
  const pairs = [...shared.entries()].map(([kk, l]) => { const [x, y] = kk.split(",").map(Number); return { x: x!, y: y!, l }; });
  const unite = (k: number, j: number, other: boolean): void => {
    const oa = live[gOwner[k]!]!, ob = live[gOwner[j]!]!;
    const fa = gFrontOf[k]!.get(oa.series)!, fb = gFrontOf[j]!.get(ob.series)!;
    let ownK = oa.rank < ob.rank || (oa.rank === ob.rank && (fa > fb || (fa === fb && gOwner[k]! < gOwner[j]!)));
    // Market ring (Step 32b2): a plaza-front remnant under MARKET_SHALLOW_M that joins a deeper plot never owns the result,
    // so the merged plot's depth is measured from the deeper frontage (its sliver arm is not its front).
    if (blk.marketRow) {
      const sh = (g: number, o: typeof oa): boolean => inp.streets[o.si]!.role === "plaza" && gA[g]! / Math.max(0.5, ...gFrontOf[g]!.values()) < MARKET_SHALLOW_M;
      const sk = sh(k, oa), sj = sh(j, ob);
      if (sk !== sj) ownK = !sk;
    }
    if (other && dot(oa.c, ob.c) < COS_V) gV[k] = gV[j] = true;
    const root = Math.min(k, j), dead = Math.max(k, j);
    grp[dead] = root;
    gA[root] = gA[k]! + gA[j]!; gF[root] = gF[k]! + gF[j]!;
    const fr = new Map(gFrontOf[k]!); for (const [s0, f] of gFrontOf[j]!) fr.set(s0, (fr.get(s0) ?? 0) + f);
    gFrontOf[root] = fr; gSeries[root] = new Set([...gSeries[k]!, ...gSeries[j]!]);
    gOwner[root] = ownK ? gOwner[k]! : gOwner[j]!;
    gV[root] = gV[k]! || gV[j]!; gCorner[root] = gCorner[k]! || gCorner[j]! || other; gResid[root] = gResid[k]! || gResid[j]! || !other;
  };
  // Corner plots: the two plots on a street corner's bisector are one plot; on a bend of one street, only when a side
  // would fan past PLOT_FAN_MAX_DEG.
  const sharedOf = (x: number, y: number): number => shared.get(x < y ? `${x},${y}` : `${y},${x}`) ?? 0;
  live.forEach((p, k) => {
    if (p.jEnd < 0) return;
    const j = live.findIndex((q) => q.jStart === p.jEnd);
    if (j < 0 || sharedOf(k, j) < 0.5 || find(k) === find(j)) return;
    const q = live[j]!;
    if (p.si === q.si && dot(p.nA, p.nB) >= COS_FAN && dot(q.nA, q.nB) >= COS_FAN) return;
    unite(find(k), find(j), true);
  });
  for (let changed = true; changed; ) {
    changed = false;
    for (let k0 = 0; k0 < live.length; k0++) {
      const k = find(k0);
      if (k !== k0 || !shallow(k)) continue;
      const nb = new Map<number, number>();
      for (const pr of pairs) { const a = find(pr.x), b = find(pr.y); if (a === b) continue; if (a === k) nb.set(b, (nb.get(b) ?? 0) + pr.l); else if (b === k) nb.set(a, (nb.get(a) ?? 0) + pr.l); }
      let bj = -1, bs = -1;
      for (const [j, l] of [...nb.entries()].sort((x, y) => x[0] - y[0])) {
        if (l <= 1.5 || (gF[j]! + gF[k]! > CORNER_MAX_FRONT_M && !(blk.marketRow && shallow(k) && gA[k]! / Math.max(0.5, ...gFrontOf[k]!.values()) < MARKET_SHALLOW_M && inp.streets[live[gOwner[k]!]!.si]!.role === "plaza"))) continue;
        // Only a plot of another series makes a corner plot; a same-series merge would be a plot wider than the module
        // (≥ 12 m) that is no corner. A shallow plot with no such neighbour stays (unbuildable ones merge in §6.6).
        const other = [...gSeries[j]!].some((s) => !gSeries[k]!.has(s));
        if (!other && !(blk.marketRow && gA[k]! / Math.max(0.5, ...gFrontOf[k]!.values()) < MARKET_SHALLOW_M && inp.streets[live[gOwner[k]!]!.si]!.role === "plaza")) continue;
        const sc = 4 + (shallow(j) ? 2 : 0) + l / 1e4;
        if (sc > bs) { bs = sc; bj = j; }
      }
      if (bj < 0) continue;
      unite(k, bj, [...gSeries[bj]!].some((s0) => !gSeries[k]!.has(s0)));
      changed = true;
    }
  }
  // Regions: plot pieces, then the remainder split among the plots whose backs touch it (nearest back line).
  interface Reg { ring: Vec[]; owner: number; plot: number }
  const regs: Reg[] = live.map((p, k) => ({ ring: ccw(p.piece!.outer), owner: find(k), plot: k }));
  const crofts: { ring: Vec[]; si: number; frontL: number; a: Vec; u: Vec }[] = [];
  // Land beyond the depth cap with no street to front a croft (§6.5.1 step 8): shared among the neighbouring plots, a yard only when none takes it.
  const capBacks: Polygon[] = [];
  const yards: Polygon[] = [];
  const croftSt = (bi: number): number => (near[bi]! >= 0 && seriesOfEdge[bi]! < 0 && !throughQuay.includes(bi) ? near[bi]! : -1);
  if (rem === null) {
    stats.traceFallback++;
    for (const pc of difference(B, ...live.map((p) => p.piece!))) yards.push(pc);
  } else for (const R of rem) {
    const ring = R.ring.map((i) => W1.pts[i]!);
    if (R.area < 1e-9) continue;
    const by = new Map<number, number>(), cst = new Map<number, number>();
    R.ring.forEach((v, q) => {
      const w = R.ring[(q + 1) % R.ring.length]!, l = dst(W1.pts[v]!, W1.pts[w]!), t = R.tags[q]!;
      if (t >= 0) { const o = find(t); by.set(o, (by.get(o) ?? 0) + l); }
      else { const s = croftSt(-1 - t); if (s >= 0) cst.set(s, (cst.get(s) ?? 0) + l); }
    });
    // Remainder beyond the strips that touches a street no series fronts: a croft fronting it.
    const cs = [...cst.entries()].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0];
    // A croft no sound footprint fits (a wide field behind a narrow neck on the street) is split among the backs instead.
    if (cs !== undefined && cs[1] >= CROFT_MIN_W_M && R.area >= CROFT_MIN_W_M * CROFT_MIN_W_M && isSimpleRing(ring) && compactLot(ring) && canHostBuilding({ outer: ccw(ring) }, inp.streets[cs[0]]!.pl)) {
      let a: Vec = ring[0]!, u: Vec = [1, 0], bl = 0;
      R.ring.forEach((v, q) => { const t = R.tags[q]!; if (t < 0 && croftSt(-1 - t) === cs[0]) { const p0 = W1.pts[v]!, p1 = W1.pts[R.ring[(q + 1) % R.ring.length]!]!; if (dst(p0, p1) > bl) { bl = dst(p0, p1); a = p0; u = norm(sub(p1, p0)); } } });
      crofts.push({ ring, si: cs[0], frontL: cs[1], a, u });
      continue;
    }
    const owners = [...by.entries()].filter(([, l]) => l >= 0.5).sort((x, y) => x[0] - y[0]);
    if (by.size === 0) { stats.noOwner++; yards.push({ outer: ring }); continue; }
    // A ring the exact clip cannot take (it nearly touches itself) goes whole to one plot.
    if (owners.length < 2 || R.area < 1 || !isSimpleRing(ring)) {
      const o = [...by.entries()].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0]![0];
      // A tree of slivers is nobody's back land (Step 30j): it stays a garden yard.
      if (!compactLot(ring)) { stats.yards++; capBacks.push({ outer: ring }); continue; }
      // Step 31b2i: one plot never takes more than REMAINDER_PLOT_MAX_M2 of a remainder whole (a 5 000 m2 shop-house was demolished
      // whole by a planned boulevard); the rest goes to the cap-back pass (a neighbour whose union stays compact, else a yard).
      if (R.area > REMAINDER_PLOT_MAX_M2) { stats.yards++; capBacks.push({ outer: ring }); continue; }
      regs.push({ ring, owner: o, plot: -1 }); stats.remWhole++; continue;
    }
    // Back line of each owner: its longest edge on the remainder; signed distance into the remainder.
    const lines = owners.map(([o]) => {
      let a: Vec = [0, 0], b: Vec = [1, 0], bl = -1;
      R.ring.forEach((v, q) => { if (R.tags[q]! >= 0 && find(R.tags[q]!) === o) { const p0 = W1.pts[v]!, p1 = W1.pts[R.ring[(q + 1) % R.ring.length]!]!; if (dst(p0, p1) > bl) { bl = dst(p0, p1); a = p0; b = p1; } } });
      const d = norm(sub(b, a));
      return { o, a, nIn: perp(d), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Vec };
    });
    // Ties (two backs on one line) are broken by the backs' midpoints: owner i minimises its back distance plus
    // TIE_W·|x − m_i|²/2, so every pairwise cut is the difference of two such functions (linear) and the cells tile R.
    const TIE_W = 1e-4;
    const big: Vec[] = [[x0 - 1e3, y0 - 1e3], [x1 + 1e3, y0 - 1e3], [x1 + 1e3, y1 + 1e3], [x0 - 1e3, y1 + 1e3]];
    let got = 0;
    for (const ln of lines) {
      let cell = big;
      for (const l2 of lines) {
        if (l2 === ln) continue;
        const mm: Vec = [(ln.m[0] + l2.m[0]) / 2, (ln.m[1] + l2.m[1]) / 2], dm = sub(l2.m, ln.m);
        cell = clipHalf(cell, (x) => dot(ln.nIn, sub(x, ln.a)) - dot(l2.nIn, sub(x, l2.a)) + TIE_W * dot(dm, sub(x, mm)));
      }
      if (cell.length < 3) continue;
      const pcs = clipConvexExact({ outer: ring }, cleanCell(cell)).filter((pc) => polygonArea(pc) > 1e-9);
      for (const pc of pcs) { if (compactLot(pc.outer)) regs.push({ ring: ccw(pc.outer), owner: ln.o, plot: -1 }); else capBacks.push(pc); }
      if (pcs.length > 0) got++;
    }
    if (got >= 2) stats.remSplit++; else stats.remWhole++;
  }
  // Each owner's land, traced from all its regions (shared edges cancel); a detached piece joins the neighbour it shares
  // most boundary with, a hole's land joins the owner round it.
  const ownerIds = [...new Set(regs.map((x) => x.owner))].sort((x, y) => x - y);
  let result = new Map<number, Vec[]>();
  for (let round = 0; ; round++) {
    // Round 9 gives detached pieces no neighbour takes to yards; round 10 only traces (anything still detached: a yard).
    const last = round >= 9, final = round >= 10;
    const W2 = weldRings(regs.map((x) => x.ring));
    const edgesOf = new Map<number, DEdge[]>();
    regs.forEach((x, k) => { const rr = W2.rings[k]!; let l = edgesOf.get(x.owner); if (l === undefined) edgesOf.set(x.owner, (l = [])); for (let q = 0; q < rr.length; q++) l.push({ a: rr[q]!, b: rr[(q + 1) % rr.length]!, tag: k }); });
    const moves = new Map<number, number>();
    result = new Map();
    // Phase 1: each owner's rings and its main ring (on the owner plot's frontage, else the largest).
    const mainEdge = new Map<string, number>();
    const detached: { o: number; ring: number[]; tags: number[] }[] = [];
    for (const o of ownerIds) {
      const es = edgesOf.get(o) ?? [];
      const ks = new Set<string>();
      for (const e of es) ks.add(ekey(e.a, e.b));
      const keep = es.filter((e) => !ks.has(ekey(e.b, e.a)));
      if (keep.length === 0) continue;
      const rings = traceEdges(W2.pts, keep);
      const fp = live[gOwner[o]!]!;
      if (rings === null) {
        // Cannot happen with consistent edges; the owner keeps its frontage piece, its other regions become yards.
        stats.traceFallback++;
        result.set(o, ccw(fp.piece!.outer));
        regs.forEach((x, k) => { if (x.owner === o && x.plot !== gOwner[o]) moves.set(k, -1); });
        continue;
      }
      const outer = rings.filter((x) => x.area > 1e-9), holes = rings.filter((x) => x.area < -1e-9);
      if (outer.length === 0) continue;
      const onFront = (x: { ring: number[] }): number => { let L = 0; for (let q = 0; q < x.ring.length; q++) { const v = W2.pts[x.ring[q]!]!, w = W2.pts[x.ring[(q + 1) % x.ring.length]!]!; if (distPolyline([(v[0] + w[0]) / 2, (v[1] + w[1]) / 2], fp.pts) < 0.01) L += dst(v, w); } return L; };
      outer.sort((x, y) => onFront(y) - onFront(x) || y.area - x.area);
      const main = outer[0]!;
      result.set(o, main.ring.map((i) => W2.pts[i]!));
      for (let q = 0; q < main.ring.length; q++) mainEdge.set(ekey(main.ring[q]!, main.ring[(q + 1) % main.ring.length]!), o);
      for (const x of outer.slice(1)) detached.push({ o, ring: x.ring, tags: x.tags });
      for (const h of holes) {
        const hr = h.ring.map((i) => W2.pts[i]!);
        regs.forEach((x, k) => { if (x.owner !== o && pointInPolygon(areaCentroid({ outer: W2.rings[k]!.map((i) => W2.pts[i]!) }), { outer: hr })) moves.set(k, o); });
      }
    }
    // Phase 2: a detached piece joins the owner whose main ring it shares most boundary with (none on the last round: a yard).
    const stuck: Vec[][] = [];
    for (const x of detached) {
      const cnt = new Map<number, number>();
      x.ring.forEach((v, q) => { const w = x.ring[(q + 1) % x.ring.length]!, oo = mainEdge.get(ekey(w, v)); if (oo !== undefined && oo !== x.o) cnt.set(oo, (cnt.get(oo) ?? 0) + dst(W2.pts[v]!, W2.pts[w]!)); });
      const to = [...cnt.entries()].sort((p, q) => q[1] - p[1] || p[0] - q[0])[0];
      if (final || (to === undefined && !last)) { stuck.push(x.ring.map((i) => W2.pts[i]!)); continue; }
      for (const t of new Set(x.tags)) if (regs[t]!.owner === x.o) moves.set(t, to === undefined ? -1 : to[0]);
    }
    // Nothing moves any more: a detached piece no owner's main ring borders is a yard (never dropped).
    if (moves.size === 0 || final) { for (const y of stuck) { yards.push({ outer: y }); stats.noOwner++; } break; }
    for (const [k, o] of moves) {
      if (o < 0) { yards.push({ outer: regs[k]!.ring }); stats.noOwner++; }
      regs[k]!.owner = o;
    }
    for (let k = regs.length - 1; k >= 0; k--) if (regs[k]!.owner < 0) regs.splice(k, 1);
  }
  // Emission. Plots deeper than the cap whose back meets a street no series fronts give that back to a croft.
  const res: PartOut[] = [];
  let pk = 0;
  for (const o of ownerIds) {
    let ringV = result.get(o);
    if (ringV === undefined) continue;
    const p = live[gOwner[o]!]!;
    let poly: Polygon = { outer: ringV };
    // Step 31b2: a plot that took remainder pieces and reads as a body with a hair-thin tail (area / hull under HAIR_HULL_MIN) keeps its own
    // strip pieces; what it took goes to the cap-back pass (a neighbour whose union stays compact, else a yard).
    if (hullRatio(ringV) < HAIR_HULL_MIN) {
      const own = union(...live.filter((_, k) => find(k) === o).map((x) => ({ outer: ccw(x.piece!.outer) })));
      if (own.length === 1 && (own[0]!.holes ?? []).length === 0 && isSimpleRing(own[0]!.outer) && hullRatio(own[0]!.outer) > hullRatio(ringV)) {
        const rest = differencePieces(poly, own).filter((f) => polygonArea(f) > 0.05);
        poly = { outer: ccw(own[0]!.outer) }; ringV = poly.outer;
        for (const f of rest) capBacks.push({ outer: ccw(f.outer) });
      }
    }
    // Step 31b2i: what is left is still a hair-thin strip (a sliver between a churchyard and the plots' backs): no plot, the land goes
    // to the cap-back pass (a neighbour whose union stays compact, else a yard).
    if (hullRatio(ringV) < PLOT_HULL_FLOOR && Math.abs(polygonArea({ outer: ringV })) < PLOT_HULL_FLOOR_AREA_M2) { stats.yards++; capBacks.push({ outer: ccw(ringV) }); continue; }
    const dmax = Math.max(...ringV.map((v) => dot(p.c, sub(v, p.a))));
    const cap = capOf(p.rank);
    if (dmax > cap + CROFT_MIN_W_M && throughQuay.length === 0) {
      const h = (x: Vec): number => cap - dot(p.c, sub(x, p.a));
      const back = clipHalfPieces(ringV, h, p.u), frontP = clipHalfPieces(ringV, (x) => -h(x), [-p.u[0], -p.u[1]]);
      if (back !== null && frontP !== null && back.length === 1 && frontP.length === 1) {
        const bk = back[0]!;
        const cst = new Map<number, { l: number; a: Vec; u: Vec }>();
        for (let q = 0; q < bk.length; q++) {
          const v = bk[q]!, w = bk[(q + 1) % bk.length]!, m: Vec = [(v[0] + w[0]) / 2, (v[1] + w[1]) / 2];
          for (let i = 0; i < n; i++) { const s = croftSt(i); if (s < 0 || distPointSegment(m, r[i]!, r[(i + 1) % n]!) > 1e-4) continue; const c0 = cst.get(s) ?? { l: 0, a: v, u: norm(sub(w, v)) }; c0.l += dst(v, w); cst.set(s, c0); break; }
        }
        const cs = [...cst.entries()].sort((x, y) => y[1].l - x[1].l || x[0] - y[0])[0];
        if (cs !== undefined && cs[1].l >= CROFT_MIN_W_M && Math.abs(polygonArea({ outer: bk })) >= CROFT_MIN_W_M * CROFT_MIN_W_M && canHostBuilding({ outer: ccw(bk) }, inp.streets[cs[0]]!.pl)) {
          crofts.push({ ring: ccw(bk), si: cs[0], frontL: cs[1].l, a: cs[1].a, u: cs[1].u });
          poly = { outer: ccw(frontP[0]!) };
        } else if (compactLot(frontP[0]!)) {
          // No street to front a croft: land beyond the depth cap is no plot's back (Step 30j1), it stays a garden yard.
          poly = { outer: ccw(frontP[0]!) };
          for (const b2 of back) if (Math.abs(polygonArea({ outer: b2 })) > 1e-6) capBacks.push({ outer: ccw(b2) });
        }
      }
    }
    let backAt: Vec | undefined;
    let bestB = 1.5;
    // A through plot carries a street range and a quay-end warehouse (§6.6): a sliver or a small plot is no through plot (Step 30i).
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    for (const v of poly.outer) { bx0 = Math.min(bx0, v[0]); by0 = Math.min(by0, v[1]); bx1 = Math.max(bx1, v[0]); by1 = Math.max(by1, v[1]); }
    const pa = Math.abs(polygonArea(poly));
    if (pa < THROUGH_MIN_AREA_M2 || pa > THROUGH_MAX_AREA_M2 || hullRatio(poly.outer) < THROUGH_HULL_MIN || pa / Math.max(bx1 - bx0, by1 - by0) < THROUGH_MIN_SPAN_M) bestB = Infinity;
    for (const i of throughQuay) {
      // The plot's quay-end side lies within THROUGH_REACH_M of the quay edge (strip ends need not be collinear with it).
      let l = 0;
      for (let q = 0; q < poly.outer.length; q++) {
        const v = poly.outer[q]!, w = poly.outer[(q + 1) % poly.outer.length]!;
        if (distPointSegment(v, r[i]!, r[(i + 1) % n]!) <= THROUGH_REACH_M && distPointSegment(w, r[i]!, r[(i + 1) % n]!) <= THROUGH_REACH_M) l += dst(v, w);
      }
      if (l >= bestB) { bestB = l; // The quay point the plot's quay end reaches: its vertex nearest the edge.
        let bv = poly.outer[0]!, bdv = Infinity;
        for (const v of poly.outer) { const dv = distPointSegment(v, r[i]!, r[(i + 1) % n]!); if (dv < bdv) { bdv = dv; bv = v; } }
        backAt = bv;
      }
    }
    const fr = gFrontOf[o]!;
    const corner = gCorner[o]!, owner = p;
    let cornerSi: number | undefined, cornerAt: Vec | undefined;
    if (corner) {
      let bs = -1, bl = -1;
      for (const [s, f] of fr) if (s !== owner.series && f > bl) { bl = f; bs = s; }
      if (bs >= 0) {
        const q = live.filter((x, k) => find(k) === o && x.series === bs).sort((x, y) => x.idx - y.idx)[0]!;
        cornerSi = q.si; cornerAt = [(q.a[0] + q.e[0]) / 2, (q.a[1] + q.e[1]) / 2];
        stats.corners++;
        if (gV[o]) stats.vApex++;
      }
    } else if (gResid[o]) stats.residual++;
    const members = live.filter((_, k) => find(k) === o);
    const fan = Math.max(...members.map((x) => (acos(Math.max(-1, Math.min(1, dot(x.nA, x.nB)))) * 180) / Math.PI));
    if (cornerSi === undefined) stats.maxFanDeg = Math.max(stats.maxFanDeg, fan);
    res.push({
      id: `${pre}.p${pk++}`, polygon: poly, kind: "plot", garden: false,
      marketRow: blk.marketRow && inp.streets[owner.si]!.role === "plaza", ribbon: false, frontSi: owner.si,
      front: { a: owner.a, u: owner.u, nn: owner.c }, widthM: fr.get(owner.series)!, frontM: frontage(poly, inp.streets[owner.si]!), side: owner.series,
      rank: owner.rank, ...(backAt !== undefined ? { backAt } : {}), ...(owner.household !== undefined ? { household: owner.household } : {}), ...(owner.wealth !== undefined ? { wealth: owner.wealth } : {}), ...(cornerSi === undefined ? { fanDeg: fan } : {}), ...(owner.relaxed ? { relaxed: true } : {}),
      ...(cornerSi !== undefined ? { corner: cornerSi, cornerAt: cornerAt! } : {}), ...(gV[o] && cornerSi !== undefined ? { vApex: true } : {}),
      ...(!corner && gResid[o] ? { residual: true } : {}),
    });
  }
  crofts.forEach((c, q) => {
    stats.crofts++;
    const poly: Polygon = { outer: c.ring };
    res.push({ id: `${pre}.c${q}`, polygon: poly, kind: "plot", garden: false, marketRow: false, ribbon: false, frontSi: c.si, front: { a: c.a, u: c.u, nn: perp(c.u) }, widthM: c.frontL, frontM: frontage(poly, inp.streets[c.si]!), side: -1, rank: 4, household: "cottage", croft: true });
  });
  // A plot never grows deeper than the cap by what it takes (no household far from its street).
  // Step 31b2h: a 2 m grid of interior samples decides most plots without a polygon difference: none beyond the reach is
  // fine, far samples worth more than 3x the allowance are not; only the border cases take the exact difference.
  const sampleReach = (poly: Polygon): boolean | null => {
    reachSegs ??= nearSegs(inp.streets, bbox(B));
    const lim = PLOT_REACH_M * 1.04 * 0.99, lim2 = lim * lim, st = 2, bb = bbox(poly);
    let far = 0;
    for (let x = bb[0] + st / 2; x < bb[2]; x += st) for (let y = bb[1] + st / 2; y < bb[3]; y += st) {
      const q: Vec = [x, y];
      if (!pointInPolygon(q, poly)) continue;
      let ok = false;
      for (const [a, b] of reachSegs) { const d = distPointSegment(q, a, b); if (d * d <= lim2) { ok = true; break; } }
      if (!ok && ++far * st * st > 1.3 * REACH_FAR_M2) return false;
    }
    return far * st * st <= 0.7 * REACH_FAR_M2 ? true : null;
  };
  const reachOk = (poly: Polygon): boolean => withinReach(poly.outer) || (sampleReach(poly) ?? differencePieces(poly, reachCovering(poly)).reduce((t, f) => t + polygonArea(f), 0) <= REACH_FAR_M2);
  // Step 31b2b: a join may widen a plot only so far along its frontage (a 10 m front never takes a back that touches its street at a corner).
  const lateralOk = (q: PartOut, poly: Polygon, k = LATERAL_K1, c = LATERAL_SLACK1_M): boolean => {
    if (q.front === null || q.front === undefined) return true;
    let lo = Infinity, hi = -Infinity;
    for (const v of poly.outer) { const t = dot(q.front.u, sub(v, q.front.a)); lo = Math.min(lo, t); hi = Math.max(hi, t); }
    // A plot already wider than its strip (earlier joins) may grow by 80% of what it has, so a field behind it is not refused for the width it already holds.
    let l0 = Infinity, h0 = -Infinity;
    for (const v of q.polygon.outer) { const t = dot(q.front.u, sub(v, q.front.a)); l0 = Math.min(l0, t); h0 = Math.max(h0, t); }
    return hi - lo <= Math.max(k * q.widthM + c, 1.8 * (h0 - l0) + 6);
  };
  const depthOk = (q: PartOut, poly: Polygon): boolean => lateralOk(q, poly, LATERAL_K1, LATERAL_SLACK1_M) && (q.front === null || q.front === undefined || Math.max(...poly.outer.map((v) => dot(q.front!.nn, sub(v, q.front!.a)))) <= capOf(q.rank ?? 4) + 2 * CROFT_MIN_W_M);
  // Each cap back joins the neighbouring plot it shares most boundary with (union simple and compact); else it is a yard.
  for (let pass = 0; pass < 4 && capBacks.length > 0; pass++) {
    const rest: Polygon[] = [];
    for (const bk of capBacks) {
      // Neighbours by shared boundary, longest first (ties by index); the first whose union passes takes the back (Step 30k4: the unions of
      // the losing candidates were most of the partition time). A bounding-box test skips the far plots (snap 0.15 m, collinear 1e-4 m).
      let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
      for (const v of bk.outer) { bx0 = Math.min(bx0, v[0]); by0 = Math.min(by0, v[1]); bx1 = Math.max(bx1, v[0]); by1 = Math.max(by1, v[1]); }
      const cands: { k: number; sb: Polygon; sh: number }[] = [];
      res.forEach((q, k) => {
        if (q.kind !== "plot" || q.garden) return;
        for (const v of q.polygon.outer) if (v[0] >= bx0 - 0.5 && v[0] <= bx1 + 0.5 && v[1] >= by0 - 0.5 && v[1] <= by1 + 0.5) { cands.push({ k, sb: bk, sh: 0 }); return; }
        // No vertex in the box: the plot may still span it; test its own box.
        let qx0 = Infinity, qy0 = Infinity, qx1 = -Infinity, qy1 = -Infinity;
        for (const v of q.polygon.outer) { qx0 = Math.min(qx0, v[0]); qy0 = Math.min(qy0, v[1]); qx1 = Math.max(qx1, v[0]); qy1 = Math.max(qy1, v[1]); }
        if (qx0 <= bx1 + 0.5 && qx1 >= bx0 - 0.5 && qy0 <= by1 + 0.5 && qy1 >= by0 - 0.5) cands.push({ k, sb: bk, sh: 0 });
      });
      for (const c of cands) { c.sb = snapTo(bk, res[c.k]!.polygon.outer); c.sh = sharedLen(res[c.k]!.polygon.outer, c.sb.outer); }
      const ranked = cands.filter((c) => c.sh >= 1).sort((a, b) => b.sh - a.sh || a.k - b.k);
      let best: { k: number; poly: Polygon; shared: number } | null = null;
      for (const c of ranked) {
        const q = res[c.k]!, sb = c.sb;
        const u = joinExact(q.polygon, sb) ?? joinUnion(q.polygon, sb);
        if (u === null || !depthOk(q, u) || !(pass < 3 ? compactLot(u.outer) : hullRatio(u.outer) >= LOT_HULL_RELAXED)) continue;
        best = { k: c.k, poly: u, shared: c.sh };
        break;
      }
      if (best === null) { rest.push(bk); continue; }
      const b = best as { k: number; poly: Polygon };
      const q = res[b.k]!;
      res[b.k] = { ...q, polygon: b.poly, ...(q.frontSi >= 0 ? { frontM: frontage(b.poly, inp.streets[q.frontSi]!) } : {}) };
    }
    if (rest.length === capBacks.length) { if (pass < 3) { pass = 2; } else break; }
    capBacks.length = 0; capBacks.push(...rest);
  }
  // What no neighbour takes whole is cut among the neighbours by the nearest centre of their shared boundary (a strip along many backs).
  // The second round (Step 31b2b) drops the depth and reach bounds for a field deeper than every cap: the lateral bound stays.
  for (const relaxed of [false, true]) if (capBacks.length > 0) {
    const okJ = (q: PartOut, u: Polygon): boolean => (relaxed ? reachOk(u) && lateralOk(q, u, LATERAL_K2, LATERAL_SLACK2_M) : depthOk(q, u));
    const rest: Polygon[] = [];
    for (const bk of capBacks) {
      const nb: { k: number; c: Vec }[] = [];
      res.forEach((q, k) => {
        if (q.kind !== "plot" || q.garden) return;
        const ring = q.polygon.outer;
        let L = 0, cx = 0, cy = 0;
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
          const l = sharedLen([a, b], bk.outer);
          if (l < 1e-6) continue;
          // sharedLen counts a segment against a ring: the edge's own midpoint stands for its shared part.
          L += l; cx += l * (a[0] + b[0]) / 2; cy += l * (a[1] + b[1]) / 2;
        }
        if (L >= 0.5) nb.push({ k, c: [cx / L, cy / L] });
      });
      if (nb.length < 2) { rest.push(bk); continue; }
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const v of bk.outer) { x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); }
      const left: Polygon[] = [];
      for (const a of nb) {
        let cell: Vec[] = [[x0 - 1, y0 - 1], [x1 + 1, y0 - 1], [x1 + 1, y1 + 1], [x0 - 1, y1 + 1]];
        for (const b of nb) {
          if (b === a || cell.length < 3) continue;
          const mx = (a.c[0] + b.c[0]) / 2, my = (a.c[1] + b.c[1]) / 2, nx = b.c[0] - a.c[0], ny = b.c[1] - a.c[1];
          const f = (v: Vec): number => (v[0] - mx) * nx + (v[1] - my) * ny;
          const out: Vec[] = [];
          for (let i = 0; i < cell.length; i++) {
            const p0 = cell[i]!, p1 = cell[(i + 1) % cell.length]!, f0 = f(p0), f1 = f(p1);
            if (f0 <= 0) out.push(p0);
            if ((f0 < 0 && f1 > 0) || (f0 > 0 && f1 < 0)) { const t = f0 / (f0 - f1); out.push([p0[0] + t * (p1[0] - p0[0]), p0[1] + t * (p1[1] - p0[1])]); }
          }
          cell = out;
        }
        if (cell.length < 3) continue;
        for (const pc of intersection(bk, { outer: cell })) {
          if (polygonArea(pc) < 0.05) continue;
          const q = res[a.k]!, ps = snapTo(pc, q.polygon.outer);
          const u = joinExact(q.polygon, ps) ?? joinUnion(q.polygon, ps);
              if (u !== null && okJ(q, u) && hullRatio(u.outer) >= LOT_HULL_RELAXED) res[a.k] = { ...q, polygon: u, ...(q.frontSi >= 0 ? { frontM: frontage(u, inp.streets[q.frontSi]!) } : {}) };
          else left.push(pc);
        }
      }
      rest.push(...left);
    }
    capBacks.length = 0; capBacks.push(...rest);
    // A cut piece its nearest neighbour does not touch goes to the one it borders most.
    for (const bk of capBacks.splice(0)) {
      let best: { k: number; poly: Polygon; shared: number } | null = null;
      res.forEach((q, k) => {
        if (q.kind !== "plot" || q.garden) return;
        const sb = snapTo(bk, q.polygon.outer), sh = sharedLen(q.polygon.outer, sb.outer);
        if (sh < 0.5 || (best !== null && sh <= best.shared + 1e-9)) return;
        const u = joinExact(q.polygon, sb) ?? joinUnion(q.polygon, sb);
        if (u !== null && okJ(q, u) && hullRatio(u.outer) >= LOT_HULL_RELAXED) best = { k, poly: u, shared: sh };
      });
      if (best === null) { capBacks.push(bk); continue; }
      const b = best as { k: number; poly: Polygon }, q = res[b.k]!;
      res[b.k] = { ...q, polygon: b.poly, ...(q.frontSi >= 0 ? { frontM: frontage(b.poly, inp.streets[q.frontSi]!) } : {}) };
    }
  }
  // Last resort (Step 31b2b): a field deeper than every cap is its neighbour's long back rather than a garden: the depth bound is dropped,
  // the lateral bound and the hull test stay. The household stands at the front; the tail stays open.
  for (const bk of capBacks.splice(0)) {
    let best: { k: number; poly: Polygon; shared: number } | null = null;
    res.forEach((q, k) => {
      if (q.kind !== "plot" || q.garden) return;
      const sb = snapTo(bk, q.polygon.outer), sh = sharedLen(q.polygon.outer, sb.outer);
      if (sh < 0.5 || (best !== null && sh <= best.shared + 1e-9)) return;
      const u = joinExact(q.polygon, sb) ?? joinUnion(q.polygon, sb);
      if (u !== null && lateralOk(q, u, LATERAL_K2, LATERAL_SLACK2_M) && hullRatio(u.outer) >= LOT_HULL_RELAXED) best = { k, poly: u, shared: sh };
    });
    if (best === null) { capBacks.push(bk); continue; }
    const b = best as { k: number; poly: Polygon }, q = res[b.k]!;
    res[b.k] = { ...q, polygon: b.poly, ...(q.frontSi >= 0 ? { frontM: frontage(b.poly, inp.streets[q.frontSi]!) } : {}) };
  }
  // A leftover on a street no neighbour could take is a plot fronting that street (a croft, rank 4), not a garden (Step 31b2b): the frontage is
  // its longest edge along a street kerb, and it must be a compact piece that hosts a building.
  {
    const rest: Polygon[] = [];
    let fi = 0;
    for (const bk of capBacks.splice(0)) {
      const ring = ccw(bk.outer);
      let top: { si: number; a: Vec; u: Vec; l: number } | null = null;
      if (isSimpleRing(ring) && (bk.holes ?? []).length === 0 && compactLot(ring)) {
        // The street with most kerb-side boundary (several short edges count together); a and u from its longest such edge.
        for (let si = 0; si < inp.streets.length; si++) {
          const st = inp.streets[si]!, lim = st.widthM / 2 + 4;
          let sum = 0, a0: Vec = ring[0]!, u0: Vec = [1, 0], bl = 0;
          for (let k = 0; k < ring.length; k++) {
            const a = ring[k]!, b = ring[(k + 1) % ring.length]!, l = dst(a, b);
            if (l < 1e-6 || closestOnPolyline(a, st.pl).d > lim || closestOnPolyline(b, st.pl).d > lim || closestOnPolyline([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], st.pl).d > lim) continue;
            sum += l;
            if (l > bl) { bl = l; a0 = a; u0 = norm(sub(b, a)); }
          }
          if (sum >= CROFT_MIN_W_M && (top === null || sum > top.l)) top = { si, a: a0, u: u0, l: sum };
        }
      }
      if (top === null || !canHostBuilding({ outer: ring }, inp.streets[top.si]!.pl)) { rest.push(bk); continue; }
      stats.crofts++;
      const poly: Polygon = { outer: ring };
      res.push({ id: `${pre}.f${fi++}`, polygon: poly, kind: "plot", garden: false, marketRow: false, ribbon: false, frontSi: top.si, front: { a: top.a, u: top.u, nn: perp(top.u) }, widthM: top.l, frontM: frontage(poly, inp.streets[top.si]!), side: -1, rank: 4, household: "cottage", croft: true });
    }
    capBacks.push(...rest);
  }
  for (const bk of capBacks) yards.push(bk);
  yards.forEach((y, q) => { stats.yards++; res.push({ id: `${pre}.y${q}`, polygon: y, kind: "yard", garden: true, unbuildable: true, marketRow: false, ribbon: false, frontSi: -1, front: null, widthM: 0, frontM: 0, side: -1 }); });
  return res;
}

/** Step 31b2: no household stands farther than this from a street (lots-sound BUILD_MAX_M 45 less the half-width of a street). */
export const PLOT_REACH_M = 42;
/** Far land under this area stays on its plot (a corner). */
const REACH_FAR_M2 = 30;
/** Step 31b2b: a joined plot's lateral extent along its frontage is at most K x its strip width plus this (m), or 1.8 x what it already holds. */
const LATERAL_K1 = 3, LATERAL_SLACK1_M = 20;
/** The second round, for a field deeper than every cap. */
const LATERAL_K2 = 6, LATERAL_SLACK2_M = 20;
/** Below this area / hull a plot gives back the remainder it took (the lots-sound floor is 0.35). */
export const HAIR_HULL_MIN = 0.4;
/** A plot under PLOT_HULL_FLOOR_AREA_M2 whose area / hull is below PLOT_HULL_FLOOR is no plot (Step 31b2i; the lots-sound floor is 0.35). */
const PLOT_HULL_FLOOR = 0.36, PLOT_HULL_FLOOR_AREA_M2 = 250;
/** Largest remainder (m2) one plot may take whole (§6.5.1 step 8, Step 31b2i). */
export const REMAINDER_PLOT_MAX_M2 = 1500;
/** Street segments with an end or midpoint within PLOT_REACH_M of the box. */
function nearSegs(streets: readonly SplitStreet[], bb: BB): [Vec, Vec][] {
  const R = PLOT_REACH_M * 1.04, out: [Vec, Vec][] = [];
  const near = (v: Vec): boolean => v[0] >= bb[0] - R && v[0] <= bb[2] + R && v[1] >= bb[1] - R && v[1] <= bb[3] + R;
  for (const st of streets) for (let k = 1; k < st.pl.length; k++) {
    const a = st.pl[k - 1]!, b = st.pl[k]!;
    if (near(a) || near(b) || near([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) out.push([a, b]);
  }
  return out;
}
/** The union of discs of radius PLOT_REACH_M round every street segment that comes near the box (a 16-gon per end), as polygons. */
function reachCaps(streets: readonly SplitStreet[], bb: BB): Polygon[] {
  const R = PLOT_REACH_M * 1.04, caps: Polygon[] = [];
  for (const [a, b] of nearSegs(streets, bb)) {
    {
      const d = norm(sub(b, a)), ring: Vec[] = [];
      const ang = atan2(d[1], d[0]);
      for (let i = 0; i <= 8; i++) { const t = ang - Math.PI / 2 + (Math.PI * i) / 8; ring.push([b[0] + R * cos(t), b[1] + R * sin(t)]); }
      for (let i = 0; i <= 8; i++) { const t = ang + Math.PI / 2 + (Math.PI * i) / 8; ring.push([a[0] + R * cos(t), a[1] + R * sin(t)]); }
      caps.push({ outer: ccw(ring) });
    }
  }
  return caps;
}

/** A strip from frontage chord a→e along side normals na, nb, extended `ext` behind the street line, at most T deep; it
 *  ends where its converging sides narrow it below STRIP_NARROW of its frontage. */
function stripQuad(a: Vec, e: Vec, na: Vec, nb: Vec, ext: number, T0: number): { quad: Vec[]; bb: BB } {
  const v = sub(e, a), dn = sub(nb, na), A2 = dot(dn, dn), B2 = 2 * dot(v, dn), C2 = dot(v, v) * (1 - STRIP_NARROW * STRIP_NARROW);
  let T = T0;
  if (A2 > 1e-12) { const disc = B2 * B2 - 4 * A2 * C2; if (disc >= 0) { const t0 = (-B2 - Math.sqrt(disc)) / (2 * A2); if (t0 > 0) T = Math.min(T, t0); } }
  const quad: Vec[] = [[a[0] - na[0] * ext, a[1] - na[1] * ext], [e[0] - nb[0] * ext, e[1] - nb[1] * ext], [e[0] + nb[0] * T, e[1] + nb[1] * T], [a[0] + na[0] * T, a[1] + na[1] * T]];
  return { quad, bb: bbox({ outer: quad }) };
}
/** Length (m) of boundary two rings share (collinear edges running opposite ways, within 1e-4 m). */
function sharedLen(A: readonly Vec[], B: readonly Vec[]): number {
  let L = 0;
  for (let i = 0; i < A.length; i++) {
    const a = A[i]!, b = A[(i + 1) % A.length]!, l = dst(a, b);
    if (l < 1e-9) continue;
    const d: Vec = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (let j = 0; j < B.length; j++) {
      const c = B[j]!, e = B[(j + 1) % B.length]!;
      if (Math.abs(d[0] * (c[1] - a[1]) - d[1] * (c[0] - a[0])) > 1e-4 || Math.abs(d[0] * (e[1] - a[1]) - d[1] * (e[0] - a[0])) > 1e-4) continue;
      const tc = dot(d, sub(c, a)), te = dot(d, sub(e, a));
      L += Math.max(0, Math.min(l, Math.max(tc, te)) - Math.max(0, Math.min(tc, te)));
    }
  }
  return L;
}
/** Distance from p to a polyline. */
function distPolyline(p: Vec, pl: readonly Vec[]): number {
  let d = Infinity;
  for (let i = 1; i < pl.length; i++) d = Math.min(d, distPointSegment(p, pl[i - 1]!, pl[i]!));
  return d;
}


/** Plots under 4 m² thinner than this mean width (m) are not land: a hole touching its block's outer ring along an
 * edge leaves a zero-width corridor whose sliver plots lie outside the block (INV-L2, port-town s1, Step 28e3). */
const SLIVER_MIN_W_M = 0.3;
/** Mean width of a ring (2·area / perimeter, exact for thin strips). */
function meanWidth(p: Polygon): number {
  let per = 0;
  const r = p.outer;
  for (let i = 0; i < r.length; i++) per += dst(r[i]!, r[(i + 1) % r.length]!);
  return per > 0 ? (2 * polygonArea(p)) / per : 0;
}

/** The polygon cut into hole-free parts: each hole is split by a line through its centroid across the part's long axis. */
function holeFree(P: Polygon): Polygon[] {
  const out: Polygon[] = [], todo: Polygon[] = [P];
  for (let guard = 0; todo.length > 0; guard++) {
    const p = todo.pop()!;
    const h = p.holes ?? [];
    if (h.length === 0 || guard > 64) { out.push(p); continue; }
    const c = areaCentroid({ outer: h[0]! }), o = obb(p.outer), v = perp(o.u), big = 4 * (o.halfLen + o.halfWid) + 100;
    for (const sd of [1, -1]) todo.push(...intersectConvex(p, quadAlong(c, o.u, v, sd > 0 ? 0 : -big, sd > 0 ? big : 0, -big, big)).filter((x) => polygonArea(x) > 0.5));
  }
  return out;
}


const ringSigned = (r: readonly Vec[]): number => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i]!, q = r[(i + 1) % r.length]!; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
/** Drops repeated points and fold-backs (a vertex whose edges run back along one line) from a ring on the 0.1 m grid. */
function foldFree(r0: readonly Vec[]): Vec[] {
  let r = [...r0];
  for (let changed = true; changed && r.length >= 3; ) {
    changed = false;
    const n = r.length;
    for (let q = 0; q < n && r.length >= 3; q++) {
      const m = r.length, k = q % m;
      const a = r[(k - 1 + m) % m]!, b = r[k]!, c = r[(k + 1) % m]!;
      const ux = Math.round((b[0] - a[0]) * 10), uy = Math.round((b[1] - a[1]) * 10), vx = Math.round((c[0] - b[0]) * 10), vy = Math.round((c[1] - b[1]) * 10);
      if ((ux === 0 && uy === 0) || (ux * vy - uy * vx === 0 && ux * vx + uy * vy < 0)) { r.splice(k, 1); changed = true; }
    }
  }
  return r;
}
/** A ring split into loops at every point it passes twice. */
function pinchLoops(r: readonly Vec[]): Vec[][] {
  const out: Vec[][] = [], st: Vec[] = [];
  for (const v of [...r, r[0]!]) {
    const k = st.findIndex((w) => w[0] === v[0] && w[1] === v[1]);
    if (k >= 0) { out.push(st.splice(k)); }
    st.push(v);
  }
  // The walk ends on the start vertex: the last loop closes there.
  st.pop();
  if (st.length >= 3) out.push(st);
  return out;
}
/** Distance (m) under which a vertex counts as lying on another ring's edge (float noise of the exact cuts). */
const QWELD_M = 1e-4;
/** Largest triangle (m²) a kept ring may cut off by dropping a shared vertex (Step 28e3). */
const QDROP_M2 = 0.05;
/** Largest relative area change of a kept (thin) lot repaired by dropping one vertex (Step 28e3). */
const QKEEP_REL = 0.05;
/** Largest relative area change of a lot by rounding + resolving its ring (Step 28e3). */
const QROUND_REL = 0.02;
/**
 * The lots of every block onto the model's 0.1 m grid without opening gaps or overlaps (Step 28d): each lot ring
 * first gains the vertices of its block's other lots lying on its edges (T-junctions made explicit, so shared
 * boundaries carry the same vertices), then every vertex is rounded — a vertex on the block's boundary (off its
 * corners) to the nearest grid point on the block's side of that edge (no land outside the block, INV-L2), any other
 * vertex to the nearest grid point. Repeated points and A–B–A spikes are dropped; a ring that is not simple after
 * rounding keeps its exact coordinates (counted in `kept`).
 */
export function quantizeLots(plots: readonly Plot[], blocks: readonly ResBlock[]): { plots: Plot[]; kept: number; pinched: number; hugged: number } {
  const byBlock = new Map<string, number[]>();
  plots.forEach((p, i) => { if (p.block !== null) { let l = byBlock.get(p.block); if (l === undefined) byBlock.set(p.block, (l = [])); l.push(i); } });
  const res = [...plots], extra: Plot[] = [];
  let kept = 0, pinched = 0, hugged = 0;
  const g = (x: number): number => { const r = Math.round(x * 10) / 10; return r === 0 ? 0 : r; };
  for (const b of blocks) {
    const ex0 = extra.length, keptK: number[] = [];
    const idx = byBlock.get(b.id) ?? [];
    const br = ccw(b.polygon.outer), bn = br.length;
    const all: Vec[] = idx.flatMap((i) => plots[i]!.polygon.outer as Vec[]);
    const welded = idx.map((i) => {
      const r = plots[i]!.polygon.outer, out: Vec[] = [];
      for (let k = 0; k < r.length; k++) {
        const a = r[k]!, c = r[(k + 1) % r.length]!;
        out.push(a);
        const dx = c[0] - a[0], dy = c[1] - a[1], l2 = dx * dx + dy * dy;
        if (l2 < 1e-12) continue;
        const l = Math.sqrt(l2), hits: { t: number; v: Vec }[] = [];
        for (const v of all) {
          if (v[0] < Math.min(a[0], c[0]) - QWELD_M || v[0] > Math.max(a[0], c[0]) + QWELD_M || v[1] < Math.min(a[1], c[1]) - QWELD_M || v[1] > Math.max(a[1], c[1]) + QWELD_M) continue;
          const t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / l2;
          if (t * l <= QWELD_M || (1 - t) * l <= QWELD_M) continue;
          if (Math.abs((v[0] - a[0]) * dy - (v[1] - a[1]) * dx) / l > QWELD_M) continue;
          if (hits.some((h) => Math.abs(h.v[0] - v[0]) <= QWELD_M && Math.abs(h.v[1] - v[1]) <= QWELD_M)) continue;
          hits.push({ t, v });
        }
        hits.sort((x, y) => x.t - y.t);
        for (const h of hits) out.push(h.v);
      }
      return out;
    });
    const round = (v: Vec): Vec => {
      for (let e = 0; e < bn; e++) {
        const a = br[e]!, c = br[(e + 1) % bn]!;
        if (dst(v, a) <= QWELD_M || dst(v, c) <= QWELD_M) return [g(v[0]), g(v[1])];
      }
      for (let e = 0; e < bn; e++) {
        const a = br[e]!, c = br[(e + 1) % bn]!;
        if (distPointSegment(v, a, c) > QWELD_M) continue;
        // Inside = left of a→c (ccw ring). Of the four surrounding grid points on the inside, the one nearest the edge's
        // line (the land lost to the block is the offset from the line, not the slide along it), then nearest v.
        const x0 = Math.floor(v[0] * 10) / 10, y0 = Math.floor(v[1] * 10) / 10, el = dst(a, c);
        let best: Vec | null = null, bd = Infinity;
        for (const cand of [[x0, y0], [x0 + 0.1, y0], [x0, y0 + 0.1], [x0 + 0.1, y0 + 0.1]] as Vec[]) {
          const cg: Vec = [g(cand[0]), g(cand[1])];
          const side = (c[0] - a[0]) * (cg[1] - a[1]) - (c[1] - a[1]) * (cg[0] - a[0]);
          if (side < 0) continue;
          const d = side / el + 0.1 * dst(cg, v);
          if (d < bd) { bd = d; best = cg; }
        }
        return best ?? [g(v[0]), g(v[1])];
      }
      return [g(v[0]), g(v[1])];
    };
    idx.forEach((i, k) => {
      const r = foldFree(welded[k]!.map(round));
      if (r.length >= 3 && isSimpleRing(r) && polygonArea({ outer: r }) > 0) { res[i] = { ...plots[i]!, polygon: { outer: r } }; return; }
      // A ring the rounding pinches (it passes one grid point twice) is split there: the largest loop stays the lot,
      // the others (sub-0.1 m necks in the exact cut) become yards of the block.
      let loops = pinchLoops(r).map(foldFree).filter((l) => l.length >= 3 && isSimpleRing(l) && ringSigned(l) > 0);
      let tot = loops.reduce((t, l) => t + ringSigned(l), 0);
      // The resolved loops must keep the area: the exact ring's within 0.5 m², or the rounded ring's own (rounding a long
      // ring moves its area by ~1%, and its neighbours share the rounded vertices, so that opens no gap).
      const A0 = polygonArea(plots[i]!.polygon), Ar = ringSigned(r);
      const okA = (t: number): boolean => Math.abs(t - A0) <= 0.5 || (Ar > 0 && Math.abs(t - Ar) <= 0.5 && Math.abs(t - A0) <= Math.max(0.5, Math.min(QROUND_REL * A0, 0.04 * r.length)));
      if (loops.length === 0 || !okA(tot)) {
        // Else the clipper resolves the rounded ring (its input is on the grid already, so its vertices stay put).
        loops = r.length >= 3 ? union({ outer: r }).filter((x) => (x.holes ?? []).length === 0).map((x) => ccw(x.outer)) : [];
        tot = loops.reduce((t, l) => t + ringSigned(l), 0);
      }
      if (loops.length > 0 && okA(tot)) {
        loops.sort((x, y) => ringSigned(y) - ringSigned(x));
        res[i] = { ...plots[i]!, polygon: { outer: loops[0]! } };
        loops.slice(1).forEach((l, q) => extra.push({ ...plots[i]!, id: `${plots[i]!.id}.k${q}`, polygon: { outer: l }, kind: plots[i]!.kind === "plot" ? "yard" : plots[i]!.kind, ...(plots[i]!.kind === "plot" ? { garden: true, unbuildable: true } : {}), frontSi: -1, front: null, widthM: 0, frontM: 0 }));
        pinched++;
        return;
      }
      kept++;
      keptK.push(k);
    });
    // A kept (exact) ring still takes the rounded position of every vertex it shares with a rounded lot of the block,
    // so shared vertices stay identical (INV-L1, city s0, Step 28e3).
    if (keptK.length > 0) {
      const key = (v: Vec): string => v[0] + "," + v[1];
      const grid = new Set(idx.filter((_, k) => !keptK.includes(k)).flatMap((i) => res[i]!.polygon.outer.map(key)));
      for (const k of keptK) {
        const i = idx[k]!, A0 = polygonArea(plots[i]!.polygon);
        // First the rounded ring less one vertex no other lot holds (a sharp tip that rounding folds over its own
        // edge: city s0), if that keeps the area; else the exact ring with its shared vertices rounded.
        const w = welded[k]!, rr = w.map(round);
        const shared = (v: Vec): boolean => idx.some((j, kk) => kk !== k && welded[kk]!.some((x) => dst(x, v) <= QWELD_M));
        let done = false;
        for (let j = 0; j < w.length && !done; j++) {
          // A shared vertex may go only if the triangle it cuts off is negligible (the neighbour keeps the vertex).
          const n = rr.length, pj = rr[j]!, pa = rr[(j + n - 1) % n]!, pb = rr[(j + 1) % n]!;
          if (shared(w[j]!) && Math.abs((pj[0] - pa[0]) * (pb[1] - pa[1]) - (pj[1] - pa[1]) * (pb[0] - pa[0])) / 2 > QDROP_M2) continue;
          const r = foldFree(rr.filter((_, q) => q !== j));
          if (r.length >= 3 && isSimpleRing(r) && ringSigned(r) > 0 && Math.abs(ringSigned(r) - ringSigned(rr)) <= 0.5 && Math.abs(ringSigned(r) - A0) <= QKEEP_REL * A0) { res[i] = { ...plots[i]!, polygon: { outer: r } }; done = true; }
        }
        if (done) continue;
        const r = w.map((v): Vec => { const q = round(v); return grid.has(key(q)) ? q : v; });
        if (r.length >= 3 && isSimpleRing(r) && polygonArea({ outer: r }) > 0) res[i] = { ...plots[i]!, polygon: { outer: r } };
      }
    }
    // A kept (exact) ring must stay simple once the model rounds it to the 0.1 m grid (Step 30e: city s11 l20d had a sub-0.1 m
    // spur that rounding turned into repeated points and a fold-back). When the rounded ring is not simple, the clipper
    // resolves it: the largest loop stays the lot, the other loops become yards of the block.
    for (const k of keptK) {
      const i = idx[k]!, r = res[i]!.polygon.outer.map((v): Vec => [g(v[0]), g(v[1])]);
      if (isSimpleRing(r)) continue;
      const f = foldFree(r);
      if (f.length >= 3 && isSimpleRing(f) && ringSigned(f) > 0) { res[i] = { ...res[i]!, polygon: { outer: f } }; continue; }
      const loops = f.length >= 3 ? union({ outer: f }).filter((x) => (x.holes ?? []).length === 0).map((x) => ccw(x.outer)).filter((l) => l.length >= 3 && isSimpleRing(l)) : [];
      if (loops.length === 0) continue;
      loops.sort((x, y) => ringSigned(y) - ringSigned(x));
      res[i] = { ...res[i]!, polygon: { outer: loops[0]! } };
      loops.slice(1).forEach((l, q) => extra.push({ ...res[i]!, id: `${res[i]!.id}.m${q}`, polygon: { outer: l }, kind: "yard", garden: true, unbuildable: true, frontSi: -1, front: null, widthM: 0, frontM: 0 }));
      pinched++;
    }
    // INV-L3 (Step 28e3): inward rounding shaves a sliver along the block's edges (port-town s2: 7 m² on a thin block).
    // Each lot then takes the strip in front of its own edges on the grid (hugFront); its shared vertices stay put.
    const lotA = idx.reduce((t, i) => t + polygonArea(res[i]!.polygon), 0) + extra.slice(ex0).reduce((t, p) => t + (p.block === b.id ? polygonArea(p.polygon) : 0), 0);
    if (polygonArea(b.polygon) - lotA > HUG_UNC_M2) {
      for (const i of idx) {
        const r0 = ccw(res[i]!.polygon.outer), r = hugFront(r0, br);
        if (r.length === r0.length) continue;
        const poly: Polygon = { outer: r };
        if (!isSimpleRing(r) || idx.some((j) => j !== i && polygonsOverlap(poly, res[j]!.polygon))) continue;
        res[i] = { ...res[i]!, polygon: poly };
        hugged++;
      }
    }
  }
  return { plots: [...res, ...extra], kept, pinched, hugged };
}
/** Largest triangle (m²) and sharpest angle (°) of a lot-ring spike that despikeLots drops (Step 31b2e). */
const SPIKE_M2 = 3, SPIKE_DEG = 35;
/**
 * Step 31b2e: a spike (a vertex under SPIKE_DEG whose triangle with its neighbours is under SPIKE_M2) is a join artefact whose tip
 * is no corner. The vertex is dropped from every lot of its block that carries it (so neighbours stay welded), each ring
 * only while it stays simple with its area within 4 m² of before.
 */
export function despikeLots(plots: readonly Plot[]): { plots: Plot[]; dropped: number } {
  const key = (v: Vec): string => `${v[0]},${v[1]}`;
  const marks = new Map<string, Set<string>>();
  const tri = (a: Vec, b: Vec, c: Vec): number => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
  const cosMax = 0.8191520442889918; // cos(SPIKE_DEG = 35°)
  for (const p of plots) {
    if (p.block === null || p.polygon.holes !== undefined && p.polygon.holes.length > 0) continue;
    const r = p.polygon.outer, n = r.length;
    for (let i = 0; i < n; i++) {
      const a = r[(i + n - 1) % n]!, b = r[i]!, c = r[(i + 1) % n]!;
      const x1 = a[0] - b[0], y1 = a[1] - b[1], x2 = c[0] - b[0], y2 = c[1] - b[1], l = Math.sqrt((x1 * x1 + y1 * y1) * (x2 * x2 + y2 * y2));
      if (l < 1e-9 || (x1 * x2 + y1 * y2) / l < cosMax || tri(a, b, c) >= SPIKE_M2) continue;
      let m = marks.get(p.block); if (m === undefined) marks.set(p.block, (m = new Set()));
      m.add(key(b));
    }
  }
  let dropped = 0;
  const out = plots.map((p) => {
    const m = p.block === null ? undefined : marks.get(p.block);
    if (m === undefined || (p.polygon.holes !== undefined && p.polygon.holes.length > 0)) return p;
    const r = p.polygon.outer.filter((v) => !m.has(key(v)));
    if (r.length === p.polygon.outer.length || r.length < 3) return p;
    const np = { outer: r as Vec[] };
    if (!isSimpleRing(r) || Math.abs(polygonArea(np) - polygonArea(p.polygon)) > 4) return p;
    dropped += p.polygon.outer.length - r.length;
    return { ...p, polygon: np };
  });
  return { plots: out, dropped };
}

/** Block area (m²) left without a lot after rounding above which quantizeLots fills the shaved strips (Step 28e3). */
const HUG_UNC_M2 = 2;
/** A lot edge whose ends lie within this distance (m) of one block edge is a shaved frontage chord (Step 28e3). */
const HUG_M = 0.15;
/**
 * The lot ring with each chord u→w that runs along a block edge a→c (both ends within HUG_M, same direction) replaced
 * by u, the grid points of the convex chain between the chord and the edge, w: the 0.1 m grid points strictly in
 * the shaved strip (right of u→w, inside a→c, between the perpendiculars at u and w), their convex hull's outer chain
 * (exact integer arithmetic on the 0.1 m grid). The lot only gains land no other lot holds.
 */
function hugFront(r: readonly Vec[], br: readonly Vec[]): Vec[] {
  const out: Vec[] = [];
  const n = r.length, bn = br.length;
  for (let k = 0; k < n; k++) {
    const u = r[k]!, w = r[(k + 1) % n]!;
    out.push(u);
    for (let e = 0; e < bn; e++) {
      const a = br[e]!, c = br[(e + 1) % bn]!;
      if (distPointSegment(u, a, c) > HUG_M || distPointSegment(w, a, c) > HUG_M) continue;
      if ((w[0] - u[0]) * (c[0] - a[0]) + (w[1] - u[1]) * (c[1] - a[1]) <= 0) continue;
      out.push(...hullChain(u, w, a, c).filter((v) => pointInPolygon(v, { outer: br as Vec[] }) || distPointSegment(v, a, c) < 1e-9));
      break;
    }
  }
  return out;
}
function hullChain(u: Vec, w: Vec, a: Vec, c: Vec): Vec[] {
  const U: Vec = [Math.round(u[0] * 10), Math.round(u[1] * 10)], W: Vec = [Math.round(w[0] * 10), Math.round(w[1] * 10)];
  const A: Vec = [a[0] * 10, a[1] * 10], C: Vec = [c[0] * 10, c[1] * 10];
  const dx = W[0] - U[0], dy = W[1] - U[1], L2 = dx * dx + dy * dy;
  if (L2 === 0) return [];
  // Iterate the chord's dominant axis; on each column the strip spans at most HUG_M + a quantum on the other axis.
  const sw = Math.abs(dy) > Math.abs(dx);
  const X = (p: Vec): number => (sw ? p[1] : p[0]), Y = (p: Vec): number => (sw ? p[0] : p[1]);
  const mk = (x: number, y: number): Vec => (sw ? [y, x] : [x, y]);
  const span = Math.ceil(HUG_M * 10) + 2;
  const x0 = Math.min(X(U), X(W)), x1 = Math.max(X(U), X(W));
  const pts: { t: number; p: Vec }[] = [];
  for (let x = x0; x <= x1; x++) {
    const yc = Y(U) + ((Y(W) - Y(U)) * (x - X(U))) / (X(W) - X(U));
    for (let y = Math.floor(yc) - span; y <= Math.ceil(yc) + span; y++) {
      const p = mk(x, y);
      const t = dx * (p[0] - U[0]) + dy * (p[1] - U[1]);
      if (t <= 0 || t >= L2) continue;
      if (dx * (p[1] - U[1]) - dy * (p[0] - U[0]) >= 0) continue; // right of the chord (outside the lot)
      if ((C[0] - A[0]) * (p[1] - A[1]) - (C[1] - A[1]) * (p[0] - A[0]) < 0) continue; // inside the block edge
      pts.push({ t, p });
    }
  }
  if (pts.length === 0) return [];
  pts.sort((p, q) => p.t - q.t || p.p[0] - q.p[0] || p.p[1] - q.p[1]);
  const ch: Vec[] = [U];
  const cr = (o: Vec, p: Vec, q: Vec): number => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  for (const p of [...pts.map((x) => x.p), W]) {
    while (ch.length >= 2 && cr(ch[ch.length - 2]!, ch[ch.length - 1]!, p) <= 0) ch.pop();
    ch.push(p);
  }
  const g = (x: number): number => { const v = x / 10; return v === 0 ? 0 : v; };
  return ch.slice(1, -1).map((p): Vec => [g(p[0]), g(p[1])]);
}

/**
 * Holes rule (§6.5.1 step 7): with greens (gardens, parks) counted as empty, no empty disk inside the footprint is
 * wider than `maxR` (INV-T1's grid measure). Every garden yard under a cell whose disk is too wide goes back to a
 * plain yard (still a lot: no land is lost), repeatedly. Parks are bounded by their shape (PARK_MAX_HALF_W_M).
 */
export function capGreenHoles(plots: readonly Plot[], fp: readonly Polygon[], covered: readonly Polygon[], carriageways: readonly { path: readonly Vec[]; widthM: number }[], maxR: number, step: number): { plots: Plot[]; ungardenedM2: number; maxR: number } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of fp) for (const v of p.outer) { x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); }
  const s = step, g: Grid = { x0: x0 - 2 * s, y0: y0 - 2 * s, nx: Math.ceil((x1 - x0) / s) + 4, ny: Math.ceil((y1 - y0) / s) + 4, s };
  const N = g.nx * g.ny, inside = new Uint8Array(N), base = new Uint8Array(N);
  fillPolys(inside, g, fp);
  fillPolys(base, g, covered);
  for (const e of carriageways) for (let i = 1; i < e.path.length; i++) {
    const a = e.path[i - 1]!, b = e.path[i]!, r = e.widthM / 2;
    const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - r - g.x0) / s)), i1 = Math.min(g.nx - 1, Math.ceil((Math.max(a[0], b[0]) + r - g.x0) / s));
    const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - r - g.y0) / s)), j1 = Math.min(g.ny - 1, Math.ceil((Math.max(a[1], b[1]) + r - g.y0) / s));
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) if (distPointSegment([g.x0 + (k + 0.5) * s, g.y0 + (j + 0.5) * s], a, b) <= r) base[j * g.nx + k] = 1;
  }
  const dout = new Float64Array(N);
  for (let k = 0; k < N; k++) dout[k] = inside[k] === 1 ? INF : 0;
  edt2(dout, g.nx, g.ny);
  const res = [...plots];
  let ungardenedM2 = 0, worst = 0;
  for (let iter = 0; iter < 50; iter++) {
    const cov = base.slice();
    fillPolys(cov, g, res.filter((p) => !p.garden && p.kind !== "park").map((p) => p.polygon));
    const dc = new Float64Array(N);
    for (let k = 0; k < N; k++) dc[k] = cov[k] === 1 ? 0 : INF;
    edt2(dc, g.nx, g.ny);
    const over: Vec[] = [];
    worst = 0;
    for (let k = 0; k < N; k++) if (inside[k] === 1 && cov[k] !== 1) {
      const d = Math.sqrt(Math.min(dc[k]!, dout[k]!)) * s;
      worst = Math.max(worst, d);
      if (d > maxR) over.push([g.x0 + ((k % g.nx) + 0.5) * s, g.y0 + (Math.floor(k / g.nx) + 0.5) * s]);
    }
    if (over.length === 0) break;
    let changed = false;
    res.forEach((p, i) => {
      if (!p.garden) return;
      const bb = bbox(p.polygon);
      if (!over.some((c) => c[0] >= bb[0] && c[0] <= bb[2] && c[1] >= bb[1] && c[1] <= bb[3] && pointInPolygon(c, p.polygon))) return;
      res[i] = { ...p, garden: false };
      ungardenedM2 += polygonArea(p.polygon);
      changed = true;
    });
    if (!changed) break;
  }
  return { plots: res, ungardenedM2, maxR: worst };
}

export interface RibbonInput {
  site: Site;
  fp: Footprint;
  /** Approach routes, each from the frame toward the market. */
  routes: readonly (readonly Vec[])[];
  /** Ribbon plots wanted in all. */
  target: number;
  rCore: number;
  /** Route carriageway width (m). */
  roadW: number;
  seed: string;
  layer: string;
  /** Shantytown (Step 28e): start this far (m) outward of the outline entry, arm length, plot dims, stream key and id
   *  prefix, and plots not to overlap. Defaults: the suburb ribbon. */
  startM?: number;
  armM?: number;
  w?: readonly [number, number];
  d?: readonly [number, number];
  key?: string;
  avoid?: readonly Polygon[];
  /** Land-value field (wealth per slot) and gate points (smithies), for suburb ribbons. */
  field?: LandValueField | null;
  gates?: readonly Vec[];
}

/** Suburb ribbons (§6.5.1 step 9): plots on both sides of each approach route, from the outline outward. */
/** Area of `subject` ∩ convex `clip` by Sutherland–Hodgman with no ring clean-up (exact for a convex clip). */
function clipArea(subject: readonly Vec[], clip: readonly Vec[]): number {
  const cv = isCCWRing(clip) ? clip : [...clip].reverse();
  let pts: Vec[] = subject.map((v): Vec => [v[0], v[1]]);
  for (let i = 0; i < cv.length && pts.length > 0; i++) {
    const a = cv[i]!, b = cv[(i + 1) % cv.length]!;
    const side = (p: Vec): number => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    const next: Vec[] = [];
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k]!, r = pts[(k + 1) % pts.length]!;
      const sp = side(p), sr = side(r);
      if (sp >= 0) next.push(p);
      if ((sp >= 0) !== (sr >= 0)) { const t = sp / (sp - sr); next.push([p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t]); }
    }
    pts = next;
  }
  let s2 = 0;
  for (let k = 0; k < pts.length; k++) { const p = pts[k]!, r = pts[(k + 1) % pts.length]!; s2 += p[0] * r[1] - r[0] * p[1]; }
  return Math.abs(s2) / 2;
}
const isCCWRing = (r: readonly Vec[]): boolean => { let s2 = 0; for (let k = 0; k < r.length; k++) { const p = r[k]!, q = r[(k + 1) % r.length]!; s2 += p[0] * q[1] - q[0] * p[1]; } return s2 > 0; };

export function ribbons(inp: RibbonInput): Plot[] {
  const { site, fp, routes } = inp;
  const out: Plot[] = [];
  const bbs: BB[] = [];
  if (inp.target <= 0 || routes.length === 0) return out;
  const water = site.waterCut();
  const fr = site.frame;
  const arms: { ri: number; pl: Vec[] }[] = [];
  routes.forEach((rt, ri) => {
    const cum = arcLengths(rt as Vec[]), L = cum[cum.length - 1]!;
    // Entry: the first point (from the frame) inside the footprint.
    let sIn = -1;
    for (let s = 0; s <= L; s += 4) if (fp.polygon.some((q) => pointInPolygon(pointAt(rt as Vec[], s, cum).pt, q))) { sIn = s; break; }
    if (sIn <= 0) return;
    const s1 = sIn - (inp.startM ?? 0);
    const s0 = Math.max(0, s1 - (inp.armM ?? RIBBON_ARM_RCORE * inp.rCore));
    const pl: Vec[] = [];
    // The arm ends where the route reaches water (Step 28e3b, DECISIONS): plots beyond a crossing would stand on
    // another bank, detached from the land they line (river-town s0: an arm past the bridge on the minor bank).
    for (let s = s1; s >= s0; s -= 2) {
      const pt = pointAt(rt as Vec[], s, cum).pt, k = cellAt(fp.grid, pt);
      if (k >= 0 && fp.wet[k] === 1) break;
      pl.push(pt);
    }
    if (pl.length >= 2) arms.push({ ri, pl });
  });
  const o = inp.roadW / 2 + 0.5;
  const avoidBB = (inp.avoid ?? []).map(bbox);
  /** Cuts one plot on side sd at a (unit direction u, width w, depth dp); false when it does not fit. */
  const place = (a: Vec, u: Vec, sd: number, w: number, dp: number, id: string, extra: Partial<Plot>): boolean => {
    const nn = perp(u);
    const n2: Vec = [nn[0] * sd, nn[1] * sd];
    // A 0.1 m gap each side and a 0.05 m² overlap limit: neighbours on a bend fan out, and rounding to the
    // 0.1 m grid must not push them over INV-L1's 0.5 m² (Step 28e).
    // Quantized here, so the overlap test sees the emitted geometry (the block is the lot itself).
    const ring = ccw(quadAlong(a, u, n2, 0.1, w - 0.1, o, o + dp).map(qVec));
    const qp: Polygon = { outer: ring };
    const c = areaCentroid(qp);
    if (c[0] < fr.minX || c[0] > fr.maxX || c[1] < fr.minY || c[1] > fr.maxY || site.slope(c) > FOOTPRINT_MAX_SLOPE) return false;
    if (fp.polygon.some((q) => pointInPolygon(c, q) || intersection(qp, q).some((x) => polygonArea(x) > 0.05))) return false;
    if (water.length > 0 && site.waterDist(c, 60) < dp / 2 + 4 && water.some((wp) => polygonsOverlap(qp, wp))) return false;
    // Clear of every route's carriageway (other arms may run alongside).
    if (routes.some((rt) => ring.some((v) => closestOnPolyline(v, rt as Vec[]).d < inp.roadW / 2) || closestOnPolyline(c, rt as Vec[]).d < inp.roadW / 2 + 2)) return false;
    const bb = bbox(qp);
    // Raw clipped area (no clean-up): intersectConvex drops thin slivers, which INV-L1 still counts (Step 28e).
    if (out.some((p, k) => bbTouch(bb, bbs[k]!, 0) && clipArea(p.polygon.outer, ring) > 0.05)) return false;
    if (avoidBB.some((ab, k) => bbTouch(bb, ab, 0) && clipArea(inp.avoid![k]!.outer, ring) > 0.05)) return false;
    out.push({ id, block: null, polygon: qp, kind: "plot", garden: false, marketRow: false, ribbon: true, frontSi: -1, front: { a, u, nn: n2 }, widthM: w, frontM: w, side: sd, g: 1, rank: 4, ...extra });
    bbs.push(bb);
    return true;
  };
  if (inp.key === undefined) {
    // Suburb ribbons (§6.5.1 step 9): rank-4 series, one per side of each arm, cut as step 8 strips (module widths, per-slot
    // wealth and household). Round-robin over the series, one plot each, so arms with room make up for blocked ones.
    const fld = inp.field ?? null;
    const ss = arms.flatMap((arm) => [1, -1].map((sd) => {
      const cum = arcLengths(arm.pl), L = cum[cum.length - 1]!;
      const pts = L - 6 > 2 ? subPolyline(arm.pl, cum, 2, L - 6) : [];
      const sp = pts.length >= 2 ? seriesPlan(pts, {
        seed: inp.seed, layer: inp.layer, key: ["ribbons", `${arm.ri}${sd > 0 ? "a" : "b"}`], ...(inp.gates !== undefined ? { gates: inp.gates } : {}),
        slot: (p) => ({ rank: 4, W: fld === null ? -1 : Math.min(fld.frontage(p, { class: "street" } as unknown as StreetEdge).W * 0.6, 0.5) }),
      }) : { w: [], slots: [] };
      const rng = streamFor(inp.seed, inp.layer, "ribbons", String(arm.ri), sd > 0 ? "a" : "b");
      return { arm, sd, sp, rng, s: 2, q: 0, made: 0 };
    }));
    while (out.length < inp.target && ss.some((x) => x.q < x.sp.w.length)) {
      for (const x of ss) {
        if (out.length >= inp.target || x.q >= x.sp.w.length) continue;
        const w0 = x.sp.w[x.q]!, sl = x.sp.slots[x.q]!;
        const cum = arcLengths(x.arm.pl), L = cum[cum.length - 1]!;
        const a = pointAt(x.arm.pl, x.s, cum).pt, b = pointAt(x.arm.pl, Math.min(L, x.s + w0), cum).pt;
        x.s += w0; x.q++;
        const w = dst(a, b);
        if (w < 0.7 * w0) continue;
        const dp = x.rng.float(...(inp.d ?? ribbonRange.d) as [number, number]);
        if (place(a, norm(sub(b, a)), x.sd, w, dp, `rb${x.arm.ri}${x.sd > 0 ? "a" : "b"}.${x.made}`, { household: sl.household, ...(sl.wealth !== undefined ? { wealth: sl.wealth } : {}) })) x.made++;
      }
    }
    return out;
  }
  // Round-robin over the arms, one frontage step (both sides) each, so arms with room make up for blocked ones.
  const st = arms.map((arm) => ({ arm, rng: streamFor(inp.seed, inp.layer, inp.key ?? "ribbons", String(arm.ri)), cum: arcLengths(arm.pl), s: 2, made: 0, done: false }));
  while (out.length < inp.target && st.some((x) => !x.done)) {
    for (const x of st) {
      if (x.done || out.length >= inp.target) continue;
      const { arm, rng, cum } = x, L = cum[cum.length - 1]!;
      if (x.s >= L - 6) { x.done = true; continue; }
      // Shanty plots are informal: 4–6 m, no module (§6.5.1 step 8).
      const W0 = inp.w ?? ribbonRange.w, WR = inp.key === "shanty" ? [Math.max(W0[0], INFORMAL_W_M[0]), Math.min(W0[1], INFORMAL_W_M[1])] as const : W0, DR = inp.d ?? ribbonRange.d;
      const wl = rng.float(WR[0], WR[1]), dp = rng.float(DR[0], DR[1]);
      const a = pointAt(arm.pl, x.s, cum).pt, b = pointAt(arm.pl, Math.min(L, x.s + wl), cum).pt;
      x.s += wl;
      const u = norm(sub(b, a)), w = dst(a, b);
      if (w < 0.7 * wl) continue;
      for (const sd of [1, -1]) {
        if (out.length >= inp.target) break;
        if (place(a, u, sd, w, dp, `${inp.key}${arm.ri}.${x.made}`, inp.key === "shanty" ? { informal: true } : {})) x.made++;
      }
    }
  }
  return out;
}

export interface ShantyPathInput {
  site: Site;
  fp: Footprint;
  routes: readonly (readonly Vec[])[];
  roadW: number;
  /** The road-row shanty plots (ids `shanty<arm>.<n>`, from `ribbons` with key "shanty"). */
  row: readonly Plot[];
  /** Path-row plots wanted at most. */
  cap: number;
  w: readonly [number, number];
  d: readonly [number, number];
  seed: string;
  layer: string;
  avoid: readonly Polygon[];
}

/**
 * Shanty paths (FR-37, Amendment 23 C8): behind each side of a road-row run of shanty plots a footway runs parallel to the
 * road, joined to it by a spur past the run's outer end, and a second row of informal plots fronts the footway. A footway
 * ends at its last plot. Returns the footway polylines (from the road) and the plots (rank 4, `informal`).
 */
export function shantyPaths(inp: ShantyPathInput): { paths: Vec[][]; plots: Plot[] } {
  const paths: Vec[][] = [], out: Plot[] = [];
  if (inp.cap <= 0) return { paths, plots: out };
  const water = inp.site.waterCut(), fr = inp.site.frame;
  const o = inp.roadW / 2 + 0.5, off = o + inp.d[1] + 1 + SHANTY_PATH_W_M / 2 - 1;
  const o2 = SHANTY_PATH_W_M / 2 + 0.1;
  const obstacles = [...inp.row.map((p) => p.polygon), ...inp.avoid];
  const obb2 = obstacles.map(bbox);
  const placed: { poly: Polygon; bb: BB }[] = [];
  const keys = new Set<string>();
  for (const p of inp.row) if (p.front !== null) keys.add(`${p.id.slice(0, p.id.indexOf("."))}|${p.side}`);
  for (const k of [...keys].sort()) {
    if (out.length >= inp.cap) break;
    const [arm, sdS] = k.split("|") as [string, string];
    const ri = Number(arm.slice("shanty".length)), sd = Number(sdS);
    const route = inp.routes[ri];
    if (route === undefined) continue;
    const rowP = inp.row.filter((p) => p.front !== null && p.side === sd && p.id.startsWith(`${arm}.`));
    if (rowP.length < 3) continue;
    // The run: consecutive plots (the arm runs outward in id order, both sides interleaved); a jump over 12 m starts a new run.
    const mids = rowP.map((p) => ({ m: [p.front!.a[0] + p.front!.u[0] * p.widthM / 2, p.front!.a[1] + p.front!.u[1] * p.widthM / 2] as Vec, p }));
    let run: typeof mids = [], best: typeof mids = [];
    for (const x of mids) {
      if (run.length > 0 && dst(run[run.length - 1]!.m, x.m) > 12) { if (run.length > best.length) best = run; run = []; }
      run.push(x);
    }
    if (run.length > best.length) best = run;
    if (best.length < 3) continue;
    const n2 = best[0]!.p.front!.nn, uOut = best[best.length - 1]!.p.front!.u;
    const last = best[best.length - 1]!;
    const lift = (m: Vec): Vec => [m[0] + n2[0] * off, m[1] + n2[1] * off];
    // Spur: from the road, 4 m past the run's outer end, across to the footway line.
    const q: Vec = [last.m[0] + uOut[0] * (last.p.widthM / 2 + 4), last.m[1] + uOut[1] * (last.p.widthM / 2 + 4)];
    const s0 = closestOnPolyline(q, route as Vec[]).pt;
    const line: Vec[] = [lift(q), ...[...best].reverse().map((x) => lift(x.m))];
    const cum = arcLengths(line), L = cum[cum.length - 1]!;
    const rng = streamFor(inp.seed, inp.layer, "shanty-paths", k);
    const mine: Plot[] = [];
    let s = 2, endAt = 0;
    const wR = [Math.max(inp.w[0], INFORMAL_W_M[0]), Math.min(inp.w[1], INFORMAL_W_M[1])] as const;
    while (s < L - 4 && out.length + mine.length < inp.cap) {
      const wl = rng.float(wR[0], wR[1]), dp = rng.float(inp.d[0], inp.d[1]);
      const a = pointAt(line, s, cum).pt, b = pointAt(line, Math.min(L, s + wl), cum).pt;
      const s1 = s;
      s += wl;
      const u = norm(sub(b, a)), nn = perp(u), w = dst(a, b);
      if (w < 0.7 * wl) continue;
      const n3: Vec = dot(nn, n2) >= 0 ? nn : [-nn[0], -nn[1]];
      const ring = ccw(quadAlong(a, u, n3, 0.1, w - 0.1, o2, o2 + dp).map(qVec));
      const qp: Polygon = { outer: ring };
      const c = areaCentroid(qp);
      if (c[0] < fr.minX || c[0] > fr.maxX || c[1] < fr.minY || c[1] > fr.maxY || inp.site.slope(c) > FOOTPRINT_MAX_SLOPE) continue;
      if (inp.fp.polygon.some((f) => pointInPolygon(c, f) || intersection(qp, f).some((x) => polygonArea(x) > 0.05))) continue;
      if (water.length > 0 && water.some((wp) => polygonsOverlap(qp, wp))) continue;
      if (inp.routes.some((rt) => ring.some((v) => closestOnPolyline(v, rt as Vec[]).d < inp.roadW / 2) || closestOnPolyline(c, rt as Vec[]).d < inp.roadW / 2 + 2)) continue;
      const bb = bbox(qp);
      if (obb2.some((ob, i) => bbTouch(bb, ob, 0) && clipArea(obstacles[i]!.outer, ring) > 0.05)) continue;
      if (placed.some((x) => bbTouch(bb, x.bb, 0) && clipArea(x.poly.outer, ring) > 0.05) || mine.some((x) => clipArea(x.polygon.outer, ring) > 0.05)) continue;
      mine.push({ id: `shantyp${ri}.${sd > 0 ? "a" : "b"}.${mine.length}`, block: null, polygon: qp, kind: "plot", garden: false, marketRow: false, ribbon: true, frontSi: -1, front: { a, u, nn: n3 }, widthM: w, frontM: w, side: sd, g: 1, rank: 4, informal: true });
      endAt = s1 + w;
    }
    if (mine.length < 2) continue;
    // The footway ends at its last plot.
    const trimmed: Vec[] = [s0, ...line.slice(0, 1)];
    for (let i = 1; i < line.length; i++) { if (cum[i]! < endAt) trimmed.push(line[i]!); }
    trimmed.push(pointAt(line, endAt, cum).pt);
    // The spur and the footway stay on land (Step 30i2: a spur ended in a river, INV-05 on a street edge).
    const tcum = arcLengths(trimmed);
    let wet = false;
    for (let t = 0; t <= tcum[tcum.length - 1]! && !wet; t += 2) wet = inp.site.waterDist(pointAt(trimmed, t, tcum).pt, 1) === 0;
    if (wet) continue;
    paths.push(trimmed);
    for (const p of mine) { out.push(p); placed.push({ poly: p.polygon, bb: bbox(p.polygon) }); }
  }
  return { paths, plots: out };
}
