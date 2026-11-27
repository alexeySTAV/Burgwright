// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 19f: worker body for one sweep seed (so the harness can terminate it at the time limit).
import { parentPort, workerData } from "node:worker_threads";
import { generate, validate } from "@burgwright/core";
import { fullRegistries } from "./helpers.ts";

const { preset, seed } = workerData as { preset: string; seed: string | number };
const r = generate({ preset, seed } as never, { registries: fullRegistries() });
if (!r.ok) {
  parentPort!.postMessage({ ok: false, refusals: JSON.stringify(r.refusals) });
} else {
  parentPort!.postMessage({
    ok: true,
    lots: Object.keys(r.model.lots).length,
    violations: r.violations.map((v) => `${v.invariant}: ${v.message}`),
    invalid: validate(r.model),
  });
}
