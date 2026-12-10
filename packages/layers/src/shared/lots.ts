// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — MapGenerator@f487e4c src/ts/impl/polygon_finder.ts (lots as strips cut along the frontage of a block)
//
// Lot subdivision (M2 FR-32): each block's boundary is split into frontage runs (stretches lying along
// one street's carriageway edge, turning < 35°). Along a run, strips of the run's lot width are cut
// perpendicular to it, to the run's lot depth, and intersected with the block; strips from other runs
// are subtracted. Neighbouring strips are cut on the same cut line and the yard is the block minus the
// strips, then conformLots makes neighbours share their re-quantized cut vertices exactly (FR-32, INV-L3:
// no gap at a cut; INV-L1: no overlap). What remains and touches a street becomes a `yard` lot; the
// rest stays unassigned block land.
import { HAIR_HULL_MIN, hullRatio } from "./landfirst/plots.ts";
import type { Rng } from "@burgwright/core";
import { areaCentroid, bboxOfPolygon, dist, distPointSegment, distPolylineRing, isCCW, isSimplePolygon, pointInPolygon, pointOnRingBoundary, polygonArea, polygonsOverlap, qPolygon, rectsIntersect } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { contained, despike, difference, differencePieces, intersectConvex, intersection, intersectionArea, union } from "../geom2/boolean.ts";
import { grow, shrink } from "../geom2/buffer.ts";
import { inOrOn } from "../geom2/polyindex.ts";
import { add, angleDiff, angleOf, convexHull, dot, norm, perp, segIntersect, sub } from "../geom2/util.ts";
import { COVER_MERGE_FRONT_M, COVER_REACH_M, COVER_SPLIT_M2, FRONT_SPAN_M, GARDEN_MIN_FRONT_M, GARDEN_MIN_M2, LOT_NECK_M, LOT_NECK_SIDE_M2, YARD_ARM_LEN_M, YARD_ARM_M } from "../tuning.ts";
import { CLASS_RANK } from "./graph.ts";
import type { GEdge, StreetGraph } from "./graph.ts";
import { fronts } from "./blocks.ts";

export interface LotDims {
  width: readonly [number, number];
  depth: readonly [number, number];
  /** Deepen lots to reach the middle of the block (up to this depth), so block interiors are not
   *  left empty (amendment 1: dense cores). */
  fillTo?: number;
}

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
  /** Through plot: the graph edge (a quay) its back reaches (`back=` tag, §6.5.1 step 8). */
  back?: number;
  /** Corner plot: the graph edge of its second street (`corner=` tag, §6.5.1 step 8). */
  corner?: number;
  /** Strips only: the frontage chord the lot was cut on (origin, unit direction, x range in m, run index in the block). */
  chord?: { run: number; o: Vec; u: Vec; x0: number; x1: number };
  /** Largest area (m²) the cover pass may grow the lot to (civic lots: their rule's size cap, §6.5.6). */
  maxM2?: number;
  /** A courtyard plot (a merchant house on >= COURTYARD_PLOT_MIN_M2): reserved for a courtyard house, never a civic site (FR-40). */
  courtyard?: true;
  /** Household type drawn for the lot's slot (§6.5.5), the street rank of its frontage, and `shop=1` where due. */
  household?: string;
  rank?: number;
}

/** Frontage width for a wealth value (§6.5.5): lerp(5.5, 20, w^1.5). */
// w^1.5 as w·√w on purpose: arithmetic and Math.sqrt are IEEE-exact, so this is engine-independent,
// unlike core math/det.ts `pow`, which still forwards to Math.pow (M1 stub). Same value in Node.
export const wealthWidth = (w: number): number => 5.5 + (20 - 5.5) * (w * Math.sqrt(w));

/** Distance from p to the segment a–b. */
export function segDist(p: Vec, a: Vec, b: Vec): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  const t = L2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
  return dist(p, [a[0] + t * dx, a[1] + t * dy]);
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

/** Extent (m, along u) of p's vertices within touching distance of e: how much street front p has. */
function frontSpan(e: GEdge, p: Polygon, u: Vec): number {
  const tol = e.width / 2 + FRONT_TOL + 0.3;
  let lo = Infinity, hi = -Infinity;
  for (const v of p.outer) {
    let dmin = Infinity;
    for (let k = 0; k + 1 < e.path.length; k++) dmin = Math.min(dmin, distPointSegment(v, e.path[k]!, e.path[k + 1]!));
    if (dmin > tol) continue;
    const t = dot(v, u);
    lo = Math.min(lo, t); hi = Math.max(hi, t);
  }
  return hi > lo ? hi - lo : 0;
}

export const touches = (e: GEdge, p: Polygon): boolean => distPolylineRing(e.path, p.outer) <= e.width / 2 + FRONT_TOL + 0.3;

/**
 * Subdivides blocks into lots. `dims` gives a run's lot dimensions (null: no lots on that edge);
 * `rngFor(blockIndex)` a stream per block. Lots come out in block order, then run order.
 */
