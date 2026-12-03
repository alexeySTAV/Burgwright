// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { distPointSegment, isCCW, isQuantized, isSimplePolygon, pointInPolygon, polygonArea, ringSignedArea } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { lcg } from "../../core/test/testrng.ts";
import { despike, difference, intersectionArea, intersectionAreaFull, differencePieces, intersectConvex, intersection, union } from "../src/geom2/boolean.ts";
import { bufferPolyline } from "../src/geom2/buffer.ts";
import { chaikin, chaikinRing } from "../src/geom2/chaikin.ts";
import { delaunay, lloyd, voronoiCells } from "../src/geom2/delaunay.ts";
import { planarFaces } from "../src/geom2/faces.ts";
import { fbm2, valueNoise1, valueNoise2 } from "../src/geom2/noise.ts";
import { rdp } from "../src/geom2/simplify.ts";
import { astar } from "../src/geom2/astar.ts";
import { closestOnPolyline, convexHull } from "../src/geom2/util.ts";
import vendoredPc, { PC_BUDGET, PcBudgetError, setPcBudgetScale, setPcCountHook } from "../vendor/polygon-clipping/dist/polygon-clipping.esm.js";

/** A random star-shaped simple polygon around c. */
function star(rnd: () => number, c: Vec, r: number, n: number): Polygon {
  const ring: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    const rr = r * (0.4 + 0.6 * rnd());
    ring.push([c[0] + rr * Math.cos(a), c[1] + rr * Math.sin(a)]); // test-only trig
  }
  return { outer: ring };
}

const inside = (p: Vec, ps: readonly Polygon[]): boolean => ps.some((x) => pointInPolygon(p, x));

function assertValid(ps: readonly Polygon[], what: string): void {
  for (const p of ps) {
    assert.ok(isSimplePolygon(p), `${what}: simple`);
    assert.ok(isCCW(p.outer) && (p.holes ?? []).every((h) => !isCCW(h)), `${what}: orientation`);
    assert.ok(polygonArea(p) >= 1, `${what}: area`);
    assert.ok(p.outer.every((v) => isQuantized(v[0]) && isQuantized(v[1])), `${what}: quantized`);
  }
}

test("boolean ops: valid under INV-03 and agree with a point-sampling oracle", () => {
  let checked = 0;
  let nonEmpty = 0;
  for (let s = 1; s <= 60; s++) {
    const rnd = lcg(s);
    const a = star(rnd, [rnd() * 40, rnd() * 40], 30 + rnd() * 30, 5 + Math.floor(rnd() * 20));
    const b = star(rnd, [rnd() * 40, rnd() * 40], 30 + rnd() * 30, 5 + Math.floor(rnd() * 20));
    const U = union(a, b);
    const I = intersection(a, b);
    const D = difference(a, b);
    assertValid(U, `union ${s}`);
    assertValid(I, `inter ${s}`);
    assertValid(D, `diff ${s}`);
    if (I.length > 0) nonEmpty++;
    for (let k = 0; k < 200; k++) {
      const p: Vec = [-60 + rnd() * 160, -60 + rnd() * 160];
      // Skip points within 0.2 m of a boundary (quantization may move it).
      const near = [a, b].some((x) => x.outer.some((v, i) => distPointSegment(p, v, x.outer[(i + 1) % x.outer.length]!) < 0.2));
      if (near) continue;
      const ia = pointInPolygon(p, a);
      const ib = pointInPolygon(p, b);
      assert.equal(inside(p, U), ia || ib, `union oracle ${s}`);
      assert.equal(inside(p, I), ia && ib, `inter oracle ${s}`);
      assert.equal(inside(p, D), ia && !ib, `diff oracle ${s}`);
      checked++;
    }
  }
  assert.ok(checked > 5000 && nonEmpty > 20, `exercised (${checked} points, ${nonEmpty} non-empty intersections)`);
});

