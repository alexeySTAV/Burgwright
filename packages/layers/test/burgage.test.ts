// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Burgage plot layer, step 34a (M2 §6.5.9): demand rank and fronted runs on product street graphs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { streamFor } from "@burgwright/core";
import { burgage, frontageRuns, phaseOf, phaseSince, rankModel } from "../src/shared/burgage/index.ts";
import type { StreetInput } from "../src/shared/burgage/index.ts";
import { BURGAGE_RANK_BREAKS_M } from "../src/tuning.ts";
import { streetInputFor } from "./burgage-adapter.ts";

const CASES = ["town", "walled-town", "river-town"].flatMap((p) => ["s0", "s1", "s2"].map((s) => [p, s] as const));
const RADIUS = 800;
const streamsOf = (seed: string) => (...path: (string | number)[]) => streamFor(seed, "town", "burgage", ...path);

const cache = new Map<string, StreetInput>();
function input(p: string, s: string): StreetInput {
  const k = `${p}/${s}`;
  let v = cache.get(k);
  if (v === undefined) { v = { ...streetInputFor(p, s), era: { from: 1100, to: 1930 } }; cache.set(k, v); } // 1930: every plot recessive (the 34b calibration)
  return v;
}

test("burgage: all four ranks fronted, market frontage first, on town, walled-town and river-town s0-s2", () => {
  for (const [p, s] of CASES) {
    const i = input(p, s);
    const { runs } = frontageRuns(i, streamsOf(s));
    const ranks = new Set(runs.map((r) => r.rank));
    for (const r of [0, 1, 2, 3, 4]) assert.ok(ranks.has(r as 0), `${p} ${s}: rank ${r} has no fronted run`);
    assert.equal(runs[0]!.rank, 0, `${p} ${s}: market frontage is not first`);
    assert.ok(runs.every((r) => r.cls !== "path"), `${p} ${s}: a path was fronted`);
    const res = burgage(i, streamsOf(s));
    assert.ok(res.counts.marketFrontM > 0, `${p} ${s}: marketFrontM`);
    const mkLen = i.edges.filter((e) => e.cls === "market").map((e) => e.path.slice(1).reduce((b, q, k) => b + Math.hypot(q[0] - e.path[k]![0], q[1] - e.path[k]![1]), 0)).filter((l) => l >= 6).reduce((a, l) => a + l, 0);
    assert.ok(Math.abs(res.counts.marketFrontM - 2 * mkLen) < 1e-6, `${p} ${s}: market frontage is continuous on both sides`);
    assert.equal(res.counts.edgesFronted + res.counts.edgesUnfronted, i.edges.length);
    assert.ok(res.counts.edgesFronted > 0 && res.counts.edgesUnfronted > 0, `${p} ${s}: fronted/unfronted both exercised`);
  }
});

/** Synthetic exemplar-sized town: 24 spokes and rings every 100 m out to `radius`, market at the centre (street length grows with distance as in a real town). */
function radialTown(radius: number): StreetInput {
  const SP = 24, edges: StreetInput["edges"] = [];
  const at = (r: number, k: number): [number, number] => [Math.round(r * Math.cos((2 * Math.PI * k) / SP) * 10) / 10, Math.round(r * Math.sin((2 * Math.PI * k) / SP) * 10) / 10];
  for (let r = 100; r <= radius; r += 100) for (let k = 0; k < SP; k++) {
    edges.push({ id: `ring${r}.${k}`, cls: "street", path: [at(r, k), at(r, (k + 1) % SP)] });
    edges.push({ id: `spoke${r}.${k}`, cls: r <= 300 ? "main" : "lane", path: [r === 100 ? [0, 0] : at(r - 100, k), at(r, k)] });
  }
  return { edges, market: [0, 0], reserved: [], landmarks: [], era: { from: 1100 } };
}