export function subdivide(g: StreetGraph, blocks: readonly Polygon[], dims: (e: GEdge, at: Vec) => LotDims | null, rngFor: (b: number) => Rng, yards = true): LotOut[] {
  const out: LotOut[] = [];
  blocks.forEach((blockRaw, bi) => {
    const rng = rngFor(bi);
    const first0 = out.length;
    // Neighbouring strips are cut on the same cut line; conformLots (below) then makes them share the
    // re-quantized vertices. Vertices rounded out of the block are snapped back onto grid points inside (INV-L2).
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
      let x = 0;
      for (let guard = 0; guard < 100_000; guard++) {
        const w = rng.float(d.width[0], d.width[1]);
        if (!(w > 0) || !(x + w <= L - 0.6 * d.width[0])) break;
        x += w;
        cuts.push(x);
      }
      cuts.push(L);
      if (cuts.length >= 3 && L - cuts[cuts.length - 2]! < 0.6 * d.width[0]) cuts.splice(cuts.length - 2, 1);
      for (let k = 1; k < cuts.length; k++) {
        const x0 = cuts[k - 1]!, x1 = cuts[k]!;
        let depth = rng.float(d.depth[0], d.depth[1]);
        if (d.fillTo !== undefined) {
          // Half the block's inner width behind this lot (a ray from the front centre), capped.
          const mid = add(add(first, u, (x0 + x1) / 2), n, 0.5);
          const far = innerReach(blockRaw, mid, n, d.fillTo * 2 + 2);
          if (far !== null) depth = Math.min(d.fillTo, Math.max(depth, far / 2 + 0.5));
        }
        const a0 = add(first, u, x0), a1 = add(first, u, x1);
        const quad: Polygon = { outer: [add(a0, n, -ext), add(a1, n, -ext), add(a1, n, depth), add(a0, n, depth)] };
        let pieces = block.length === 1 ? intersectConvex(block[0]!, quad.outer) : intersection(block, quad);
        const qb = bboxOfPolygon(quad)!;
        const others = mine.filter((m) => m.run !== ri && rectsIntersect(m.bbox, qb)).map((m) => m.poly);
        if (others.length > 0 && pieces.length > 0) pieces = differenceEach(pieces, others);
        let best = pieces.filter((p) => touches(run.edge, p)).sort((p, q) => polygonArea(q) - polygonArea(p))[0];
        // A corner lot cut against another run's lot shares its boundary; only an overlap beyond what
        // conformLots removes pulls it back (INV-L1).
        if (best !== undefined && others.length > 0 && others.some((o) => clashesConformed(best!, o))) {
          const moved = snapOutside(best, others);
          best = moved !== undefined && !others.some((o) => clashesConformed(moved, o))
            ? moved
            : shrink(best, 0.15).filter((p) => touches(run.edge, p)).sort((p, q) => polygonArea(q) - polygonArea(p))[0];
        }
        if (best !== undefined) best = fitInside(best, blockRaw, run.edge);
        // Snapping can leave hair-thin spikes that stall polygon-clipping later: drop them, and the lot
        // if that makes it touch a neighbour.
        if (best !== undefined) {
          const ring = despike(best.outer, 0.05) as Vec[];
          const c: Polygon = best.holes !== undefined ? { outer: ring, holes: best.holes } : { outer: ring };
          best = ring.length >= 3 && isSimplePolygon(c) && touches(run.edge, c) && contained(c, blockRaw) && !others.some((o) => clashesConformed(c, o)) ? c : undefined;
        }
        // A lot pinched to a neck (another run's lot cut a notch almost across it) keeps the part on its street;
        // the land behind the neck is left to the cover rules (FR-32; grid-port s9, INV-L1).
        if (best !== undefined) best = unpinch(best, run.edge);
        // A lot that reaches its street only through a thin wedge is a back lot, not a strip (INV-06: the
        // cover pass may cut the wedge off; city s16): it is dropped and its land left to the cover rules.
        if (best !== undefined && frontSpan(run.edge, best, u) < Math.min(FRONT_SPAN_M, 0.25 * (x1 - x0))) best = undefined;
        if (best === undefined || polygonArea(best) < 0.35 * (x1 - x0) * d.depth[0]) continue;
        mine.push({ poly: best, bbox: bboxOfPolygon(best)!, run: ri });
        out.push({ poly: best, block: bi, edge: run.edge.id, kind: "strip", frontM: x1 - x0, at: a0, chord: { run: ri, o: first, u, x0, x1 } });
      }
    });
    const done = (): void => {
      const ps = out.slice(first0).map((l) => l.poly);
      conformLots(ps);
      // Where a cut passes within a quantum of a block vertex both neighbours can keep a 0.1 m spur and
      // claim the same thin triangle: the later lot gives up what it still shares with an earlier one.
      // (Outer-ring bboxes that miss each other cannot overlap: polygonsOverlap's own first test, hoisted.)
      const bx = ps.map((p) => bboxOfPolygon(p)!);
      for (let j = 1; j < ps.length; j++) for (let i = 0; i < j; i++) {
        if (!rectsIntersect(bx[i]!, bx[j]!) || !polygonsOverlap(ps[i]!, ps[j]!) || intersectionArea(ps[i]!, ps[j]!) <= CLASH_M2) continue;
        // If that pinches the later lot (it touches itself), the earlier one gives it up instead.
        for (const [k, o] of [[j, i], [i, j]] as const) {
          const e = g.edges[out[first0 + k]!.edge]!;
          const r = difference(ps[k]!, ps[o]!).filter((x) => isSimplePolygon(x) && touches(e, x)).sort((x, y) => polygonArea(y) - polygonArea(x))[0];
          // The clipper can miss a hair-thin overlap one way round (ring-city s8: b − a came back whole):
          // only a result that no longer clashes counts.
          if (r !== undefined && polygonArea(r) >= 0.8 * polygonArea(ps[k]!) && intersectionArea(r, ps[o]!) <= CLASH_M2) { ps[k] = r; bx[k] = bboxOfPolygon(r)!; break; }
        }
      }
      ps.forEach((p, t) => { if (p !== out[first0 + t]!.poly) out[first0 + t] = { ...out[first0 + t]!, poly: p }; });
    };
    if (!yards || mine.length === 0) { done(); return; }
    // Remainder pieces that touch a street become yards. They are not pulled back: a yard shares the
    // strips' inner vertices (FR-32, INV-L3), and re-plotting (§6.5.5) keeps them (Step 23d).
    // Only blocks with a substantial remainder are examined.
    const covered = mine.reduce((acc, m) => acc + polygonArea(m.poly), 0);
    if (polygonArea(blockRaw) - covered < 0.15 * polygonArea(blockRaw)) { done(); return; }
    // A yard carries no holes: a remainder that winds round strips (through a hair-thin gap along the
    // street) is cut into hole-free pieces. conformLots moves the strips' outer rings only, so a hole
    // would no longer match its strip (city s13/s15, Step 23u: INV-L1).
    const rough = differenceEach(block, mine.map((m) => m.poly)).flatMap((p) => (p.holes !== undefined ? differencePieces(p, []) : [p]));
    const rest = rough.filter((p) => polygonArea(p) >= 60 && p.outer.some((v) => {
      const ne = g.nearestEdge(v, 12, fronts);
      return ne !== null && ne.d - ne.e.width / 2 <= FRONT_TOL;
    }));
    for (const p0 of rest) {
      const p = dropArms(p0);
      if (p === undefined || polygonArea(p) < 40) continue;
      let best: { e: GEdge; d: number } | null = null;
      for (const v of p.outer) {
        const ne = g.nearestEdge(v, 12, fronts);
        if (ne !== null && ne.d - ne.e.width / 2 <= FRONT_TOL && (best === null || ne.d - ne.e.width / 2 < best.d)) best = { e: ne.e, d: ne.d - ne.e.width / 2 };
      }
      if (best === null || !touches(best.e, p) || !contained(p, blockRaw)) continue;
      if (mine.some((m) => clashesConformed(m.poly, p))) continue;
      out.push({ poly: p, block: bi, edge: best.e.id, kind: "yard", frontM: 0, at: p.outer[0]! });
    }
    done();
  });
  return out;
}

