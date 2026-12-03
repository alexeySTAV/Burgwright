// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 lot/block invariants INV-L1, INV-L2 (§7.4), full and scoped (M1 §7.5: changed ids plus every lot
// or block within the scope bbox).
import type { Block, Invariant, Lot, ReadonlyModel, Scope, Violation } from "@burgwright/core";
import { SpatialGrid, bboxOfPoints, bboxOfPolygon, distPointSegment, polygonArea, polygonsOverlap, rectsIntersect, segmentsIntersect } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { segIntersect } from "../geom2/util.ts";
import { contained, intersectionArea } from "../geom2/boolean.ts";

/** Overlap tolerated between lots, between blocks, and of a lot outside its block (m²). */
export const L_TOLERANCE_M2 = 0.5;

type Ent = { id: string; poly: Polygon; bbox: Rect };

function liveOf(m: ReadonlyModel, kind: "lots" | "blocks"): Ent[] {
  const map = m[kind] as Readonly<Record<string, Lot | Block>>;
  const out: Ent[] = [];
  for (const id of Object.keys(map).sort()) {
    const e = map[id]!;
    if (e.demolishedBy !== undefined) continue;
    // A plain copy (same numbers): the pairwise tests below read each vertex many times, and the
    // model is a read-only Proxy view (Step 14, speed only).
    const a = e.area as Polygon;
    const poly: Polygon = a.holes !== undefined ? { outer: a.outer.map((v): Vec => [v[0], v[1]]), holes: a.holes.map((h) => h.map((v): Vec => [v[0], v[1]])) } : { outer: a.outer.map((v): Vec => [v[0], v[1]]) };
    const bbox = bboxOfPolygon(poly);
    if (bbox !== null) out.push({ id, poly, bbox });
  }
  return out;
}

function subjectIds(all: Ent[], scope: Scope): Set<string> | null {
  if (scope === "all") return null;
  const s = new Set(scope.ids);
  if (scope.bbox !== null) for (const e of all) if (rectsIntersect(e.bbox, scope.bbox)) s.add(e.id);
  return s;
}

function overlaps(all: Ent[], subj: Set<string> | null, inv: string, kind: "lots" | "blocks"): Violation[] {
  const grid = new SpatialGrid(100);
  all.forEach((e, i) => grid.insert(String(i).padStart(7, "0"), e.bbox));
  const out: Violation[] = [];
  all.forEach((a, i) => {
    if (subj !== null && !subj.has(a.id)) return;
    for (const k of grid.query(a.bbox)) {
      const j = Number(k);
      const b = all[j]!;
      if (j === i || (j < i && (subj === null || subj.has(b.id)))) continue;
      if (!rectsIntersect(a.bbox, b.bbox) || !polygonsOverlap(a.poly, b.poly)) continue;
      if (intersectionArea(a.poly, b.poly) > L_TOLERANCE_M2) {
        const [x, y] = a.id < b.id ? [a, b] : [b, a];
        out.push({ invariant: inv, message: `${kind === "lots" ? "lot" : "block"} ${x.id} overlaps ${kind === "lots" ? "lot" : "block"} ${y.id}`, entities: [{ kind, id: x.id }, { kind, id: y.id }] });
      }
    }
  });
  return out;
}

export const INVL1: Invariant = {
  id: "INV-L1",
  summary: "Non-demolished lots do not overlap: pairwise intersection area ≤ 0.5 m².",
  kinds: ["lots"],
  check(m, scope) {
    const all = liveOf(m, "lots");
    return overlaps(all, subjectIds(all, scope), "INV-L1", "lots");
  },
};

export const INVL2: Invariant = {
  id: "INV-L2",
  summary: "Each lot lies inside its block (area outside ≤ 0.5 m²), and blocks do not overlap.",
  kinds: ["lots", "blocks"],
  check(m, scope) {
    const out: Violation[] = [];
    const lots = liveOf(m, "lots");
    const subjL = subjectIds(lots, scope);
    for (const l of lots) {
      if (subjL !== null && !subjL.has(l.id)) continue;
      const lot = m.lots[l.id]!;
      if (!Object.hasOwn(m.blocks, lot.block)) continue; // INV-01 reports it
      const b = m.blocks[lot.block]!;
      if (contained(l.poly, b.area as Polygon)) continue;
      const outside = polygonArea(l.poly) - intersectionArea(l.poly, b.area as Polygon);
      if (outside > L_TOLERANCE_M2) out.push({ invariant: "INV-L2", message: `lot ${l.id} lies outside its block ${lot.block}`, entities: [{ kind: "blocks", id: lot.block }, { kind: "lots", id: l.id }] });
    }
    const blocks = liveOf(m, "blocks");
    out.push(...overlaps(blocks, subjectIds(blocks, scope), "INV-L2", "blocks"));
    return out;
  },
};

