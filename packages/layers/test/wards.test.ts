// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 build Step 12: organic.wards presets × 20 seeds — valid, on target, ward kinds and shape.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SEEDS, gen, lotAccuracy } from "./sweep.ts";
import { CORE_MEDIAN_MIN, OVERALL_MEDIAN_MIN, assertShape, median } from "./shape.ts";

for (const preset of ["ward-town", "ward-city"]) {
  test(`${preset} × ${SEEDS[0]}…${SEEDS[SEEDS.length - 1]}: valid, on target, wards and their streets present`, () => {
    const rec = { core: [] as number[], overall: [] as number[] };
    for (const seed of SEEDS) {
      const m = gen(preset, seed);
      lotAccuracy(m, "town");
      const edges = Object.values(m.streetEdges);
      assert.ok(Object.keys(m.blocks).length > 20 && Object.keys(m.districts).length > 0, "kinds exercised");
      assert.ok(edges.filter((e) => e.class === "lane").length > 10, "ward edges and cuts as lanes");
      assert.ok(edges.some((e) => e.class === "street" && e.name !== undefined), "named main streets");
      assert.ok(Object.values(m.landmarks).some((l) => l.type === "market") && Object.values(m.landmarks).some((l) => l.type === "church" || l.type === "cathedral"));
      if (preset === "ward-city") assert.ok(edges.some((e) => e.crossing?.type === "bridge"), "the river is bridged");
      assertShape(m, rec);
    }
    assert.ok(median(rec.core) >= CORE_MEDIAN_MIN && median(rec.overall) >= OVERALL_MEDIAN_MIN, `median compactness ${median(rec.core).toFixed(2)} / ${median(rec.overall).toFixed(2)}`);
  });
}
