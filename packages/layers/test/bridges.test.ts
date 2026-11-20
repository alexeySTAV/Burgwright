// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Demand-driven crossings (M2 §6.4, §13 "Bridges", amendment 8): calibration setups with fixed water and
// population on a synthetic street grid, and a narrow stream (minor bridges).
import { test } from "node:test";
import assert from "node:assert/strict";
import { generate, registerPreset, registerStrategy } from "@burgwright/core";
import type { Json, LayerStrategy, Registries, Settlement, WaterBody } from "@burgwright/core";
import type { Vec } from "@burgwright/core/geom";
import { fullRegistries } from "./helpers.ts";
import { assemble } from "../src/shared/assemble.ts";
import { chooseEntries, classifyByRadius, routeApproaches } from "../src/shared/approach.ts";
import { addDemandBridges, chooseCrossing, crossingTags } from "../src/shared/crossings.ts";
import { StreetGraph } from "../src/shared/graph.ts";
import { Obstacles } from "../src/shared/obstacles.ts";
import { makeSite } from "../src/shared/site.ts";
import { assertBridges, assertBridgeTally, newBridgeTally } from "./bridges.ts";

interface Fixture { population: number; grid: boolean; entries: Vec[]; targets: Vec[] }

/** Test-only strategy: an optional street grid over both banks, approach roads to given targets, then the demand pass. */
const fixture: LayerStrategy = {
  id: "m2fixture.bridges", version: 1, kind: "village",
  params: { population: { type: "number", doc: "P" }, grid: { type: "boolean", doc: "grid" }, entries: { type: "json", doc: "entries" }, targets: { type: "json", doc: "targets" } },
  generate(ctx) {
    const p = ctx.layer.params as unknown as Fixture;
    const site = makeSite(ctx);
    const g = new StreetGraph();
    const market: Vec = p.grid ? [0, -480] : [0, -600];
    const marketNode = g.node(market, "junction");
    const reserved = new Obstacles();
    for (let k = 0; k < p.entries.length; k++) {
      const target = p.targets[k] !== undefined ? g.node(p.targets[k]!, "junction") : marketNode;
      const res = routeApproaches(g, site, [p.entries[k]!], { count: 1, population: p.population, target, reserved, builtRadius: 300, rng: ctx.rng("ap", k) });
      if ("fail" in res) return { refuse: { message: res.fail } };
    }
    void chooseEntries;
    // The grid goes in after the approaches, splitting where it meets them (planar).
    if (p.grid) {
      const STEP = 120;
      const ok = (i: number, j: number): Vec | null => { const at: Vec = [i * STEP, j * STEP - 150]; return site.waterDist(at, 20) < 20 ? null : at; };
      for (let i = -5; i <= 5; i++) for (let j = -8; j <= 8; j++) {
        const a = ok(i, j);
        if (a === null) continue;
        for (const [di, dj] of [[1, 0], [0, 1]] as const) {
          const b = ok(i + di, j + dj);
          if (b === null || site.water.crossedBy([a, b]).length > 0) continue;
          g.insertSplitting([a, b], { cls: "street", role: "growth", depth: 1 });
        }
      }
    }
    classifyByRadius(g, g.nodes[marketNode]!.at, 300);
    addDemandBridges(g, site, { population: p.population, capital: false, marketNode, market: g.nodes[marketNode]!.at, radius: 3000, clearance: 7 });
    const a = assemble(ctx.ids, ctx.layer.id, g, [], [], () => ({ use: "residential", density: 0.5, storeys: 2 }));
    return { entities: { streetNodes: a.nodes, streetEdges: a.edges }, demolish: [] };
  },
};

let reg: Registries | undefined;
function registries(): Registries {
  if (reg !== undefined) return reg;
  const r = fullRegistries();
  const copy: Registries = { strategies: new Map(r.strategies), presets: new Map(r.presets), operations: r.operations, invariants: r.invariants, migrations: r.migrations };
  registerStrategy(fixture, copy);
  registerPreset({ id: "test-bridges", summary: "t", frame: { minX: -1500, minY: -1500, maxX: 1500, maxY: 1500 }, layers: [
    { id: "base", kind: "base", strategy: "base.water", params: {} },
    { id: "village", kind: "village", strategy: "m2fixture.bridges", params: { population: 300, grid: false, entries: [], targets: [] } },
  ] }, copy);
  reg = copy;
  return copy;
}

function run(seed: string, widthM: number, fx: Fixture): Settlement {
  const r = generate({ preset: "test-bridges", seed, params: { base: { rivers: [{ id: "r1", enter: 1, widthM }] }, village: fx as unknown as Json } }, { registries: registries() });
  assert.equal(r.ok, true, `${seed}: ${JSON.stringify(!r.ok && r.refusals)}`);
  if (!r.ok) throw new Error("unreachable");
  return r.model;
}

const crossings = (m: Settlement) => Object.values(m.streetEdges).filter((e) => e.crossing !== undefined);
const bridgesOf = (m: Settlement) => crossings(m).filter((e) => e.crossing!.type === "bridge");
const SEED_SET = ["s1", "s2", "s3"];
const tally = newBridgeTally();