test("boolean ops drop slivers and resolve holes", () => {
  const sq: Polygon = { outer: [[0, 0], [100, 0], [100, 100], [0, 100]] };
  const hole: Polygon = { outer: [[40, 40], [60, 40], [60, 60], [40, 60]] };
  const d = difference(sq, hole);
  assert.equal(d.length, 1);
  assert.equal(d[0]!.holes?.length, 1);
  assert.equal(polygonArea(d[0]!), 10000 - 400);
  assert.deepEqual(intersection(sq, { outer: [[100, 0], [100.04, 0], [100.04, 100]] }), [], "sliver dropped");
});

test("buffer: points within r are covered, points beyond r + tol are not", () => {
  const rnd = lcg(7);
  const pl: Vec[] = [[0, 0], [50, 10], [80, 60], [60, 90], [20, 100]];
  const r = 6;
  const B = bufferPolyline(pl, r);
  assertValid(B, "buffer");
  let inS = 0;
  let outS = 0;
  for (let k = 0; k < 4000; k++) {
    const p: Vec = [-20 + rnd() * 120, -20 + rnd() * 140];
    const d = closestOnPolyline(p, pl).d;
    if (d < r - 0.4) {
      assert.ok(inside(p, B));
      inS++;
    } else if (d > r + 0.4) {
      assert.ok(!inside(p, B));
      outS++;
    }
  }
  assert.ok(inS > 200 && outS > 2000);
});

test("RDP stays within tolerance and keeps ends; Chaikin keeps ends and smooths", () => {
  const rnd = lcg(3);
  const pl: Vec[] = Array.from({ length: 200 }, (_, i) => [i, Math.round(rnd() * 3 * 10) / 10] as Vec);
  const s = rdp(pl, 2);
  assert.ok(s.length < pl.length);
  assert.deepEqual(s[0], pl[0]);
  assert.deepEqual(s[s.length - 1], pl[pl.length - 1]);
  for (const p of pl) assert.ok(closestOnPolyline(p, s).d <= 2 + 1e-9);
  const c = chaikin([[0, 0], [10, 0], [10, 10]], 2);
  assert.deepEqual(c[0], [0, 0]);
  assert.deepEqual(c[c.length - 1], [10, 10]);
  assert.ok(c.length > 3);
  assert.equal(chaikinRing([[0, 0], [10, 0], [10, 10], [0, 10]], 1).length, 8);
});

test("Delaunay: empty circumcircles (brute force); Voronoi cells hold their sites; Lloyd keeps count", () => {
  const rnd = lcg(11);
  const pts: Vec[] = Array.from({ length: 120 }, () => [Math.round(rnd() * 1000), Math.round(rnd() * 1000)] as Vec);
  const t = delaunay(pts);
  assert.ok(t.triangles.length > 150);
  for (const [a, b, c] of t.triangles) {
    const A = pts[a]!, B = pts[b]!, C = pts[c]!;
    assert.ok(ringSignedArea([A, B, C]) > 0);
    for (let i = 0; i < pts.length; i++) {
      if (i === a || i === b || i === c) continue;
      const P = pts[i]!;
      const m = [
        [A[0] - P[0], A[1] - P[1], (A[0] - P[0]) ** 2 + (A[1] - P[1]) ** 2],
        [B[0] - P[0], B[1] - P[1], (B[0] - P[0]) ** 2 + (B[1] - P[1]) ** 2],
        [C[0] - P[0], C[1] - P[1], (C[0] - P[0]) ** 2 + (C[1] - P[1]) ** 2],
      ];
      const det = m[0]![0]! * (m[1]![1]! * m[2]![2]! - m[1]![2]! * m[2]![1]!) - m[0]![1]! * (m[1]![0]! * m[2]![2]! - m[1]![2]! * m[2]![0]!) + m[0]![2]! * (m[1]![0]! * m[2]![1]! - m[1]![1]! * m[2]![0]!);
      assert.ok(det <= 1e-3 * Math.abs(m[0]![2]! * m[1]![2]!), "no point strictly inside a circumcircle");
    }
  }
  const bounds = { minX: 0, minY: 0, maxX: 1000, maxY: 1000 };
  const cells = voronoiCells(pts, bounds);
  let area = 0;
  cells.forEach((c, i) => {
    assert.ok(pointInPolygon(pts[i]!, { outer: c }));
    area += ringSignedArea(c);
  });
  assert.ok(Math.abs(area - 1e6) < 1, "cells tile the bounds");
  assert.equal(lloyd(pts, bounds, 3).length, pts.length);
});

