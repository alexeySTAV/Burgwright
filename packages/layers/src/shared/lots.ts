// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — MapGenerator@f487e4c src/ts/impl/polygon_finder.ts (lots as strips cut along the frontage of a block)
//
// Lot subdivision (M2 FR-32): each block's boundary is split into frontage runs (stretches lying along
// one street's carriageway edge, turning < 35°). Along a run, strips of the run's lot width are cut
// perpendicular to it, to the run's lot depth, and intersected with the block; strips from other runs
// are subtracted (grown 0.15 m, so rounding never makes neighbours overlap). What remains and touches a
// street becomes a `yard` lot; the rest stays unassigned block land.
import type { Rng } from "@burgwright/core";
import { bboxOfPolygon, dist, distPolylineRing, isCCW, isSimplePolygon, pointInPolygon, pointOnRingBoundary, polygonArea, polygonsOverlap, rectsIntersect } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { contained, despike, difference, intersectConvex, intersection } from "../geom2/boolean.ts";
import { shrink } from "../geom2/buffer.ts";
import { add, angleDiff, angleOf, dot, norm, perp, segIntersect, sub } from "../geom2/util.ts";
import { CLASS_RANK } from "./graph.ts";
import type { GEdge, StreetGraph } from "./graph.ts";
import { fronts } from "./blocks.ts";

export interface LotDims {
  width: readonly [number, number];
  depth: readonly [number, number];
  /** Deepen lots to reach the middle of the block (up to this depth), so block interiors are not
   *  left empty (amendment 1: dense cores). */
  fillTo?: number;
  /** Wealth (§6.5.5) at a frontage point; `cell` is a stable 20 m segment index along the run. When set,
   *  each lot's width comes from the wealth curve (`wealthWidth` ± 1 m) and `width` only bounds runs. */
  wealthAt?: (p: Vec, cell: number) => number;
}

/** Frontage width for a wealth value (§6.5.5): lerp(5.5, 20, w^1.5). */
export const wealthWidth = (w: number): number => 5.5 + (20 - 5.5) * Math.pow(w, 1.5);

export interface LotOut {
  poly: Polygon;
  block: number;
  /** Graph edge the lot fronts. */
  edge: number;
  kind: "strip" | "yard";
  /** Frontage length (m) and the run point the lot starts at. */
  frontM: number;
  at: Vec;
  /** Wealth 0–1 (towns; §6.5.5). */
  wealth?: number;
}

/** Frontage tolerance used when building lots: below INV-06's 1.0 m. */
export const FRONT_TOL = 0.6;
const MAX_TURN = (35 * Math.PI) / 180;

interface Run { edge: GEdge; pts: Vec[] }

function frontEdge(g: StreetGraph, a: Vec, b: Vec): GEdge | null {
  const m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const ne = g.nearestEdge(m, 12, fronts);
  if (ne === null) return null;
  const lim = ne.e.width / 2 + FRONT_TOL;
  if (ne.d > lim) return null;
  for (const p of [a, b]) {
    const c = g.nearestEdge(p, lim + 0.01, (e) => e.id === ne.e.id);
    if (c === null) return null;
  }
  return ne.e;
}

function runsOf(g: StreetGraph, ring: readonly Vec[]): Run[] {
  const n = ring.length;
  const tag: (GEdge | null)[] = [];
  for (let i = 0; i < n; i++) tag.push(frontEdge(g, ring[i]!, ring[(i + 1) % n]!));
  let start = 0;
  for (let i = 0; i < n; i++) if (tag[i] !== tag[(i + n - 1) % n]) { start = i; break; }
  const runs: Run[] = [];
  let cur: Run | null = null;
  let dir0 = 0;
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n;
    const t = tag[i]!;
    const a = ring[i]!, b = ring[(i + 1) % n]!;
    const ang = angleOf(sub(b, a));
    if (t === null) { cur = null; continue; }
    if (cur !== null && cur.edge === t && angleDiff(ang, dir0) <= MAX_TURN) cur.pts.push(b);
    else {
      cur = { edge: t, pts: [a, b] };
      dir0 = ang;
      runs.push(cur);
    }
  }
  return runs;
}

