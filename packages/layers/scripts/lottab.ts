// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Dev only: node scripts/lottab.ts <preset,...> [seeds] — final base-plot-equivalent lots vs target per seed (FR-21).
import { generate } from "@burgwright/core";
import { fullRegistries } from "../test/helpers.ts";
import { frontageOf } from "../test/sweep.ts";
import { sizePlan } from "../src/size/model.ts";
import { LOT_DIMS } from "../src/tuning.ts";
const presets = process.argv[2]!.split(",");
const n = Number(process.argv[3] ?? 20);
for (const preset of presets) {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const r: any = generate({ preset, seed: "s" + i }, { registries: fullRegistries() });
    if (!r.ok) { out.push("REF"); continue; }
    const m = r.model; const layer = m.layers[m.layers.length - 1];
    const p = layer.params;
    const target = sizePlan(p.population, "town", { shanty: p.shanty === true }).target;
    const f: any = { core: 0, suburb: 0, shanty: 0 };
    for (const l of Object.values<any>(m.lots)) {
      if (l.use !== "residential") continue;
      const z = l.tags?.["informal"] !== undefined ? "shanty" : m.districts[m.blocks[l.block]?.district ?? ""]?.use === "suburb" ? "suburb" : "core";
      f[z] += frontageOf(m, l);
    }
    const mean = (w: readonly number[]) => (w[0]! + w[1]!) / 2;
    const a = Math.round(f.core / mean(LOT_DIMS.core.width) + f.suburb / mean(LOT_DIMS.suburb.width) + f.shanty / mean(LOT_DIMS.shanty.width));
    out.push(`s${i}:${a}/${target}=${((a / target - 1) * 100).toFixed(1)}`);
  }
  console.log(preset, out.join(" "));
}
