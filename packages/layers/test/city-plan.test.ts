// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 1: planCity validation, one refusal test per §7.1 refusal kind (asserted by message).
import { test } from "node:test";
import assert from "node:assert/strict";
import { planCity } from "../src/index.ts";
import { splitPopulation, coreShare } from "../src/planner/city.ts";
import type { CityRequest } from "../src/index.ts";

const ok: CityRequest = { seed: "s", population: 50_000, year: 1890 };
function refused(over: Record<string, unknown>): string {
  const r = planCity({ ...ok, ...over } as CityRequest);
  assert.equal(r.ok, false);
  if (r.ok) throw new Error("unreachable");
  return r.refusals.map((x) => `${x.param ?? ""}: ${x.message}`).join(" | ");
}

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

// ---- Step 2: the §7.2 split -------------------------------------------------------------------
function plan(over: Record<string, unknown>) {
  const r = planCity({ ...ok, ...over } as CityRequest);
  if (!r.ok) throw new Error("refused: " + JSON.stringify(r.refusals));
  return r;
}
const popOf = (r: ReturnType<typeof plan>, layer: string): number | undefined => (r.input.params?.[layer] as { population?: number } | undefined)?.population;

test("split invariants over P x year x flags", () => {
  let withPlanned = 0, without = 0, industryFolded = 0;
  for (const P of [800, 3_000, 10_000, 40_000, 100_000, 300_000]) for (const capital of [false, true]) for (const industrial of [false, true]) for (const port of [false, true]) for (const planned of ["auto", "force", "none"] as const) {
    let prevCore = Infinity;
    for (let year = 1800; year <= 1930; year += 10) {
      const s = splitPopulation({ P, year, capital, port, industrial, planned, baroqueRoll: () => false });
      if (!s.ok) { assert.ok(planned === "none" || P > 80_000, "only none or an overlarge core refuses"); continue; }
      assert.equal(s.core + s.planned, P);
      assert.ok(s.core <= 80_000);
      if (planned === "auto" || planned === "none") { if (s.planned > 0) assert.ok(s.planned >= 3_000); }
      if (planned === "force") assert.ok(s.planned >= Math.round(0.2 * P));
      if (planned === "none") assert.equal(s.planned, 0);
      if (planned !== "force") { assert.ok(s.core <= prevCore, `core non-increasing P ${P} y ${year}`); prevCore = s.core; }
      if (s.planned > 0) withPlanned++; else without++;
      if (s.industryShare > 0) { industryFolded++; assert.ok(year >= 1850); }
    }
  }
  assert.ok(withPlanned > 50 && without > 20 && industryFolded > 20);
  assert.equal(coreShare(1850, false, false), 0.55);
  assert.ok(Math.abs(coreShare(1865, false, false) - 0.45) < 1e-9);
  assert.ok(Math.abs(coreShare(1930, true, true) - 0.12) < 1e-9);
});

test("no planned layer: small remainder, or an early year", () => {
  const r = plan({ population: 4_000, year: 1810 });  // R = 400 < 3 000
  assert.equal(r.input.preset, "town");
  assert.equal(popOf(r, "town"), 4_000);
  assert.equal(r.input.params?.["planned"], undefined);
  assert.ok(r.notes.some((n) => n.startsWith("shares: core 100%")));
  assert.equal(plan({ population: 50_000, year: 1790 }).input.preset, "town");
  assert.equal(popOf(plan({ population: 80_000, year: 1600 }), "town"), 80_000);
  assert.match(refused({ population: 90_000, year: 1790 }), /population: .*core holds at most/);
});

test("ring city: core and planned layers, eras, frame, preset", () => {
  const r = plan({ population: 100_000, year: 1880, style: "grid" });
  assert.equal(r.input.preset, "planned-city");
  assert.equal(popOf(r, "town"), 35_000);
  assert.deepEqual(r.input.params?.["planned"], { population: 65_000, style: "grid", percees: 0, patchwork: true, capital: false, port: false, culture: "western-european", townPopulation: 100_000 });
  assert.deepEqual(r.input.era, { base: { from: 1100, to: 1880 }, town: { from: 1100, to: 1840 }, planned: { from: 1840, to: 1880 } });
  const f = r.input.frame!;
  assert.ok(f.maxX - f.minX >= 600 && f.maxX - f.minX <= 24_000);
  assert.deepEqual(plan({ population: 100_000, year: 1880, style: "grid" }).input, r.input);
  assert.deepEqual(plan({ population: 100_000, year: 1835 }).input.era?.["planned"], { from: 1835, to: 1835 });
});

