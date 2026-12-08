// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 28e3c, 28k (§6.5.1, §7.4, FR-32): the final land-first lot/block repair pass leaves no INV-L1/L2/L3 violation
// on the land-first presets (s0–s19 at BURGWRIGHT_SWEEP_SEEDS=20; city capped at 6 seeds), and the pass exercised
// each of its repairs (block overlap, lot overlap, uncovered land) on at least one case.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { generate, validate } from "@burgwright/core";
import { fullRegistries } from "./helpers.ts";
import { SEEDS } from "./sweep.ts";
import { polygonArea } from "@burgwright/core/geom";
import type { Polygon } from "@burgwright/core/geom";
import type { Block, Lot, StreetEdge } from "@burgwright/core";
import { ribbonRange } from "../src/tuning.ts";
import { check, repairLandFirst, repairTotals } from "../src/shared/landfirst/repair.ts";

const PRESETS = ["town", "walled-town", "river-town", "confluence-town", "port-town", "city"];
const L = new Set(["INV-L1", "INV-L2", "INV-L3"]);
/** BURGWRIGHT_REPAIR_SEEDS="s0,s1,…" runs those seeds only (to split the 20-seed gate into short runs). */
const ONLY = process.env["BURGWRIGHT_REPAIR_SEEDS"]?.split(",");
const rect = (x0: number, y0: number, x1: number, y1: number): Polygon => ({ outer: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });

test("landfirst-repair: block overlap, lot overlap, lot outside its block and free land on a synthetic case", () => {
  const blk = (id: string, area: Polygon): Block => ({ id, layer: "town", origin: "generated", area });
  const lot = (id: string, block: string, area: Polygon): Lot => ({ id, layer: "town", origin: "generated", area, block, frontage: "e1", use: "residential", buildings: "derived", density: 0.5 });
  const blocks = [blk("b1", rect(0, 0, 20, 20)), blk("b2", rect(15, 0, 35, 20))];
  // l1 and l2 overlap on 9..10; 10..20 × 15..20 is free; l3 reaches into b1 (b2 loses 15..20 to b1).
  const lots = [lot("l1", "b1", rect(0, 0, 10, 20)), lot("l2", "b1", rect(9, 0, 20, 15)), lot("l3", "b2", rect(15, 0, 35, 20))];
  const edges = [{ id: "e1", path: [[-5, -3], [40, -3]] } as unknown as StreetEdge];
  let n = 0;
  const st = repairLandFirst({ blocks, lots, edges, keep: new Set(), newBlockId: () => `nb${n++}` });
  const A = (id: string): number => polygonArea(lots.find((l) => l.id === id)!.area as Polygon);
  assert.equal(polygonArea(blocks.find((b) => b.id === "b2")!.area as Polygon), 300, "b2 loses the overlap to b1 (equal areas → id order)");
  assert.equal(A("l1"), 200, "l1 (larger, same frontage distance) keeps the overlap");
  assert.equal(A("l2"), 200, "l2 loses the overlap and takes the free land behind it");
  assert.equal(A("l3"), 300, "l3 is clipped to its block");
  assert.ok(st.blockOverlaps === 1 && st.lotOverlaps === 1 && st.lotsClipped === 1 && st.uncovered === 1, JSON.stringify(st));
  assert.deepEqual(check(blocks, lots), []);
});

// Step 28k: the final pass is total. Each failure class that escaped the old end check, as a case of its own.
test("landfirst-repair: quantization overlaps of many-vertex lots leave no residual (city s2, walled-town s9, port-town s13)", () => {
  // The lot pairs and their block as the old pass left them (INV-L1 0.5–1.5 m² after the 0.1 m rounding).
  const cases = JSON.parse(readFileSync(new URL("./fixtures/landfirst-repair-28k.json", import.meta.url), "utf8")) as { case: string; block: Block; lots: Lot[] }[];
  assert.ok(cases.some((c) => c.lots.some((l) => (l.area as Polygon).outer.length > 150)), "no many-vertex lot in the fixture");
  for (const c of cases) {
    const blocks = [c.block], lots = c.lots;
    const a0 = lots.map((l) => polygonArea(l.area as Polygon));
    assert.ok(check(blocks, lots).some((m) => m.startsWith("INV-L1")), `${c.case}: the fixture should overlap`);
    let n = 0;
    const st = repairLandFirst({ blocks, lots, edges: [], keep: new Set(), newBlockId: () => `nb${n++}` });
    assert.deepEqual(st.residual, [], c.case);
    assert.deepEqual(check(blocks, lots), [], c.case);
    assert.equal(lots.length, 2, `${c.case}: both lots kept`);
    lots.forEach((l, i) => assert.ok(polygonArea(l.area as Polygon) > 0.97 * a0[i]!, `${c.case}: ${l.id} ${polygonArea(l.area as Polygon)} of ${a0[i]}`));
  }
});

