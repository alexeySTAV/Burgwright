// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Shared helpers for the preset sweeps (M2 §13): generate, assert validity and zero violations, and
// the size-model lot-count accuracy (FR-21).
import assert from "node:assert/strict";
import { generate, validate } from "@burgwright/core";
import type { Json, Settlement } from "@burgwright/core";
import { fullRegistries } from "./helpers.ts";
import { distPointSegment } from "@burgwright/core/geom";
import { sizePlan } from "../src/size/model.ts";
import { LOT_DIMS } from "../src/tuning.ts";

export const SEEDS = Array.from({ length: Number(process.env["BURGWRIGHT_SWEEP_SEEDS"] ?? 20) }, (_, i) => `s${i}`);

export function gen(preset: string, seed: string, params?: { [layer: string]: Json }): Settlement {
  const r = generate({ preset, seed, ...(params !== undefined ? { params } : {}) }, { registries: fullRegistries() });
  assert.equal(r.ok, true, `${preset} ${seed}: ${JSON.stringify(!r.ok && r.refusals)}`);
  if (!r.ok) throw new Error("unreachable");
  assert.deepEqual(r.violations, [], `${preset} ${seed}`);
  assert.deepEqual(validate(r.model), [], `${preset} ${seed}`);
  return r.model;
}

/** Frontage of a lot (m): the part of its boundary within 1.2 m of its street's kerb (FR-21 base-plot equivalents). */
export function frontageOf(m: Settlement, l: Settlement["lots"][string]): number {
  const e = m.streetEdges[l.frontage];
  if (e === undefined) return 0;
  const lim = e.widthM / 2 + 1.2;
  const near = (p: readonly number[]): boolean => {
    for (let i = 0; i + 1 < e.path.length; i++) if (distPointSegment([p[0]!, p[1]!], e.path[i]!, e.path[i + 1]!) <= lim) return true;
    return false;
  };
  const r = l.area.outer;
  let f = 0;
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!, b = r[(i + 1) % r.length]!;
    if (near(a) && near(b)) f += Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!);
  }
  return f;
}

/**
 * Residential (incl. informal) + farm lots against the size-model target, ±10%. Town residential lots
 * are counted in base-plot equivalents (FR-21, amendment 6): frontage per zone over that zone's mean
 * LOT_DIMS width, since wealth re-plotting changes lot widths but conserves frontage.
 */
export function lotAccuracy(m: Settlement, form: "village" | "town"): { target: number; actual: number } {
  const layer = m.layers[m.layers.length - 1]!;
  const p = layer.params as { population: number; shanty?: boolean };
  const target = sizePlan(p.population, form, { shanty: p.shanty === true }).target;
  let actual = 0;
  if (form === "village") actual = Object.values(m.lots).filter((l) => l.use === "residential" || l.use === "agricultural").length;
  else {
    const frontage = { core: 0, suburb: 0, shanty: 0 };
    for (const l of Object.values(m.lots)) {
      if (l.use !== "residential") continue;
      const zone = l.tags?.["informal"] !== undefined ? "shanty" : m.districts[m.blocks[l.block]?.district ?? ""]?.use === "suburb" ? "suburb" : "core";
      frontage[zone] += frontageOf(m, l);
    }
    const mean = (w: readonly number[]): number => (w[0]! + w[1]!) / 2;
    actual = Math.round(frontage.core / mean(LOT_DIMS.core.width) + frontage.suburb / mean(LOT_DIMS.suburb.width) + frontage.shanty / mean(LOT_DIMS.shanty.width));
  }
  assert.ok(Math.abs(actual - target) <= Math.floor(0.1 * target), `lots ${actual} vs target ${target}`);
  return { target, actual };
}