/** Loop area (m², signed: > 0 counter-clockwise) of ring r from index i to j inclusive. */
function loopArea(r: readonly Vec[], i: number, j: number): number {
  let a = 0;
  const n = r.length;
  for (let k = i; ; k = (k + 1) % n) {
    const p = r[k]!, q = r[k === j ? i : (k + 1) % n]!;
    a += p[0] * q[1] - q[0] * p[1];
    if (k === j) break;
  }
  return a / 2;
}

/**
 * The part of hole-free lot p on street e after cutting it at its necks (a vertex within LOT_NECK_M of a
 * non-adjacent edge, with LOT_NECK_SIDE_M2 of land on both sides): p itself if it has no neck, undefined
 * if no part is a simple polygon on e. A few cuts at most.
 */
function unpinch(p: Polygon, e: GEdge): Polygon | undefined {
  if (p.holes !== undefined) return p;
  let r = p.outer;
  const valid = (x: Vec[]): boolean => x.length >= 3 && isCCW(x) && isSimplePolygon({ outer: x }) && touches(e, { outer: x });
  for (let round = 0; round < 8; round++) {
    const n = r.length;
    let next: Vec[] | null = null;
    for (let i = 0; i < n && next === null; i++) {
      for (let j = 0; j < n; j++) {
        const j1 = (j + 1) % n;
        if (j === i || j1 === i) continue;
        if (distPointSegment(r[i]!, r[j]!, r[j1]!) > LOT_NECK_M) continue;
        // Loops: r[i..j] and r[j1..i].
        const s1 = loopArea(r, i, j), s2 = loopArea(r, j1, i);
        // A loop running clockwise is no part of p but a hole its ring winds round through a zero-width
        // slit (a lot cut around a neighbour's lot): its other loop encloses that neighbour, so it is no
        // neck (city s12, Step 23n: INV-L1).
        if (Math.min(s1, s2) < -LOT_NECK_SIDE_M2) continue;
        const a1 = Math.abs(s1), a2 = Math.abs(s2);
        const take = (a: number, b: number): Vec[] => { const o: Vec[] = []; for (let k = a; ; k = (k + 1) % n) { o.push(r[k]!); if (k === b) break; } return o; };
        if (a1 >= LOT_NECK_SIDE_M2 && a2 >= LOT_NECK_SIDE_M2) {
          const ok = [take(i, j), take(j1, i)].map((x) => dedupe(x)).filter(valid);
          if (ok.length === 0) return undefined;
          next = ok.sort((x, y) => polygonArea({ outer: y }) - polygonArea({ outer: x }))[0]!;
          break;
        }
        // Once cut, the kept part drops what is left of the neck: a thin spike along the cut-off side
        // (one loop below LOT_NECK_SIDE_M2), which the block's union would not hold (confluence-town s10, Step 23k).
        if (round === 0 || Math.min(a1, a2) <= 1e-9) continue;
        const big = dedupe(a1 >= a2 ? take(i, j) : take(j1, i));
        if (big.length < r.length && valid(big)) { next = big; break; }
      }
    }
    if (next === null) return round === 0 ? p : { outer: r };
    r = next;
  }
  return { outer: r };
}

/** Perimeter of a polygon's rings (m). */
function perimeter(p: Polygon): number {
  let s = 0;
  for (const r of [p.outer, ...(p.holes ?? [])]) for (let i = 0; i < r.length; i++) s += dist(r[i]!, r[(i + 1) % r.length]!);
  return s;
}

/**
 * A remainder piece without its hair-thin arms (FR-32, INV-L3): the land a morphological opening of radius
 * YARD_ARM_M / 2 removes, where it is at most YARD_ARM_M / 4 wide on average and at least YARD_ARM_LEN_M
 * long (a strip of land between the strips' ends and the block edge, not a corner), is left free. The piece
 * comes back unchanged (same object) if it has no such arm; undefined if nothing simple is left.
 */
function dropArms(p: Polygon): Polygon | undefined {
  const r = YARD_ARM_M / 2;
  const core = shrink(p, r);
  if (core.length === 0) return p;
  const arms = differencePieces(p, grow(core, r + 0.01)).filter((a) => {
    const per = perimeter(a), A = polygonArea(a);
    return per / 2 >= YARD_ARM_LEN_M && (2 * A) / per <= r / 2;
  });
  if (arms.length === 0) return p;
  // The cut can leave the arm's root as a fold along the block edge: despiked like freed pieces.
  return difference(p, ...arms)
    .map((x): Polygon => { const o = despikeThin(x.outer); return x.holes !== undefined ? { outer: o, holes: x.holes } : { outer: o }; })
    .filter((x) => x.outer.length >= 3 && isSimplePolygon(x)).sort((x, y) => polygonArea(y) - polygonArea(x))[0];
}

/** Overlap (m²) above which two lots clash; below it, it is re-quantization noise (INV-L1 allows 0.5). */
const CLASH_M2 = 0.1;
/** The interiors of a and b overlap by more than CLASH_M2 once they share each other's vertices (conformLots). */
export function clashesConformed(a: Polygon, b: Polygon): boolean {
  if (!polygonsOverlap(a, b)) return false;
  const ps = [a, b];
  conformLots(ps);
  return polygonsOverlap(ps[0]!, ps[1]!) && intersectionArea(ps[0]!, ps[1]!) > CLASH_M2;
}

/** A lot vertex this close (m) to a neighbour's edge is inserted into it (conformLots): 0.1 m
 *  re-quantization moves a vertex at most 0.071 m off its cut line. */
const CONFORM_M = 0.12;
/** Vertices of two lots this close (m) are one cut vertex rounded twice (conformLots). */
const VSNAP_M = 0.15;
const nearBox = (a: Rect, b: Rect, m: number): boolean => a.minX <= b.maxX + m && b.minX <= a.maxX + m && a.minY <= b.maxY + m && b.minY <= a.maxY + m;
const withRing = (p: Polygon, outer: Vec[]): Polygon => (p.holes !== undefined ? { outer, holes: p.holes } : { outer });

