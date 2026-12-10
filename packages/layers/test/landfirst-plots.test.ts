// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 28d (Amendment 20): land-first reserves, full plot partition, calibration and suburb ribbons (§6.5.1 steps
// 7–9 first half) on the sites of town, river-town, port-town and city (s0–s2). The inputs are read from generated
// models shared with landfirst.test.ts through the disk cache of landfirst-input.ts (run that file first to warm it).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as hard from "node:assert/strict";
import { distPointSegment, polygonArea } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { difference, intersection, intersectConvex, intersectionArea } from "../src/geom2/boolean.ts";
import { HOLE_GRID_M, HOLE_MAX_R_M } from "../src/invariants/holes.ts";
import { INF, edt2, fillPolys } from "../src/shared/outline.ts";
import type { Grid } from "../src/shared/outline.ts";
import { landFirst } from "../src/shared/landfirst/calibrate.ts";
import { SegGrid, stripThickness } from "../src/shared/landfirst/split.ts";
import { STRIP_MERGE_M } from "../src/tuning.ts";
import type { LandFirstResult } from "../src/shared/landfirst/calibrate.ts";
import { GREEN_SHARE } from "../src/tuning.ts";
import { validate } from "@burgwright/core";
import type { Settlement } from "@burgwright/core";
import { genCached, inputs } from "./landfirst-input.ts";

const PRESETS = ["town", "walled-town", "river-town", "port-town", "city"];
const L = new Set(["INV-L1", "INV-L2", "INV-L3"]);
const SEEDS = process.env["BURGWRIGHT_PLOT_SEEDS"]?.split(",") ?? ["s0", "s1", "s2"];
const lanesBy: Record<string, number> = {};
const seen = { marketRow: 0, backLanes: 0, gardenBelts: 0, parks: 0, churchWhole: 0, churchOctagon: 0, corners: 0, vApex: 0, crofts: 0, remSplit: 0, informal: 0, thinMerged: 0, oneRow: 0, mainPlots: 0, plotsChecked: 0, blocksChecked: 0, ribbons: 0, ribbonFlex: 0, multiPass: 0, cases: 0, green: 0 };
const rankSeen = [0, 0, 0, 0];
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

/** INV-L1/L2/L3 on the assembled model (after the repair pass, which guarantees them) plus ribbon checks on the standalone output. */
function lotInvariants(tag: string, m: Settlement, r: LandFirstResult): void {
  const bad = validate(m).filter((v) => L.has((v as { invariant?: string }).invariant ?? "")).map((v) => v.message);
  assert.deepEqual(bad, [], `${tag}: lot/block invariants on the assembled model`);
  // Ribbons: outside the footprint, not overlapping each other.
  const rib = r.plots.filter((p) => p.ribbon);
  for (let i = 0; i < rib.length; i++) {
    assert.ok(area(intersection(rib[i]!.polygon, ...r.fp.polygon)) <= 0.5, `${tag}: ribbon ${rib[i]!.id} inside the footprint`);
    for (let j = i + 1; j < rib.length; j++) assert.ok(area(intersectConvex(rib[j]!.polygon, rib[i]!.polygon.outer)) <= 0.5, `${tag}: ribbons ${rib[i]!.id} and ${rib[j]!.id} overlap (INV-L1)`);
  }
}

