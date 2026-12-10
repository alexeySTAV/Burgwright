// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 28e3c (§6.5.1 steps 6–10, §7.4 INV-L1/L2/L3, FR-32, Amendment 19 no-delete rule): the final lot/block
// repair pass of a land-first town. It runs on the assembled blocks and lots (after every pass that creates or edits
// them) and makes INV-L1/L2/L3 hold by construction, whatever slivers the earlier passes left:
//   1. blocks, in a fixed ownership order (kept blocks first, then larger, then id), lose the land an earlier block
//      holds; a block cut in two keeps its largest piece and the other pieces holding lots become blocks;
//   2. every lot is clipped to its block;
//   3. land two lots claim goes to the one whose frontage it lies behind (nearer frontage), else to the larger;
//   4. a lot that is not one simple hole-free ring keeps its largest simple piece (the rest is free land);
//   5. free block land (block minus its lots, found at ×10 scale so sub-m² slivers count) joins the lot sharing the
//      most edge with it; a piece along several lots is cut so each takes the part in front of its own edge.
// Every result goes through the clipper's 0.1 m quantization (one rounding rule, so shared vertices are identical);
// rounding can open hair overlaps or gaps again, so 2–5 repeat until a validator-equivalent check is clean.
//   6. (Step 28k) a final pass audits every block and lot with the validator's measures and fixes each issue by an
//      escalating rule (cut clear on the 0.1 m grid → merge → drop), at most REPAIR_FINAL_ROUNDS rounds, the last
//      of which only uses rules that cannot fail: the pass leaves no INV-L1/L2/L3 residual.
import { HAIR_HULL_MIN, hullRatio } from "./plots.ts";
import type { Block, Lot, StreetEdge } from "@burgwright/core";
import { SpatialGrid, areaCentroid, bboxOfPolygon, distPointSegment, isSimplePolygon, polygonArea, polygonsOverlap, rectsIntersect } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { grow, shrink } from "../../geom2/buffer.ts";
import { contained, differencePieces, intersection, intersectionArea, union, unionValid } from "../../geom2/boolean.ts";
import { L3_MIN_M2, L3_SHARE, L_TOLERANCE_M2 } from "../invariants.ts";
import { REPAIR_CUT_SHARE, REPAIR_FRONT_TIE_M, REPAIR_THIN_M, REPAIR_GAP_M2, REPAIR_OVERLAP_M2, REPAIR_CLEAR_M, REPAIR_PIECE_M2, REPAIR_ROUNDS, REPAIR_SHARED_M, REPAIR_FINAL_ROUNDS, REPAIR_FINAL_CLEAR } from "../../tuning.ts";

export interface RepairInput {
  blocks: Block[];
  lots: Lot[];
  edges: readonly StreetEdge[];
  /** Blocks that win every overlap (plaza, churchyard). */
  keep: ReadonlySet<string>;
  newBlockId: () => string;
  /** Id for a lot split off an esplanade ring (Step 33i); without it the other pieces are dropped. */
  newLotId?: () => string;
}

export interface RepairStats {
  /** Blocks clipped by an earlier block (repair 1). */
  blockOverlaps: number;
  /** Blocks added for the extra pieces of a cut block. */
  blockSplits: number;
  /** Blocks cut to their lots' land (free land no lot could take, FR-32). */
  blocksCut: number;
  /** Lots clipped to their block (repair 2). */
  lotsClipped: number;
  /** Lot pairs whose shared land went to one of them (repair 3). */
  lotOverlaps: number;
  /** Non-simple lots cut to their largest simple piece (repair 4). */
  lotsSimplified: number;
  /** Free block pieces given to lots (repair 5). */
  uncovered: number;
  /** Free pieces cut between several lots. */
  uncoveredSplit: number;
  /** Lots and blocks left empty (their land is held by another lot / block). */
  lotsDropped: number;
  blocksDropped: number;
  rounds: number;
  /** Final pass (Step 28k): rounds run, issues cut clear, lots/blocks merged, lots dropped. */
  finalRounds: number;
  finalCuts: number;
  finalMerges: number;
  finalDrops: number;
  /** INV-L1/L2/L3 issues left after the last round (at the invariants' tolerances). */
  residual: string[];
}

/** Totals over every repair run in this process (tests read them to check each repair was exercised). */
export const repairTotals = { runs: 0, blockOverlaps: 0, blocksCut: 0, lotsClipped: 0, lotOverlaps: 0, uncovered: 0, lotsSimplified: 0, finalCuts: 0, finalMerges: 0, finalDrops: 0, residual: 0 };