function dedupe(r: readonly Vec[]): Vec[] {
  const out: Vec[] = [];
  for (const v of r) if (out.length === 0 || out[out.length - 1]![0] !== v[0] || out[out.length - 1]![1] !== v[1]) out.push(v);
  while (out.length > 1 && out[0]![0] === out[out.length - 1]![0] && out[0]![1] === out[out.length - 1]![1]) out.pop();
  return out;
}

/**
 * Makes neighbouring lots share their cut vertices exactly, in place: a vertex within VSNAP_M of an
 * earlier lot's vertex takes that vertex (two roundings of one cut crossing), then a vertex of one lot
 * within CONFORM_M of the interior of another's edge is inserted into that edge, so both rings run
 * through the same points and leave neither a gap nor an overlap. A change that makes a ring
 * non-simple is not made. Pairs in index order: deterministic.
 */
export function conformLots(polys: Polygon[]): void {
  const boxes = polys.map((p) => bboxOfPolygon(p)!);
  for (let b = 1; b < polys.length; b++) for (let a = 0; a < b; a++) {
    if (!nearBox(boxes[a]!, boxes[b]!, VSNAP_M)) continue;
    const src = polys[a]!.outer;
    let moved = false;
    const ring = polys[b]!.outer.map((v): Vec => {
      if (src.some((x) => x[0] === v[0] && x[1] === v[1])) return v;
      let w: Vec | null = null, wd = VSNAP_M;
      for (const x of src) { const d = dist(v, x); if (d <= wd) { wd = d; w = x; } }
      if (w === null) return v;
      moved = true;
      return [w[0], w[1]];
    });
    if (!moved) continue;
    const r = dedupe(ring);
    const cand = withRing(polys[b]!, r);
    if (r.length >= 3 && isCCW(r) && isSimplePolygon(cand)) { polys[b] = cand; boxes[b] = bboxOfPolygon(cand)!; }
  }
  for (let a = 0; a < polys.length; a++) for (let b = 0; b < polys.length; b++) {
    if (a === b || !nearBox(boxes[a]!, boxes[b]!, CONFORM_M)) continue;
    const ring = insertNear(polys[b]!.outer, polys[a]!.outer, boxes[b]!);
    if (ring === null) continue;
    const cand = withRing(polys[b]!, ring);
    // A vertex lying just across the edge (e.g. a neighbour's notch) would push the ring into the neighbour.
    if (isCCW(ring) && isSimplePolygon(cand) && (!polygonsOverlap(cand, polys[a]!) || polygonsOverlap(polys[b]!, polys[a]!))) { polys[b] = cand; boxes[b] = bboxOfPolygon(cand)!; }
  }
}

/** `ring` with every point of `pts` that lies within CONFORM_M of the interior of one of its edges inserted there; null if none. */
function insertNear(ring: readonly Vec[], pts: readonly Vec[], box: Rect): Vec[] | null {
  const m = CONFORM_M;
  // Points near the box that are not already vertices of the ring (the same for every edge).
  const cand = pts.filter((v) => v[0] >= box.minX - m && v[0] <= box.maxX + m && v[1] >= box.minY - m && v[1] <= box.maxY + m && !ring.some((x) => x[0] === v[0] && x[1] === v[1]));
  if (cand.length === 0) return null;
  const out: Vec[] = [];
  let any = false;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
    out.push(a);
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    if (l2 < 1e-12) continue;
    const L = Math.sqrt(l2);
    const ins: { t: number; v: Vec }[] = [];
    for (const v of cand) {
      const t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / l2;
      if (t * L <= 0.02 || (1 - t) * L <= 0.02) continue;
      const off = Math.abs(dx * (v[1] - a[1]) - dy * (v[0] - a[0])) / L;
      if (off <= m) ins.push({ t, v });
    }
    if (ins.length === 0) continue;
    ins.sort((x, y) => x.t - y.t);
    for (const { v } of ins) out.push([v[0], v[1]]);
    any = true;
  }
  return any ? dedupe(out) : null;
}

/**
 * a minus each of bs, one at a time. polygon-clipping can loop forever on a many-operand difference
 * whose operands run 0.2 m apart; one operand at a time does not.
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
export function fitInside(p: Polygon, c: Polygon, e: GEdge): Polygon | undefined {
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
export function snapInside(p: Polygon, c: Polygon): Polygon | undefined {
  const inC = (v: Vec): boolean => inOrOn(v, c);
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

// ---- Covered blocks (FR-32, INV-L3; amendment 12, Step 23e) -----------------------------------------
// Idea and first version: Step 23's WIP (spikes/M2/step23-wip2.patch), minus its gap-closing pass,
// which Steps 23c/23d made unnecessary by cutting neighbours on shared vertices.

export interface CoverLot { poly: Polygon; edge: number; chord?: LotOut["chord"]; maxM2?: number }

export interface CoverOut {
  /** One block per connected piece of the covered face, with the indices of its lots and gardens. */
  parts: { area: Polygon; lots: number[]; gardens: number[] }[];
  /** Final polygon of every input lot (the input polygon if nothing was added). */
  polys: Polygon[];
  /** New `yard` lots tagged `garden=1`, each with the input lot it shares most boundary with (nb, −1 if none)
   *  and every input lot it shares over 1 m with, by index (sh: [lot, metres]). */
  gardens: { poly: Polygon; edge: number; frontM: number; nb: number; sh: [number, number][] }[];
  /** Freed land (m²) given to no lot and cut out of its block instead. */
  residual: number;
}

const OCT: readonly Vec[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071]];
/** Overlap (m²) a merged lot or garden may keep with a neighbour: re-quantized clipper output; INV-L1 allows 0.5. */
const COVER_CLASH_M2 = 0.4;
/** A part whose free land is at most this share of INV-L3's tolerance is left as it is (no clipper work). */
const COVER_FAST = 0.5;
/** Freed pieces thinner than this (m, mean width 2·area / perimeter) are cut out of the block, not merged. */
const COVER_THIN_M = 0.75;

/** True if direction a→b is reversed by c→d to within ~3° and the two lines lie < 0.5 m apart (a fold). */
function folds(a: Vec, b: Vec, c: Vec, d: Vec): boolean {
  const u = sub(a, b), v = sub(d, c);
  const lu = Math.sqrt(dot(u, u)), lv = Math.sqrt(dot(v, v));
  if (lu < 1e-9 || lv < 1e-9) return false;
  const off = Math.abs(u[0] * (d[1] - b[1]) - u[1] * (d[0] - b[0])) / lu;
  return dot(u, v) / (lu * lv) > 0.9986 && off < 0.5;
}

