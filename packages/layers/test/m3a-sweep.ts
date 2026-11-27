// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 13: shared body of the per-preset sweeps (one test file per preset so `node --test`
// runs the slow ones concurrently). One test per seed; every seed is generated, then violations and
// validate() errors are listed with the seed id.
// Step 19f: each seed runs in a worker thread that is terminated at the time limit (3 x budget, or
// BURGWRIGHT_SWEEP_TIMEOUT_S), because `generate` is synchronous and cannot be interrupted otherwise.
import test from "node:test";
import assert from "node:assert/strict";
import { Worker } from "node:worker_threads";
import { SEEDS } from "./sweep.ts";

/** Typical solo seconds per seed; the limit is 3 x this. Over budget is reported, not a failure. */
export const BUDGET_S: Record<string, number> = {
  "open-town-1900": 60,
  "baroque-residenz": 120,
  "grid-port": 180,
  "planned-city": 180,
  "ring-city": 180,
  "haussmann-city": 300,
};

interface SeedResult {
  ok: boolean;
  refusals?: string;
  lots?: number;
  violations?: string[];
  invalid?: unknown[];
}

function runSeed(preset: string, seed: unknown, limitS: number): Promise<SeedResult> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL("./m3a-sweep-worker.ts", import.meta.url), { workerData: { preset, seed } });
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      void w.terminate();
      reject(new Error(`${preset} ${seed}: timeout after ${limitS} s`));
    }, limitS * 1000);
    w.once("message", (m: SeedResult) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      void w.terminate();
      resolve(m);
    });
    w.once("error", (e) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(e);
    });
    w.once("exit", (code) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(new Error(`${preset} ${seed}: worker exited with code ${code}`));
    });
  });
}

export function sweepPreset(preset: string, shard?: 0 | 1): void {
  const budget = BUDGET_S[preset] ?? 180;
  const envLimit = Number(process.env.BURGWRIGHT_SWEEP_TIMEOUT_S);
  const limitS = envLimit > 0 ? envLimit : 3 * budget;
  SEEDS.forEach((seed, i) => {
    if (shard !== undefined && i % 2 !== shard) return;
    test(`${preset} ${seed}: generates, zero violations, valid`, { timeout: (limitS + 30) * 1000 }, async () => {
      const t0 = performance.now();
      const r = await runSeed(preset, seed, limitS);
      assert.equal(r.ok, true, `${preset} ${seed}: ${r.refusals}`);
      const t = Math.round((performance.now() - t0) / 1000);
      console.log(
        `${preset} ${seed}: ${r.lots} lots, ${r.violations!.length} violations, ${t} s (budget ${budget} s)${t > budget ? " OVER BUDGET" : ""}`,
      );
      assert.deepEqual(r.violations, [], `${preset} ${seed} violations`);
      assert.deepEqual(r.invalid, [], `${preset} ${seed} validate`);
    });
  });
}