type Ent = { poly: Polygon; box: Rect };
/** INV-06's tolerance beyond half the street width (core FRONTAGE_TOLERANCE_M). */
const FRONTAGE_TOL_M = 1.0;
const hyp = (x: number, y: number): number => Math.sqrt(x * x + y * y);
const boxOf = (p: Polygon): Rect => bboxOfPolygon(p)!;
const boxesMeet = (a: Rect, b: Rect): boolean => rectsIntersect(a, b);
const area = (ps: readonly Polygon[]): number => ps.reduce((s, p) => s + polygonArea(p), 0);
const scale = (p: Polygon, k: number): Polygon => {
  const r = (ring: readonly Vec[]): Vec[] => ring.map((v): Vec => [v[0] * k, v[1] * k]);
  return p.holes !== undefined && p.holes.length > 0 ? { outer: r(p.outer), holes: p.holes.map(r) } : { outer: r(p.outer) };
};
const simple = (p: Polygon): boolean => (p.holes === undefined || p.holes.length === 0) && isSimplePolygon(p);
const byAreaDesc = (ps: Polygon[]): Polygon[] => ps.map((p) => ({ p, a: polygonArea(p) })).sort((x, y) => y.a - x.a).map((x) => x.p);
/** Hole-free simple pieces of a polygon, largest first. */
function pieces(p: Polygon): Polygon[] {
  if (simple(p)) return [p];
  return byAreaDesc(differencePieces(p, []).filter(simple));
}
/** Overlap area of two polygons (0 when they only touch). */
function overlap(a: Polygon, b: Polygon): number {
  if (!boxesMeet(boxOf(a), boxOf(b)) || !polygonsOverlap(a, b)) return 0;
  return intersectionArea(a, b);
}
/** Area of p outside c. */
function outside(p: Polygon, c: Polygon): number {
  if (contained(p, c)) return 0;
  return Math.max(0, polygonArea(p) - intersectionArea(p, c));
}
const cross2 = (o: Vec, a: Vec, b: Vec): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** Distance between a polyline and a ring's boundary (0 when they cross): INV-06's measure. */
function distPathRing(path: readonly Vec[], r: readonly Vec[]): number {
  let d = Infinity;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i]!, b = path[i + 1]!;
    for (let k = 0; k < r.length; k++) {
      const c = r[k]!, e = r[(k + 1) % r.length]!;
      if (cross2(a, b, c) * cross2(a, b, e) < 0 && cross2(c, e, a) * cross2(c, e, b) < 0) return 0;
      d = Math.min(d, distPointSegment(c, a, b), distPointSegment(e, a, b), distPointSegment(a, c, e), distPointSegment(b, c, e));
    }
  }
  return d;
}
/** Distance of a point to a street edge's centreline. */
function distPath(p: Vec, path: readonly Vec[]): number {
  let d = Infinity;
  for (let i = 0; i + 1 < path.length; i++) d = Math.min(d, distPointSegment(p, path[i]!, path[i + 1]!));
  return d;
}

/**
 * Boundary of ring `r` (a free piece) that lies along polygon `q` (a lot): the parts of r's edges within
 * REPAIR_SHARED_M of a parallel edge of q, as segments of r.
 */
function sharedSegments(r: readonly Vec[], q: Polygon): [Vec, Vec][] {
  const out: [Vec, Vec][] = [];
  const qb = boxOf(q), tol = REPAIR_SHARED_M;
  const qe: [Vec, Vec][] = [];
  for (const ring of [q.outer, ...(q.holes ?? [])]) for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
    qe.push([a, b]);
  }
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!, b = r[(i + 1) % r.length]!;
    if (Math.max(a[0], b[0]) < qb.minX - tol || Math.min(a[0], b[0]) > qb.maxX + tol || Math.max(a[1], b[1]) < qb.minY - tol || Math.min(a[1], b[1]) > qb.maxY + tol) continue;
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy);
    if (L < 1e-9) continue;
    const ux = dx / L, uy = dy / L;
    for (const [c, d] of qe) {
      // Both ends of the lot edge near the line of r's edge, then the overlap of the projections.
      const n1 = Math.abs((c[0] - a[0]) * uy - (c[1] - a[1]) * ux), n2 = Math.abs((d[0] - a[0]) * uy - (d[1] - a[1]) * ux);
      if (n1 > tol || n2 > tol) continue;
      const t1 = (c[0] - a[0]) * ux + (c[1] - a[1]) * uy, t2 = (d[0] - a[0]) * ux + (d[1] - a[1]) * uy;
      const s0 = Math.max(0, Math.min(t1, t2)), s1 = Math.min(L, Math.max(t1, t2));
      if (s1 - s0 > tol) out.push([[a[0] + ux * s0, a[1] + uy * s0], [a[0] + ux * s1, a[1] + uy * s1]]);
    }
  }
  return out;
}
const segLen = (ss: readonly [Vec, Vec][]): number => ss.reduce((s, [a, b]) => s + hyp(b[0] - a[0], b[1] - a[1]), 0);

