// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 1: planCity validation, one refusal test per §7.1 refusal kind (asserted by message).
import { test } from "node:test";
import assert from "node:assert/strict";
import { planCity } from "../src/index.ts";
import type { CityRequest } from "../src/index.ts";

const ok: CityRequest = { seed: "s", population: 50_000, year: 1890 };
function refused(over: Record<string, unknown>): string {
  const r = planCity({ ...ok, ...over } as CityRequest);
  assert.equal(r.ok, false);
  if (r.ok) throw new Error("unreachable");
  return r.refusals.map((x) => `${x.param ?? ""}: ${x.message}`).join(" | ");
}

test("valid request reaches the Step 2 stub", () => {
  assert.match(refused({}), /not-implemented: growth model \(Step 2\)/);
  assert.match(refused({ rail: { from: [0, 0.5, 1] }, planned: "force", style: "mixed", percees: 2 }), /not-implemented/);
});
test("population out of range", () => {
  assert.match(refused({ population: 0 }), /^population: /);
  assert.match(refused({ population: 1.5 }), /^population: /);
  assert.match(refused({ population: 500 }), /use planSettlement/);
});
test("P > 300 000 names capital-density", () => assert.match(refused({ population: 300_001 }), /population: .*capital-density/));
test("year out of range", () => {
  assert.match(refused({ year: 1299 }), /^year: year must be an integer in 1300\.\.1930/);
  assert.match(refused({ year: 1931 }), /^year: /);
  assert.match(refused({ year: 1800.5 }), /^year: /);
});
test("planned none with a core above 80 000", () => assert.match(refused({ population: 100_000, planned: "none" }), /planned: planned: "none" needs population ≤ 80000/));
test("rail.from out of range or too close", () => {
  assert.match(refused({ rail: { from: [] } }), /^rail\.from: .*1\.\.4/);
  assert.match(refused({ rail: { from: [0, 0.5, 1, 1.5, 0.25] } }), /^rail\.from: /);
  assert.match(refused({ rail: { from: [2.5] } }), /rail\.from\[0\]: direction must be a number in 0\.\.2/);
  assert.match(refused({ rail: { from: [0, 0.1] } }), /rail\.from\[1\]: .*at least 30° apart/);
  assert.match(refused({ rail: { from: [0.05, 1.95] } }), /30° apart/);
});
test("percees outside 0..3", () => {
  assert.match(refused({ percees: 4 }), /^percees: percees must be an integer in 0\.\.3/);
  assert.match(refused({ percees: -1 }), /^percees: /);
});
test("strategy village is refused", () => assert.match(refused({ strategy: "village" }), /strategy: .*no villages/));
test("planSettlement refusals apply to the core request", () => {
  assert.match(refused({ port: true }), /port: a port needs water/);
  assert.match(refused({ culture: "nowhere" }), /culture: unknown culture/);
  assert.match(refused({ bogus: 1 }), /unknown field "bogus"/);
});