/** INV-L3 tolerance (§7.4, amendment 12): uncovered block land ≤ max(5 m², 1% of the block area). */
export const L3_MIN_M2 = 5;
export const L3_SHARE = 0.01;
/** Strategies whose layers' blocks INV-L3 checks: the M2 organic and village strategies. Planned layers
 *  (M3a) join when their lots cover their blocks (M3a amendment 3); until then their blocks are skipped. */
export const L3_STRATEGIES: ReadonlySet<string> = new Set(["organic.streets", "organic.wards", "village.forms"]);

/**
 * INV-L3 (§7.4): each non-demolished block is covered by its lots that are non-demolished or were
 * demolished by another layer. Covered area is the sum of those lots' areas inside the block: INV-L1
 * keeps live lots disjoint (≤ 0.5 m² pairwise), so a sum stands in for the union without a clipper call.
 * Scoped: the scope's blocks, the blocks of the scope's lots, and blocks within the scope bbox.
 */
export const INVL3: Invariant = makeL3(L3_STRATEGIES);

/** Strategies of INV-L3's planned-block scope (M3a Step 24a): not registered in the generation suite until Step 24b. */
export const L3_PLANNED_STRATEGIES: ReadonlySet<string> = new Set(["planned.extension"]);
/** INV-L3 over planned blocks only (§6.4 block shape, §6.5; M3a Step 24a probe check). */
export const INVL3_PLANNED: Invariant = makeL3(L3_PLANNED_STRATEGIES);

function makeL3(strategies: ReadonlySet<string>): Invariant { return {
  id: "INV-L3",
  summary: "Each non-demolished block is covered by its lots (uncovered ≤ max(5 m², 1% of the block)); a block with no lot is a violation.",
  kinds: ["lots", "blocks"],
  check(m, scope) {
    const blocks = liveOf(m, "blocks");
    const subj = subjectIds(blocks, scope);
    if (subj !== null && scope !== "all") {
      for (const id of scope.ids) if (Object.hasOwn(m.lots, id)) subj.add(m.lots[id]!.block);
      if (scope.bbox !== null) for (const id of Object.keys(m.lots)) {
        const l = m.lots[id]!;
        const bb = bboxOfPolygon(l.area as Polygon);
        if (bb !== null && rectsIntersect(bb, scope.bbox)) subj.add(l.block);
      }
    }
    const byBlock = new Map<string, ReadonlyModel["lots"][string][]>();
    for (const id of Object.keys(m.lots).sort()) {
      const l = m.lots[id]!;
      if (subj !== null && !subj.has(l.block)) continue;
      (byBlock.get(l.block) ?? byBlock.set(l.block, []).get(l.block)!).push(l);
    }
    const out: Violation[] = [];
    const checked = new Set(m.layers.filter((L) => strategies.has(L.strategy.id)).map((L) => L.id));
    for (const b of blocks) {
      if (subj !== null && !subj.has(b.id)) continue;
      const layer = m.blocks[b.id]!.layer;
      if (!checked.has(layer)) continue;
      const mine = (byBlock.get(b.id) ?? []).filter((l) => l.demolishedBy === undefined || l.demolishedBy !== layer);
      if (mine.length === 0) {
        out.push({ invariant: "INV-L3", message: `block ${b.id} has no lot`, entities: [{ kind: "blocks", id: b.id }] });
        continue;
      }
      const A = polygonArea(b.poly);
      let covered = 0;
      for (const l of mine) {
        const p = l.area as Polygon;
        covered += contained(p, b.poly) ? polygonArea(p) : intersectionArea(p, b.poly);
      }
      const gap = A - covered;
      if (gap > Math.max(L3_MIN_M2, L3_SHARE * A)) out.push({ invariant: "INV-L3", message: `block ${b.id} is not covered by its lots (${gap.toFixed(1)} of ${A.toFixed(0)} m² uncovered)`, entities: [{ kind: "blocks", id: b.id }] });
    }
    return out;
  },
}; }

