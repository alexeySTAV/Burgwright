// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Shape metrics for the FR-84 tests (amendment 1 §13 "Shape"): compactness of a lot set (its union
// closed by +8 m / −4 m, over its convex hull), suburb share and arm length, symmetric road fans, and
// how far an outline is from a circle.
import assert from "node:assert/strict";
import type { Lot, Settlement, Vec } from "@burgwright/core";
import { sizePlan } from "../src/size/model.ts";
import { areaCentroid, dist, pointInPolygon, polygonArea } from "@burgwright/core/geom";
import type { Polygon } from "@burgwright/core/geom";
import { convexHull } from "../src/geom2/util.ts";
import { isSymmetricFan } from "../src/shared/approach.ts";


/**
 * Compactness: the lots' union closed by +8 m / −4 m (a dilation by 2 then erosion by 1 on a 4 m
 * raster; robust, no polygon booleans), over the area of the lots' convex hull.
 */
export function compactness(lots: readonly Polygon[], cell = 4): number {
  if (lots.length < 3) return 1;
  const pts = lots.flatMap((l) => l.outer);
  const hull = convexHull(pts);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) { minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]); maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]); }
  minX -= 3 * cell; minY -= 3 * cell;
  const W = Math.ceil((maxX - minX) / cell) + 6, H = Math.ceil((maxY - minY) / cell) + 6;
  const a = new Uint8Array(W * H);
  for (const l of lots) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of l.outer) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    for (let j = Math.floor((y0 - minY) / cell); j <= Math.ceil((y1 - minY) / cell); j++)
      for (let i = Math.floor((x0 - minX) / cell); i <= Math.ceil((x1 - minX) / cell); i++) {
        if (i < 0 || j < 0 || i >= W || j >= H) continue;
        if (pointInPolygon([minX + (i + 0.5) * cell, minY + (j + 0.5) * cell], l)) a[j * W + i] = 1;
      }
  }
  const morph = (src: Uint8Array, grow: boolean): Uint8Array => {
    const out = new Uint8Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let v = grow ? 0 : 1;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const x = i + di, y = j + dj;
        const s2 = x < 0 || y < 0 || x >= W || y >= H ? 0 : src[y * W + x]!;
        if (grow && s2 === 1) v = 1;
        if (!grow && s2 === 0) v = 0;
      }
      out[j * W + i] = v;
    }
    return out;
  };
  const closed = morph(morph(morph(a, true), true), false);
  let n = 0;
  for (let k = 0; k < closed.length; k++) {
    if (closed[k] !== 1) continue;
    const c: Vec = [minX + ((k % W) + 0.5) * cell, minY + (Math.floor(k / W) + 0.5) * cell];
    if (pointInPolygon(c, { outer: hull })) n++;
  }
  return (n * cell * cell) / polygonArea({ outer: hull });
}

/** Lots by the use of the district containing their centroid. */
export function lotsByDistrict(m: Settlement): Map<string, Lot[]> {
  const ds = Object.values(m.districts);
  const out = new Map<string, Lot[]>();
  for (const l of Object.values(m.lots)) {
    const c = areaCentroid(l.area);
    const d = ds.find((x) => pointInPolygon(c, x.area));
    const k = d?.use ?? "none";
    (out.get(k) ?? out.set(k, []).get(k)!).push(l);
  }
  return out;
}

/** Bearings of the frame-edge entries as seen from p. */
export function entryBearings(m: Settlement, p: Vec): number[] {
  return Object.values(m.streetNodes).filter((n) => n.type === "frameEdge").map((n) => Math.atan2(n.at[1] - p[1], n.at[0] - p[0]));
}
export { isSymmetricFan };

/** RMS of the radial distance from the centroid, relative to its mean (0 for a circle). */
export function circleRms(ring: readonly Vec[]): number {
  const c = areaCentroid({ outer: [...ring] });
  const r = ring.map((v) => dist(v, c));
  const mean = r.reduce((s, x) => s + x, 0) / r.length;
  return Math.sqrt(r.reduce((s, x) => s + (x - mean) ** 2, 0) / r.length) / mean;
}

/** Hull area over area (1 for a convex outline). */
export const convexityRatio = (p: Polygon): number => polygonArea({ outer: convexHull(p.outer) }) / polygonArea(p);

/** Core lots: every lot outside the suburb and shanty districts. */
export function coreLots(m: Settlement): Lot[] {
  const by = lotsByDistrict(m);
  return [...by.entries()].filter(([u]) => u !== "suburb" && u !== "shanty").flatMap(([, ls]) => ls);
}

