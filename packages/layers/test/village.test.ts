// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 build Step 9: village.forms sweeps, per form × 20 seeds, with form-specific kind assertions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { deriveBuildings, generate, validate } from "@burgwright/core";
import type { Json, Settlement } from "@burgwright/core";
import { areaCentroid, dist, distPointSegment, pointInPolygon } from "@burgwright/core/geom";
import type { Vec } from "@burgwright/core/geom";
import { fullRegistries } from "./helpers.ts";
import { sizePlan } from "../src/size/model.ts";
import { assertBridgeTally, assertBridges, newBridgeTally } from "./bridges.ts";
import { circleRms, compactness, convexityRatio, entryBearings, isSymmetricFan } from "./shape.ts";
import { areaCentroid as centroidOf } from "@burgwright/core/geom";

let ponds = 0;

const SEEDS = Array.from({ length: Number(process.env["BURGWRIGHT_SWEEP_SEEDS"] ?? 20) }, (_, i) => `s${i}`);
// Fords and ferries are rare per seed: the crossing assertion samples at least 6 seeds even at low SEEDS.
const CROSSING_SEEDS = Array.from({ length: Math.max(SEEDS.length, 6) }, (_, i) => `s${i}`);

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
    // FR-84: the farms form a compact knot (the 75% nearest the junction; the rest may be arms).
    // Garden lots (FR-32 cover pass: freed block land, `garden=1`) are no farms.
    const church = Object.values(m.landmarks).find((l) => l.type === "church")!.at;
    const farms = lotsOf(m).filter((l) => l.use !== "open" && l.tags?.["garden"] !== "1").sort((a, b) => dist(centroidOf(a.area), church) - dist(centroidOf(b.area), church));
    const knot = farms.slice(0, Math.ceil(0.75 * farms.length)).map((l) => l.area);
    assert.ok(compactness(knot) >= 0.6, `knot compactness ${compactness(knot).toFixed(2)}`);
  }],
  ["green", 300, (m) => {
    assert.ok(Object.values(m.districts).some((d) => d.use === "green"), "green district");
    // Ponds appear with probability 0.6 (amendment 1); when present they sit in the village layer and
    // are irregular, and the green is never two clean arcs.
    const pond = Object.values(m.water).find((w) => w.type === "pond");
    if (pond !== undefined) {
      assert.equal(pond.layer, "village");
      assert.ok(circleRms(pond.area[0]!.outer) > 0.02, "the pond is not a circle");
      ponds++;
    }
    const green = lotsOf(m, "open")[0]!;
    assert.ok(convexityRatio(green.area) > 1.005 || circleRms(green.area.outer) > 0.02, "the green is irregular");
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
      // FR-84: generated roads never form a symmetric fan.
      const c = Object.values(m.landmarks).find((l) => l.type === "church" || l.type === "well" || l.type === "cross")?.at;
      if (c !== undefined) assert.ok(!isSymmetricFan(entryBearings(m, c as never)), "symmetric road fan");
    }
  });
}

test("green villages had ponds in some seeds (probability 0.6)", () => {
  assert.ok(ponds > 0 || SEEDS.length < 5, `ponds ${ponds}`);
});

const btally = newBridgeTally();
test("presets hamlet, village, river-village × s0…s19 (river-village exercises bridges, fords and ferries)", () => {
  const crossings = { bridge: 0, ford: 0, ferry: 0 };
  const forms = new Set<string>();
  for (const seed of SEEDS) {
    assertCount(gen("hamlet", seed), 25);
    const v = gen("village", seed);
    assertCount(v, 300);
    forms.add(Object.values(v.districts).some((d) => d.use === "green") ? "green" : "other");
  }
  for (const seed of CROSSING_SEEDS) {
    const rv = gen("river-village", seed);
    assertCount(rv, 300);
    assertBridges(rv, `river-village ${seed}`, btally);
    for (const e of Object.values(rv.streetEdges)) if (e.crossing !== undefined) crossings[e.crossing.type]++;
  }
  // Below popMin (P 150) the crossing is a ford or a ferry (§6.4 fallbacks); P 300 bridges a small river.
  for (const seed of CROSSING_SEEDS) {
    const small = gen("river-village", seed, { village: { population: 150 } });
    assertBridges(small, `river-village P150 ${seed}`, btally);
    for (const e of Object.values(small.streetEdges)) if (e.crossing !== undefined) crossings[e.crossing.type]++;
  }
  assert.ok(crossings.bridge > 0 && crossings.ford + crossings.ferry > 0, JSON.stringify(crossings));
  assert.ok(forms.size === 2, "auto picks more than one form");
});

test("bridges: villages obey the demand rules (a village of P >= 300 may bridge a small river)", () => assertBridgeTally(btally, "river-village", false));

// Step 28r (§6.5.3): the hamlet cross and the village well stand at least 2 m from every building footprint.
test("hamlet cross and village well are >= 2 m from every footprint (hamlet and village x s0-s5)", () => {
  let crosses = 0, wells = 0;
  for (const preset of ["hamlet", "village"]) for (let i = 0; i < 6; i++) {
    const m = gen(preset, `s${i}`);
    const lm = Object.values(m.landmarks).find((l) => l.type === "cross" || l.type === "well");
    if (lm === undefined) continue;
    if (lm.type === "cross") crosses++; else wells++;
    const at = lm.at as Vec;
    for (const id of Object.keys(m.lots)) for (const b of deriveBuildings(m, id)) {
      const r = b.footprint.outer;
      assert.ok(!pointInPolygon(at, b.footprint), `${preset} s${i}: ${lm.type} inside a building`);
      for (let k = 0; k < r.length; k++) assert.ok(distPointSegment(at, r[k]! as Vec, r[(k + 1) % r.length]! as Vec) >= 2, `${preset} s${i}: ${lm.type} within 2 m of a building`);
    }
  }
  assert.ok(crosses > 0 && wells > 0, `exercised ${crosses} crosses, ${wells} wells`);
});
