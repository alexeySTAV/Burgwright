// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkInvariants, generate, validate } from "@burgwright/core";
import type { Json, Settlement, WaterBody } from "@burgwright/core";
import { pointInPolygon } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { fullRegistries } from "./helpers.ts";
import { INVW1, INVW2, INVW3 } from "../src/water/invariants.ts";
import { joinsOf } from "../src/water/read.ts";
import { heightAt } from "../src/water/terrain.ts";

const frame = { minX: -1500, minY: -1500, maxX: 1500, maxY: 1500 };
const SEEDS = Array.from({ length: 20 }, (_, i) => `s${i}`);

function gen(seed: string, spec: object): Settlement {
  const r = generate({ preset: "m2-smoke", seed, frame, params: { base: { relief: "rolling", ...spec } as Json } }, { registries: fullRegistries() });
  assert.equal(r.ok, true, `${seed}: ${JSON.stringify(!r.ok && r.refusals)}`);
  if (!r.ok) throw new Error("unreachable");
  assert.deepEqual(r.violations, [], seed);
  assert.deepEqual(validate(r.model), [], seed);
  return r.model;
}
const bodies = (m: Settlement, type?: string): WaterBody[] => Object.values(m.water).filter((w) => type === undefined || w.type === type);
const bySpec = (m: Settlement, id: string): WaterBody => {
  const w = bodies(m).find((b) => b.tags?.["spec"] === id);
  assert.ok(w !== undefined, `body with spec=${id}`);
  return w;
};

const SPECS: [string, object, (m: Settlement) => void][] = [
  ["none", {}, (m) => assert.equal(bodies(m).length, 0)],
  ...(["straight", "bay", "headland"] as const).map((shape): [string, object, (m: Settlement) => void] => [
    `coast ${shape}`, { coast: { dir: 0.5, shape } }, (m) => {
      assert.equal(bodies(m, "sea").length, 1);
      // Sea below 0, land well away from water above 0.
      const t = m.terrain!;
      const sea = bodies(m, "sea")[0]!;
      let seaN = 0, landN = 0;
      for (let r = 0; r < t.rows; r += 7) for (let c = 0; c < t.cols; c += 7) {
        const p: Vec = [t.origin[0] + c * t.cellM, t.origin[1] + r * t.cellM];
        const h = t.heights[r * t.cols + c]!;
        if (sea.area.some((a) => pointInPolygon(p, a))) { assert.ok(h < 0); seaN++; }
        else if (p[1] < 0) { assert.ok(h > 0); landN++; }
      }
      assert.ok(seaN > 0 && landN > 0);
    },
  ]),
  ["one river", { rivers: [{ id: "r1", enter: 1 }] }, (m) => {
    const r = bySpec(m, "r1");
    assert.equal(r.type, "river");
    assert.ok(r.centreline !== undefined && r.widthM === 30);
  }],
  ["river with islands", { rivers: [{ id: "r1", enter: 0.5, widthM: 60, islands: 2 }] }, (m) => {
    const holes = bySpec(m, "r1").area.reduce((s, a) => s + (a.holes?.length ?? 0), 0);
    assert.equal(holes, 2, "two islands as holes");
  }],
  ["confluence", { rivers: [{ id: "r1", enter: 1, widthM: 40 }, { id: "r2", enter: 0.5, exit: { joins: "r1" }, widthM: 20 }] }, (m) => {
    const a = bySpec(m, "r1"), b = bySpec(m, "r2");
    assert.ok(joinsOf(b).includes(a.id) && joinsOf(a).includes(b.id), "joins tags both ways");
    const end = b.centreline![b.centreline!.length - 1]!;
    assert.ok(a.area.some((p) => pointInPolygon(end, p)), "tributary ends inside its parent");
    assert.ok(b.widthM! < a.widthM!, "tributary narrower");
  }],
  ["lake + river", { lakes: [{ id: "l1", radiusM: 250 }], rivers: [{ id: "r1", enter: 1, exit: "lake" }] }, (m) => {
    assert.equal(bySpec(m, "l1").type, "lake");
    assert.equal(bySpec(m, "r1").type, "river");
  }],
  ["harbour on coast", { coast: { dir: 0 }, harbour: { on: "coast" } }, (m) => {
    const b = bodies(m, "basin");
    assert.equal(b.length, 1);
    assert.deepEqual(joinsOf(b[0]!), [bodies(m, "sea")[0]!.id]);
  }],
  ["harbour on river", { rivers: [{ id: "r1", enter: 1 }], harbour: { on: "r1" } }, (m) => {
    const b = bodies(m, "basin");
    assert.equal(b.length, 1);
    assert.deepEqual(joinsOf(b[0]!), [bySpec(m, "r1").id]);
  }],
];

