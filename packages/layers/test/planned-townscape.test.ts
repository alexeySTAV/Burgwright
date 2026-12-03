// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 11: planned landmarks, wealth, storeys, villas and districts (§6.9). On ring-city every seed
// has a square, park, church and theatre; ring lots are richer than outer lots by >= 0.2 on average; a
// villa exists (year >= 1860); villas stay <= 15%; planned districts exist with use extension.
import { test } from "node:test";
import assert from "node:assert/strict";
import { areaCentroid, pointInPolygon, polygonArea } from "@burgwright/core/geom";
import { gen, SEEDS } from "./sweep.ts";

const live = <T extends { demolishedBy?: string }>(o: Record<string, T>): T[] => Object.values(o).filter((e) => e.demolishedBy === undefined);
const mean = (a: number[]): number => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);

test("ring-city: landmarks, wealth gradient, villas, districts", () => {
  let villas = 0, resTotal = 0;
  const ringAll: number[] = [], outerAll: number[] = [];
  const tally: Record<string, number> = {};
  for (const seed of SEEDS) {
    const m = gen("ring-city", seed);
    const layer = m.layers.find((l) => l.kind === "planned")!;
    const year = layer.era?.to ?? layer.era?.from ?? 1850;
    const lots = live(m.lots).filter((l) => l.layer === layer.id);
    const lms = live(m.landmarks).filter((l) => l.layer === layer.id);
    const of = (t: string) => lms.filter((l) => l.type === t);
    for (const t of ["square", "park", "church", "theatre"]) assert.ok(of(t).length >= 1, `${seed}: ≥ 1 ${t}`);
    for (const t of new Set(lms.map((l) => l.type))) tally[t] = (tally[t] ?? 0) + of(t).length;
    for (const l of lms) {
      const lot = m.lots[l.lot ?? ""];
      assert.ok(lot !== undefined && lot.layer === layer.id, `${seed}: landmark ${l.id} sits on its own planned lot`);
      assert.ok(l.footprint !== undefined, `${seed}: landmark ${l.id} has a footprint`);
      if (l.type !== "park" && l.type !== "square") assert.ok(pointInPolygon(areaCentroid(l.footprint!), lot.area), `${seed}: footprint of ${l.id} in its lot`);
    }
    assert.equal(new Set(lms.map((l) => l.lot)).size, lms.length, `${seed}: one landmark per lot`);
    const res = lots.filter((l) => l.use === "residential" && (l.tags?.["form"] === "perimeter" || l.tags?.["form"] === "villa") && l.tags?.["wealth"] !== undefined && l.tags?.["margin"] === undefined);
    const ringLots = res.filter((l) => m.streetEdges[l.frontage]?.tags?.["role"] === "ring").map((l) => Number(l.tags!["wealth"]));
    const outer = res.filter((l) => m.streetEdges[l.frontage]?.tags?.["role"] === undefined || m.streetEdges[l.frontage]?.tags?.["role"] === "planned").map((l) => Number(l.tags!["wealth"]));
    assert.ok(outer.length > 0, `${seed}: outer lots exercised`);
    ringAll.push(...ringLots); outerAll.push(...outer);
    // Some seeds have no lots on the ring (landmarks, water); the gradient is asserted where they exist.
    if (ringLots.length >= 5) assert.ok(mean(ringLots) - mean(outer) >= 0.2, `${seed}: ring ${mean(ringLots).toFixed(2)} vs outer ${mean(outer).toFixed(2)}`);
    const v = res.filter((l) => l.tags?.["form"] === "villa");
    assert.ok(v.length <= 0.15 * res.length, `${seed}: villas ≤ 15%`);
    for (const l of res) assert.ok(l.storeys! >= 2 && l.storeys! <= 7, `${seed}: storeys in 2..7`);
    villas += v.length; resTotal += res.length;
    const ds = live(m.districts).filter((d) => d.layer === layer.id);
    assert.ok(ds.some((d) => d.use === "extension" && d.wealth !== undefined), `${seed}: an extension district with wealth`);
    assert.ok(ds.some((d) => d.use === "park"), `${seed}: a park district`);
  }
  assert.ok(ringAll.length > 0 && mean(ringAll) - mean(outerAll) >= 0.2, `ring ${mean(ringAll).toFixed(2)} (${ringAll.length} lots) vs outer ${mean(outerAll).toFixed(2)}`);
  if (SEEDS.length > 0) assert.ok(villas >= 1, "≥ 1 villa over the seeds (year ≥ 1860)");
  console.log(`ring-city townscape: ${JSON.stringify(tally)}, villas ${villas}/${resTotal}, ring lots ${ringAll.length} wealth ${mean(ringAll).toFixed(2)} vs outer ${mean(outerAll).toFixed(2)}`);
});

