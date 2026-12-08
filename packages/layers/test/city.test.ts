// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 build Step 10: the city preset (P 40 000) × 20 seeds — cathedral and shantytown present.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SEEDS, gen, lotAccuracy } from "./sweep.ts";
import { assertServed, assertTally, newTally } from "./served.ts";
import { assertBridgeTally, assertBridges, newBridgeTally } from "./bridges.ts";
import { CITY_FLOORS, CITY_CORE_MEDIAN_MIN as CORE_MEDIAN_MIN, CITY_OVERALL_MEDIAN_MIN as OVERALL_MEDIAN_MIN, assertShape, median } from "./shape.ts";

const tally = newTally();
const btally = newBridgeTally();
test(`city × ${SEEDS[0]}…${SEEDS[SEEDS.length - 1]}: valid, on target, cathedral + shanty district`, () => {
  const rec = { core: [] as number[], overall: [] as number[] };
  for (const seed of SEEDS) {
    const m = gen("city", seed);
    lotAccuracy(m, "town");
    assertServed(m, `city ${seed}`, tally);
    assertBridges(m, `city ${seed}`, btally);
    try { assertShape(m, rec, CITY_FLOORS); } catch (e) { throw new Error(`${seed}: ${(e as Error).message}`); }
    assert.ok(Object.values(m.landmarks).some((l) => l.type === "cathedral" && l.tags?.["rank"] === "cathedral"), "cathedral");
    assert.ok(Object.values(m.districts).some((d) => d.use === "shanty"), "shanty district");
    assert.ok(Object.values(m.lots).some((l) => l.tags?.["informal"] === "1"), "informal lots");
    // Amendment 22 C3 (28r): a field main without a farm lot is cut back at the outline, so a town with one approach route has one gate.
    assert.ok(Object.keys(m.gates).length >= 1, "gates");
  }
  assert.ok(median(rec.core) >= CORE_MEDIAN_MIN && median(rec.overall) >= OVERALL_MEDIAN_MIN, `median compactness ${median(rec.core).toFixed(2)} / ${median(rec.overall).toFixed(2)}`);
});

test("served streets and bridges: exercised over all city seeds", () => assertTally(tally, "city", false));

test("bridges: demands, spacing and budget over all city seeds", () => assertBridgeTally(btally, "city", false));
