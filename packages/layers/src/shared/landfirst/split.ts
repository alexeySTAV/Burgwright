// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:value-noise
// Recursive split rules are original, promoted from spike M2/land-first (landfirst2.ts step 3).
//
// Land-first blocks (M2 §6.5.1 step 6, Amendment 20): the footprint minus mains, water, plaza and reserves forms
// cells; each cell over its max block area, length or width (density gradient g, per-cell size factor) is split by
// a new street or lane, recursively.
//  - direction: an orientation field (noise ⊕ radial to the plaza ⊕ tangent of the nearest main), then its normal;
//  - candidates scored on T ends on streets, JUNCTION_SPACING_M, angles near 90° (under ~64° heavily penalised);
//    a cut that leaves a piece without street frontage is rejected and the next of the best four is tried;
//  - THROUGH_CUT_SHARE of cut ends continue across the street they land on (4-way); no junction of degree ≥ 5;
//  - bends (lanes ±16 %, streets ±6 %, sin² profile: ends straight) plus a lane wiggle;
//  - classes: street if ≥ 90 m, depth ≤ 4 and T at both ends; otherwise lane. No paths inside the outline;
//  - a lane end that is not on a street stops EDGE_LANE_STOP_M inside; the rest of its line is a plot boundary.
import { streamFor } from "@burgwright/core";
import type { Rng } from "@burgwright/core";
import { areaCentroid, distPointSegment, pointInPolygon, polygonArea, polylineIntersectsPolygonInterior } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { atan2, cos, sin } from "@burgwright/core/math";
import { difference, union } from "../../geom2/boolean.ts";
import { sausage } from "../../geom2/buffer.ts";
import { fbm2, saltFrom } from "../../geom2/noise.ts";
import { closestOnPolyline, dot, norm, obb, perp, segIntersect, slice, sub } from "../../geom2/util.ts";
import {
  BLOCK_AREA_CORE, BLOCK_AREA_EDGE, BLOCK_HALF_W_M, BLOCK_LEN_M, BLOCK_MIN_MEAN_W_M, BLOCK_MIN_SPLIT_M2, BLOCK_SIZE_FACTOR, CUT_BEND,
  EDGE_LANE_STOP_M, GRADIENT_RANGE, JUNCTION_SPACING_M, LF_WIDTH, MAINS_CITY_POPULATION, ORIENT_FIELD, STREET_CUT,
  THROUGH_CUT_SHARE, CUT_ANGLE_MIN_DEG, LANE_JOIN_BEND_M, LANE_JOIN_MIN_DEG, PLOT_DEPTH_MIN_M, THIN_PENALTY, CORE_G, STRIP_AIM_M, STRIP_FRONT_MIN_M, STRIP_MIN_M,
} from "../../tuning.ts";
import type { Footprint } from "./footprint.ts";
import type { Main } from "./mains.ts";

/** Strip depth (m) of a piece (§6.5.1 step 6, Amendment 23): the median cross-section, perpendicular to the longest
 *  edge, over the middle 60% of that edge's span. Holes are ignored. */
export function stripDepth(ring: readonly Vec[]): number {
  let bi = 0, bl = -1;
  for (let i = 0; i < ring.length; i++) { const l = dst(ring[i]!, ring[(i + 1) % ring.length]!); if (l > bl) { bl = l; bi = i; } }
  if (bl <= 0) return 0;
  const a = ring[bi]!, b = ring[(bi + 1) % ring.length]!;
  const u: Vec = [(b[0] - a[0]) / bl, (b[1] - a[1]) / bl], n: Vec = [-u[1], u[0]];
  let u0 = Infinity, u1 = -Infinity;
  for (const v of ring) { const p = dot(u, v); u0 = Math.min(u0, p); u1 = Math.max(u1, p); }
  const ds: number[] = [];
  for (let k = 0; k < 7; k++) {
    const x = u0 + (u1 - u0) * (0.2 + (0.6 * k) / 6);
    const hits: number[] = [];
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i]!, q = ring[(i + 1) % ring.length]!, pu = dot(u, p), qu = dot(u, q);
      if ((pu <= x) === (qu <= x)) continue;
      const t = (x - pu) / (qu - pu);
      hits.push(dot(n, p) + t * (dot(n, q) - dot(n, p)));
    }
    hits.sort((m1, m2) => m1 - m2);
    let sum = 0;
    for (let i = 0; i + 1 < hits.length; i += 2) sum += hits[i + 1]! - hits[i]!;
    ds.push(sum);
  }
  ds.sort((m1, m2) => m1 - m2);
  return ds[3]!;
}

/** Strip thickness (m) of a piece along its main/plaza frontage (§6.5.1 step 5b Strip floor, Amendment 27): rays from
 *  points every 2 m along each ring edge `isFront` accepts (edges under 4 m skipped), inward along the edge normal, to
 *  the nearest crossing of any ring of the piece; the length-weighted median. `len` is the frontage length; t is
 *  Infinity when len is 0. `hits` (optional) gathers the ray length per outer-ring edge hit (-1: a hole). */
export function stripThickness(poly: Polygon, isFront: (a: Vec, b: Vec) => boolean, hits?: Map<number, number>): { t: number; len: number } {
  const o = poly.outer, rings = [o, ...(poly.holes ?? [])];
  let a2 = 0;
  for (let i = 0; i < o.length; i++) { const p = o[i]!, q = o[(i + 1) % o.length]!; a2 += p[0] * q[1] - q[0] * p[1]; }
  const sgn = a2 >= 0 ? 1 : -1;
  const samples: { d: number; w: number }[] = [];
  let len = 0;
  for (let i = 0; i < o.length; i++) {
    const a = o[i]!, b = o[(i + 1) % o.length]!, l = dst(a, b);
    if (l < 4 || !isFront(a, b)) continue;
    len += l;
    const u: Vec = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n: Vec = [-u[1] * sgn, u[0] * sgn];
    const k = Math.max(1, Math.round(l / 2));
    for (let j = 0; j < k; j++) {
      const f = (j + 0.5) / k, p: Vec = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      let best = Infinity, bm = -1;
      for (const r of rings) for (let m = 0; m < r.length; m++) {
        if (r === o && m === i) continue;
        const c = r[m]!, e = sub(r[(m + 1) % r.length]!, c), den = n[0] * e[1] - n[1] * e[0];
        if (Math.abs(den) < 1e-12) continue;
        const w = sub(c, p), s = (w[0] * e[1] - w[1] * e[0]) / den, t = (w[0] * n[1] - w[1] * n[0]) / den;
        if (t < 0 || t > 1 || s <= 0.05) continue;
        if (s < best) { best = s; bm = r === o ? m : -1; }
      }
      if (isFinite(best)) samples.push({ d: best, w: l / k });
      if (hits !== undefined && isFinite(best)) hits.set(bm, (hits.get(bm) ?? 0) + l / k);
    }
  }
  if (samples.length === 0) return { t: Infinity, len };
  samples.sort((x, y) => x.d - y.d);
  const tot = samples.reduce((t, x) => t + x.w, 0);
  let acc = 0;
  for (const x of samples) { acc += x.w; if (acc >= tot / 2) return { t: x.d, len }; }
  return { t: samples[samples.length - 1]!.d, len };
}

/** The two rings of a convex-or-not ring clipped by the half planes either side of the line a + t·dir. */
function halves(ring: readonly Vec[], a: Vec, dir: Vec): [Vec[], Vec[]] {
  const nn: Vec = [-dir[1], dir[0]];
  const side = (v: Vec): number => nn[0] * (v[0] - a[0]) + nn[1] * (v[1] - a[1]);
  const clip = (sgn: number): Vec[] => {
    const out: Vec[] = [];
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i]!, q = ring[(i + 1) % ring.length]!, sp = sgn * side(p), sq = sgn * side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    return out;
  };
  return [clip(1), clip(-1)];
}

