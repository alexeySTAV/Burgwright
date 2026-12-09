// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 §13 "Land value" [Amendment 24] on the town presets (town, river-town, port-town; city in its own cases, ~78 s per
// generate): the generation field equals `landValueFromModel` at plot frontage points, rank bands (§6.5.1 step 8), exercised
// attractor types, and the field cost share. 3 seeds (LV_SEEDS overrides). The A equality and the rank bands of river-town,
// port-town and city are `todo` with their measured numbers until Alexey sets the tolerance and the bands.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Settlement } from "@burgwright/core";
import { areaCentroid, distPointSegment, pointInPolygon, polygonEdges } from "@burgwright/core/geom";
import { landValueFromModel, modelOutline, modelSources } from "../src/shared/landvalue/index.ts";
import { landFirstTap } from "../src/shared/landfirst/calibrate.ts";
import { frontageOf, gen } from "./sweep.ts";

const SEEDS = (process.env["LV_SEEDS"] ?? "s0,s1,s2").split(",");

const cache = new Map<string, { m: Settlement; ms: number; field: NonNullable<typeof landFirstTap.last>["field"]; fp: unknown }>();
function modelOf(preset: string, seed: string): { m: Settlement; ms: number; field: NonNullable<typeof landFirstTap.last>["field"]; fp: unknown } {
  const k = `${preset}/${seed}`;
  if (!cache.has(k)) {
    const t0 = performance.now();
    const m = gen(preset, seed);
    const ms = performance.now() - t0;
    cache.set(k, { m, ms, field: landFirstTap.last!.field, fp: landFirstTap.last!.fp });
  }
  return cache.get(k)!;
}

function fieldDiff(preset: string, seed: string): { dC: number; dA: number; dADeep: number; n: number } {
  const { m, field: fld } = modelOf(preset, seed);
  const f = landValueFromModel(m, "town");
  const o = modelOutline(m, "town");
  let dC = 0, dA = 0, dADeep = 0, n = 0;
  for (const l of Object.values(m.lots)) {
    const e = m.streetEdges[l.frontage];
    if (e === undefined || l.layer !== "town") continue;
    const q = e.path[Math.floor(e.path.length / 2)]!;
    const p: [number, number] = [q[0], q[1]];
    const a = fld!.at(p), b = f.at(p);
    dC = Math.max(dC, Math.abs(a.C - b.C));
    dA = Math.max(dA, Math.abs(a.A - b.A));
    const polys = o.outline.length > 0 ? o.outline : landFirstTap.last!.fp.polygon;
    let din = -1;
    for (const pl of polys) if (pointInPolygon(p, pl)) { let bd = Infinity; for (const [u, v] of polygonEdges(pl)) bd = Math.min(bd, distPointSegment(p, u, v)); din = Math.max(din, bd); }
    if (Math.min(din, o.outlineDepth !== undefined ? o.outlineDepth(p) : din) >= 165) dADeep = Math.max(dADeep, Math.abs(a.A - b.A));
    n++;
  }
  return { dC, dA, dADeep, n };
}

/** Rank shares on the model: rank 1 share of core frontage, rank 4 share of plots and of them the share beyond 0.6 R_core (R_core: 85th percentile market distance proxy). */
function rankBands(m: Settlement): { r1: number; r1far: number; r4: number; r4far: number; n: number } {
  const market = (Object.values(m.landmarks).find((l) => l.type === "market" && l.tags?.["attractor"] === "market-main") ?? Object.values(m.landmarks).find((l) => l.type === "market")!).at;
  const rows = Object.values(m.lots).filter((l) => l.layer === "town" && l.use === "residential" && l.tags?.["informal"] === undefined && l.tags?.["rank"] !== undefined)
    .map((l) => { const c = areaCentroid(l.area); const u = m.districts[m.blocks[l.block]?.district ?? ""]?.use; return { rank: Number(l.tags!["rank"]), d: Math.hypot(c[0] - market[0], c[1] - market[1]), f: frontageOf(m, l), core: u !== "suburb" }; });
  const ds = rows.map((r) => r.d).sort((a, b) => a - b);
  const R = ds[Math.floor(0.85 * (ds.length - 1))]!;
  const core = rows.filter((r) => r.core);
  const fr = (k: number): number => core.filter((r) => r.rank === k).reduce((s, r) => s + r.f, 0);
  const all = core.reduce((s, r) => s + r.f, 0);
  const r1 = core.filter((r) => r.rank === 1), r4 = rows.filter((r) => r.rank === 4);
  return {
    r1: (100 * fr(1)) / all, r1far: r1.filter((r) => r.d > 0.6 * R).reduce((s, r) => s + r.f, 0) / Math.max(1, fr(1)),
    r4: (100 * r4.length) / rows.length, r4far: r4.filter((r) => r.d > 0.6 * R).length / Math.max(1, r4.length), n: rows.length,
  };
}

