// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Perimeter blocks and lots of the planned extension (M3a §6.5, FR-32 lane rule). Blocks are the
// parts of E left once every street corridor is cut out (the same cells as the faces of the planar
// street graph clipped to E, §6.5). Lots are strips perpendicular to the frontage along each block
// side, reaching the block's centre line (clamped to [PLANNED_LOT_D_MIN, dMax]); the longer street
// gets the corner lot; only the centre band they cannot reach is the `yard` lot, or a second ring of
// lots on an inserted lane when it exceeds YARD_MAX_M2; the lots tile their block (INV-L3, Step 24b).
// Pure: no ids, no model.
import type { Polygon, Vec } from "@burgwright/core/geom";
import { SpatialGrid, areaCentroid, distPointSegment, isSimplePolygon, pointInPolygon, polygonArea, polygonsOverlap, qVec, distPolylineRing } from "@burgwright/core/geom";
import { withinClosure } from "../geom2/polyindex.ts";
import type { Rng } from "@burgwright/core";
import { bufferPolyline, grow } from "../geom2/buffer.ts";
import { difference, differenceKeepingHoles, differencePieces, intersection, intersectionArea, union } from "../geom2/boolean.ts";
import { shrink } from "../geom2/buffer.ts";
import { arcLengths, closestOnPolyline, obb, pointAt, segIntersect } from "../geom2/util.ts";
import { LANE_WALL_CLEAR_M, LANE_WIDTH_M, LOT_MIN_AREA_M2, PERCEE_WIDTH_M, PLANNED_LOT_D_MIN, PLANNED_LOT_W, YARD_MAX_M2, YARD_MIN_M2 } from "./tuning.ts";

export interface LotStreet { id: string; path: readonly Vec[]; widthM: number; /** Planned, ring or avenue: a lane may end on it. */ isNew: boolean }
export interface LotOut { poly: Polygon; frontage: string; /** A point of the lot on its frontage side, to re-resolve the frontage after edge splits. */ at: Vec; kind: "perimeter" | "yard"; block: number }
export interface LaneOut { id: string; block: number; /** The blocks the lane serves (parts of the block it cut). */ blocks: number[]; path: Vec[]; widthM: number; ends: [{ street: string | null; at: Vec }, { street: string | null; at: Vec }] }
export interface BlockOut { id: number; poly: Polygon; lots: LotOut[]; centroid: Vec; areaM2: number; /** A part of a block an inserted lane cut. */ lane: boolean }

const d2 = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
const bboxOf = (pts: readonly Vec[]): { minX: number; minY: number; maxX: number; maxY: number } => {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
  return { minX, minY, maxX, maxY };
};
/** p lies within `tol` of a ring of `poly`. */
const onRing = (p: Vec, poly: Polygon, tol: number): boolean => {
  for (const r of [poly.outer, ...(poly.holes ?? [])]) for (let i = 0; i < r.length; i++) if (distPointSegment(p, r[i]!, r[(i + 1) % r.length]!) <= tol) return true;
  return false;
};
const largest = (ps: readonly Polygon[]): Polygon | null => ps.reduce<Polygon | null>((best, p) => (best === null || polygonArea(p) > polygonArea(best) ? p : best), null);

/** Street chunks in a grid: which street (if any) a block-boundary point is the carriageway edge of. */
class StreetLookup {
  private readonly grid = new SpatialGrid(60);
  private readonly chunks: { s: LotStreet; pts: Vec[]; end0: boolean; end1: boolean }[] = [];
  readonly byId = new Map<string, LotStreet>();
  add(s: LotStreet): void {
    this.byId.set(s.id, s);
    for (let i = 0; i < s.path.length - 1; i += 6) {
      const pts = s.path.slice(i, Math.min(s.path.length, i + 7)) as Vec[];
      const r = bboxOf(pts), pad = s.widthM / 2 + 3;
      this.grid.insert(String(this.chunks.length), { minX: r.minX - pad, minY: r.minY - pad, maxX: r.maxX + pad, maxY: r.maxY + pad });
      this.chunks.push({ s, pts, end0: i === 0, end1: i + 6 >= s.path.length - 1 });
    }
  }
  tag(p: Vec, tol = 1.5): LotStreet | null {
    let best: LotStreet | null = null, bd = tol;
    for (const k of this.grid.query({ minX: p[0], minY: p[1], maxX: p[0], maxY: p[1] })) {
      const c = this.chunks[Number(k)]!;
      const cp = closestOnPolyline(p, c.pts);
      // A projection that falls on a street's own end is on its round cap, not its side: prefer a street that runs alongside.
      const capped = (c.end0 && d2(cp.pt, c.pts[0]!) < 0.05) || (c.end1 && d2(cp.pt, c.pts[c.pts.length - 1]!) < 0.05);
      const e = Math.abs(cp.d - c.s.widthM / 2 - streetMargin(c.s)) + (capped ? 0.9 : 0);
      if (e < bd || (e === bd && best !== null && c.s.id < best.id)) { bd = e; best = c.s; }
    }
    return best;
  }
  /** Lane parameters (0..1 along p→q) of the first and last proper crossing of pq with a street a lane may not
   * end on (a kept lower street or a bridge; not a lane), else null. Crossings within 0.5 m of an end of either
   * line are not proper (a junction or a T), as in planned-lots' planarity check. */
  crossesKept(p: Vec, q: Vec): { lo: number; hi: number } | null {
    const len = d2(p, q);
    if (len < 1e-9) return null;
    let lo = Infinity, hi = -Infinity;
    for (const k of this.grid.query({ minX: Math.min(p[0], q[0]), minY: Math.min(p[1], q[1]), maxX: Math.max(p[0], q[0]), maxY: Math.max(p[1], q[1]) })) {
      const c = this.chunks[Number(k)]!;
      if (c.s.isNew || c.s.id.startsWith("lane:")) continue;
      const first = c.s.path[0]!, last = c.s.path[c.s.path.length - 1]!;
      for (let i = 0; i + 1 < c.pts.length; i++) {
        const h = segIntersect(p, q, c.pts[i]!, c.pts[i + 1]!);
        if (h === null || h.t * len < 0.5 || (1 - h.t) * len < 0.5 || d2(h.pt, first) < 0.5 || d2(h.pt, last) < 0.5) continue;
        lo = Math.min(lo, h.t); hi = Math.max(hi, h.t);
      }
    }
    return lo === Infinity ? null : { lo, hi };
  }
}

