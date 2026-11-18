// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 build Step 13: planFromCityParams over 40 decoded CityParams v1 objects covering every flag
// combination class (built here with lcg; the Brightwater example of the contract §3.3 included):
// each plans and generates valid output, and `notes` lists `farms` when it is set.
import { test } from "node:test";
import assert from "node:assert/strict";
import { generate, validate } from "@burgwright/core";
import { planFromCityParams, planSettlement } from "@burgwright/layers";
import type { CityParamsV1 } from "@burgwright/layers";
import { lcg } from "../../core/test/testrng.ts";
import { fullRegistries } from "./helpers.ts";

const FLAGS = ["coast", "river", "farms", "citadel", "urbanCastle", "hub", "plaza", "temple", "walls", "shantytown", "port"] as const;
const POPS = [25, 90, 300, 700, 1200, 3000, 4821, 6000, 9000, 14000];

export function fixtures(): CityParamsV1[] {
  const out: CityParamsV1[] = [{
    seed: "16827340012", name: "Brightwater", population: 4821, size: 23, coast: true, river: false, farms: true, citadel: false,
    urbanCastle: false, hub: true, plaza: true, temple: false, walls: true, shantytown: false, port: true, sea: 0.75,
  }];
  const rnd = lcg(20261118);
  for (let i = 1; i < 40; i++) {
    const f = Object.fromEntries(FLAGS.map((k, b) => [k, ((i >> (b % 6)) & 1) === 1 ? rnd() < 0.7 : rnd() < 0.3])) as Record<(typeof FLAGS)[number], boolean>;
    // Classes the contract allows: a coast always has a direction (except one fixture without one),
    // urbanCastle only matters with citadel, a port may lack water (it is then dropped).
    const p: CityParamsV1 = {
      seed: `fx${i}`, name: i % 7 === 0 ? "" : `Fixture ${i}`, population: POPS[i % POPS.length]!, size: 6 + (i % 90),
      ...f,
      ...(f.coast && i !== 13 ? { sea: Math.round(rnd() * 200) / 100 } : {}),
    };
    out.push(p);
  }
  return out;
}

test("planFromCityParams + planSettlement + generate succeed for 40 fixtures; farms is noted", () => {
  const reg = fullRegistries();
  const fx = fixtures();
  assert.equal(fx.length, 40);
  for (const k of FLAGS) assert.ok(fx.some((f) => f[k]) && fx.some((f) => !f[k]), `flag ${k} exercised both ways`);
  let villages = 0, towns = 0, ports = 0, walled = 0;
  for (const f of fx) {
    const req = planFromCityParams(f);
    assert.deepEqual(planFromCityParams(f), req, "pure");
    const plan = planSettlement(req);
    assert.ok(plan.ok, `${f.seed}: ${JSON.stringify(!plan.ok && plan.refusals)}`);
    if (!plan.ok) continue;
    if (f.farms) assert.ok(plan.notes.some((n) => n.startsWith("farms")), `${f.seed}: farms noted`);
    const r = generate(plan.input, { registries: reg });
    assert.ok(r.ok, `${f.seed}: ${JSON.stringify(!r.ok && r.refusals)}`);
    if (!r.ok) continue;
    assert.deepEqual(r.violations, [], f.seed);
    assert.deepEqual(validate(r.model), []);
    if (f.name !== "") assert.equal(r.model.name, f.name);
    if (plan.input.preset === "village") villages++; else towns++;
    if (req.port === true) ports++;
    if (Object.keys(r.model.walls).length > 0) walled++;
    if (f.coast) assert.ok(Object.values(r.model.water).some((w) => w.type === "sea"), `${f.seed}: coast`);
    if (f.river) assert.ok(Object.values(r.model.water).some((w) => w.type === "river"), `${f.seed}: river`);
  }
  assert.ok(villages > 5 && towns > 5 && ports > 0 && walled > 0, JSON.stringify({ villages, towns, ports, walled }));
});

test("the Brightwater example maps per §6.7", () => {
  const req = planFromCityParams(fixtures()[0]!);
  assert.equal(req.name, "Brightwater");
  assert.equal(req.population, 4821);
  assert.equal(req.water?.coast?.dir, 0.75);
  assert.equal(req.walls, "wall");
  assert.equal(req.approaches, 4);
  assert.equal(req.farms, true);
  assert.equal(req.port, true);
  assert.equal(req.water?.harbour, undefined, "P 4 821 < 5 000: no basin");
  assert.equal(req.temple, false);
});