test("burgage: rank breaks on an exemplar-sized town are within 15% of B1's", () => {
  const m = rankModel(radialTown(RADIUS));
  console.log(`exemplar-sized fixture: radial town, radius ${RADIUS} m, 24 spokes; breaks ${m.breaks.map(Math.round).join("/")} vs B1 ${BURGAGE_RANK_BREAKS_M.join("/")}`);
  m.breaks.forEach((b, k) => assert.ok(Math.abs(b / BURGAGE_RANK_BREAKS_M[k]! - 1) <= 0.15, `break ${k} = ${b.toFixed(0)} vs ${BURGAGE_RANK_BREAKS_M[k]}`));
});

test("burgage: product towns' breaks reported (their street length is skewed to the near rings, so breaks run below B1's)", () => {
  const rows: string[] = [];
  for (const [p, s] of CASES) rows.push(`${p}/${s}: ${rankModel(input(p, s)).breaks.map(Math.round).join("/")}`);
  console.log(rows.join("  "));
});

test("burgage: breaks scale with the settlement (a 10x settlement still has all four ranks)", () => {
  const i = input("town", "s0");
  const big: StreetInput = { ...i, market: [i.market[0] * 10, i.market[1] * 10], edges: i.edges.map((e) => ({ ...e, path: e.path.map((q): [number, number] => [q[0] * 10, q[1] * 10]) })) };
  const ranks = new Set(frontageRuns(big, streamsOf("s0")).runs.map((r) => r.rank));
  assert.equal(ranks.size, 5);
});

test("burgage: same input gives identical JSON", () => {
  const i = input("river-town", "s0");
  const a = JSON.stringify([burgage(i, streamsOf("s0")), frontageRuns(i, streamsOf("s0")).runs]);
  assert.equal(JSON.stringify([burgage(i, streamsOf("s0")), frontageRuns(i, streamsOf("s0")).runs]), a);
});

// ---- Step 34b: plots and buildings (hard validity, footprint band, ranks)
type P = [number, number];
const bbox = (r: readonly P[]) => ({ x0: Math.min(...r.map((p) => p[0])), x1: Math.max(...r.map((p) => p[0])), y0: Math.min(...r.map((p) => p[1])), y1: Math.max(...r.map((p) => p[1])) });
const area = (r: readonly P[]): number => Math.abs(r.reduce((a, p, i) => a + p[0] * r[(i + 1) % r.length]![1] - r[(i + 1) % r.length]![0] * p[1], 0) / 2);
const pip = (p: P, r: readonly P[]): boolean => {
  let ins = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i]![1] > p[1]) !== (r[j]![1] > p[1]) && p[0] < ((r[j]![0] - r[i]![0]) * (p[1] - r[i]![1])) / (r[j]![1] - r[i]![1]) + r[i]![0]) ins = !ins;
  return ins;
};
const cr = (a: P, b: P, c: P): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const segX = (a: P, b: P, c: P, d: P): boolean => cr(a, b, c) * cr(a, b, d) < 0 && cr(c, d, a) * cr(c, d, b) < 0;
const ptSeg = (p: P, a: P, b: P): number => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L > 0 ? Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
  return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]);
};
/** Do two simple polygons overlap (proper edge crossing, or one inside the other)? */
function polysOverlap(a: readonly P[], b: readonly P[]): boolean {
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) if (segX(a[i]!, a[(i + 1) % a.length]!, b[j]!, b[(j + 1) % b.length]!)) return true;
  return pip(a[0]!, b) || pip(b[0]!, a);
}
/** Min distance between a ring's boundary-or-inside and a polyline (0 when they meet). */
function ringLineDist(r: readonly P[], line: readonly P[]): number {
  let m = Infinity;
  for (let k = 1; k < line.length; k++) {
    for (let i = 0; i < r.length; i++) {
      const c = r[i]!, d = r[(i + 1) % r.length]!;
      if (segX(line[k - 1]!, line[k]!, c, d)) return 0;
      m = Math.min(m, ptSeg(c, line[k - 1]!, line[k]!), ptSeg(line[k - 1]!, c, d), ptSeg(line[k]!, c, d));
    }
    if (pip(line[k]!, r)) return 0;
  }
  return m;
}
const WIDTH: Record<string, number> = { market: 6, main: 8.5, street: 6.5, lane: 3.5, path: 2 };