export type SplitClass = "street" | "lane" | "path";
/** main: a main street (§6.5.1 step 4); plaza: the plaza's edge; cut: a split street/lane; through: the
 *  continuation of a cut across the street it landed on; track: a field main's track outside the outline;
 *  back: the market back lane (§6.5.1 step 7, Step 28d). */
/** Reach (m) of an otherwise isolated quay's ends to the nearest street. */
const QUAY_LINK_M = 80;
/** Reach (m) of an isolated quay chain's nearer end when nothing is within QUAY_LINK_M. */
const QUAY_LINK_FAR_M = 300;

export type SplitRole = "main" | "plaza" | "cut" | "through" | "track" | "back" | "quay";

export interface SplitStreet {
  pl: Vec[];
  cls: SplitClass;
  role: SplitRole;
  widthM: number;
  /** Split depth of the cell it cut (cuts); -1 otherwise. */
  depth: number;
  /** Main id (role main / track). */
  main?: number;
  /** Points where other streets end on this one (T points). */
  ts: Vec[];
  /** A quay chain that was linked to a street: its own two ends (the stretches beyond them are the link, not a quay; Step 30k). */
  body?: [Vec, Vec];
}

export interface SplitNode { id: string; at: Vec; degree: number }
export interface SplitEdge { id: string; from: string; to: string; path: Vec[]; cls: SplitClass; role: SplitRole; widthM: number; main?: number }

export interface Block {
  id: string;
  polygon: Polygon;
  /** Density gradient at the centroid. */
  g: number;
  /** Max block area of this cell (gradient × size factor) and its split depth. */
  maxAreaM2: number;
  depth: number;
}

export interface SplitInput {
  fp: Footprint;
  plaza: Polygon;
  /** Plaza centre: the density gradient and the radial field are taken around it. */
  market: Vec;
  mains: readonly Main[];
  /** Holes in the cell set besides the plaza (citadel, step 7 reserves). Not street frontage. */
  reserves?: readonly Polygon[];
  /** Extra lanes laid before the split (the market back lane, Step 28d): T'd onto a street within 10 m at each
   *  end, crossing the mains they meet (4-way); their carriageway is cut from the cells. */
  lanes?: readonly (readonly Vec[])[];
  /** Quay centrelines (port towns, Step 28e): frontage streets of width `quayW`, handled like the back lanes. */
  quays?: readonly (readonly Vec[])[];
  quayW?: number;
  population: number;
  /** Streams [seed, layer, "split"] (field) and [seed, layer, "split", cellId] (per cell). */
  seed: string;
  layer: string;
}

export interface SplitResult {
  streets: SplitStreet[];
  nodes: SplitNode[];
  edges: SplitEdge[];
  blocks: Block[];
  stats: { cuts: number; throughCuts: number; deadEnds: number; unsplit: number; refusedDegree: number; refusedReserve: number; refusedCross: number; refusedFloor: number; refusedAngle: number; lastResortAngle: number };
}

const dst = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
const plLen = (pl: readonly Vec[]): number => { let s = 0; for (let i = 1; i < pl.length; i++) s += dst(pl[i - 1]!, pl[i]!); return s; };
const lerp2 = (ab: readonly [number, number], t: number): number => ab[0] + (ab[1] - ab[0]) * t;
const smoothstep = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const SNAP_M = 1.5;
const ringLen = (r: readonly Vec[]): number => { let s = 0; for (let i = 0; i < r.length; i++) s += dst(r[i]!, r[(i + 1) % r.length]!); return s; };
/** A cell no plot fits in (mean width 2A/P under BLOCK_MIN_MEAN_W_M, Step 28e3) is unplottable land, not a block (FR-32). */
const plottable = (p: Polygon, minA: number): boolean => { const A = polygonArea(p); return A > minA && (2 * A) / [p.outer, ...(p.holes ?? [])].reduce((t, r) => t + ringLen(r), 0) >= BLOCK_MIN_MEAN_W_M; };
const MAX_DEGREE = 4;

/** Uniform-grid index of street segments (tracks are never frontage). */
export class SegGrid {
  readonly cell = 40;
  readonly map = new Map<string, [number, number][]>();
  readonly streets: SplitStreet[];
  constructor(streets: SplitStreet[]) { this.streets = streets; }
  add(si: number): void {
    const pl = this.streets[si]!.pl;
    for (let k = 1; k < pl.length; k++) {
      const a = pl[k - 1]!, b = pl[k]!;
      const i0 = Math.floor(Math.min(a[0], b[0]) / this.cell), i1 = Math.floor(Math.max(a[0], b[0]) / this.cell);
      const j0 = Math.floor(Math.min(a[1], b[1]) / this.cell), j1 = Math.floor(Math.max(a[1], b[1]) / this.cell);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const kk = i + "," + j;
        let l = this.map.get(kk);
        if (l === undefined) this.map.set(kk, (l = []));
        l.push([si, k]);
      }
    }
  }
  /** The polyline properly crosses a street (a hit farther than `tol` from both of its ends; Step 28e, FR-32). */
  crosses(pl: readonly Vec[], tol: number): boolean {
    const e0 = pl[0]!, e1 = pl[pl.length - 1]!;
    for (let k = 1; k < pl.length; k++) {
      const a = pl[k - 1]!, b = pl[k]!;
      const i0 = Math.floor(Math.min(a[0], b[0]) / this.cell), i1 = Math.floor(Math.max(a[0], b[0]) / this.cell);
      const j0 = Math.floor(Math.min(a[1], b[1]) / this.cell), j1 = Math.floor(Math.max(a[1], b[1]) / this.cell);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const [si, m] of this.map.get(i + "," + j) ?? []) {
        const q = this.streets[si]!.pl;
        if (m >= q.length) continue;
        const x = segIntersect(a, b, q[m - 1]!, q[m]!);
        if (x !== null && dst(x.pt, e0) > tol && dst(x.pt, e1) > tol) return true;
      }
    }
    return false;
  }
  /** The street (not `skip`) first crossed by the segment a→b, and the crossing (Step 28l). */
  firstHit(a: Vec, b: Vec, skip: number): { si: number; pt: Vec } | null {
    let best: { si: number; pt: Vec; t: number } | null = null;
    const i0 = Math.floor(Math.min(a[0], b[0]) / this.cell), i1 = Math.floor(Math.max(a[0], b[0]) / this.cell);
    const j0 = Math.floor(Math.min(a[1], b[1]) / this.cell), j1 = Math.floor(Math.max(a[1], b[1]) / this.cell);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const [si, m] of this.map.get(i + "," + j) ?? []) {
      const s = this.streets[si]!;
      if (si === skip || s.role === "track" || m >= s.pl.length) continue;
      const x = segIntersect(a, b, s.pl[m - 1]!, s.pl[m]!);
      if (x !== null && x.t > 1e-6 && x.t < 1 - 1e-6 && (best === null || x.t < best.t || (x.t === best.t && si < best.si))) best = { si, pt: x.pt, t: x.t };
    }
    return best;
  }
  /** Nearest frontage street centreline point within its half-width + slack. */
  nearest(p: Vec, slack: number): { si: number; q: Vec; tan: Vec } | null {
    let best: { si: number; q: Vec; tan: Vec; e: number } | null = null;
    const r = 20 + slack;
    const i0 = Math.floor((p[0] - r) / this.cell), i1 = Math.floor((p[0] + r) / this.cell);
    const j0 = Math.floor((p[1] - r) / this.cell), j1 = Math.floor((p[1] + r) / this.cell);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const [si, k] of this.map.get(i + "," + j) ?? []) {
      const s = this.streets[si]!;
      if (s.role === "track") continue;
      const a = s.pl[k - 1]!, b = s.pl[k]!;
      const d = distPointSegment(p, a, b);
      if (d > s.widthM / 2 + slack) continue;
      const e = d - s.widthM / 2;
      if (best === null || e < best.e - 1e-9 || (Math.abs(e - best.e) <= 1e-9 && si < best.si)) {
        const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
        const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
        best = { si, q: [a[0] + dx * t, a[1] + dy * t], tan: norm([dx, dy]), e };
      }
    }
    return best === null ? null : { si: best.si, q: best.q, tan: best.tan };
  }
}

