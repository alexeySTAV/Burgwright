// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRegistries, deriveBuildings, generate, serialize, StrategyError, validate } from "@burgwright/core";
import type { LayerStrategy, Settlement } from "@burgwright/core";
import { registerBuiltins } from "../src/builtin.ts";
import { addPreset, addStrategy } from "../src/registry.ts";
import { testDemolisher } from "../src/strategies/test-demolisher.ts";
import { pointInPolygon, pointOnRingBoundary, pointStrictlyInPolygon, polygonEdges, segmentsCrossProperly } from "../src/geom/predicates.ts";
import type { Polygon } from "../src/geom/types.ts";
import { isQuantized } from "../src/geom/quantize.ts";

/** Every lot vertex is inside or on its block, and no lot edge properly crosses a block edge. */
function lotInsideBlock(lot: Polygon, block: Polygon): boolean {
  if (!lot.outer.every((v) => pointInPolygon(v, block) || pointOnRingBoundary(v, block.outer))) return false;
  for (const [a, b] of polygonEdges(lot)) for (const [c, d] of polygonEdges(block)) if (segmentsCrossProperly(a, b, c, d)) return false;
  return true;
}

const SEEDS = Array.from({ length: 50 }, (_, i) => `s${i}`);

function hamlet(seed: string, river: boolean): Settlement {
  const r = generate({ preset: "test-hamlet", seed, ...(river ? { params: { base: { river: true } } } : {}) });
  assert.equal(r.ok, true, JSON.stringify(!r.ok && r.refusals));
  if (!r.ok) throw new Error("unreachable");
  assert.deepEqual(r.violations, [], `${seed} river=${river}`);
  return r.model;
}

test("test-hamlet for s0…s49, with and without river: valid, zero violations, kinds exercised", () => {
  let bridges = 0;
  let lotTotal = 0;
  let lotsInBlocks = 0;
  for (const river of [false, true]) {
    for (const seed of SEEDS) {
      const m = hamlet(seed, river);
      assert.deepEqual(validate(m), [], seed);
      const lots = Object.values(m.lots);
      const edges = Object.values(m.streetEdges);
      const landmarks = Object.values(m.landmarks);
      assert.ok(lots.length >= 4 && lots.length <= 12, `${seed}: ${lots.length} lots`);
      assert.ok(edges.length >= 4, `${seed}: ${edges.length} street edges`);
      assert.ok(landmarks.some((l) => l.protected === true && l.type === "chapel"), `${seed}: protected chapel`);
      assert.ok(Object.keys(m.blocks).length >= 1);
      if (river) assert.ok(Object.keys(m.water).length >= 1, `${seed}: river`);
      else assert.equal(Object.keys(m.water).length, 0);
      bridges += edges.filter((e) => e.crossing?.type === "bridge").length;
      lotTotal += lots.length;
      // Every lot fronts a street edge that exists and lies inside its block (amendment 4 C2);
      // the chapel's lot is religious.
      for (const l of lots) {
        assert.ok(m.streetEdges[l.frontage] !== undefined);
        assert.ok(lotInsideBlock(l.area, m.blocks[l.block]!.area), `${seed} river=${river}: lot ${l.id} outside block ${l.block}`);
        lotsInBlocks++;
      }
      const chapel = landmarks.find((l) => l.type === "chapel")!;
      assert.equal(m.lots[chapel.lot!]!.use, "religious");
    }
  }
  assert.ok(bridges >= 25, `bridges were exercised (${bridges})`);
  assert.ok(lotTotal >= 400, `lots were exercised (${lotTotal})`);
  assert.equal(lotsInBlocks, lotTotal);
});

test("generation is deterministic in-process and seed-sensitive", () => {
  const a = serialize(hamlet("s1", true));
  const b = serialize(hamlet("s1", true));
  assert.equal(a, b);
  assert.notEqual(a, serialize(hamlet("s2", true)));
  assert.ok(a.endsWith("\n"));
});

