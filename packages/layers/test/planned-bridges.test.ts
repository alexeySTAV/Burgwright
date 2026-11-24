// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 9: post-1800 crossings (§6.7). Planned bridges respect the fresh budget P/3000, spacing
// max(150, 2w) from every other bridge, popMin on the total city population and the iron/stone rule;
// at least one `demand=grid` bridge occurs over the seeds; a fixture whose medieval layer has a ferry
// sees it upgraded (old edge demolished with reason `bridge-upgrade`, `replaces` tag, old demand kept).
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerPreset } from "@burgwright/core";
import type { Preset, Settlement, StreetEdge } from "@burgwright/core";
import { gen, SEEDS } from "./sweep.ts";
import { fullRegistries } from "./helpers.ts";
import { PRESET_OPEN_TOWN_1900 } from "../src/presets.ts";
import { PLANNED_BRIDGE_BUDGET_POP, PLANNED_BRIDGE_POP_MIN } from "../src/planned/tuning.ts";
import { waterClass } from "../src/shared/crossings.ts";

const live = <T extends { demolishedBy?: string }>(o: Record<string, T>): T[] => Object.values(o).filter((e) => e.demolishedBy === undefined);
const mid = (e: StreetEdge): [number, number] => { const p = e.path; return [(p[0]![0]! + p[p.length - 1]![0]!) / 2, (p[0]![1]! + p[p.length - 1]![1]!) / 2]; };

/** A hamlet-sized medieval town (P 1 500, below popMin for a 60 m river) so its approach crossings are ferries,
 *  under a planned layer of 19 000 that is large enough to reach and take them in. */
const FERRY_TOWN: Preset = {
  ...PRESET_OPEN_TOWN_1900,
  id: "ferry-town-1900",
  summary: "Test fixture: P 1 500 town on a 60 m river (ferries), planned extension P 19 000",
  layers: PRESET_OPEN_TOWN_1900.layers.map((l) => (l.kind === "organic" ? { ...l, params: { ...(l.params as object), population: 1500 } as never }
    : l.kind === "planned" ? { ...l, params: { ...(l.params as object), townPopulation: 20500 } as never } : l)),
};
registerPreset(FERRY_TOWN, fullRegistries());

interface Tally { grid: number; upgrades: number; bridges: number; ferries: number; fallbacks: number }

function check(m: Settlement, label: string, t: Tally): void {
  const layer = m.layers.find((l) => l.kind === "planned")!;
  const params = layer.params as { population: number; townPopulation?: number };
  const total = params.townPopulation ?? params.population;
  const mine = live(m.streetEdges).filter((e) => e.layer === layer.id && e.crossing !== undefined);
  const bridges = mine.filter((e) => e.crossing!.type === "bridge" && e.tags?.["demand"] !== undefined);
  const allBridges = live(m.streetEdges).filter((e) => e.crossing?.type === "bridge" && e.tags?.["minor"] === undefined && !(e.layer === layer.id && e.tags?.["demand"] === undefined));
  const replaced = new Set(bridges.map((b) => b.tags?.["replaces"]).filter((x): x is string => x !== undefined));
  let spent = 0;
  for (const b of bridges) {
    const w = Number(b.tags!["w"]);
    spent += Number(b.tags!["cost"]);
    assert.equal(b.tags!["material"], w >= 40 && (layer.era?.from ?? 0) >= 1820 ? "iron" : "stone", `${label}: material of ${b.id}`);
    assert.ok(total >= PLANNED_BRIDGE_POP_MIN[waterClass(w)], `${label}: popMin of ${b.id}`);
    for (const o of allBridges) {
      if (o.id === b.id || replaced.has(o.id)) continue;
      const a = mid(b), c = mid(o);
      const need = Math.max(150, 2 * w);
      assert.ok(Math.hypot(a[0] - c[0], a[1] - c[1]) >= need - 1e-6, `${label}: ${b.id} within ${need} m of bridge ${o.id}`);
    }
    if (b.tags!["demand"] === "grid") t.grid++;
    const old = b.tags!["replaces"];
    if (old !== undefined) {
      t.upgrades++;
      const oe = m.streetEdges[old]!;
      assert.equal(oe.demolishedBy, layer.id, `${label}: replaced crossing ${old} demolished by the planned layer`);
      assert.ok(oe.crossing !== undefined && (oe.crossing.type !== "bridge" || oe.tags?.["pontoon"] === "1"), `${label}: ${old} was a ford, ferry or pontoon`);
      assert.equal(oe.tags?.["demand"], b.tags!["demand"], `${label}: old demand kept`);
      assert.equal(oe.crossing!.over, b.crossing!.over);
    }
  }
  assert.ok(spent <= params.population / PLANNED_BRIDGE_BUDGET_POP + 1e-9, `${label}: budget ${spent} > ${params.population / PLANNED_BRIDGE_BUDGET_POP}`);
  t.bridges += bridges.length;
  t.ferries += mine.filter((e) => e.crossing!.type !== "bridge").length;
}

function lowerFerries(m: Settlement): number {
  const layer = m.layers.find((l) => l.kind === "planned")!;
  return Object.values(m.streetEdges).filter((e) => e.layer !== layer.id && e.crossing?.type === "ferry").length;
}

test("open-town-1900: planned bridges obey budget, spacing, popMin and material", () => {
  const t: Tally = { grid: 0, upgrades: 0, bridges: 0, ferries: 0, fallbacks: 0 };
  for (const seed of SEEDS) check(gen("open-town-1900", seed), `open-town-1900 ${seed}`, t);
  console.log(`open-town-1900: planned bridges ${t.bridges}, grid ${t.grid}, upgrades ${t.upgrades}, planned fords/ferries ${t.ferries}`);
  (globalThis as { __grid?: number }).__grid = ((globalThis as { __grid?: number }).__grid ?? 0) + t.grid;
});

test("ring-city: planned bridges obey the rules (first two seeds: ring-city takes minutes per seed)", () => {
  const t: Tally = { grid: 0, upgrades: 0, bridges: 0, ferries: 0, fallbacks: 0 };
  for (const seed of SEEDS.slice(0, 2)) check(gen("ring-city", seed), `ring-city ${seed}`, t);
  console.log(`ring-city: planned bridges ${t.bridges}, grid ${t.grid}, upgrades ${t.upgrades}, planned fords/ferries ${t.ferries}`);
  (globalThis as { __grid?: number }).__grid = ((globalThis as { __grid?: number }).__grid ?? 0) + t.grid;
});

test("ferry-town-1900: a medieval ferry in the extension is upgraded to a bridge", () => {
  const t: Tally = { grid: 0, upgrades: 0, bridges: 0, ferries: 0, fallbacks: 0 };
  let ferries = 0;
  for (const seed of SEEDS) { const m = gen("ferry-town-1900", seed); ferries += lowerFerries(m); check(m, `ferry-town-1900 ${seed}`, t); }
  console.log(`ferry-town-1900: medieval ferries ${ferries}, planned bridges ${t.bridges}, grid ${t.grid}, upgrades ${t.upgrades}`);
  assert.ok(ferries >= 1, "the fixture's medieval layer has a ferry");
  assert.ok(t.upgrades >= 1, "≥ 1 upgrade over the seeds");
  (globalThis as { __grid?: number }).__grid = ((globalThis as { __grid?: number }).__grid ?? 0) + t.grid;
});

test("at least one demand=grid bridge over the seeds", () => {
  assert.ok(((globalThis as { __grid?: number }).__grid ?? 0) >= 1);
});