/** Blocks keep this clear of avenue and boulevard corridors (width >= PERCEE_WIDTH_M, the narrowest avenue):
 *  the INV-P4 corridor test buffers at 0.5 m tolerance and allows only 1 m² of overlap. Block corridors are
 *  buffered at 0.1 m. Step 21p (haussmann-city s0): percées (24 m) had no margin, so a whole-block park lot
 *  along 55 m of a percée kept 3.8 m² of its corridor after 0.1 m quantization. */
const streetMargin = (s: { widthM: number }): number => (s.widthM >= PERCEE_WIDTH_M ? 0.3 : 0);

interface Run { street: LotStreet; pts: Vec[]; len: number; from: number; to: number; /** Lot depth at the run's start and end corners. */ d0: number; d1: number; placed: boolean }
interface Leaf { poly: Polygon; lots: LotOut[]; lane: boolean }

/** Maximal runs of boundary segments along one street, in ring order. */
function runsOf(ring0: readonly Vec[], look: StreetLookup): Run[] {
  // Long sides are cut into short pieces so a street that starts mid-side tags only its own part.
  const ring: Vec[] = [];
  for (let i = 0; i < ring0.length; i++) {
    const a = ring0[i]!, b = ring0[(i + 1) % ring0.length]!, k = Math.max(1, Math.ceil(d2(a, b) / 6));
    for (let j = 0; j < k; j++) ring.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
  }
  const n = ring.length;
  const tags: (LotStreet | null)[] = [];
  for (let i = 0; i < n; i++) {
    const a = ring[i]!, b = ring[(i + 1) % n]!;
    tags.push(d2(a, b) < 0.05 ? null : look.tag([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]));
  }
  // Start at a tag change so no run wraps the array end.
  let start = tags.findIndex((t, i) => t !== tags[(i + n - 1) % n]);
  if (start < 0) start = 0;
  const runs: Run[] = [];
  let i = 0;
  while (i < n) {
    const t = tags[(start + i) % n]!;
    let j = i;
    while (j + 1 < n && tags[(start + j + 1) % n] === t) j++;
    if (t !== null) {
      const pts: Vec[] = [];
      for (let k = i; k <= j + 1; k++) pts.push(ring[(start + k) % n]!);
      const len = arcLengths(pts)[pts.length - 1]!;
      if (len >= 8) runs.push({ street: t, pts, len, from: i, to: j, d0: 0, d1: 0, placed: false });
    }
    i = j + 1;
  }
  return runs;
}


class BlockBuilder {
  readonly lots: LotOut[] = [];
  readonly look: StreetLookup;
  readonly rng: Rng;
  readonly lanes: LaneOut[];
  readonly blockId: number;
  readonly signal: AbortSignal | undefined;
  /** Standing walls (FR-33): a lane that would cross one is cut back short of it. */
  readonly barriers: readonly (readonly Vec[])[];
  /** Deepest lot (§6.5: PLANNED_LOT_D_MAX by style). */
  readonly dMax: number;
  constructor(look: StreetLookup, rng: Rng, lanes: LaneOut[], blockId: number, dMax: number, signal?: AbortSignal, barriers: readonly (readonly Vec[])[] = []) {
    this.dMax = dMax; this.look = look; this.rng = rng; this.lanes = lanes; this.blockId = blockId; this.signal = signal; this.barriers = barriers;
  }

  /** Lots along every street side of `poly`, longer sides first (they take the corner lots). */
  private perimeter(poly: Polygon): LotOut[] {
    const rings = [poly.outer, ...(poly.holes ?? [])];
    const placed: LotOut[] = [];
    for (const ring of rings) {
      const runs = runsOf(ring, this.look);
      const order = runs.map((r, i) => i).sort((a, b) => runs[b]!.len - runs[a]!.len || a - b);
      for (const ri of order) {
        const run = runs[ri]!;
        const prev = runs[(ri + runs.length - 1) % runs.length]!, next = runs[(ri + 1) % runs.length]!;
        const turn = (a: Run, b: Run): boolean => {
          if (a === b || d2(a.pts[a.pts.length - 1]!, b.pts[0]!) > 3 * (a.street.widthM + b.street.widthM) / 2 + 10) return false;
          const pa = a.pts[a.pts.length - 2]!, pe = a.pts[a.pts.length - 1]!, pb = b.pts[1]!, ps = b.pts[0]!;
          const u: Vec = [pe[0] - pa[0], pe[1] - pa[1]], v: Vec = [pb[0] - ps[0], pb[1] - ps[1]];
          const lu = Math.sqrt(u[0] * u[0] + u[1] * u[1]) || 1, lv = Math.sqrt(v[0] * v[0] + v[1] * v[1]) || 1;
          return (u[0] * v[1] - u[1] * v[0]) / (lu * lv) > 0.3; // a left turn: a convex corner of the block
        };
        // A corner already taken by the neighbouring side's corner lot: start past its depth there.
        const s0 = prev.placed && turn(prev, run) ? prev.d1 : 0;
        const s1 = next.placed && turn(run, next) ? next.d0 : 0;
        run.placed = true;
        this.alongRun(poly, run, s0, s1, placed);
      }
    }
    return placed;
  }

