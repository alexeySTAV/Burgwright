// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 build Step 12: organic.wards presets × 20 seeds — valid, on target, ward kinds and shape.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SEEDS, gen, lotAccuracy } from "./sweep.ts";
import { assertServed, assertTally, newTally } from "./served.ts";
import { assertBridgeTally, assertBridges, newBridgeTally } from "./bridges.ts";
import { CITY_CORE_MEDIAN_MIN, CITY_FLOORS, CITY_OVERALL_MEDIAN_MIN, TOWN_CORE_MEDIAN_MIN, TOWN_OVERALL_MEDIAN_MIN, assertShape, median } from "./shape.ts";

const tally = newTally();
const btally = newBridgeTally();
for (const preset of ["ward-town", "ward-city"]) {
  test(`${preset} × ${SEEDS[0]}…${SEEDS[SEEDS.length - 1]}: valid, on target, wards and their streets present`, () => {
    const city = preset === "ward-city";
    const coreMin = city ? CITY_CORE_MEDIAN_MIN : TOWN_CORE_MEDIAN_MIN, overMin = city ? CITY_OVERALL_MEDIAN_MIN : TOWN_OVERALL_MEDIAN_MIN;
    let bridged = 0, overBridge = 0;
    const rec = { core: [] as number[], overall: [] as number[] };
    for (const seed of SEEDS) {
      const m = gen(preset, seed);
      lotAccuracy(m, "town");
      assertServed(m, `${preset} ${seed}`, tally);
      assertBridges(m, `${preset} ${seed}`, btally);
      const edges = Object.values(m.streetEdges);
      assert.ok(Object.keys(m.blocks).length > 20 && Object.keys(m.districts).length > 0, "kinds exercised");
      assert.ok(edges.filter((e) => e.class === "lane").length > 10, "ward edges and cuts as lanes");
      assert.ok(edges.some((e) => e.class === "street" && e.name !== undefined), "named main streets");
      assert.ok(Object.values(m.landmarks).some((l) => l.type === "market") && Object.values(m.landmarks).some((l) => l.type === "church" || l.type === "cathedral"));
      // A ward-city whose smaller bank holds >= 600 people has a bridge or a logged fallback (a crossing of any type).
      if (preset === "ward-city" && edges.some((e) => e.crossing !== undefined)) bridged++;
      // Every bridge leads somewhere: each end node has another street edge besides the bridge, or sits on the frame edge.
      for (const b of edges.filter((e) => e.crossing?.type === "bridge")) {
        for (const end of [b.from, b.to]) {
          const deg = edges.filter((e) => e !== b && (e.from === end || e.to === end)).length;
          const node = m.streetNodes[end]!;
          assert.ok(deg >= 1 || node.type === "frameEdge", `${preset} s${seed}: bridge ${b.id} ends in open land at ${end}`);
        }
      }
      // A main street that runs over a bridge is street class end to end: a bridge with a street-or-wider edge at one end has one at the other (no lane at a bridgehead).
      for (const b of edges.filter((e) => e.crossing?.type === "bridge")) {
        const wide = [b.from, b.to].map((end) => edges.some((e) => e !== b && e.crossing === undefined && (e.from === end || e.to === end) && e.class !== "lane" && e.class !== "path"));
        if (wide[0] || wide[1]) { overBridge++; assert.ok(wide[0] && wide[1], `${preset} s${seed}: bridge ${b.id} has a lane at a bridgehead of its main street`); }
      }
      assertShape(m, rec, city ? CITY_FLOORS : undefined);
    }
    // A crossing exists only where a demand does (both banks built, the smaller holding >= 600 people), so a seed whose river skirts the town may have none.
    if (city) assert.ok(bridged > 0, `the river is crossed in some seeds (${bridged}/${SEEDS.length})`);
    if (city) assert.ok(overBridge > 0, "some main street runs over a bridge");
    const st = (a: number[]) => `min ${Math.min(...a).toFixed(2)} med ${median(a).toFixed(2)} max ${Math.max(...a).toFixed(2)}`;
    console.log(`SHAPE ${preset} core ${st(rec.core)} overall ${st(rec.overall)}`);
    assert.ok(median(rec.core) >= coreMin && median(rec.overall) >= overMin, `median compactness ${median(rec.core).toFixed(2)} / ${median(rec.overall).toFixed(2)}`);
  });
}

test("served streets and bridges: exercised over all ward presets and seeds", () => assertTally(tally, "ward presets", false));

test("bridges: demands, spacing and budget over all ward presets and seeds", () => assertBridgeTally(btally, "ward presets"));
