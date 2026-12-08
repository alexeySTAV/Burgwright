// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 27a (dev only): node scripts/measure-planned.ts --preset <id> --seeds s0,s1,... [--out file.tsv]
// Appends one TSV row per seed: burst share (+ would-burst at 0.85), E opening keep share (+ at 0.9), largest empty disk
// in the settlement outline (INV-P8 measure) with its centre, unbuilt-block drops, M2 INV-T1 radius, gen time.
// Reports; never fails. E is approximated by the planned footprint (see eOpenKeep).
import { appendFileSync, existsSync } from "node:fs";
import { createRegistries, defaultRegistries, generate } from "@burgwright/core";
import { registerLayers } from "@burgwright/layers";
import { burstShare, eOpenKeep, measureSettlementHoles } from "../src/planned/outline.ts";
import { measureHoles } from "../src/invariants/holes.ts";
const reg = createRegistries();
for (const [k, v] of defaultRegistries.strategies) reg.strategies.set(k, v);
for (const [k, v] of defaultRegistries.invariants) reg.invariants.set(k, v);
for (const [k, v] of defaultRegistries.operations) reg.operations.set(k, v);
registerLayers(reg);
const arg = (n: string): string | undefined => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : undefined; };
const preset = arg("preset"), seeds = (arg("seeds") ?? "").split(",").filter((s) => s !== ""), out = arg("out");
if (preset === undefined || seeds.length === 0) { console.error("usage: planned-holes.ts --preset <id> --seeds s0,s1 [--out f.tsv]"); process.exit(2); }
const HEAD = ["preset", "seed", "burst", "burst>=0.85", "E_keep", "E_keep>=0.9", "E_ha", "hole_r_m", "hole_at", "settle_ha", "unbuilt_drops", "T1_r_m", "viol", "gen_s"].join("\t");
const emit = (row: string): void => { console.log(row); if (out !== undefined) appendFileSync(out, row + "\n"); };
if (out !== undefined && !existsSync(out)) appendFileSync(out, HEAD + "\n");
for (const seed of seeds) {
  const t0 = performance.now();
  let drops: unknown = "-";
  const logger = { debug() {}, error() {}, warn() {}, info(msg: string, c?: Record<string, number>) { if (msg.startsWith("planned.extension: ring, avenues, streets and lots laid") && c !== undefined) drops = c["unbuiltBlocksDropped"] ?? 0; } };
  const r = generate({ preset, seed }, { registries: reg, logger } as never);
  if (!r.ok) { emit(`${preset}\t${seed}\trefused`); continue; }
  const gen = (performance.now() - t0) / 1000;
  const L = r.model.layers.find((x) => x.kind === "planned");
  const b = L === undefined ? null : burstShare(r.model, L.id), e = L === undefined ? null : eOpenKeep(r.model, L.id);
  const h = measureSettlementHoles(r.model), t1 = measureHoles(r.model, "town");
  emit([preset, seed, b === null ? "-" : b.share.toFixed(3), b === null ? "-" : b.share >= 0.85 ? "burst" : "no", e === null ? "-" : e.keep.toFixed(3), e === null ? "-" : e.keep >= 0.9 ? "ok" : "rim", e === null ? "-" : (e.areaM2 / 1e4).toFixed(0), h.r.toFixed(1), `${h.at[0].toFixed(0)},${h.at[1].toFixed(0)}`, (h.outlineArea / 1e4).toFixed(0), String(drops), t1.r.toFixed(1), String(r.violations.length), gen.toFixed(0)].join("\t"));
}
