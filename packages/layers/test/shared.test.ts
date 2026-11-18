// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Synthetic-input tests of the shared machinery (M2 build Step 7): approach routing, crossings by the
// rule table and the bridge cap, blocks and lots with valid frontage, INV-L1/L2.
import { test } from "node:test";
import assert from "node:assert/strict";
import { generate, registerPreset, registerStrategy, streamFor } from "@burgwright/core";
import type { Json, LayerStrategy, Registries, Settlement } from "@burgwright/core";
import { distPolylineRing, pointInPolygon } from "@burgwright/core/geom";
import type { Vec } from "@burgwright/core/geom";
import { fullRegistries } from "./helpers.ts";
import { assemble } from "../src/shared/assemble.ts";
import { chooseEntries, classifyByRadius, routeApproaches } from "../src/shared/approach.ts";
import { computeBlocks } from "../src/shared/blocks.ts";
import { crossingType } from "../src/shared/crossings.ts";
import { StreetGraph } from "../src/shared/graph.ts";
import { subdivide } from "../src/shared/lots.ts";
import { Obstacles } from "../src/shared/obstacles.ts";
import { makeSite } from "../src/shared/site.ts";
import { grow } from "../src/geom2/buffer.ts";

import { bridgeCap, FORD_MAX_RIVER_WIDTH_M } from "../src/tuning.ts";
import { fail } from "../src/robust.ts";

test("crossing type follows the rule table", () => {
  assert.equal(crossingType(600, 30, "river"), "bridge");
  assert.equal(crossingType(599, 30, "river"), "ferry");
  assert.equal(crossingType(5000, 400, "river"), "bridge");
  assert.equal(crossingType(5000, 401, "river"), "ferry");
  assert.equal(crossingType(599, FORD_MAX_RIVER_WIDTH_M, "river"), "ford");
  assert.equal(crossingType(599, 26, "river"), "ferry");
  assert.equal(crossingType(10, 10, "lake"), "ferry");
  assert.equal(crossingType(99999, 10, "sea"), "ferry");
  assert.deepEqual([999, 1000, 4999, 5000, 19999, 20000, 59999, 60000].map(bridgeCap), [1, 2, 2, 3, 3, 5, 5, 7]);
});

/** Test-only strategy: market at the driest central point, approaches, blocks, lots. */
const testShared: LayerStrategy = {
  id: "m2fixture.shared", version: 1, kind: "village",
  params: { population: { type: "number", doc: "P" }, approaches: { type: "number", doc: "n" } },
  generate(ctx) {
    const p = ctx.layer.params as { population: number; approaches: number };
    const site = makeSite(ctx);
    const g = new StreetGraph();
    let market: Vec = site.centre;
    for (let r = 0; r < 600 && site.waterDist(market, 40) < 40; r += 20) market = [site.centre[0] + r, site.centre[1] + r / 2];
    const target = g.node(market, "junction");
    const reserved = new Obstacles();
    const entries = chooseEntries(site, p.approaches, ctx.rng("entries"));
    const res = routeApproaches(g, site, entries, { count: p.approaches, population: p.population, target, reserved, builtRadius: 300, rng: ctx.rng("ap") });
    if ("fail" in res) return { refuse: { message: res.fail } };
    classifyByRadius(g, market, 300);
    const waterCut = grow(site.water.pieces.map((w) => w.poly), 0.3);
    const blocks = computeBlocks(g, { depthFor: () => 30, cuts: waterCut, frame: ctx.frame });
    const lots = subdivide(g, blocks, () => ({ width: [8, 12], depth: [20, 30] }), (b) => ctx.rng("lots", b));
    const a = assemble(ctx.ids, ctx.layer.id, g, blocks, lots, () => ({ use: "residential", density: 0.5, storeys: 2 }));
    return { entities: { streetNodes: a.nodes, streetEdges: a.edges, blocks: a.blocks, lots: a.lots }, demolish: [] };
  },
};

let reg: Registries | undefined;
let last: Settlement | undefined;
function registries(): Registries {
  if (reg !== undefined) return reg;
  const r = fullRegistries();
  const copy: Registries = { strategies: new Map(r.strategies), presets: new Map(r.presets), operations: r.operations, invariants: r.invariants, migrations: r.migrations };
  registerStrategy(testShared, copy);
  registerPreset({ id: "test-shared", summary: "t", frame: { minX: -1000, minY: -1000, maxX: 1000, maxY: 1000 }, layers: [
    { id: "base", kind: "base", strategy: "base.water", params: {} },
    { id: "village", kind: "village", strategy: "m2fixture.shared", params: { population: 300, approaches: 3 } },
  ] }, copy);
  reg = copy;
  return copy;
}