test("planar faces of a 3×3 grid graph are its 4 unit squares; hull is convex", () => {
  const pts: Vec[] = [];
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) pts.push([x * 10, y * 10]);
  const e: [number, number][] = [];
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
    if (x < 2) e.push([y * 3 + x, y * 3 + x + 1]);
    if (y < 2) e.push([y * 3 + x, (y + 1) * 3 + x]);
  }
  e.push([4, 9 > 8 ? 4 : 4]); // self-loop ignored
  const f = planarFaces(pts, e);
  assert.equal(f.length, 4);
  for (const face of f) assert.equal(ringSignedArea(face.map((i) => pts[i]!)), 100);
  assert.equal(convexHull(pts).length, 4);
});

test("noise is deterministic, bounded, salt-sensitive", () => {
  for (let i = 0; i < 1000; i++) {
    const x = i * 0.37, y = i * 0.13;
    const v = valueNoise2(5, x, y);
    assert.ok(v >= -1 && v <= 1);
    assert.equal(v, valueNoise2(5, x, y));
    assert.ok(Math.abs(fbm2(5, x, y, 3)) <= 1);
    assert.ok(Math.abs(valueNoise1(5, x)) <= 1);
  }
  assert.notEqual(valueNoise2(5, 0.5, 0.5), valueNoise2(6, 0.5, 0.5));
});

test("A* matches brute-force Dijkstra cost on random grids", () => {
  for (let s = 1; s <= 20; s++) {
    const rnd = lcg(s);
    const cols = 20, rows = 15;
    const w = Array.from({ length: cols * rows }, () => (rnd() < 0.2 ? Infinity : 1 + rnd() * 3));
    const cost = (a: number, b: number): number => {
      if (w[b] === Infinity) return Infinity;
      const diag = a % cols !== b % cols && Math.floor(a / cols) !== Math.floor(b / cols);
      return (diag ? Math.SQRT2 : 1) * (w[a]! + w[b]!) / 2;
    };
    const goal = cols * rows - 1;
    w[0] = 1; w[goal] = 1;
    const gx = goal % cols, gy = Math.floor(goal / cols);
    const h = (a: number): number => Math.hypot((a % cols) - gx, Math.floor(a / cols) - gy); // test oracle only
    const path = astar({ cols, rows, cost, heuristic: h }, 0, goal);
    // Dijkstra (array scan) oracle.
    const dist = new Array(cols * rows).fill(Infinity);
    const done = new Array(cols * rows).fill(false);
    dist[0] = 0;
    for (;;) {
      let u = -1;
      for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
      if (u < 0) break;
      done[u] = true;
      const ux = u % cols, uy = Math.floor(u / cols);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const nx = ux + dx, ny = uy + dy;
        if ((dx === 0 && dy === 0) || nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const v = ny * cols + nx;
        const c = cost(u, v);
        if (dist[u] + c < dist[v]) dist[v] = dist[u] + c;
      }
    }
    if (dist[goal] === Infinity) assert.equal(path, null);
    else {
      assert.ok(path !== null);
      let c = 0;
      for (let i = 1; i < path.length; i++) c += cost(path[i - 1]!, path[i]!);
      assert.ok(Math.abs(c - dist[goal]) < 1e-9, `seed ${s}`);
    }
  }
});

