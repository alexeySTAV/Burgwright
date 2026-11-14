// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 lot/block invariants INV-L1, INV-L2 (§7.4), full and scoped (M1 §7.5: changed ids plus every lot
// or block within the scope bbox).
import type { Block, Invariant, Lot, ReadonlyModel, Scope, Violation } from "@burgwright/core";
import { SpatialGrid, bboxOfPolygon, polygonArea, polygonsOverlap, rectsIntersect } from "@burgwright/core/geom";
import type { Polygon, Rect } from "@burgwright/core/geom";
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

export const LOT_INVARIANTS: readonly Invariant[] = [INVL1, INVL2];
