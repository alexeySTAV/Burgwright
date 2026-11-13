// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Locators and representative points (§8.6).
import { areaCentroid, polylineMidpoint } from "../geom/basic.ts";
import { qVec } from "../geom/quantize.ts";
import type { Polygon, Vec } from "../geom/types.ts";
import type { AnyEntity, EntityKind, Locator } from "../model/types.ts";

/**
 * A point entity's own position, a polyline's midpoint by length, or a polygon's area centroid
 * (vertex mean when degenerate). Water uses its centreline if it has one, else its first polygon.
 */
export function representativePoint(e: AnyEntity | { readonly [k: string]: unknown }): Vec {
  const o = e as Record<string, unknown>;
  if (Array.isArray(o["at"])) return o["at"] as Vec;
  if (Array.isArray(o["path"])) return polylineMidpoint(o["path"] as Vec[]);
  if (Array.isArray(o["centreline"])) return polylineMidpoint(o["centreline"] as Vec[]);
  const area = o["area"];
  if (Array.isArray(area) && area.length > 0) return areaCentroid(area[0] as Polygon);
  if (area !== undefined && !Array.isArray(area)) return areaCentroid(area as Polygon);
  if (o["footprint"] !== undefined) return areaCentroid(o["footprint"] as Polygon);
  return [0, 0];
}

const CLASS_KINDS = new Set<EntityKind>(["streetEdges", "railEdges"]);

export function locatorOf(kind: EntityKind, e: AnyEntity): Locator {
  const loc: Locator = { kind, layer: e.layer, at: qVec(representativePoint(e)) };
  if (e.name !== undefined && e.name !== "") loc.name = e.name;
  const cls = (e as unknown as Record<string, unknown>)["class"];
  if (CLASS_KINDS.has(kind) && typeof cls === "string") loc.class = cls;
  return loc;
}
