// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:vanegas2012
// Promoted from spike M2/land-first (landfirst2.ts steps 4b and the roadside ribbons); the rules are original.
//
// Land-first plots (M2 §6.5.1 steps 7–9, Amendment 20, Step 28d):
//  - full partition: each block's street-fronting boundary is cut into frontage sides (split where it turns by more
//    than FRONTAGE_TURN_DEG); each side owns the land nearer to it (distance weighted by side length) up to the plot
//    depth cap (PLOT_DEPTH_M along g), cut into strips perpendicular to the side, of relative area LOT_REL_AREA
//    along g; slivers and corner wedges merge into the neighbour giving the most rectangular union; back land joins
//    the plot it touches, else becomes a yard. No land of a block is left without a lot.
//  - garden belts: in edge blocks (g ≥ GARDEN_G) the back of each deep plot (≤ GARDEN_BELT_M) becomes one contiguous
//    yard tagged garden per block side, until the green budget is met; a garden inside an empty disk over the hole
//    limit (greens counted as empty) goes back to a plain yard (capGreenHoles).
//  - suburb ribbons: plots along the approach routes just outside the footprint, each arm ≤ RIBBON_ARM_RCORE × R_core.
import { canHostBuilding, streamFor } from "@burgwright/core";
import { areaCentroid, distPointSegment, isSimpleRing, pointInPolygon, polygonArea, polygonsOverlap, qVec } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { cos } from "@burgwright/core/math";
import { intersection, intersectConvex, union } from "../../geom2/boolean.ts";
import { arcLengths, closestOnPolyline, dot, norm, obb, perp, pointAt, sub } from "../../geom2/util.ts";
import {
  FRONTAGE_TURN_DEG, FOOTPRINT_MAX_SLOPE, GARDEN_BELT_FRAC, GARDEN_BELT_M, GARDEN_G, GARDEN_HOUSE_M, GARDEN_MIN_M, LOT_DIMS,
  LOT_REL_AREA, PLOT_CUT_JITTER, PLOT_SIDE_MIN_M, PLOT_DEPTH_M, PLOT_W_MAX_M, PLOT_W_MIN_M, RIBBON_ARM_RCORE, ribbonRange,
  SLIVER_AREA, SLIVER_RECT,
} from "../../tuning.ts";
import { INF, edt2, fillPolys } from "../outline.ts";
import type { Grid } from "../outline.ts";
import type { Site } from "../site.ts";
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
  /** Yard tagged garden=1 (garden belt or edge back land): a green. */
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

const ringLen = (r: readonly Vec[]): number => { let t = 0; for (let i = 0; i < r.length; i++) t += dst(r[i]!, r[(i + 1) % r.length]!); return t; };

/**
 * Unbuildable lots (§6.6, Amendment 22): a plot that cannot hold a sound footprint (core `canHostBuilding`) is merged into the
 * same-block plot with which it shares the longest boundary, when the union is a simple polygon that passes; the union keeps
 * that neighbour's id, kind and frontage. With no such neighbour it becomes a garden yard. Ribbon plots have no block, so
 * they only become gardens.
 */
