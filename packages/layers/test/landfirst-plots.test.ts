// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 28d (Amendment 20): land-first reserves, full plot partition, calibration and suburb ribbons (§6.5.1 steps
// 7–9 first half) on the sites of town, river-town, port-town and city (s0–s2). The inputs are read from generated
// models shared with landfirst.test.ts through the disk cache of landfirst-input.ts (run that file first to warm it).
import { test } from "node:test";
import assert from "node:assert/strict";
import { distPointSegment, polygonArea } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { difference, intersection, intersectConvex } from "../src/geom2/boolean.ts";
import { HOLE_GRID_M, HOLE_MAX_R_M } from "../src/invariants/holes.ts";
import { INF, edt2, fillPolys } from "../src/shared/outline.ts";
import type { Grid } from "../src/shared/outline.ts";
import { landFirst } from "../src/shared/landfirst/calibrate.ts";
import type { LandFirstResult } from "../src/shared/landfirst/calibrate.ts";
import { GREEN_SHARE } from "../src/tuning.ts";
import { genCached, inputs } from "./landfirst-input.ts";

const PRESETS = ["town", "river-town", "port-town", "city"];
const SEEDS = ["s0", "s1", "s2"];
const seen = { marketRow: 0, backLanes: 0, gardenBelts: 0, parks: 0, churchWhole: 0, churchOctagon: 0, merged: 0, backJoined: 0, ribbons: 0, ribbonFlex: 0, multiPass: 0, cases: 0 };
const area = (ps: readonly Polygon[]): number => ps.reduce((t, p) => t + polygonArea(p), 0);
const bbox = (p: Polygon): [number, number, number, number] => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const v of p.outer) { x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); }
  return [x0, y0, x1, y1];
};
/** A simple convex ring without holes (either orientation). */
function convex(p: Polygon): boolean {
  if ((p.holes ?? []).length > 0) return false;
  const r = p.outer, n = r.length;
  let sgn = 0;
  for (let i = 0; i < n; i++) {
    const a = r[i]!, b = r[(i + 1) % n]!, c = r[(i + 2) % n]!;
    const z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(z) < 1e-9) continue;
    if (sgn === 0) sgn = Math.sign(z); else if (Math.sign(z) !== sgn) return false;
  }
  return true;
}

function markSegment(mask: Uint8Array, g: Grid, a: Vec, b: Vec, r: number): void {
  const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - r - g.x0) / g.s)), i1 = Math.min(g.nx - 1, Math.ceil((Math.max(a[0], b[0]) + r - g.x0) / g.s));
  const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - r - g.y0) / g.s)), j1 = Math.min(g.ny - 1, Math.ceil((Math.max(a[1], b[1]) + r - g.y0) / g.s));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (distPointSegment([g.x0 + (i + 0.5) * g.s, g.y0 + (j + 0.5) * g.s], a, b) <= r) mask[j * g.nx + i] = 1;
}

/** Largest empty disk inside the footprint (INV-T1's measure) with greens (parks, garden yards) counted as empty. */
function largestEmptyDisk(r: LandFirstResult, plaza: Polygon, citadel: Polygon | null): { r: number; at: Vec } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of r.fp.polygon) for (const v of p.outer) { x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); }
  const s = HOLE_GRID_M, g: Grid = { x0: x0 - 2 * s, y0: y0 - 2 * s, nx: Math.ceil((x1 - x0) / s) + 4, ny: Math.ceil((y1 - y0) / s) + 4, s };
  const N = g.nx * g.ny, inside = new Uint8Array(N), cov = new Uint8Array(N);
  fillPolys(inside, g, r.fp.polygon);
  fillPolys(cov, g, r.plots.filter((p) => !p.garden && p.kind !== "park").map((p) => p.polygon));
  fillPolys(cov, g, [plaza, ...(citadel !== null ? [citadel] : [])]);
  for (const e of r.split.edges) if (e.cls !== "path") for (let i = 1; i < e.path.length; i++) markSegment(cov, g, e.path[i - 1]!, e.path[i]!, e.widthM / 2);
  const dc = new Float64Array(N), dout = new Float64Array(N);
  for (let k = 0; k < N; k++) { dc[k] = cov[k] === 1 ? 0 : INF; dout[k] = inside[k] === 1 ? INF : 0; }
  edt2(dc, g.nx, g.ny);
  edt2(dout, g.nx, g.ny);
  let best = 0, bk = 0;
  for (let k = 0; k < N; k++) if (inside[k] === 1 && cov[k] !== 1) { const d = Math.min(dc[k]!, dout[k]!); if (d > best) { best = d; bk = k; } }
  return { r: Math.sqrt(best) * s, at: [g.x0 + ((bk % g.nx) + 0.5) * s, g.y0 + (Math.floor(bk / g.nx) + 0.5) * s] };
}

