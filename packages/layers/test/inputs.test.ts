// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 FR-85 / FR-39 (amendment 1): caller-given roads and terrain, and the planner's era routing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { generate } from "@burgwright/core";
import type { Json } from "@burgwright/core";
import { planSettlement } from "@burgwright/layers";
import { fullRegistries } from "./helpers.ts";
import { heightAt } from "../src/water/terrain.ts";

const reg = fullRegistries();
const angle = (a: number, b: number): number => {
  const d = Math.abs(a - b) % (2 * Math.PI);
  return Math.min(d, 2 * Math.PI - d);
};

test("given roads appear at their bearings, with their names and classes (town and village)", () => {
  const roads = [{ dir: 0, class: "road", name: "London Road" }, { dir: 0.62, class: "track", name: "Mill Track" }, { dir: 1.3, name: "Kings Highway" }];
  for (const [preset, layer] of [["town", "town"], ["village", "village"]] as const) {
    for (const seed of ["s0", "s1"]) {
      const r = generate({ preset, seed, params: { [layer]: { roads } as unknown as Json } }, { registries: reg });
      assert.ok(r.ok, JSON.stringify(!r.ok && r.refusals));
      if (!r.ok) continue;
      assert.deepEqual(r.violations, []);
      const ends = Object.values(r.model.streetNodes).filter((n) => n.type === "frameEdge");
      for (const rd of roads) {
        const want = rd.dir * Math.PI;
        assert.ok(ends.some((n) => angle(Math.atan2(n.at[1], n.at[0]), want) < (25 * Math.PI) / 180), `${preset} ${seed}: an entry near ${rd.name}`); // test-only trig
        const named = Object.values(r.model.streetEdges).filter((e) => e.name === rd.name);
        assert.ok(named.length > 0, `${preset} ${seed}: edges named ${rd.name}`);
        if (rd.class === "road") assert.ok(named.every((e) => e.class === "street" || e.crossing !== undefined), "road → street");
        if (rd.class === "track") assert.ok(named.every((e) => e.class === "lane" || e.class === "path" || e.crossing !== undefined), "track → lane/path");
      }
    }
  }
  const bad = generate({ preset: "town", seed: "s0", params: { town: { roads: [{ dir: 0 }, { dir: 0.02 }] } } }, { registries: reg });
  assert.ok(!bad.ok && /roads\[1\]\.dir: within 10° of roads\[0\]/.test(bad.refusals[0]!.message));
});

test("a terrain grid replaces the relief and still satisfies INV-W1; hints tilt it", () => {
  const cellM = 20, cols = 101, rows = 101;
  const heights: number[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) heights.push(40 - c * 0.2 + ((r * 7 + c * 3) % 5) * 0.3);
  const grid = { cellM, origin: [-1000, -1000], cols, rows, heights };
  const r = generate({ preset: "m2-smoke", seed: "s3", frame: { minX: -900, minY: -900, maxX: 900, maxY: 900 }, params: { base: { rivers: [{ id: "r1", enter: 0.5 }], terrain: { grid } } as unknown as Json } }, { registries: reg });
  assert.ok(r.ok, JSON.stringify(!r.ok && r.refusals));
  if (!r.ok) return;
  assert.deepEqual(r.violations, [], "INV-W1…W3 hold over a given terrain");
  // Away from the river the given terrain is kept (bilinear resampling of a plane plus ripples).
  const t = r.model.terrain!;
  const p: [number, number] = [-850, -850];
  const given = 40 - ((p[0] + 1000) / cellM) * 0.2;
  assert.ok(Math.abs(heightAt(t, p) - given) < 2, `kept: ${heightAt(t, p)} vs ${given}`);
  const h = generate({ preset: "m2-smoke", seed: "s3", params: { base: { terrain: { hints: { slopeDir: 0, slopePct: 5, elevationM: 50, relief: "flat" } } } as unknown as Json } }, { registries: reg });
  assert.ok(h.ok);
  if (h.ok) assert.ok(heightAt(h.model.terrain!, [380, 0]) < heightAt(h.model.terrain!, [-380, 0]) - 20, "downhill toward the east");
  const badT = generate({ preset: "m2-smoke", seed: "s0", params: { base: { terrain: { grid: { ...grid, cols: 3 } } } as unknown as Json } }, { registries: reg });
  assert.ok(!badT.ok && /terrain\.grid/.test(badT.refusals[0]!.message));
});

test("the planner routes era, roads and terrain (FR-39, FR-85)", () => {
  const p = planSettlement({ seed: "a", population: 4000, era: { from: 1300, to: 1500 }, roads: [{ dir: 0.25, name: "North Road" }], terrain: { hints: { relief: "hilly" } }, approaches: 3 });
  assert.ok(p.ok);
  if (!p.ok) return;
  assert.deepEqual(p.input.era, { base: { from: 1300, to: 1500 }, town: { from: 1300, to: 1500 } });
  assert.deepEqual((p.input.params!["town"] as { roads: unknown }).roads, [{ dir: 0.25, name: "North Road" }]);
  assert.deepEqual((p.input.params!["base"] as { terrain: unknown }).terrain, { hints: { relief: "hilly" } });
  assert.ok(p.notes.some((n) => n.startsWith("approaches")));
  const g = generate(p.input, { registries: reg });
  assert.ok(g.ok, JSON.stringify(!g.ok && g.refusals));
  if (g.ok) assert.deepEqual(g.model.layers.map((l) => l.era), [{ from: 1300, to: 1500 }, { from: 1300, to: 1500 }]);
});
