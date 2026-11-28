// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 21 (dev only): node scripts/pc-budget.ts <preset> <seed>...
// Generates each seed with the vendored polygon-clipping's count hook on and prints, per seed, the model
// hash and, per budgeted loop, the largest step count of any call that returned and the largest
// count / n (n = input segments of the call). These maxima set PC_BUDGET (see the vendored file's header).
// PC_CAPTURE=<file>: also write every call's {op, n, args} to <file> before the call (the last record is
// the call a hang is stuck in; run under `timeout`). Fixtures in test/fixtures/pc-hang/ were captured so.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createRegistries, defaultRegistries, generate, serialize } from "@burgwright/core";
import { registerLayers } from "@burgwright/layers";
import pc, { setPcCountHook } from "../vendor/polygon-clipping/dist/polygon-clipping.esm.js";

const reg = createRegistries();
for (const [k, v] of defaultRegistries.strategies) reg.strategies.set(k, v);
for (const [k, v] of defaultRegistries.invariants) reg.invariants.set(k, v);
for (const [k, v] of defaultRegistries.operations) reg.operations.set(k, v);
registerLayers(reg);

const capture = process.env.PC_CAPTURE;
if (capture) {
  const ops = pc as unknown as Record<string, (...a: unknown[]) => unknown>;
  let i = 0;
  for (const op of ["union", "intersection", "difference", "xor"]) {
    const real = ops[op]!;
    ops[op] = (...args: unknown[]) => { writeFileSync(capture, JSON.stringify({ op, i: i++, args })); return real(...args); };
  }
}

type Max = { count: number; countN: number; ratio: number; ratioN: number };
const [preset, ...seeds] = process.argv.slice(2);
for (const seed of seeds) {
  const max: Record<string, Max> = {};
  let calls = 0, maxN = 0;
  setPcCountHook(({ n, counts }) => {
    calls++;
    if (n > maxN) maxN = n;
    for (const [k, c] of Object.entries(counts)) {
      const m = (max[k] ??= { count: 0, countN: 0, ratio: 0, ratioN: 0 });
      if (c > m.count) { m.count = c; m.countN = n; }
      const r = c / Math.max(n, 1);
      if (r > m.ratio) { m.ratio = r; m.ratioN = n; }
    }
  });
  const t0 = performance.now();
  const r = generate({ preset: preset!, seed }, { registries: reg });
  const h = r.ok ? createHash("sha256").update(serialize(r.model)).digest("hex").slice(0, 16) : "refused";
  console.log(`${preset}\t${seed}\t${h}\t${r.ok ? r.violations.length : "-"}v\t${((performance.now() - t0) / 1000).toFixed(1)}s`);
  console.log(`#max\t${preset}\t${seed}\t${JSON.stringify({ calls, maxN, max })}`);
}
setPcCountHook(null);
