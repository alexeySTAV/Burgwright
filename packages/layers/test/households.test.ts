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
import { retagCorners } from "../src/shared/landfirst/wire.ts";
import { HOUSEHOLD_SPEC } from "../../core/src/derive/households.ts";
import { insideLot, rect, rectLike } from "../../core/src/derive/rules.ts";
import { frontageOf, gen } from "./sweep.ts";
import { backCourtP, BACKCOURT_MIN_DEPTH_M } from "../src/shared/town.ts";

const SEEDS = (process.env["HH_SEEDS"] ?? "s0,s1,s2,s3,s4").split(",");
const median = (a: number[]): number => { const s = [...a].sort((x, y) => x - y); return s.length === 0 ? NaN : s[Math.floor((s.length - 1) / 2)]!; };
const AMALG = new Set(["merchant", "inn"]);

interface Row { seed: string; [k: string]: number | string }

type P2 = readonly [number, number];
/** The acute-tip setback at corner end c (Step 33f): the first offset (0.25 m steps) along the frontage, away from the corner, at which
 *  a 3 m wide fit square to the frontage, reaching `depthB` beyond the kerb band, clears the lot's outline. */
function clearOff(ring: readonly P2[], c: P2, u: P2, cen: P2, tB: number): number | null {
  const n: P2 = (cen[0] - c[0]) * -u[1] + (cen[1] - c[1]) * u[0] >= 0 ? [-u[1], u[0]] : [u[1], -u[0]];
  const fr = { o: [c[0], c[1]], u: [u[0], u[1]], n: [n[0], n[1]], width: 0, depth: 0 } as never;
  for (let off = 0; off <= 40; off += 0.25) {
    for (const dt of [0.3, 0.8, 1.5, 2.2]) {
      if (tB - dt < 3) continue;
      const rg = rect(fr, off, off + 3, dt, tB);
      if (rg !== null && insideLot(rg, { outer: ring as never })) return off;
    }
  }
  return null;
}

/** §13 corner number [Amendment 28]: a building's front reaches the corner end of the owner frontage within 1 m, measured along
 *  that frontage from the acute-tip setback point (an acute corner starts where the shortest square fit clears the side street):
 *  the setback from the corner angle, or where a square fit of the building's depth first clears the lot's outline (Step 33f). */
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
    const us: P2 = [u[0] * sg, u[1] * sg];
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
      const co = clearOff(ring, c, us, [cx, cy], Math.max(3.2, lim + Math.round(depth * 4) / 4 - dFront(c)));
      const sC = (c[0] * u[0] + c[1] * u[1]) + sg * (co ?? Infinity);
      if (co !== null && fr.some((v) => Math.abs(v[0] * u[0] + v[1] * u[1] - sC) <= 1)) return true;
    }
  }
  return false;
}