function run(seed: string, base: Json, village: Json): Settlement {
  const r = generate({ preset: "test-shared", seed, params: { base, village } }, { registries: registries() });
  assert.equal(r.ok, true, `${seed}: ${JSON.stringify(!r.ok && r.refusals)}`);
  if (!r.ok) throw new Error("unreachable");
  assert.deepEqual(r.violations, [], seed);
  return r.model;
}

test("routing and crossings on synthetic sites: bridges, fords and ferries by rule; the cap holds; lots front their streets", () => {
  const kinds = { bridge: 0, ford: 0, ferry: 0 };
  let crossedRuns = 0;
  let lots = 0;
  let yards = 0;
  for (let i = 0; i < 12; i++) {
    const seed = `s${i}`;
    const P = [250, 250, 5000][i % 3]!;
    const width = [15, 60, 30][i % 3]!;
    const m = run(seed, { rivers: [{ id: "r1", enter: 1, widthM: width }] }, { population: P, approaches: 3 });
    const river = Object.values(m.water)[0]!;
    const edges = Object.values(m.streetEdges);
    const crossings = edges.filter((e) => e.crossing !== undefined);
    if (crossings.length >= 1) crossedRuns++;
    const bridges = crossings.filter((e) => e.crossing!.type === "bridge").length;
    assert.ok(bridges <= bridgeCap(P), `${seed}: cap`);
    for (const e of crossings) {
      kinds[e.crossing!.type]++;
      // The rule table, at the river width measured along the crossing (bank ends are 3 m outside).
      const len = Math.hypot(e.path[1]![0] - e.path[0]![0], e.path[1]![1] - e.path[0]![1]) - 6;
      if (e.crossing!.type === "bridge") assert.ok(P >= 600);
      else if (e.crossing!.type === "ford") assert.ok(len <= FORD_MAX_RIVER_WIDTH_M + 0.5 && P < 600, `${seed}: ford over ${len}`);
      else assert.ok(P < 600 && len > FORD_MAX_RIVER_WIDTH_M - 0.5, `${seed}: ferry over ${len}`);
      assert.equal(e.crossing!.over, river.id);
    }
    for (const l of Object.values(m.lots)) {
      const e = m.streetEdges[l.frontage]!;
      assert.ok(distPolylineRing(e.path, l.area.outer) <= e.widthM / 2 + 1.0, `${seed}: frontage`);
      assert.ok(!river.area.some((a) => pointInPolygon(l.area.outer[0]!, a)));
    }
    lots += Object.keys(m.lots).length;
    yards += 0;
  }
  assert.ok(crossedRuns >= 8, `the river is crossed in most runs (${crossedRuns}/12)`);
  assert.ok(kinds.bridge > 0 && kinds.ford > 0 && kinds.ferry > 0, JSON.stringify(kinds));
  assert.ok(lots > 300, `lots exercised (${lots})`);
  last = run("s1", { rivers: [{ id: "r1", enter: 1 }] }, { population: 300, approaches: 2 });
  void yards;
  void subdivide;
  void streamFor;
  void fail;
});

test("INV-L1 / INV-L2 catch overlapping lots, a lot outside its block, overlapping blocks (full and scoped)", () => {
  const m = last ?? run("s1", { rivers: [{ id: "r1", enter: 1 }] }, { population: 300, approaches: 2 });
  const ids = Object.keys(m.lots).sort();
  assert.ok(ids.length >= 2);
  const inv = registries().invariants;
  const L1 = inv.get("INV-L1")!, L2 = inv.get("INV-L2")!;
  assert.deepEqual(L1.check(m, "all"), []);
  assert.deepEqual(L2.check(m, "all"), []);
  const dup = structuredClone(m);
  dup.lots[ids[1]!]!.area = structuredClone(dup.lots[ids[0]!]!.area);
  assert.equal(L1.check(dup, "all").length, 1);
  assert.equal(L1.check(dup, { ids: [ids[1]!], bbox: null }).length, 1);
  const away = structuredClone(m);
  const other = Object.keys(m.blocks).sort().find((b) => b !== m.lots[ids[0]!]!.block)!;
  away.lots[ids[0]!]!.block = other;
  assert.ok(L2.check(away, "all").some((v) => v.message.includes("outside its block")));
  const bl = Object.keys(m.blocks).sort();
  if (bl.length >= 2) {
    const ov = structuredClone(m);
    ov.blocks[bl[1]!]!.area = structuredClone(ov.blocks[bl[0]!]!.area);
    assert.ok(L2.check(ov, { ids: [bl[1]!], bbox: null }).some((v) => v.message.includes("overlaps block")));
  }
});