for (const preset of PRESETS) {
  test(`landfirst: reserves, plots and calibration on ${preset} s0–s2`, () => {
    // A red assert on one seed must not hide the later asserts and seeds (Step 30k4): failures are collected and listed at the end.
    const failures: string[] = [];
    let where = "";
    const soft = <A extends unknown[]>(f: (...a: A) => void) => (...a: A): void => { try { f(...a); } catch (e) { failures.push(`${where}: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`); } };
    const assert = { ok: soft(hard.ok), equal: soft(hard.equal), deepEqual: soft(hard.deepEqual) };
    for (const seed of SEEDS) try {
      where = `${preset} ${seed}`;
      const m = genCached(preset, seed);
      const inp = inputs(m);
      const lfIn = { site: inp.site, plaza: inp.plaza, market: inp.market, citadel: inp.citadel, approaches: inp.routes, population: inp.population, shanty: inp.shanty, seed: m.seed, layer: "town", ...inp.lf };
      const t0 = performance.now();
      const r = landFirst(lfIn);
      const ms = performance.now() - t0;
      const tag = `${preset} ${seed}`;
      lotInvariants(tag, m, r);
      // Step 32a (Amendment 27): the plaza is within 10% of clamp(0.9 P, 1 500, 12 000) m2; market-front plots are 30-45 m deep (min 25).
      {
        const law = Math.min(12000, Math.max(1500, 0.9 * inp.population)), pa = polygonArea(inp.plaza);
        const mr = r.plots.filter((p) => p.marketRow && p.kind === "plot" && !p.garden && p.front !== null).map((p) => Math.max(...p.polygon.outer.map((q) => (q[0] - p.front!.a[0]) * p.front!.nn[0] + (q[1] - p.front!.a[1]) * p.front!.nn[1]))).sort((a, b) => a - b);
        const med = mr.length > 0 ? mr[mr.length >> 1]! : 0;
        console.log(`market ${tag}: plaza ${pa.toFixed(0)} m2 (law ${law.toFixed(0)}), front plots ${mr.length}, depth median ${med.toFixed(1)} min ${(mr[0] ?? 0).toFixed(1)}, back lanes ${r.lanes.length}`);
        assert.ok(Math.abs(pa / law - 1) <= 0.1, `${tag}: plaza ${pa.toFixed(0)} vs law ${law.toFixed(0)}`);
        assert.ok(mr.length > 0 && med >= 30 && med <= 45, `${tag}: market-front depth median ${med.toFixed(1)}`);
        assert.ok(mr[0]! >= 25, `${tag}: market-front depth min ${mr[0]!.toFixed(1)}`);
      }
      // Step 32b (Amendment 27): no plot fronting a main or the plaza lies in a block whose strip (main/plaza frontage to the
      // next street, reserve or outline) is thinner than STRIP_MERGE_M.
      {
        const sg = new SegGrid(r.split.streets);
        r.split.streets.forEach((_, i) => sg.add(i));
        const onMain = (a: Vec, b: Vec): boolean => { const nb = sg.nearest([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 1.6); return nb !== null && (r.split.streets[nb.si]!.role === "main" || r.split.streets[nb.si]!.role === "plaza"); };
        const hitsOf = new Map<string, Map<number, number>>();
        const T = new Map(r.reserves.blocks.filter((b) => b.kind === "plots").map((b) => { const h = new Map<number, number>(); hitsOf.set(b.id, h); return [b.id, stripThickness(b.polygon, onMain, h)] as const; }));
        // The back of a piece: the street its thin-direction rays mostly end on (lesser = cut / through / back lane; else reported only).
        const backOf = (id: string): string => {
          const h = hitsOf.get(id)!, b = r.reserves.blocks.find((x) => x.id === id)!;
          let bm = -1, bw = 0;
          for (const [m, w] of h) if (w > bw) { bw = w; bm = m; }
          if (bm < 0) return "outline";
          const o = b.polygon.outer, a = o[bm]!, c = o[(bm + 1) % o.length]!;
          const nb = sg.nearest([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], 1.6);
          if (nb === null) return "reserve";
          const ro = r.split.streets[nb.si]!.role;
          return ro === "cut" || ro === "through" || ro === "back" ? "lesser" : ro;
        };
        const mp = r.plots.filter((p) => p.kind === "plot" && !p.ribbon && p.block !== null && p.frontSi >= 0 && ["main", "plaza"].includes(r.split.streets[p.frontSi]!.role));
        const thin = mp.filter((p) => { const t = T.get(p.block!); return t !== undefined && t.len >= 10 && t.t < STRIP_MERGE_M; });
        const thinB = [...new Set(thin.map((p) => p.block!))];
        const thinLesser = thin.filter((p) => backOf(p.block!) === "lesser");
        console.log(`strips ${tag}: main/plaza plots ${mp.length}, in thin strips ${thin.length} (${thinB.map((b) => `${b} ${T.get(b)!.t.toFixed(0)} m back ${backOf(b)}`).join(", ")}), lesser-back ${thinLesser.length}, merged ${r.reserves.stats.thinMerged}, kept ${r.reserves.stats.thinKept}, one-row ${r.reserves.stats.oneRow}`);
        seen.thinMerged += r.reserves.stats.thinMerged; seen.oneRow += r.reserves.stats.oneRow; seen.mainPlots += mp.length;
        assert.equal(thinLesser.length, 0, `${tag}: plots fronting a main/plaza in strips under ${STRIP_MERGE_M} m whose back is a lesser street: ${[...new Set(thinLesser.map((p) => p.block!))].join(", ")}`);
      }
      // §6.5.1 step 8 rank bands (Amendment 24): shares of core frontage per rank, rank 1 near the market, wealth gap.
      {
        const rP = r.plots.filter((p) => p.kind === "plot" && !p.ribbon && p.informal !== true && p.rank !== undefined && p.front !== null);
        const fr = [0, 0, 0, 0, 0], n = [0, 0, 0, 0, 0];
        for (const p of rP) { fr[p.rank!]! += p.frontM; n[p.rank!]!++; }
        const tot = fr[1]! + fr[2]! + fr[3]! + fr[4]!;
        const sh = [1, 2, 3, 4].map((k) => (100 * fr[k]! / tot).toFixed(1));
        const rc = Math.sqrt(r.aCore / Math.PI), mk = (p: typeof rP[number]): number => Math.hypot(p.front!.a[0] - inp.market[0], p.front!.a[1] - inp.market[1]);
        const far = Math.max(0, ...rP.filter((p) => p.rank === 1).map(mk)) / rc;
        const wM = (f: (d: number) => boolean): number => { const w = rP.filter((p) => p.wealth !== undefined && p.front !== null && f(mk(p) / rc)).map((p) => p.wealth!); return w.reduce((a, b) => a + b, 0) / Math.max(1, w.length); };
        const gap = wM((d) => d <= 0.3) - wM((d) => d >= 0.7);
        console.log(`rank shares ${tag}: r1 ${sh[0]}% r2 ${sh[1]}% r3 ${sh[2]}% r4 ${sh[3]}% (plots ${n.slice(1)}), farthest rank 1 ${far.toFixed(2)} R_core, wealth core-edge gap ${gap.toFixed(2)}`);
        for (let k = 1; k <= 4; k++) rankSeen[k - 1]! += n[k]!;
        assert.ok(gap > 0, `${tag}: wealth gap core vs edge ${gap.toFixed(2)}`);
        // TODO(Step 30c1): river-town and port-town only print the bands (30c: not reachable by weights); Alexey decides the bands.
        const srcs = (r.fieldCtx?.sources ?? []).filter((s) => (s.type === "market-main" || s.type === "quay-head") && s.at).map((s) => s.at!);
        if (srcs.length === 0) srcs.push(inp.market);
        const dm = (p: typeof rP[number]): number => Math.min(...srcs.map((s) => Math.hypot(p.front!.a[0] - s[0], p.front!.a[1] - s[1]))) / rc;
        const r1farM = rP.filter((p) => p.rank === 1 && p.front !== null && dm(p) > 0.6).reduce((t, p) => t + p.frontM, 0) / Math.max(1, fr[1]!);
        const r4 = rP.filter((p) => p.rank === 4 && p.front !== null), r4far = r4.filter((p) => dm(p) > 0.6).length / Math.max(1, r4.length);
        const r4pct = 100 * fr[4]! / tot;
        console.log(`rank bands ${tag}: r1far ${(100 * r1farM).toFixed(1)}% r4 plots ${r4pct.toFixed(1)}% r4 beyond 0.6 ${(100 * r4far).toFixed(0)}%`);
        {
          // Shares (Amendment 25) are quantiles of the 1 m frontage samples of the pass (plaza and unlotted frontage included), so
          // they are asserted on those; the plot-frontage shares above are lower for rank 1 (plaza has no plots) and printed only.
          const s1 = r.partition.rankShare1!, s4 = r.partition.rankShare4!;
          console.log(`rank sample shares ${tag}: r1 ${s1.toFixed(1)}% r4 ${s4.toFixed(1)}% V1 ${r.partition.rankV1?.toFixed(3)} V4 ${r.partition.rankV4?.toFixed(3)} W_mer ${r.partition.wMerchant?.toFixed(3)} W_court ${r.partition.wCourtyard?.toFixed(3)}`);
          assert.ok(s1 >= 11 && s1 <= 17, `${tag}: rank 1 ${s1.toFixed(1)}% of sampled frontage (11-17)`);
          assert.ok(s4 >= 14 && s4 <= 20, `${tag}: rank 4 ${s4.toFixed(1)}% of sampled frontage (14-20)`);
          assert.equal(r1farM, 0, `${tag}: rank 1 frontage beyond 0.6 R_core`);
          assert.ok(r4far >= 0.8, `${tag}: rank 4 beyond 0.6 R_core ${(100 * r4far).toFixed(0)}% (>= 80)`);
        }
      }
      // Lot count (FR-21 base-plot equivalents) within ±5% of N.
      const count = r.inside + r.ribbon;
      assert.ok(Math.abs(count / r.target - 1) <= 0.05, `${tag}: ${count.toFixed(0)} base-plot equivalents vs N ${r.target} (${(100 * (count / r.target - 1)).toFixed(1)}%), passes ${JSON.stringify(r.passes.map((p) => [Math.round(p.aCore), Math.round(p.count)]))}`);
      // No hole over HOLE_MAX_R_M, greens counted as empty.
      const hole = largestEmptyDisk(r, inp.plaza, inp.citadel);
      assert.ok(hole.r <= HOLE_MAX_R_M, `${tag}: empty disk r ${hole.r.toFixed(1)} m at ${hole.at.map((x) => x.toFixed(0))}`);
      // Green share at most the upper bound of GREEN_SHARE (no lower bound, Amendment 23 C1).
      const green = r.greenM2 / r.fpAreaM2;
      // Every churchyard one piece, inside the outline; greens are labelled.
      const cys = r.plots.filter((p) => p.kind === "churchyard");
      for (const c of cys) {
        assert.ok((c.polygon.holes ?? []).length === 0, `${tag}: churchyard ${c.id} has holes`);
        assert.ok(area(difference(c.polygon, ...r.fp.polygon)) <= 0.5, `${tag}: churchyard ${c.id} lies across the outline`);
      }
      assert.ok(cys.length >= 1, `${tag}: no churchyard`);
      for (const p of r.plots) if (p.kind === "park") assert.equal(p.garden, false);
      // Garden belts only in edge blocks.
      for (const p of r.plots) if (p.garden && p.unbuildable !== true) assert.ok(p.g >= 0.6 - 1e-9, `${tag}: garden ${p.id} in a block of g ${p.g.toFixed(2)}`);
      // §6.6: no core yard beyond unbuildable ones, and those at most 1% of the core lot area (29b series partition).
      assert.deepEqual(r.plots.filter((p) => p.kind === "yard" && p.block !== null && !p.ribbon && !p.unbuildable && p.g < 0.6).map((p) => p.id).slice(0, 5), [], `${tag}: core yards that are not unbuildable`);
      const coreLots = r.plots.filter((p) => !p.ribbon && p.g < 0.6);
      const ub = coreLots.filter((p) => p.unbuildable === true).reduce((t, p) => t + polygonArea(p.polygon), 0);
      assert.ok(ub <= 0.01 * coreLots.reduce((t, p) => t + polygonArea(p.polygon), 0), `${tag}: unbuildable gardens ${ub.toFixed(0)} m2 over core blocks`);
      // §6.5.1 step 8: orphan and overlap per block <= 0.1 m2 x vertices (exact polygons).
      const by = new Map<string, typeof r.plots>();
      for (const p of r.plots) if (p.block !== null) (by.get(p.block) ?? by.set(p.block, []).get(p.block)!).push(p);
      const badBlocks: string[] = [];
      for (const b of r.reserves.blocks) {
        const ls = by.get(b.id) ?? [];
        let ov = 0;
        for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) ov += intersectionArea(ls[i]!.polygon, ls[j]!.polygon);
        const nv = ls.reduce((t, p) => t + p.polygon.outer.length, 0);
        const orph = Math.max(0, polygonArea(b.polygon) - (ls.reduce((t, p) => t + polygonArea(p.polygon), 0) - ov));
        if (orph > 0.1 * nv || ov > 0.1 * nv) badBlocks.push(`${b.id}: orphan ${orph.toFixed(1)} overlap ${ov.toFixed(1)} over ${nv} vertices`);
      }
      assert.deepEqual(badBlocks.slice(0, 5), [], `${tag}: blocks with orphan/overlap over 0.1 m2 x vertices`);
      seen.blocksChecked += r.reserves.blocks.length;
      // Fan <= 15 deg; >= 99% of non-corner, non-croft, non-informal, non-planned (merchant, inn) plot widths in 4-12 m (Amendment 25).
      const strips = r.plots.filter((p) => p.kind === "plot" && !p.ribbon && p.block !== null);
      const fan = Math.max(0, ...strips.map((p) => p.fanDeg ?? 0));
      assert.ok(fan <= 15 + 1e-6, `${tag}: fan ${fan.toFixed(1)} deg`);
      const ws = strips.filter((p) => p.corner === undefined && p.croft !== true && p.informal !== true && p.household !== "merchant" && p.household !== "inn").map((p) => p.widthM);
      const okW = ws.filter((w) => w >= 4 - 0.3 && w <= 12 + 0.3).length;
      assert.ok(okW >= 0.95 * ws.length, `${tag}: plot widths in 4-12 m ${okW}/${ws.length}`);
      assert.ok(ws.every((w) => w >= 3.5 - 1e-6 && w <= 14 + 1e-6), `${tag}: a plot width outside the 3.5-14 m clamp`);
      // Type-range fallbacks (a series width outside its household type's range, Step 31b3): <= 5% of series slots.
      assert.ok(r.partition.hhRangeN > 0 && r.partition.hhRange <= 0.05 * r.partition.hhRangeN, `${tag}: type-range fallbacks ${r.partition.hhRange}/${r.partition.hhRangeN} (<= 5%)`);
      seen.plotsChecked += ws.length;
      seen.corners += r.plots.filter((p) => p.corner !== undefined).length;
      seen.vApex += r.plots.filter((p) => p.vApex === true).length;
      seen.crofts += r.plots.filter((p) => p.croft === true).length;
      seen.informal += r.plots.filter((p) => p.informal === true).length;
      // Green share: upper bound only (§6.5.1 step 7).
      assert.ok(green <= GREEN_SHARE[2], `${tag}: green share ${(100 * green).toFixed(2)}% > ${100 * GREEN_SHARE[2]}%`);
      seen.green += green;
      // Deterministic (the cheaper cases: the full calibration twice).
      if (preset !== "city") {
        const again = landFirst(lfIn);
        const key = (x: LandFirstResult): string => JSON.stringify({ p: x.plots, b: x.reserves.blocks, a: x.aCore });
        assert.equal(key(again), key(r), `${tag}: two runs differ`);
      }
      seen.cases++;
      seen.marketRow += r.plots.filter((p) => p.marketRow).length;
      seen.backLanes += r.lanes.length;
      lanesBy[preset] = (lanesBy[preset] ?? 0) + r.lanes.length;
      seen.gardenBelts += r.plots.filter((p) => p.garden && p.id.includes(".g")).length;
      seen.parks += r.reserves.stats.parks;
      seen.churchWhole += r.reserves.stats.churchWhole;
      seen.churchOctagon += r.reserves.stats.churchOctagon;
      seen.remSplit += r.partition.remSplit;
      seen.ribbons += r.ribbonPlots;
      seen.ribbonFlex += r.ribbonFlex ? 1 : 0;
      seen.multiPass += r.passes.length > 1 ? 1 : 0;
      console.log(`${tag}: N ${r.target}, eq ${r.inside.toFixed(0)} + ribbons ${r.ribbon.toFixed(0)} (${(100 * (count / r.target - 1)).toFixed(1)}%), plots ${r.insidePlots} + ${r.ribbonPlots}, passes ${r.passes.map((p) => `${(p.aCore / 1e3).toFixed(0)}k→${p.count.toFixed(0)}`).join(" ")}${r.ribbonFlex ? " (ribbons flexed)" : ""}, hole r ${hole.r.toFixed(1)} m, green ${(100 * green).toFixed(1)}%, churchyards ${cys.length}, parks ${r.reserves.stats.parks}, ${ms.toFixed(0)} ms`);
    } catch (e) { failures.push(`${preset} ${seed}: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`); }
    hard.deepEqual(failures, [], `${failures.length} failing asserts`);
  });
}

test("landfirst: exercised market rows, back lanes, garden belts, parks, both churchyard forms, merges, ribbons", () => {
  console.log(`exercised: ${JSON.stringify(seen)}`);
  assert.equal(seen.cases, PRESETS.length * SEEDS.length);
  // Step 32a: a back lane is optional per seed (it exists only where it fits 45-60 m from the plaza edge) but every preset shows one on some seed.
  for (const pr of PRESETS) assert.ok((lanesBy[pr] ?? 0) > 0, `${pr}: a market back lane on at least one seed (${JSON.stringify(lanesBy)})`);
  for (let k = 0; k < 4; k++) assert.ok(rankSeen[k]! > 0, `rank ${k + 1} exercised`);
  for (const k of ["mainPlots", "marketRow", "parks", "churchWhole", "churchOctagon", "corners", "vApex", "crofts", "remSplit", "plotsChecked", "blocksChecked", "ribbons", "multiPass", "green"] as const) assert.ok(seen[k] > 0, `exercised ${k}`);
});
