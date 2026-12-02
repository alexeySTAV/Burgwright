// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Perimeter blocks and lots of the planned extension (M3a §6.5, FR-32 lane rule). Blocks are the
// parts of E left once every street corridor is cut out (the same cells as the faces of the planar
// street graph clipped to E, §6.5). Lots are strips perpendicular to the frontage along each block
// side; the longer street gets the corner lot; the block centre is one `yard` lot, or a second ring
// of lots on an inserted lane when it exceeds YARD_MAX_M2. Pure: no ids, no model.
import type { Polygon, Vec } from "@burgwright/core/geom";
import { SpatialGrid, areaCentroid, distPointSegment, isSimplePolygon, pointInPolygon, pointStrictlyInPolygon, polygonArea, polygonsOverlap, qVec, distPolylineRing } from "@burgwright/core/geom";
import { withinClosure } from "../geom2/polyindex.ts";
import type { Rng } from "@burgwright/core";
import { bufferPolyline, grow } from "../geom2/buffer.ts";
import { difference, differenceKeepingHoles, intersection, intersectionArea, union } from "../geom2/boolean.ts";
import { shrink } from "../geom2/buffer.ts";
import { arcLengths, closestOnPolyline, obb, segIntersect, slice } from "../geom2/util.ts";
import { LANE_WALL_CLEAR_M, LANE_WIDTH_M, LOT_FRONT_PULL_M, LOT_MIN_AREA_M2, PERCEE_WIDTH_M, PLANNED_LOT_D, PLANNED_LOT_W, YARD_MAX_M2 } from "./tuning.ts";

export interface LotStreet { id: string; path: readonly Vec[]; widthM: number; /** Planned, ring or avenue: a lane may end on it. */ isNew: boolean }
export interface LotOut { poly: Polygon; frontage: string; /** A point of the lot on its frontage side, to re-resolve the frontage after edge splits. */ at: Vec; kind: "perimeter" | "yard"; block: number }
export interface LaneOut { id: string; block: number; path: Vec[]; widthM: number; ends: [{ street: string | null; at: Vec }, { street: string | null; at: Vec }] }
export interface BlockOut { id: number; poly: Polygon; lots: LotOut[]; centroid: Vec; areaM2: number }

const d2 = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
const bboxOf = (pts: readonly Vec[]): { minX: number; minY: number; maxX: number; maxY: number } => {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
  return { minX, minY, maxX, maxY };
};
const inBlock = (p: Vec, b: Polygon): boolean => pointInPolygon(p, b);
/** The centroid of p lies inside it at least `r` m from every ring: shrink(p, r') for r' well below r is not empty. */
function deepInside(p: Polygon, r: number): boolean {
  const c = areaCentroid(p);
  if (!pointStrictlyInPolygon(c, p)) return false;
  for (const ring of [p.outer, ...(p.holes ?? [])]) for (let i = 0; i < ring.length; i++) if (distPointSegment(c, ring[i]!, ring[(i + 1) % ring.length]!) < r) return false;
  return true;
}
/**
 * A sufficient test for shrink(p, r) being non-empty (speed only; same answers): some point of a coarse
 * grid lies inside p more than r + 1 m from every ring. The shrink band is a union of capsules inscribed
 * in the true r-band, so a 1 m disc round that point (over MIN_AREA_M2) survives the difference.
 */
function hasDeepPoint(p: Polygon, r: number): boolean {
  const b = bboxOf(p.outer), need = r + 1;
  if (b.maxX - b.minX < 2 * need || b.maxY - b.minY < 2 * need) return false;
  const rings = [p.outer, ...(p.holes ?? [])];
  const N = 8;
  for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) {
    const q: Vec = [b.minX + ((b.maxX - b.minX) * i) / N, b.minY + ((b.maxY - b.minY) * j) / N];
    if (!pointStrictlyInPolygon(q, p)) continue;
    let ok = true;
    for (const ring of rings) { for (let k = 0; k < ring.length && ok; k++) if (distPointSegment(q, ring[k]!, ring[(k + 1) % ring.length]!) <= need) ok = false; if (!ok) break; }
    if (ok) return true;
  }
  return false;
}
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