test("generated coordinates are quantized and ids follow the format", () => {
  const m = hamlet("s3", true);
  const nums: number[] = [];
  const walk = (v: unknown, inGeom: boolean): void => {
    if (typeof v === "number" && inGeom) nums.push(v);
    else if (Array.isArray(v)) v.forEach((x) => walk(x, inGeom));
    else if (v !== null && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, inGeom || ["at", "path", "area", "outer", "centreline", "footprint"].includes(k));
  };
  walk(m, false);
  assert.ok(nums.length > 50);
  assert.ok(nums.every(isQuantized));
  assert.ok(Object.keys(m.lots).every((id) => /^hamlet\.0\.l[0-9a-z]+$/.test(id)));
  assert.ok(Object.keys(m.water).every((id) => /^base\.0\.wa[0-9a-z]+$/.test(id)));
});

test("refusals: unknown preset, bad params, unknown layer params, bad frame", () => {
  const r1 = generate({ preset: "nope", seed: "x" });
  assert.equal(r1.ok, false);
  if (!r1.ok) assert.equal(r1.refusals[0]!.param, "preset");
  const r2 = generate({ preset: "test-hamlet", seed: "x", params: { hamlet: { lots: 99 }, base: { river: "yes" } as never, ghost: {} } });
  assert.equal(r2.ok, false);
  if (!r2.ok) {
    const params = r2.refusals.map((r) => r.param).sort();
    assert.deepEqual(params, ["params.base.river", "params.ghost", "params.hamlet.lots"]);
    assert.ok(r2.refusals.every((r) => r.code === "invalid-params"));
  }
  const r3 = generate({ preset: "empty", seed: "x", frame: { minX: 0, minY: 0, maxX: 30000, maxY: 10 } });
  assert.equal(r3.ok, false);
  const r4 = generate({ preset: "empty", seed: "x", name: "" });
  assert.equal(r4.ok, false);
});

test("abort signal: no partial model", () => {
  const ac = new AbortController();
  ac.abort();
  const r = generate({ preset: "test-hamlet", seed: "s1" }, { signal: ac.signal });
  assert.deepEqual(r, { ok: false, refusals: [{ code: "strategy-failed", message: "aborted" }] });
});

test("test.demolisher: protected demolition raises StrategyError; ordinary demolition hides", () => {
  const reg = registerBuiltins(createRegistries());
  addStrategy(reg, testDemolisher);
  addPreset(reg, {
    id: "demolish-chapel", summary: "", frame: { minX: -400, minY: -400, maxX: 400, maxY: 400 },
    layers: [
      { id: "base", kind: "base", strategy: "base.empty", params: {} },
      { id: "hamlet", kind: "village", strategy: "test.hamlet", params: {} },
      { id: "rail", kind: "test", strategy: "test.demolisher", params: { protectedOnly: true } },
    ],
  });
  addPreset(reg, {
    id: "demolish-lots", summary: "", frame: { minX: -400, minY: -400, maxX: 400, maxY: 400 },
    layers: [
      { id: "base", kind: "base", strategy: "base.empty", params: {} },
      { id: "hamlet", kind: "village", strategy: "test.hamlet", params: {} },
      { id: "rail", kind: "test", strategy: "test.demolisher", params: { kind: "lots", count: 2 } },
    ],
  });
  assert.throws(
    () => generate({ preset: "demolish-chapel", seed: "s1" }, { registries: reg }),
    (e: unknown) => e instanceof StrategyError && e.code === "protected-demolition" && e.strategy === "test.demolisher" && e.entity?.kind === "landmarks",
  );
  const r = generate({ preset: "demolish-lots", seed: "s1" }, { registries: reg });
  assert.ok(r.ok);
  if (!r.ok) return;
  const demolished = Object.values(r.model.lots).filter((l) => l.demolishedBy === "rail");
  assert.equal(demolished.length, 2, "two lots demolished, still stored");
  // The default registries never saw the test strategy.
  assert.equal(generate({ preset: "demolish-lots", seed: "s1" }).ok, false);
});