// Step 14c regression (city s15): this difference made polygon-clipping loop forever on a fine snap
// grid (a 0.2 m wedge between near-parallel edges from one vertex). It must return, quickly.
test("difference: near-parallel edges from a shared vertex do not hang the clipper", { timeout: 20000 }, () => {
  const pa: Polygon[] = [
    { outer: [[5.4, 286.3], [12.9, 282.5], [15.8, 288.2], [9.5, 294.5]] },
    { outer: [[11.6, 298.7], [14.2, 301.3], [19.6, 295.9], [19.7, 296.1], [18, 297.8], [20.3, 300.1], [13.8, 303]] },
    { outer: [[17.3, 310.1], [24.9, 306.6], [25.1, 307], [17.5, 310.5]] },
  ];
  const b: Polygon = { outer: [[4.3, 299.5], [9.8, 296.9], [14.2, 301.3], [25.8, 289.7], [26.5, 289.3], [18, 297.8], [20.1, 299.9], [7.1, 305.8]] };
  const r = difference(pa, b);
  assert.ok(r.length >= 1);
});

// M2 Step 22b [Amendment 14] (§6.9): every recorded polygon-clipping hang returns from the fixed vendored build
// within 2 s with the reference area; with the test-only budget scale low the same call throws PcBudgetError, and
// geom2's public op on the same input still returns (tryOp's ladder absorbs PcBudgetError).
const PC_HANG_DIR = new URL("./fixtures/pc-hang/", import.meta.url);
type PcFixture = { source: string; refArea: number; refSource: string; op: "union" | "intersection" | "difference"; args: PcGeom[] };
type PcGeom = [number, number][][] | [number, number][][][];
const toPolys = (g: PcGeom): Polygon[] => {
  const multi = (typeof (g as number[][][][])[0]![0]![0]![0] === "number" ? g : [g]) as [number, number][][][];
  return multi.map(([o, ...hs]) => (hs.length > 0 ? { outer: o as Vec[], holes: hs as Vec[][] } : { outer: o as Vec[] }));
};
const pcFixtures = readdirSync(PC_HANG_DIR).filter((f) => f.endsWith(".json")).sort();

test("pc-hang fixtures: there are three (city s15, ring-city s5, haussmann-city s18)", () => {
  assert.deepEqual(pcFixtures, ["city-s15.json", "haussmann-city-s18.json", "ring-city-s5.json"]);
});

for (const file of pcFixtures) {
  const fx = JSON.parse(readFileSync(new URL(file, PC_HANG_DIR), "utf8")) as PcFixture;
  test(`pc-hang ${file}: the raw vendored ${fx.op} returns within 2 s with the reference area`, { timeout: 20000 }, () => {
    const t0 = performance.now();
    const res = vendoredPc[fx.op](fx.args[0]!, ...fx.args.slice(1)) as [number, number][][][];
    const ms = performance.now() - t0;
    assert.ok(ms <= 2000, `returned after ${ms.toFixed(0)} ms`);
    const ring = (r: [number, number][]): number => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i]!, q = r[(i + 1) % r.length]!; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };
    let area = 0;
    for (const [o, ...hs] of res) area += ring(o!) - hs.reduce((t, h) => t + ring(h), 0);
    assert.ok(typeof fx.refSource === "string" && fx.refSource.length > 0, "the fixture records the source of its reference area");
    assert.ok(Math.abs(area - fx.refArea) <= 1e-9 * fx.refArea, `area ${area} vs reference ${fx.refArea}`);
  });
  test(`pc-hang ${file}: with the budget scale low the raw ${fx.op} throws PcBudgetError within 2 s`, { timeout: 20000 }, () => {
    const t0 = performance.now();
    let err: unknown = null;
    setPcBudgetScale(0.001);
    try {
      vendoredPc[fx.op](fx.args[0]!, ...fx.args.slice(1));
    } catch (e) {
      err = e;
    } finally {
      setPcBudgetScale(1);
    }
    const ms = performance.now() - t0;
    assert.ok(err instanceof PcBudgetError, `expected PcBudgetError, got ${String(err)}`);
    assert.ok(err.n > 0 && err.limit > 0, "the error carries n and the limit");
    assert.ok(ms <= 2000, `tripped after ${ms.toFixed(0)} ms`);
  });
  test(`pc-hang ${file}: geom2 ${fx.op} on the same input returns`, { timeout: 60000 }, () => {
    const [a, ...bs] = fx.args.map(toPolys);
    const f = fx.op === "union" ? union : fx.op === "intersection" ? intersection : difference;
    const r = f(a!, ...bs);
    assert.ok(r.length > 0, "non-empty result");
    assertValid(r, file);
    setPcBudgetScale(0.001);
    try {
      assert.doesNotThrow(() => f(a!, ...bs), "the retry ladder absorbs PcBudgetError");
    } finally {
      setPcBudgetScale(1);
    }
  });
}