/** Perimeter of a ring (m); `perimeter` above takes a whole polygon. */
function ringPerimeter(r: readonly Vec[]): number {
  let s = 0;
  for (let i = 0; i < r.length; i++) s += dist(r[i]!, r[(i + 1) % r.length]!);
  return s;
}

/**
 * True if `clean` (`raw` with spike vertices dropped by despikeThin) loses at most 1 m², or loses only
 * hair-thin land (each lost piece under COVER_THIN_M mean width) and gains none: a long hair wedge along
 * a lot's frontage can hold more than 1 m² (haussmann-city s4, Step 23s: 1.2 m² over 40 m).
 */
function despikeOk(raw: Polygon, clean: Polygon): boolean {
  const lost = polygonArea(raw) - polygonArea(clean);
  if (lost <= 1) return true;
  if (differencePieces(clean, [raw]).some((p) => polygonArea(p) >= 0.1)) return false;
  return differencePieces(raw, [clean]).every((p) => (2 * polygonArea(p)) / ringPerimeter(p.outer) < COVER_THIN_M);
}

/** Drops spike tips: k ≤ 3 vertices between neighbours p, c < 0.5 m apart and nearer each other than
 *  to the tip (a hair-thin spike), or k ≤ 2 close vertices where the ring folds back along the line it
 *  came in on. Freed pieces and merged lots carry such spikes. */
function despikeThin(r: readonly Vec[]): Vec[] {
  let a = dedupe(r);
  for (let pass = 0; pass < 50 && a.length > 3; pass++) {
    let hit = -1, len = 0;
    const n = a.length;
    for (let k = 1; k <= 3 && hit < 0 && n - k >= 3; k++) for (let i = 0; i < n && hit < 0; i++) {
      const p = a[(i + n - 1) % n]!, c = a[(i + k) % n]!, b0 = a[i]!, bk = a[(i + k - 1) % n]!;
      const pc = dist(p, c);
      let thin = pc < 0.5;
      for (let t = 0; t < k && thin; t++) { const b = a[(i + t) % n]!; thin = dist(p, b) > pc && dist(b, c) > pc; }
      if (thin || (k <= 2 && dist(b0, bk) < 0.5 && folds(p, b0, bk, c))) { hit = i; len = k; }
    }
    if (hit < 0) break;
    const drop = new Set(Array.from({ length: len }, (_, t) => (hit + t) % n));
    a = dedupe(a.filter((_, i) => !drop.has(i)));
  }
  return a;
}

/**
 * Keeps one street face covered by its lots (FR-32, INV-L3). The block is the face within COVER_REACH_M
 * of its lots plus everything they enclose (land farther out is not block); the free land left in it
 * (pruned or dropped lots, served-pass removals, corners) goes to the lots: a piece with street frontage
 * goes to the neighbour on the same street if it is narrow (≤ COVER_MERGE_FRONT_M), else becomes a
 * garden lot (`yard`, `garden=1`); a piece without frontage goes to the lots around it (shared along
 * their frontage bands when large). Land no lot can take (a merge that would overlap a neighbour, a
 * union that is not simple) is cut out of the block. Deterministic, input order.
 */
