// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 §13 "Households" [Amendment 23]: over 5 seeds of town, walled-town, port-town and city (one test per preset, so a
// preset can be run alone with --test-name-pattern; the city takes ~78 s per generate). Every number is printed per seed
// and the test asserts it exercised corner, amalgamated, through and shallow-retyped plots.
// Measured on the model (lot tags + deriveBuildings), no generator internals.
import { test } from "node:test";
import assert from "node:assert/strict";
import { deriveBuildings } from "@burgwright/core";
import type { Settlement } from "@burgwright/core";
import { distPointSegment, polygonArea, polygonEdges } from "@burgwright/core/geom";
import { sideStreet } from "../../core/src/derive/buildings.ts";
import { HOUSEHOLD_SPEC } from "../../core/src/derive/households.ts";
import { frontageOf, gen } from "./sweep.ts";

const SEEDS = (process.env["HH_SEEDS"] ?? "s0,s1,s2,s3,s4").split(",");
const median = (a: number[]): number => { const s = [...a].sort((x, y) => x - y); return s.length === 0 ? NaN : s[Math.floor((s.length - 1) / 2)]!; };
const AMALG = new Set(["merchant", "inn"]);

interface Row { seed: string; [k: string]: number | string }

type P2 = readonly [number, number];
/** §13 corner number [Amendment 28]: a building's front reaches the corner end of the owner frontage within 1 m, measured along
 *  that frontage from the acute-tip setback point (an acute corner starts where the shortest square fit clears the side street). */
function cornerReaches(ring: readonly P2[], cvs: readonly P2[], front: readonly P2[], lim: number, rings: readonly (readonly P2[])[]): boolean {
  const dFront = (p: P2): number => { let d = Infinity; for (let i = 0; i + 1 < front.length; i++) d = Math.min(d, distPointSegment([p[0], p[1]], front[i]! as never, front[i + 1]! as never)); return d; };
  for (const c of cvs) {
    // Frontage tangent at the corner end.
    let bi = 0, bd = Infinity;
    for (let i = 0; i + 1 < front.length; i++) { const d = distPointSegment([c[0], c[1]], front[i]! as never, front[i + 1]! as never); if (d < bd) { bd = d; bi = i; } }
    const a = front[bi]!, b = front[bi + 1]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-9) continue;
    const u: P2 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    let cx = 0, cy = 0;
    for (const q of ring) { cx += q[0]; cy += q[1]; }
    cx /= ring.length; cy /= ring.length;
    const sg = (cx - c[0]) * u[0] + (cy - c[1]) * u[1] >= 0 ? 1 : -1;
    const i0 = ring.findIndex((q) => q[0] === c[0] && q[1] === c[1]);
    let theta = 90;
    if (i0 >= 0) {
      const p = ring[(i0 + ring.length - 1) % ring.length]!, q = ring[(i0 + 1) % ring.length]!;
      const x1 = p[0] - c[0], y1 = p[1] - c[1], x2 = q[0] - c[0], y2 = q[1] - c[1];
      theta = (Math.acos((x1 * x2 + y1 * y2) / (Math.hypot(x1, y1) * Math.hypot(x2, y2))) * 180) / Math.PI;
    }
    for (const r of rings) {
      const fr = r.filter((v) => dFront(v) <= lim + 1.2);
      if (fr.length === 0) continue;
      let depth = 0;
      for (const v of r) depth = Math.max(depth, dFront(v) - lim);
      const setback = theta < 89 ? depth / Math.tan((theta * Math.PI) / 180) : 0;
      const sT = (c[0] * u[0] + c[1] * u[1]) + sg * setback;
      if (fr.some((v) => Math.abs(v[0] * u[0] + v[1] * u[1] - sT) <= 1)) return true;
    }
  }
  return false;
}

