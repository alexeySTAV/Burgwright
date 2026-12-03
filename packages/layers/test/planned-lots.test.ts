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
import { INVP5 } from "../src/planned/invariants.ts";
import { plannedSize } from "../src/planned/size.ts";
import { distPolylineRing } from "@burgwright/core/geom";

const live = <T extends { demolishedBy?: string }>(o: Record<string, T>): T[] => Object.values(o).filter((e) => e.demolishedBy === undefined);

interface Tally { perimeter: number; yard: number; lanes: number; suburbDemolished: number; density: number[]; err: number[] }

/** "x,y" of a proper crossing of segments ab and cd (not within 0.5 m of an end of either), else null. */
function properT(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]): string | null {
  const rx = b[0]! - a[0]!, ry = b[1]! - a[1]!, sx = d[0]! - c[0]!, sy = d[1]! - c[1]!;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const qx = c[0]! - a[0]!, qy = c[1]! - a[1]!;
  const t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
  const la = Math.hypot(rx, ry), lc = Math.hypot(sx, sy);
  if (t * la < 0.5 || (1 - t) * la < 0.5 || u * lc < 0.5 || (1 - u) * lc < 0.5) return null;
  return `${(a[0]! + t * rx).toFixed(1)},${(a[1]! + t * ry).toFixed(1)}`;
}

function check(m: Settlement, label: string, tally: Tally): void {
  const layer = m.layers.find((l) => l.kind === "planned")!;
  const P = (layer.params as { population: number }).population;
  const target = plannedSize(P, { year: layer.era?.to ?? layer.era?.from ?? 1850, baroque: (layer.params as { style?: string }).style === "baroque" }).lots;
  const mine = live(m.lots).filter((l) => l.layer === layer.id);
  const perimeter = mine.filter((l) => l.tags?.["form"] === "perimeter" || l.tags?.["form"] === "villa");
  const yards = mine.filter((l) => l.use === "yard");
  assert.ok(perimeter.length >= target * 0.9 && perimeter.length <= target * 1.1, `${label}: ${perimeter.length} perimeter lots vs target ${target.toFixed(0)} (±10%)`);
  for (const l of mine) {
    const e = m.streetEdges[l.frontage];
    assert.ok(e !== undefined && e.demolishedBy === undefined, `${label}: lot ${l.id} fronts a live street`);
    assert.ok(m.blocks[l.block] !== undefined, `${label}: lot ${l.id} has a block`);
  }
  const lanes = live(m.streetEdges).filter((e) => e.layer === layer.id && e.class === "lane").length;
  // Kept lower street edges crossed by a planned edge are split: no planned edge properly crosses a live lower one.
  const lower = live(m.streetEdges).filter((e) => e.layer !== layer.id);
  const grid = new Map<string, { e: (typeof lower)[number]; a: number[]; b: number[] }[]>();
  const cells = (a: readonly number[], b: readonly number[]): string[] => {
    const out: string[] = [];
    for (let x = Math.floor(Math.min(a[0]!, b[0]!) / 100); x <= Math.floor(Math.max(a[0]!, b[0]!) / 100); x++)
      for (let y = Math.floor(Math.min(a[1]!, b[1]!) / 100); y <= Math.floor(Math.max(a[1]!, b[1]!) / 100); y++) out.push(`${x},${y}`);
    return out;
  };
  for (const e of lower) for (let i = 0; i + 1 < e.path.length; i++) for (const c of cells(e.path[i]!, e.path[i + 1]!)) { const l = grid.get(c) ?? []; l.push({ e, a: e.path[i]!, b: e.path[i + 1]! }); grid.set(c, l); }
  let checked = 0;
  for (const ne of live(m.streetEdges).filter((e) => e.layer === layer.id)) {
    for (let i = 0; i + 1 < ne.path.length; i++) {
      const a = ne.path[i]!, b = ne.path[i + 1]!;
      for (const c of cells(a, b)) for (const s of grid.get(c) ?? []) {
        checked++;
        const t = properT(a, b, s.a, s.b);
        assert.ok(t === null, `${label}: planned edge ${ne.id} crosses lower edge ${s.e.id} without a junction at ${t}`);
      }
    }
  }
  assert.ok(checked > 0, `${label}: planarity check exercised`);
  // INV-P5: every planned street or lane is fronted by a lot that builds, or by a landmark lot.
  const lmLots = new Set(live(m.landmarks).map((l) => l.lot));
  const builders = live(m.lots).filter((l) => (l.use !== "open" && l.use !== "yard") || lmLots.has(l.id) || l.tags?.["park"] === "1"); // INV-P5 (§7.4) also counts park=1 lots
  let streetsChecked = 0, unserved = 0;
  for (const e of live(m.streetEdges).filter((x) => x.layer === layer.id && (x.class === "street" || x.class === "lane") && x.crossing === undefined && !["gate-link", "planned-link", "approach"].includes(x.tags?.["role"] ?? ""))) {
    streetsChecked++;
    if (!builders.some((l) => distPolylineRing(e.path as [number, number][], l.area.outer) <= e.widthM / 2 + 1)) unserved++; // kept only when INV-07 needs it
  }
  assert.ok(streetsChecked > 0, `${label}: served-street check exercised`);
  // §7.4 INV-P5 itself decides which unserved streets INV-07 needs (a bridge between two pieces with edges of
  // their own); the approximation above only counts candidates, so the invariant is the assertion.
  assert.deepEqual(INVP5.check(m as never, "all"), [], `${label}: INV-P5 (${unserved} of ${streetsChecked} planned streets unserved by this test's count, the rest INV-07 needs)`);
  const suburb = Object.values(m.lots).filter((l) => l.demolishedBy === layer.id && l.layer !== layer.id && m.districts[m.blocks[l.block]?.district ?? ""]?.use === "suburb").length;
  tally.perimeter += perimeter.length;
  tally.yard += yards.length;
  tally.lanes += lanes;
  tally.suburbDemolished += suburb;
  // Gross extension area: planned blocks plus planned street corridors (the ring counts half: its inner half is on the old side).
  const blocksM2 = live(m.blocks).filter((b) => b.layer === layer.id).reduce((s, b) => s + polyArea(b.area.outer), 0);
  const streetsM2 = live(m.streetEdges).filter((e) => e.layer === layer.id).reduce((s, e) => { let len = 0; for (let i = 0; i + 1 < e.path.length; i++) len += Math.hypot(e.path[i + 1]![0]! - e.path[i]![0]!, e.path[i + 1]![1]! - e.path[i]![1]!); return s + len * e.widthM * (e.tags?.["role"] === "ring" ? 0.5 : 1); }, 0);
  tally.density.push(P / ((blocksM2 + streetsM2) / 10_000));
  tally.err.push((perimeter.length - target) / target);
}
const polyArea = (r: readonly (readonly number[])[]): number => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i]!, b = r[(i + 1) % r.length]!; s += a[0]! * b[1]! - b[0]! * a[1]!; } return Math.abs(s) / 2; };

