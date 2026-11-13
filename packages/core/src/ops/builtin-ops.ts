// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// The operations shipped in M1 (§7.1.3), apart from layer.regenerate (ops/regenerate.ts).
import { pointRect } from "../geom/basic.ts";
import { pointInPolygon, pointStrictlyInPolygon } from "../geom/predicates.ts";
import { indexFor } from "../invariants/spatial.ts";
import type { Id, Landmark, LayerId, Lot, Polygon, ReadonlyModel, Vec, WaterBody } from "../model/types.ts";
import type { Refusal } from "./refusal.ts";
import type { Draft, OperationDef } from "./types.ts";

const NAME = { type: "string", minLength: 0, maxLength: 120 } as const;

/** The live lot containing p, in the given layer or below (highest layer first, then lowest id). */
export function lotContaining(draft: Draft, p: Vec, maxLayer: LayerId): Lot | null {
  const order = new Map(draft.model.layers.map((l, i) => [l.id, i]));
  const top = order.get(maxLayer) ?? -1;
  const lots = (draft.queryBox("lots", pointRect(p)) as unknown as readonly Lot[])
    .filter((l) => (order.get(l.layer) ?? Infinity) <= top && pointInPolygon(p, l.area as Polygon))
    .sort((a, b) => order.get(b.layer)! - order.get(a.layer)! || (a.id < b.id ? -1 : 1));
  return lots[0] ?? null;
}

function inWater(model: ReadonlyModel, p: Vec): WaterBody | null {
  const idx = indexFor(model);
  for (const id of idx.query("water", pointRect(p))) {
    const w = model.water[id] as WaterBody | undefined;
    if (w === undefined || w.demolishedBy !== undefined) continue;
    if (w.area.some((poly) => pointStrictlyInPolygon(p, poly))) return w;
  }
  return null;
}

export const settlementRename: OperationDef<{ name: string }> = {
  type: "settlement.rename",
  version: 1,
  summary: "Rename the settlement.",
  params: { name: { type: "string", minLength: 1, maxLength: 120, doc: "New name (1–120 characters)." } },
  targets: [],
  dependents: [],
  edit: "record",
  plan(draft, p) {
    draft.setName(p.name);
  },
};

export const landmarkAdd: OperationDef<{ layer: string; kind: string; name?: string; at: Vec; protected?: boolean }> = {
  type: "landmark.add",
  version: 1,
  summary: "Add a landmark (edit-created) to a layer; refused in water.",
  params: {
    layer: { type: "layerId", doc: "Layer the landmark belongs to." },
    kind: { type: "string", minLength: 1, maxLength: 64, pattern: "^[a-zA-Z][a-zA-Z0-9_.-]*$", doc: "Landmark type, e.g. well, monument, church." },
    name: { ...NAME, optional: true, doc: "Name (0–120 characters; empty or absent means unnamed)." },
    at: { type: "vec", doc: "Position [x, y] in metres, inside the frame." },
    protected: { type: "boolean", optional: true, doc: "Protect it from demolition by later layers." },
  },
  targets: [],
  dependents: ["lots", "water"],
  edit: "record",
  check(model, p) {
    const w = inWater(model, p.at);
    return w === null ? [] : [{ code: "op-specific", param: "at", entity: { kind: "water", id: w.id }, message: `cannot place a landmark in water ${w.id}` }];
  },
  plan(draft, p, ctx) {
    const lot = lotContaining(draft, p.at, p.layer);
    const lm: Landmark = { id: ctx.ids.next("landmarks"), layer: p.layer, origin: "edit", type: p.kind, at: [p.at[0], p.at[1]], lot: lot?.id ?? null };
    if (p.name !== undefined && p.name !== "") lm.name = p.name;
    if (p.protected === true) lm.protected = true;
    draft.create("landmarks", lm);
  },
};

export const landmarkRename: OperationDef<{ id: Id; name: string }> = {
  type: "landmark.rename",
  version: 1,
  summary: "Rename a landmark; an empty name removes it.",
  params: { id: { type: "id", kind: "landmarks", doc: "Landmark id." }, name: { ...NAME, doc: "New name (0–120 characters)." } },
  targets: [{ param: "id", kind: "landmarks" }],
  dependents: [],
  edit: "record",
  plan(draft, p) {
    draft.update("landmarks", p.id, { name: p.name === "" ? undefined : p.name });
  },
};