/** INV-L1/L2/L3 on the standalone output: blocks do not overlap; per block, lots do not overlap, lie inside it and cover it. */
function lotInvariants(tag: string, r: LandFirstResult): void {
  const blocks = r.reserves.blocks;
  // Blocks do not overlap: each lies inside the footprint and the blocks' area sum is at most the footprint's.
  const sumB = area(blocks.map((b) => b.polygon)), fpA = area(r.fp.polygon);
  for (const b of blocks) assert.ok(area(difference(b.polygon, ...r.fp.polygon)) <= 0.5, `${tag}: block ${b.id} outside the footprint`);
  assert.ok(sumB <= fpA + 0.5, `${tag}: blocks ${sumB.toFixed(0)} m² > footprint ${fpA.toFixed(0)} m² (blocks overlap, INV-L2)`);
  const byBlock = new Map<string, Polygon[]>();
  for (const p of r.plots) if (p.block !== null) { let l = byBlock.get(p.block); if (l === undefined) byBlock.set(p.block, (l = [])); l.push(p.polygon); }
  for (const b of blocks) {
    const lots = byBlock.get(b.id) ?? [];
    assert.ok(lots.length > 0, `${tag}: block ${b.id} has no lot (INV-L3)`);
    const bbs = lots.map(bbox);
    for (let i = 0; i < lots.length; i++) {
      const out = area(difference(lots[i]!, b.polygon));
      assert.ok(out <= 0.5, `${tag}: a lot of block ${b.id} lies ${out.toFixed(2)} m² outside it (INV-L2)`);
      for (let j = i + 1; j < lots.length; j++) {
        if (!(bbs[i]![0] < bbs[j]![2] && bbs[j]![0] < bbs[i]![2] && bbs[i]![1] < bbs[j]![3] && bbs[j]![1] < bbs[i]![3])) continue;
        const ov = convex(lots[j]!) ? area(intersectConvex(lots[i]!, lots[j]!.outer)) : convex(lots[i]!) ? area(intersectConvex(lots[j]!, lots[i]!.outer)) : area(intersection(lots[i]!, lots[j]!));
        assert.ok(ov <= 0.5, `${tag}: two lots of block ${b.id} overlap by ${ov.toFixed(2)} m² (INV-L1)`);
      }
    }
    // Lots inside and pairwise disjoint: the uncovered area is the block area minus the lots' area sum.
    const A = polygonArea(b.polygon), unc = A - area(lots);
    assert.ok(unc <= Math.max(5, 0.01 * A), `${tag}: block ${b.id} (${A.toFixed(0)} m²) has ${unc.toFixed(1)} m² without a lot (INV-L3)`);
  }
  // Ribbons: outside the footprint, not overlapping each other.
  const rib = r.plots.filter((p) => p.ribbon);
  for (let i = 0; i < rib.length; i++) {
    assert.ok(area(intersection(rib[i]!.polygon, ...r.fp.polygon)) <= 0.5, `${tag}: ribbon ${rib[i]!.id} inside the footprint`);
    for (let j = i + 1; j < rib.length; j++) assert.ok(area(intersectConvex(rib[j]!.polygon, rib[i]!.polygon.outer)) <= 0.5, `${tag}: ribbons ${rib[i]!.id} and ${rib[j]!.id} overlap (INV-L1)`);
  }
}