  /**
   * §6.5 depth at a front point: half the way across the block along the inward normal (the centre line) when the
   * side opposite is a street's, else the whole way (E's edge, a cut-out), clamped to [PLANNED_LOT_D_MIN, dMax] and
   * never past the block's boundary.
   */
  private depthAt(block: Polygon, p: Vec, n: Vec): number {
    const R = 2000;
    const far: Vec = [p[0] + n[0] * R, p[1] + n[1] * R];
    let best = Infinity, hit: Vec | null = null;
    for (const ring of [block.outer, ...(block.holes ?? [])])
      for (let i = 0; i < ring.length; i++) {
        const h = segIntersect(p, far, ring[i]!, ring[(i + 1) % ring.length]!);
        if (h !== null && h.t * R > 0.3 && h.t < best) { best = h.t; hit = h.pt; }
      }
    if (hit === null) return this.dMax;
    const t = best * R;
    const med = this.look.tag(hit) !== null ? t / 2 : t;
    return Math.min(this.dMax, Math.max(PLANNED_LOT_D_MIN, med), t);
  }

  private alongRun(block: Polygon, run: Run, s0: number, s1: number, placed: LotOut[]): void {
    const cum = arcLengths(run.pts);
    const avail = run.len - s0 - s1;
    if (avail < PLANNED_LOT_W.lo * 0.7) return;
    const widths: number[] = [];
    let sum = 0;
    for (;;) {
      const w = this.rng.float(PLANNED_LOT_W.lo, PLANNED_LOT_W.hi);
      if (sum + w > avail) break;
      widths.push(w);
      sum += w;
    }
    const left = avail - sum;
    if (left >= PLANNED_LOT_W.lo * 0.7 || widths.length === 0) widths.push(left);
    else for (let i = 0; i < widths.length; i++) widths[i]! += (left * widths[i]!) / sum;
    let s = s0;
    for (let k = 0; k < widths.length; k++) {
      const w = widths[k]!;
      const a = s, b = Math.min(run.len - s1, s + w);
      s = b;
      if (b - a < 6) continue;
      // Samples ≤ 4 m apart, each with the run's local normal (tangent over ±3 m): neighbouring lots share the cut at
      // their common front point, so no wedge opens between them where the street bends.
      const ns = Math.max(1, Math.ceil((b - a) / 4));
      const fs: Vec[] = [], nv: Vec[] = [];
      for (let q = 0; q <= ns; q++) {
        const at = a + ((b - a) * q) / ns;
        const u = pointAt(run.pts, Math.max(0, at - 3), cum).pt, v = pointAt(run.pts, Math.min(run.len, at + 3), cum).pt;
        const tx = v[0] - u[0], ty = v[1] - u[1], tl = Math.sqrt(tx * tx + ty * ty) || 1;
        fs.push(pointAt(run.pts, at, cum).pt);
        nv.push([-ty / tl, tx / tl]); // interior is to the left of the ring's travel
      }
      if (d2(fs[0]!, fs[fs.length - 1]!) < 4) continue;
      const depths = fs.map((p, q) => this.depthAt(block, [p[0] + nv[q]![0] * 0.05, p[1] + nv[q]![1] * 0.05], nv[q]!));
      if (k === 0) run.d0 = depths[0]!;
      if (k === widths.length - 1) run.d1 = depths[depths.length - 1]!;
      // The strip from 1.5 m outside the front (so the block's own edge bounds the lot) to the centre line.
      const strip = (ds: readonly number[]): Polygon => ({ outer: [...fs.map((p, q): Vec => [p[0] - nv[q]![0] * 1.5, p[1] - nv[q]![1] * 1.5]), ...fs.map((p, q): Vec => [p[0] + nv[q]![0] * ds[q]!, p[1] + nv[q]![1] * ds[q]!]).reverse()] });
      let quad = strip(depths);
      if (!isSimplePolygon(quad)) { const m = Math.min(...depths); quad = strip(depths.map(() => m)); }
      let poly: Polygon | null;
      try { poly = largest(intersection(quad, block)); } catch { poly = null; }
      if (poly === null) continue;
      const bb = bboxOf(poly.outer);
      const near = placed.filter((o) => { const ob = bboxOf(o.poly.outer); return !(ob.minX > bb.maxX || ob.maxX < bb.minX || ob.minY > bb.maxY || ob.maxY < bb.minY); }).map((o) => o.poly);
      if (near.length > 0 && near.some((o) => polygonsOverlap(poly!, o))) { try { poly = largest(differencePieces(poly, near)); } catch { poly = null; } }
      if (poly === null) continue;
      const clean = cleanPoly(poly);
      if (clean === null || polygonArea(clean) < Math.max(LOT_MIN_AREA_M2, 0.4 * w * PLANNED_LOT_D_MIN)) continue;
      // A cut that left only the back of the strip no longer fronts the street.
      const sp = run.street.path as Vec[];
      if (distPolylineRing(sp, clean.outer) > run.street.widthM / 2 + 0.9) continue; // INV-06 allows 1.0 m
      let at = clean.outer[0]!, ad = Infinity;
      for (const q of clean.outer) { const d = closestOnPolyline(q, sp).d; if (d < ad) { ad = d; at = q; } }
      placed.push({ poly: clean, frontage: run.street.id, at: qVec(at), kind: "perimeter", block: this.blockId });
    }
  }