interface Run { street: LotStreet; pts: Vec[]; len: number; from: number; to: number; depth: number; placed: boolean }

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
      if (len >= 8) runs.push({ street: t, pts, len, from: i, to: j, depth: 0, placed: false });
    }
    i = j + 1;
  }
  return runs;
}

const sample = (a: Vec, b: Vec, step: number): Vec[] => {
  const n = Math.max(1, Math.ceil(d2(a, b) / step));
  const out: Vec[] = [];
  for (let k = 0; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  return out;
};

class BlockBuilder {
  readonly lots: LotOut[] = [];
  readonly look: StreetLookup;
  readonly rng: Rng;
  readonly lanes: LaneOut[];
  readonly blockId: number;
  readonly signal: AbortSignal | undefined;
  /** Standing walls (FR-33): a lane that would cross one is cut back short of it. */
  readonly barriers: readonly (readonly Vec[])[];
  /** grow([lot], 0.15), once per placed lot (a pure function of the lot). */
  private readonly grownCache = new Map<Polygon, Polygon[]>();
  private grown(p: Polygon): Polygon[] {
    let g = this.grownCache.get(p);
    if (g === undefined) { g = grow([p], 0.15); this.grownCache.set(p, g); }
    return g;
  }
  constructor(look: StreetLookup, rng: Rng, lanes: LaneOut[], blockId: number, signal?: AbortSignal, barriers: readonly (readonly Vec[])[] = []) {
    this.look = look; this.rng = rng; this.lanes = lanes; this.blockId = blockId; this.signal = signal; this.barriers = barriers;
  }

  /** Lots along every side of `poly`; returns the lots placed (perimeter only) and the remainder pieces. */
  private perimeter(poly: Polygon): LotOut[] {
    const rings = [poly.outer, ...(poly.holes ?? [])];
    const placed: LotOut[] = [];
    for (const ring of rings) {
      const runs = runsOf(ring, this.look);
      // Longer sides first: they take the corner lots.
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
        const D = this.rng.float(PLANNED_LOT_D.lo, PLANNED_LOT_D.hi);
        run.depth = D;
        const s0 = prev.placed && turn(prev, run) ? prev.depth : 0;
        const s1 = next.placed && turn(run, next) ? next.depth : 0;
        run.placed = true;
        this.alongRun(poly, run, D, s0, s1, placed);
      }
    }
    return placed;
  }

  private alongRun(block: Polygon, run: Run, D0: number, s0: number, s1: number, placed: LotOut[]): void {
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
    for (const w of widths) {
      const a = s, b = Math.min(run.len - s1, s + w);
      s = b;
      if (b - a < 6) continue;
      const front = slice(run.pts, a, b, cum);
      if (front.length < 2) continue;
      const p0 = front[0]!, p1 = front[front.length - 1]!;
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.sqrt(dx * dx + dy * dy);
      if (L < 4) continue;
      const nx = -dy / L, ny = dx / L; // interior is to the left of the ring's travel
      // Pull the front a little inside the block, then find a depth whose back stays in the block.
      const fr = front.map((p): Vec => [p[0] + nx * LOT_FRONT_PULL_M, p[1] + ny * LOT_FRONT_PULL_M]);
      let D = D0, rect: Vec[] | null = null;
      for (let t = 0; t < 6; t++) {
        const back = [...fr].reverse().map((p): Vec => [p[0] + nx * D, p[1] + ny * D]);
        const cand = [...fr, ...back];
        let ok = true;
        for (let i = 0; i < back.length && ok; i++) {
          const a2 = back[i]!, b2 = back[(i + 1) % back.length]!;
          if (i + 1 < back.length) for (const q of sample(a2, b2, 4)) if (!inBlock(q, block)) { ok = false; break; }
        }
        for (const q of [...sample(fr[0]!, back[back.length - 1]!, 4), ...sample(fr[fr.length - 1]!, back[0]!, 4)]) if (ok && !inBlock(q, block)) ok = false;
        if (ok) { rect = cand; break; }
        D *= 0.85;
        if (D < 11) break;
      }
      if (rect === null) continue;
      let poly: Polygon | null = { outer: rect };
      const bb = bboxOf(rect);
      for (const o of placed) {
        const ob = bboxOf(o.poly.outer);
        if (ob.minX > bb.maxX || ob.maxX < bb.minX || ob.minY > bb.maxY || ob.maxY < bb.minY) continue;
        // A 0.15 m margin keeps rounding to the 0.1 m grid from creating overlaps along shared sides.
        const gro = this.grown(o.poly);
        if (gro.some((g) => polygonsOverlap(poly!, g)) && intersectionArea(poly!, gro) > 0.01) { poly = largest(difference(poly!, gro)); if (poly === null) break; }
      }
      if (poly === null) continue;
      // The lot must lie inside its block (the point samples above can miss a narrow bay).
      if (!withinClosure(poly, block) && polygonArea(poly) - intersectionArea(poly, block) > 0.1) { poly = largest(intersection(poly, block)); if (poly === null) continue; }
      let clean = cleanPoly(poly);
      // Rounding to the 0.1 m grid can push a vertex out of the block: clip once more, else drop the lot.
      const sticksOut = (x: Polygon): boolean => !withinClosure(x, block) && polygonArea(x) - intersectionArea(x, block) > 0.25;
      for (let k = 0; k < 2 && clean !== null && sticksOut(clean); k++) {
        const again = largest(intersection(clean, block));
        clean = again === null ? null : cleanPoly(again);
      }
      if (clean !== null && sticksOut(clean)) continue;
      if (clean === null || polygonArea(clean) < Math.max(LOT_MIN_AREA_M2, 0.4 * w * PLANNED_LOT_D.lo)) continue;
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
    const lane: LaneOut = { id, block: this.blockId, path: [ea.at, eb.at], widthM: LANE_WIDTH_M, ends: [ea, eb] };
    return lane;
  }

  run(block: Polygon, depth: number): LotOut[] {
    this.signal?.throwIfAborted();
    const placed = this.perimeter(block);
    let rest: Polygon[];
    // Each lot is grown on its own: grown together, the lots round a block form a ring with a hole, which the
    // boolean layer may drop when rounding makes it non-simple, and the yard would then cover the whole block.
    try { rest = placed.length === 0 ? [block] : differenceKeepingHoles(block, placed.flatMap((l) => grow([l.poly], 0.3))); } catch { rest = []; }
    const big = largest(rest.filter((r) => polygonArea(r) > YARD_MAX_M2));
    if (big !== null && depth < 2) {
      const lane = this.laneFor(block, big);
      if (lane !== null) {
        this.lanes.push(lane);
        this.look.add({ id: lane.id, path: lane.path, widthM: lane.widthM, isNew: false });
        let subs: Polygon[] = [];
        try { subs = difference(block, bufferPolyline(lane.path, lane.widthM / 2, 0.5)); } catch { subs = []; }
        const out: LotOut[] = [];
        for (const sb of subs) if (polygonArea(sb) > 400) out.push(...this.run(sb, depth + 1));
        return out;
      }
    }
    const out = [...placed];
    for (const r of rest) {
      if (polygonArea(r) < 150 || (!deepInside(r, 4) && !hasDeepPoint(r, 2.5) && shrink(r, 2.5).length === 0)) continue;
      const y = this.yard(r, out.filter((l) => l.kind === "perimeter"));
      if (y === null) continue;
      let yp: Polygon | null = y.lot.poly;
      if (!withinClosure(yp, block) && polygonArea(yp) - intersectionArea(yp, block) > 0.1) { yp = largest(intersection(yp, block)); yp = yp === null ? null : cleanPoly(yp); }
      // Never over another placed lot (INV-L1), whatever the boolean layer did above.
      const others = out.filter((l) => l.kind === "perimeter" && l !== y.absorbed).map((l) => l.poly);
      if (yp !== null && others.some((o) => polygonsOverlap(yp!, o)) && intersectionArea(yp, others) > 0.25) continue;
      if (y.absorbed !== null) out.splice(out.indexOf(y.absorbed), 1);
      if (yp !== null) out.push({ ...y.lot, poly: yp });
    }
    return out;
  }

  /** The courtyard lot; when it does not reach a street it takes over the nearest lot (a passage to the street). */
  private yard(r: Polygon, placed: readonly LotOut[]): { lot: LotOut; absorbed: LotOut | null } | null {
    if (placed.length === 0) return null;
    const inset = largest(shrink(r, 0.4));
    const rc = inset === null ? null : cleanPoly(inset);
    if (rc === null) return null;
    const street = (id: string): LotStreet => this.look.byId.get(id)!;
    let best: LotOut | null = null, bd = Infinity;
    for (const l of placed) { const d = distPolylineRing(street(l.frontage).path, rc.outer) - street(l.frontage).widthM / 2; if (d < bd) { bd = d; best = l; } }
    if (best !== null && bd <= 0.8) {
      const sp = street(best.frontage).path;
      let at = rc.outer[0]!, ad = Infinity;
      for (const q of rc.outer) { const d = closestOnPolyline(q, sp as Vec[]).d; if (d < ad) { ad = d; at = q; } }
      return { lot: { poly: rc, frontage: best.frontage, at: qVec(at), kind: "yard", block: this.blockId }, absorbed: null };
    }
    const cen = areaCentroid(rc);
    const order = [...placed].sort((a, b) => d2(areaCentroid(a.poly), cen) - d2(areaCentroid(b.poly), cen) || (a.frontage < b.frontage ? -1 : 1)).slice(0, 6);
    for (const l of order) {
      let u: Polygon[] = [];
      try { u = union(rc, l.poly); } catch { continue; }
      if (u.length !== 1) continue;
      const c = cleanPoly(u[0]!);
      if (c !== null) return { lot: { poly: c, frontage: l.frontage, at: l.at, kind: "yard", block: this.blockId }, absorbed: l };
    }
    return null;
  }
}

function cleanPoly(p: Polygon): Polygon | null {
  const q = (r: readonly Vec[]): Vec[] => {
    const out: Vec[] = [];
    for (const v of r) { const w = qVec(v); const l = out[out.length - 1]; if (l === undefined || l[0] !== w[0] || l[1] !== w[1]) out.push(w); }
    while (out.length > 1 && out[0]![0] === out[out.length - 1]![0] && out[0]![1] === out[out.length - 1]![1]) out.pop();
    return out;
  };
  const outer = q(p.outer);
  if (outer.length < 3) return null;
  const holes = (p.holes ?? []).map(q).filter((h) => h.length >= 3);
  const res: Polygon = holes.length > 0 ? { outer, holes } : { outer };
  return polygonArea(res) > 1 && isSimplePolygon(res) ? res : null;
}

export interface FillInput {
  streets: readonly LotStreet[];
  region: readonly Polygon[];
  /** Polygons no block may overlap (kept lower blocks, copies grown by 0.3 m): the region's cut-outs can leave a
   * block with a chord across a cut-out where a hole meets a street corridor, so each piece is cut once more. */
  exclude?: readonly Polygon[];
  rng: (blockIndex: number) => Rng;
  signal?: AbortSignal;
  /** Standing wall paths (closed ones repeat the first vertex): lanes are cut back short of them (FR-33). */
  barriers?: readonly (readonly Vec[])[];
}

/** The blocks of `region` between the streets, filled with lots. */
export function fillBlocks(input: FillInput): { blocks: BlockOut[]; lanes: LaneOut[] } {
  const look = new StreetLookup();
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
  for (const p of pieces) {
    const area = polygonArea(p);
    if (area < 500) continue;
    const id = blocks.length;
    const poly = cleanPoly(p);
    if (poly === null) continue;
    const b = new BlockBuilder(look, input.rng(id), lanes, id, input.signal, input.barriers);
    const lots: LotOut[] = [];
    // Final guard against the block itself (sub-blocks, rounding): clip a lot that sticks out, drop it if that fails.
    for (const l of b.run(poly, 0)) {
      let q: Polygon | null = l.poly;
      const out = (x: Polygon): boolean => !withinClosure(x, poly) && polygonArea(x) - intersectionArea(x, poly) > 0.2;
      for (let k = 0; k < 3 && q !== null && out(q); k++) { const c = largest(intersection(q, poly)); q = c === null ? null : cleanPoly(c); }
      if (q !== null && !out(q) && polygonArea(q) >= 0.8 * polygonArea(l.poly)) lots.push(q === l.poly ? l : { ...l, poly: q });
    }
    blocks.push({ id, poly, lots, centroid: areaCentroid(poly), areaM2: area });
  }
  return { blocks, lanes };
}