export function repairLandFirst(inp: RepairInput): RepairStats {
  const st: RepairStats = { blockOverlaps: 0, blockSplits: 0, blocksCut: 0, lotsClipped: 0, lotOverlaps: 0, lotsSimplified: 0, uncovered: 0, uncoveredSplit: 0, lotsDropped: 0, blocksDropped: 0, rounds: 0, finalRounds: 0, finalCuts: 0, finalMerges: 0, finalDrops: 0, residual: [] };
  const edgePath = new Map(inp.edges.map((e) => [e.id, e.path as readonly Vec[]]));
  const blockById = new Map(inp.blocks.map((b) => [b.id, b]));
  const edgeW = new Map(inp.edges.map((e) => [e.id, e.widthM]));
  /** INV-06: the lot's boundary comes within FRONTAGE_TOL_M of the carriageway edge of its frontage street. */
  const fronts = (l: Lot, id: string): boolean => { const w = edgeW.get(id), p = edgePath.get(id); return w === undefined || p === undefined || distPathRing(p, (l.area as Polygon).outer) <= w / 2 + FRONTAGE_TOL_M; };
  const dropLots = new Set<Lot>();

  const stage1 = new Set<string>();
  // 1. Blocks: fixed ownership order, each loses what an earlier block holds.
  {
    const order = [...inp.blocks].map((b) => ({ b, a: polygonArea(b.area as Polygon) }))
      .sort((x, y) => (inp.keep.has(x.b.id) ? 0 : 1) - (inp.keep.has(y.b.id) ? 0 : 1) || y.a - x.a || (x.b.id < y.b.id ? -1 : x.b.id > y.b.id ? 1 : 0)).map((x) => x.b);
    const lotsOf = new Map<string, Lot[]>();
    for (const l of inp.lots) (lotsOf.get(l.block) ?? lotsOf.set(l.block, []).get(l.block)!).push(l);
    const grid = new SpatialGrid(100);
    const done: Block[] = [];
    const added: Block[] = [];
    const dropped = new Set<Block>();
    for (const b of order) {
      const bp = b.area as Polygon, bb = boxOf(bp);
      const win: Block[] = [];
      for (const k of grid.query(bb)) { const w = done[Number(k)]!; if (overlap(bp, w.area as Polygon) > REPAIR_OVERLAP_M2) win.push(w); }
      if (win.length > 0) {
        st.blockOverlaps++;
        // Cut exactly; only when rounding leaves a piece meeting a winner (Step 28f4b) cut a little clear of it, the
        // least clearance (of REPAIR_CLEAR_M's ladder) that ends clear: a wider strip is land no lot covers (INV-L3).
        const winP = win.map((w) => w.area as Polygon);
        let ps: Polygon[] = [];
        for (const f of [0, 0.3, 1]) {
          ps = byAreaDesc(differencePieces(bp, f === 0 ? winP : grow(winP, REPAIR_CLEAR_M * f)).filter(simple));
          if (!ps.some((p) => winP.some((w) => overlap(p, w) > REPAIR_OVERLAP_M2))) break;
        }
        const mine = lotsOf.get(b.id) ?? [];
        // Each lot goes to the piece (or winning block) holding most of it.
        const owners: { area: Polygon; blk: Block | null }[] = [...ps.map((p) => ({ area: p, blk: null as Block | null })), ...win.map((w) => ({ area: w.area as Polygon, blk: w }))];
        const pieceLots: Lot[][] = ps.map(() => []);
        for (const l of mine) {
          let best = -1, bestA = 0;
          owners.forEach((o, k) => { const a = overlap(l.area as Polygon, o.area); if (a > bestA + 1e-9) { bestA = a; best = k; } });
          if (best < 0) { if (ps.length > 0) pieceLots[0]!.push(l); else dropLots.add(l); continue; }
          if (best < ps.length) pieceLots[best]!.push(l);
          else { const w = owners[best]!.blk!; l.block = w.id; (lotsOf.get(w.id) ?? lotsOf.set(w.id, []).get(w.id)!).push(l); }
        }
        // The largest piece holding lots keeps the block's id; the other pieces holding lots become blocks.
        const main = pieceLots.findIndex((x) => x.length > 0);
        if (main < 0) { dropped.add(b); continue; }
        b.area = ps[main]!;
        stage1.add(b.id);
        for (const w of win) stage1.add(w.id);
        for (let k = 0; k < ps.length; k++) {
          if (k === main || pieceLots[k]!.length === 0) continue;
          const nb: Block = { id: inp.newBlockId(), layer: b.layer, origin: b.origin, area: ps[k]! };
          for (const l of pieceLots[k]!) l.block = nb.id;
          lotsOf.set(nb.id, pieceLots[k]!);
          added.push(nb);
          stage1.add(nb.id);
          blockById.set(nb.id, nb);
          grid.insert(String(done.length), boxOf(ps[k]!));
          done.push(nb);
          st.blockSplits++;
        }
      }
      grid.insert(String(done.length), boxOf(b.area as Polygon));
      done.push(b);
    }
    for (const b of dropped) { blockById.delete(b.id); st.blocksDropped++; }
    if (dropped.size > 0) { const keepB = inp.blocks.filter((b) => !dropped.has(b)); inp.blocks.length = 0; inp.blocks.push(...keepB); }
    inp.blocks.push(...added);
  }
  for (const l of inp.lots) if (!blockById.has(l.block)) dropLots.add(l);

  // A piece joins a lot when the union is one simple ring that stays inside the block (rounding may not push it out).
  const giveTo = (l: Lot, q: Polygon, bp: Polygon): boolean => {
    const u = union(l.area as Polygon, q);
    if (u.length !== 1 || !simple(u[0]!) || polygonArea(u[0]!) <= polygonArea(l.area as Polygon) || outside(u[0]!, bp) > REPAIR_OVERLAP_M2) return false;
    // Step 31b2: no hair-thin tail on a lot.
    if (hullRatio(u[0]!.outer) < HAIR_HULL_MIN) return false;
    l.area = u[0]!;
    return true;
  };
  // A block whose free land no lot can take becomes its lots' land (FR-32: such land is cut out of the block; the
  // block is its lots' reach); pieces of it that hold lots apart become blocks of their own.
  const cutToLots = (b: Block, mine: readonly Lot[]): boolean => {
    let ps = byAreaDesc(unionValid(mine.map((l) => l.area as Polygon)));
    if (ps.length === 0) return false;
    // Lots stick out of their block by rounding: the cut block must not take that into a neighbour (INV-L2, Step 28f4b).
    ps = byAreaDesc(ps.flatMap((p) => {
      const pb = boxOf(p);
      const nb = inp.blocks.filter((o) => o !== b && boxesMeet(pb, boxOf(o.area as Polygon)) && overlap(p, o.area as Polygon) > REPAIR_OVERLAP_M2).map((o) => o.area as Polygon);
      return nb.length === 0 ? [p] : differencePieces(p, nb).filter(simple);
    }));
    if (ps.length === 0) return false;
    const owner = mine.map((l) => { let best = 0, bestA = -1; ps.forEach((p, k) => { const a = contained(l.area as Polygon, p) ? polygonArea(l.area as Polygon) : overlap(l.area as Polygon, p); if (a > bestA) { bestA = a; best = k; } }); return best; });
    const main = owner.length > 0 ? Math.min(...owner) : 0;
    b.area = ps[main]!;
    for (let k = 0; k < ps.length; k++) {
      if (k === main || !owner.includes(k)) continue;
      const nb: Block = { id: inp.newBlockId(), layer: b.layer, origin: b.origin, area: ps[k]! };
      mine.forEach((l, i) => { if (owner[i] === k) l.block = nb.id; });
      inp.blocks.push(nb);
      blockById.set(nb.id, nb);
      nextDirty.add(nb.id);
      st.blockSplits++;
    }
    st.blocksCut++;
    return true;
  };

  /** 5. Free block land joins the lots along it (returns the pieces placed). */
  const fill = (bp: Polygon, mine: readonly Lot[]): number => {
    let n = 0;
    // A second pass takes thin free land too (a sliver between two lots) when the first leaves the block uncovered
    // beyond what INV-L3 allows (cutToLots cannot help: it closes the sliver, the block stays whole).
    for (const strict of [true, false]) {
    if (!strict && polygonArea(bp) - area(mine.filter((l) => !dropLots.has(l)).map((l) => l.area as Polygon)) <= Math.max(L3_MIN_M2, L3_SHARE * polygonArea(bp))) break;
    const free = differencePieces(scale(bp, 10), mine.map((l) => scale(l.area as Polygon, 10))).map((p) => scale(p, 0.1)).filter((p) => polygonArea(p) >= REPAIR_PIECE_M2 && (!strict || 2 * polygonArea(p) / perimeter(p.outer) >= REPAIR_THIN_M));
    for (const P of free) {
      const pb = boxOf(P);
      const near = mine.filter((l) => !dropLots.has(l) && rectsIntersect(boxOf(l.area as Polygon), { minX: pb.minX - 0.2, minY: pb.minY - 0.2, maxX: pb.maxX + 0.2, maxY: pb.maxY + 0.2 }));
      const nb = near.map((l) => { const ss = sharedSegments(P.outer, l.area as Polygon); return { l, ss, len: segLen(ss) }; }).filter((x) => x.len > 0)
        .sort((x, y) => y.len - x.len || (x.l.id < y.l.id ? -1 : 1));
      if (nb.length === 0) continue;
      const total = nb.reduce((s, x) => s + x.len, 0);
      let placed = false;
      if (nb.length > 1 && nb[0]!.len < 0.9 * total) {
        // Along several lots: each takes the part in front of its own edge (its shared segments pushed across P).
        const bbP = boxOf(P), D = hyp(bbP.maxX - bbP.minX, bbP.maxY - bbP.minY) + 1;
        const ccwP = ringSigned(P.outer) > 0;
        let left: Polygon[] = [P];
        const parts: { l: Lot; q: Polygon }[] = [];
        for (const x of nb) {
          const quads: Polygon[] = x.ss.map(([a, b]) => {
            const dx = b[0] - a[0], dy = b[1] - a[1], L = hyp(dx, dy);
            // Inward normal of P's edge a→b (left of it when P runs counter-clockwise).
            const nx = (ccwP ? -dy : dy) / L * D, ny = (ccwP ? dx : -dx) / L * D;
            return { outer: [a, b, [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]] as Vec[] };
          });
          const reach = union(...quads.map((q) => (ringSigned(q.outer) > 0 ? q : { outer: [...q.outer].reverse() })));
          if (reach.length === 0) continue;
          const got = left.flatMap((p) => intersection(p, reach)).flatMap(pieces);
          if (got.length === 0) continue;
          for (const q of got) parts.push({ l: x.l, q });
          left = left.flatMap((p) => differencePieces(p, got));
        }
        for (const q of left) parts.push({ l: nb[0]!.l, q });
        let ok = 0;
        for (const { l, q } of parts) if (giveTo(l, q, bp)) ok++;
        if (ok > 0) { st.uncoveredSplit++; placed = true; }
      }
      if (!placed) for (const x of nb) if (giveTo(x.l, P, bp)) { placed = true; break; }
      if (placed) { st.uncovered++; n++; }
    }
    }
    return n;
  };

  // Round 1 looks at every block; later rounds only at blocks the previous round changed (an untouched block met
  // every repair threshold, which are stricter than the invariants).
  let dirty: Set<string> | null = null;
  let nextDirty = new Set<string>();
  for (let round = 0; round < REPAIR_ROUNDS; round++) {
    st.rounds = round + 1;
    let changed = 0;
    nextDirty = new Set<string>();
    const byBlock = new Map<string, Lot[]>();
    for (const l of inp.lots) if (!dropLots.has(l)) (byBlock.get(l.block) ?? byBlock.set(l.block, []).get(l.block)!).push(l);
    for (const b of [...inp.blocks]) {
      if (dirty !== null && !dirty.has(b.id)) continue;
      const changed0 = changed;
      const bp = b.area as Polygon;
      const lots = byBlock.get(b.id) ?? [];
      // 2. Lots clipped to their block; 4. non-simple lots keep their largest simple piece.
      for (const l of lots) {
        let p = l.area as Polygon;
        if (outside(p, bp) > REPAIR_OVERLAP_M2) {
          const ps = byAreaDesc(intersection(p, bp).flatMap(pieces));
          if (ps.length === 0) { dropLots.add(l); changed++; continue; }
          p = ps[0]!;
          st.lotsClipped++;
          changed++;
        }
        if (!simple(p)) {
          const ps = pieces(p);
          if (ps.length === 0) { dropLots.add(l); changed++; continue; }
          // The piece that still fronts the lot's street wins over a larger one that does not (Step 32b4: a castle esplanade ring cut in two).
          p = ps.find((q) => fronts({ ...l, area: q } as Lot, l.frontage)) ?? ps[0]!;
          // Step 33i: an esplanade ring cut in two (a main or a lane through it) keeps both halves, each on a street it fronts (fx24: the
          // dropped half left the castle's south side 47% reached, INV-T2).
          if ((l.tags as Record<string, string> | undefined)?.["esplanade"] === "1" && inp.newLotId !== undefined) {
            for (const q of ps) {
              if (q === p || polygonArea(q) < 200) continue;
              const alt = inp.edges.find((e) => fronts({ ...l, area: q } as Lot, e.id));
              if (alt === undefined) continue;
              const nl = { ...l, id: inp.newLotId(), area: q, frontage: alt.id } as Lot;
              inp.lots.push(nl);
              lots.push(nl);
            }
          }
          st.lotsSimplified++;
          changed++;
        }
        l.area = p;
        // A lot that lost its neck to its street (clipped or won by a neighbour) re-fronts the nearest street it
        // still reaches, else gives its land back to the neighbours (Step 28e5c2, INV-06).
        if (!fronts(l, l.frontage)) {
          const alt = inp.edges.find((e) => e.id !== l.frontage && fronts(l, e.id));
          if (alt !== undefined) l.frontage = alt.id; else { dropLots.add(l); }
          changed++;
        }
      }
      // 3. Land two lots claim goes to one of them.
      const live = lots.filter((l) => !dropLots.has(l));
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
        const A = live[i]!, B = live[j]!;
        if (dropLots.has(A) || dropLots.has(B)) continue;
        const pa = A.area as Polygon, pb = B.area as Polygon;
        if (overlap(pa, pb) <= REPAIR_OVERLAP_M2) continue;
        const ov = byAreaDesc(intersection(pa, pb));
        let aWins: boolean;
        const c = ov.length > 0 ? areaCentroid(ov[0]!) : areaCentroid(pa);
        const da = distPath(c, edgePath.get(A.frontage) ?? []), db = distPath(c, edgePath.get(B.frontage) ?? []);
        if (Math.abs(da - db) > REPAIR_FRONT_TIE_M) aWins = da < db;
        else { const aa = polygonArea(pa), ab = polygonArea(pb); aWins = aa !== ab ? aa > ab : A.id < B.id; }
        // On the 0.1 m grid a thin overlap is sometimes not representable as a cut of the loser (the rounded cut is
        // the loser again): then the winner gives it up instead (town s6 l2o/l2p, a 0.1 m wedge along a 55 m edge).
        let done = false;
        for (const [W, Lz] of aWins ? [[A, B], [B, A]] : [[B, A], [A, B]]) {
          const rest = byAreaDesc(differencePieces(Lz!.area as Polygon, [W!.area as Polygon]).filter(simple));
          if (rest.length === 0) { dropLots.add(Lz!); done = true; break; }
          if (overlap(rest[0]!, W!.area as Polygon) > REPAIR_OVERLAP_M2) continue;
          Lz!.area = rest[0]!;
          done = true;
          break;
        }
        if (!done) continue;
        st.lotOverlaps++;
        changed++;
      }
      // 5. Free block land joins the lots along it.
      const mine = live.filter((l) => !dropLots.has(l));
      if (mine.length === 0) { if (changed > changed0) nextDirty.add(b.id); continue; }
      const gap = polygonArea(bp) - area(mine.map((l) => l.area as Polygon));
      if (gap <= REPAIR_GAP_M2) { if (changed > changed0) nextDirty.add(b.id); continue; }
      changed += fill(bp, mine);
      const A = polygonArea(bp), left = A - area(mine.filter((l) => !dropLots.has(l)).map((l) => l.area as Polygon));
      if (left > REPAIR_CUT_SHARE * Math.max(L3_MIN_M2, L3_SHARE * A) && cutToLots(b, mine.filter((l) => !dropLots.has(l)))) changed++;
      if (changed > changed0) nextDirty.add(b.id);
    }
    dirty = nextDirty;
    if (changed === 0) break;
  }

  // Drop lots left empty and blocks left without lots (FR-32: a face holding no lot is no block).
  const prune = (): void => {
    if (dropLots.size > 0) {
      st.lotsDropped += dropLots.size;
      const keepL = inp.lots.filter((l) => !dropLots.has(l));
      inp.lots.length = 0;
      inp.lots.push(...keepL);
      dropLots.clear();
    }
    const holding = new Set(inp.lots.map((l) => l.block));
    const keepB = inp.blocks.filter((b) => holding.has(b.id));
    for (const b of inp.blocks) if (!holding.has(b.id)) blockById.delete(b.id);
    st.blocksDropped += inp.blocks.length - keepB.length;
    inp.blocks.length = 0;
    inp.blocks.push(...keepB);
  };
  prune();

  // Final pass (Step 28k): the validator's own measures over every block and lot (lot pairs across blocks too);
  // each issue is resolved by a rule that escalates when the same issue comes back, so the pass ends at a fixed
  // point with no residual: cut on the 0.1 m grid with the least clearance that leaves the quantized result clear
  // (the strip given back to the winner when that stays clear) → merge → drop the loser. Order: stable ids only.
  const esc = new Map<string, number>();
  const lotsIn = (id: string): Lot[] => inp.lots.filter((l) => l.block === id && !dropLots.has(l));
  const near = (p: Polygon, skip: readonly Lot[]): Lot[] => { const bb = boxOf(p); return inp.lots.filter((o) => !skip.includes(o) && !dropLots.has(o) && boxesMeet(bb, boxOf(o.area as Polygon))); };
  for (let round = 0; round < REPAIR_FINAL_ROUNDS; round++) {
    const issues = audit(inp.blocks, inp.lots);
    if (issues.length === 0) break;
    st.finalRounds = round + 1;
    const busy = new Set<string>();
    for (const is of issues) {
      const ids = is.inv === "L1" ? [is.a.id, is.b.id, is.a.block, is.b.block] : is.inv === "L2lot" ? [is.l.id, is.b.id] : is.inv === "L2blk" ? [is.a.id, is.b.id] : [is.b.id];
      if (ids.some((x) => busy.has(x))) continue;
      const key = `${is.inv}:${ids.join("|")}`;
      // The last round goes straight to the rule that cannot fail.
      const lvl = round === REPAIR_FINAL_ROUNDS - 1 ? 9 : esc.get(key) ?? 0;
      esc.set(key, lvl + 1);
      for (const x of ids) busy.add(x);
      if (is.inv === "L1") {
        // Loser: the lot that loses least by giving way — the larger one (ties: the later id).
        const aa = polygonArea(is.a.area as Polygon), ab = polygonArea(is.b.area as Polygon);
        const [W, Lz] = aa > ab || (aa === ab && is.a.id < is.b.id) ? [is.b, is.a] : [is.a, is.b];
        const same = W.block === Lz.block, bW = blockById.get(W.block)!.area as Polygon;
        if (lvl === 0) {
          const old = Lz.area as Polygon;
          const cut = clearCut(old, W.area as Polygon);
          if (cut === null) { dropLots.add(Lz); st.finalDrops++; continue; }
          if (cut === undefined) continue;
          Lz.area = cut;
          st.finalCuts++;
          // The strip between them goes back to the winner when that stays clear of every other lot and its block.
          const u = union(W.area as Polygon, old);
          if (u.length === 1) {
            const w2 = byAreaDesc(differencePieces(u[0]!, [cut]).filter(simple))[0];
            if (w2 !== undefined && polygonArea(w2) > polygonArea(W.area as Polygon) && overlap(w2, cut) <= REPAIR_OVERLAP_M2 && outside(w2, bW) <= Math.max(REPAIR_OVERLAP_M2, outside(W.area as Polygon, bW))
              && near(w2, [W, Lz]).every((o) => overlap(w2, o.area as Polygon) <= Math.max(REPAIR_OVERLAP_M2, overlap(W.area as Polygon, o.area as Polygon)))) W.area = w2;
          }
          continue;
        }
        if (lvl === 1 && same) {
          // The loser becomes part of the winner (a yard of it) when their union is one simple ring inside the block.
          const u = union(W.area as Polygon, Lz.area as Polygon);
          if (u.length === 1 && simple(u[0]!) && outside(u[0]!, bW) <= L_TOLERANCE_M2 / 2 && near(u[0]!, [W, Lz]).every((o) => overlap(u[0]!, o.area as Polygon) <= L_TOLERANCE_M2 / 2)) {
            W.area = u[0]!; dropLots.add(Lz); st.finalMerges++; continue;
          }
        }
        if (lvl <= 2) {
          // Wider clearance, both lots kept.
          const cut = clearCut(Lz.area as Polygon, W.area as Polygon, 2);
          if (cut !== undefined && cut !== null) { Lz.area = cut; st.finalCuts++; continue; }
        }
        dropLots.add(Lz); st.finalDrops++;
      } else if (is.inv === "L2lot") {
        const l = is.l, bp = is.b.area as Polygon;
        const c = lvl === 0 ? 0 : lvl <= 2 ? REPAIR_FINAL_CLEAR[lvl]! : -1;
        const p = c < 0 ? undefined : clipTo(l.area as Polygon, bp, c);
        if (p !== undefined && p !== null) { l.area = p; st.finalCuts++; }
        else if (p === null || c < 0) { dropLots.add(l); st.finalDrops++; }
      } else if (is.inv === "L2blk") {
        const ka = inp.keep.has(is.a.id) ? 0 : 1, kb = inp.keep.has(is.b.id) ? 0 : 1, aa = polygonArea(is.a.area as Polygon), ab = polygonArea(is.b.area as Polygon);
        const aWins = ka !== kb ? ka < kb : aa !== ab ? aa > ab : is.a.id < is.b.id;
        const [W, Lz] = aWins ? [is.a, is.b] : [is.b, is.a];
        if (lvl <= 1) {
          const cut = clearCut(Lz.area as Polygon, W.area as Polygon, lvl);
          if (cut !== undefined && cut !== null) { Lz.area = cut; st.finalCuts++; continue; }
        }
        // Merge: the loser's lots join the winner, whose block is the union (else the loser and its lots go).
        const u = union(W.area as Polygon, Lz.area as Polygon);
        const mine = lotsIn(Lz.id);
        if (u.length === 1) { W.area = u[0]!; for (const l of mine) l.block = W.id; st.finalMerges++; }
        else { for (const l of mine) dropLots.add(l); st.finalDrops++; }
      } else {
        const b = is.b, mine = lotsIn(b.id);
        if (lvl === 0 && fill(b.area as Polygon, mine) > 0) { st.finalCuts++; continue; }
        if (cutToLots(b, mine)) { st.finalCuts++; continue; }
        // No lot can be cut to: the block's lots go (and with them the block, FR-32).
        for (const l of mine) dropLots.add(l);
        st.finalDrops++;
      }
    }
    prune();
  }
  prune();

  st.residual = check(inp.blocks, inp.lots);
  repairTotals.runs++;
  repairTotals.blockOverlaps += st.blockOverlaps;
  repairTotals.blocksCut += st.blocksCut;
  repairTotals.lotsClipped += st.lotsClipped;
  repairTotals.lotOverlaps += st.lotOverlaps;
  repairTotals.uncovered += st.uncovered;
  repairTotals.lotsSimplified += st.lotsSimplified;
  repairTotals.finalCuts += st.finalCuts;
  repairTotals.finalMerges += st.finalMerges;
  repairTotals.finalDrops += st.finalDrops;
  repairTotals.residual += st.residual.length;
  return st;
}

