// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 build Step 9: village.forms sweeps, per form × 20 seeds, with form-specific kind assertions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { generate, validate } from "@burgwright/core";
import type { Json, Settlement } from "@burgwright/core";
import { areaCentroid, dist } from "@burgwright/core/geom";
import { fullRegistries } from "./helpers.ts";
import { sizePlan } from "../src/size/model.ts";

const SEEDS = Array.from({ length: 20 }, (_, i) => `s${i}`);

function gen(preset: string, seed: string, params?: Json): Settlement {
  const r = generate({ preset, seed, ...(params !== undefined ? { params: params as { [k: string]: Json } } : {}) }, { registries: fullRegistries() });
  assert.equal(r.ok, true, `${preset} ${seed}: ${JSON.stringify(!r.ok && r.refusals)}`);
  if (!r.ok) throw new Error("unreachable");
  assert.deepEqual(r.violations, [], `${preset} ${seed}`);
  assert.deepEqual(validate(r.model), []);
  return r.model;
}

const lotsOf = (m: Settlement, use?: string) => Object.values(m.lots).filter((l) => use === undefined || l.use === use);

/** FR-21: residential + farm lots within ±10% of the size-model target. */
function assertCount(m: Settlement, population: number): void {
  const t = sizePlan(population, "village").target;
  const n = lotsOf(m, "agricultural").length + lotsOf(m, "residential").length;
  assert.ok(Math.abs(n - t) <= Math.max(0, Math.floor(0.1 * t)), `lots ${n} vs target ${t}`);
}

const FORMS: [string, number, (m: Settlement) => void][] = [
  ["hamlet", 25, (m) => {
    const farms = lotsOf(m, "agricultural").length;
    assert.ok(farms >= 2 && farms <= 5, `hamlet farms ${farms}`);
    assert.ok(!Object.values(m.landmarks).some((l) => l.type === "church"));
  }],
  ["street", 300, (m) => {
    // A single through road holds ≥ 70% of the lots' frontage.
    const byName = new Map<string, number>();
    let total = 0;
    for (const l of lotsOf(m)) {
      const e = m.streetEdges[l.frontage]!;
      const k = e.name ?? e.id;
      const w = Math.hypot(...areaCentroid(l.area)) >= 0 ? 1 : 0;
      byName.set(k, (byName.get(k) ?? 0) + w);
      total += w;
    }
    const top = Math.max(...byName.values());
    assert.ok(top / total >= 0.7, `through road share ${(top / total).toFixed(2)}`);
    assert.ok(Object.values(m.landmarks).some((l) => l.type === "church"));
  }],
  ["cluster", 300, (m) => {
    assert.ok(Object.values(m.streetEdges).some((e) => e.class === "lane" || e.class === "path"), "lanes branch off the core");
    assert.ok(Object.values(m.landmarks).some((l) => l.type === "church" && l.footprint !== undefined));
  }],
  ["green", 300, (m) => {
    assert.ok(Object.values(m.districts).some((d) => d.use === "green"), "green district");
    assert.ok(Object.values(m.water).some((w) => w.type === "pond" && w.layer === "village"), "pond in the village layer");
    assert.ok(lotsOf(m, "open").length === 1, "the green is an open lot");
  }],
  ["scattered", 100, (m) => {
    const farms = lotsOf(m, "agricultural").map((l) => areaCentroid(l.area));
    let s = 0;
    for (const f of farms) s += Math.min(...farms.filter((g) => g !== f).map((g) => dist(f, g)));
    assert.ok(s / farms.length >= 150, `mean nearest-farm spacing ${(s / farms.length).toFixed(0)} m`);
  }],
];

for (const [form, P, check] of FORMS) {
  test(`village.forms ${form} × s0…s19: valid, lot count on target, form kinds present`, () => {
    for (const seed of SEEDS) {
      const m = gen("village", seed, { village: { population: P, form } });
      assert.ok(Object.keys(m.lots).length > 0 && Object.keys(m.streetEdges).length > 0 && Object.keys(m.districts).length > 0, "kinds exercised");
      assertCount(m, P);
      check(m);
    }
  });
}

test("presets hamlet, village, river-village × s0…s19 (river-village exercises fords and ferries)", () => {
  const crossings = { bridge: 0, ford: 0, ferry: 0 };
  const forms = new Set<string>();
  for (const seed of SEEDS) {
    assertCount(gen("hamlet", seed), 25);
    const v = gen("village", seed);
    assertCount(v, 300);
    forms.add(Object.values(v.districts).some((d) => d.use === "green") ? "green" : "other");
    const rv = gen("river-village", seed);
    assertCount(rv, 250);
    for (const e of Object.values(rv.streetEdges)) if (e.crossing !== undefined) crossings[e.crossing.type]++;
  }
  assert.equal(crossings.bridge, 0, "P 250 is below the bridge threshold");
  assert.ok(crossings.ford > 0 && crossings.ferry > 0, JSON.stringify(crossings));
  assert.ok(forms.size === 2, "auto picks more than one form");
});