for (const preset of PRESETS) {
  test(`landfirst: reserves, plots and calibration on ${preset} s0–s2`, () => {
    for (const seed of SEEDS) {
      const m = genCached(preset, seed);
      const inp = inputs(m);
      const lfIn = { site: inp.site, plaza: inp.plaza, market: inp.market, citadel: inp.citadel, approaches: inp.routes, population: inp.population, shanty: inp.shanty, seed: m.seed, layer: "town" };
      const t0 = performance.now();
      const r = landFirst(lfIn);
      const ms = performance.now() - t0;
      const tag = `${preset} ${seed}`;
      lotInvariants(tag, r);
      // Lot count (FR-21 base-plot equivalents) within ±5% of N.
      const count = r.inside + r.ribbon;
      assert.ok(Math.abs(count / r.target - 1) <= 0.05, `${tag}: ${count.toFixed(0)} base-plot equivalents vs N ${r.target} (${(100 * (count / r.target - 1)).toFixed(1)}%), passes ${JSON.stringify(r.passes.map((p) => [Math.round(p.aCore), Math.round(p.count)]))}`);
      // No hole over HOLE_MAX_R_M, greens counted as empty.
      const hole = largestEmptyDisk(r, inp.plaza, inp.citadel);
      assert.ok(hole.r <= HOLE_MAX_R_M, `${tag}: empty disk r ${hole.r.toFixed(1)} m at ${hole.at.map((x) => x.toFixed(0))}`);
      // Green share 3–8% of the footprint.
      const green = r.greenM2 / r.fpAreaM2;
      assert.ok(green >= GREEN_SHARE[0] && green <= GREEN_SHARE[2], `${tag}: green share ${(100 * green).toFixed(1)}%`);
      // Every churchyard one piece, inside the outline; greens are labelled.
      const cys = r.plots.filter((p) => p.kind === "churchyard");
      for (const c of cys) {
        assert.ok((c.polygon.holes ?? []).length === 0, `${tag}: churchyard ${c.id} has holes`);
        assert.ok(area(difference(c.polygon, ...r.fp.polygon)) <= 0.5, `${tag}: churchyard ${c.id} lies across the outline`);
      }
      assert.ok(cys.length >= 1, `${tag}: no churchyard`);
      for (const p of r.plots) if (p.kind === "park") assert.equal(p.garden, false);
      // Garden belts only in edge blocks.
      for (const p of r.plots) if (p.garden) assert.ok(p.g >= 0.6 - 1e-9, `${tag}: garden ${p.id} in a block of g ${p.g.toFixed(2)}`);
      // Deterministic (the cheaper cases: the full calibration twice).
      if (preset !== "city") {
        const again = landFirst(lfIn);
        const key = (x: LandFirstResult): string => JSON.stringify({ p: x.plots, b: x.reserves.blocks, a: x.aCore });
        assert.equal(key(again), key(r), `${tag}: two runs differ`);
      }
      seen.cases++;
      seen.marketRow += r.plots.filter((p) => p.marketRow).length;
      seen.backLanes += r.lanes.length;
      seen.gardenBelts += r.plots.filter((p) => p.garden && p.id.includes(".g")).length;
      seen.parks += r.reserves.stats.parks;
      seen.churchWhole += r.reserves.stats.churchWhole;
      seen.churchOctagon += r.reserves.stats.churchOctagon;
      seen.merged += r.partition.merged;
      seen.backJoined += r.partition.backJoined;
      seen.ribbons += r.ribbonPlots;
      seen.ribbonFlex += r.ribbonFlex ? 1 : 0;
      seen.multiPass += r.passes.length > 1 ? 1 : 0;
      console.log(`${tag}: N ${r.target}, eq ${r.inside.toFixed(0)} + ribbons ${r.ribbon.toFixed(0)} (${(100 * (count / r.target - 1)).toFixed(1)}%), plots ${r.insidePlots} + ${r.ribbonPlots}, passes ${r.passes.map((p) => `${(p.aCore / 1e3).toFixed(0)}k→${p.count.toFixed(0)}`).join(" ")}${r.ribbonFlex ? " (ribbons flexed)" : ""}, hole r ${hole.r.toFixed(1)} m, green ${(100 * green).toFixed(1)}%, churchyards ${cys.length}, parks ${r.reserves.stats.parks}, ${ms.toFixed(0)} ms`);
    }
  });
}

test("landfirst: exercised market rows, back lanes, garden belts, parks, both churchyard forms, merges, ribbons", () => {
  console.log(`exercised: ${JSON.stringify(seen)}`);
  assert.equal(seen.cases, PRESETS.length * SEEDS.length);
  for (const k of ["marketRow", "backLanes", "gardenBelts", "parks", "churchWhole", "churchOctagon", "merged", "backJoined", "ribbons", "multiPass"] as const) assert.ok(seen[k] > 0, `exercised ${k}`);
});