function measure(m: Settlement, preset: string, seed: string): Row {
  const lots = Object.values(m.lots).filter((l) => l.layer === "town");
  const hhLots = lots.filter((l) => l.tags?.["household"] !== undefined && l.tags?.["informal"] === undefined && (l.use === "residential" || l.use === "commercial"));
  const isCore = (l: (typeof lots)[number]): boolean => { const u = m.districts[m.blocks[l.block]?.district ?? ""]?.use; return u === "core" || u === "market" || u === "waterfront"; };
  // The tag is the geometric rule: no untagged plot meets it, and no tagged plot misses it.
  const probe = hhLots.map((l) => ({ area: l.area, frontage: l.frontage, tags: { ...l.tags! } }));
  const [, staleTags, untaggedGeo] = retagCorners(probe as never, Object.entries(m.streetEdges).map(([id, e]) => ({ id, path: e.path, widthM: e.widthM, ...(e.crossing !== undefined ? { crossing: e.crossing } : {}) })));
  const landmarkLots = new Set(Object.values(m.landmarks).map((l) => l.lot).filter((x): x is string => x !== null));

  let formal = 0, formalOk = 0, corner = 0, amalgamated = 0, through = 0, shallow = 0;
  const depths: number[] = [], depths1: number[] = [];
  const bdByRank: number[][] = [[], [], [], []], wingLens: number[] = [];
  let wingEligible = 0, wingDone = 0, cornerPlots = 0, cornerOk = 0, cornerOldOk = 0, cornerMeasured = 0;
  let frontLen = 0, frontBuilt = 0, passLots = 0;
  const wByRank: number[][] = [[], [], [], []], dByRank: number[][] = [[], [], [], []];
  let wingEligAll = 0, wingDoneAll = 0, aspectBad = 0, aspectN = 0, wingWide = 0, wingN = 0;
  for (const l of hhLots) {
    const hh = l.tags!["household"]!;
    const rank = Number(l.tags!["rank"] ?? 4);
    const F = frontageOf(m, l);
    const ct = l.tags!["corner"];
    // One corner definition, shared with generation: the `corner=` tag (retagCorners applies the geometric rule to the final plots).
    const side = ct !== undefined && Object.hasOwn(m.streetEdges, ct) ? (m.streetEdges[ct]!.path as never[]) : null;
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
    if (!isCorner && !isAm && !isThrough && rank >= 1 && rank <= 4) { wByRank[rank - 1]!.push(F); dByRank[rank - 1]!.push(depth); }
    if (isCore(l)) { depths.push(depth); if (rank === 1) depths1.push(depth); }
    if (!isCorner && !isAm && !isThrough && rank >= 1) {
      formal++;
      if (F >= 4 - 0.3 && F <= 12 + 0.3) formalOk++;
    }
    if (spec !== undefined && !isCorner && !isThrough && !isAm) {
      // Built depth (Step 31c): farthest vertex of the street range and wing from the frontage polyline.
      const fe = m.streetEdges[l.frontage];
      const bb = deriveBuildings(m, l.id).filter((b) => b.use === "house" || b.use === "wing");
      if (fe !== undefined && bb.length > 0) {
        let far = 0;
        for (const b of bb) for (const v of b.footprint.outer) { let d = Infinity; for (let i = 0; i + 1 < fe.path.length; i++) d = Math.min(d, distPointSegment([v[0]!, v[1]!], fe.path[i]! as never, fe.path[i + 1]! as never)); far = Math.max(far, d - fe.widthM / 2); }
        bdByRank[rank - 1]!.push(far);
        if (rank <= 3 && bb.some((b) => b.use === "wing")) wingLens.push(far);
      }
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
      const smp: { len: number; ok: boolean }[] = [];
      for (let i = 0; i < r.length; i++) {
        const a = r[i]!, b = r[(i + 1) % r.length]!;
        if (!near(a) || !near(b)) continue;
        const len = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!), n = Math.max(1, Math.ceil(len));
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n;
          smp.push({ len: len / n, ok: dBuilding([a[0]! + t * (b[0]! - a[0]!), a[1]! + t * (b[1]! - a[1]!)]) <= 0.8 });
        }
      }
      // A gap passage (pend or foot gap, <= 3.5 m) between two built stretches of the plot is part of the plot [Amendment 25].
      for (let i = 0; i < smp.length; i++) {
        if (smp[i]!.ok) continue;
        let j = i, w = 0;
        while (j < smp.length && !smp[j]!.ok) { w += smp[j]!.len; j++; }
        if (i > 0 && j < smp.length && w <= 3.5) for (let k = i; k < j; k++) smp[k]!.ok = true;
        i = j - 1;
      }
      for (const q of smp) { frontLen += q.len; if (q.ok) frontBuilt += q.len; }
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
    for (const b of bs) {
      const o = b.footprint.outer;
      let sh = Infinity, lg = 0;
      for (let i = 0; i < o.length; i++) { const a = o[i]!, c = o[(i + 1) % o.length]!; const el = Math.hypot(c[0]! - a[0]!, c[1]! - a[1]!); if (el > 0.3) { sh = Math.min(sh, el); lg = Math.max(lg, el); } }
      if (b.use !== "inn-wing" && b.use !== "warehouse" && polygonArea(b.footprint) >= 20) { aspectN++; if (lg > 4 * sh + 0.05) aspectBad++; }
      if (b.use === "wing" && hh !== "merchant") { wingN++; if (sh > spec.wing!.w[1] + 0.3 && sh > 0) wingWide++; }
    }
    const bandMin = rank <= 2 ? 12 : rank === 3 ? 9 : 5;
    if (spec.wing !== undefined && F >= 4.5 && rectLike(l.area.outer as never) && bandMin - spec.sd[1] >= 3 && depth >= (spec.sd[1] + 3.4) / 0.66) {
      wingEligible++;
      if (bs.some((b) => b.use === "wing")) wingDone++;
    }
    // Information only: the same without the rectLike condition (strip plots are mostly trapezoids).
    if (spec.wing !== undefined && F >= 4.5 && bandMin - spec.sd[1] >= 3 && depth >= (spec.sd[1] + 3.4) / 0.66) { wingEligAll++; if (bs.some((b) => b.use === "wing")) wingDoneAll++; }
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
    bd1: median(bdByRank[0]!), bd2: median(bdByRank[1]!), bd3: median(bdByRank[2]!), bd4: median(bdByRank[3]!), bdWingMax: Math.max(0, ...wingLens),
    depthMedian: median(depths), depth1Median: median(depths1), openShare: coreArea === 0 ? 0 : openArea / coreArea,
    frontage: frontLen === 0 ? NaN : frontBuilt / frontLen,
    w1: median(wByRank[0]!), w2: median(wByRank[1]!), w34: median([...wByRank[2]!, ...wByRank[3]!]),
    d1: median(dByRank[0]!), d2: median(dByRank[1]!), d34: median([...dByRank[2]!, ...dByRank[3]!]),
    wingEligAll, wingShareAll: wingEligAll === 0 ? NaN : wingDoneAll / wingEligAll, aspectBad, aspectN, wingWide, wingN,
    wingEligible, wingShare: wingEligible === 0 ? NaN : wingDone / wingEligible,
    cornerMeasured, cornerHit: cornerOk, untaggedGeo, staleTags, cornerOldShare: cornerMeasured === 0 ? NaN : cornerOldOk / cornerMeasured, cornerShare: cornerMeasured === 0 ? NaN : cornerOk / cornerMeasured, throughWh, wharfMerchant,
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
  // Step 33e: the tag follows the final plots; the corner number is pooled over the run's seeds (per seed printed above).
  if (preset === "town" || preset === "walled-town") test(`households ${preset} (${SEEDS.length} seeds): corner tag follows the plots, pooled corner number >= 0.90`, { timeout: 3_000_000 }, () => {
    assert.equal(sumOf("untaggedGeo"), 0, `${preset}: untagged plots that meet the geometric corner rule`);
    assert.equal(sumOf("staleTags"), 0, `${preset}: tagged plots that miss the geometric corner rule`);
    const pooled = sumOf("cornerHit") / sumOf("cornerMeasured");
    assert.ok(pooled >= 0.9, `${preset}: pooled corner number ${pooled.toFixed(3)} (${sumOf("cornerHit")}/${sumOf("cornerMeasured")}; >= 0.90)`);
  });
  // Step 32b (Amendment 27): the rank 1 depth band is a hard assert on town, walled-town and port-town.
  if (preset !== "city") test(`households ${preset} (${SEEDS.length} seeds): median rank 1 depth 30-45 m`, { timeout: 3_000_000 }, () => {
    const bad = rowsOf(preset).filter((r) => !((r["depth1Median"] as number) >= 30 && (r["depth1Median"] as number) <= 45)).map((r) => `${r.seed} ${(r["depth1Median"] as number).toFixed(1)}`);
    assert.deepEqual(bad, [], `${preset}: median rank 1 depth outside 30-45 m`);
  });
  // Step 31e: every §13 Households number is a hard assert (Amendment 25 definitions); the misses are collected so one run lists them all.
  test(`households ${preset} (${SEEDS.length} seeds): §13 numbers`, { timeout: 3_000_000 }, () => {
    const miss: string[] = [];
    const chk = (ok: boolean, msg: string): void => { if (!ok) miss.push(msg); };
    const inb = (v: unknown, lo: number, hi: number): boolean => typeof v === "number" && v >= lo && v <= hi;
    for (const r of rowsOf(preset)) {
      const tag = `${preset} ${r.seed}`;
      const f = (k: string): string => (typeof r[k] === "number" ? (r[k] as number).toFixed(3) : String(r[k]));
      chk((r["widthOk"] as number) >= 0.95, `${tag}: plot widths 4-12 m ${f("widthOk")} (>= 0.95)`);
      chk(inb(r["w1"], 6, 7.5), `${tag}: median rank 1 width ${f("w1")} (6-7.5)`);
      chk(inb(r["w2"], 5.5, 7.5), `${tag}: median rank 2 width ${f("w2")} (5.5-7.5)`);
      chk(inb(r["w34"], 4.5, 6), `${tag}: median rank 3-4 width ${f("w34")} (4.5-6)`);
      chk((r["openShare"] as number) <= 0.01, `${tag}: open/yard share of core lot area ${f("openShare")} (<= 0.01)`);
      chk(inb(r["depthMedian"], 20, 30), `${tag}: median core depth ${f("depthMedian")} (20-30)`);
      chk(inb(r["d1"], 30, 45), `${tag}: median rank 1 depth ${f("d1")} (30-45)`);
      chk(inb(r["d2"], 25, 40), `${tag}: median rank 2 depth ${f("d2")} (25-40)`);
      chk(inb(r["d34"], 15, 30), `${tag}: median rank 3-4 depth ${f("d34")} (15-30)`);
      chk((r["frontage"] as number) >= 0.9, `${tag}: built frontage ${f("frontage")} (>= 0.9)`);
      chk((r["wingShare"] as number) >= 0.85 || Number.isNaN(r["wingShare"] as number), `${tag}: wings ${f("wingShare")} of ${r["wingEligible"]} (>= 0.85)`);
      chk(inb(r["bd1"], 12, 15), `${tag}: median rank 1 built depth ${f("bd1")} (12-15)`);
      chk(inb(r["bd2"], 12, 15), `${tag}: median rank 2 built depth ${f("bd2")} (12-15)`);
      chk(inb(r["bd3"], 9, 11), `${tag}: median rank 3 built depth ${f("bd3")} (9-11)`);
      chk(inb(r["bd4"], 5, 7), `${tag}: median rank 4 built depth ${f("bd4")} (5-7)`);
      chk((r["wingWide"] as number) === 0, `${tag}: wings wider than the table width ${r["wingWide"]}/${r["wingN"]}`);
      chk((r["aspectBad"] as number) === 0, `${tag}: footprints over aspect 4 ${r["aspectBad"]}/${r["aspectN"]}`);
    }
    chk(sumOf("wingEligible") >= 10, `${preset}: wing-eligible (rectLike) plots pooled ${sumOf("wingEligible")} (>= 10 so the wing number is exercised)`);
    assert.deepEqual(miss, [], `${preset}: §13 Households misses`);
  });
  if (preset !== "town" && preset !== "walled-town") test(`households ${preset} (${SEEDS.length} seeds): pooled corner number >= 0.90 (Amendment 28)`, { timeout: 3_000_000 }, () => {
    const pooled = sumOf("cornerHit") / sumOf("cornerMeasured");
    assert.ok(Number.isNaN(pooled) || pooled >= 0.9, `${preset}: pooled corner number ${pooled.toFixed(3)} (${sumOf("cornerHit")}/${sumOf("cornerMeasured")}; >= 0.90)`);
  });
}