test("pc budget: an ordinary call stays far below every loop's limit (hook reports the counts)", () => {
  let seen: { n: number; counts: Record<string, number> } | null = null;
  setPcCountHook((r) => { seen = r; });
  try {
    const rnd = lcg(7);
    vendoredPc.union([star(rnd, [0, 0], 50, 40).outer as [number, number][]], [star(rnd, [30, 10], 40, 30).outer as [number, number][]]);
  } finally {
    setPcCountHook(null);
  }
  assert.ok(seen !== null);
  const s = seen as { n: number; counts: Record<string, number> };
  assert.ok(s.n >= 70 && s.counts.sweep! > 0 && s.counts.ringWalk! > 0, JSON.stringify(s));
  for (const [k, c] of Object.entries(s.counts)) {
    const b = PC_BUDGET[k as keyof typeof PC_BUDGET];
    assert.ok(c * 10 <= b.perSegment * s.n + b.floor, `${k}: ${c} of ${b.perSegment * s.n + b.floor}`);
  }
});

test("despike: a notched hole keeps its notch at any index (toPc passes the default threshold to every ring)", () => {
  // Notch: a vertex whose triangle with its neighbours is 0.5 m2 (> SPIKE_M2), must survive in every hole position.
  const sq = (x: number): Vec[] => [[x, 10], [x + 8, 10], [x + 8, 18], [x + 4, 17.75], [x, 18]];
  const holes = [0, 1, 2, 3, 4, 5].map((i) => sq(10 + i * 12));
  const area = (h: Vec[]): number => Math.abs(ringSignedArea(h));
  const outer: Vec[] = [[0, 0], [100, 0], [100, 40], [0, 40]];
  const d = difference({ outer, holes: holes.map((h) => h.slice().reverse()) }, { outer: [[200, 200], [210, 200], [210, 210]] });
  assert.equal(d.length, 1);
  assert.equal(d[0]!.holes?.length, 6);
  for (const h of d[0]!.holes!) assert.ok(h.length === 5, `notch kept (${h.length} vertices)`);
  assert.ok(Math.abs(polygonArea(d[0]!) - (4000 - holes.reduce((s, h) => s + area(h), 0))) < 2, "area (the 0.1 m grid moves the notch apex by 0.05 m)");
  assert.equal(despike(holes[0]!).length, 5);
});