/** INV-C1 tolerances (§7.4). */
export const C1_GATE_ON_M = 0.5;
export const C1_CROSS_NEAR_GATE_M = 2;

export const INVC1: Invariant = {
  id: "INV-C1",
  summary: "A gate lies within 0.5 m of its wall's path and of its street edge; every street edge crossing a wall path crosses within 2 m of a gate on that wall.",
  kinds: ["walls", "gates", "streetEdges", "streetNodes"],
  check(m, scope) {
    if (scope !== "all" && !scope.ids.some((id) => /\.(wl|g|se|sn)[0-9a-z]+$/.test(id))) return [];
    const out: Violation[] = [];
    const walls = Object.keys(m.walls).sort().map((id) => m.walls[id]!).filter((w) => w.demolishedBy === undefined);
    const gates = Object.keys(m.gates).sort().map((id) => m.gates[id]!).filter((g) => g.demolishedBy === undefined);
    const edges = Object.keys(m.streetEdges).sort().map((id) => m.streetEdges[id]!).filter((e) => e.demolishedBy === undefined);
    const grid = new SpatialGrid(100);
    edges.forEach((e, i) => grid.insert(String(i).padStart(7, "0"), bboxOfPoints(e.path as Vec[])!));
    for (const g of gates) {
      const w = m.walls[g.wall];
      if (w === undefined) continue; // INV-01
      const wp = wallPath(w.path as Vec[], w.closed);
      if (distToPolyline(g.at as Vec, wp) > C1_GATE_ON_M) out.push({ invariant: "INV-C1", message: `gate ${g.id} is not on its wall ${g.wall}`, entities: [{ kind: "gates", id: g.id }] });
      if (g.street !== undefined && Object.hasOwn(m.streetEdges, g.street) && distToPolyline(g.at as Vec, m.streetEdges[g.street]!.path as Vec[]) > C1_GATE_ON_M) {
        out.push({ invariant: "INV-C1", message: `gate ${g.id} is not on its street ${g.street}`, entities: [{ kind: "gates", id: g.id }] });
      }
    }
    for (const w of walls) {
      const wp = wallPath(w.path as Vec[], w.closed);
      const mine = gates.filter((g) => g.wall === w.id).map((g) => g.at as Vec);
      for (const k of grid.query(bboxOfPoints(wp)!)) {
        const e = edges[Number(k)]!;
        const pts = crossings(e.path as Vec[], wp);
        if (pts.some((p) => !mine.some((gt) => Math.sqrt((gt[0] - p[0]) ** 2 + (gt[1] - p[1]) ** 2) <= C1_CROSS_NEAR_GATE_M))) {
          out.push({ invariant: "INV-C1", message: `street edge ${e.id} crosses wall ${w.id} away from its gates`, entities: [{ kind: "streetEdges", id: e.id }, { kind: "walls", id: w.id }] });
        }
      }
    }
    return out;
  },
};

const wallPath = (p: Vec[], closed: boolean): Vec[] => (closed ? [...p, p[0]!] : p);

function distToPolyline(p: Vec, pl: readonly Vec[]): number {
  let best = Infinity;
  for (let i = 1; i < pl.length; i++) best = Math.min(best, distPointSegment(p, pl[i - 1]!, pl[i]!));
  return best;
}

/** Points where polyline a meets polyline b (proper crossings and touches). */
function crossings(a: readonly Vec[], b: readonly Vec[]): Vec[] {
  const out: Vec[] = [];
  for (let i = 1; i < a.length; i++) for (let k = 1; k < b.length; k++) {
    const p = a[i - 1]!, q = a[i]!, r = b[k - 1]!, s = b[k]!;
    if (Math.max(p[0], q[0]) < Math.min(r[0], s[0]) || Math.min(p[0], q[0]) > Math.max(r[0], s[0]) || Math.max(p[1], q[1]) < Math.min(r[1], s[1]) || Math.min(p[1], q[1]) > Math.max(r[1], s[1])) continue;
    if (!segmentsIntersect(p, q, r, s)) continue;
    const h = segIntersect(p, q, r, s);
    out.push(h !== null ? h.pt : distPointSegment(p, r, s) < distPointSegment(q, r, s) ? p : q);
  }
  return out;
}

export const LOT_INVARIANTS: readonly Invariant[] = [INVL1, INVL2, INVL3, INVC1];
