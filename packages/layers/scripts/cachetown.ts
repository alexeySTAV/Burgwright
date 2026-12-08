// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 14 (dev only): node scripts/cachetown.ts <preset> <seed> [cacheDir]
// Runs generate() with the town layer (organic.streets) memoized on disk, so the planned layer of a slow
// preset can be studied run after run without re-generating the town. First run writes the cache (and
// stops after the town when BW_TOWN_ONLY=1). Prints warnings with timestamps, then hash and time.
// BW_DUMP=<file.json> also writes {violations, model} for offline diagnosis.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRegistries, defaultRegistries, generate, serialize } from "@burgwright/core";
import type { EntityKind, LayerContext, LayerOutput, LayerStrategy } from "@burgwright/core";
import { registerLayers, setLayersClock } from "@burgwright/layers";
setLayersClock(() => performance.now());
const [preset, seed, dir = "/tmp/bw-town-cache"] = process.argv.slice(2) as [string, string, string?];
mkdirSync(dir, { recursive: true });
const reg = createRegistries();
for (const [k, v] of defaultRegistries.strategies) reg.strategies.set(k, v);
for (const [k, v] of defaultRegistries.invariants) reg.invariants.set(k, v);
for (const [k, v] of defaultRegistries.operations) reg.operations.set(k, v);
registerLayers(reg);
const real = reg.strategies.get("organic.streets")!;
const file = `${dir}/${preset}-${seed}.json`;
class TownOnly extends Error {}
const cached: LayerStrategy = {
  ...real,
  generate(ctx: LayerContext) {
    if (existsSync(file)) {
      const out = JSON.parse(readFileSync(file, "utf8")) as LayerOutput;
      // Re-issue the same ids (the allocator counts per kind).
      for (const [kind, list] of Object.entries(out.entities) as [EntityKind, { id: string }[]][]) {
        const want = new Set(list.map((e) => e.id));
        for (let k = 0; want.size > 0 && k < 20 * list.length + 100; k++) want.delete(ctx.ids.next(kind));
        if (want.size > 0) throw new Error(`cache: could not re-issue ${kind} ids`);
      }
      return out;
    }
    const out = real.generate(ctx);
    if (!("refuse" in out)) writeFileSync(file, JSON.stringify(out));
    if (process.env.BW_TOWN_ONLY) throw new TownOnly("town cached");
    return out;
  },
};
reg.strategies.set("organic.streets", cached);
const t0 = performance.now();
const say = (lvl: string) => (m: string, c?: object): void => console.log(((performance.now() - t0) / 1000).toFixed(1), lvl, m, JSON.stringify(c ?? {}).slice(0, Number(process.env.BW_W ?? 300)));
// BW_DEADLINE_S: stop cooperatively (so --cpu-prof still writes its profile on a long seed).
const dl = Number(process.env.BW_DEADLINE_S ?? 0) * 1000;
const signal = { get aborted() { return dl > 0 && performance.now() - t0 > dl; }, reason: "deadline", throwIfAborted() { if (this.aborted) throw new Error("deadline"); }, addEventListener() {}, removeEventListener() {} } as unknown as AbortSignal;
let r: ReturnType<typeof generate>;
try { r = generate({ preset, seed }, { registries: reg, signal, logger: { debug() {}, info: process.env.BW_INFO ? say("I") : () => {}, warn: say("W"), error: say("E") } }); } catch (e) { console.log("aborted", String(e)); process.exit(0); }
const h = r.ok ? createHash("sha256").update(serialize(r.model)).digest("hex").slice(0, 16) : "refused " + JSON.stringify(r.refusals).slice(0, 200);
if (process.env.BW_C) console.log(JSON.stringify((globalThis as any).__c));
console.log(`${preset}\t${seed}\t${h}\t${r.ok ? r.violations.length : "-"}v\t${((performance.now() - t0) / 1000).toFixed(1)}s`);
if (process.env.BW_DUMP && r.ok) writeFileSync(process.env.BW_DUMP, JSON.stringify({ violations: r.violations, model: r.model }));
