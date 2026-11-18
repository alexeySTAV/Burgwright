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

test("a road whose edge point is sea moves along the edge to land; with no land within 15% the request is refused, naming the road (FR-85, §6.3)", () => {
  const coast = { dir: 0.25, coverage: 0.1 };
  const r = generate({ preset: "village", seed: "s0", params: { base: { coast }, village: { roads: [{ dir: 0.1, name: "Shore Road" }] } } as unknown as { [k: string]: Json } }, { registries: reg });
  assert.ok(r.ok, JSON.stringify(!r.ok && r.refusals));
  if (r.ok) {
    const east = Object.values(r.model.streetNodes).filter((n) => n.type === "frameEdge" && Math.abs(n.at[0] - r.model.frame.maxX) < 1);
    assert.equal(east.length, 1);
    const side = r.model.frame.maxX - r.model.frame.minX;
    const ideal = Math.tan(0.1 * Math.PI) * (side / 2); // test-only trig: where the bearing meets the edge
    const off = Math.abs(east[0]!.at[1] - ideal);
    assert.ok(off > 0.02 * side && off <= 0.17 * side, `relocated along the edge by ${off} m`);
    assert.ok(Object.values(r.model.streetEdges).some((e) => e.name === "Shore Road"));
    assert.deepEqual(r.violations, []);
  }
  const refused = generate({ preset: "village", seed: "s0", params: { base: { coast: { dir: 0.5, coverage: 0.3 } }, village: { roads: [{ dir: 0.5, name: "Sea Road" }] } } as unknown as { [k: string]: Json } }, { registries: reg });
  assert.ok(!refused.ok && /Sea Road/.test(refused.refusals[0]!.message), JSON.stringify(refused));
});

test("the water spec wins over a given terrain, and the maximum change is logged at INFO (FR-85)", () => {
  const cellM = 20, cols = 101, rows = 101;
  const grid = { cellM, origin: [-1000, -1000], cols, rows, heights: new Array(cols * rows).fill(40) as number[] };
  const infos: { m: string; c: unknown }[] = [];
  const log = { debug() {}, warn() {}, error() {}, info: (m: string, c?: object) => { infos.push({ m, c }); } };
  const r = generate({ preset: "m2-smoke", seed: "s3", frame: { minX: -900, minY: -900, maxX: 900, maxY: 900 }, params: { base: { rivers: [{ id: "r1", enter: 0.5, exit: 1.5 }], terrain: { grid } } as unknown as Json } }, { registries: reg, logger: log });
  assert.ok(r.ok, JSON.stringify(!r.ok && r.refusals));
  if (!r.ok) return;
  assert.deepEqual(r.violations, []);
  assert.ok(Object.values(r.model.water).some((w) => w.type === "river"), "the requested river exists on flat given terrain");
  const ev = infos.find((i) => /external terrain adjusted/.test(i.m));
  assert.ok(ev && (ev.c as { maxChangeM: number }).maxChangeM > 0, "INFO with the maximum change");
});