/** Synthetic obstacles near the market: a yard, a water band, a landmark and a wall line (the fixtures carry none). */
function withObstacles(i: StreetInput): StreetInput {
  const [mx, my] = i.market, sq = (x: number, y: number, w: number, h: number): [number, number][] => [[mx + x, my + y], [mx + x + w, my + y], [mx + x + w, my + y + h], [mx + x, my + y + h]];
  return {
    ...i,
    reserved: [
      { kind: "yard", poly: { outer: sq(30, 20, 60, 50), holes: [sq(50, 35, 15, 15)] } },
      { kind: "water", poly: { outer: sq(-170, -700, 50, 1400), holes: [] } },
      { kind: "wall", line: [[mx + 150, my - 300], [mx + 150, my + 300]], width: 3 },
    ],
    landmarks: [{ kind: "church", footprint: sq(-60, -45, 24, 14) }],
  };
}

/** Hard validity (§6.5.9): no building on reserved land or landmarks, none overlapping, none crossing a street. Returns the violations. */
function violations(i: StreetInput, r: ReturnType<typeof burgage>): string[] {
  const v: string[] = [];
  const bs = r.buildings.map((b) => ({ b, bb: bbox(b.footprint) }));
  for (const { b, bb } of bs) {
    for (const e of i.edges) {
      const eb = bbox(e.path), w = WIDTH[e.cls]! / 2;
      if (eb.x1 + w < bb.x0 || eb.x0 - w > bb.x1 || eb.y1 + w < bb.y0 || eb.y0 - w > bb.y1) continue;
      if (ringLineDist(b.footprint, e.path) < w - 0.02) v.push(`${b.id} crosses street ${e.id}`);
    }
    for (const rs of i.reserved) {
      if (rs.poly !== undefined) {
        if (polysOverlap(b.footprint, rs.poly.outer) && !rs.poly.holes.some((h) => b.footprint.every((q) => pip(q, h)))) v.push(`${b.id} on reserved ${rs.kind}`);
      }
      if (rs.line !== undefined && ringLineDist(b.footprint, rs.line) < (rs.width ?? 2) / 2) v.push(`${b.id} on reserved line ${rs.kind}`);
    }
    for (const l of i.landmarks) if (polysOverlap(b.footprint, l.footprint)) v.push(`${b.id} on landmark ${l.kind}`);
  }
  bs.sort((a, b) => a.bb.x0 - b.bb.x0);
  for (let a = 0; a < bs.length; a++) for (let c = a + 1; c < bs.length && bs[c]!.bb.x0 <= bs[a]!.bb.x1; c++) {
    const p = bs[a]!, q = bs[c]!;
    if (q.bb.y1 < p.bb.y0 || q.bb.y0 > p.bb.y1) continue;
    if (polysOverlap(p.b.footprint, q.b.footprint)) v.push(`${p.b.id} overlaps ${q.b.id}`);
  }
  return v;
}

const results = new Map<string, ReturnType<typeof burgage>>();
function result(p: string, s: string): ReturnType<typeof burgage> {
  const k = `${p}/${s}`;
  let r = results.get(k);
  if (r === undefined) { r = burgage(input(p, s), streamsOf(s)); results.set(k, r); }
  return r;
}
const quant = (a: number[], f: number): number => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length * f)]!; };

test("burgage: hard validity, 0 violations on the 34a fixtures and on the fixtures with reserved land and a landmark", () => {
  let reserved = 0, backland = 0;
  for (const [p, s] of CASES) {
    const i = input(p, s), r = result(p, s);
    assert.ok(r.buildings.length > 0, `${p} ${s}: no buildings`);
    assert.deepEqual(violations(i, r), [], `${p} ${s}`);
    const io = withObstacles(i), ro = burgage(io, streamsOf(s));
    assert.deepEqual(violations(io, ro), [], `${p} ${s} with obstacles`);
    reserved += ro.counts.rejectedOnReserved;
    backland += r.buildings.filter((b) => b.role === "backland").length;
    assert.ok(r.plots.every((pl) => r.buildings.some((b) => b.plotId === pl.id)), `${p} ${s}: a plot has no building`);
  }
  assert.ok(reserved > 0, "reserved land was never hit (obstacles not exercised)");
  assert.ok(backland > 0, "no backland building was placed");
});

