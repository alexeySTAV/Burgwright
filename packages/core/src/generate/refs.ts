// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Entity reference fields (§8.4), used by strategy-output validation and INV-01.
import type { EntityKind, Id } from "../model/types.ts";

export interface RefField {
  field: string;
  kind: EntityKind;
  /** "one": a string id; "nullable": id or null; "many": array of ids; "crossing": e.crossing.over. */
  shape: "one" | "nullable" | "many" | "crossing";
}

export const REFS: Readonly<Record<EntityKind, readonly RefField[]>> = {
  water: [],
  districts: [],
  streetNodes: [],
  streetEdges: [
    { field: "from", kind: "streetNodes", shape: "one" },
    { field: "to", kind: "streetNodes", shape: "one" },
    { field: "crossing", kind: "water", shape: "crossing" },
  ],
  blocks: [{ field: "district", kind: "districts", shape: "one" }],
  lots: [
    { field: "block", kind: "blocks", shape: "one" },
    { field: "frontage", kind: "streetEdges", shape: "one" },
  ],
  buildings: [{ field: "lot", kind: "lots", shape: "one" }],
  landmarks: [{ field: "lot", kind: "lots", shape: "nullable" }],
  walls: [],
  gates: [
    { field: "wall", kind: "walls", shape: "one" },
    { field: "street", kind: "streetEdges", shape: "one" },
  ],
  railNodes: [],
  railEdges: [
    { field: "from", kind: "railNodes", shape: "one" },
    { field: "to", kind: "railNodes", shape: "one" },
    { field: "crossing", kind: "water", shape: "crossing" },
  ],
  stations: [{ field: "railNodes", kind: "railNodes", shape: "many" }],
};

/** Every (field, kind, id) reference an entity holds. */
export function referencesOf(kind: EntityKind, e: unknown): { field: string; kind: EntityKind; id: Id }[] {
  const o = e as Record<string, unknown>;
  const out: { field: string; kind: EntityKind; id: Id }[] = [];
  for (const r of REFS[kind]) {
    const v = o[r.field];
    if (v === undefined || v === null) continue;
    if (r.shape === "many" && Array.isArray(v)) {
      for (const id of v) if (typeof id === "string") out.push({ field: r.field, kind: r.kind, id });
    } else if (r.shape === "crossing") {
      const over = (v as Record<string, unknown>)["over"];
      if (typeof over === "string") out.push({ field: "crossing.over", kind: r.kind, id: over });
    } else if (typeof v === "string") out.push({ field: r.field, kind: r.kind, id: v });
  }
  return out;
}
