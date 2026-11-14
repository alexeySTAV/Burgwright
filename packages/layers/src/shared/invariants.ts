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

/**
 * Layers whose strategy is an M1 test fixture ("test.*") are exempt: test.hamlet's run-hull blocks do
 * not contain every lot (reported to the orchestrator). ASSUMPTION: fixtures are not held to M2's
 * lot/block invariants.
 */
const exempt = (m: ReadonlyModel): Set<string> => new Set(m.layers.filter((l) => l.strategy.id.startsWith("test.")).map((l) => l.id));

function liveOf(m: ReadonlyModel, kind: "lots" | "blocks"): Ent[] {
  const map = m[kind] as Readonly<Record<string, Lot | Block>>;
  const skip = exempt(m);
  const out: Ent[] = [];
  for (const id of Object.keys(map).sort()) {
    const e = map[id]!;
    if (e.demolishedBy !== undefined || skip.has(e.layer)) continue;
    const bbox = bboxOfPolygon(e.area as Polygon);
    if (bbox !== null) out.push({ id, poly: e.area as Polygon, bbox });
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
      if (!polygonsOverlap(a.poly, b.poly)) continue;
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

export const LOT_INVARIANTS: readonly Invariant[] = [INVL1, INVL2, INVC1];
