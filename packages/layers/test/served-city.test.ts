// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 §13 Served streets and bridges, city and ward-city (second half of served.test.ts) (amendment 7): every non-approach street edge has a lot within 60 m
// of its midpoint (a connectivity exception is allowed for < 1% of edges); every non-approach bridge has
// a lot within 60 m of both bridgeheads. Counts bridges and edges checked so the test cannot pass empty.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SEEDS, gen } from "./sweep.ts";
import { served } from "./served.ts";

const PRESETS = ["city", "ward-city"];

test("served: every non-approach street and bridge has houses near it", () => {
  let edges = 0, bad = 0, bridges = 0;
  const msgs: string[] = [];
  const badBridges: string[] = [];
  for (const preset of PRESETS) for (const seed of SEEDS) {
    const r = served(gen(preset, seed));
    edges += r.edges; bad += r.badEdges.length; bridges += r.bridges;
    if (r.badEdges.length > 0) msgs.push(`${preset} ${seed}: ${r.badEdges.length}/${r.edges}`);
    if (r.badBridges.length > 0) badBridges.push(`${preset} ${seed}: ${r.badBridges.join(",")}`);
  }
  assert.ok(edges > 0 && bridges > 0, `checked ${edges} edges and ${bridges} bridges`);
  assert.deepEqual(badBridges, [], "bridges without houses at a bridgehead");
  assert.ok(bad < 0.01 * edges, `${bad} of ${edges} edges unserved (limit 1%): ${msgs.join("; ")}`);
});

test("served: the gallery cases named by Alexey (ward-town s1, s2; ward-city s0, s2)", () => {
  for (const [preset, seed] of [["ward-town", "s1"], ["ward-town", "s2"], ["ward-city", "s0"], ["ward-city", "s2"]] as const) {
    const r = served(gen(preset, seed));
    assert.ok(r.edges > 0, `${preset} ${seed}: edges checked`);
    assert.deepEqual(r.badBridges, [], `${preset} ${seed}: bridges`);
    assert.ok(r.badEdges.length <= Math.floor(0.01 * r.edges), `${preset} ${seed}: ${r.badEdges.length}/${r.edges} edges unserved`);
  }
});
