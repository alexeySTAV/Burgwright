// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 13 measurement (dev only): node scripts/measure.ts 300k | <preset> [seed]. Prints wall time and peak RSS.
import { createRegistries, defaultRegistries, generate } from "@burgwright/core";
import { registerLayers, planCity, setLayersClock } from "@burgwright/layers";
setLayersClock(() => performance.now());
const reg = createRegistries();
for (const [k, v] of defaultRegistries.strategies) reg.strategies.set(k, v);
for (const [k, v] of defaultRegistries.invariants) reg.invariants.set(k, v);
for (const [k, v] of defaultRegistries.operations) reg.operations.set(k, v);
registerLayers(reg);
const what = process.argv[2]!;
let input: any;
if (what === "300k") {
  const p: any = planCity({ seed: "s0", population: 300000, year: 1900, capital: true, water: { rivers: [{ id: "r1", enter: 1, widthM: 60 }] } } as any);
  if (!p.ok) { console.log(JSON.stringify(p)); process.exit(1); }
  input = p.input;
} else input = { preset: what, seed: process.argv[3] ?? "s0" };
const t0 = performance.now();
const r = generate(input, { registries: reg });
const s = (performance.now() - t0) / 1000;
console.log(what, "ok", r.ok, "s", s.toFixed(1), "violations", r.ok ? r.violations.length : "-", "lots", r.ok ? Object.keys(r.model.lots).length : "-", "maxRSS MB", Math.round(process.resourceUsage().maxRSS / 1024));
