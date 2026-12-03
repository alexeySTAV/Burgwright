// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 24a (dev only): node scripts/planned-probe.ts <preset> <seed>... — one row per seed with the planned-block
// numbers Steps 24b–24d must move (§6.4 shape, §6.5 cover/yards, §8.2 lot target, INV-L3 planned scope, INV-P6).
import { createRegistries, defaultRegistries, generate } from "@burgwright/core";
import { registerLayers } from "@burgwright/layers";
import { INVL3_PLANNED } from "../src/shared/invariants.ts";
import { INVP6 } from "../src/planned/invariants.ts";
import { plannedFailures, plannedMetrics } from "../test/planned-metrics.ts";
const reg = createRegistries();
for (const [k, v] of defaultRegistries.strategies) reg.strategies.set(k, v);
for (const [k, v] of defaultRegistries.invariants) reg.invariants.set(k, v);
for (const [k, v] of defaultRegistries.operations) reg.operations.set(k, v);
registerLayers(reg);
const [preset, ...seeds] = process.argv.slice(2);
const f = (x: number, d = 2): string => (Number.isFinite(x) ? x.toFixed(d) : "-");
for (const seed of seeds) {
  const t0 = performance.now();
  let laid: Record<string, number> = {};
  const logger = { debug() {}, error() {}, warn() {}, info(m: string, c?: Record<string, number>) { if (m.startsWith("planned.extension: ring, avenues, streets and lots laid") && c !== undefined) laid = c; } };
  const r = generate({ preset: preset!, seed }, { registries: reg, logger } as never);
  const s = ((performance.now() - t0) / 1000).toFixed(0);
  if (!r.ok) { console.log(preset, seed, "refused"); continue; }
  const m = plannedMetrics(r.model as never);
  if (m === null) { console.log(preset, seed, "no planned layer", `${s}s`); continue; }
  // Final perimeter + villa lots without `from`, as the sweep counts them (the laid log's count is before townscape).
  const L = r.model.layers.find((x) => x.strategy.id === "planned.extension")!;
  const finalLots = Object.values(r.model.lots).filter((l) => l.layer === L.id && l.demolishedBy === undefined && l.tags?.["from"] === undefined && (l.tags?.["form"] === "perimeter" || l.tags?.["form"] === "villa")).length;
  const l3 = plannedFailures(r.model as never, INVL3_PLANNED), p6 = plannedFailures(r.model as never, INVP6);
  console.log([`${preset} s${seed}`, `blocks ${m.blocks}/${f(m.blocksHa, 1)}ha`, `lotless ${m.lotless}`, `yard ${f(m.yardHa, 1)}ha`, `cover ${f(m.coverAll)}/med ${f(m.coverMedian)} per[${m.perimeterCovers.map((x) => f(x, 2)).join(" ")}] villa[${m.villaCovers.map((x) => f(x, 2)).join(" ")}]`,
    `shape n${m.shapeBlocks} short ${f(m.shortMedian, 0)}m asp ${f(m.aspectMedian)} thin<${m.thinLimitM}m ${f(m.thinShare * 100, 0)}%`, `residual ${m.residual}/${f(m.residualHa, 1)}ha`, `L3 ${l3}`, `P6 ${p6}`,
    `lots ${laid["lotsActual"] ?? "-"}/${laid["lotsTarget"] ?? "-"} final ${finalLots} (${f(100 * (finalLots / (laid["lotsTarget"] ?? NaN) - 1), 1)}%)`, `E ${f((laid["areaM2"] ?? NaN) / 1e4, 1)}ha/A_t ${f((laid["targetM2"] ?? NaN) / 1e4, 1)}ha`, `viol ${r.violations.length}`, `${s}s`,
    `orient[${m.orientShares.map((x) => Math.round(100 * x)).join(",")}]`, `roles ${JSON.stringify(m.roles)}`, `net ${JSON.stringify(Object.fromEntries(Object.entries(laid).filter(([k]) => ["parcels", "seams", "diagonals", "planned"].includes(k))))}`].join(" | "));
  for (const v of r.violations.slice(0, 5)) console.log("  ", v.invariant, v.message.slice(0, 200));
}