export function mergeUnbuildable(plots: readonly Plot[], streets: readonly SplitStreet[]): { plots: Plot[]; merged: number; gardens: number } {
  const out: (Plot | null)[] = plots.map((p) => p);
  const path = (p: Plot): Vec[] => (p.frontSi >= 0 && p.frontSi < streets.length ? streets[p.frontSi]!.pl : []);
  const byBlock = new Map<string, number[]>();
  out.forEach((p, i) => { if (p !== null && p.block !== null && p.kind === "plot") byBlock.set(p.block, [...(byBlock.get(p.block) ?? []), i]); });
  let merged = 0, gardens = 0;
  for (let i = 0; i < out.length; i++) {
    const p = out[i];
    if (p === null || p === undefined || p.kind !== "plot" || canHostBuilding(p.polygon, path(p))) continue;
    let best: { j: number; poly: Polygon; shared: number } | null = null;
    for (const j of p.block === null ? [] : byBlock.get(p.block) ?? []) {
      const q = out[j];
      if (j === i || q === null || q === undefined || q.kind !== "plot") continue;
      const u = joinExact(q.polygon, p.polygon);
      if (u === null) continue;
      const shared = (ringLen(p.polygon.outer) + ringLen(q.polygon.outer) - ringLen(u.outer)) / 2;
      if ((best === null || shared > best.shared + 1e-9) && canHostBuilding(u, path(q))) best = { j, poly: u, shared };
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
    } else {
      out[i] = { ...p, kind: "yard", garden: true, unbuildable: true, marketRow: false };
      gardens++;
    }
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

/** Plot area at relative area 1 (LOT_REL_AREA scales it along g): LOT_DIMS.core's mid lot. Calibration does not change it. */
export const PLOT_BASE_M2 = mid(LOT_DIMS.core.width) * mid(LOT_DIMS.core.depth);

export interface PartitionInput {
  blocks: readonly ResBlock[];
  streets: readonly SplitStreet[];
  /** Streams [seed, layer, "plots", blockId]. */
  seed: string;
  layer: string;
}

export interface PartitionStats { quantKept: number; quantPinched?: number; clipFallback: number; strips: number; merged: number; mergedSmall: number; backJoined: number; yards: number; noFrontBlocks: number }

/** Full partition of every block into lots (§6.5.1 step 8); churchyard and park blocks become one lot each. */
export function partition(inp: PartitionInput): { plots: Plot[]; stats: PartitionStats } {
  const sg = new SegGrid(inp.streets as SplitStreet[]);
  inp.streets.forEach((_, i) => sg.add(i));
  const fb0 = clipStats.fallback;
  const stats: PartitionStats = { quantKept: 0, clipFallback: 0, strips: 0, mergedSmall: 0, merged: 0, backJoined: 0, yards: 0, noFrontBlocks: 0 };
  const out: Plot[] = [];
  const cosTurn = cos((FRONTAGE_TURN_DEG * Math.PI) / 180);
  for (const blk of inp.blocks) {
    const base = { block: blk.id, garden: false, marketRow: false, ribbon: false, frontSi: -1, front: null, widthM: 0, frontM: 0, side: -1, g: blk.g };
    if (blk.kind === "church") { out.push({ ...base, id: `${blk.id}.cy`, polygon: blk.polygon, kind: "churchyard", ...(blk.church !== undefined ? { church: blk.church } : {}) }); continue; }
    if (blk.kind === "park") { out.push({ ...base, id: `${blk.id}.park`, polygon: blk.polygon, kind: "park" }); continue; }
    const rng = streamFor(inp.seed, inp.layer, "plots", blk.id);
    // A block with holes is first cut into hole-free parts (the exact clips need simple rings).
    const parts = holeFree({ outer: ccw(blk.polygon.outer), ...(blk.polygon.holes !== undefined ? { holes: blk.polygon.holes } : {}) });
    for (const [pi, B0] of parts.entries()) {
      const B: Polygon = { outer: ccw(B0.outer) };
      const pre = parts.length > 1 ? `${blk.id}.h${pi}` : blk.id;
      const BA = polygonArea(B);
      const gb = blk.g, cap = lerp2(PLOT_DEPTH_M, gb), lotA = PLOT_BASE_M2 * lerp2(LOT_REL_AREA, gb), wMax = lerp2(PLOT_W_MAX_M, gb);
      const r = B.outer, n = r.length;
      const front: number[] = [];
      for (let i = 0; i < n; i++) {
        const a = r[i]!, b = r[(i + 1) % n]!;
        const nb = sg.nearest([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 1.6);
        // Market-row blocks front the plaza, not the back lane.
        front.push(nb === null || (blk.marketRow && inp.streets[nb.si]!.role === "back") ? -1 : nb.si);
      }
      interface Side { a: Vec; b: Vec; len: number; si: number }
      const sides: Side[] = [];
      let start = front.findIndex((f, i) => f >= 0 && front[(i - 1 + n) % n]! < 0);
      if (start < 0) start = 0;
      let cur: { pts: Vec[]; dir: Vec; si: number } | null = null;
      const flush = (): void => {
        if (cur !== null) { const a = cur.pts[0]!, b = cur.pts[cur.pts.length - 1]!, len = dst(a, b); if (len >= PLOT_SIDE_MIN_M) sides.push({ a, b, len, si: cur.si }); }
        cur = null;
      };
      for (let q = 0; q < n; q++) {
        const i = (start + q) % n;
        const a = r[i]!, b = r[(i + 1) % n]!;
        if (front[i]! < 0) { flush(); continue; }
        if (dst(a, b) < 1e-9) continue;
        const d = norm(sub(b, a));
        if (cur !== null && dot(d, cur.dir) < cosTurn) flush();
        if (cur === null) cur = { pts: [a], dir: d, si: front[i]! };
        cur.pts.push(b);
        const chd = sub(b, cur.pts[0]!);
        if (Math.sqrt(dot(chd, chd)) > 5) cur.dir = norm(chd);
      }
      flush();
      if (sides.length === 0) { stats.noFrontBlocks++; stats.yards++; out.push({ ...base, id: `${pre}.y0`, polygon: B, kind: "yard" }); continue; }

      interface Lot { poly: Polygon; w: number; side: number; bb: BB; mean: number; x0: number; x1: number }
      const lots: Lot[] = [];
      const [x0, y0, x1, y1] = bbox(B);
      const D = Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2) + 50;
      const sq: Vec[] = [[x0 - 50, y0 - 50], [x1 + 50, y0 - 50], [x1 + 50, y1 + 50], [x0 - 50, y1 + 50]];
      const longest = Math.max(...sides.map((x) => x.len));
      const geo = sides.map((sd) => { const u = norm(sub(sd.b, sd.a)); return { u, nn: perp(u), a: sd.a, w: Math.min(1, Math.max(0.35, sd.len / Math.max(1, longest))) }; });
      const f = (i: number, p: Vec): number => dot(geo[i]!.nn, sub(p, geo[i]!.a)) / geo[i]!.w;
      const fr0 = (i: number, p: Vec): number => dot(geo[i]!.nn, sub(p, geo[i]!.a));
      // Side territories (argmin of the weighted distances) partition the plane; each is split at the depth cap into
      // the strips' region and back land. Back land is collected directly (no multi-operand difference).
      // Two sides on one line (a street edge broken by a notch) tie everywhere under the weighted distance, so both
      // territories would cover the whole plane and their lots overlap: they are split at the middle of their gap.
      const line1 = (i: number, j: number): boolean => dot(geo[i]!.nn, geo[j]!.nn) > SAME_LINE_COS && Math.abs(fr0(i, sides[j]!.a)) < SAME_LINE_M && Math.abs(fr0(i, sides[j]!.b)) < SAME_LINE_M;
      const sameLine = (i: number, j: number): boolean => line1(i, j) && line1(j, i);
      const along = (i: number, p: Vec): number => dot(geo[i]!.u, sub(p, geo[i]!.a));
      // A same-line group is one side for the weighted distance (its lowest index's line, the group's largest weight),
      // so the territories stay a partition; inside the group the tie lines split it.
      const rep = sides.map((_, i) => i);
      for (let i = 0; i < sides.length; i++) for (let j = 0; j < i; j++) if (rep[i] === i && sameLine(j, i)) rep[i] = rep[j]!;
      sides.forEach((_, i) => { const r0 = geo[rep[i]!]!; r0.w = Math.max(r0.w, geo[i]!.w); });
      /** The tie boundary of a same-line pair, in the frame of the lower index (so both sides clip at one line): <= 0 on i's side. */
      const tie = (i: number, j: number): ((p: Vec) => number) => {
        const o = Math.min(i, j), q = Math.max(i, j);
        const oMax = along(o, sides[o]!.b), qa = along(o, sides[q]!.a), qb = along(o, sides[q]!.b);
        const qMin = Math.min(qa, qb), qMax = Math.max(qa, qb);
        // q after o along o's direction: boundary in the gap (oMax, qMin), else in (qMax, 0).
        const after = qMin >= oMax - 1e-6, m = after ? (oMax + qMin) / 2 : qMax / 2;
        const sgn = (after ? 1 : -1) * (i === o ? 1 : -1);
        return (p) => sgn * (along(o, p) - m);
      };
      const territory = (i: number, ring: readonly Vec[], part: "front" | "back" = "front"): Vec[] => {
        let K = [...ring];
        for (let j = 0; j < sides.length && K.length >= 3; j++) {
          if (j === i) continue;
          if (rep[i] === rep[j]) { K = clipHalf(K, tie(i, j)); continue; }
          K = clipHalf(K, (p) => f(rep[i]!, p) - f(rep[j]!, p));
        }
        return K.length >= 3 ? clipHalf(K, part === "front" ? (p) => fr0(i, p) - cap : (p) => cap - fr0(i, p)) : K;
      };
      const backs: Polygon[] = [];
      sides.forEach((sd, i) => {
        const Kb = territory(i, sq, "back");
        if (Kb.length >= 3) backs.push(...clipConvexExact(B, Kb));
        const K = territory(i, sq);
        if (K.length < 3) return;
        const R = clipConvexExact(B, K);
        const Ra = R.reduce((t, p) => t + polygonArea(p), 0);
        if (Ra < 1) return;
        const { u, nn, a } = geo[i]!;
        let s0 = Infinity, s1 = -Infinity;
        for (const p of R) for (const v of p.outer) { const t = dot(u, sub(v, a)); s0 = Math.min(s0, t); s1 = Math.max(s1, t); }
        const len = s1 - s0;
        // Width-driven: the side's mean depth turns the plot area into a width, clamped to the zone's widths.
        const wT = Math.max(LOT_DIMS.core.width[0], Math.min(wMax, lotA / Math.max(1, Ra / Math.max(1, len))));
        const k = Math.max(1, Math.min(Math.floor(len / PLOT_W_MIN_M), Math.round(len / wT)));
        const cuts: number[] = [s0 - 1];
        for (let q = 1; q < k; q++) cuts.push(s0 + (q + rng.float(-PLOT_CUT_JITTER, PLOT_CUT_JITTER)) * (len / k));
        cuts.push(s1 + 1);
        for (let q = 0; q + 1 < cuts.length; q++) {
          const slab = territory(i, quadAlong(a, u, nn, cuts[q]!, cuts[q + 1]!, -D, D));
          if (slab.length < 3) continue;
          // A strip piece not on the side's frontage is back land (handled below).
          for (const piece of clipConvexExact(B, slab)) {
            if (polygonArea(piece) <= 0.5) continue;
            const onFront = piece.outer.some((v) => distPointSegment(v, sd.a, sd.b) <= 2);
            if (onFront) lots.push({ poly: piece, w: Math.min(cuts[q + 1]!, s1) - Math.max(cuts[q]!, s0), side: i, bb: bbox(piece), mean: Ra / k, x0: Math.max(cuts[q]!, s0), x1: Math.min(cuts[q + 1]!, s1) });
            else backs.push(piece);
          }
        }
      });
      stats.strips += lots.length;
      // Slivers and corner wedges merge into the neighbour giving the most rectangular union.
      const dead = new Set<number>();
      for (let i = 0; i < lots.length; i++) {
        const li = lots[i]!, ai = polygonArea(li.poly), ri = rectness(li.poly);
        const small = ai < SLIVER_AREA * li.mean;
        if (!(ri < SLIVER_RECT || small)) continue;
        let bj = -1, br = -1, bu: Polygon | null = null;
        for (let j = 0; j < lots.length; j++) {
          if (j === i || dead.has(j) || !bbTouch(li.bb, lots[j]!.bb, 0.5)) continue;
          const aj = polygonArea(lots[j]!.poly);
          if (ai + aj > 2.6 * lotA) continue;
          const u2 = joinExact(lots[j]!.poly, li.poly);
          if (u2 === null) continue;
          const ru = rectness(u2);
          if (ru > br) { br = ru; bj = j; bu = u2; }
        }
        if (bj >= 0 && bu !== null && (small || br > ri + 0.05)) {
          const lj = lots[bj]!;
          lj.poly = bu; lj.bb = bbox(bu); if (li.side === lj.side) { lj.w += li.w; lj.x0 = Math.min(lj.x0, li.x0); lj.x1 = Math.max(lj.x1, li.x1); }
          dead.add(i); stats.merged++; if (small) stats.mergedSmall++;
        }
      }
      const alive = lots.filter((_, i) => !dead.has(i));
      // Back land: what the strips left joins the plot it touches (large pieces sliced first), else a yard.
      const yards: Polygon[] = [];
      const asPlots: { poly: Polygon; side: number }[] = [];
      {
        const left0 = backs.filter((p) => polygonArea(p) > 0.5);
        const leftovers = left0.flatMap((pc) => {
          const A = polygonArea(pc);
          if (A < 2.5 * lotA) return [pc];
          const o = obb(pc.outer), k = Math.ceil(A / (1.5 * lotA)), v = perp(o.u), res: Polygon[] = [];
          for (let q = 0; q < k; q++) {
            const t0 = -o.halfLen + (2 * o.halfLen * q) / k - (q === 0 ? 1 : 0), t1 = -o.halfLen + (2 * o.halfLen * (q + 1)) / k + (q === k - 1 ? 1 : 0);
            res.push(...clipConvexExact(pc, quadAlong(o.c, o.u, v, t0, t1, -(o.halfWid + 5), o.halfWid + 5)));
          }
          return res;
        });
        for (const piece of leftovers) {
          if (polygonArea(piece) <= 0.5) continue;
          if (polygonArea(piece) < 2.5 * lotA) {
            const pb = bbox(piece);
            let bj = -1, bu: Polygon | null = null;
            for (let j = 0; j < alive.length; j++) {
              if (!bbTouch(pb, alive[j]!.bb, 0.5)) continue;
              const u2 = joinExact(alive[j]!.poly, piece);
              if (u2 !== null && (bu === null || polygonArea(u2) < polygonArea(bu))) { bj = j; bu = u2; }
            }
            if (bj >= 0 && bu !== null) { alive[bj]!.poly = bu; alive[bj]!.bb = bbox(bu); stats.backJoined++; continue; }
          }
          // Block conservation (Amendment 22): a block whose frontage strips came out empty (a crescent round a churchyard,
          // where one side's territory swallows the block) still gets lots: leftover pieces touching a street become plots.
          if (alive.length === 0) {
            let bs = -1, bd = 2;
            sides.forEach((sd, j) => { const d = Math.min(...piece.outer.map((v) => distPointSegment(v, sd.a, sd.b))); if (d <= bd) { bd = d; bs = j; } });
            if (bs >= 0) { asPlots.push({ poly: piece, side: bs }); continue; }
          }
          yards.push(piece);
        }
      }
      // A slab cut into several frontage pieces gives them one x range: they get no run (§6.5.5 re-plot skips them).
      const xKey = (l: Lot): string => `${l.side}:${l.x0}:${l.x1}`;
      const xSeen = new Map<string, number>();
      for (const l of alive) xSeen.set(xKey(l), (xSeen.get(xKey(l)) ?? 0) + 1);
      alive.forEach((l, q) => {
        const g0 = geo[l.side]!;
        const chord = xSeen.get(xKey(l)) === 1 ? { chord: { run: pi * 1000 + l.side, x0: l.x0, x1: l.x1 } } : {};
        out.push({ ...base, id: `${pre}.p${q}`, polygon: l.poly, kind: "plot", marketRow: blk.marketRow && inp.streets[sides[l.side]!.si]!.role === "plaza", frontSi: sides[l.side]!.si, front: { a: g0.a, u: g0.u, nn: g0.nn }, widthM: l.w, frontM: frontage(l.poly, inp.streets[sides[l.side]!.si]!), side: l.side, ...chord });
      });
      asPlots.forEach((c, q) => {
        const g0 = geo[c.side]!, sd = sides[c.side]!;
        out.push({ ...base, id: `${pre}.f${q}`, polygon: c.poly, kind: "plot", marketRow: blk.marketRow && inp.streets[sd.si]!.role === "plaza", frontSi: sd.si, front: { a: g0.a, u: g0.u, nn: g0.nn }, widthM: Math.sqrt(polygonArea(c.poly)), frontM: frontage(c.poly, inp.streets[sd.si]!), side: c.side });
      });
      yards.forEach((p, q) => { stats.yards++; out.push({ ...base, id: `${pre}.y${q}`, polygon: p, kind: "yard" }); });
    }
  }
  stats.clipFallback = clipStats.fallback - fb0;
  return { plots: out.filter((p) => polygonArea(p.polygon) >= 4 || meanWidth(p.polygon) > SLIVER_MIN_W_M), stats };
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

/**
 * Garden belts (§6.5.1 step 7): in edge blocks (g ≥ GARDEN_G), in priority order, the back of each deep plot becomes
 * garden; the gardens of one block side are joined into one yard (one per contiguous
 * piece). Stops once the garden area reaches `budgetM2`. Returns the new lot list.
 */
export function gardenBelts(plots: readonly Plot[], blocks: readonly ResBlock[], budgetM2: number, seed: string, layer: string): { plots: Plot[]; gardenM2: number; belts: number } {
  const rng = streamFor(seed, layer, "gardens");
  let gardenM2 = 0;
  const byBlock = new Map<string, number[]>();
  plots.forEach((p, i) => { if (p.block !== null) { let l = byBlock.get(p.block); if (l === undefined) byBlock.set(p.block, (l = [])); l.push(i); } });
  const pri = blocks.map((b) => ({ b, k: rng.float(0, 1) + b.g }));
  pri.sort((x, y) => y.k - x.k || (x.b.id < y.b.id ? -1 : 1));
  const replaced = new Map<number, Plot[]>();
  let belts = 0;
  for (const { b } of pri) {
    if (gardenM2 >= budgetM2) break;
    if (b.kind !== "plots" || b.g < GARDEN_G) continue;
    const bySide = new Map<number, Polygon[]>();
    for (const i of byBlock.get(b.id) ?? []) {
      const p = plots[i]!;
      if (p.kind !== "plot" || p.front === null || p.marketRow) continue;
      const { a, u, nn } = p.front;
      let dmax = 0;
      for (const v of p.polygon.outer) dmax = Math.max(dmax, dot(nn, sub(v, a)));
      if (dmax < GARDEN_HOUSE_M + GARDEN_MIN_M) continue;
      const belt = Math.min(GARDEN_BELT_M, GARDEN_BELT_FRAC * dmax, dmax - GARDEN_HOUSE_M);
      const cut = dmax - belt, big = 1e4;
      const house = clipConvexExact(p.polygon, quadAlong(a, u, nn, -big, big, -big, cut));
      const gard = clipConvexExact(p.polygon, quadAlong(a, u, nn, -big, big, cut, big)).filter((q) => polygonArea(q) > 0.5);
      const A = polygonArea(p.polygon), Ah = house.reduce((t, q) => t + polygonArea(q), 0), Ag = gard.reduce((t, q) => t + polygonArea(q), 0);
      if (house.length !== 1 || gard.length === 0 || Math.abs(Ah + Ag - A) > 0.5 || Ag < 20) continue;
      replaced.set(i, [{ ...p, polygon: house[0]! }]);
      let l = bySide.get(p.side);
      if (l === undefined) bySide.set(p.side, (l = []));
      l.push(...gard);
    }
    for (const side of [...bySide.keys()].sort((x, y) => x - y)) {
      // Joined edge to edge (joinExact), repeatedly; pieces that share no single chain stay separate yards.
      const flat = [...bySide.get(side)!];
      for (let changed = true; changed; ) {
        changed = false;
        for (let x = 0; x < flat.length && !changed; x++) for (let y = x + 1; y < flat.length && !changed; y++) {
          const j = joinExact(flat[x]!, flat[y]!);
          if (j !== null) { flat[x] = j; flat.splice(y, 1); changed = true; }
        }
      }
      flat.forEach((q, k) => {
        gardenM2 += polygonArea(q);
        belts++;
        const host = byBlock.get(b.id)![0]!;
        const list = replaced.get(host) ?? [plots[host]!];
        list.push({ id: `${b.id}.g${side}.${k}`, block: b.id, polygon: q, kind: "yard", garden: true, marketRow: false, ribbon: false, frontSi: -1, front: null, widthM: 0, frontM: 0, side, g: b.g });
        replaced.set(host, list);
      });
    }
  }
  const res: Plot[] = [];
  plots.forEach((p, i) => res.push(...(replaced.get(i) ?? [p])));
  return { plots: res, gardenM2, belts };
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
        // Inside = left of a→c (ccw ring). Of the four surrounding grid points, the nearest one on the inside.
        const x0 = Math.floor(v[0] * 10) / 10, y0 = Math.floor(v[1] * 10) / 10;
        let best: Vec | null = null, bd = Infinity;
        for (const cand of [[x0, y0], [x0 + 0.1, y0], [x0, y0 + 0.1], [x0 + 0.1, y0 + 0.1]] as Vec[]) {
          const cg: Vec = [g(cand[0]), g(cand[1])];
          if ((c[0] - a[0]) * (cg[1] - a[1]) - (c[1] - a[1]) * (cg[0] - a[0]) < 0) continue;
          const d = dst(cg, v);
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
      const okA = (t: number): boolean => Math.abs(t - A0) <= 0.5 || (Ar > 0 && Math.abs(t - Ar) <= 0.5 && Math.abs(t - A0) <= QROUND_REL * A0);
      if (loops.length === 0 || !okA(tot)) {
        // Else the clipper resolves the rounded ring (its input is on the grid already, so its vertices stay put).
        loops = r.length >= 3 ? union({ outer: r }).filter((x) => (x.holes ?? []).length === 0).map((x) => ccw(x.outer)) : [];
        tot = loops.reduce((t, l) => t + ringSigned(l), 0);
      }
      if (loops.length > 0 && okA(tot)) {
        loops.sort((x, y) => ringSigned(y) - ringSigned(x));
        res[i] = { ...plots[i]!, polygon: { outer: loops[0]! } };
        loops.slice(1).forEach((l, q) => extra.push({ ...plots[i]!, id: `${plots[i]!.id}.k${q}`, polygon: { outer: l }, kind: plots[i]!.kind === "plot" ? "yard" : plots[i]!.kind, frontSi: -1, front: null, widthM: 0, frontM: 0 }));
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
  // Round-robin over the arms, one frontage step (both sides) each, so arms with room make up for blocked ones.
  const st = arms.map((arm) => ({ arm, rng: streamFor(inp.seed, inp.layer, inp.key ?? "ribbons", String(arm.ri)), cum: arcLengths(arm.pl), s: 2, made: 0, done: false }));
  while (out.length < inp.target && st.some((x) => !x.done)) {
    for (const x of st) {
      if (x.done || out.length >= inp.target) continue;
      const { arm, rng, cum } = x, L = cum[cum.length - 1]!;
      if (x.s >= L - 6) { x.done = true; continue; }
      const WR = inp.w ?? ribbonRange.w, DR = inp.d ?? ribbonRange.d;
      const wl = rng.float(WR[0], WR[1]), dp = rng.float(DR[0], DR[1]);
      const a = pointAt(arm.pl, x.s, cum).pt, b = pointAt(arm.pl, Math.min(L, x.s + wl), cum).pt;
      x.s += wl;
      const u = norm(sub(b, a)), nn = perp(u), w = dst(a, b);
      if (w < 0.7 * wl) continue;
      for (const sd of [1, -1]) {
        if (out.length >= inp.target) break;
        const n2: Vec = [nn[0] * sd, nn[1] * sd];
        // A 0.1 m gap each side and a 0.05 m² overlap limit: neighbours on a bend fan out, and rounding to the
        // 0.1 m grid must not push them over INV-L1's 0.5 m² (Step 28e).
        // Quantized here, so the overlap test sees the emitted geometry (the block is the lot itself).
        const ring = ccw(quadAlong(a, u, n2, 0.1, w - 0.1, o, o + dp).map(qVec));
        const qp: Polygon = { outer: ring };
        const c = areaCentroid(qp);
        if (c[0] < fr.minX || c[0] > fr.maxX || c[1] < fr.minY || c[1] > fr.maxY || site.slope(c) > FOOTPRINT_MAX_SLOPE) continue;
        if (fp.polygon.some((q) => pointInPolygon(c, q) || intersection(qp, q).some((x) => polygonArea(x) > 0.05))) continue;
        if (water.length > 0 && site.waterDist(c, 60) < dp / 2 + 4 && water.some((wp) => polygonsOverlap(qp, wp))) continue;
        // Clear of every route's carriageway (other arms may run alongside).
        if (routes.some((rt) => ring.some((v) => closestOnPolyline(v, rt as Vec[]).d < inp.roadW / 2) || closestOnPolyline(c, rt as Vec[]).d < inp.roadW / 2 + 2)) continue;
        const bb = bbox(qp);
        // Raw clipped area (no clean-up): intersectConvex drops thin slivers, which INV-L1 still counts (Step 28e).
        if (out.some((p, k) => bbTouch(bb, bbs[k]!, 0) && clipArea(p.polygon.outer, ring) > 0.05)) continue;
        if (avoidBB.some((ab, k) => bbTouch(bb, ab, 0) && clipArea(inp.avoid![k]!.outer, ring) > 0.05)) continue;
        out.push({ id: `${inp.key === undefined ? "rb" : inp.key}${arm.ri}.${x.made}`, block: null, polygon: qp, kind: "plot", garden: false, marketRow: false, ribbon: true, frontSi: -1, front: { a, u, nn: n2 }, widthM: w, frontM: w, side: sd, g: 1 });
        bbs.push(bb);
        x.made++;
      }
    }
  }
  return out;
}