  /** A lane across the block through the big remainder, or null. */
  private laneFor(block: Polygon, rem: Polygon): LaneOut | null {
    const box = obb(rem.outer);
    const c = pointInPolygon(box.c, rem) ? box.c : areaCentroid(rem);
    if (!pointInPolygon(c, rem)) return null;
    const hit = (dir: Vec): Vec | null => {
      let best = Infinity, pt: Vec | null = null;
      const far: Vec = [c[0] + dir[0] * 2000, c[1] + dir[1] * 2000];
      for (const ring of [block.outer, ...(block.holes ?? [])])
        for (let i = 0; i < ring.length; i++) {
          const h = segIntersect(c, far, ring[i]!, ring[(i + 1) % ring.length]!);
          if (h !== null && h.t > 1e-6 && h.t < best) { best = h.t; pt = h.pt; }
        }
      return pt;
    };
    const A = hit(box.u), B = hit([-box.u[0], -box.u[1]]);
    if (A === null || B === null || d2(A, B) < 30) return null;
    const end = (p: Vec): { street: string | null; at: Vec } => {
      const s = this.look.tag(p, 2);
      if (s === null || !s.isNew) return { street: null, at: qVec(p) };
      return { street: s.id, at: qVec(closestOnPolyline(p, s.path as Vec[]).pt) };
    };
    // FR-33: a lane never crosses a standing wall away from a gate (Step 21e: ring-city s13, a block inside a kept
    // town wall whose lane end snapped across it to the ring). An end whose snap to its street crosses a wall loses
    // the street; a lane that would still cross one is cut back short of it, keeping the longer piece that ends on a
    // street.
    const crosses = (p: Vec, q: Vec): { lo: number; hi: number } | null => {
      let lo = Infinity, hi = -Infinity;
      for (const w of this.barriers)
        for (let i = 0; i + 1 < w.length; i++) {
          const h = segIntersect(p, q, w[i]!, w[i + 1]!);
          if (h !== null) { lo = Math.min(lo, h.t); hi = Math.max(hi, h.t); }
        }
      return lo === Infinity ? null : { lo, hi };
    };
    // Step 21o (ring-city s19): a kept lower street runs inside a new street's corridor edge, so the block side
    // there is the lower street's while the end snaps to the new street beyond it: the lane would cross the lower
    // street without a junction. Kept lower streets (and bridges) are barriers to a lane like walls.
    const across = (p: Vec, q: Vec): { lo: number; hi: number } | null => {
      const w = crosses(p, q), s = this.look.crossesKept(p, q);
      return w === null ? s : s === null ? w : { lo: Math.min(w.lo, s.lo), hi: Math.max(w.hi, s.hi) };
    };
    let ea = end(A), eb = end(B);
    if (ea.street !== null && across(A, ea.at) !== null) ea = { street: null, at: qVec(A) };
    if (eb.street !== null && across(B, eb.at) !== null) eb = { street: null, at: qVec(B) };
    if (ea.street === null && eb.street === null) return null;
    const x = across(ea.at, eb.at);
    if (x !== null) {
      const P = ea.at, Q = eb.at, len = d2(P, Q), clr = LANE_WALL_CLEAR_M / len;
      const at = (t: number): Vec => qVec([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]);
      const keepA = ea.street !== null ? (x.lo - clr) * len : -1, keepB = eb.street !== null ? (1 - x.hi - clr) * len : -1;
      if (Math.max(keepA, keepB) < 30) return null;
      if (keepA >= keepB) eb = { street: null, at: at(x.lo - clr) };
      else ea = { street: null, at: at(x.hi + clr) };
    }
    const id = `lane:${this.lanes.length}`;
    const lane: LaneOut = { id, block: this.blockId, blocks: [], path: [ea.at, eb.at], widthM: LANE_WIDTH_M, ends: [ea, eb] };
    return lane;
  }