function measure(m: Settlement, preset: string, seed: string): Row {
  const lots = Object.values(m.lots).filter((l) => l.layer === "town");
  const hhLots = lots.filter((l) => l.tags?.["household"] !== undefined && l.tags?.["informal"] === undefined && (l.use === "residential" || l.use === "commercial"));
  const isCore = (l: (typeof lots)[number]): boolean => { const u = m.districts[m.blocks[l.block]?.district ?? ""]?.use; return u === "core" || u === "market" || u === "waterfront"; };
  const landmarkLots = new Set(Object.values(m.landmarks).map((l) => l.lot).filter((x): x is string => x !== null));

  let formal = 0, formalOk = 0, corner = 0, amalgamated = 0, through = 0, shallow = 0;
  const depths: number[] = [], depths1: number[] = [];
  let wingEligible = 0, wingDone = 0, cornerPlots = 0, cornerOk = 0, cornerOldOk = 0, cornerMeasured = 0;
  let frontLen = 0, frontBuilt = 0, passLots = 0;
  for (const l of hhLots) {
    const hh = l.tags!["household"]!;
    const rank = Number(l.tags!["rank"] ?? 4);
    const F = frontageOf(m, l);
    const ct = l.tags!["corner"];
    const side = ct !== undefined && Object.hasOwn(m.streetEdges, ct) ? (m.streetEdges[ct]!.path as never[]) : sideStreet(m, l.area as never, l.frontage);
    const isCorner = side !== null;
    const isAm = AMALG.has(hh);
    const isThrough = l.tags!["back"] !== undefined;
    if (isCorner) corner++;
    if (isAm) amalgamated++;
    if (isThrough) through++;
    if (F <= 0) continue;
    const area = polygonArea(l.area);
    const depth = area / F;
    const spec = Object.hasOwn(HOUSEHOLD_SPEC, hh) ? HOUSEHOLD_SPEC[hh]! : undefined;
    // Shallow retype: a row-house or cottage on a plot of rank 1-2 (those ranks never draw them) or too shallow for a street range of the type.
    if ((hh === "row-house" || hh === "cottage") && rank <= 2) shallow++;
    if (isCore(l)) { depths.push(depth); if (rank === 1) depths1.push(depth); }
    if (!isCorner && !isAm && !isThrough && rank >= 1) {
      formal++;
      if (F >= 4 - 0.3 && F <= 12 + 0.3) formalOk++;
    }
    if (rank > 3 || spec === undefined) continue;
    const bs = deriveBuildings(m, l.id);
    if (bs.length === 0) continue;
    const rings = bs.map((b) => b.footprint.outer);
    const dBuilding = (p: readonly number[]): number => {
      let d = Infinity;
      for (const r of rings) for (let i = 0; i < r.length; i++) d = Math.min(d, distPointSegment([p[0]!, p[1]!], r[i]! as never, r[(i + 1) % r.length]! as never));
      return d;
    };
    // Built frontage: samples every 1 m along the boundary edges within the kerb band of the fronting street.
    const e = m.streetEdges[l.frontage];
    if (e !== undefined) {
      const lim = e.widthM / 2 + 1.2;
      const near = (p: readonly number[]): boolean => { for (let i = 0; i + 1 < e.path.length; i++) if (distPointSegment([p[0]!, p[1]!], e.path[i]! as never, e.path[i + 1]! as never) <= lim) return true; return false; };
      const r = l.area.outer;
      for (let i = 0; i < r.length; i++) {
        const a = r[i]!, b = r[(i + 1) % r.length]!;
        if (!near(a) || !near(b)) continue;
        const len = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!), n = Math.max(1, Math.ceil(len));
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n;
          frontLen += len / n;
          if (dBuilding([a[0]! + t * (b[0]! - a[0]!), a[1]! + t * (b[1]! - a[1]!)]) <= 0.8) frontBuilt += len / n;
        }
      }
      // Corner point: a lot vertex at the fronting kerb and within 5 m of the side street.
      if (isCorner) {
        cornerPlots++;
        const cv = l.area.outer.filter((p) => near(p) && side!.some((q, i) => i + 1 < side!.length && distPointSegment([p[0]!, p[1]!], q as never, side![i + 1]! as never) <= 5 + (ct !== undefined && Object.hasOwn(m.streetEdges, ct) ? m.streetEdges[ct]!.widthM / 2 : 0)));
        if (cv.length > 0) {
          cornerMeasured++;
          if (cv.some((p) => dBuilding(p) <= 1)) cornerOldOk++;
          if (cornerReaches(l.area.outer as never, cv as never, e.path as never, lim, bs.map((b) => b.footprint.outer as never))) cornerOk++;
          else if (process.env["HH_DEBUG"] !== undefined) console.log(`# corner miss ${l.id} hh=${hh} rank=${rank} area=${area.toFixed(0)} F=${F.toFixed(1)} uses=${bs.map((b) => b.use).join(",")} cv=${JSON.stringify(cv.map((q) => q.map((x) => Math.round(x))))}`);
        }
      }
    }
    if (spec.wing !== undefined && F >= 5.5 && depth >= (spec.sd[1] + 3.4) / 0.66) {
      wingEligible++;
      if (bs.some((b) => b.use === "wing")) wingDone++;
    }
    passLots++;
  }
  // Open or yard lots without a landmark inside core blocks (area share of core lot area).
  let coreArea = 0, openArea = 0;
  for (const l of lots) {
    if (!isCore(l)) continue;
    const a = polygonArea(l.area);
    coreArea += a;
    if ((l.use === "yard" || l.use === "open") && !landmarkLots.has(l.id)) openArea += a;
  }
  // Through plots with a warehouse (port-town).
  let throughWh = 0, wharfMerchant = 0;
  for (const l of hhLots) {
    if (l.tags!["back"] !== undefined && deriveBuildings(m, l.id).some((b) => b.use === "warehouse")) throughWh++;
    if (l.tags!["household"] === "merchant" && m.streetEdges[l.frontage]?.class === "quay") wharfMerchant++;
  }
  const row: Row = {
    seed, plots: hhLots.length, formal, widthOk: formal === 0 ? NaN : formalOk / formal, corner, amalgamated, through, shallow,
    depthMedian: median(depths), depth1Median: median(depths1), openShare: coreArea === 0 ? 0 : openArea / coreArea,
    frontage: frontLen === 0 ? NaN : frontBuilt / frontLen,
    wingEligible, wingShare: wingEligible === 0 ? NaN : wingDone / wingEligible,
    cornerMeasured, cornerOldShare: cornerMeasured === 0 ? NaN : cornerOldOk / cornerMeasured, cornerShare: cornerMeasured === 0 ? NaN : cornerOk / cornerMeasured, throughWh, wharfMerchant,
  };
  console.log(`# households ${preset} ${seed}: ${Object.entries(row).filter(([k]) => k !== "seed").map(([k, v]) => `${k} ${typeof v === "number" && !Number.isInteger(v) ? v.toFixed(3) : v}`).join(", ")}`);
  void cornerPlots; void passLots;
  return row;
}