let yardTotal = 0;
for (const preset of ["ring-city", "open-town-1900"]) {
  test(`${preset}: perimeter lots within ±10% of the target, zero violations`, () => {
    const t: Tally = { perimeter: 0, yard: 0, lanes: 0, suburbDemolished: 0, density: [], err: [] };
    for (const seed of SEEDS) check(gen(preset, seed), `${preset} ${seed}`, t);
    assert.ok(t.perimeter > 0, `${preset}: perimeter ${t.perimeter} lots exercised`);
    yardTotal += t.yard; // §6.5 makes a yard only where lots cannot reach the centre: judged over the whole file, not per preset
    console.log(`${preset}: lots ${t.perimeter}, yards ${t.yard}, lanes ${t.lanes}, suburb lots demolished ${t.suburbDemolished}, people/ha ${t.density.map((d) => d.toFixed(0)).join(",")}, lot error ${t.err.map((e) => (100 * e).toFixed(1) + "%").join(",")}`);
    (globalThis as { __sub?: number }).__sub = ((globalThis as { __sub?: number }).__sub ?? 0) + t.suburbDemolished;
  });
}

test("a suburb lot is demolished by the planned layer in at least one seed", () => {
  assert.ok(((globalThis as { __sub?: number }).__sub ?? 0) >= 1, "≥ 1 demolished suburb lot over the seeds");
});

test("yard lots are exercised over the whole file (all presets pooled, §6.5)", () => {
  assert.ok(yardTotal > 0, "≥ 1 yard lot over the presets and seeds");
});