  /**
   * The lots of one block (or of each part of it once lanes cut it): perimeter strips to the centre line, the land
   * they leave given to the lots (§6.5): a centre band off every street is the `yard` (a second ring of lots on an
   * inserted lane when it is over YARD_MAX_M2), any other piece joins the lot it shares most boundary with, and land
   * no lot can take (slivers along the corridor edge, a union that is not simple) is cut out of the block (FR-32:
   * the block is its lots' reach). A block that holds no perimeter lot is dropped (§6.5; the served rule then removes
   * a street nothing fronts).
   */
  run(block: Polygon, depth: number): Leaf[] {
    this.signal?.throwIfAborted();
    const placed = this.perimeter(block);
    if (placed.length === 0) return [];
    const lots = [...placed];
    const yards: Polygon[] = [], cut: Polygon[] = [];
    let rest: Polygon[];
    try { rest = differencePieces(block, lots.map((l) => l.poly)); } catch { rest = []; }
    // differencePieces can lose a piece (Step 24b, ring-city s0: 1 400 m²); then the hole-keeping difference is used.
    const sumA = (ps: readonly Polygon[]): number => ps.reduce((t, x) => t + polygonArea(x), 0);
    const lost = (ps: readonly Polygon[]): number => polygonArea(block) - sumA(lots.map((l) => l.poly)) - sumA(ps);
    if (lost(rest) > 5) { try { const alt = differenceKeepingHoles(block, lots.map((l) => l.poly)); if (lost(alt) < lost(rest)) rest = alt; } catch { /* keep */ } }
    // Both lose a piece whose ring has a hair-thin spike (two lots' sides almost meet on the way to a block corner;
    // rounding makes the ring cross itself; ring-city s0, 1 446 m²). The lots grown by 0.15 m find the piece without
    // its spike; it is then re-cut from a window around it (grown by 0.4 m), which leaves the spike's far end out.
    if (lost(rest) > 5) {
      try {
        const lp = lots.map((l) => l.poly);
        for (const g of differencePieces(block, lp.map((l) => grow([l], 0.15)).flat())) {
          if (polygonArea(g) < 5 || intersectionArea(g, rest) > 0.5 * polygonArea(g)) continue;
          const win = intersection(block, grow([g], 0.4));
          for (const r of differencePieces(win, lp)) if (polygonArea(r) >= 1 && intersectionArea(r, rest) < 0.5) rest.push(r);
        }
      } catch { /* keep */ }
    }
    rest.sort((a, b) => polygonArea(b) - polygonArea(a) || a.outer[0]![0] - b.outer[0]![0] || a.outer[0]![1] - b.outer[0]![1]);
    const blockM2 = polygonArea(block);
    let yardM2 = 0;
    for (const piece of rest) {
      const A = polygonArea(piece);
      if (A < 1) continue;
      let per = 0, front = 0, edge = 0;
      const r = piece.outer;
      for (let i = 0; i < r.length; i++) {
        const a = r[i]!, b = r[(i + 1) % r.length]!, len = d2(a, b);
        per += len;
        if (len < 0.05) continue;
        const m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (this.look.tag(m) !== null) front += len;
        else if (onRing(m, block, 0.15)) edge += len;
      }
      const thick = (2 * A) / per;
      // Land past the lots' reach along a side with no street (E's edge, a cut-out) is no court: it is cut out of
      // the block (FR-32: the block is its lots' reach; DECISIONS.md, Step 24b).
      if (A >= YARD_MIN_M2 && edge >= 4) { cut.push(piece); continue; }
      // The centre band: off every street, or touching one only along a short stretch for its size (a corner gap).
      // INV-P6: yards stay within YARD_SHARE_CAP of the block; a court that would pass it joins a lot first.
      const fits = yardM2 + A <= YARD_SHARE_CAP * blockM2;
      if (fits && A >= YARD_MIN_M2 && thick >= 3 && front < Math.max(4, 0.15 * Math.sqrt(A))) { yards.push(piece); yardM2 += A; continue; }
      if (!this.giveTo(piece, lots)) { if (A >= YARD_MIN_M2 && thick >= 3) { yards.push(piece); yardM2 += A; } else cut.push(piece); }
    }
    const big = largest(yards.filter((y) => polygonArea(y) > YARD_MAX_M2));
    if (big !== null && depth < 2) {
      const lane = this.laneFor(block, big);
      if (lane !== null) {
        this.lanes.push(lane);
        this.look.add({ id: lane.id, path: lane.path, widthM: lane.widthM, isNew: false });
        let subs: Polygon[] = [];
        try { subs = difference(block, bufferPolyline(lane.path, lane.widthM / 2, 0.5)); } catch { subs = []; }
        const out: Leaf[] = [];
        for (const sb of subs) if (polygonArea(sb) > 400) { const c = cleanPoly(sb); if (c !== null) out.push(...this.run(c, depth + 1).map((x) => ({ ...x, lane: true }))); }
        return out;
      }
    }
    for (const y of yards) {
      const yl = this.yard(y, lots);
      if (yl === null) { if (!this.giveTo(y, lots)) cut.push(y); continue; }
      if (yl.absorbed !== null) lots.splice(lots.indexOf(yl.absorbed), 1);
      lots.push(yl.lot);
    }
    const cutM2 = cut.reduce((s, c) => s + polygonArea(c), 0);
    if (cutM2 <= 2) return [{ poly: block, lots, lane: false }];
    let parts: Polygon[];
    try { parts = differenceKeepingHoles(block, cut).map(cleanPoly).filter((p): p is Polygon => p !== null); } catch { return [{ poly: block, lots, lane: false }]; }
    const leaves: Leaf[] = parts.map((p) => ({ poly: p, lots: [], lane: false }));
    for (const l of lots) {
      const c = areaCentroid(l.poly);
      let k = parts.findIndex((p) => pointInPolygon(c, p));
      if (k < 0) { let ba = 0; parts.forEach((p, i) => { const a2 = intersectionArea(l.poly, [p]); if (a2 > ba) { ba = a2; k = i; } }); }
      if (k >= 0) leaves[k]!.lots.push(l);
    }
    return leaves.filter((x) => x.lots.some((l) => l.kind === "perimeter"));
  }

  /** Joins `piece` to the lot it shares the longest boundary with (the union must stay one simple polygon). */
  private giveTo(piece: Polygon, lots: LotOut[]): boolean {
    const pb = bboxOf(piece.outer);
    const shared = new Map<number, number>();
    const r = piece.outer;
    lots.forEach((l, j) => {
      const lb = bboxOf(l.poly.outer);
      if (lb.minX > pb.maxX + 0.3 || lb.maxX < pb.minX - 0.3 || lb.minY > pb.maxY + 0.3 || lb.maxY < pb.minY - 0.3) return;
      const lr = l.poly.outer;
      let s = 0;
      for (let i = 0; i < r.length; i++) {
        const a = r[i]!, b = r[(i + 1) % r.length]!, len = d2(a, b);
        if (len < 1e-9) continue;
        const m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        let d = Infinity;
        for (let k = 0; k < lr.length && d > 0.15; k++) d = Math.min(d, distPointSegment(m, lr[k]!, lr[(k + 1) % lr.length]!));
        if (d <= 0.15) s += len;
      }
      if (s > 0.5) shared.set(j, s);
    });
    const order = [...shared].sort((x, y) => y[1] - x[1] || x[0] - y[0]).map(([j]) => j);
    for (const j of order) {
      let u: Polygon[];
      try { u = union(lots[j]!.poly, piece); } catch { continue; }
      if (u.length !== 1 || (u[0]!.holes?.length ?? 0) > 0) continue;
      const c = cleanPoly(u[0]!);
      if (c === null) continue;
      lots[j] = { ...lots[j]!, poly: c };
      return true;
    }
    return false;
  }