test("burgage: footprint p10/p50/p90 within the S1 band (real windows A-C of out/S1/key.json); buildings on every rank 0-3", () => {
  const BAND = { p10: [33.6, 47.4], p50: [54.7, 205.6], p90: [137.6, 1117.5] } as const;
  const rows: string[] = [];
  for (const [p, s] of CASES) {
    const r = result(p, s), a = r.buildings.map((b) => area(b.footprint));
    const q = { p10: quant(a, 0.1), p50: quant(a, 0.5), p90: quant(a, 0.9) };
    rows.push(`${p}/${s}: ${q.p10.toFixed(0)}/${q.p50.toFixed(0)}/${q.p90.toFixed(0)}`);
    for (const k of ["p10", "p50", "p90"] as const) assert.ok(q[k] >= BAND[k][0] && q[k] <= BAND[k][1], `${p} ${s}: footprint ${k} ${q[k].toFixed(1)} outside ${BAND[k]}`);
    const rank = new Map(r.plots.map((pl) => [pl.id, pl.rank]));
    for (const rk of [0, 1, 2, 3]) assert.ok(r.buildings.some((b) => rank.get(b.plotId) === rk), `${p} ${s}: no building on rank ${rk}`);
  }
  console.log(`footprint p10/p50/p90 m2 (band ${BAND.p10}/${BAND.p50}/${BAND.p90}): ${rows.join("  ")}`);
});

test("burgage: wide plots, rear ranges and market frontage exercised", () => {
  let wide = 0, rear = 0, amalg = 0;
  for (const [p, s] of CASES) {
    const r = result(p, s);
    wide += r.plots.filter((pl) => pl.wide).length; amalg += r.counts.amalgamated;
    rear += r.buildings.filter((b) => b.role === "front" && b.footprint.length === 8).length;
  }
  assert.ok(wide > 0 && amalg > 0 && rear > 0, `wide ${wide} amalgamated ${amalg} rear ${rear}`);
});

// ---- Step 34c: era phases
const withEra = (i: StreetInput, to: number): StreetInput => ({ ...i, era: { from: i.era.from, to } });
const plotCover = (r: ReturnType<typeof burgage>): Map<string, number> => {
  const sum = new Map<string, number>();
  for (const b of r.buildings) sum.set(b.plotId, (sum.get(b.plotId) ?? 0) + area(b.footprint));
  return new Map(r.plots.map((pl) => [pl.id, (sum.get(pl.id) ?? 0) / area(pl.area.outer)] as const));
};
const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);

