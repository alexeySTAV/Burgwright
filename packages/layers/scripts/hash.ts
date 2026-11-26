// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 14 (dev only): node scripts/hash.ts <preset> <seed>... — prints sha256 of the serialized
// model, violation count and wall time per seed (speed-ups must keep the hash identical).
import { createHash } from "node:crypto";
import { createRegistries, defaultRegistries, generate, serialize } from "@burgwright/core";
import { registerLayers, setLayersClock } from "@burgwright/layers";
if (process.env.BW_LOG === "2") setLayersClock(() => performance.now());
const reg = createRegistries();
for (const [k, v] of defaultRegistries.strategies) reg.strategies.set(k, v);
for (const [k, v] of defaultRegistries.invariants) reg.invariants.set(k, v);
for (const [k, v] of defaultRegistries.operations) reg.operations.set(k, v);
registerLayers(reg);
const [preset, ...seeds] = process.argv.slice(2);
for (const seed of seeds) {
  const t0 = performance.now(), c0 = process.cpuUsage().user;
  // BW_DEADLINE_S: stop cooperatively (so --cpu-prof still writes its profile on a long seed).
  const dl = Number(process.env.BW_DEADLINE_S ?? 0) * 1000;
  const signal = { get aborted() { return dl > 0 && performance.now() - t0 > dl; }, reason: "deadline", throwIfAborted() { if (this.aborted) throw new Error("deadline"); }, addEventListener() {}, removeEventListener() {} } as unknown as AbortSignal;
  let r: ReturnType<typeof generate>;
  try { r = generate({ preset: preset!, seed }, { registries: reg, signal, ...(process.env.BW_LOG ? { logger: { debug(m: string, c?: object) { if (process.env.BW_LOG === "2") console.log(((performance.now() - t0) / 1000).toFixed(1), "D", m, JSON.stringify(c).slice(0, 200)); }, info(m: string, c?: object) { if (process.env.BW_LOG === "2") console.log(((performance.now() - t0) / 1000).toFixed(1), "I", m, JSON.stringify(c).slice(0, 200)); }, error(m: string, c?: object) { console.log(((performance.now() - t0) / 1000).toFixed(1), "E", m, JSON.stringify(c)); }, warn(m: string, c?: object) { console.log(((performance.now() - t0) / 1000).toFixed(1), "W", m, JSON.stringify(c)); } } } : {}) }); } catch (e) { console.log(seed, "aborted", String(e), JSON.stringify((globalThis as any).__c)); continue; }
  const s = ((performance.now() - t0) / 1000).toFixed(1);
  const h = r.ok ? createHash("sha256").update(serialize(r.model)).digest("hex").slice(0, 16) : "refused";
  if (process.env.BW_C) console.log(JSON.stringify((globalThis as any).__c));
  console.log(`${preset}\t${seed}\t${h}\t${r.ok ? r.violations.length : "-"}v\t${s}s	cpu ${((process.cpuUsage().user - c0) / 1e6).toFixed(1)}s`);
}
