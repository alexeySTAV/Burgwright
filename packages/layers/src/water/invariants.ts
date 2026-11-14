// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 water invariants INV-W1…W3 (§7.4), full and scoped (M1 §7.5): scoped runs consider the changed
// water bodies only (terrain is not changed by any M2 operation).
import type { Invariant, ReadonlyModel, Scope, Violation, WaterBody } from "@burgwright/core";
import { bboxOfPolygon, distPolylineRing, pointInPolygon, rectsIntersect } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { intersectionArea } from "../geom2/boolean.ts";
import { joinsOf } from "./read.ts";
import { heightAt, samplePoints, W1_TOLERANCE_M } from "./terrain.ts";

/** INV-W2: how close an end must be to a sea/lake boundary or the frame edge. */
export const W2_TOLERANCE_M = 1.0;
/** INV-W3: overlap area tolerated between bodies not linked by joins. */
export const W3_TOLERANCE_M2 = 0.5;

const live = (m: ReadonlyModel): WaterBody[] =>
  Object.keys(m.water).sort().map((id) => m.water[id] as unknown as WaterBody).filter((w) => w.demolishedBy === undefined);

function targets(m: ReadonlyModel, scope: Scope): WaterBody[] {
  const all = live(m);
  if (scope === "all") return all;
  const ids = new Set(scope.ids);
  return all.filter((w) => ids.has(w.id));
}

const bboxOf = (w: WaterBody): Rect | null => {
  let r: Rect | null = null;
  for (const p of w.area) {
    const b = bboxOfPolygon(p as Polygon);
    if (b === null) continue;
    r = r === null ? b : { minX: Math.min(r.minX, b.minX), minY: Math.min(r.minY, b.minY), maxX: Math.max(r.maxX, b.maxX), maxY: Math.max(r.maxY, b.maxY) };
  }
  return r;
};

export const INVW1: Invariant = {
  id: "INV-W1",
  summary: "Sampled every terrain cellM along a river centreline, terrain height is non-increasing downstream (tolerance 0.1 m).",
  kinds: ["water"],
  check(m, scope) {
    const t = m.terrain;
    if (t === null) return [];
    const out: Violation[] = [];
    for (const w of targets(m, scope)) {
      if (w.type !== "river" || w.centreline === undefined) continue;
      let prev = Infinity;
      for (const p of samplePoints(w.centreline as Vec[], t.cellM)) {
        const h = heightAt(t, p);
        if (h > prev + W1_TOLERANCE_M + 1e-9) {
          out.push({ invariant: "INV-W1", message: `river ${w.id} runs uphill`, entities: [{ kind: "water", id: w.id }] });
          break;
        }
        prev = Math.min(prev, h);
      }
    }
    return out;
  },
};

export const INVW2: Invariant = {
  id: "INV-W2",
  summary: "Each end of a river centreline lies on the frame edge, on the boundary of a sea or lake body, or inside the body named in its joins tag.",
  kinds: ["water"],
  check(m, scope) {
    const f = m.frame;
    const all = live(m);
    const byId = new Map(all.map((w) => [w.id, w]));
    const out: Violation[] = [];
    for (const w of targets(m, scope)) {
      if (w.type !== "river" || w.centreline === undefined || w.centreline.length < 2) continue;
      const cl = w.centreline as Vec[];
      for (const end of [cl[0]!, cl[cl.length - 1]!]) {
        const onFrame = Math.min(Math.abs(end[0] - f.minX), Math.abs(end[0] - f.maxX), Math.abs(end[1] - f.minY), Math.abs(end[1] - f.maxY)) <= 1e-9;
        if (onFrame) continue;
        const onShore = all.some((o) => (o.type === "sea" || o.type === "lake") && o.area.some((p) => distPolylineRing([end, end], (p as Polygon).outer) <= W2_TOLERANCE_M || pointInPolygon(end, p as Polygon)));
        if (onShore) continue;
        const inJoined = joinsOf(w).some((id) => byId.get(id)?.area.some((p) => pointInPolygon(end, p as Polygon)) === true);
        if (inJoined) continue;
        out.push({ invariant: "INV-W2", message: `river ${w.id} ends nowhere (not at the frame edge, a shore, or a joined body)`, entities: [{ kind: "water", id: w.id }] });
      }
    }
    return out;
  },
};

export const INVW3: Invariant = {
  id: "INV-W3",
  summary: "Water bodies overlap (more than 0.5 m²) only where a joins tag links them.",
  kinds: ["water"],
  check(m, scope) {
    const all = live(m);
    const subj = new Set(targets(m, scope).map((w) => w.id));
    const boxes = new Map(all.map((w) => [w.id, bboxOf(w)]));
    const out: Violation[] = [];
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i]!, b = all[j]!;
        if (!subj.has(a.id) && !subj.has(b.id)) continue;
        const ba = boxes.get(a.id), bb = boxes.get(b.id);
        if (ba == null || bb == null || !rectsIntersect(ba, bb)) continue;
        if (joinsOf(a).includes(b.id) || joinsOf(b).includes(a.id)) continue;
        if (intersectionArea(a.area as Polygon[], b.area as Polygon[]) > W3_TOLERANCE_M2) {
          out.push({ invariant: "INV-W3", message: `water ${a.id} overlaps water ${b.id} without a joins tag`, entities: [{ kind: "water", id: a.id }, { kind: "water", id: b.id }] });
        }
      }
    return out;
  },
};

export const WATER_INVARIANTS: readonly Invariant[] = [INVW1, INVW2, INVW3];
