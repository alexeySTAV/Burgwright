// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Dev tool for the M2 §13 report: per preset, the median generate time over 5 seeds, peak RSS, the
// lot-count accuracy, and the sha256 of the s0 output (compare across Node versions).
// Usage: node packages/layers/scripts/timings.ts [--presets a,b] [--runs 5] [--hash-only]
import { createHash } from "node:crypto";
import { createRegistries, defaultRegistries, generate, serialize } from "@burgwright/core";
import { registerLayers } from "@burgwright/layers";
import { sizePlan } from "../src/size/model.ts";

const args = process.argv.slice(2);
const opt = (k: string): string | undefined => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const reg = createRegistries();
for (const [k, v] of defaultRegistries.strategies) reg.strategies.set(k, v);
for (const [k, v] of defaultRegistries.invariants) reg.invariants.set(k, v);
registerLayers(reg);
const presets = opt("presets")?.split(",") ?? ["hamlet", "village", "river-village", "town", "walled-town", "river-town", "confluence-town", "port-town", "city"];
const runs = Number(opt("runs") ?? 5);
const hashOnly = args.includes("--hash-only");
for (const preset of presets) {
  const r0 = generate({ preset, seed: "s0" }, { registries: reg });
  const hash = r0.ok ? createHash("sha256").update(serialize(r0.model)).digest("hex").slice(0, 16) : "refused";
  if (hashOnly) {
    console.log(`${preset}\t${hash}`);
    continue;
  }
  const times: number[] = [];
  const acc: string[] = [];
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    const r = generate({ preset, seed: `s${i}` }, { registries: reg });
    times.push(performance.now() - t0);
    if (r.ok) {
      const layer = r.model.layers[r.model.layers.length - 1]!;
      const p = layer.params as { population: number; shanty?: boolean };
      const t = sizePlan(p.population, layer.kind === "village" ? "village" : "town", { shanty: p.shanty === true }).target;
      const n = Object.values(r.model.lots).filter((l) => l.use === "residential" || l.use === "agricultural").length;
      acc.push(`${n}/${t}`);
    }
  }
  times.sort((a, b) => a - b);
  console.log(`${preset}\tmedian ${Math.round(times[Math.floor(times.length / 2)]!)} ms\tmax ${Math.round(times[times.length - 1]!)} ms\trss ${Math.round(process.memoryUsage().rss / 1e6)} MB\tlots ${acc.join(" ")}\thash ${hash}`);
}
