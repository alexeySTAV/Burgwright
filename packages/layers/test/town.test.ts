// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 build Step 10: organic.streets preset sweeps × 20 seeds with per-preset kind assertions.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Settlement } from "@burgwright/core";
import { SEEDS, gen, lotAccuracy } from "./sweep.ts";
import { assertServed, assertTally, newTally } from "./served.ts";
import { assertBridgeTally, assertBridges, newBridgeTally } from "./bridges.ts";
import { TOWN_CORE_MEDIAN_MIN as CORE_MEDIAN_MIN, TOWN_OVERALL_MEDIAN_MIN as OVERALL_MEDIAN_MIN, assertShape, median } from "./shape.ts";

const edges = (m: Settlement) => Object.values(m.streetEdges);
const common = (m: Settlement, rec: { core: number[]; overall: number[] }): void => {
  assert.ok(Object.keys(m.lots).length > 100 && Object.keys(m.blocks).length > 10 && Object.keys(m.districts).length > 0, "kinds exercised");
  assert.ok(Object.values(m.landmarks).some((l) => l.type === "market"), "market");
  assert.ok(Object.values(m.landmarks).some((l) => l.type === "church" || l.type === "cathedral"), "temple");
  lotAccuracy(m, "town");
  assertShape(m, rec);
};

export const TOWN_CHECKS: [string, (m: Settlement) => void][] = [
  ["town", (m) => assert.equal(Object.keys(m.walls).length, 0, "unwalled by default")],
  ["walled-town", (m) => {
    assert.ok(Object.values(m.walls).some((w) => w.tags?.["role"] === "town"), "town wall");
    assert.ok(Object.keys(m.gates).length >= 2, `gates ${Object.keys(m.gates).length}`);
    assert.ok(Object.values(m.walls).some((w) => w.tags?.["role"] === "citadel" && w.closed) && Object.values(m.landmarks).some((l) => l.type === "castle"), "citadel");
  }],
  ["river-town", (m) => assert.ok(edges(m).some((e) => e.crossing?.type === "bridge"), "≥ 1 bridge")],
  ["confluence-town", (m) => {
    assert.equal(Object.values(m.water).filter((w) => w.type === "river").length, 2);
    assert.ok(edges(m).filter((e) => e.crossing !== undefined).length >= 2, "≥ 2 crossings");
  }],
  ["port-town", (m) => {
    const quays = new Set(edges(m).filter((e) => e.class === "quay").map((e) => e.id));
    assert.ok(quays.size >= 1, "quay edges");
    assert.ok(Object.values(m.lots).some((l) => quays.has(l.frontage)), "lots fronting a quay");
    assert.ok(Object.values(m.water).some((w) => w.type === "basin"), "harbour basin");
  }],
];

const tally = newTally();
const btally = newBridgeTally();
for (const [preset, check] of TOWN_CHECKS) {
  test(`${preset} × ${SEEDS[0]}…${SEEDS[SEEDS.length - 1]}: valid, on target, kinds present`, () => {
    const rec = { core: [] as number[], overall: [] as number[] };
    for (const seed of SEEDS) {
      const m = gen(preset, seed);
      common(m, rec);
      assertServed(m, `${preset} ${seed}`, tally);
      assertBridges(m, `${preset} ${seed}`, btally);
      check(m);
    }
    assert.ok(median(rec.core) >= CORE_MEDIAN_MIN, `median core compactness ${median(rec.core).toFixed(2)}`);
    assert.ok(median(rec.overall) >= OVERALL_MEDIAN_MIN, `median overall compactness ${median(rec.overall).toFixed(2)}`);
  });
}


test("served streets and bridges: exercised over all town presets and seeds", () => assertTally(tally, "town presets", false));

test("bridges: demands, spacing and budget over all town presets and seeds", () => assertBridgeTally(btally, "town presets"));
