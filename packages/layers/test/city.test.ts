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

const paths = { onPath: 0, lots: 0 };
/** FR-37: every informal lot fronts a street or a `path` of >= 1.5 m. */
export function shantyPathCheck(m: ReturnType<typeof gen>, tag: string, t: { onPath: number; lots: number }): void {
  for (const [id, l] of Object.entries(m.lots)) {
    if (l.tags?.["informal"] !== "1") continue;
    const e = m.streetEdges[l.frontage];
    assert.ok(e !== undefined, `${tag}: informal lot ${id} has no street or path`);
    t.lots++;
    if (e.class === "path") { assert.ok(e.widthM >= 1.5, `${tag}: shanty path ${l.frontage} is ${e.widthM} m`); t.onPath++; }
  }
}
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
    assert.ok(Object.keys(m.gates).length >= 2, "gates");
    shantyPathCheck(m, `city ${seed}`, paths);
  }
  assert.ok(median(rec.core) >= CORE_MEDIAN_MIN && median(rec.overall) >= OVERALL_MEDIAN_MIN, `median compactness ${median(rec.core).toFixed(2)} / ${median(rec.overall).toFixed(2)}`);
});

test("shanty paths: exercised on city seeds", () => assert.ok(paths.onPath > 0 && paths.lots > paths.onPath, `informal lots on a path: ${paths.onPath} of ${paths.lots}`));

test("served streets and bridges: exercised over all city seeds", () => assertTally(tally, "city", false));

test("bridges: demands, spacing and budget over all city seeds", () => assertBridgeTally(btally, "city", false));