test("percees default: none before 1853, capital 2, P >= 150 000 one, override wins", () => {
  const pc = (o: Record<string, unknown>) => (plan(o).input.params?.["planned"] as { percees: number }).percees;
  assert.equal(pc({ population: 100_000, year: 1850, capital: true }), 0);
  assert.equal(pc({ population: 100_000, year: 1900, capital: true }), 2);
  assert.equal(pc({ population: 200_000, year: 1900 }), 1);
  assert.equal(pc({ population: 100_000, year: 1900 }), 0);
  assert.equal(pc({ population: 100_000, year: 1900, capital: true, percees: 3 }), 3);
});

test("folded industry share and recorded-only flags appear in notes", () => {
  const r = plan({ population: 100_000, year: 1900, industrial: true, port: true, canals: true, rail: { from: [0, 1] }, water: { coast: { dir: 0 } } });
  assert.ok(r.notes.some((n) => n.startsWith("industry-share-folded: 35%")));
  for (const n of ["rail recorded for M3b", "industrial recorded for M3b", "canals recorded for M3b"]) assert.ok(r.notes.includes(n), n);
  assert.equal(popOf(r, "town"), 20_000);  // 0.25 - 0.05 (industrial)
  assert.ok(plan({ population: 100_000, year: 1900 }).notes.some((n) => n.startsWith("industry-share-folded: 10%")));
  assert.ok(!plan({ population: 100_000, year: 1840 }).notes.some((n) => n.startsWith("industry-share")));
});

test("planned force and none", () => {
  const f = plan({ population: 4_000, year: 1810, planned: "force" });
  assert.equal(f.input.preset, "planned-city");
  assert.equal(popOf(f, "planned"), 800);
  assert.equal(popOf(f, "town"), 3_200);
  const n = plan({ population: 60_000, year: 1920, planned: "none" });
  assert.equal(n.input.preset, "town");
  assert.equal(popOf(n, "town"), 60_000);
});

test("baroque roll frequency over 200 seeds, and force", () => {
  const count = (o: Record<string, unknown>) => {
    let n = 0;
    for (let i = 0; i < 200; i++) if ((plan({ ...o, seed: "b" + i, year: 1760 }).input.params?.["planned"] as { style?: string } | undefined)?.style === "baroque") n++;
    return n;
  };
  const cap = count({ population: 20_000, capital: true });
  const large = count({ population: 20_000 });
  const small = count({ population: 10_000 });
  assert.ok(cap >= 70 && cap <= 130, `capital ${cap}/200`);
  assert.ok(large >= 12 && large <= 50, `large ${large}/200`);
  assert.equal(small, 0);
  const b = plan({ population: 10_000, planned: "force", year: 1760, style: "grid", percees: 2 });
  assert.equal(popOf(b, "town"), 8_000);
  assert.equal(popOf(b, "planned"), 2_000);
  assert.deepEqual((b.input.params?.["planned"] as { style: string; percees: number }).style, "baroque");
  assert.equal((b.input.params?.["planned"] as { percees: number }).percees, 0);
  assert.deepEqual(b.input.era?.["planned"], { from: 1700, to: 1760 });
  assert.ok(b.notes.some((x) => x.startsWith("baroque roll")));
  assert.ok(b.notes.some((x) => x.startsWith("industry-share")) === false);
});

test("style auto draws from the planner stream and is stable", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 60; i++) seen.add((plan({ population: 100_000, year: 1890, seed: "st" + i }).input.params?.["planned"] as { style: string }).style);
  assert.deepEqual([...seen].sort(), ["grid", "mixed", "radial"]);
});

// ---- Step 25: §7.1 patchwork (Amendment 3) --------------------------------------------------------
test("patchwork auto: non-capital and year >= 1850, never baroque; explicit values honoured", () => {
  const pw = (over: Record<string, unknown>): boolean | undefined => (plan(over).input.params?.["planned"] as { patchwork?: boolean } | undefined)?.patchwork;
  assert.equal(pw({ population: 100_000, year: 1890 }), true);
  assert.equal(pw({ population: 100_000, year: 1890, patchwork: "auto" }), true);
  assert.equal(pw({ population: 100_000, year: 1890, capital: true }), false);
  assert.equal(pw({ population: 100_000, year: 1849, planned: "force", style: "grid" }), false);
  assert.equal(pw({ population: 100_000, year: 1890, patchwork: false }), false);
  assert.equal(pw({ population: 100_000, year: 1890, capital: true, patchwork: true }), true);
  const b = plan({ population: 10_000, planned: "force", year: 1760, patchwork: true });
  assert.equal((b.input.params?.["planned"] as { style: string; patchwork: boolean }).style, "baroque");
  assert.equal((b.input.params?.["planned"] as { patchwork: boolean }).patchwork, false);
  assert.ok(b.notes.some((x) => x.startsWith("patchwork: ignored")));
  assert.match(refused({ patchwork: "yes" }), /^patchwork: /);
});