export function coverBlock(g: StreetGraph, face: Polygon, lots: readonly CoverLot[]): CoverOut {
  const polys = lots.map((l) => l.poly);
  const gardens: CoverOut["gardens"] = [];
  let residual = 0;
  if (lots.length === 0) return { parts: [], polys, gardens, residual };
  const dils = lots.map((l) => ({ outer: convexHull(l.poly.outer.flatMap((v) => OCT.map((d): Vec => [v[0] + d[0] * COVER_REACH_M, v[1] + d[1] * COVER_REACH_M]))) }));
  const reach = union(...dils).map((p): Polygon => ({ outer: p.outer }));
  const comps = intersection(face, reach);
  const compOf = lots.map((l) => {
    const c = areaCentroid(l.poly);
    let k = comps.findIndex((p) => pointInPolygon(c, p));
    if (k < 0) k = comps.findIndex((p) => polygonsOverlap(p, l.poly));
    return k;
  });
  /** Inside c up to rounding (≤ 2 m² outside); the block then grows to hold what sticks out (INV-L2). */
  const fitsIn = (p: Polygon, c: Polygon): boolean => contained(p, c) || polygonArea(p) - intersectionArea(p, c) <= 2;
  const parts: CoverOut["parts"] = comps.map((area) => ({ area, lots: [] as number[], gardens: [] as number[] }));
  compOf.forEach((k, i) => { if (k >= 0) parts[k]!.lots.push(i); });
  const tol = (a: number): number => Math.max(5, 0.01 * a);
  const busy = parts.map((p) => p.lots.length > 0 && polygonArea(p.area) - p.lots.reduce((s, j) => s + polygonArea(polys[j]!), 0) > COVER_FAST * tol(polygonArea(p.area)));
  const boxes = polys.map((p) => bboxOfPolygon(p)!);
  /** Pieces given to each lot, each with the other lots that could take it if the merge fails. */
  const gift = new Map<number, { p: Polygon; alts: number[] }[]>();
  const altsOf = (sh: ReadonlyMap<number, number> | undefined, j: number): number[] => (sh === undefined ? [] : [...sh].filter(([k, l]) => k !== j && l > 1).sort((x, y) => y[1] - x[1] || x[0] - y[0]).map(([k]) => k));
  const give = (j: number, p: Polygon, sh?: ReadonlyMap<number, number>): void => void (gift.get(j) ?? gift.set(j, []).get(j)!).push({ p, alts: altsOf(sh, j) });
  /** Shared boundary length with each lot of the part, and street contact per edge. */
  const contacts = (p: Polygon, mine: readonly number[]): { shared: Map<number, number>; front: Map<number, number> } => {
    const shared = new Map<number, number>();
    const front = new Map<number, number>();
    const pb = bboxOfPolygon(p)!;
    const cand = mine.filter((j) => nearBox(boxes[j]!, pb, 0.3));
    const r = p.outer;
    for (let i = 0; i < r.length; i++) {
      const a = r[i]!, b = r[(i + 1) % r.length]!;
      const len = dist(a, b);
      if (len < 1e-9) continue;
      const m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      for (const j of cand) {
        const lr = polys[j]!.outer;
        let d = Infinity;
        for (let k = 0; k < lr.length && d > 0.12; k++) d = Math.min(d, distPointSegment(m, lr[k]!, lr[(k + 1) % lr.length]!));
        if (d <= 0.12) shared.set(j, (shared.get(j) ?? 0) + len);
      }
      const ne = g.nearestEdge(m, 12, fronts);
      if (ne !== null && ne.d <= ne.e.width / 2 + FRONT_TOL + 0.3) front.set(ne.e.id, (front.get(ne.e.id) ?? 0) + len);
    }
    return { shared, front };
  };
  const best = (m: Map<number, number>, ok: (j: number) => boolean = () => true): number | null => {
    let bj: number | null = null, bl = 1;
    for (const [j, l] of [...m].sort((x, y) => x[0] - y[0])) if (ok(j) && l > bl + 1e-9) { bj = j; bl = l; }
    return bj;
  };
  /** Free land nobody took, per part: cut out of the block at the end. */
  const left = parts.map((): Polygon[] => []);
  parts.forEach((part, pi) => {
    if (!busy[pi]) return;
    const mine = part.lots;
    for (const raw of differencePieces(part.area, mine.map((j) => polys[j]!))) {
      const ring = despikeThin(raw.outer);
      const clean = withRing(raw, ring);
      const piece = ring.length >= 3 && ring.length < raw.outer.length && isSimplePolygon(clean) && despikeOk(raw, clean) ? clean : raw;
      if (piece !== raw) left[pi]!.push(raw);
      const A = polygonArea(piece);
      if (A < 0.5) continue;
      // A hair-thin piece (mean width under COVER_THIN_M) is the setback between lot fronts and the
      // carriageway, or a cut sliver: no lot takes it (it would grow a long tail); it is cut out of the block.
      let per = 0;
      for (let i = 0; i < piece.outer.length; i++) per += dist(piece.outer[i]!, piece.outer[(i + 1) % piece.outer.length]!);
      if ((2 * A) / per < COVER_THIN_M) { left[pi]!.push(piece); continue; }
      const { shared, front } = contacts(piece, mine);
      const fe = best(front);
      const fl = fe === null ? 0 : front.get(fe)!;
      if (fe !== null && fl >= GARDEN_MIN_FRONT_M) {
        const same = best(shared, (j) => lots[j]!.edge === fe);
        if (same !== null && fl <= COVER_MERGE_FRONT_M) { give(same, piece, shared); continue; }
        const e = g.edges[fe]!;
        const gp = A >= GARDEN_MIN_M2 && touches(e, piece) ? (contained(piece, part.area) ? piece : snapInside(piece, part.area) ?? piece) : undefined;
        if (gp !== undefined && isSimplePolygon(gp) && fitsIn(gp, part.area)) {
          part.gardens.push(gardens.length);
          gardens.push({ poly: gp, edge: fe, frontM: Math.round(fl * 10) / 10, nb: best(shared) ?? same ?? -1, sh: [...shared].filter(([, l]) => l > 1).sort((x, y) => x[0] - y[0]) });
          continue;
        }
        if (same !== null) { give(same, piece, shared); continue; }
      }
      const nb = best(shared);
      if (nb === null) { left[pi]!.push(piece); continue; }
      const nbs = [...shared].filter(([, l]) => l > 1).map(([j]) => j).sort((x, y) => shared.get(y)! - shared.get(x)! || x - y);
      if (nbs.length === 1 || A <= COVER_SPLIT_M2) { give(nb, piece, shared); continue; }
      // Share a large inner piece along the neighbours' frontage bands, each reaching at most half-way
      // across; if some of it then touches no lot, the longest neighbour takes it whole instead.
      const bg: { j: number; q: Polygon; sh?: ReadonlyMap<number, number> }[] = [];
      let rest: Polygon[] = [piece];
      for (const j of nbs) {
        const ch = lots[j]!.chord;
        if (ch === undefined || rest.length === 0) continue;
        const n = perp(ch.u);
        const tOf = (v: Vec): number => dot(sub(v, ch.o), n);
        let tl = -Infinity, t0 = Infinity;
        for (const v of polys[j]!.outer) { tl = Math.max(tl, tOf(v)); t0 = Math.min(t0, tOf(v)); }
        let tf = tl;
        for (const p of rest) for (const v of p.outer) tf = Math.max(tf, tOf(v));
        const lim = tl + Math.max(COVER_REACH_M, (tf - tl) / 2);
        const band: Vec[] = [add(add(ch.o, ch.u, ch.x0), n, t0 - 1), add(add(ch.o, ch.u, ch.x1), n, t0 - 1), add(add(ch.o, ch.u, ch.x1), n, lim), add(add(ch.o, ch.u, ch.x0), n, lim)];
        const inBand = rest.flatMap((p) => intersectConvex(p, band));
        if (inBand.length === 0) continue;
        const keepOut: Polygon[] = [];
        for (const q of inBand) {
          if ((contacts(q, [j]).shared.get(j) ?? 0) > 1) bg.push({ j, q, sh: shared });
          else keepOut.push(q);
        }
        rest = [...differencePieces(rest, [{ outer: band }]), ...keepOut];
      }
      let whole = false;
      for (const q of rest) {
        const sh = contacts(q, mine).shared;
        const k = best(sh);
        if (k === null) { whole = polygonArea(q) >= 0.5 || whole; continue; }
        bg.push({ j: k, q, sh });
      }
      if (whole) give(nb, piece, shared);
      else for (const x of bg) give(x.j, x.q, x.sh);
    }
  });
  // Merge, then trim (or undo) any merge that would make neighbours overlap (INV-L1); a piece a lot
  // cannot take goes to the next lot around it, else stays free.
  const partOf = new Map<number, number>();
  parts.forEach((part, pi) => { for (const j of part.lots) partOf.set(j, pi); });
  const clashing = (p: Polygon, ks: readonly number[], self: number): number[] => {
    const pb = bboxOfPolygon(p)!;
    return ks.filter((k) => k !== self && nearBox(bboxOfPolygon(polys[k]!)!, pb, 0) && polygonsOverlap(p, polys[k]!) && intersectionArea(p, polys[k]!) > COVER_CLASH_M2);
  };
  /** p minus the polygons it overlaps: its largest piece, if simple and losing at most `loss` m². */
  const trim = (p: Polygon, by: readonly Polygon[], loss: number): Polygon | undefined => {
    const r = differencePieces(p, by).sort((x, y) => polygonArea(y) - polygonArea(x))[0];
    return r !== undefined && isSimplePolygon(r) && polygonArea(r) >= polygonArea(p) - loss ? r : undefined;
  };
  /** Lot j with p added, if that is one simple polygon in the block that overlaps no neighbour. */
  const grown = (j: number, ps: readonly Polygon[]): Polygon | undefined => {
    const pa = parts[partOf.get(j)!]!;
    const u = union(polys[j]!, ...ps);
    if (u.length !== 1 || !isSimplePolygon(u[0]!)) return undefined;
    let acc = u[0]!;
    const r = despikeThin(acc.outer);
    const c = withRing(acc, r);
    if (r.length >= 3 && r.length < acc.outer.length && isSimplePolygon(c) && despikeOk(acc, c)) acc = c;
    if (!contained(acc, pa.area)) acc = snapInside(acc, pa.area) ?? acc;
    const cl = clashing(acc, pa.lots, j);
    if (cl.length > 0) {
      const t = trim(acc, cl.map((k) => polys[k]!), polygonArea(acc) - polygonArea(polys[j]!));
      if (t === undefined || polygonArea(t) < polygonArea(polys[j]!) - 0.5 || clashing(t, pa.lots, j).length > 0) return undefined;
      acc = t;
    }
    // Step 31b2: no hair-thin tail on a lot.
    if (hullRatio(acc.outer) < HAIR_HULL_MIN) return undefined;
    // It keeps its frontage (INV-06), does not shrink, and stays within its size cap.
    const mx = lots[j]!.maxM2;
    if (mx !== undefined && polygonArea(acc) > Math.max(mx, polygonArea(polys[j]!))) return undefined;
    return polygonArea(acc) >= polygonArea(polys[j]!) - 0.5 && touches(g.edges[lots[j]!.edge]!, acc) && fitsIn(acc, pa.area) ? acc : undefined;
  };
  const retry: { p: Polygon; alts: number[]; pi: number }[] = [];
  for (const [j, gs] of [...gift].sort((x, y) => x[0] - y[0])) {
    const all = grown(j, gs.map((x) => x.p));
    if (all !== undefined) { polys[j] = all; continue; }
    for (const x of gs) {
      const one = grown(j, [x.p]);
      if (one !== undefined) polys[j] = one;
      else retry.push({ ...x, pi: partOf.get(j)! });
    }
  }
  for (const x of retry) {
    let done = false;
    for (const k of x.alts) {
      const one = grown(k, [x.p]);
      if (one !== undefined) { polys[k] = one; done = true; break; }
    }
    if (!done) left[x.pi]!.push(x.p);
  }
  parts.forEach((part, pi) => {
    if (!busy[pi]) return;
    part.gardens = part.gardens.filter((gi) => {
      const gd = gardens[gi]!;
      const cl = clashing(gd.poly, part.lots, -1);
      if (cl.length === 0) return true;
      const t = trim(gd.poly, cl.map((k) => polys[k]!), 0.25 * polygonArea(gd.poly));
      if (t !== undefined && polygonArea(t) >= GARDEN_MIN_M2 && touches(g.edges[gd.edge]!, t) && clashing(t, part.lots, -1).length === 0) {
        gd.poly = t;
        return true;
      }
      left[pi]!.push(gd.poly);
      return false;
    });
  });
  /** The block grown to hold the bits of its lots that rounding left outside it (INV-L2); undefined if that is not one simple piece. */
  const absorb = (area: Polygon, held: readonly Polygon[], near: readonly Rect[] = []): Polygon | undefined => {
    // Next to a cut, contained() tolerance hides a re-quantized cut running ~0.1 m into a lot: measure there.
    const outside = (p: Polygon): boolean => {
      if (!contained(p, area)) return true;
      const pb = bboxOfPolygon(p)!;
      return near.some((r) => nearBox(r, pb, 0.2)) && polygonArea(p) - intersectionArea(p, area) > 0.1;
    };
    const out = held.filter(outside);
    if (out.length === 0) return area;
    const u = union(area, ...out);
    return u.length === 1 && isSimplePolygon(u[0]!) ? u[0]! : undefined;
  };
  const outParts: CoverOut["parts"] = [];
  parts.forEach((part, pi) => {
    // Rounding leaves some merged lots and gardens a little outside the block: the block takes those bits in.
    const held = [...part.lots.map((j) => polys[j]!), ...part.gardens.map((gi) => gardens[gi]!.poly)];
    part.area = absorb(part.area, held) ?? part.area;
    if (part.lots.length === 0 && part.gardens.length === 0) return;
    outParts.push(part);
    // Land no lot took is not block (FR-32: blocks stay covered): cut it out while what remains is
    // simple, hole-free pieces that hold every lot (a block split this way becomes several blocks).
    if (!busy[pi] || left[pi]!.length === 0) return;
    const A = polygonArea(part.area);
    const gap = A - held.reduce((s, p) => s + polygonArea(p), 0);
    if (gap <= COVER_FAST * tol(A)) return;
    const big = difference(part.area, ...held).filter((p) => polygonArea(p) >= 0.5);
    if (big.length === 0) return;
    // Free land enclosed by lots stays in (a block has no holes).
    const d = difference(part.area, ...big).map((q): Polygon => ({ outer: q.outer }));
    if (d.length === 0 || d.some((q) => !isSimplePolygon(q))) return;
    const where = (p: Polygon): number => {
      const c = areaCentroid(p);
      const k = d.findIndex((q) => pointInPolygon(c, q));
      return k >= 0 && fitsIn(p, d[k]!) ? k : d.findIndex((q) => fitsIn(p, q));
    };
    const lk = part.lots.map((j) => where(polys[j]!));
    const gk = part.gardens.map((gi) => where(gardens[gi]!.poly));
    if (lk.some((k) => k < 0) || gk.some((k) => k < 0)) return;
    const pieces: CoverOut["parts"] = [];
    for (let k = 0; k < d.length; k++) {
      const ls = part.lots.filter((_, t) => lk[t] === k), gs = part.gardens.filter((_, t) => gk[t] === k);
      if (ls.length === 0 && gs.length === 0) continue;
      const q = absorb(d[k]!, [...ls.map((j) => polys[j]!), ...gs.map((gi) => gardens[gi]!.poly)], big.map((p) => bboxOfPolygon(p)!));
      if (q === undefined) return;
      pieces.push({ area: q, lots: ls, gardens: gs });
    }
    outParts.pop();
    residual += A - pieces.reduce((s, q) => s + polygonArea(q.area), 0);
    outParts.push(...pieces);
  });
  // Last resort: free land the clipper could not cut out (its difference result is not simple, so it is
  // dropped) leaves the block uncovered; the block is then the union of its lots (one block per piece).
  for (const pt of [...outParts]) {
    const held = [...pt.lots.map((j) => polys[j]!), ...pt.gardens.map((gi) => gardens[gi]!.poly)];
    const A = polygonArea(pt.area);
    if (A - held.reduce((s, p) => s + polygonArea(p), 0) <= 0.8 * tol(A)) continue;
    const u = union(...held).map((x): Polygon => ({ outer: x.outer }));
    if (u.length === 0 || u.some((x) => !isSimplePolygon(x))) continue;
    const at = (p: Polygon): number => { const c = areaCentroid(p); const k = u.findIndex((x) => pointInPolygon(c, x)); return k >= 0 ? k : u.findIndex((x) => polygonsOverlap(x, p)); };
    const lk = pt.lots.map((j) => at(polys[j]!)), gk = pt.gardens.map((gi) => at(gardens[gi]!.poly));
    if (lk.some((k) => k < 0) || gk.some((k) => k < 0)) continue;
    const inside = (p: Polygon, k: number): boolean => contained(p, u[k]!) || polygonArea(p) - intersectionArea(p, u[k]!) <= 0.3;
    if (!pt.lots.every((j, t) => inside(polys[j]!, lk[t]!)) || !pt.gardens.every((gi, t) => inside(gardens[gi]!.poly, gk[t]!))) continue;
    residual += A - u.reduce((s, x) => s + polygonArea(x), 0);
    outParts.splice(outParts.indexOf(pt), 1, ...u.map((x, k) => ({ area: x, lots: pt.lots.filter((_, t) => lk[t] === k), gardens: pt.gardens.filter((_, t) => gk[t] === k) })).filter((x) => x.lots.length > 0 || x.gardens.length > 0));
  }
  // Last INV-L2 guard: a lot still sticking out of its block (a union above that was not simple) is
  // trimmed to the block if that keeps it one piece on its street and costs at most 1 m².
  for (const pt of outParts) {
    const held: { p: Polygon; e: GEdge; set: (q: Polygon) => void }[] = [
      ...pt.lots.map((j) => ({ p: polys[j]!, e: g.edges[lots[j]!.edge]!, set: (q: Polygon): void => void (polys[j] = q) })),
      ...pt.gardens.map((gi) => ({ p: gardens[gi]!.poly, e: g.edges[gardens[gi]!.edge]!, set: (q: Polygon): void => void (gardens[gi]!.poly = q) })),
    ];
    const sticks = (p: Polygon): boolean => !contained(p, pt.area) && polygonArea(p) - intersectionArea(p, pt.area) > 0.3;
    const outs = held.filter((h) => sticks(h.p));
    if (outs.length === 0) continue;
    const u = union(pt.area, ...outs.map((h) => h.p));
    if (u.length === 1 && isSimplePolygon(u[0]!)) pt.area = u[0]!;
    for (const h of outs) {
      if (!sticks(h.p)) continue;
      const t = intersection(h.p, pt.area).sort((x, y) => polygonArea(y) - polygonArea(x))[0];
      if (t !== undefined && isSimplePolygon(t) && polygonArea(t) >= polygonArea(h.p) - 1 && touches(h.e, t)) h.set(t);
    }
  }
  // Final INV-L1 guard: the passes above re-quantize and despike merged lots and gardens after their
  // clash check, which can tilt a long shared edge into a neighbour (a garden 0.08 m into
  // a lot over 31 m). A garden that still overlaps a lot is trimmed, else dropped; a merged lot that does
  // is put back to its input polygon (its land is then left uncovered rather than overlapped).
  // Clashes are measured on the 0.1 m grid the model stores (gardens and merged lots are on it already,
  // cut lots are not): quantizing a lot's long back edge can push it ~1 m² into a garden.
  const qp = polys.map((p) => qPolygon(p));
  const qboxes = qp.map((p) => bboxOfPolygon(p)!);
  const clashAll = (p0: Polygon, self: number): number[] => {
    const p = qPolygon(p0), pb = bboxOfPolygon(p)!;
    return qp.map((_, k) => k).filter((k) => k !== self && nearBox(qboxes[k]!, pb, 0) && polygonsOverlap(p, qp[k]!) && intersectionArea(p, qp[k]!) > COVER_CLASH_M2);
  };
  for (let j = 0; j < polys.length; j++) {
    if (polys[j] === lots[j]!.poly || clashAll(polys[j]!, j).length === 0) continue;
    polys[j] = lots[j]!.poly;
    qp[j] = qPolygon(polys[j]!);
    qboxes[j] = bboxOfPolygon(qp[j]!)!;
  }
  // Gardens are also checked against the gardens kept before them: two free pieces that meet at a thin
  // spike can both reach over it once despiked or snapped into the block (walled-town s19, open-town-1900 s16).
  const keptG: { q: Polygon; box: Rect }[] = [];
  const clashG = (p0: Polygon): Polygon[] => {
    const p = qPolygon(p0), pb = bboxOfPolygon(p)!;
    return [...clashAll(p, -1).map((k) => qp[k]!), ...keptG.filter((x) => nearBox(x.box, pb, 0) && polygonsOverlap(p, x.q) && intersectionArea(p, x.q) > COVER_CLASH_M2).map((x) => x.q)];
  };
  const keepG = (p: Polygon): void => { const q = qPolygon(p); keptG.push({ q, box: bboxOfPolygon(q)! }); };
  for (const pt of outParts) {
    pt.gardens = pt.gardens.filter((gi) => {
      const gd = gardens[gi]!;
      const cl = clashG(gd.poly);
      if (cl.length === 0) { keepG(gd.poly); return true; }
      const t = trim(qPolygon(gd.poly), cl, 0.25 * polygonArea(gd.poly));
      if (t !== undefined && polygonArea(t) >= GARDEN_MIN_M2 && touches(g.edges[gd.edge]!, t) && clashG(t).length === 0) { gd.poly = t; keepG(t); return true; }
      return false;
    });
  }
  return { parts: outParts.filter((pt) => pt.lots.length > 0 || pt.gardens.length > 0), polys, gardens, residual };
}
