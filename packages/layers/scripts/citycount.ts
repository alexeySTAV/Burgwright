// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 14b (dev only): node scripts/citycount.ts <population> [seed] — planCity (year 1900, capital,
// one river) then generate; prints the split, lots by layer and kind, base-lot equivalents and gross density.
import { createRegistries, defaultRegistries, generate } from "@burgwright/core";
import { registerLayers, planCity, setLayersClock } from "@burgwright/layers";
setLayersClock(() => performance.now());
const reg = createRegistries();
for (const [k, v] of defaultRegistries.strategies) reg.strategies.set(k, v);
for (const [k, v] of defaultRegistries.invariants) reg.invariants.set(k, v);
for (const [k, v] of defaultRegistries.operations) reg.operations.set(k, v);
registerLayers(reg);
const P = Number(process.argv[2] ?? 60000), seed = process.argv[3] ?? "s0";
const p: any = planCity({ seed, population: P, year: 1900, capital: true, water: { rivers: [{ id: "r1", enter: 1, widthM: 60 }] } } as any);
if (!p.ok) { console.log(JSON.stringify(p)); process.exit(1); }
console.log("split", JSON.stringify(p.input.params));
console.log("notes", JSON.stringify(p.notes ?? []));
let areaM2 = 0, target = 0;
const t0 = performance.now();
const r = generate(p.input, { registries: reg, logger: { debug() {}, warn() {}, error() {}, info(m: string, c?: any) { if (m.startsWith("planned.extension: ring")) { areaM2 = c.areaM2; target = c.lotsTarget; } } } });
if (!r.ok) { console.log("refused", JSON.stringify(r.refusals)); process.exit(1); }
const by = new Map<string, number>();
let eq = 0, hh = 0;
for (const l of Object.values(r.model.lots) as any[]) {
  if (l.demolishedBy !== undefined) continue;
  const form = l.tags?.form ?? l.tags?.kind ?? "-";
  const k = `${l.layer} ${form}${l.tags?.park ? " park" : ""}`;
  by.set(k, (by.get(k) ?? 0) + 1);
  if (l.layer === "planned" && form === "perimeter") {
    const a = Math.abs(l.area.outer.reduce((s: number, q: number[], i: number, o: number[][]) => { const n = o[(i + 1) % o.length]!; return s + q[0]! * n[1]! - n[0]! * q[1]!; }, 0) / 2);
    const w = a / 21; // mean planned depth (§6.5 D in U[16, 26])
    eq += w / 15;
    hh += Number(l.tags?.storeys ?? 4) * 2 * (w / 15);
  }
}
console.log("lots", JSON.stringify(Object.fromEntries([...by].sort())));
console.log(`plannedTarget ${target} baseLotEq ${eq.toFixed(0)} households ${hh.toFixed(0)} (≈${(hh * 4.3).toFixed(0)} people) E ${(areaM2 / 1e4).toFixed(1)} ha`);
console.log(`gross density of E ${((p.input.params?.planned?.population ?? 0) / (areaM2 / 1e4)).toFixed(0)} p/ha; time ${((performance.now() - t0) / 1000).toFixed(1)} s; violations ${r.violations.length}`);
