// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// deriveBuildings (FR-19, §8.5; M2 FR-40): a pure function of (settlement seed, lot id, lot geometry,
// use, density, storeys, frontage edge geometry), drawing from the stream [seed, "buildings", lotId].
// Lots with buildings: "stored" return their stored Building entities instead; lots under a landmark
// footprint have none (M2 §6.6). The rules are in rules.ts.
import type { Id, Polygon, ReadonlyModel } from "../model/types.ts";
import { streamFor } from "../rng/rng.ts";
import type { Logger } from "../log.ts";
import { distPointSegment } from "../geom/predicates.ts";
import { deriveFootprints, fitLastResort, fitRectangle, rectLike } from "./rules.ts";
import { polygonsOverlap } from "../geom/predicates.ts";
import { deriveHousehold, HOUSEHOLD_SPEC } from "./households.ts";

/** A household lot's fallback building stands within this distance (m) of its frontage line. */
export const BUILDING_MAX_FRONT_M = 30;

export interface BuildingShape {
  lot: Id;
  footprint: Polygon;
  storeys?: number;
  use?: string;
  /** `pend=1` on a household street range with a passage through it. */
  tags?: Record<string, string>;
  /** Set for stored buildings: the Building entity's id. */
  id?: Id;
}

/** Building footprints of a lot. Unknown or demolished lots have none. Deterministic. */
export function deriveBuildings(model: ReadonlyModel, lotId: Id, opts: { logger?: Logger } = {}): BuildingShape[] {
  void opts;
  if (!Object.hasOwn(model.lots, lotId)) return [];
  const lot = model.lots[lotId]!;
  if (lot.demolishedBy !== undefined) return [];
  if (lot.buildings === "stored") {
    return Object.keys(model.buildings)
      .sort()
      .map((id) => model.buildings[id]!)
      .filter((b) => b.lot === lotId && b.demolishedBy === undefined)
      .map((b) => {
        const s: BuildingShape = { lot: lotId, footprint: structuredClone(b.footprint) as Polygon, id: b.id };
        if (b.storeys !== undefined) s.storeys = b.storeys;
        if (b.use !== undefined) s.use = b.use;
        return s;
      });
  }
  for (const id of Object.keys(model.landmarks)) {
    const m = model.landmarks[id]!;
    if (m.lot === lotId && m.footprint !== undefined && m.demolishedBy === undefined) return [];
  }
  const frontage = Object.hasOwn(model.streetEdges, lot.frontage) ? model.streetEdges[lot.frontage]!.path : [];
  const rng = streamFor(model.seed, "buildings", lotId);
  const input = { area: lot.area as Polygon, use: lot.use, density: lot.density, frontage: frontage as never, ...(Number.isFinite(Number(lot.tags?.["wealth"] ?? NaN)) ? { wealth: Number(lot.tags!["wealth"]) } : {}), ...(lot.storeys !== undefined ? { storeys: lot.storeys } : {}) };
  // A partial model (e.g. a planned-layer stub without blocks or districts) reads as "not core".
  const block = model.blocks !== undefined && Object.hasOwn(model.blocks, lot.block) ? model.blocks[lot.block]! : undefined;
  const dist = block?.district;
  if (dist !== undefined && model.districts !== undefined && Object.hasOwn(model.districts, dist) && model.districts[dist]!.use === "core") Object.assign(input, { core: true });
  const form = lot.tags?.["form"];
  if (form === "perimeter" || form === "villa") {
    Object.assign(input, { form });
    const ly = model.layers?.find((l) => l.id === lot.layer);
    if (ly?.era !== undefined) Object.assign(input, { year: ly.era.to ?? ly.era.from });
    const side = sideStreet(model, lot.area as Polygon, lot.frontage);
    if (side !== null) Object.assign(input, { sideFrontage: side });
  }
  const hh = lot.tags?.["household"];
  if (hh !== undefined && Object.hasOwn(HOUSEHOLD_SPEC, hh) && (lot.use === "residential" || lot.use === "commercial") && (lot.area.holes ?? []).length === 0) {
    const rk = Number(lot.tags!["rank"] ?? 4);
    const fe = Object.hasOwn(model.streetEdges, lot.frontage) ? model.streetEdges[lot.frontage]! : undefined;
    const hin = { ...input, household: hh, rank: Number.isFinite(rk) ? rk : 4, ...(lot.tags?.["back"] !== undefined ? { through: true } : {}), ...(fe?.class === "quay" ? { wharf: true } : {}), ...(lot.tags?.["backcourt"] === "1" ? { backcourt: true } : {}) };
    const cn = lot.tags?.["corner"];
    const side = cn !== undefined && Object.hasOwn(model.streetEdges, cn) ? (model.streetEdges[cn]!.path as never[]) : sideStreet(model, lot.area as Polygon, lot.frontage);
    // The household stream is a separate substream so a fallback to the rules below draws from the untouched stream.
    const fp = deriveHousehold(hin, streamFor(model.seed, "buildings", lotId, "household"), side, cn !== undefined && Object.hasOwn(model.streetEdges, cn) ? model.streetEdges[cn]!.widthM / 2 : 0, fe !== undefined ? fe.widthM / 2 : undefined);
    if (fp !== null) return fp.map((b) => ({ lot: lotId, footprint: b.footprint, storeys: b.storeys, use: b.use, ...(b.tags !== undefined ? { tags: b.tags } : {}) }));
  }
  const fb = deriveFootprints(input, rng).map((b) => ({ lot: lotId, footprint: b.footprint, storeys: b.storeys, use: b.use }));
  // A household lot whose street range did not fit falls back to the generic rules; a footprint of theirs that follows the lot's
  // borders (not a rectangle) is replaced by the largest whole rectangle, or dropped (Step 30j; §6.6 Shape: never clip).
  if (hh !== undefined) {
    const near = (ring: readonly (readonly number[])[]): boolean => {
      const cx = ring.reduce((t, q) => t + q[0]! / ring.length, 0), cy = ring.reduce((t, q) => t + q[1]! / ring.length, 0);
      let df = Infinity;
      for (let k = 1; k < frontage.length; k++) df = Math.min(df, distPointSegment([cx, cy], frontage[k - 1]! as never, frontage[k]! as never));
      return df <= BUILDING_MAX_FRONT_M;
    };
    const good = (b: { footprint: Polygon }): boolean => rectLike(b.footprint.outer) && near(b.footprint.outer);
    if (fb.some((b) => !good(b))) {
      const keep = fb.filter(good);
      const bad = fb.find((b) => !good(b))!;
      const acc = (q: Polygon["outer"]): boolean => rectLike(q) && near(q);
      let r = fitRectangle(lot.area as Polygon, frontage as never);
      if (r === null || !acc(r)) r = fitRectangle(lot.area as Polygon, frontage as never, acc); // the largest rectangle may lie far from the street (Step 30k4)
      if (r !== null && near(r) && rectLike(r) && !keep.some((b) => polygonsOverlap(b.footprint, { outer: r }))) keep.push({ lot: lotId, footprint: { outer: r }, storeys: bad.storeys, use: bad.use });
      // Nothing good and near: the largest whole rectangle of aspect <= 4.9 near the frontage (Step 30j3; a household lot that canHostBuilding admits is never left empty).
      if (keep.length === 0) {
        let lr = fitLastResort(lot.area as Polygon, frontage as never);
        if (lr === null || !acc(lr)) lr = fitLastResort(lot.area as Polygon, frontage as never, acc);
        if (lr !== null && near(lr) && rectLike(lr)) keep.push({ lot: lotId, footprint: { outer: lr }, storeys: bad.storeys, use: bad.use });
      }
      return keep;
    }
  }
  return fb;
}

/** A street edge other than the frontage that runs along one of the lot's edges (a corner lot's second street), or null. */
export function sideStreet(model: ReadonlyModel, area: Polygon, frontageId: Id): never[] | null {
  const r = area.outer;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of r) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const T = 0.5; // side-street distance
  for (const id of Object.keys(model.streetEdges).sort()) {
    if (id === frontageId) continue;
    const path = model.streetEdges[id]!.path;
    if (path.length < 2) continue;
    let px0 = Infinity, py0 = Infinity, px1 = -Infinity, py1 = -Infinity;
    for (const p of path) { px0 = Math.min(px0, p[0]); py0 = Math.min(py0, p[1]); px1 = Math.max(px1, p[0]); py1 = Math.max(py1, p[1]); }
    if (px0 > x1 + T || px1 < x0 - T || py0 > y1 + T || py1 < y0 - T) continue; // box farther than T from the lot's box
    for (let i = 0; i < r.length; i++) {
      const a = r[i]!, b = r[(i + 1) % r.length]!;
      const m: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      let d = Infinity;
      for (let k = 1; k < path.length; k++) d = Math.min(d, distPointSegment(m, path[k - 1]! as never, path[k]! as never));
      if (d <= T) return path as never;
    }
  }
  return null;
}
