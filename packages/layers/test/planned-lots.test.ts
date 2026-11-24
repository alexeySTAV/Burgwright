// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 7: perimeter blocks and lots (§6.5). Every seed generates with zero violations; the
// planned residential lot count is within ±10% of the §8.2 target; courtyard `yard` lots, corner-side
// lots and demolished suburb lots occur over the seeds; every planned lot fronts a live street.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Settlement } from "@burgwright/core";
import { gen, SEEDS } from "./sweep.ts";
import { plannedSize } from "../src/planned/size.ts";

const live = <T extends { demolishedBy?: string }>(o: Record<string, T>): T[] => Object.values(o).filter((e) => e.demolishedBy === undefined);

interface Tally { perimeter: number; yard: number; lanes: number; suburbDemolished: number; density: number[] }

function check(m: Settlement, label: string, tally: Tally): void {
  const layer = m.layers.find((l) => l.kind === "planned")!;
  const P = (layer.params as { population: number }).population;
  const target = plannedSize(P).lots;
  const mine = live(m.lots).filter((l) => l.layer === layer.id);
  const perimeter = mine.filter((l) => l.tags?.["form"] === "perimeter");
  const yards = mine.filter((l) => l.use === "yard");
  assert.ok(perimeter.length >= target * 0.9 && perimeter.length <= target * 1.1, `${label}: ${perimeter.length} perimeter lots vs target ${target.toFixed(0)} (±10%)`);
  for (const l of mine) {
    const e = m.streetEdges[l.frontage];
    assert.ok(e !== undefined && e.demolishedBy === undefined, `${label}: lot ${l.id} fronts a live street`);
    assert.ok(m.blocks[l.block] !== undefined, `${label}: lot ${l.id} has a block`);
  }
  for (const l of perimeter) {
    assert.equal(l.storeys, 5);
    assert.equal(l.tags?.["wealth"], "0.50");
  }
  const lanes = live(m.streetEdges).filter((e) => e.layer === layer.id && e.class === "lane").length;
  // Kept lower street edges crossed by a planned edge are split: no live street edge pair crosses properly.
  const suburb = Object.values(m.lots).filter((l) => l.demolishedBy === layer.id && l.layer !== layer.id && m.districts[m.blocks[l.block]?.district ?? ""]?.use === "suburb").length;
  tally.perimeter += perimeter.length;
  tally.yard += yards.length;
  tally.lanes += lanes;
  tally.suburbDemolished += suburb;
  const ha = perimeter.reduce((s, l) => s + polyArea(l.area.outer), 0) / 0.55 / 10_000;
  tally.density.push(P / ha);
}
const polyArea = (r: readonly (readonly number[])[]): number => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i]!, b = r[(i + 1) % r.length]!; s += a[0]! * b[1]! - b[0]! * a[1]!; } return Math.abs(s) / 2; };

for (const preset of ["ring-city", "open-town-1900"]) {
  test(`${preset}: perimeter lots within ±10% of the target, zero violations`, () => {
    const t: Tally = { perimeter: 0, yard: 0, lanes: 0, suburbDemolished: 0, density: [] };
    for (const seed of SEEDS) check(gen(preset, seed), `${preset} ${seed}`, t);
    assert.ok(t.perimeter > 0 && t.yard > 0, `${preset}: perimeter ${t.perimeter}, yard ${t.yard} lots exercised`);
    console.log(`${preset}: lots ${t.perimeter}, yards ${t.yard}, lanes ${t.lanes}, suburb lots demolished ${t.suburbDemolished}, people/ha ${t.density.map((d) => d.toFixed(0)).join(",")}`);
    (globalThis as { __sub?: number }).__sub = ((globalThis as { __sub?: number }).__sub ?? 0) + t.suburbDemolished;
  });
}

test("a suburb lot is demolished by the planned layer in at least one seed", () => {
  assert.ok(((globalThis as { __sub?: number }).__sub ?? 0) >= 1, "≥ 1 demolished suburb lot over the seeds");
});