export const landmarkMove: OperationDef<{ id: Id; to: Vec }> = {
  type: "landmark.move",
  version: 1,
  summary: "Move a landmark; its lot reference follows the lot containing the new position (flagged).",
  params: { id: { type: "id", kind: "landmarks", doc: "Landmark id." }, to: { type: "vec", doc: "New position [x, y], inside the frame." } },
  targets: [{ param: "id", kind: "landmarks" }],
  dependents: ["lots", "water"],
  edit: "record",
  plan(draft, p) {
    const lm = draft.get("landmarks", p.id)!;
    const dx = p.to[0] - lm.at[0];
    const dy = p.to[1] - lm.at[1];
    const lot = lotContaining(draft, p.to, lm.layer);
    const patch: Partial<Landmark> = { at: [p.to[0], p.to[1]], lot: lot?.id ?? null };
    if (lm.footprint !== undefined) {
      const shift = (r: readonly (readonly number[])[]): Vec[] => r.map((v) => [v[0]! + dx, v[1]! + dy]);
      const fp: Polygon = { outer: shift(lm.footprint.outer) };
      if (lm.footprint.holes !== undefined) fp.holes = lm.footprint.holes.map(shift);
      patch.footprint = fp;
    }
    draft.update("landmarks", p.id, patch);
    const now = lot?.id ?? null;
    if (now !== lm.lot) {
      draft.flag({
        kind: "side-effect", change: "updated", entity: { kind: "landmarks", id: p.id },
        message: `landmark ${p.id} lot reference changed from ${lm.lot ?? "none"} to ${now ?? "none"}`,
      });
    }
  },
};

export const landmarkRemove: OperationDef<{ id: Id }> = {
  type: "landmark.remove",
  version: 1,
  summary: "Remove a landmark; refused if it is protected.",
  params: { id: { type: "id", kind: "landmarks", doc: "Landmark id." } },
  targets: [{ param: "id", kind: "landmarks" }],
  dependents: [],
  edit: "record",
  check(model, p) {
    const lm = model.landmarks[p.id];
    return lm?.protected === true
      ? [{ code: "protected", param: "id", entity: { kind: "landmarks", id: p.id }, message: `landmark ${p.id} is protected; unprotect it first (landmark.setProtected)` } as Refusal]
      : [];
  },
  plan(draft, p) {
    draft.delete("landmarks", p.id);
  },
};

export const landmarkSetProtected: OperationDef<{ id: Id; protected: boolean }> = {
  type: "landmark.setProtected",
  version: 1,
  summary: "Protect or unprotect a landmark.",
  params: { id: { type: "id", kind: "landmarks", doc: "Landmark id." }, protected: { type: "boolean", doc: "true to protect." } },
  targets: [{ param: "id", kind: "landmarks" }],
  dependents: [],
  edit: "record",
  plan(draft, p) {
    draft.update("landmarks", p.id, { protected: p.protected ? true : undefined });
  },
};

export const streetRename: OperationDef<{ id: Id; name: string }> = {
  type: "street.rename",
  version: 1,
  summary: "Rename one street edge; an empty name removes it (named multi-edge streets arrive in M2).",
  params: { id: { type: "id", kind: "streetEdges", doc: "Street edge id." }, name: { ...NAME, doc: "New name (0–120 characters)." } },
  targets: [{ param: "id", kind: "streetEdges" }],
  dependents: [],
  edit: "record",
  plan(draft, p) {
    draft.update("streetEdges", p.id, { name: p.name === "" ? undefined : p.name });
  },
};

import { layerRegenerate, layerSetLocked } from "./regenerate.ts";

export const BUILTIN_OPERATIONS: readonly OperationDef<any>[] = [
  layerRegenerate, layerSetLocked, settlementRename, landmarkAdd, landmarkRename, landmarkMove, landmarkRemove, landmarkSetProtected, streetRename,
];