const touches = (e: GEdge, p: Polygon): boolean => distPolylineRing(e.path, p.outer) <= e.width / 2 + FRONT_TOL + 0.3;

/**
 * Subdivides blocks into lots. `dims` gives a run's lot dimensions (null: no lots on that edge);
 * `rngFor(blockIndex)` a stream per block. Lots come out in block order, then run order.
 */
export function subdivide(g: StreetGraph, blocks: readonly Polygon[], dims: (e: GEdge, at: Vec) => LotDims | null, rngFor: (b: number) => Rng, yards = true): LotOut[] {
  const out: LotOut[] = [];
  blocks.forEach((blockRaw, bi) => {
    const rng = rngFor(bi);
    // Strips stop 0.1 m short of each cut line, so re-quantization never makes neighbours overlap
    // (INV-L1); vertices rounded out of the block are snapped back onto grid points inside (INV-L2).
    const block = [blockRaw];
    const runs = [blockRaw.outer, ...(blockRaw.holes ?? [])].flatMap((r) => runsOf(g, r));
    runs.sort((x, y) => CLASS_RANK[y.edge.cls] - CLASS_RANK[x.edge.cls] || chord(y) - chord(x));
    const mine: { poly: Polygon; bbox: Rect; run: number }[] = [];
    runs.forEach((run, ri) => {
      const first = run.pts[0]!, last = run.pts[run.pts.length - 1]!;
      const L = dist(first, last);
      const d = dims(run.edge, first);
      if (d === null || L < 0.8 * d.width[0]) return;
      const u = norm(sub(last, first));
      const n = perp(u);
      let ext = 0.5;
      for (const p of run.pts) ext = Math.max(ext, -dot(sub(p, first), n) + 0.5);
      // Lot boundaries along the chord.
      const cuts: number[] = [0];
      const wealths: (number | undefined)[] = [];
      let x = 0;
      for (let guard = 0; guard < 100_000; guard++) {
        let wv: number | undefined;
        let w: number;
        if (d.wealthAt !== undefined) {
          wv = d.wealthAt(add(first, u, x + 3), Math.floor(x / 20));
          w = wealthWidth(wv) + rng.float(-1, 1);
        } else w = rng.float(d.width[0], d.width[1]);
        if (!(w > 0) || !(x + w <= L - 0.6 * d.width[0])) break;
        x += w;
        cuts.push(x);
        wealths.push(wv);
      }
      cuts.push(L);
      if (d.wealthAt !== undefined) wealths.push(d.wealthAt(add(first, u, Math.max(0, cuts[cuts.length - 2]!) + 3), Math.floor(cuts[cuts.length - 2]! / 20)));
      if (cuts.length >= 3 && L - cuts[cuts.length - 2]! < 0.6 * d.width[0]) { cuts.splice(cuts.length - 2, 1); wealths.splice(wealths.length - 1, 1); }
      for (let k = 1; k < cuts.length; k++) {
        const x0 = cuts[k - 1]!, x1 = cuts[k]!;
        let depth = rng.float(d.depth[0], d.depth[1]);
        if (d.fillTo !== undefined) {
          // Half the block's inner width behind this lot (a ray from the front centre), capped.
          const mid = add(add(first, u, (x0 + x1) / 2), n, 0.5);
          const far = innerReach(blockRaw, mid, n, d.fillTo * 2 + 2);
          if (far !== null) depth = Math.min(d.fillTo, Math.max(depth, far / 2 + 0.5));
        }
        const a0 = add(first, u, x0 + 0.1), a1 = add(first, u, x1 - 0.1);
        const quad: Polygon = { outer: [add(a0, n, -ext), add(a1, n, -ext), add(a1, n, depth), add(a0, n, depth)] };
        let pieces = block.length === 1 ? intersectConvex(block[0]!, quad.outer) : intersection(block, quad);
        const qb = bboxOfPolygon(quad)!;
        const others = mine.filter((m) => m.run !== ri && rectsIntersect(m.bbox, qb)).map((m) => m.poly);
        if (others.length > 0 && pieces.length > 0) pieces = differenceEach(pieces, others);
        let best = pieces.filter((p) => touches(run.edge, p)).sort((p, q) => polygonArea(q) - polygonArea(p))[0];
        // A corner lot cut against another run's lot is pulled 0.15 m back from it, so re-quantization
        // can never make the two overlap (INV-L1).
        if (best !== undefined && others.length > 0 && others.some((o) => polygonsOverlap(best!, o))) {
          const moved = snapOutside(best, others);
          best = moved !== undefined && !others.some((o) => polygonsOverlap(moved, o))
            ? moved
            : shrink(best, 0.15).filter((p) => touches(run.edge, p)).sort((p, q) => polygonArea(q) - polygonArea(p))[0];
        }
        if (best !== undefined) best = fitInside(best, blockRaw, run.edge);
        // Snapping can leave hair-thin spikes that stall polygon-clipping later: drop them, and the lot
        // if that makes it touch a neighbour.
        if (best !== undefined) {
          const ring = despike(best.outer, 0.05) as Vec[];
          const c: Polygon = best.holes !== undefined ? { outer: ring, holes: best.holes } : { outer: ring };
          best = ring.length >= 3 && isSimplePolygon(c) && touches(run.edge, c) && contained(c, blockRaw) && !others.some((o) => polygonsOverlap(o, c)) ? c : undefined;
        }
        if (best === undefined || polygonArea(best) < 0.35 * (x1 - x0) * d.depth[0]) continue;
        mine.push({ poly: best, bbox: bboxOfPolygon(best)!, run: ri });
        const wl = wealths[k - 1];
        out.push({ poly: best, block: bi, edge: run.edge.id, kind: "strip", frontM: x1 - x0, at: a0, ...(wl !== undefined ? { wealth: wl } : {}) });
      }
    });
    if (!yards) return;
    if (mine.length === 0) return;
    // Remainder pieces that touch a street become yards, pulled 0.15 m back from every boundary.
    // Only blocks with a substantial remainder are examined.
    const covered = mine.reduce((acc, m) => acc + polygonArea(m.poly), 0);
    if (polygonArea(blockRaw) - covered < 0.15 * polygonArea(blockRaw)) return;
    const rough = differenceEach(block, mine.map((m) => m.poly));
    const rest = rough.filter((p) => polygonArea(p) >= 60 && p.outer.some((v) => {
      const ne = g.nearestEdge(v, 12, fronts);
      return ne !== null && ne.d - ne.e.width / 2 <= FRONT_TOL;
    })).flatMap((p) => shrink(p, 0.15));
    for (const p of rest) {
      if (polygonArea(p) < 40) continue;
      let best: { e: GEdge; d: number } | null = null;
      for (const v of p.outer) {
        const ne = g.nearestEdge(v, 12, fronts);
        if (ne !== null && ne.d - ne.e.width / 2 <= FRONT_TOL && (best === null || ne.d - ne.e.width / 2 < best.d)) best = { e: ne.e, d: ne.d - ne.e.width / 2 };
      }
      if (best === null || !touches(best.e, p) || !contained(p, blockRaw)) continue;
      if (mine.some((m) => polygonsOverlap(m.poly, p))) continue;
      out.push({ poly: p, block: bi, edge: best.e.id, kind: "yard", frontM: 0, at: p.outer[0]! });
    }
  });
  return out;
}

