// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Perf track, Step P1: times one generate per phase, with counters, memory, GC time and the
// canonical output hash (same as packages/layers/scripts/hash.ts). Runs under Node 22+ and Bun.
// Usage: node bench/bench.ts --preset P --seed S [--json out.json]
// See bench/README.md for the benchmark set and how the spans are cut.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { PerformanceObserver } from "node:perf_hooks";
import { createRegistries, defaultRegistries, generate, serialize } from "@burgwright/core";
import type { LayerContext } from "@burgwright/core";
import { registerLayers, setLayersProbe } from "@burgwright/layers";

const args = process.argv.slice(2);
const opt = (k: string): string | undefined => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const preset = opt("preset");
const seed = opt("seed");
const jsonOut = opt("json");
if (preset === undefined || seed === undefined) {
  console.error("usage: bench.ts --preset P --seed S [--json out.json]");
  process.exit(2);
}

const now = (): number => performance.now();
const runtime = (globalThis as { Bun?: { version: string } }).Bun !== undefined ? `bun ${(globalThis as unknown as { Bun: { version: string } }).Bun.version}` : `node ${process.version}`;

// --- spans and counters -------------------------------------------------------------------------
interface Span { layer: string; phase: string; ms: number; n: number; counters: Record<string, number>; data?: Record<string, number> }
const spans = new Map<string, Span>();
const totals: Record<string, number> = {};
let open: Record<string, number> = {};
const span = (layer: string, phase: string): Span => {
  const k = `${layer}\u0000${phase}`;
  let s = spans.get(k);
  if (s === undefined) spans.set(k, (s = { layer, phase, ms: 0, n: 0, counters: {} }));
  return s;
};
/** Adds `ms` to the span and moves the counters gathered since the last boundary into it. */
const close = (layer: string, phase: string, ms: number): void => {
  const s = span(layer, phase);
  s.ms += ms;
  s.n++;
  for (const [k, v] of Object.entries(open)) s.counters[k] = (s.counters[k] ?? 0) + v;
  open = {};
};

let peakHeap = 0, peakRss = 0;
const sampleMem = (): void => {
  const m = process.memoryUsage();
  if (m.heapUsed > peakHeap) peakHeap = m.heapUsed;
  if (m.rss > peakRss) peakRss = m.rss;
};

let last = 0;
setLayersProbe({
  mark(layer, name) {
    const t = now();
    close(`layer:${layer}`, name, t - last);
    last = t;
    sampleMem();
  },
  count(name, n) {
    open[name] = (open[name] ?? 0) + n;
    totals[name] = (totals[name] ?? 0) + n;
  },
});

// --- registries, with timing wrappers around strategies and invariants ------------------------------
const reg = createRegistries();
for (const [k, v] of defaultRegistries.strategies) reg.strategies.set(k, v);
for (const [k, v] of defaultRegistries.invariants) reg.invariants.set(k, v);
for (const [k, v] of defaultRegistries.operations) reg.operations.set(k, v);
registerLayers(reg);

const strategyEnd = new Map<string, number>();
for (const [k, s] of [...reg.strategies]) {
  const w = Object.create(s) as typeof s;
  w.generate = (ctx: LayerContext) => {
    const id = ctx.layer.id;
    close("core", "between layers", 0); // counters gathered outside any layer
    const t0 = now();
    last = t0;
    sampleMem();
    try {
      return s.generate(ctx);
    } finally {
      const t1 = now();
      close(`layer:${id}`, "(rest of layer)", t1 - last);
      span(`layer:${id}`, "(total)").ms += t1 - t0;
      span(`layer:${id}`, "(total)").n++;
      strategyEnd.set(id, t1);
      sampleMem();
    }
  };
  reg.strategies.set(k, w);
}
let invMs = 0, invCalls = 0;
for (const [k, inv] of [...reg.invariants]) {
  const w = Object.create(inv) as typeof inv;
  w.check = (model, scope) => {
    const t0 = now();
    try {
      return inv.check(model, scope);
    } finally {
      const ms = now() - t0;
      invMs += ms;
      invCalls++;
      close("invariants", k, ms);
    }
  };
  reg.invariants.set(k, w);
}

// The core's "layer generated" DEBUG line ends a layer's commit (validation, quantize, ids).
const layerInfo: Record<string, unknown> = {};
let commitMs = 0;
const logger = {
  debug(m: string, c?: Record<string, unknown>) {
    // A phase's own DEBUG line carries its entity counts (edges, blocks, lots, …): keep the numbers.
    if (m === "phase done" && typeof c?.["layer"] === "string" && typeof c["phase"] === "string") {
      const s = span(`layer:${c["layer"]}`, c["phase"]);
      for (const [k, v] of Object.entries(c)) if (typeof v === "number") (s.data ??= {})[k] = v;
    }
    if (m === "layer generated" && typeof c?.["layer"] === "string") {
      const end = strategyEnd.get(c["layer"]);
      if (end !== undefined) { const ms = now() - end; commitMs += ms; close("core", `commit ${c["layer"]}`, ms); }
    }
  },
  info(m: string, c?: Record<string, unknown>) {
    if (m === "strategy complete" && typeof c?.["layer"] === "string") layerInfo[c["layer"]] = c["entities"];
  },
  warn() {},
  error() {},
};