test("intersectConvex = general intersection on random holed subjects, incl. holes crossing, touching and swallowing the clip", () => {
  const rnd = lcg(77);
  let crossing = 0, swallowing = 0, touching = 0, n = 0;
  const hash = (ps: readonly Polygon[]): number => ps.reduce((s, p) => s + polygonArea(p), 0);
  for (let t = 0; t < 260; t++) {
    const outer: Vec[] = [[0, 0], [200, 0], [200, 200], [0, 200]];
    const holes: Vec[][] = [];
    const nh = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < nh; k++) {
      const cx = 20 + rnd() * 160, cy = 20 + rnd() * 160, r = 5 + rnd() * 40;
      const h = star(rnd, [cx, cy], r, 7).outer.map((v) => [Math.round(v[0] * 10) / 10, Math.round(v[1] * 10) / 10] as Vec);
      if (holes.some((o) => polygonArea({ outer: o }) > 0 && intersection({ outer: o }, { outer: h }).length > 0)) continue;
      holes.push(h.slice().reverse());
    }
    const x0 = 20 + rnd() * 120, y0 = 20 + rnd() * 120, w = 10 + rnd() * 80, hgt = 10 + rnd() * 80;
    const clip: Vec[] = rnd() < 0.5 ? [[x0, y0], [x0 + w, y0], [x0 + w, y0 + hgt], [x0, y0 + hgt]] : [[x0, y0 + hgt / 2], [x0 + w / 2, y0], [x0 + w, y0 + hgt / 2], [x0 + w / 2, y0 + hgt]];
    const subject: Polygon = { outer, holes };
    const fast = intersectConvex(subject, clip);
    const slow = intersection(subject, { outer: clip });
    assertValid(fast, "intersectConvex");
    assert.ok(Math.abs(hash(fast) - hash(slow)) <= 0.5, `case ${t}: ${hash(fast)} vs ${hash(slow)}`);
    for (const h of holes) {
      const inCl = h.filter((v) => pointInPolygon(v, { outer: clip })).length;
      if (inCl > 0 && inCl < h.length) crossing++;
      else if (inCl === 0 && pointInPolygon(clip[0]!, { outer: h.slice().reverse() })) swallowing++;
    }
    n++;
  }
  // touching hole: shares a vertex and an edge piece with the clip boundary
  const tsub: Polygon = { outer: [[0, 0], [100, 0], [100, 100], [0, 100]], holes: [[[40, 40], [40, 60], [60, 60], [60, 40]]] };
  const tclip: Vec[] = [[30, 30], [60, 30], [60, 70], [30, 70]];
  assert.ok(Math.abs(hash(intersectConvex(tsub, tclip)) - hash(intersection(tsub, { outer: tclip }))) <= 0.5);
  touching++;
  assert.ok(n >= 200 && crossing >= 50 && swallowing >= 5 && touching === 1, `exercised: crossing ${crossing}, swallowing ${swallowing}`);
});

test("differencePieces splits a hole that touches the outer ring at a vertex (town s0 block, Step 23c)", () => {
  // The lot shares the block's first vertex: the difference is the block with a hole touching its outer
  // ring there. The split half-planes used to be 1e5 m long, at which polygon-clipping returned an empty
  // half, so the whole remainder was lost.
  const block: Polygon = { outer: [[222.1, -144.7], [222.8, -196.4], [223, -196.3], [224.2, -193.5], [224.1, -185.4], [224, -179.6], [228.3, -180], [231.1, -178.8], [232.3, -176], [235.2, -145.9]] };
  const lot: Polygon = { outer: [[222.1, -144.7], [222.6, -175.5], [228.3, -176], [231.2, -145.6]] };
  const ps = differencePieces(block, [lot]);
  const a = ps.reduce((s, p) => s + polygonArea(p), 0);
  assert.ok(ps.length >= 1 && ps.every((p) => isSimplePolygon(p) && p.holes === undefined), "simple pieces without holes");
  assert.ok(Math.abs(a - (polygonArea(block) - polygonArea(lot))) < 2, `remainder area ${a.toFixed(1)}`);
});

test("intersectionArea (bbox exit + window) equals the full clipper path on lot/E pairs", () => {
  const rnd = lcg(77);
  const big: Polygon = { outer: star(rnd, [0, 0], 400, 400).outer, holes: [star(rnd, [100, 50], 60, 30).outer] };
  let windowed = 0, disjoint = 0, positive = 0;
  for (let i = 0; i < 150; i++) {
    const c: Vec[] = [[(rnd() - 0.5) * 1200, (rnd() - 0.5) * 1200], [0, 0]];
    const lot = star(rnd, c[0]!, 8 + rnd() * 30, 5 + Math.floor(rnd() * 5));
    for (const [a, b] of [[lot, big], [big, lot]] as [Polygon, Polygon][]) {
      const w = intersectionArea(a, b), f = intersectionAreaFull(a, b);
      assert.ok(Math.abs(w - f) <= 1e-6, `pair ${i}: ${w} vs ${f}`);
    }
    const f = intersectionAreaFull(lot, big);
    if (f === 0) disjoint++; else { windowed++; if (f > 1) positive++; }
  }
  assert.ok(windowed > 20 && positive > 20 && disjoint > 5, `exercised ${windowed}/${positive}/${disjoint}`);
});