for (const [name, spec, check] of SPECS) {
  test(`base.water sweep s0…s19: ${name} — valid, every requested feature present`, () => {
    for (const s of SEEDS) {
      const m = gen(s, spec);
      assert.ok(m.terrain !== null && m.terrain.heights.length > 100, "terrain exercised");
      check(m);
    }
  });
}

test("rivers flow downhill along the stored terrain (sampled check, beyond INV-W1's tolerance)", () => {
  const m = gen("s3", { rivers: [{ id: "r1", enter: 1, widthM: 40 }, { id: "r2", enter: 0.5, exit: { joins: "r1" } }] });
  for (const w of bodies(m, "river")) {
    const cl = w.centreline!;
    assert.ok(heightAt(m.terrain!, cl[0]!) > heightAt(m.terrain!, cl[cl.length - 1]!), "the mouth is lower than the source");
  }
});

function refusal(spec: object, re: RegExp): void {
  const r = generate({ preset: "m2-smoke", seed: "s1", frame, params: { base: spec as Json } }, { registries: fullRegistries() });
  assert.equal(r.ok, false, JSON.stringify(spec));
  if (r.ok) return;
  assert.equal(r.refusals[0]!.code, "strategy-failed");
  assert.match(r.refusals[0]!.message, re);
}

test("impossible or invalid specs are refused, naming the feature or JSON path", () => {
  refusal({ rivers: [{ id: "r1", enter: 0, exit: { joins: "nope" } }] }, /rivers\[0\]\.exit\.joins: unknown join target/);
  refusal({ rivers: [{ id: "a", enter: 0, exit: { joins: "b" } }, { id: "b", enter: 1, exit: { joins: "a" } }] }, /join cycle/);
  refusal({ rivers: [{ id: "r1", enter: 0, exit: "coast" }] }, /exit "coast" needs a coast/);
  refusal({ rivers: Array.from({ length: 7 }, (_, i) => ({ id: `r${i}`, enter: i / 4 })) }, /at most 6 rivers/);
  refusal({ lakes: Array.from({ length: 5 }, (_, i) => ({ id: `l${i}`, radiusM: 50 })) }, /at most 4 lakes/);
  refusal({ coast: { dir: 0, colour: "blue" } }, /water\.coast\.colour: unknown key/);
  refusal({ rivers: [{ id: "r1", enter: 0, widthM: 10, islands: 1 }] }, /river r1: could not be placed after 8 attempts.*islands/);
  refusal({ lakes: [{ id: "big", radiusM: 2000 }] }, /lake big: could not be placed after 8 attempts/);
});

test("INV-W1…W3 catch hand-made violations (full and scoped)", () => {
  const m = gen("s2", { rivers: [{ id: "r1", enter: 1, widthM: 40 }, { id: "r2", enter: 0.5, exit: { joins: "r1" } }] });
  const r1 = bySpec(m, "r1"), r2 = bySpec(m, "r2");
  const up = structuredClone(m);
  up.water[r1.id]!.centreline = [...r1.centreline!].reverse();
  assert.ok(INVW1.check(up, "all").length === 1);
  assert.ok(INVW1.check(up, { ids: [r1.id], bbox: null }).length === 1);
  const lost = structuredClone(m);
  const cl = lost.water[r2.id]!.centreline!;
  cl[cl.length - 1] = [0, 0];
  lost.water[r2.id]!.tags = { spec: "r2" };
  assert.ok(INVW2.check(lost, "all").some((v) => v.entities[0]!.id === r2.id));
  const untagged = structuredClone(m);
  untagged.water[r2.id]!.tags = { spec: "r2" };
  untagged.water[r1.id]!.tags = { spec: "r1" };
  assert.equal(INVW3.check(untagged, "all").length, 1);
  assert.equal(INVW3.check(untagged, { ids: [r2.id], bbox: null }).length, 1);
  assert.deepEqual(checkInvariants(m), []);
  void ({} as Polygon);
});