test("strategy output contract: foreign ids, dangling refs, wrong layer, terrain above bottom, mutation of below", () => {
  const cases: [string, LayerStrategy["generate"], string][] = [
    ["foreign id", (ctx) => ({ entities: { landmarks: [{ id: "top.0.m1", layer: ctx.layer.id, origin: "generated", type: "well", at: [0, 0], lot: null }] }, demolish: [] }), "foreign-id"],
    ["dangling", (ctx) => ({ entities: { landmarks: [{ id: ctx.ids.next("landmarks"), layer: ctx.layer.id, origin: "generated", type: "well", at: [0, 0], lot: "base.0.l1" }] }, demolish: [] }), "dangling-reference"],
    ["wrong layer", (ctx) => ({ entities: { landmarks: [{ id: ctx.ids.next("landmarks"), layer: "base", origin: "generated", type: "well", at: [0, 0], lot: null }] }, demolish: [] }), "wrong-layer"],
    ["invalid entity", (ctx) => ({ entities: { landmarks: [{ id: ctx.ids.next("landmarks"), layer: ctx.layer.id, origin: "generated", type: "well", at: [NaN, 0], lot: null }] }, demolish: [] }), "invalid-entity"],
    ["terrain", () => ({ entities: {}, terrain: { cellM: 10, origin: [0, 0], cols: 1, rows: 1, heights: [0] }, demolish: [] }), "terrain-not-bottom"],
    ["mutates below", (ctx) => {
      (ctx.below as unknown as { name: string }).name = "x";
      return { entities: {}, demolish: [] };
    }, "threw"],
  ];
  for (const [name, gen, code] of cases) {
    const reg = registerBuiltins(createRegistries());
    addStrategy(reg, { id: "test.bad", version: 1, kind: "test", params: {}, generate: gen });
    addPreset(reg, { id: "bad", summary: "", frame: { minX: -10, minY: -10, maxX: 10, maxY: 10 }, layers: [
      { id: "base", kind: "base", strategy: "base.empty", params: {} },
      { id: "top", kind: "test", strategy: "test.bad", params: {} },
    ] });
    assert.throws(() => generate({ preset: "bad", seed: "x" }, { registries: reg }), (e: unknown) => e instanceof StrategyError && e.code === code, name);
  }
});

test("below enumerates entity maps in sorted id order", () => {
  const reg = registerBuiltins(createRegistries());
  let seen: string[] = [];
  addStrategy(reg, { id: "test.peek", version: 1, kind: "test", params: {}, generate: (ctx) => {
    seen = Object.keys(ctx.below.lots);
    return { entities: {}, demolish: [] };
  } });
  addPreset(reg, { id: "peek", summary: "", frame: { minX: -400, minY: -400, maxX: 400, maxY: 400 }, layers: [
    { id: "base", kind: "base", strategy: "base.empty", params: {} },
    { id: "hamlet", kind: "village", strategy: "test.hamlet", params: { lots: 12 } },
    { id: "top", kind: "test", strategy: "test.peek", params: {} },
  ] });
  assert.ok(generate({ preset: "peek", seed: "s5" }, { registries: reg }).ok);
  assert.ok(seen.length >= 10);
  assert.deepEqual(seen, [...seen].sort());
});

test("deriveBuildings: deterministic, inside the lot, stored lots return stored buildings", () => {
  let derived = 0;
  for (const seed of SEEDS.slice(0, 10)) {
    const m = hamlet(seed, seed.endsWith("1"));
    for (const id of Object.keys(m.lots)) {
      const a = deriveBuildings(m, id);
      assert.deepEqual(deriveBuildings(m, id), a);
      for (const b of a) {
        derived++;
        assert.ok(b.footprint.outer.every((v) => pointStrictlyInPolygon(v, m.lots[id]!.area)), `${seed} ${id}`);
        assert.ok(b.footprint.outer.every((v) => isQuantized(v[0]) && isQuantized(v[1])));
      }
    }
  }
  assert.ok(derived >= 50, `buildings derived: ${derived}`);
  const m = hamlet("s1", false);
  assert.deepEqual(deriveBuildings(m, "nope"), []);
  const lotId = Object.keys(m.lots)[0]!;
  m.lots[lotId]!.buildings = "stored";
  m.buildings["e1.h1"] = { id: "e1.h1", layer: "hamlet", origin: "edit", lot: lotId, footprint: { outer: [[0, 0], [1, 0], [1, 1]] } };
  assert.deepEqual(deriveBuildings(m, lotId), [{ lot: lotId, footprint: { outer: [[0, 0], [1, 0], [1, 1]] }, id: "e1.h1" }]);
});