/**
 * a minus each of bs, one at a time. polygon-clipping can loop forever on a many-operand difference
 * whose operands run 0.2 m apart (ward towns, M2 step 12); one operand at a time does not.
 */
function differenceEach(a: Polygon[], bs: readonly Polygon[]): Polygon[] {
  let acc = a;
  for (const b of bs) {
    if (acc.length === 0) break;
    // An operand that only touches (or misses) every piece subtracts nothing: skip the clipper call.
    if (!acc.some((p) => polygonsOverlap(p, b))) continue;
    acc = difference(acc, b);
  }
  return acc;
}

/** snapInside, then a 0.15 m shrink if an edge still leaves the block; undefined if neither fits. */
function fitInside(p: Polygon, c: Polygon, e: GEdge): Polygon | undefined {
  const s = snapInside(p, c);
  if (s !== undefined && contained(s, c)) return s;
  const r = shrink(p, 0.15).filter((x) => touches(e, x) && contained(x, c)).sort((x, y) => polygonArea(y) - polygonArea(x))[0];
  return r;
}

/** Moves vertices that lie inside a neighbour to the nearest grid point outside all of them. */
function snapOutside(p: Polygon, others: readonly Polygon[]): Polygon | undefined {
  const inAny = (v: Vec): boolean => others.some((o) => pointInPolygon(v, o) && !pointOnRingBoundary(v, o.outer));
  let moved = false;
  const outer = p.outer.map((v): Vec => {
    if (!inAny(v)) return v;
    moved = true;
    let best: Vec | null = null;
    for (const dx of [-0.2, -0.1, 0, 0.1, 0.2]) for (const dy of [-0.2, -0.1, 0, 0.1, 0.2]) {
      const w: Vec = [Math.round((v[0] + dx) * 10) / 10, Math.round((v[1] + dy) * 10) / 10];
      if (!inAny(w) && (best === null || dist(w, v) < dist(best, v))) best = w;
    }
    return best ?? v;
  });
  if (!moved) return undefined;
  const r: Polygon = p.holes !== undefined ? { outer, holes: p.holes } : { outer };
  return isSimplePolygon(r) && isCCW(outer) && polygonArea(r) > 1 ? r : undefined;
}