  /** The courtyard lot; when it does not reach a street it takes over its smallest neighbouring lot (a passage to the street). */
  private yard(r: Polygon, lots: readonly LotOut[]): { lot: LotOut; absorbed: LotOut | null } | null {
    const rc = cleanPoly(r);
    if (rc === null) return null;
    const per = lots.filter((l) => l.kind === "perimeter");
    if (per.length === 0) return null;
    const street = (id: string): LotStreet => this.look.byId.get(id)!;
    let best: LotOut | null = null, bd = Infinity;
    for (const l of per) { const d = distPolylineRing(street(l.frontage).path, rc.outer) - street(l.frontage).widthM / 2; if (d < bd) { bd = d; best = l; } }
    if (best !== null && bd <= 0.8) {
      const sp = street(best.frontage).path;
      let at = rc.outer[0]!, ad = Infinity;
      for (const q of rc.outer) { const d = closestOnPolyline(q, sp as Vec[]).d; if (d < ad) { ad = d; at = q; } }
      return { lot: { poly: rc, frontage: best.frontage, at: qVec(at), kind: "yard", block: this.blockId }, absorbed: null };
    }
    const rb = bboxOf(rc.outer);
    const near = per.filter((l) => { const b = bboxOf(l.poly.outer); return !(b.minX > rb.maxX + 0.3 || b.maxX < rb.minX - 0.3 || b.minY > rb.maxY + 0.3 || b.maxY < rb.minY - 0.3); });
    const order = near.map((l) => ({ l, a: polygonArea(l.poly) })).sort((x, y) => x.a - y.a || (x.l.at[0] - y.l.at[0]) || (x.l.at[1] - y.l.at[1])).map((x) => x.l);
    for (const l of order) {
      let u: Polygon[] = [];
      try { u = union(rc, l.poly); } catch { continue; }
      if (u.length !== 1 || (u[0]!.holes?.length ?? 0) > 0) continue;
      const c = cleanPoly(u[0]!);
      if (c !== null) return { lot: { poly: c, frontage: l.frontage, at: l.at, kind: "yard", block: this.blockId }, absorbed: l };
    }
    return null;
  }
}

/**
 * The gap fill of fillBlocks (§6.5, INV-L3): a piece g of the block no lot covers joins one of the lots it touches,
 * most contact first (ties by index). The union re-rounds along the block edge (baroque-residenz s5, Step 25d: 0.8 m²
 * out): it is clipped back into the block as the pull does, and the next touching lot is tried when the result still
 * stands out or overlaps another lot. When no lot takes g, its body (g without its spurs: runs out and back at under
 * ~3°, whatever their area) is tried instead: a missing strip lot whose gap also ran as ~1 m² slivers along its
 * neighbours' fronts (haussmann-city s11, Step 25e) stood out of the block or into a neighbour once joined; the
 * slivers stay uncovered. Returns the lot index
 * that took the gap, or -1. Exported for tests.
 */
export function joinGap<T extends { poly: Polygon }>(block: Polygon, lots: T[], g: Polygon): number {
  const outside = (x: Polygon): number => (withinClosure(x, block) ? 0 : polygonArea(x) - intersectionArea(x, block));
  const tryJoin = (g: Polygon): number => {
    const gg = grow([g], 0.5);
    const touch = lots.map((l, k) => ({ k, a: intersectionArea(gg, l.poly) })).filter((x) => x.a > 1e-9).sort((x, y) => y.a - x.a || x.k - y.k);
    for (const { k: best } of touch) {
      const u = union(lots[best]!.poly, g);
      let c = u.length === 1 ? cleanPoly(u[0]!) : null;
      for (const clip of [block, shrink(block, 0.12)]) {
        if (c === null || outside(c) <= GUARD_OUT_M2) break;
        const q = largest(intersection(c, clip));
        c = q === null ? null : cleanPoly(q);
      }
      if (c === null || outside(c) > GUARD_OUT_M2 || polygonArea(c) < polygonArea(lots[best]!.poly) + 0.5 * polygonArea(g)) continue;
      if (lots.some((o, k) => k !== best && polygonsOverlap(c!, o.poly) && intersectionArea(c!, o.poly) > GUARD_OUT_M2)) continue;
      lots[best] = { ...lots[best]!, poly: c };
      return best;
    }
    return -1;
  };
  try {
    const k = tryJoin(g);
    if (k >= 0) return k;
    if ((g.holes?.length ?? 0) > 0) return -1;
    const body = cleanPoly({ outer: despike(g.outer.map((v) => qVec(v)), GAP_SPUR_SIN, Infinity) });
    if (body !== null && polygonArea(body) > GAP_FILL_M2 && polygonArea(body) < polygonArea(g) - 0.5) return tryJoin(body);
  } catch { /* keep the lots as they are */ }
  return -1;
}

function cleanPoly(p: Polygon): Polygon | null {
  const q = (r: readonly Vec[]): Vec[] => {
    const out: Vec[] = [];
    for (const v of r) { const w = qVec(v); const l = out[out.length - 1]; if (l === undefined || l[0] !== w[0] || l[1] !== w[1]) out.push(w); }
    while (out.length > 1 && out[0]![0] === out[out.length - 1]![0] && out[0]![1] === out[out.length - 1]![1]) out.pop();
    return despike(out);
  };
  const outer = q(p.outer);
  if (outer.length < 3) return null;
  const holes = (p.holes ?? []).map(q).filter((h) => h.length >= 3);
  const res: Polygon = holes.length > 0 ? { outer, holes } : { outer };
  return polygonArea(res) > 1 && isSimplePolygon(res) ? res : null;
}

/** Spikes: a vertex where the ring doubles back on itself along a line (a lot side that runs out and back along the
 *  street, the union of two strips meeting at 0.1 m rounding; isSimplePolygon misses the collinear overlap) or that
 *  repeats its neighbour within 0.05 m. Such a lot derives no building (INV-P6, Step 24b2, ring-city s1). */
