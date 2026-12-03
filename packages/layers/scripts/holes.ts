// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 26b (dev only): node scripts/holes.ts <preset> <seed>... — INV-T1/INV-T2 measure per seed:
// outline area, largest empty disk (radius, centre), castle reach. Reports; never fails.
import { createRegistries, defaultRegistries, generate } from "@burgwright/core";
import { registerLayers } from "@burgwright/layers";
import { measureCastles, measureHoles } from "../src/invariants/holes.ts";
const reg = createRegistries();
for (const [k, v] of defaultRegistries.strategies) reg.strategies.set(k, v);
for (const [k, v] of defaultRegistries.invariants) reg.invariants.set(k, v);
for (const [k, v] of defaultRegistries.operations) reg.operations.set(k, v);
registerLayers(reg);
const [preset, ...seeds] = process.argv.slice(2);
for (const seed of seeds) {
  const t0 = performance.now();
  const r = generate({ preset: preset!, seed }, { registries: reg });
  if (!r.ok) { console.log(`${preset}\t${seed}\trefused`); continue; }
  const t1 = performance.now();
  const h = measureHoles(r.model, "town");
  const c = measureCastles(r.model, "town");
  const t2 = performance.now();
  console.log(`${preset}\t${seed}\toutline ${Math.round(h.outlineArea)} m2 ${h.walled ? "wall" : "closed"}\tr ${h.r.toFixed(1)} m at (${h.at[0].toFixed(0)}, ${h.at[1].toFixed(0)})\tcells>25 ${h.overCells}\tT2 ${c.length === 0 ? "-" : c.map((x) => `${(x.reachedShare * 100).toFixed(0)}%`).join(",") + (c.every((x) => x.reachedShare >= 0.5) ? " pass" : " FAIL")}\tgen ${((t1 - t0) / 1000).toFixed(0)}s measure ${((t2 - t1) / 1000).toFixed(1)}s`);
}