const NEED: Record<string, string[]> = {
  town: ["market-main", "gate"], "river-town": ["market-main", "gate", "bridgehead"],
  "port-town": ["market-main", "gate", "quay", "quay-head", "customhouse"], city: ["market-main", "gate", "exchange", "market-secondary"],
};
const NOXIOUS = ["tannery", "dyehouse", "slaughterhouse"];

for (const preset of ["town", "river-town", "port-town", "city"]) {
  const heavy = preset === "city";
  const o = { timeout: 3_000_000 };
  test(`landvalue ${preset}: generation field C equals landValueFromModel at frontage points`, o, () => {
    for (const seed of SEEDS) {
      const r = fieldDiff(preset, seed);
      console.log(`# landvalue ${preset} ${seed}: points ${r.n}, max |dC| ${r.dC}, max |dA| ${r.dA}, deep |dA| ${r.dADeep}`);
      assert.ok(r.n > 100, `${preset} ${seed}: points`);
      assert.ok(r.dC <= 1e-9, `${preset} ${seed}: max |dC| ${r.dC}`);
      assert.ok(r.dADeep <= 1e-9, `${preset} ${seed}: deep-interior max |dA| ${r.dADeep}`);
    }
  });
  test(`landvalue ${preset}: generation field A equals landValueFromModel`, { ...o, todo: "periphery outline residual; tolerance is Alexey's decision (§13)" }, () => {
    for (const seed of SEEDS) { const r = fieldDiff(preset, seed); assert.ok(r.dA <= 1e-9, `${preset} ${seed}: max |dA| ${r.dA}`); }
  });
  test(`landvalue ${preset}: rank bands (§6.5.1 step 8)`, preset === "town" ? o : { ...o, todo: "bands on this preset await Alexey's decision; numbers printed" }, () => {
    for (const seed of SEEDS) {
      const b = rankBands(modelOf(preset, seed).m);
      console.log(`# rank bands ${preset} ${seed}: r1 ${b.r1.toFixed(1)}% of core frontage (r1 beyond 0.6 R_core ${(100 * b.r1far).toFixed(1)}%), r4 ${b.r4.toFixed(1)}% of plots, r4 beyond 0.6 R_core ${(100 * b.r4far).toFixed(0)}% (plots ${b.n})`);
      assert.ok(b.r1 >= 8 && b.r1 <= 20, `${preset} ${seed}: rank 1 ${b.r1.toFixed(1)}% of core frontage (8-20)`);
      assert.ok(b.r4 >= 10 && b.r4 <= 25, `${preset} ${seed}: rank 4 ${b.r4.toFixed(1)}% of plots (10-25)`);
      assert.ok(b.r4far >= 0.8, `${preset} ${seed}: rank 4 beyond 0.6 R_core ${(100 * b.r4far).toFixed(0)}% (>= 80)`);
    }
  });
  test(`landvalue ${preset}: attractor types exercised`, o, () => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      const types = new Set(modelSources(modelOf(preset, seed).m, "town").map((s) => s.type));
      console.log(`# attractors ${preset} ${seed}: ${[...types].sort().join(" ")}`);
      for (const t of types) seen.add(t);
    }
    for (const t of NEED[preset]!) assert.ok(seen.has(t), `${preset}: attractor ${t} exercised`);
    if (preset === "river-town" || heavy) {
      const nox = SEEDS.some((s) => Object.values(modelOf(preset, s).m.landmarks).some((l) => NOXIOUS.includes(l.type)) || [...seen].some((t) => NOXIOUS.includes(t)));
      assert.ok(nox, `${preset}: >= 1 noxious type`);
    }
  });
}

test("landvalue town s0: field build and evaluation take <= 5% of generation time", () => {
  const { m, ms } = modelOf("town", "s0");
  const t0 = performance.now();
  const f = landValueFromModel(m, "town");
  let k = 0;
  for (const l of Object.values(m.lots)) { const e = m.streetEdges[l.frontage]; if (e === undefined || l.layer !== "town") continue; const q = e.path[Math.floor(e.path.length / 2)]!; f.frontage([q[0], q[1]], e); k++; }
  const cost = performance.now() - t0;
  console.log(`# field cost town s0: build + ${k} frontage evaluations ${cost.toFixed(0)} ms of ${ms.toFixed(0)} ms (${((100 * cost) / ms).toFixed(2)}%)`);
  assert.ok(k > 100);
  assert.ok(cost <= 0.05 * ms, `field cost ${cost.toFixed(0)} ms vs generation ${ms.toFixed(0)} ms`);
});
