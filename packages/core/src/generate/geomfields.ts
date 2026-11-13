// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Which entity fields hold coordinates, for quantization (FR-07) and bounding boxes.
import { qPolygon, qPolyline, qVec } from "../geom/quantize.ts";
import { bboxOfPoints, rectUnion } from "../geom/basic.ts";
import type { Polygon, Rect, Vec } from "../geom/types.ts";
import type { AnyEntity } from "../model/types.ts";

type Loose = Record<string, unknown>;

/** Quantizes every coordinate field of an entity in place and returns it. */
export function quantizeEntity<E extends AnyEntity>(e: E): E {
  const o = e as unknown as Loose;
  if (Array.isArray(o["at"])) o["at"] = qVec(o["at"] as number[]);
  for (const k of ["path", "centreline"]) if (Array.isArray(o[k])) o[k] = qPolyline(o[k] as number[][]);
  if (isPoly(o["footprint"])) o["footprint"] = qPolygon(o["footprint"] as Polygon);
  const area = o["area"];
  if (Array.isArray(area)) o["area"] = area.map((p) => (isPoly(p) ? qPolygon(p as Polygon) : p));
  else if (isPoly(area)) o["area"] = qPolygon(area as Polygon);
  return e;
}

/** Quantizes the coordinate fields named in a patch (Draft.update). */
export function quantizePatch(patch: Loose): Loose {
  return quantizeEntity({ ...patch } as unknown as AnyEntity) as unknown as Loose;
}

const isPoly = (x: unknown): boolean => typeof x === "object" && x !== null && Array.isArray((x as Loose)["outer"]);

/** All points of an entity's geometry (outer rings only for polygons). */
export function entityPoints(e: unknown): Vec[] {
  const pts: Vec[] = [];
  if (typeof e !== "object" || e === null) return pts;
  const o = e as Loose;
  if (Array.isArray(o["at"])) pts.push(o["at"] as Vec);
  for (const k of ["path", "centreline"]) if (Array.isArray(o[k])) pts.push(...(o[k] as Vec[]));
  if (isPoly(o["footprint"])) pts.push(...(o["footprint"] as Polygon).outer);
  const area = o["area"];
  if (Array.isArray(area)) for (const p of area) if (isPoly(p)) pts.push(...(p as Polygon).outer);
  if (isPoly(area)) pts.push(...(area as Polygon).outer);
  return pts;
}

export function entityBBox(e: unknown): Rect | null {
  return bboxOfPoints(entityPoints(e));
}

export function bboxOfEntities(es: Iterable<unknown>): Rect | null {
  let r: Rect | null = null;
  for (const e of es) r = rectUnion(r, entityBBox(e));
  return r;
}