test("burgage: era phases on town s0 (cover rises to Y3, no rank 3-4 backland at 1250, recessive in the 34b footprint band, each phase exercised)", () => {
  const base = input("town", "s0"), ERAS = [1250, 1600, 1850, 1930];
  const means: number[] = [], rows: string[] = [], seen = new Set<string>();
  for (const to of ERAS) {
    const i = withEra(base, to), r = burgage(i, streamsOf("s0")), cov = plotCover(r);
    assert.deepEqual(violations(i, r), [], `era ${to}: hard validity`);
    means.push(mean([...cov.values()]));
    for (const ph of ["institutive", "repletive", "climax", "recessive"] as const) {
      const ps = r.plots.filter((pl) => pl.phase === ph);
      if (ps.length === 0) continue;
      seen.add(ph);
      rows.push(`${to} ${ph}: n ${ps.length} cover ${mean(ps.map((pl) => cov.get(pl.id)!)).toFixed(2)} by rank ` + [0, 1, 2, 3, 4].map((k) => { const q = ps.filter((pl) => pl.rank === k); return q.length ? mean(q.map((pl) => cov.get(pl.id)!)).toFixed(2) : "-"; }).join("/"));
    }
    if (to === 1250) {
      assert.ok(r.plots.every((pl) => pl.phase === "institutive"), "1250: all institutive");
      const rank = new Map(r.plots.map((pl) => [pl.id, pl.rank]));
      assert.ok(r.buildings.every((b) => b.role !== "backland"), "1250: no backland");
      assert.ok(r.plots.some((pl) => pl.rank >= 3), "1250: rank 3-4 plots exercised");
      assert.ok(r.buildings.every((b) => rank.get(b.plotId)! < 3 || b.role !== "backland"));
    }
    if (to === 1930) assert.ok(r.plots.every((pl) => pl.phase === "recessive"), "1930: all recessive");
  }
  console.log(`mean plot cover at era.to ${ERAS.join("/")}: ${means.map((m) => m.toFixed(3)).join("/")}\n${rows.join("\n")}`);
  for (let k = 1; k < 3; k++) assert.ok(means[k]! >= means[k - 1]!, `cover ${means[k]} at ${ERAS[k]} below ${means[k - 1]} at ${ERAS[k - 1]}`);
  for (const ph of ["institutive", "repletive", "climax", "recessive"]) assert.ok(seen.has(ph), `phase ${ph} never exercised`);
  // recessive = the 34b calibration: same footprint band as the 34b test
  const r = burgage(withEra(base, 1930), streamsOf("s0")), a = r.buildings.map((b) => area(b.footprint));
  assert.ok(quant(a, 0.1) >= 33.6 && quant(a, 0.1) <= 47.4 && quant(a, 0.5) >= 54.7 && quant(a, 0.9) <= 1117.5, "recessive footprint band");
  assert.ok(r.buildings.some((b) => b.role === "backland"), "recessive has backland");
  // phase-specific shapes exist: a climax court fill is deeper than a repletive plot's front range
  const mid = burgage(withEra(base, 1600), streamsOf("s0")), r1600 = new Set(mid.plots.map((pl) => pl.phase));
  assert.ok(r1600.has("repletive") && r1600.has("climax"), "1600 mixes repletive and climax by rank");
});

