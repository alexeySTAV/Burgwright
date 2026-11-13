// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Strategy "test.demolisher" (FR-17): TEST-ONLY. Not registered by default; tests register it to
// exercise demolition and protection. Demolishes the first `count` live entities of `kind` from the
// layers below, by sorted id (only protected ones with `protectedOnly`).
import type { LayerStrategy } from "../generate/types.ts";
import type { EntityBase, EntityKind } from "../model/types.ts";
import { ENTITY_KINDS } from "../model/types.ts";

export const testDemolisher: LayerStrategy = {
  id: "test.demolisher",
  version: 1,
  kind: "test",
  params: {
    kind: { type: "enum", values: [...ENTITY_KINDS], optional: true, doc: "Entity kind to demolish (default landmarks)." },
    count: { type: "number", integer: true, min: 0, max: 100000, optional: true, doc: "How many to demolish (default 1)." },
    protectedOnly: { type: "boolean", optional: true, doc: "Target protected entities (must raise StrategyError)." },
  },
  generate(ctx) {
    const p = ctx.layer.params as { kind?: EntityKind; count?: number; protectedOnly?: boolean };
    const kind = p.kind ?? "landmarks";
    const map = ctx.below[kind] as Readonly<Record<string, Readonly<EntityBase>>>;
    const picked: string[] = [];
    const count = p.count ?? 1;
    for (const id of Object.keys(map)) {
      if (picked.length >= count) break;
      const e = map[id]!;
      if (e.demolishedBy !== undefined) continue;
      if ((p.protectedOnly === true) !== (e.protected === true)) continue;
      picked.push(id);
    }
    return { entities: {}, demolish: picked.map((id) => ({ kind, id, reason: "test demolition" })) };
  },
};