/** Junction registry: positions with their current degree (street ends count 1, T points on an interior 3). */
class Nodes {
  readonly cell = 40;
  readonly list: { p: Vec; deg: number }[] = [];
  readonly map = new Map<string, number[]>();
  find(p: Vec, r: number): number {
    let best = -1, bd = r;
    const i = Math.floor(p[0] / this.cell), j = Math.floor(p[1] / this.cell);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const k of this.map.get(a + "," + b) ?? []) {
      const d = dst(p, this.list[k]!.p);
      if (d <= bd) { bd = d; best = k; }
    }
    return best;
  }
  nearestD(p: Vec): number { const k = this.find(p, this.cell); return k < 0 ? Infinity : dst(p, this.list[k]!.p); }
  /** Attach one street end at p: an existing node within SNAP_M gains a degree, else a node of degree `fresh`. */
  attach(p: Vec, fresh: number): Vec {
    const k = this.find(p, SNAP_M);
    if (k >= 0) { this.list[k]!.deg++; return this.list[k]!.p; }
    const key = Math.floor(p[0] / this.cell) + "," + Math.floor(p[1] / this.cell);
    let l = this.map.get(key);
    if (l === undefined) this.map.set(key, (l = []));
    l.push(this.list.length);
    this.list.push({ p, deg: fresh });
    return p;
  }
  /** Where an end at p would land (snapped), or null if that would make a junction of degree ≥ 5. */
  probe(p: Vec): Vec | null {
    const k = this.find(p, SNAP_M);
    if (k < 0) return p;
    return this.list[k]!.deg + 1 > MAX_DEGREE ? null : this.list[k]!.p;
  }
}

interface Cell { id: string; poly: Polygon; depth: number; fac: number; rng: Rng; kids: number; force?: { q: Vec; dir: Vec; si: number } | undefined }
type End = { si: number; q: Vec } | null;