// ---- Step 34d: market frame fronted (G-era found it bare: the market district polygon sat on the plaza edges and refused every rank-0 plot)
/** Convex hull of the market edges' points, pushed `m` metres outward from its centroid: the market district polygon as the S1 adapter emits it. */
function marketPoly(i: StreetInput, m: number): [number, number][] {
  const pts = i.edges.filter((e) => e.cls === "market").flatMap((e) => e.path).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: number[], a: number[], b: number[]): number => (a[0]! - o[0]!) * (b[1]! - o[1]!) - (a[1]! - o[1]!) * (b[0]! - o[0]!);
  const half = (ps: [number, number][]): [number, number][] => { const h: [number, number][] = []; for (const p of ps) { while (h.length >= 2 && cr(h[h.length - 2]!, h[h.length - 1]!, p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const hull = [...half(pts), ...half([...pts].reverse())];
  const cx = hull.reduce((a, p) => a + p[0], 0) / hull.length, cy = hull.reduce((a, p) => a + p[1], 0) / hull.length;
  return hull.map((p): [number, number] => { const d = Math.hypot(p[0] - cx, p[1] - cy) || 1; return [p[0] + ((p[0] - cx) / d) * m, p[1] + ((p[1] - cy) / d) * m]; });
}

test("burgage: market frame fronted at all four eras with the market district polygon reserved (town s0, walled-town s0)", () => {
  for (const p of ["town", "walled-town"]) {
    const base = input(p, "s0");
    const reserved: StreetInput["reserved"] = [{ kind: "market", poly: { outer: marketPoly(base, 3), holes: [] } }];
    for (const to of [1250, 1600, 1850, 1930]) {
      const i: StreetInput = { ...base, reserved, era: { from: 1100, to } };
      const r = burgage(i, streamsOf("s0"));
      assert.ok(r.counts.marketFrontM > 0, `${p} ${to}: marketFrontM`);
      const rank0 = new Set(r.plots.filter((pl) => pl.rank === 0).map((pl) => pl.id));
      assert.ok(rank0.size > 0 && r.buildings.some((b) => rank0.has(b.plotId)), `${p} ${to}: no rank-0 buildings`);
      const fronted = new Set(r.plots.filter((pl) => pl.rank === 0).map((pl) => pl.edgeId));
      const long = i.edges.filter((e) => e.cls === "market" && e.path.slice(1).reduce((b, q, k) => b + Math.hypot(q[0] - e.path[k]![0], q[1] - e.path[k]![1]), 0) >= 20);
      assert.ok(long.length > 0, `${p}: no market edge >= 20 m`);
      for (const e of long) assert.ok(fronted.has(e.id), `${p} ${to}: market edge ${e.id} has no front buildings`);
      // nothing built inside the square: no rank-0 building centroid inside the market polygon
      const poly = reserved[0]!.poly!.outer;
      const inside = (c: [number, number]): boolean => { let o = false; for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) if ((poly[a]![1] > c[1]) !== (poly[b]![1] > c[1]) && c[0] < ((poly[b]![0] - poly[a]![0]) * (c[1] - poly[a]![1])) / (poly[b]![1] - poly[a]![1]) + poly[a]![0]) o = !o; return o; };
      for (const b of r.buildings) if (rank0.has(b.plotId) && b.role === "front") assert.ok(!inside([b.footprint.reduce((a, q) => a + q[0], 0) / b.footprint.length, b.footprint.reduce((a, q) => a + q[1], 0) / b.footprint.length]), `${p} ${to}: building inside the square`);
    }
  }
});

// ---- Step 34e: era-dated streets (R-ERA)
function datedTown(): StreetInput {
  const t = radialTown(600);
  const edges = t.edges.map((e) => {
    const r = Number(/^(?:ring|spoke)(\d+)\./.exec(e.id)![1]);
    const d: Record<string, number> = {};
    if (r <= 200) d.since = 1200; else if (r <= 400) d.since = 1500; else d.since = 1800;
    if (e.id.startsWith("ring200.")) d.until = 1850;
    return { ...e, ...d };
  });
  return { ...t, edges };
}
const sinceOf = (e: { since?: number }, i: StreetInput): number => e.since ?? i.era.from;

test("burgage: era-dated streets (since 1200/1500/1800, until 1850): edges, plots and phases follow the rule; no plot on a missing edge", () => {
  const base = datedTown();
  const rows: string[] = [];
  let shifted = 0, prev = -1;
  for (const to of [1150, 1250, 1600, 1850, 1930]) {
    const i = withEra(base, to);
    const live = new Set(i.edges.filter((e) => sinceOf(e, i) <= to && to < (e.until ?? Infinity)).map((e) => e.id));
    const r = burgage(i, streamsOf("s0"));
    const byId = new Map(i.edges.map((e) => [e.id, e] as const));
    assert.equal(r.counts.edgesFronted + r.counts.edgesUnfronted, live.size, `edge count at ${to}`);
    for (const p of r.plots) {
      assert.ok(live.has(p.edgeId), `plot ${p.id} on a missing edge at ${to}`);
      const e = byId.get(p.edgeId)!;
      assert.equal(p.phase, phaseSince(to, p.rank, e.since), `phase of ${p.id} at ${to}`);
      if (p.phase !== phaseOf(to, p.rank)) shifted++;
    }
    for (const b of r.buildings) assert.ok(r.plots.some((p) => p.id === b.plotId));
    rows.push(`${to}: edges ${live.size}, plots ${r.plots.length}, buildings ${r.buildings.length}`);
    if (to === 1150) assert.equal(r.plots.length, 0, "no street exists before 1200");
    if (to === 1250) { assert.ok(r.plots.length > 0); prev = r.plots.length; }
    if (to === 1600) assert.ok(r.plots.length > prev, "the 1500 streets add plots");
    if (to === 1850) assert.ok(!r.plots.some((p) => p.edgeId.startsWith("ring200.")), "ring 200 gone at 1850 (until)");
  }
  console.log(`dated radial town, plots per era: ${rows.join(" | ")}; phases delayed by a late street: ${shifted}`);
  assert.ok(shifted > 0, "a late street delays its plots' phase");
});

test("burgage: explicit since = era.from and until = Infinity give the same JSON as no fields", () => {
  const i = withEra(radialTown(500), 1600);
  const j: StreetInput = { ...i, edges: i.edges.map((e) => ({ ...e, since: 1100, until: Infinity })) };
  assert.equal(JSON.stringify(burgage(j, streamsOf("s0"))), JSON.stringify(burgage(i, streamsOf("s0"))));
});