// --- GC -----------------------------------------------------------------------------------------
const gc = { count: 0, ms: 0, byKind: {} as Record<string, { count: number; ms: number }>, supported: true };
let obs: PerformanceObserver | null = null;
try {
  obs = new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      const kind = String((e as unknown as { detail?: { kind?: number } }).detail?.kind ?? "?");
      gc.count++;
      gc.ms += e.duration;
      const b = (gc.byKind[kind] ??= { count: 0, ms: 0 });
      b.count++;
      b.ms += e.duration;
    }
  });
  obs.observe({ entryTypes: ["gc"] });
  // Bun accepts the observer but never emits gc entries (seen with 1.4.4): report n/a, not 0.
  if (runtime.startsWith("bun")) gc.supported = false;
} catch {
  gc.supported = false;
}

// --- run ----------------------------------------------------------------------------------------
sampleMem();
const cpu0 = process.cpuUsage();
const g0 = now();
const r = generate({ preset, seed }, { registries: reg, logger });
const g1 = now();
sampleMem();
let hash = "refused", hashFull = "", serMs = 0, bytes = 0, violations: number | null = null;
const entities: Record<string, { alive: number; demolished: number }> = {};
if (r.ok) {
  const s0 = now();
  const text = serialize(r.model);
  const s1 = now();
  hashFull = createHash("sha256").update(text).digest("hex");
  serMs = s1 - s0;
  close("serialise", "serialize", serMs);
  close("serialise", "sha256", now() - s1);
  hash = hashFull.slice(0, 16);
  bytes = text.length;
  violations = r.violations.length;
  const model = r.model as unknown as Record<string, unknown>;
  for (const [kind, v] of Object.entries(model)) {
    if (v === null || typeof v !== "object" || Array.isArray(v)) continue;
    const es = Object.values(v as Record<string, unknown>);
    if (es.length === 0 || !es.every((e) => e !== null && typeof e === "object" && "id" in (e as object))) continue;
    const dem = es.filter((e) => (e as { demolishedBy?: string }).demolishedBy !== undefined).length;
    entities[kind] = { alive: es.length - dem, demolished: dem };
  }
}
sampleMem();
const cpu = process.cpuUsage(cpu0);
const t2 = now();
await new Promise((res) => setTimeout(res, 50)); // let the GC observer flush
obs?.disconnect();

const layerMs = [...spans.values()].filter((s) => s.phase === "(total)").reduce((a, s) => a + s.ms, 0);
const coreRest = g1 - g0 - layerMs - invMs - commitMs;
close("core", "generate rest (presets, planner, views)", coreRest);
const totalMs = t2 - g0;

const rows = [...spans.values()].map((s) => ({ ...s, ms: Math.round(s.ms * 10) / 10, share: Math.round((s.ms / totalMs) * 1000) / 10 }));
const result = {
  preset, seed, runtime, argv: process.execArgv,
  hash, hashFull, violations, bytes,
  ms: { total: Math.round(totalMs), generate: Math.round(g1 - g0), layers: Math.round(layerMs), commit: Math.round(commitMs), invariants: Math.round(invMs), serialize: Math.round(serMs), cpuUser: Math.round(cpu.user / 1000), cpuSystem: Math.round(cpu.system / 1000) },
  invariantCalls: invCalls,
  memory: { peakHeapUsedMB: Math.round(peakHeap / 1e6), peakRssMB: Math.round(peakRss / 1e6), sampled: "at every phase boundary" },
  gc: { ...gc, ms: Math.round(gc.ms) },
  counters: totals,
  entities,
  layerEntities: layerInfo,
  phases: rows,
};

const pad = (s: string, n: number): string => (s.length >= n ? s : s + " ".repeat(n - s.length));
const lpad = (s: string, n: number): string => (s.length >= n ? s : " ".repeat(n - s.length) + s);
console.log(`${preset} ${seed} ${runtime}  hash ${hash}  ${violations ?? "-"}v  total ${(totalMs / 1000).toFixed(2)} s  generate ${((g1 - g0) / 1000).toFixed(2)} s  cpu ${(cpu.user / 1e6).toFixed(1)} s`);
console.log(`peak heap ${result.memory.peakHeapUsedMB} MB  peak rss ${result.memory.peakRssMB} MB  gc ${gc.supported ? `${gc.count}× ${result.gc.ms} ms` : "n/a"}`);
for (const s of rows) {
  const c = Object.entries(s.counters).map(([k, v]) => `${k}=${v}`).join(" ");
  const d = Object.entries(s.data ?? {}).map(([k, v]) => `${k}:${v}`).join(" ");
  console.log(`${pad(s.layer, 18)} ${pad(s.phase, 40)} ${lpad(s.ms.toFixed(1), 9)} ms ${lpad(s.share.toFixed(1), 5)}%${s.n > 1 ? ` ×${s.n}` : ""}${d ? `  [${d}]` : ""}${c ? `  ${c}` : ""}`);
}
console.log(`entities ${Object.entries(entities).map(([k, v]) => `${k}=${v.alive}${v.demolished ? `(+${v.demolished}d)` : ""}`).join(" ")}`);
if (jsonOut !== undefined) writeFileSync(jsonOut, JSON.stringify(result, null, 1) + "\n");
setLayersProbe(null);
