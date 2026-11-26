// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 13: shared body of the per-preset sweeps (one test file per preset so `node --test`
// runs the slow ones concurrently). One test per seed; every seed is generated, then violations and
// validate() errors are listed with the seed id.
import test from "node:test";
import assert from "node:assert/strict";
import { generate, validate } from "@burgwright/core";
import { fullRegistries } from "./helpers.ts";
import { SEEDS } from "./sweep.ts";

export function sweepPreset(preset: string, shard?: 0 | 1): void {
  SEEDS.forEach((seed, i) => {
    if (shard !== undefined && i % 2 !== shard) return;
    test(`${preset} ${seed}: generates, zero violations, valid`, () => {
      const t0 = performance.now();
      const r = generate({ preset, seed }, { registries: fullRegistries() });
      assert.equal(r.ok, true, `${preset} ${seed}: ${JSON.stringify(!r.ok && r.refusals)}`);
      if (!r.ok) return;
      const lots = Object.keys(r.model.lots).length;
      console.log(`${preset} ${seed}: ${lots} lots, ${r.violations.length} violations, ${Math.round((performance.now() - t0) / 1000)} s`);
      assert.deepEqual(r.violations.map((v) => `${v.invariant}: ${v.message}`), [], `${preset} ${seed} violations`);
      assert.deepEqual(validate(r.model), [], `${preset} ${seed} validate`);
    });
  });
}