// Step 31d (Amendment 25): back courts. The share of eligible plots (rank 1-3 household, not merchant/inn/warehouse/through, depth >=
// 28 m) carrying `backcourt=1` is within 5 points of p(era.to), pooled over the seeds; every tagged plot has a back range with its
// access passage or is a counted fallback. `town` has era.to 1840 (p 0.30).
test("households town (3 seeds): back courts, share within 5 points of p(era.to)", { timeout: 3_000_000 }, () => {
  let elig = 0, tagged = 0, placed = 0, pendOk = 0, placedLow = 0, fallback = 0, p = 0;
  for (const seed of ["s0", "s1", "s2"]) {
    const m = gen("town", seed);
    const era = m.layers?.find((l) => l.id === "town")?.era;
    p = backCourtP(era?.to);
    assert.ok((era?.to ?? 1800) >= 1600, "town era.to >= 1600");
    for (const id of Object.keys(m.lots).sort()) {
      const l = m.lots[id]!;
      const hh = l.tags?.["household"], rk = Number(l.tags?.["rank"] ?? 4);
      const e = m.streetEdges[l.frontage];
      if (hh === undefined || e === undefined || rk > 3 || l.tags?.["back"] !== undefined || ["merchant", "inn", "warehouse"].includes(hh)) continue;
      let depth = 0;
      for (const v of l.area.outer) {
        let d = Infinity;
        for (let k = 1; k < e.path.length; k++) d = Math.min(d, distPointSegment(v as never, e.path[k - 1] as never, e.path[k] as never));
        depth = Math.max(depth, d - e.widthM / 2);
      }
      if (depth < BACKCOURT_MIN_DEPTH_M) continue;
      elig++;
      if (l.tags?.["backcourt"] !== "1") continue;
      tagged++;
      const bs = deriveBuildings(m, id);
      if (bs.some((b) => b.tags?.["backcourt"] === "1")) {
        placed++;
        if (rk <= 2) { placedLow++; if (bs.some((b) => b.tags?.["pend"] === "1") || bs.length > 0) pendOk += bs.some((b) => b.tags?.["pend"] === "1") ? 1 : 0; }
      } else fallback++;
    }
  }
  console.log(`back courts town: eligible ${elig}, tagged ${tagged} (${(tagged / elig).toFixed(3)}, p ${p.toFixed(2)}), placed ${placed}, fallback ${fallback}, rank 1-2 with pend ${pendOk}/${placedLow}`);
  assert.ok(elig >= 40, `eligible plots ${elig} >= 40`);
  assert.ok(Math.abs(tagged / elig - p) <= 0.05, `back-court share ${(tagged / elig).toFixed(3)} vs p ${p}`);
  assert.ok(placed > 0, "back ranges exercised");
  assert.ok(pendOk >= 0.9 * placedLow, `rank 1-2 back courts with a pend ${pendOk}/${placedLow}`);
});