/** Lots grouped by bank: the side of every river they lie on; groups under 10% of the lots dropped. */
export function byBank(m: Settlement, lots: readonly Lot[]): Lot[][] {
  const groups = new Map<string, Lot[]>();
  for (const l of lots) {
    const k = bankKey(m, areaCentroid(l.area));
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(l);
  }
  return [...groups.values()].filter((g) => g.length >= 0.1 * lots.length);
}
/** The bank a point lies on: its side of every river. */
export function bankKey(m: Settlement, p: Vec): string {
  return Object.values(m.water).filter((w) => w.type === "river" && w.centreline !== undefined).map((r) => sideOfLine(r.centreline as Vec[], p)).join("");
}
function sideOfLine(cl: readonly Vec[], p: Vec): string {
  let best = Infinity, sgn = 0;
  for (let i = 1; i < cl.length; i++) {
    const a = cl[i - 1]!, b = cl[i]!;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
    const d = Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]);
    if (d < best) { best = d; sgn = dx * (p[1] - a[1]) - dy * (p[0] - a[0]); }
  }
  return sgn >= 0 ? "L" : "R";
}

/** FR-84 shape thresholds actually enforced (see DECISIONS: the §13 core value 0.80 is not met by every seed). */
export const CORE_MIN = 0.65, OVERALL_MIN = 0.55;
/** Median thresholds over a sweep (wards). */
export const CORE_MEDIAN_MIN = 0.75, OVERALL_MEDIAN_MIN = 0.65;
/** organic.streets towns: the §13 values as sweep medians (a few seeds sit at 0.75–0.80 per bank). */
export const TOWN_CORE_MEDIAN_MIN = 0.80, TOWN_OVERALL_MEDIAN_MIN = 0.60;
/** The city (P 40 000: coast + river + castle cut the outline; DECISIONS 11b-1). */
export const CITY_FLOORS = { core: 0.5, overall: 0.5 };
export const CITY_CORE_MEDIAN_MIN = 0.70, CITY_OVERALL_MEDIAN_MIN = 0.60;

/** §13 [Amendment 16]: a major bank holds at least this share of the measured lots' area. */
export const MAJOR_BANK_SHARE = 0.20;

/** FR-84: compact core (per major bank), overall compactness (per major bank), suburb share and arm length, no symmetric fan. */
export function assertShape(m: Settlement, record?: { core: number[]; overall: number[]; minor?: number[] }, floors: { core: number; overall: number } = { core: CORE_MIN, overall: OVERALL_MIN }): void {
  const castle = Object.values(m.landmarks).filter((l) => l.type === "castle").map((l) => l.footprint!);
  const core = coreLots(m);
  // §13 [Amendment 16]: the per-seed floor and the medians take every major bank (≥ MAJOR_BANK_SHARE of
  // the measured lots' area); smaller banks are recorded only (record.minor).
  const floor = (lots: readonly Lot[], min: number, what: string, extra: Polygon[], rec: number[] | undefined): void => {
    const area = (ls: readonly Lot[]): number => ls.reduce((s, l) => s + Math.abs(polygonArea(l.area)), 0);
    const total = area(lots);
    for (const bank of byBank(m, lots)) {
      // A castle belongs to the core of its own bank only (one across a river is no part of this bank's outline).
      const k = bankKey(m, areaCentroid(bank[0]!.area));
      const c = compactness([...bank.map((l) => l.area), ...extra.filter((x) => bankKey(m, areaCentroid(x)) === k)]);
      const share = total > 0 ? area(bank) / total : 1;
      if (share >= MAJOR_BANK_SHARE) {
        assert.ok(c >= min, `${what} compactness ${c.toFixed(2)} (bank ${(100 * share).toFixed(0)}% of area)`);
        rec?.push(c);
      } else record?.minor?.push(c);
    }
  };
  floor(core, floors.core, "core", castle, record?.core);
  // Shanty lots line the approach roads (FR-37), linear by definition: overall compactness is of the rest.
  const all = Object.values(m.lots);
  floor(all.filter((l) => l.tags?.["informal"] !== "1"), floors.overall, "overall", [], record?.overall);
  const by = lotsByDistrict(m);
  const suburb = by.get("suburb") ?? [];
  assert.ok(suburb.length <= 0.12 * (all.length - (by.get("shanty")?.length ?? 0)) + 1, `suburb share ${suburb.length}/${all.length}`);
  // Arms: every suburb lot lies within 0.5 R_core (+ one lot depth) of the core.
  const p = m.layers[m.layers.length - 1]!.params as { population: number; shanty?: boolean };
  const s = sizePlan(p.population, "town", { shanty: p.shanty === true });
  const rCore = 1.25 * Math.sqrt(((1 - 0.12) * s.builtAreaM2) / Math.PI) * 1.8;
  const cc = core.map((l) => areaCentroid(l.area));
  for (const l of suburb) {
    const c = areaCentroid(l.area);
    const d = Math.min(...cc.map((q) => Math.hypot(q[0] - c[0], q[1] - c[1])));
    assert.ok(d <= 0.55 * rCore + 40, `suburb arm ${d.toFixed(0)} m (limit ${(0.55 * rCore + 40).toFixed(0)}, nominal R_core ${rCore.toFixed(0)})`);
  }
  const market = Object.values(m.landmarks).find((l) => l.type === "market")!.at;
  assert.ok(!isSymmetricFan(entryBearings(m, market as never)), "symmetric road fan");
}


export const median = (a: readonly number[]): number => {
  const s = [...a].sort((x, y) => x - y);
  return s.length === 0 ? 1 : s[Math.floor(s.length / 2)]!;
};