test("createRegistries() is empty and isolated (amendment 1 C6)", () => {
  const reg = createRegistries();
  assert.deepEqual([reg.strategies.size, reg.presets.size, reg.operations.size, reg.invariants.size], [0, 0, 0, 0]);
  const r = generate({ preset: "test-hamlet", seed: "s1" }, { registries: reg });
  assert.ok(!r.ok && r.refusals[0]!.param === "preset");
  const e = new StrategyError("x.y", "code", "msg");
  assert.equal("entity" in e, false);
});

test("deriveBuildings logs nothing: the M1 placeholder (and its WARNING) is gone (M2 FR-40)", () => {
  const m = hamlet("s1", false);
  const warnings: string[] = [];
  const logger = { debug() {}, info() {}, error() {}, warn: (msg: string) => warnings.push(msg) };
  for (const id of Object.keys(m.lots)) deriveBuildings(m, id, { logger });
  assert.deepEqual(warnings, []);
});

test("register* functions take an optional registries argument (amendment 3 C2)", async () => {
  const { registerStrategy, registerPreset, registerInvariant, registerOperation, registerMigration, defaultRegistries } = await import("@burgwright/core");
  const reg = createRegistries();
  registerStrategy({ id: "test.nothing", version: 1, kind: "test", params: {}, generate: () => ({ entities: {}, demolish: [] }) }, reg);
  registerPreset({ id: "nothing", summary: "", frame: { minX: -1, minY: -1, maxX: 1, maxY: 1 }, layers: [{ id: "only", kind: "test", strategy: "test.nothing", params: {} }] }, reg);
  registerInvariant({ id: "INV-99", summary: "never", kinds: [], check: () => [] }, reg);
  registerOperation({ type: "noop.op", version: 1, summary: "", params: {}, targets: [], dependents: [], edit: "none", plan() {} }, reg);
  registerMigration(0, (j) => j, reg);
  assert.deepEqual([reg.strategies.size, reg.presets.size, reg.invariants.size, reg.operations.size], [1, 1, 1, 1]);
  assert.equal(reg.migrations.get(0) !== undefined, true);
  assert.equal(defaultRegistries.strategies.has("test.nothing"), false, "defaults untouched");
  assert.equal(defaultRegistries.operations.has("noop.op"), false);
  const r = generate({ preset: "nothing", seed: "x" }, { registries: reg });
  assert.ok(r.ok);
});

test("GenerateInput.era overrides a layer's era; bad values are invalid-params (amendment 4 C1)", () => {
  const plain = generate({ preset: "test-hamlet", seed: "s1" });
  assert.ok(plain.ok);
  if (!plain.ok) return;
  assert.equal(plain.model.layers[1]!.era, undefined, "preset has no era: default unchanged");
  const r = generate({ preset: "test-hamlet", seed: "s1", era: { hamlet: { from: 1350, to: 1600 }, base: { from: 1000 } } });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.deepEqual(r.model.layers.map((l) => l.era), [{ from: 1000 }, { from: 1350, to: 1600 }]);
  assert.deepEqual(validate(r.model), []);
  // era is input metadata: geometry is unchanged.
  const strip = (m: Settlement): string => serialize({ ...m, layers: m.layers.map(({ era: _e, ...l }) => l) });
  assert.equal(strip(r.model), strip(plain.model));
  const bad = generate({
    preset: "test-hamlet", seed: "s1",
    era: { ghost: { from: 1400 }, hamlet: { from: 1600, to: 1500 }, base: { from: 999 } } as never,
  });
  assert.ok(!bad.ok);
  if (!bad.ok) {
    assert.deepEqual(bad.refusals.map((x) => [x.code, x.param]), [["invalid-params", "era.base"], ["invalid-params", "era.ghost"], ["invalid-params", "era.hamlet"]]);
  }
  for (const era of [{ hamlet: { from: 1951 } }, { hamlet: { from: 1400.5 } }, { hamlet: { from: 1400, extra: 1 } }, { hamlet: "1400" }, []]) {
    const x = generate({ preset: "test-hamlet", seed: "s1", era: era as never });
    assert.ok(!x.ok && x.refusals.every((f) => f.code === "invalid-params"), JSON.stringify(era));
  }
});