function despike(r: Vec[], sinMax = 0.17, areaMax = 0.5): Vec[] {
  const out = [...r];
  for (let changed = true; changed && out.length > 3; ) {
    changed = false;
    for (let i = 0; i < out.length && out.length > 3; i++) {
      const a = out[(i + out.length - 1) % out.length]!, b = out[i]!, c = out[(i + 1) % out.length]!;
      const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
      const lu = Math.sqrt(ux * ux + uy * uy), lv = Math.sqrt(vx * vx + vy * vy);
      const dup = lu < 0.05;
      // Doubling back: the turn at b is within ~10° of a full reversal and the cut-off triangle is under 0.5 m².
      const back = !dup && lv >= 0.05 && ux * vx + uy * vy < 0 && Math.abs(ux * vy - uy * vx) < sinMax * lu * lv && Math.abs(ux * vy - uy * vx) / 2 < areaMax;
      if (dup || back) { out.splice(i, 1); changed = true; i--; }
    }
  }
  return out;
}

/** A lot may stand this far (m²) outside its block: rounding to the 0.1 m grid along the block edge (INV-L2: 0.5 m²). */
const GUARD_OUT_M2 = 0.4;
/** A lot standing out of its block by up to this (m²) grows the block instead of being clipped. */
const GROW_OUT_M2 = 3;
/** An uncovered piece of a block larger than this (m²) joins the lot it touches most (INV-L3; Step 25b). */
const GAP_FILL_M2 = 2;
/** A gap's spur (joinGap, Step 25e): its ring doubles back with |sin| of the turn under this (~3°). */
const GAP_SPUR_SIN = 0.05;
/** Yards (courts) laid in a block stay within this share of its area (INV-P6 allows 0.25, baroque and villa 0.5). */
const YARD_SHARE_CAP = 0.2;

/** Rounding of the boolean results can leave neighbours overlapping by up to ~1 m² (INV-L1 allows 0.5): the later
 *  lot gives way. A cut that leaves a lot off its street is refused (`fronts`, INV-06): a yard whose passage to the
 *  street is thin loses that passage to `largest` (Step 24b2, grid-port s1). */
function untangle(lots: LotOut[], fronts: (l: LotOut, p: Polygon) => boolean): void {
  const box = lots.map((l) => bboxOf(l.poly.outer));
  // A cut of the earlier lot (or cleanPoly's re-rounding) can open an overlap with a pair already passed: repeat the
  // sweep while it cuts something (ring-city s2, Step 25a), at most three times.
  for (let round = 0, cut = true; cut && round < 3; round++) {
    cut = false;
    for (let j = 0; j < lots.length; j++)
      for (let i = 0; i < j; i++) {
        const a = box[i]!, b = box[j]!;
        if (a.minX > b.maxX || a.maxX < b.minX || a.minY > b.maxY || a.maxY < b.minY) continue;
        if (!polygonsOverlap(lots[j]!.poly, lots[i]!.poly) || intersectionArea(lots[j]!.poly, [lots[i]!.poly]) <= 0.2) continue;
        // The later lot gives way; if no cut of it works, the earlier one does.
        let done = false;
        for (const [x, y] of [[j, i], [i, j]] as const) {
          const px = lots[x]!.poly, py = lots[y]!.poly;
          for (const g of [0, 0.1, 0.25]) {
            let c: Polygon | null = null;
            try { const q = largest(difference(px, g === 0 ? [py] : grow([py], g))); c = q === null ? null : cleanPoly(q); } catch { c = null; }
            if (c === null || polygonArea(c) < 0.85 * polygonArea(px) || intersectionArea(c, [py]) > 0.2 || (fronts(lots[x]!, px) && !fronts(lots[x]!, c))) continue;
            lots[x] = { ...lots[x]!, poly: c }; box[x] = bboxOf(c.outer);
            done = true;
            break;
          }
          if (done) break;
        }
        if (done) cut = true;
      }
  }
}

export interface FillInput {
  streets: readonly LotStreet[];
  region: readonly Polygon[];
  /** Polygons no block may overlap (kept lower blocks, copies grown by 0.3 m): the region's cut-outs can leave a
   * block with a chord across a cut-out where a hole meets a street corridor, so each piece is cut once more. */
  exclude?: readonly Polygon[];
  rng: (blockIndex: number) => Rng;
  /** Deepest lot, m (§6.5: PLANNED_LOT_D_MAX by style). */
  dMax: number;
  signal?: AbortSignal;
  /** Standing wall paths (closed ones repeat the first vertex): lanes are cut back short of them (FR-33). */
  barriers?: readonly (readonly Vec[])[];
}