const cache = new Map<string, Row[]>();
function rowsOf(preset: string): Row[] {
  if (!cache.has(preset)) cache.set(preset, SEEDS.map((seed) => measure(gen(preset, seed), preset, seed)));
  return cache.get(preset)!;
}

for (const preset of ["town", "walled-town", "port-town", "city"]) {
  const sumOf = (k: string): number => rowsOf(preset).reduce((s, r) => s + (r[k] as number), 0);
  test(`households ${preset} (${SEEDS.length} seeds): exercised corner, amalgamated, through, shallow-retyped`, { timeout: 3_000_000 }, () => {
    assert.ok(sumOf("corner") > 0, `${preset}: corner plots exercised`);
    assert.ok(sumOf("amalgamated") > 0, `${preset}: amalgamated plots exercised`);
    assert.ok(sumOf("shallow") > 0, `${preset}: shallow-retyped plots exercised`);
    if (preset === "port-town") assert.ok(sumOf("through") > 0, `${preset}: through plots exercised`); // the city is no port: no quay, no through plot (Step 30i2)
    if (preset === "port-town") {
      assert.ok(sumOf("throughWh") >= 1, "port-town: >= 1 through plot with a warehouse");
      assert.ok(sumOf("wharfMerchant") >= 1, "port-town: >= 1 wharf merchant house");
    }
  });
  // Step 32b (Amendment 27): the rank 1 depth band is a hard assert on town, walled-town and port-town.
  if (preset !== "city") test(`households ${preset} (${SEEDS.length} seeds): median rank 1 depth 30-45 m`, { timeout: 3_000_000 }, () => {
    const bad = rowsOf(preset).filter((r) => !((r["depth1Median"] as number) >= 30 && (r["depth1Median"] as number) <= 45)).map((r) => `${r.seed} ${(r["depth1Median"] as number).toFixed(1)}`);
    assert.deepEqual(bad, [], `${preset}: median rank 1 depth outside 30-45 m`);
  });
  // The measured numbers (printed per seed above) miss several §13 bounds on the current generator; they stay `todo` with the
  // measurements until Alexey decides whether to tune the generator or the bounds (hand-back, 29i).
  test(`households ${preset} (${SEEDS.length} seeds): §13 numbers`, { timeout: 3_000_000, todo: "measured numbers miss widths 99%, depth 25-40, frontage 90%, wings 85%, corner 90% on some seeds; see progress 29i" }, () => {
    for (const r of rowsOf(preset)) {
      const tag = `${preset} ${r.seed}`;
      assert.ok((r["widthOk"] as number) >= 0.95, `${tag}: plot widths 4-12 m ${r["widthOk"]} (>= 0.95)`);
      assert.ok((r["openShare"] as number) <= 0.01, `${tag}: open/yard share of core lot area ${r["openShare"]} (<= 0.01)`);
      assert.ok((r["depthMedian"] as number) >= 20 && (r["depthMedian"] as number) <= 30, `${tag}: median core depth ${r["depthMedian"]} (20-30)`);
      assert.ok((r["depth1Median"] as number) >= 30 && (r["depth1Median"] as number) <= 45, `${tag}: median rank 1 depth ${r["depth1Median"]} (30-45)`);
      assert.ok((r["frontage"] as number) >= 0.9, `${tag}: built frontage ${r["frontage"]} (>= 0.9)`);
      assert.ok((r["wingShare"] as number) >= 0.85 || Number.isNaN(r["wingShare"] as number), `${tag}: wings ${r["wingShare"]} (>= 0.85)`);
      assert.ok((r["cornerShare"] as number) >= 0.9 || Number.isNaN(r["cornerShare"] as number), `${tag}: corner buildings ${r["cornerShare"]} (>= 0.9)`);
    }
  });
}