test("landfirst-repair: a lot with a neck (a slot under the 0.1 m grid) overlapping its neighbour leaves no residual", () => {
  const blk = (id: string, area: Polygon): Block => ({ id, layer: "town", origin: "generated", area });
  const lot = (id: string, area: Polygon): Lot => ({ id, layer: "town", origin: "generated", area, block: "b1", frontage: "e1", use: "residential", buildings: "derived", density: 0.5 });
  for (const w of [0.05, 0.1, 0.3]) {
    // A: a 20 m square with a slot of width w down to y = 5 (its ring comes back w from itself); B sits across the slot.
    const A = lot("la", { outer: [[0, 0], [20, 0], [20, 20], [10 + w, 20], [10 + w, 5], [10, 5], [10, 20], [0, 20]] });
    const B = lot("lb", rect(9, 15, 11, 25));
    const blocks = [blk("b1", rect(0, 0, 20, 25))], lots = [A, B];
    let n = 0;
    const st = repairLandFirst({ blocks, lots, edges: [], keep: new Set(), newBlockId: () => `nb${n++}` });
    assert.deepEqual(st.residual, [], `slot ${w}`);
    assert.deepEqual(check(blocks, lots), [], `slot ${w}`);
    assert.ok(lots.length >= 1 && st.lotOverlaps + st.finalCuts + st.finalMerges + st.lotsSimplified > 0, `slot ${w}: nothing repaired ${JSON.stringify(st)}`);
  }
});

for (const preset of PRESETS) {
  const seeds = ONLY ?? (preset === "city" ? SEEDS.slice(0, 6) : SEEDS);
  test(`landfirst-repair: no INV-L1/L2/L3 on ${preset} ${seeds[0]}–${seeds[seeds.length - 1]}`, () => {
    for (const seed of seeds) {
      const residual0 = repairTotals.residual, runs0 = repairTotals.runs;
      const r = generate({ preset, seed }, { registries: fullRegistries() });
      assert.equal(r.ok, true, `${preset} ${seed}: refused`);
      if (!r.ok) return;
      const bad = [...r.violations, ...validate(r.model)].filter((v) => L.has((v as { invariant?: string }).invariant ?? "")).map((v) => v.message);
      assert.deepEqual(bad, [], `${preset} ${seed}`);
      assert.ok(repairTotals.runs > runs0, `${preset} ${seed}: the repair pass did not run`);
      assert.equal(repairTotals.residual, residual0, `${preset} ${seed}: residual.length must be 0 (the pass's own check found issues)`);
    }
  });
}

test("landfirst-repair: every repair exercised", () => {
  assert.ok(repairTotals.blockOverlaps > 0, `block overlaps repaired ${repairTotals.blockOverlaps}`);
  assert.ok(repairTotals.lotOverlaps > 0, `lot overlaps repaired ${repairTotals.lotOverlaps}`);
  assert.ok(repairTotals.uncovered + repairTotals.blocksCut > 0, `uncovered land repaired ${repairTotals.uncovered} + ${repairTotals.blocksCut}`);
  assert.ok(repairTotals.lotsClipped > 0, `lots clipped ${repairTotals.lotsClipped}`);
});

// Step 28e5c2: ribbon lots stay valid when resized (INV-05/06/L1) at the corners of the ribbon range.
test("landfirst-repair: ribbons at the corners of the width × depth range raise no INV-05/06/L1", () => {
  const saved = { ...ribbonRange };
  const cases: [string, [number, number], [number, number]][] = [["narrow-shallow", [9, 14], [24, 34]], ["wide-shallow", [15, 17], [24, 34]], ["deep", [10, 14], [40, 56]], ["wide-deep", [12, 14], [34, 48]]];
  const seeds = ONLY ?? ["s0", "s1", "s2"];
  let ribbonLots = 0;
  try {
    for (const [name, w, d] of cases) for (const preset of ["port-town", "river-town", "confluence-town", "city"]) for (const seed of seeds) {
      if (preset === "city" && seed !== seeds[0]) continue;
      ribbonRange.w = w; ribbonRange.d = d;
      const r = generate({ preset, seed }, { registries: fullRegistries() });
      assert.equal(r.ok, true, `${name} ${preset} ${seed}: refused`);
      if (!r.ok) return;
      const bad = [...r.violations, ...validate(r.model)].filter((v) => ["INV-05", "INV-06", "INV-L1"].includes((v as { invariant?: string }).invariant ?? "")).map((v) => v.message);
      assert.deepEqual(bad, [], `${name} ${preset} ${seed}`);
      ribbonLots += Object.values(r.model.districts).filter((x) => (x as { use?: string }).use === "suburb").length;
    }
  } finally { ribbonRange.w = saved.w; ribbonRange.d = saved.d; }
  assert.ok(ribbonLots > 0, "no suburb district generated: ribbons not exercised");
});
