// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 19f: worker body for one sweep seed (so the harness can terminate it at the time limit).
// Step 24d: also returns (planned lots counted as the strategy's re-grow loop counts them: final perimeter and villa
// lots without `from`; the log's lotsActual is taken before the townscape) the planned layer's numbers for the §6.4 shape, §6.5 cover, §8.2 lot and density checks.
import { parentPort, workerData } from "node:worker_threads";
import { generate, validate } from "@burgwright/core";
import { fullRegistries } from "./helpers.ts";
import { plannedMetrics } from "./planned-metrics.ts";

const { preset, seed } = workerData as { preset: string; seed: string | number };
let laid: Record<string, number> | null = null;
const logger = {
  debug() {}, warn() {}, error() {},
  info(m: string, c?: Record<string, number>) { if (m.startsWith("planned.extension: ring, avenues, streets and lots laid") && c !== undefined) laid = c; },
};
const r = generate({ preset, seed } as never, { registries: fullRegistries(), logger } as never);
if (!r.ok) {
  parentPort!.postMessage({ ok: false, refusals: JSON.stringify(r.refusals) });
} else {
  const L = r.model.layers.find((x) => x.strategy.id === "planned.extension");
  const m = L === undefined ? null : plannedMetrics(r.model);
  const got = laid as Record<string, number> | null;
  const planned = L === undefined || m === null || got === null ? null : {
    population: (L.params as { population: number }).population,
    lotsTarget: got["lotsTarget"] ?? NaN, lotsActual: Object.values(r.model.lots).filter((l) => l.layer === L.id && l.demolishedBy === undefined && l.tags?.["from"] === undefined && (l.tags?.["form"] === "perimeter" || l.tags?.["form"] === "villa")).length, areaM2: got["areaM2"] ?? NaN, targetM2: got["targetM2"] ?? NaN,
    year: m.year, baroque: m.baroque, shorts: m.shorts, aspects: m.aspects, thinLimitM: m.thinLimitM,
    residual: m.residual, residualHa: m.residualHa, perimeterCovers: m.perimeterCovers, villaCovers: m.villaCovers,
    // Step 25 (§6.4 Patchwork, diagonals): the patchwork flag, parcel/seam/diagonal counts and the orientation shares.
    style: (L.params as { style?: string }).style ?? "", patchwork: (L.params as { patchwork?: boolean }).patchwork === true, parcels: got["parcels"] ?? 0, seams: m.roles["seam"] ?? 0, diagonals: m.roles["diagonal"] ?? 0, orientShares: m.orientShares,
  };
  parentPort!.postMessage({
    ok: true,
    lots: Object.keys(r.model.lots).length,
    violations: r.violations.map((v) => `${v.invariant}: ${v.message}`),
    invalid: validate(r.model),
    planned,
  });
}
