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
import { deriveFootprints } from "./rules.ts";

export interface BuildingShape {
  lot: Id;
  footprint: Polygon;
  storeys?: number;
  use?: string;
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
  return deriveFootprints(input, rng).map((b) => ({ lot: lotId, footprint: b.footprint, storeys: b.storeys, use: b.use }));
}