/** The blocks of `region` between the streets, filled with lots. */
export function fillBlocks(input: FillInput): { blocks: BlockOut[]; lanes: LaneOut[] } {
  const look = new StreetLookup();
  // INV-06 with margin: some point of the lot within the frontage street's half width + 0.9 m.
  const fronts = (l: LotOut, p: Polygon): boolean => { const st = look.byId.get(l.frontage); return st === undefined || distPolylineRing(st.path, p.outer) <= st.widthM / 2 + 0.9; };
  for (const s of input.streets) look.add(s);
  const lanes: LaneOut[] = [];
  const blocks: BlockOut[] = [];
  const pieces: Polygon[] = [];
  for (const E of input.region) {
    input.signal?.throwIfAborted();
    const bb = bboxOf(E.outer);
    const corr: Polygon[] = [];
    for (const s of input.streets) {
      const r = bboxOf(s.path as Vec[]), pad = s.widthM / 2 + 1;
      if (r.maxX + pad < bb.minX || r.minX - pad > bb.maxX || r.maxY + pad < bb.minY || r.minY - pad > bb.maxY) continue;
      for (let i = 0; i < s.path.length - 1; i += 20) corr.push(...bufferPolyline(s.path.slice(i, Math.min(s.path.length, i + 21)) as Vec[], s.widthM / 2 + streetMargin(s), 0.1));
    }
    const dd = corr.length === 0 ? [E] : difference(E, corr);
    pieces.push(...dd);
  }
  if (input.exclude !== undefined && input.exclude.length > 0) {
    const ex = input.exclude.map((p) => ({ p, b: bboxOf(p.outer) }));
    for (let k = 0; k < pieces.length; k++) {
      const q = pieces[k]!, qb = bboxOf(q.outer);
      const near = ex.filter((o) => o.b.minX <= qb.maxX && o.b.maxX >= qb.minX && o.b.minY <= qb.maxY && o.b.maxY >= qb.minY && intersectionArea(q, [o.p]) > 0.05).map((o) => o.p);
      if (near.length === 0) continue;
      let cut: Polygon[];
      try { cut = differenceKeepingHoles(q, near); } catch { continue; }
      pieces.splice(k, 1, ...cut);
      k += cut.length - 1;
    }
  }
  pieces.sort((a, b) => a.outer[0]![0] - b.outer[0]![0] || a.outer[0]![1] - b.outer[0]![1]);
  let n = 0;
  for (const p of pieces) {
    if (polygonArea(p) < 500) continue;
    const poly = cleanPoly(p);
    if (poly === null) continue;
    const id0 = n++;
    const lanes0 = lanes.length;
    const b = new BlockBuilder(look, input.rng(id0), lanes, id0, input.dMax, input.signal, input.barriers);
    const leafIds: number[] = [];
    for (const leaf0 of b.run(poly, 0)) {
      const lots: LotOut[] = [];
      const id = blocks.length;
      const outside = (x: Polygon, c: Polygon): number => (withinClosure(x, c) ? 0 : polygonArea(x) - intersectionArea(x, c));
      // A lot standing up to GROW_OUT_M2 out of its block is 0.1 m rounding along the corridor edge: the block grows
      // to hold it (as M2 FR-32 does), so the lots keep the block's edge and cover it (INV-L2, INV-L3).
      untangle(leaf0.lots, fronts);
      let leaf = leaf0;
      const over = leaf0.lots.filter((l) => { const o = outside(l.poly, leaf0.poly); return o > GUARD_OUT_M2 && o <= GROW_OUT_M2; });
      // One lot at a time: a union that changes the block's holes or splits it is skipped for that lot only.
      for (const l of over) {
        try {
          const u = union(leaf.poly, l.poly);
          const c = u.length === 1 ? cleanPoly(u[0]!) : null;
          if (c !== null && (c.holes?.length ?? 0) === (leaf.poly.holes?.length ?? 0) && polygonArea(c) - polygonArea(leaf.poly) <= GROW_OUT_M2) leaf = { ...leaf, poly: c };
        } catch { /* keep the block; the guard below clips */ }
      }
      // Final guard against the block itself (sub-blocks, rounding): clip a lot that sticks out, drop it if that fails.
      for (const l of leaf.lots) {
        let q: Polygon | null = l.poly;
        const out = (x: Polygon): boolean => outside(x, leaf.poly) > GUARD_OUT_M2;
        for (let k = 0; k < 3 && q !== null && out(q); k++) { const c = largest(intersection(q, leaf.poly)); q = c === null ? null : cleanPoly(c); }
        // Clipping to the block rounds back out: clip to the block pulled in by 0.12 m instead.
        if (q !== null && out(q)) { try { const c = largest(intersection(q, shrink(leaf.poly, 0.12))); q = c === null ? null : cleanPoly(c); } catch { q = null; } }
        if (q !== null && !out(q) && polygonArea(q) >= 0.8 * polygonArea(l.poly)) lots.push({ ...l, poly: q, block: id });
      }
      // The clipping above re-rounds: separate neighbours once more, then pull any lot that now stands out inside.
      // A pulled lot can fold a sliver back over its neighbour (ring-city s2, Step 25a), so untangle again after a
      // pull; untangle only removes area, but its cleanPoly re-rounds, hence the bounded loop.
      for (let pass = 0; pass < 3; pass++) {
        untangle(lots, fronts);
        let pulled = false;
        for (let k = 0; k < lots.length; k++) {
          if (outside(lots[k]!.poly, leaf.poly) <= GUARD_OUT_M2) continue;
          pulled = true;
          let c: Polygon | null = null;
          try { const q = largest(intersection(lots[k]!.poly, shrink(leaf.poly, 0.12))); c = q === null ? null : cleanPoly(q); } catch { c = null; }
          if (c !== null && outside(c, leaf.poly) <= GUARD_OUT_M2) lots[k] = { ...lots[k]!, poly: c };
          else lots.splice(k--, 1);
        }
        if (!pulled) break;
      }
      // Gaps the strips left at an odd corner (baroque-residenz s2 after the §6.4 corridor separation, Step 25b): a
      // piece of the block no lot covers, over GAP_FILL_M2, joins the lot it touches most (INV-L3). differencePieces, not
      // difference: a gap strip pinched against the lots (a hole touching its outer ring) was dropped (baroque s19, Step 25e).
      if (lots.length > 0) {
        let gaps: Polygon[] = [];
        try { gaps = differencePieces(leaf.poly, lots.map((l) => l.poly)).filter((g) => polygonArea(g) > GAP_FILL_M2); } catch { gaps = []; }
        for (const g of gaps) joinGap(leaf.poly, lots, g);
      }
      if (!lots.some((l) => l.kind === "perimeter")) continue;
      leafIds.push(id);
      blocks.push({ id, poly: leaf.poly, lots, centroid: areaCentroid(leaf.poly), areaM2: polygonArea(leaf.poly), lane: leaf.lane });
    }
    if (leafIds.length === 0) lanes.length = lanes0;
    for (let k = lanes0; k < lanes.length; k++) lanes[k]!.blocks = leafIds;
  }
  return { blocks, lanes };
}