/**
 * Loser minus winner, cut on the 0.1 m grid with the least clearance (REPAIR_FINAL_CLEAR, from step `from`) whose
 * quantized result is clear of the winner: a cut `c` ≥ 0.1 m clear moves no vertex across (rounding moves a vertex
 * ≤ 0.071 m). Returns the largest simple piece, null when nothing of the loser is left, undefined when no clearance
 * of the ladder works.
 */
function clearCut(loser: Polygon, winner: Polygon, from = 0): Polygon | null | undefined {
  for (let k = from; k < REPAIR_FINAL_CLEAR.length; k++) {
    const c = REPAIR_FINAL_CLEAR[k]!;
    const ps = byAreaDesc(differencePieces(loser, c === 0 ? [winner] : grow([winner], c)).filter(simple));
    if (ps.length === 0) return null;
    if (overlap(ps[0]!, winner) <= REPAIR_OVERLAP_M2) return ps[0]!;
  }
  return undefined;
}

/** A lot clipped to its block, `c` m inside the block's boundary near the lot (c = 0: the plain intersection). */
function clipTo(lot: Polygon, block: Polygon, c: number): Polygon | null | undefined {
  let inner: Polygon[] = [block];
  if (c > 0) {
    const bb = boxOf(lot), m = 2 + c;
    const win = intersection(block, { outer: [[bb.minX - m, bb.minY - m], [bb.maxX + m, bb.minY - m], [bb.maxX + m, bb.maxY + m], [bb.minX - m, bb.maxY + m]] });
    inner = win.flatMap((w) => shrink(w, c));
  }
  const ps = byAreaDesc(inner.flatMap((w) => intersection(lot, w)).flatMap(pieces));
  if (ps.length === 0) return null;
  return outside(ps[0]!, block) <= REPAIR_OVERLAP_M2 ? ps[0]! : undefined;
}