// Amendment 1: one connected villa district of 5-10% of planned residential lots, parks of >= 2 ha, a church.
test("open-town-1900: one villa quarter, parks >= 2 ha, a church", () => {
  const seeds = SEEDS.slice(0, 3);
  let villaSeeds = 0;
  for (const seed of seeds) {
    const m = gen("open-town-1900", seed);
    const layer = m.layers.find((l) => l.kind === "planned")!;
    const lots = live(m.lots).filter((l) => l.layer === layer.id);
    const res = lots.filter((l) => l.use === "residential" && l.tags?.["landmark"] === undefined && l.tags?.["margin"] === undefined && (l.tags?.["form"] === "perimeter" || l.tags?.["form"] === "villa"));
    const villas = res.filter((l) => l.tags?.["form"] === "villa");
    assert.equal(lots.filter((l) => l.tags?.["form"] === "villa").length, villas.length, `${seed}: no villas outside residential lots`);
    if (villas.length > 0) {
      villaSeeds++;
      // §6.9 (Amendment 5): the share is counted before the pair merge; a merged villa lot records how many lots it replaced.
      const pre = (l: (typeof res)[number]): number => Number(l.tags?.["villaLots"] ?? "1");
      const vN = villas.reduce((s, l) => s + pre(l), 0), rN = res.reduce((s, l) => s + pre(l), 0);
      const share = vN / rN;
      assert.ok(share >= 0.045 && share <= 0.105, `${seed}: villas ${vN}/${rN} (before merging) = ${share.toFixed(3)}`);
      // Connected: villa lots chained by gaps of at most one street width (40 m).
      const parent = villas.map((_, i) => i);
      const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
      const close = (a: number, b: number): boolean => villas[a]!.area.outer.some((p) => villas[b]!.area.outer.some((q) => Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!) <= 40));
      for (let i = 0; i < villas.length; i++) for (let j = i + 1; j < villas.length; j++) if (find(i) !== find(j) && close(i, j)) parent[find(i)] = find(j);
      assert.equal(new Set(villas.map((_, i) => find(i))).size, 1, `${seed}: one connected villa district`);
      const vd = live(m.districts).filter((d) => d.layer === layer.id && d.use === "villas");
      assert.ok(vd.length >= 1, `${seed}: a villas district`);
    }
    // Parks: lots sharing a parkOf sum to >= 2 ha.
    const parkLots = lots.filter((l) => l.tags?.["park"] === "1");
    const byPark = new Map<string, number>();
    for (const l of parkLots) byPark.set(l.tags!["parkOf"]!, (byPark.get(l.tags!["parkOf"]!) ?? 0) + polygonArea(l.area));
    for (const [k, a] of byPark) assert.ok(a >= 20_000 - 1, `${seed}: park ${k} is ${(a / 10_000).toFixed(2)} ha`);
    assert.ok(live(m.landmarks).filter((l) => l.layer === layer.id && l.type === "church").length >= 1, `${seed}: a church`);
    console.log(`open-town-1900 ${seed}: villas ${villas.length}/${res.length}, parks ${byPark.size} ${[...byPark.values()].map((a) => (a / 1e4).toFixed(1)).join(",")} ha`);
  }
  assert.ok(villaSeeds >= 1, "a villa quarter on at least one seed");
});