/**
 * Moves vertices that rounding pushed outside `c` to the nearest 0.1 m grid point inside or on it.
 * Returns undefined if the result is not a valid ring (the caller then skips the lot).
 */
function snapInside(p: Polygon, c: Polygon): Polygon | undefined {
  const inC = (v: Vec): boolean => pointInPolygon(v, c) || [c.outer, ...(c.holes ?? [])].some((r) => pointOnRingBoundary(v, r));
  let moved = false;
  const outer = p.outer.map((v): Vec => {
    if (inC(v)) return v;
    moved = true;
    let best: Vec | null = null;
    for (const dx of [-0.1, 0, 0.1]) for (const dy of [-0.1, 0, 0.1]) {
      const w: Vec = [Math.round((v[0] + dx) * 10) / 10, Math.round((v[1] + dy) * 10) / 10];
      if (inC(w) && (best === null || dist(w, v) < dist(best, v))) best = w;
    }
    return best ?? v;
  });
  if (!moved) return p;
  const r: Polygon = p.holes !== undefined ? { outer, holes: p.holes } : { outer };
  return isSimplePolygon(r) && isCCW(outer) && polygonArea(r) > 1 ? r : undefined;
}

const chord = (r: Run): number => dist(r.pts[0]!, r.pts[r.pts.length - 1]!);

/** Distance from p along direction n to the first crossing of the polygon's boundary (null if none within maxL). */
function innerReach(poly: Polygon, p: Vec, n: Vec, maxL: number): number | null {
  const q: Vec = [p[0] + n[0] * maxL, p[1] + n[1] * maxL];
  let best: number | null = null;
  for (const ring of [poly.outer, ...(poly.holes ?? [])]) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
      const h = segIntersect(p, q, a, b);
      if (h !== null && h.t * maxL > 0.5 && (best === null || h.t * maxL < best)) best = h.t * maxL;
    }
  }
  return best;
}
