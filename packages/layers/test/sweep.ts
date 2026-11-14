// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Shared helpers for the preset sweeps (M2 §13): generate, assert validity and zero violations, and
// the size-model lot-count accuracy (FR-21).
import assert from "node:assert/strict";
import { generate, validate } from "@burgwright/core";
import type { Json, Settlement } from "@burgwright/core";
import { fullRegistries } from "./helpers.ts";
import { sizePlan } from "../src/size/model.ts";

export const SEEDS = Array.from({ length: Number(process.env["BURGWRIGHT_SWEEP_SEEDS"] ?? 20) }, (_, i) => `s${i}`);

export function gen(preset: string, seed: string, params?: { [layer: string]: Json }): Settlement {
  const r = generate({ preset, seed, ...(params !== undefined ? { params } : {}) }, { registries: fullRegistries() });
  assert.equal(r.ok, true, `${preset} ${seed}: ${JSON.stringify(!r.ok && r.refusals)}`);
  if (!r.ok) throw new Error("unreachable");
  assert.deepEqual(r.violations, [], `${preset} ${seed}`);
  assert.deepEqual(validate(r.model), [], `${preset} ${seed}`);
  return r.model;
}

/** Residential (incl. informal) + farm lots against the size-model target, ±10%. */
export function lotAccuracy(m: Settlement, form: "village" | "town"): { target: number; actual: number } {
  const layer = m.layers[m.layers.length - 1]!;
  const p = layer.params as { population: number; shanty?: boolean };
  const target = sizePlan(p.population, form, { shanty: p.shanty === true }).target;
  const actual = Object.values(m.lots).filter((l) => l.use === "residential" || l.use === "agricultural").length;
  assert.ok(Math.abs(actual - target) <= Math.floor(0.1 * target), `lots ${actual} vs target ${target}`);
  return { target, actual };
}