function perimeter(r: readonly Vec[]): number {
  let s = 0;
  for (let i = 0; i < r.length; i++) { const a = r[i]!, b = r[(i + 1) % r.length]!; s += hyp(b[0] - a[0], b[1] - a[1]); }
  return s;
}

function ringSigned(r: readonly Vec[]): number {
  let s = 0;
  for (let i = 0; i < r.length; i++) { const a = r[i]!, b = r[(i + 1) % r.length]!; s += a[0] * b[1] - b[0] * a[1]; }
  return s / 2;
}

type Issue =
  | { inv: "L1"; a: Lot; b: Lot; o: number }
  | { inv: "L2lot"; l: Lot; b: Block; o: number }
  | { inv: "L2blk"; a: Block; b: Block; o: number }
  | { inv: "L3"; b: Block; o: number; none: boolean };

/**
 * INV-L1/L2/L3 at the invariants' tolerances with the validator's measures: lot pairs over every block (INV-L1 is
 * global), lots outside their block, block pairs, uncovered block land. Issues come sorted by kind, then ids.
 */
export function audit(blocks: readonly Block[], lots: readonly Lot[]): Issue[] {
  const out: Issue[] = [];
  const pairs = <T extends { id: string; area: unknown }>(es: readonly T[], f: (a: T, b: T, o: number) => void): void => {
    const sorted = [...es].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
    const boxes = sorted.map((e) => boxOf(e.area as Polygon));
    const grid = new SpatialGrid(100);
    boxes.forEach((b, i) => grid.insert(String(i), b));
    sorted.forEach((e, i) => {
      for (const k of [...grid.query(boxes[i]!)].map(Number).sort((x, y) => x - y)) {
        if (k <= i || !boxesMeet(boxes[i]!, boxes[k]!)) continue;
        const o = overlap(e.area as Polygon, sorted[k]!.area as Polygon);
        if (o > L_TOLERANCE_M2) f(e, sorted[k]!, o);
      }
    });
  };
  pairs(lots, (a, b, o) => out.push({ inv: "L1", a, b, o }));
  pairs(blocks, (a, b, o) => out.push({ inv: "L2blk", a, b, o }));
  const blockById = new Map(blocks.map((b) => [b.id, b]));
  const byBlock = new Map<string, Lot[]>();
  for (const l of [...lots].sort((x, y) => (x.id < y.id ? -1 : 1))) (byBlock.get(l.block) ?? byBlock.set(l.block, []).get(l.block)!).push(l);
  for (const b of [...blocks].sort((x, y) => (x.id < y.id ? -1 : 1))) {
    const bp = b.area as Polygon, mine = byBlock.get(b.id) ?? [];
    if (mine.length === 0) { out.push({ inv: "L3", b, o: polygonArea(bp), none: true }); continue; }
    let covered = 0;
    for (const l of mine) {
      const p = l.area as Polygon;
      const o = outside(p, bp);
      if (o > L_TOLERANCE_M2) out.push({ inv: "L2lot", l, b, o });
      covered += polygonArea(p) - o;
    }
    const A = polygonArea(bp), gap = A - covered;
    if (gap > Math.max(L3_MIN_M2, L3_SHARE * A)) out.push({ inv: "L3", b, o: gap, none: false });
  }
  for (const l of lots) if (!blockById.has(l.block)) out.push({ inv: "L2lot", l, b: { id: l.block, layer: l.layer, origin: l.origin, area: { outer: [] } } as unknown as Block, o: Infinity });
  return out;
}

/** INV-L1/L2/L3 at the invariants' tolerances, as messages (the pass's own end check). */
export function check(blocks: readonly Block[], lots: readonly Lot[]): string[] {
  return audit(blocks, lots).map((is) => is.inv === "L1" ? `INV-L1 lot ${is.a.id} overlaps lot ${is.b.id} by ${is.o.toFixed(2)} m²`
    : is.inv === "L2lot" ? `INV-L2 lot ${is.l.id} lies ${is.o.toFixed(2)} m² outside block ${is.b.id}`
    : is.inv === "L2blk" ? `INV-L2 block ${is.a.id} overlaps block ${is.b.id}`
    : is.none ? `INV-L3 block ${is.b.id} has no lot` : `INV-L3 block ${is.b.id} has ${is.o.toFixed(1)} m² uncovered`);
}