test("York-like: P 11 000, medium river, one road, a grid on both banks → 1 bridge", () => {
  for (const seed of SEED_SET) {
    const m = run(seed, 60, { population: 11_000, grid: true, entries: [[1400, 1500]], targets: [] });
    assertBridges(m, `york ${seed}`, tally);
    assert.equal(bridgesOf(m).length, 1, `${seed}: ${crossings(m).map((e) => e.crossing!.type + ":" + e.tags?.["demand"]).join(" ")}`);
    assert.equal(bridgesOf(m)[0]!.tags?.["demand"], "through", crossings(m).map((e) => e.crossing!.type + ":" + e.tags?.["demand"] + ":" + e.tags?.["w"] + ":" + e.tags?.["s"]).join(" "));
  }
});

test("Norwich-like: P 15 000, small river with a street grid on both banks → 4–6 bridges, straddle demands exercised", () => {
  let straddle = 0;
  for (const seed of SEED_SET) {
    const m = run(seed, 25, { population: 15_000, grid: true, entries: [], targets: [] });
    assertBridges(m, `norwich ${seed}`, tally);
    const n = bridgesOf(m).length;
    assert.ok(n >= 4 && n <= 6, `${seed}: ${n} bridges`);
    straddle += bridgesOf(m).filter((e) => e.tags?.["demand"] === "straddle").length;
  }
  assert.ok(straddle > 0, "straddle demands exercised");
});

test("Durham-like: two routes 1.5 km apart over a small river, P 3 500 → 2 bridges", () => {
  for (const seed of SEED_SET) {
    const m = run(seed, 25, { population: 3_500, grid: false, entries: [[-750, 1500], [750, 1500]], targets: [[-750, -600], [750, -600]] });
    assertBridges(m, `durham ${seed}`, tally);
    assert.equal(bridgesOf(m).length, 2, `${seed}: ${crossings(m).map((e) => e.crossing!.type + ":" + e.tags?.["demand"]).join(" ")}`);
  }
});

test("Cologne-like: a great river (> 300 m), P 40 000, no capital → no bridge, a ferry; a capital may bridge it", () => {
  // The water generator's widest river (400 m nominal) measures about 260 m at its narrowest site, so a great river is a unit case.
  const river = { id: "r1", type: "river", widthM: 400 } as unknown as WaterBody;
  const g = new StreetGraph();
  const none = chooseCrossing(g, river, 1000, 420, "through", { population: 40_000, capital: false, trunk: false });
  assert.deepEqual([none.kind, none.pontoon, none.reason, none.cls], ["ferry", false, "popMin", "great"]);
  assert.equal(chooseCrossing(g, river, 1000, 420, "through", { population: 40_000, capital: false, trunk: true }).pontoon, true, "a trunk road gets a pontoon");
  assert.equal(chooseCrossing(g, river, 1000, 420, "through", { population: 40_000, capital: true, trunk: false }).kind, "bridge");
  assert.equal(chooseCrossing(g, river, 1000, 420, "through", { population: 20_000, capital: true, trunk: false }).kind, "ferry", "below 30 000");
  // A large river (100–300 m) at P 40 000 gets its one bridge in a generated town.
  for (const seed of SEED_SET) {
    const m = run(seed, 400, { population: 40_000, grid: false, entries: [[300, 1500]], targets: [] });
    assertBridges(m, `large ${seed}`, tally);
    assert.equal(bridgesOf(m).length, 1, seed);
  }
});

test("the first bridge needs popMin, a trunk road lowers it, a second bridge over a large river needs P ≥ 15 000", () => {
  const river = { id: "r1", type: "river", widthM: 60 } as unknown as WaterBody;
  const g = new StreetGraph();
  const at = (P: number, w: number, trunk = false) => chooseCrossing(g, river, 1000, w, "through", { population: P, capital: false, trunk });
  assert.equal(at(299, 20).kind, "ford");
  assert.equal(at(300, 20).kind, "bridge");
  assert.equal(at(1_999, 60).kind, "ferry"); // medium, not fordable (> 30 m)
  assert.equal(at(2_000, 60).kind, "bridge");
  assert.equal(at(800, 60, true).kind, "bridge");
  assert.equal(at(799, 60, true).kind, "ferry");
  assert.equal(at(7_999, 200).kind, "ferry");
  assert.equal(at(4_000, 200, true).kind, "bridge");
  assert.equal(at(4_000, 200, true).cls, "large");
  // Material: timber below 20 m or P < 3 000, stone otherwise.
  assert.equal(crossingTags(at(2_500, 40), "through", 0, 2_500)["material"], "timber");
  assert.equal(crossingTags(at(5_000, 40), "through", 0, 5_000)["material"], "stone");
  assert.equal(crossingTags(at(5_000, 15), "through", 0, 5_000)["material"], "timber");
});

test("a narrow stream (w < 8 m) is bridged wherever a road crosses it, with no demand tag, budget or population gate", () => {
  for (const seed of SEED_SET) {
    const m = run(seed, 5, { population: 100, grid: false, entries: [[300, 1500]], targets: [] });
    const x = crossings(m);
    assert.ok(x.length >= 1, seed);
    for (const e of x) {
      assert.equal(e.crossing!.type, "bridge");
      assert.equal(e.tags?.["minor"], "1");
      assert.equal(e.tags?.["demand"], undefined);
    }
  }
});

test("bridge checks exercised by the calibration setups", () => assertBridgeTally(tally, "calibration"));