export function splitBlocks(inp: SplitInput): SplitResult {
  const { fp, plaza, market, mains, seed, layer } = inp;
  const big = inp.population >= MAINS_CITY_POPULATION;
  const W = { main: LF_WIDTH.main[big ? 1 : 0], street: LF_WIDTH.street[big ? 1 : 0], lane: LF_WIDTH.lane };
  const salt = saltFrom(streamFor(seed, layer, "split"));
  const Rcore = Math.sqrt(fp.targetM2 / Math.PI);
  const grad = (p: Vec): number => smoothstep(GRADIENT_RANGE[0], GRADIENT_RANGE[1], dst(p, market) / Rcore);

  const streets: SplitStreet[] = [];
  const sg = new SegGrid(streets);
  const nodes = new Nodes();
  const addStreet = (st: SplitStreet): number => { streets.push(st); sg.add(streets.length - 1); return streets.length - 1; };

  // Plaza edge (frontage, width 0) and the mains. A main ends on the plaza edge or on another main (a T point).
  const ring = plaza.outer;
  const plazaSi = addStreet({ pl: [...ring, ring[0]!], cls: "street", role: "plaza", widthM: 0, depth: -1, ts: [] });
  nodes.attach(ring[0]!, 2);
  const mainSi: number[] = [];
  for (const mn of mains) {
    const pl = mn.path.map((p) => [p[0], p[1]] as Vec);
    mainSi[mn.id] = addStreet({ pl, cls: "street", role: "main", widthM: W.main, depth: -1, main: mn.id, ts: [] });
  }
  for (const mn of mains) {
    const st = streets[mainSi[mn.id]!]!;
    nodes.attach(st.pl[0]!, 1);
    let tgt = mn.end === "plaza" ? plazaSi : mainSi[mn.joins!]!;
    // A main that runs into the plaza ends where it first meets the plaza edge: its last point may lie past a corner of the
    // plaza (a main joining another main there), and the line would then cross the edge twice without a junction
    // (Step 32b8, town s7). A main so cut ends on the plaza.
    {
      let hit: { k: number; pt: Vec } | null = null;
      for (let k = 1; k < st.pl.length && hit === null; k++) {
        let bt = Infinity;
        for (let r = 0; r < ring.length; r++) {
          const x = segIntersect(st.pl[k - 1]!, st.pl[k]!, ring[r]!, ring[(r + 1) % ring.length]!);
          if (x !== null && x.t < bt) { bt = x.t; hit = { k, pt: x.pt }; }
        }
      }
      if (hit !== null && dst(hit.pt, st.pl[0]!) > 1) { st.pl.splice(hit.k, st.pl.length - hit.k, hit.pt); tgt = plazaSi; }
    }
    const e = st.pl[st.pl.length - 1]!;
    const q = closestOnPolyline(e, streets[tgt]!.pl).pt;
    const at = nodes.attach(q, 3);
    st.pl[st.pl.length - 1] = at;
    streets[tgt]!.ts.push(at);
    if (mn.track !== undefined && mn.track !== null) {
      const tp = mn.track.path.map((p) => [p[0], p[1]] as Vec);
      tp[0] = st.pl[0]!;
      streets.push({ pl: tp, cls: "path", role: "track", widthM: 3, depth: -1, main: mn.id, ts: [] });
      nodes.attach(st.pl[0]!, 1);
    }
  }
  /** A crossing that snapped to a node up to a few metres off both lines: both pass through the node (a junction, Step 28l). */
  const thread = (poly: Vec[], j: number, at: Vec): void => {
    if (dst(poly[j - 1]!, at) < 0.05 || dst(poly[j]!, at) < 0.05) return;
    poly.splice(j, 0, at);
  };
  const mainPls = mainSi.filter((x) => x !== undefined).map((si) => streets[si]!.pl);
  const laneSi: number[] = [];
  const laneIn = [...(inp.lanes ?? []).map((pl) => ({ pl, quay: false })), ...(inp.quays ?? []).map((pl) => ({ pl, quay: true }))];
  for (const { pl: lane, quay } of laneIn) {
    const pl = lane.map((p) => [p[0], p[1]] as Vec);
    const ts: Vec[] = [];
    for (const si of mainSi) {
      if (si === undefined) continue;
      const mp = streets[si]!.pl;
      for (let i = 1; i < pl.length; i++) for (let j = 1; j < mp.length; j++) {
        const x = segIntersect(pl[i - 1]!, pl[i]!, mp[j - 1]!, mp[j]!);
        if (x === null) continue;
        const at = nodes.attach(x.pt, 4);
        if (dst(at, x.pt) > 0.05) { thread(pl, i, at); thread(mp, j, at); }
        ts.push(at); streets[si]!.ts.push(at);
      }
    }
    // Crossing an earlier lane or quay: a junction on both.
    for (const si of laneSi) {
      const lp = streets[si]!.pl;
      for (let i = 1; i < pl.length; i++) for (let j = 1; j < lp.length; j++) {
        const x = segIntersect(pl[i - 1]!, pl[i]!, lp[j - 1]!, lp[j]!);
        if (x === null) continue;
        const at = nodes.attach(x.pt, 4);
        if (dst(at, x.pt) > 0.05) { thread(pl, i, at); thread(lp, j, at); }
        ts.push(at); streets[si]!.ts.push(at);
      }
    }
    // A quay that crosses nothing and has no street within 10 m of an end would be an island (removed later with its
    // lots): its ends reach out to the nearest street instead.
    // An open lane (the castle ring lane where part of it lies outside the footprint, Step 32b4) that crosses nothing is as isolated as a quay.
    const closedLane = pl.length > 3 && dst(pl[0]!, pl[pl.length - 1]!) < 0.05;
    const isolated = (quay || !closedLane) && ts.length === 0 && [pl[0]!, pl[pl.length - 1]!].every((e) => sg.nearest(e, 10) === null);
    const pick = (end: Vec, slack: number): ReturnType<SegGrid["nearest"]> => {
      let nb = sg.nearest(end, slack);
      // The link never runs through water or a reserve (Step 28i: it cut the corner of a harbour basin).
      if (nb !== null && (inp.reserves ?? []).some((r) => polylineIntersectsPolygonInterior([end, nb!.q], r))) nb = null;
      // Nor across another street: a link that would cross one ends on it, at the first crossing (Step 28l: a 52 m
      // quay link crossed a main near its start without a junction).
      if (nb !== null) { const hit = sg.firstHit(end, nb.q, nb.si); if (hit !== null) nb = { si: hit.si, q: hit.pt, tan: nb.tan }; }
      return nb;
    };
    // A closed ring that crosses nothing (the castle ring lane, Step 28n2) would be an island: it starts at the vertex
    // nearest a street, which it links to (within QUAY_LINK_FAR_M), and only that end is linked.
    const ringIsland = !quay && ts.length === 0 && pl.length > 3 && dst(pl[0]!, pl[pl.length - 1]!) < 0.05;
    if (ringIsland) {
        let bi = -1, bd = Infinity;
      for (let i = 0; i < pl.length - 1; i++) { const nb = pick(pl[i]!, QUAY_LINK_FAR_M); if (nb !== null && dst(nb.q, pl[i]!) < bd) { bd = dst(nb.q, pl[i]!); bi = i; } }
      if (bi > 0) { const body = pl.slice(0, -1); pl.length = 0; pl.push(...body.slice(bi), ...body.slice(0, bi), body[bi]!); }
    }
    const ends: Vec[] = [pl[0]!, pl[pl.length - 1]!];
    const via: (Vec | null)[] = [null, null];
    const nbs = ends.map((e, k) => (ringIsland ? (k === 0 ? pick(e, QUAY_LINK_FAR_M) : null) : pick(e, isolated ? QUAY_LINK_M : 10)));
    // A quay chain with no street within QUAY_LINK_M would be removed as an island and the port would have no quay
    // (Step 28l): its nearer end reaches out farther, to the nearest street a link can reach.
    if (isolated && nbs[0] === null && nbs[1] === null) {
      const far = ends.map((e) => pick(e, QUAY_LINK_FAR_M));
      const d = far.map((f, k) => (f === null ? Infinity : dst(f.q, ends[k]!)));
      if (d[0]! < Infinity || d[1]! < Infinity) { const k = d[0]! <= d[1]! ? 0 : 1; nbs[k] = far[k]!; }
    }
    // Still nothing (water or a reserve lies on the straight way to the nearest street): look for any street a clear
    // link reaches, probing from points around the end (Step 28q3, port-town s15: a quay across the harbour basin).
    if (isolated && nbs[0] === null && nbs[1] === null) {
      let best: { k: number; nb: NonNullable<ReturnType<SegGrid["nearest"]>>; d: number } | null = null;
      for (const k of [0, 1]) {
        const end = ends[k]!;
        for (const R of [60, 120, 200]) for (let b = 0; b < 16; b++) {
          const th = (b * 2 * Math.PI) / 16, probe: Vec = [end[0] + R * cos(th), end[1] + R * sin(th)];
          const nb = sg.nearest(probe, QUAY_LINK_FAR_M);
          if (nb === null) continue;
          const d = dst(nb.q, end);
          if (d > QUAY_LINK_FAR_M || (best !== null && d >= best.d)) continue;
          // The quay end itself may sit inside the water cut (its bank margin): test the link from 10 m along it.
          const t0 = Math.min(0.5, 10 / Math.max(d, 1e-9)), from: Vec = [end[0] + (nb.q[0] - end[0]) * t0, end[1] + (nb.q[1] - end[1]) * t0];
          if ((inp.reserves ?? []).some((r) => polylineIntersectsPolygonInterior([from, nb.q], r))) continue;
          const hit = sg.firstHit(end, nb.q, nb.si);
          if (hit !== null) continue;
          best = { k, nb, d };
        }
      }
      if (best !== null) nbs[best.k] = best.nb;
      else {
        // The basin lies between the quay and every street: a link with one bend round it, clear of water and streets.
        const clear = (a: Vec, b: Vec, skip: number): boolean => {
          const d = dst(a, b), t0 = Math.min(0.5, 10 / Math.max(d, 1e-9)), from: Vec = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0];
          return !(inp.reserves ?? []).some((r) => polylineIntersectsPolygonInterior([from, b], r)) && sg.firstHit(a, b, skip) === null;
        };
        // The bend link leaves the quay's own end without running back over the quay (Step 32b3, port-town s3: a link at
        // 4 degrees to the last quay segment crossed it).
        const clearOfSelf = (k: number, v: Vec): boolean => {
          const end = ends[k]!, nx = k === 0 ? pl[1]! : pl[pl.length - 2]!;
          const ux = v[0] - end[0], uy = v[1] - end[1], wx = nx[0] - end[0], wy = nx[1] - end[1];
          const c = (ux * wx + uy * wy) / Math.max(1e-9, Math.sqrt(ux * ux + uy * uy) * Math.sqrt(wx * wx + wy * wy));
          if (c > 0.9) return false;
          for (let i = 1; i < pl.length; i++) {
            const x = segIntersect(end, v, pl[i - 1]!, pl[i]!);
            if (x !== null && x.t > 0.01) return false;
          }
          return true;
        };
        let bestV: { k: number; via: Vec; nb: NonNullable<ReturnType<SegGrid["nearest"]>>; len: number } | null = null;
        for (const k of [0, 1]) {
          const end = ends[k]!;
          for (const R of [60, 100, 150, 220]) for (let b = 0; b < 24; b++) {
            const th = (b * 2 * Math.PI) / 24, v: Vec = [end[0] + R * cos(th), end[1] + R * sin(th)];
            if (!clear(end, v, -1) || !clearOfSelf(k, v)) continue;
            const nb = sg.nearest(v, QUAY_LINK_FAR_M);
            if (nb === null) continue;
            const len = R + dst(v, nb.q);
            if (len > 2 * QUAY_LINK_FAR_M || (bestV !== null && len >= bestV.len) || !clear(v, nb.q, nb.si)) continue;
            bestV = { k, via: v, nb, len };
          }
        }
        if (bestV !== null) { nbs[bestV.k] = bestV.nb; via[bestV.k] = bestV.via; }
      }
    }
    const body: [Vec, Vec] = [pl[0]!, pl[pl.length - 1]!];
    let linked = false;
    for (const k of [0, 1]) {
      const end = ends[k]!, nb = nbs[k]!;
      if (nb !== null && dst(nb.q, end) > 0.1) {
        const at = nodes.attach(nb.q, 3);
        // An end within 3 m of its snap point is replaced by it (no 1 m stub doubling back across the host).
        // Nor does the link double back: a lane that already runs through the snap point (Step 28l: a hook of 4 m
        // that crossed the host) starts there.
        const nx = k === 0 ? pl[1]! : pl[pl.length - 2]!;
        const hooks = pl.length > 2 && distPointSegment(at, end, nx) < 0.5 && (end[0] - at[0]) * (nx[0] - end[0]) + (end[1] - at[1]) * (nx[1] - end[1]) < 0;
        const v = via[k] ?? null;
        const near = v === null && (dst(at, end) < 3 || hooks) && pl.length > 2;
        if (!near) linked = true;
        if (k === 0) { if (near) pl[0] = at; else if (v !== null) pl.unshift(at, v); else pl.unshift(at); } else if (near) pl[pl.length - 1] = at; else if (v !== null) pl.push(v, at); else pl.push(at);
        streets[nb.si]!.ts.push(at);
      } else nodes.attach(end, 1);
    }
    laneSi.push(addStreet(quay ? { pl, cls: "street", role: "quay", widthM: inp.quayW ?? W.street, depth: -1, ts, ...(linked ? { body } : {}) } : { pl, cls: "lane", role: "back", widthM: W.lane, depth: -1, ts }));
  }

  /** Axial field (doubled-angle blend): noise ⊕ radial to the plaza ⊕ tangent of the nearest main. */
  const field = (p: Vec): number => {
    let sx = 0, sy = 0;
    const add = (ang: number, w: number): void => { sx += w * cos(2 * ang); sy += w * sin(2 * ang); };
    add(fbm2(salt, p[0] / ORIENT_FIELD.scaleM, p[1] / ORIENT_FIELD.scaleM, 2) * Math.PI * 1.4, ORIENT_FIELD.noise);
    add(atan2(p[1] - market[1], p[0] - market[0]), ORIENT_FIELD.radial);
    let bd = Infinity, bt: Vec = [1, 0];
    for (const pl of mainPls) {
      const c = closestOnPolyline(p, pl);
      if (c.d < bd) { bd = c.d; bt = sub(pl[Math.min(pl.length - 1, c.seg + 1)]!, pl[c.seg]!); }
    }
    add(atan2(bt[1], bt[0]), (ORIENT_FIELD.mainK * ORIENT_FIELD.mainM) / (ORIENT_FIELD.mainM + bd));
    return atan2(sy, sx) / 2;
  };

  const holes: Polygon[] = [plaza, ...(inp.reserves ?? []), ...mains.flatMap((mn) => sausage(streets[mainSi[mn.id]!]!.pl, W.main / 2)), ...laneSi.flatMap((si) => sausage(streets[si]!.pl, streets[si]!.widthM / 2))];
  const cells0 = difference(fp.polygon, ...holes).filter((c) => polygonArea(c) > 30);
  const mkCell = (id: string, poly: Polygon, depth: number): Cell => {
    const rng = streamFor(seed, layer, "split", id);
    return { id, poly, depth, fac: rng.float(BLOCK_SIZE_FACTOR[0], BLOCK_SIZE_FACTOR[1]), rng, kids: 0 };
  };
  const queue: Cell[] = cells0.map((c, i) => mkCell(`c${i}`, c, 0));
  const blocks: { cell: Cell; g: number; maxA: number }[] = [];
  const stats = { cuts: 0, throughCuts: 0, deadEnds: 0, unsplit: 0, refusedDegree: 0, refusedReserve: 0, refusedCross: 0, refusedFloor: 0, refusedAngle: 0, lastResortAngle: 0 };

  let head = 0;
  /** Cuts square off the cell's longest frontage sides (from the side's middle across the cell), longest first. */
  const frontageCuts = (poly: Polygon): { pa: Vec; pb: Vec; ends: End[] }[] => {
    const o = poly.outer, sides: { l: number; a: Vec; b: Vec }[] = [];
    for (let i = 0; i < o.length; i++) {
      const a = o[i]!, b = o[(i + 1) % o.length]!, l = dst(a, b);
      if (l < 12) continue;
      if (sg.nearest([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 1.6) !== null) sides.push({ l, a, b });
    }
    sides.sort((x, y) => y.l - x.l);
    const out: { pa: Vec; pb: Vec; ends: End[] }[] = [];
    // Several anchors per side (Step 33h): a side's middle may sit on a bend where no square cut passes; the ends of a long side often do.
    for (const T of [0.5, 0.25, 0.75, 0.1, 0.9]) for (const sd of sides.slice(0, 6)) {
      const mid: Vec = [sd.a[0] + (sd.b[0] - sd.a[0]) * T, sd.a[1] + (sd.b[1] - sd.a[1]) * T], en = sg.nearest(mid, 1.6);
      if (en === null) continue;
      let dir = perp(en.tan);
      if (dot(dir, sub(mid, en.q)) < 0) dir = [-dir[0], -dir[1]];
      const anchor: Vec = [mid[0] + dir[0], mid[1] + dir[1]];
      if (!pointInPolygon(anchor, poly)) continue;
      const [sa, sb] = crossings(poly, anchor, dir);
      if (!isFinite(sa) || !isFinite(sb) || sb - sa < 20) continue;
      const pa: Vec = [anchor[0] + dir[0] * sa, anchor[1] + dir[1] * sa], pb: Vec = [anchor[0] + dir[0] * sb, anchor[1] + dir[1] * sb];
      const e1 = sg.nearest(pb, 3);
      out.push({ pa, pb, ends: [{ si: en.si, q: en.q }, e1 ? { si: e1.si, q: e1.q } : null] });
    }
    return out;
  };
  /** Boundary crossings of the line anchor + t·dir nearest on either side. */
  const crossings = (poly: Polygon, anchor: Vec, dir: Vec): [number, number] => {
    let sa = -Infinity, sb = Infinity;
    for (const r of [poly.outer, ...(poly.holes ?? [])]) for (let i = 0; i < r.length; i++) {
      const a = r[i]!, b = r[(i + 1) % r.length]!;
      const e = sub(b, a), den = dir[0] * e[1] - dir[1] * e[0];
      if (Math.abs(den) < 1e-12) continue;
      const w = sub(a, anchor);
      const sp = (w[0] * e[1] - w[1] * e[0]) / den, up = (w[0] * dir[1] - w[1] * dir[0]) / den;
      if (up < 0 || up > 1) continue;
      if (sp < 0 && sp > sa) sa = sp;
      if (sp > 0 && sp < sb) sb = sp;
    }
    return [sa, sb];
  };

  /** A ring edge on a main or the plaza (the strip floor's frontage, Amendment 27). */
  const onMain = (a: Vec, b: Vec): boolean => {
    const en = sg.nearest([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 1.6);
    if (en === null) return false;
    const role = streets[en.si]!.role;
    return role === "main" || role === "plaza";
  };
  /** Strip floor (§6.5.1 step 6, Amendment 27): a piece fronting a main or the plaza (≥ STRIP_FRONT_MIN_M) left thinner
   *  than STRIP_MIN_M, and thinner than 0.9 × the cell (a cut across the strip keeps its thickness), breaks the floor. */
  const breaksFloor = (cellPoly: Polygon, pieces: readonly Polygon[], floor: number): boolean => {
    let tCell: number | null = null;
    for (const p of pieces) {
      const s = stripThickness(p, onMain);
      if (s.len < STRIP_FRONT_MIN_M || s.t >= floor) continue;
      tCell ??= stripThickness(cellPoly, onMain).t;
      if (s.t < 0.9 * tCell) return true;
    }
    return false;
  };
  const hasFront = (p: Polygon, extra: readonly Vec[], extraW: number): boolean => p.outer.some((a, i) => {
    const b = p.outer[(i + 1) % p.outer.length]!;
    if (dst(a, b) <= 2) return false;
    const mid: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return sg.nearest(mid, 1.6) !== null || (extra.length > 1 && closestOnPolyline(mid, extra).d < extraW / 2 + 1.6);
  });

  /** Apply a cut from pa to pb (on the cell boundary) with its street ends; false if refused. */
  let angleBand = true;
  const SIN_MIN = sin((CUT_ANGLE_MIN_DEG * Math.PI) / 180);
  const applyCut = (cell: Cell, pa: Vec, pb: Vec, ends: End[], through: boolean, startQ?: Vec, floor = STRIP_MIN_M): boolean => {
    const rng = cell.rng;
    // Degree cap: an end may not raise a junction to degree 5.
    const at: [Vec | null, Vec | null] = [startQ ?? (ends[0] ? ends[0].q : null), ends[1] ? ends[1].q : null];
    const snapped: [Vec | null, Vec | null] = [at[0] === null ? null : nodes.probe(at[0]), at[1] === null ? null : nodes.probe(at[1])];
    if ((at[0] !== null && snapped[0] === null) || (at[1] !== null && snapped[1] === null)) { stats.refusedDegree++; return false; }
    const len = dst(pa, pb);
    const both = at[0] !== null && at[1] !== null;
    const cls: SplitClass = both && len >= STREET_CUT.minM && cell.depth <= STREET_CUT.maxDepth ? "street" : "lane";
    const w = cls === "street" ? W.street : W.lane;
    const dir = norm(sub(pb, pa)), nrm = perp(dir);
    const bend0 = through || len < 30 ? 0 : rng.float(-1, 1) * (cls === "lane" ? CUT_BEND.lane : CUT_BEND.street) * len;
    const wig0 = cls === "lane" && !through ? Math.min(CUT_BEND.wiggleMaxM, CUT_BEND.wigglePerM * len) * rng.float(0.3, 1) : 0;
    const hk = rng.int(2, 3), ph = rng.float(0, 2 * Math.PI);
    const nS = Math.max(2, Math.min(30, Math.ceil(len / 5)));
    let raw: Vec[] = [];
    const build = (bend: number, wig: number): Vec[] => {
      const out: Vec[] = [];
      if (snapped[0] !== null) out.push(snapped[0]);
      for (let q = 0; q <= nS; q++) {
        const f = q / nS, s2 = sin(Math.PI * f) ** 2, off = bend * s2 + wig * s2 * sin(ph + hk * Math.PI * f);
        out.push([pa[0] + (pb[0] - pa[0]) * f + nrm[0] * off, pa[1] + (pb[1] - pa[1]) * f + nrm[1] * off]);
      }
      if (snapped[1] !== null) out.push(snapped[1]);
      // A cut point within 1 m of a snapped end, or one the line doubles back over, makes a hook across the host
      // street (Step 28l: a 1 cm stub past a junction crossed it): the end replaces it.
      for (const k of [0, 1]) {
        if (snapped[k as 0 | 1] === null) continue;
        const idx = (i: number): number => (k === 0 ? i : out.length - 1 - i);
        while (out.length > 3) {
          const s = out[idx(0)]!, a = out[idx(1)]!, b = out[idx(2)]!;
          if (dst(s, a) >= 1 && (a[0] - s[0]) * (b[0] - a[0]) + (a[1] - s[1]) * (b[1] - a[1]) >= 0) break;
          out.splice(idx(1), 1);
        }
      }
      raw = out;
      return squareEnds(out);
    };
    // An end on a street that would meet it under LANE_JOIN_MIN_DEG bends square to it over LANE_JOIN_BEND_M (Step 28f4b).
    const squareEnds = (o: Vec[]): Vec[] => {
      for (const k of [0, 1]) {
        const sn = snapped[k as 0 | 1];
        if (sn === null || o.length < 3 || nodes.find(sn, 12) >= 0) continue;
        const host = sg.nearest(sn, 0.5);
        if (host === null) continue;
        const idx = (i: number): number => (k === 0 ? i : o.length - 1 - i);
        let j = 1;
        while (j < o.length - 1 && dst(o[idx(j)]!, sn) < LANE_JOIN_BEND_M) j++;
        if (j >= o.length - 1 || dst(o[idx(j)]!, sn) < LANE_JOIN_BEND_M + 2) continue;
        const v = norm(sub(o[idx(j)]!, sn));
        if (Math.abs(v[0] * host.tan[0] + v[1] * host.tan[1]) <= cos((LANE_JOIN_MIN_DEG * Math.PI) / 180)) continue;
        const sd = v[0] * host.tan[1] - v[1] * host.tan[0] >= 0 ? 1 : -1;
        const bend: Vec = [sn[0] - sd * host.tan[1] * LANE_JOIN_BEND_M, sn[1] + sd * host.tan[0] * LANE_JOIN_BEND_M];
        const rest = k === 0 ? o.slice(j) : o.slice(0, o.length - j);
        o = k === 0 ? [sn, bend, ...rest] : [...rest, bend, sn];
      }
      return o;
    };
    // A bent cut may leave a non-convex cell, and a snapped end may graze a corner (the plaza edge): the line must
    // not cross a street except at its own ends (FR-32, Step 28e). Bent first, then straight; else refused.
    let full = build(bend0, wig0);
    if (sg.crosses(full, 0.05)) {
      if (bend0 === 0 && wig0 === 0) { stats.refusedCross++; return false; }
      full = build(0, 0);
      if (sg.crosses(full, 0.05)) { stats.refusedCross++; return false; }
    }
    // Square ends (Amendment 28): the end segment (to the first point 4 m along) meets the landed street in the band.
    let sinMin = 1;
    for (const k of [0, 1]) {
      const q = snapped[k as 0 | 1];
      if (q === null) continue;
      let v: Vec | null = null;
      for (let i = 1; i < raw.length && v === null; i++) { const c = raw[k === 0 ? i : raw.length - 1 - i]!; if (dst(c, q) >= 4) v = c; }
      const en = k === 0 ? ends[0] ?? null : ends[1] ?? null;
      if (v === null || en === null) continue;
      const hp = streets[en.si]!.pl, cp = closestOnPolyline(q, hp);
      const ha = hp[cp.seg]!, hb = hp[cp.seg + 1]!, hl = dst(ha, hb) || 1;
      const d = norm(sub(v, q));
      sinMin = Math.min(sinMin, Math.abs((d[0] * (hb[1] - ha[1]) - d[1] * (hb[0] - ha[0])) / hl));
    }
    const outOfBand = sinMin < SIN_MIN;
    if (outOfBand && angleBand) { stats.refusedAngle++; return false; }
    // An end not on a street stops one plot depth short; the rest of the line stays a plot boundary.
    const L = plLen(full);
    const s0 = snapped[0] === null ? Math.min(0.35 * L, EDGE_LANE_STOP_M) : 0;
    const s1 = snapped[1] === null ? L - Math.min(0.35 * L, EDGE_LANE_STOP_M) : L;
    const trimmed = s0 > 0 || s1 < L;
    const pl = trimmed ? slice(full, s0, s1) : full;
    if (pl.length < 2 || plLen(pl) < 4) return false;
    const cutter = trimmed ? union(...sausage(pl, w / 2), ...sausage(full, 0.15)) : sausage(pl, w / 2);
    const allPieces = difference(cell.poly, ...cutter);
    const pieces = allPieces.filter((p) => polygonArea(p) > 20);
    // Step 33i: the clipper may drop a large piece of a cell with a hole (river-town s8: 14 000 m2 of a 14 500 m2 cell came back as two
    // slivers, a 32 m empty disk); a cut that loses more land than its own corridor is refused.
    if (polygonArea(cell.poly) - allPieces.reduce((t, p) => t + polygonArea(p), 0) > plLen(full) * (w + 0.3) * 1.3 + 100) return false;
    // A cell with holes (a reserve or the plaza inside it) is not separated by one cut from its outer ring to a hole;
    // such a cut is kept when it opens a hole (one piece, fewer holes), and the next cut splits the piece (Step 28e3).
    const opens = pieces.length === 1 && (pieces[0]!.holes ?? []).length < (cell.poly.holes ?? []).length;
    if (pieces.length < 2 && !opens) return false;
    if (!pieces.every((p) => hasFront(p, pl, w))) return false;
    if (breaksFloor(cell.poly, pieces, floor)) { stats.refusedFloor++; return false; }
    // A snapped or bent cut may clip a reserve's corner (the citadel: a street through its wall without a gate, Step 28e).
    const plS: Vec[] = [snapped[0] ?? pl[0]!, ...pl.slice(1, -1), snapped[1] ?? pl[pl.length - 1]!];
    if ((inp.reserves ?? []).some((r) => polylineIntersectsPolygonInterior(plS, r))) { stats.refusedReserve++; return false; }
    // Commit: junctions, T points, the street, the child cells.
    for (let k = 0; k < 2; k++) {
      const q = snapped[k as 0 | 1];
      if (q === null) { nodes.attach(pl[k === 0 ? 0 : pl.length - 1]!, 1); stats.deadEnds++; continue; }
      nodes.attach(q, 3);
      if (k === 1 || startQ === undefined) streets[ends[k]!.si]!.ts.push(q);
    }
    if (snapped[0] !== null) pl[0] = snapped[0];
    if (snapped[1] !== null) pl[pl.length - 1] = snapped[1];
    const si = addStreet({ pl, cls, role: through ? "through" : "cut", widthM: w, depth: cell.depth, ts: [] });
    stats.cuts++;
    if (outOfBand) stats.lastResortAngle++;
    if (through) stats.throughCuts++;
    for (const p of pieces) queue.push(mkCell(`${cell.id}.${cell.kids++}`, p, cell.depth + 1));
    // Continue across the street it lands on (a cross), now and then.
    for (let k = 0; k < 2; k++) {
      const q = snapped[k as 0 | 1], en = ends[k] ?? null;
      if (q === null || en === null || (k === 0 && startQ !== undefined)) continue;
      const host = streets[en.si]!;
      if (host.role === "plaza" || rng.float(0, 1) >= THROUGH_CUT_SHARE) continue;
      const od: Vec = k === 1 ? dir : [-dir[0], -dir[1]];
      const p: Vec = [q[0] + od[0] * (host.widthM / 2 + 3), q[1] + od[1] * (host.widthM / 2 + 3)];
      let tgt: Cell | undefined;
      for (let i = head + 1; i < queue.length && tgt === undefined; i++) if (queue[i]!.force === undefined && pointInPolygon(p, queue[i]!.poly)) tgt = queue[i];
      if (tgt === undefined) {
        const bi = blocks.findIndex((b) => pointInPolygon(p, b.cell.poly) && polygonArea(b.cell.poly) > 1.3 * BLOCK_MIN_SPLIT_M2);
        if (bi >= 0) { tgt = blocks[bi]!.cell; blocks.splice(bi, 1); queue.push(tgt); }
      }
      if (tgt !== undefined) tgt.force = { q, dir: od, si: en.si };
    }
    void si;
    return true;
  };

  for (head = 0; head < queue.length; head++) {
    const cell = queue[head]!;
    const A = polygonArea(cell.poly);
    if (cell.force !== undefined) {
      const f = cell.force;
      cell.force = undefined;
      if (A > 1.2 * BLOCK_MIN_SPLIT_M2) {
        const hw = streets[f.si]!.widthM / 2;
        const anchor: Vec = [f.q[0] + f.dir[0] * (hw + 1.5), f.q[1] + f.dir[1] * (hw + 1.5)];
        if (pointInPolygon(anchor, cell.poly)) {
          const [sa, sb] = crossings(cell.poly, anchor, f.dir);
          if (isFinite(sa) && isFinite(sb) && sb > 25) {
            const pa: Vec = [anchor[0] + f.dir[0] * sa, anchor[1] + f.dir[1] * sa], pb: Vec = [anchor[0] + f.dir[0] * sb, anchor[1] + f.dir[1] * sb];
            const e1 = sg.nearest(pb, 3);
            if (applyCut(cell, pa, pb, [{ si: f.si, q: f.q }, e1 ? { si: e1.si, q: e1.q } : null], true, f.q)) continue;
          }
        }
      }
    }
    const c0 = areaCentroid(cell.poly), g = grad(c0);
    const o = obb(cell.poly.outer);
    const maxA = lerp2([BLOCK_AREA_CORE, BLOCK_AREA_EDGE], g) * cell.fac;
    const rl = (2 * o.halfLen) / (lerp2(BLOCK_LEN_M, g) * cell.fac);
    const rw = (2 * o.halfWid) / (2 * lerp2(BLOCK_HALF_W_M, g) * 1.15 * Math.sqrt(cell.fac));
    const ra = A / maxA;
    if ((rl <= 1 && rw <= 1 && ra <= 1) || A < BLOCK_MIN_SPLIT_M2) { blocks.push({ cell, g, maxA }); continue; }
    const phi = field(o.c);
    const rng = cell.rng;
    const cands: { score: number; pa: Vec; pb: Vec; ends: End[] }[] = [];
    // A ring cell around a reserve has no line through its centre: when no cut was found, retry further out from it.
    for (const t0s of [[0, 0.15, -0.15, 0.3, -0.3], [0.45, -0.45, 0.6, -0.6, 0.75, -0.75]]) {
    if (cands.length > 0) break;
    for (const base of [phi, phi + Math.PI / 2]) for (const t0 of t0s) {
      const ang = base + rng.float(-0.1, 0.1);
      const dir: Vec = [cos(ang), sin(ang)], nn = perp(dir);
      let n0 = Infinity, n1 = -Infinity, d0 = Infinity, d1 = -Infinity;
      for (const v of cell.poly.outer) { const pn = dot(nn, v), pd = dot(dir, v); n0 = Math.min(n0, pn); n1 = Math.max(n1, pn); d0 = Math.min(d0, pd); d1 = Math.max(d1, pd); }
      const eN = n1 - n0, eD = d1 - d0;
      const nAt = (n0 + n1) / 2 + (t0 * eN) / 2 + rng.float(-0.04, 0.04) * eN;
      const anchor: Vec = [o.c[0] + nn[0] * (nAt - dot(nn, o.c)), o.c[1] + nn[1] * (nAt - dot(nn, o.c))];
      if (!pointInPolygon(anchor, cell.poly)) continue;
      const [sa, sb] = crossings(cell.poly, anchor, dir);
      if (!isFinite(sa) || !isFinite(sb) || sb - sa < 20) continue;
      const pa: Vec = [anchor[0] + dir[0] * sa, anchor[1] + dir[1] * sa], pb: Vec = [anchor[0] + dir[0] * sb, anchor[1] + dir[1] * sb];
      const near = [pa, pb].map((p) => sg.nearest(p, 3));
      if (near[0] === null && near[1] === null) continue;
      let score = Math.abs(t0) * 10 + 35 * Math.max(0, eD / Math.max(1, eN) - 0.75);
      if (Math.min(nAt - n0, n1 - nAt) < 16) score += 50;
      for (const en of near) {
        if (en === null) { score += 45; continue; }
        const nd = nodes.nearestD(en.q);
        if (nd < JUNCTION_SPACING_M) score += (JUNCTION_SPACING_M - nd) * 6;
        const sn = Math.abs(dir[0] * en.tan[1] - dir[1] * en.tan[0]);
        score += (1 - sn) * 90 + (sn < 0.9 ? 300 : 0);
      }
      if (g < CORE_G) {
        // Thickness (Amendment 23): a piece thinner than 2 × PLOT_DEPTH_MIN_M, and thinner than the cell, is penalised.
        const tCell = stripDepth(cell.poly.outer);
        for (const h of halves(cell.poly.outer, pa, [pb[0] - pa[0], pb[1] - pa[1]])) {
          if (h.length < 3 || polygonArea({ outer: h }) < 200) continue;
          const t = stripDepth(h);
          if (t < 2 * PLOT_DEPTH_MIN_M && t < 0.9 * tCell) score += THIN_PENALTY;
        }
      }
      cands.push({ score, pa, pb, ends: near.map((x) => (x ? { si: x.si, q: x.q } : null)) });
    }
    }
    cands.sort((a, b) => a.score - b.score);
    let done = false;
    // Strip floor (Amendment 27): every candidate is first tried at the aim STRIP_AIM_M, then at the floor STRIP_MIN_M.
    for (const fl of [STRIP_AIM_M, STRIP_MIN_M]) {
      if (!done) for (const c of cands.slice(0, 4)) if (applyCut(cell, c.pa, c.pb, c.ends, false, undefined, fl)) { done = true; break; }
      // Fallback (DECISIONS 28c): the rest of the candidates, then cuts square off the cell's longest frontage sides.
      if (!done) for (const c of cands.slice(4)) if (applyCut(cell, c.pa, c.pb, c.ends, false, undefined, fl)) { done = true; break; }
    }
    if (!done) for (const c of frontageCuts(cell.poly)) if (applyCut(cell, c.pa, c.pb, c.ends, false)) { done = true; break; }
    // Last resort (Step 30k3): a cell over 1.4 x its maximum area is cut even if every cut breaks the strip floor (a floor
    // is a preference; an unsplit oversize block is an INV-T3-class loss of structure).
    if (!done && polygonArea(cell.poly) > 1.4 * maxA) {
      // The angle band is waived here; the candidate closest to 90 degrees goes first.
      angleBand = false;
      const sinOf = (c: { pa: Vec; pb: Vec; ends: End[] }): number => {
        const d = norm(sub(c.pb, c.pa));
        let m = 1;
        for (const e of c.ends) if (e !== null) { const h = sg.nearest(e.q, 1); if (h !== null) m = Math.min(m, Math.abs(d[0] * h.tan[1] - d[1] * h.tan[0])); }
        return m;
      };
      cands.sort((a, b) => sinOf(b) - sinOf(a));
      for (const c of cands) if (applyCut(cell, c.pa, c.pb, c.ends, false, undefined, 0)) { done = true; break; }
      if (!done) for (const c of frontageCuts(cell.poly)) if (applyCut(cell, c.pa, c.pb, c.ends, false, undefined, 0)) { done = true; break; }
    }
    angleBand = true;
    if (!done) { stats.unsplit++; blocks.push({ cell, g, maxA }); }
  }

  const graph = buildGraph(streets);
  return {
    streets,
    ...graph,
    blocks: blocks.filter((b) => plottable(b.cell.poly, 0)).map((b) => ({ id: b.cell.id, polygon: b.cell.poly, g: b.g, maxAreaM2: b.maxA, depth: b.cell.depth })).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    stats,
  };
}

/** Street graph: each street split at its T points; nodes merged on a 0.5 m key. */
export function buildGraph(streets: readonly SplitStreet[]): { nodes: SplitNode[]; edges: SplitEdge[] } {
  const ids = new Map<string, SplitNode>();
  const nodeAt = (p: Vec): string => {
    const key = Math.round(p[0] * 2) + "," + Math.round(p[1] * 2);
    let n = ids.get(key);
    if (n === undefined) { n = { id: `n${ids.size + 1}`, at: p, degree: 0 }; ids.set(key, n); }
    n.degree++;
    return n.id;
  };
  const edges: SplitEdge[] = [];
  for (const st of streets) {
    const total = plLen(st.pl);
    const bodyS = st.body === undefined ? null : st.body.map((b) => closestOnPolyline(b, st.pl).s);
    const cuts = [{ s: 0, p: st.pl[0]! }, { s: total, p: st.pl[st.pl.length - 1]! }, ...st.ts.map((t) => ({ s: closestOnPolyline(t, st.pl).s, p: t })), ...(st.body === undefined ? [] : st.body.map((b, i) => ({ s: bodyS![i]!, p: b })))]
      .sort((a, b) => a.s - b.s)
      .filter((x, i, arr) => i === 0 || x.s - arr[i - 1]!.s > 0.3);
    for (let k = 0; k + 1 < cuts.length; k++) {
      const path = slice(st.pl, cuts[k]!.s, cuts[k + 1]!.s);
      if (path.length < 2) continue;
      path[0] = cuts[k]!.p;
      path[path.length - 1] = cuts[k + 1]!.p;
      // The link of a quay to its street is an ordinary street, never a quay edge (Step 30k: one ran 300 m inland).
      const mid = (cuts[k]!.s + cuts[k + 1]!.s) / 2, isLink = bodyS !== null && (mid < bodyS[0]! - 0.01 || mid > bodyS[1]! + 0.01);
      edges.push({ id: `e${edges.length + 1}`, from: nodeAt(path[0]!), to: nodeAt(path[path.length - 1]!), path, cls: isLink ? "street" : st.cls, role: isLink ? "cut" : st.role, widthM: st.widthM, ...(st.main !== undefined ? { main: st.main } : {}) });
    }
  }
  return { nodes: [...ids.values()], edges };
}

/** Junction angles: for every node of degree ≥ 3, the smallest angle between its edges (directions taken 10 m along). */
export function junctionAngles(r: Pick<SplitResult, "nodes" | "edges">): { degree: number[]; minAngleDeg: number[] } {
  const dirs = new Map<string, number[]>();
  for (const e of r.edges) {
    for (const [nid, path] of [[e.from, e.path], [e.to, [...e.path].reverse()]] as const) {
      const p0 = path[0]!;
      const L = plLen(path);
      const q = slice(path, 0, Math.min(10, L));
      const p1 = q[q.length - 1]!;
      let l = dirs.get(nid);
      if (l === undefined) dirs.set(nid, (l = []));
      l.push(atan2(p1[1] - p0[1], p1[0] - p0[0]));
    }
  }
  const degree: number[] = [], minAngleDeg: number[] = [];
  for (const n of r.nodes) {
    degree.push(n.degree);
    if (n.degree < 3) continue;
    const a = [...(dirs.get(n.id) ?? [])].sort((x, y) => x - y);
    let m = Infinity;
    for (let i = 0; i < a.length; i++) m = Math.min(m, i + 1 < a.length ? a[i + 1]! - a[i]! : a[0]! + 2 * Math.PI - a[i]!);
    minAngleDeg.push((m * 180) / Math.PI);
  }
  return { degree, minAngleDeg };
}
