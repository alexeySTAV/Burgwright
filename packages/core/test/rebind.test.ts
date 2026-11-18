// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Per-kind rebinding tolerance (amendment 3 C3): for every entity kind, an entity that drifted just
// inside its kind's tolerance is rebound, just outside it is not.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ENTITY_KINDS } from "@burgwright/core";
import type { EntityKind, Settlement } from "@burgwright/core";
import { EntityIndex } from "../src/invariants/spatial.ts";
import { locatorOf } from "../src/ops/locator.ts";
import { rebind, REBIND_TOLERANCE_M } from "../src/ops/rebind.ts";
import type { AnyEntity } from "../src/model/types.ts";
import { minimalModel } from "./fixtures/minimal.ts";

const shift = (v: unknown, dx: number): unknown =>
  Array.isArray(v) && v.length === 2 && typeof v[0] === "number" ? [Math.round(((v[0] as number) + dx) * 10) / 10, v[1]]
    : Array.isArray(v) ? v.map((x) => shift(x, dx))
    : v !== null && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shift(x, dx)]))
    : v;

function moved(kind: EntityKind, id: string, dx: number): Settlement {
  const m = minimalModel();
  const e = (m[kind] as unknown as Record<string, Record<string, unknown>>)[id]!;
  for (const f of ["at", "path", "area", "centreline", "footprint"]) if (e[f] !== undefined) e[f] = shift(e[f], dx);
  return m;
}

test("REBIND_TOLERANCE_M has the tuned (M2 step 14a) value for every kind", () => {
  assert.deepEqual(Object.keys(REBIND_TOLERANCE_M).sort(), [...ENTITY_KINDS].sort());
  assert.deepEqual({ ...REBIND_TOLERANCE_M }, {
    lots: 3, buildings: 3, streetNodes: 6, streetEdges: 6, blocks: 12, districts: 24, landmarks: 12,
    walls: 20, gates: 6, water: 30, railNodes: 15, railEdges: 15, stations: 15,
  });
});

test("rebinding per kind: just inside the tolerance rebinds, just outside is lost", () => {
  for (const kind of ENTITY_KINDS) {
    const base = minimalModel();
    const id = Object.keys(base[kind]).sort()[0]!;
    const loc = locatorOf(kind, (base[kind] as Record<string, AnyEntity>)[id]!);
    const t = REBIND_TOLERANCE_M[kind];
    const near = moved(kind, id, t - 0.5);
    assert.equal(rebind(near, new EntityIndex(near), loc), id, `${kind}: ${t - 0.5} m drift rebinds`);
    const far = moved(kind, id, t + 0.5);
    assert.equal(rebind(far, new EntityIndex(far), loc), null, `${kind}: ${t + 0.5} m drift is lost`);
  }
});
