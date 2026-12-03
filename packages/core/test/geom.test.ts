// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SpatialGrid, areaCentroid, distPointSegment, distPolylineRing, interiorPoint, isCCW, isSimplePolygon, isSimpleRing,
  pointInPolygon, polygonArea, polygonsOverlap, polylineIntersectsPolygonInterior, polylineLength, polylineMidpoint,
  q, qPolygon, rectsIntersect, ringSignedArea, segmentsCrossProperly, segmentsIntersect,
} from "../src/geom/index.ts";
import type { Polygon, Rect, Vec } from "../src/geom/index.ts";
import { lcg } from "./testrng.ts";

const sq = (x0: number, y0: number, s: number): Vec[] => [[x0, y0], [x0 + s, y0], [x0 + s, y0 + s], [x0, y0 + s]];

test("quantize to 0.1 m, never -0", () => {
  assert.equal(q(1.04), 1);
  assert.equal(q(1.05), 1.1);
  assert.equal(q(-1.04), -1);
  assert.equal(Object.is(q(-0.04), 0), true);
  assert.equal(Object.is(q(-0), 0), true);
  assert.equal(q(12000.06), 12000.1);
  assert.equal(q(0.1 + 0.2), 0.3);
  assert.deepEqual(qPolygon({ outer: [[0.04, 0.06], [1, 0], [0, 1]] }), { outer: [[0, 0.1], [1, 0], [0, 1]] });
});

test("area, orientation, centroid", () => {
  const s = sq(0, 0, 10);
  assert.equal(ringSignedArea(s), 100);
  assert.equal(isCCW(s), true);
  assert.equal(isCCW([...s].reverse()), false);
  assert.deepEqual(areaCentroid({ outer: s }), [5, 5]);
  assert.deepEqual(areaCentroid({ outer: sq(100, 200, 2) }), [101, 201]);
  // L-shape: 2x1 at bottom + 1x1 on top-left → centroid x = (2*1 + 0.5*1)/3
  const L: Vec[] = [[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]];
  const c = areaCentroid({ outer: L });
  assert.ok(Math.abs(c[0] - 2.5 / 3) < 1e-12 && Math.abs(c[1] - 2.5 / 3) < 1e-12);
  // hole shifts centroid away
  const withHole: Polygon = { outer: sq(0, 0, 10), holes: [[...sq(0, 0, 5)].reverse()] };
  assert.equal(polygonArea(withHole), 75);
  const ch = areaCentroid(withHole);
  assert.ok(ch[0] > 5 && ch[1] > 5);
  // degenerate (zero area) → vertex mean
  assert.deepEqual(areaCentroid({ outer: [[0, 0], [1, 0], [2, 0]] }), [1, 0]);
});

test("polyline length and midpoint", () => {
  const pl: Vec[] = [[0, 0], [3, 0], [3, 4]];
  assert.equal(polylineLength(pl), 7);
  assert.deepEqual(polylineMidpoint(pl), [3, 0.5]);
  assert.deepEqual(polylineMidpoint([[1, 1], [1, 1]]), [1, 1]);
});

test("segment intersection: crossing, touching, collinear, disjoint", () => {
  assert.equal(segmentsIntersect([0, 0], [2, 2], [0, 2], [2, 0]), true);
  assert.equal(segmentsCrossProperly([0, 0], [2, 2], [0, 2], [2, 0]), true);
  // touching at an endpoint (T)
  assert.equal(segmentsIntersect([0, 0], [2, 0], [1, 0], [1, 5]), true);
  assert.equal(segmentsCrossProperly([0, 0], [2, 0], [1, 0], [1, 5]), false);
  // collinear overlapping / collinear disjoint
  assert.equal(segmentsIntersect([0, 0], [2, 0], [1, 0], [3, 0]), true);
  assert.equal(segmentsIntersect([0, 0], [1, 0], [1.1, 0], [3, 0]), false);
  assert.equal(segmentsCrossProperly([0, 0], [2, 0], [1, 0], [3, 0]), false);
  // parallel disjoint
  assert.equal(segmentsIntersect([0, 0], [2, 0], [0, 0.1], [2, 0.1]), false);
  // quantized coordinates far from origin
  assert.equal(segmentsIntersect([11999.9, -11999.9], [12000, -11999.8], [12000, -11999.8], [12000, -11000]), true);
});

test("simplicity: squares, bowties, folds, duplicates, collinear, holes", () => {
  assert.equal(isSimpleRing(sq(0, 0, 1)), true);
  assert.equal(isSimpleRing([[0, 0], [1, 1], [1, 0], [0, 1]]), false, "bowtie");
  assert.equal(isSimpleRing([[0, 0], [1, 0], [2, 0]]), false, "collinear triangle");
  assert.equal(isSimpleRing([[0, 0], [1, 0], [1, 0], [0, 1]]), false, "repeated vertex");
  assert.equal(isSimpleRing([[0, 0], [2, 0], [1, 0], [1, 1]]), false, "fold-back spike");
  assert.equal(isSimpleRing([[0, 0], [2, 0], [2, 2], [1, 0.0], [0, 2]]), false, "vertex touching an edge");
  assert.equal(isSimpleRing([[0, 0], [1, 0]]), false, "too short");
  assert.equal(isSimplePolygon({ outer: sq(0, 0, 10), holes: [[...sq(2, 2, 2)].reverse()] }), true);
  assert.equal(isSimplePolygon({ outer: sq(0, 0, 10), holes: [[...sq(20, 20, 2)].reverse()] }), false, "hole outside");
  assert.equal(isSimplePolygon({ outer: sq(0, 0, 10), holes: [[...sq(0, 2, 2)].reverse()] }), false, "hole touching outer");
});

test("long rings use the grid path and agree with short-ring logic", () => {
  // 400-gon star, simple; then a self-intersecting variant
  const n = 400;
  const ring: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    const r = i % 2 === 0 ? 100 : 60;
    ring.push([q(r * Math.cos(a)), q(r * Math.sin(a))]);
  }
  assert.equal(isSimpleRing(ring), true);
  const broken = [...ring];
  [broken[10], broken[200]] = [broken[200]!, broken[10]!];
  assert.equal(isSimpleRing(broken), false);
});

// Brute-force oracle: winding number by summed angles.
function windingInside(p: Vec, r: readonly Vec[]): boolean {
  let sum = 0;
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!;
    const b = r[(i + 1) % r.length]!;
    let d = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(a[1] - p[1], a[0] - p[0]);
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    sum += d;
  }
  return Math.abs(sum) > Math.PI;
}

function starPolygon(rnd: () => number, cx: number, cy: number, rMin: number, rMax: number, n: number): Vec[] {
  const angles = Array.from({ length: n }, () => rnd() * 2 * Math.PI).sort((a, b) => a - b);
  return angles.map((a) => {
    const r = rMin + rnd() * (rMax - rMin);
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Vec;
  });
}

test("property: point-in-polygon (with holes) agrees with a winding-number oracle", () => {
  const rnd = lcg(20261114);
  let inside = 0;
  let inHole = 0;
  let outside = 0;
  for (let k = 0; k < 200; k++) {
    const outer = starPolygon(rnd, 0, 0, 40, 100, 3 + Math.floor(rnd() * 20));
    const hole = [...starPolygon(rnd, 0, 0, 5, 30, 3 + Math.floor(rnd() * 8))].reverse();
    const poly: Polygon = k % 2 === 0 ? { outer } : { outer, holes: [hole] };
    for (let j = 0; j < 50; j++) {
      const p: Vec = [(rnd() - 0.5) * 160, (rnd() - 0.5) * 160];
      const expected = windingInside(p, outer) && !(poly.holes !== undefined && windingInside(p, hole));
      assert.equal(pointInPolygon(p, poly), expected, `poly ${k} point ${p}`);
      if (expected) inside++;
      else if (poly.holes !== undefined && windingInside(p, hole)) inHole++;
      else outside++;
    }
  }
  // Non-vacuous: every class of point was exercised.
  assert.ok(inside > 500 && inHole > 40 && outside > 500, `${inside} ${inHole} ${outside}`);
});

test("interior overlap: crossing, nested, equal, edge-sharing, disjoint", () => {
  const a: Polygon = { outer: sq(0, 0, 10) };
  assert.equal(polygonsOverlap(a, { outer: sq(5, 5, 10) }), true, "crossing");
  assert.equal(polygonsOverlap(a, { outer: sq(2, 2, 2) }), true, "nested");
  assert.equal(polygonsOverlap(a, { outer: sq(0, 0, 10) }), true, "equal");
  assert.equal(polygonsOverlap(a, { outer: sq(10, 0, 10) }), false, "shared edge");
  assert.equal(polygonsOverlap(a, { outer: sq(10, 10, 10) }), false, "shared corner");
  assert.equal(polygonsOverlap(a, { outer: sq(20, 0, 10) }), false, "disjoint");
  // inside a hole: no overlap
  const ring: Polygon = { outer: sq(0, 0, 10), holes: [[...sq(3, 3, 4)].reverse()] };
  assert.equal(polygonsOverlap(ring, { outer: sq(4, 4, 2) }), false, "inside hole");
  assert.ok(interiorPoint({ outer: [[0, 0], [10, 0], [10, 1], [1, 1], [1, 10], [0, 10]] }) !== null);
});

test("polyline vs polygon interior; distances", () => {
  const w: Polygon = { outer: sq(0, 0, 10) };
  assert.equal(polylineIntersectsPolygonInterior([[-5, 5], [15, 5]], w), true);
  assert.equal(polylineIntersectsPolygonInterior([[-5, 0], [15, 0]], w), false, "along the edge");
  assert.equal(polylineIntersectsPolygonInterior([[0, 0], [10, 10]], w), true, "diagonal through corners");
  assert.equal(polylineIntersectsPolygonInterior([[-5, -5], [-1, 20]], w), false);
  assert.equal(polylineIntersectsPolygonInterior([[2, 2], [3, 3]], w), true, "wholly inside");
  assert.equal(distPointSegment([0, 1], [-1, 0], [1, 0]), 1);
  assert.equal(distPolylineRing([[0, 11], [10, 11]], sq(0, 0, 10)), 1);
  assert.equal(distPolylineRing([[-1, 5], [11, 5]], sq(0, 0, 10)), 0);
});

test("property: SpatialGrid query equals brute force under inserts and removes", () => {
  const rnd = lcg(7);
  const grid = new SpatialGrid(50);
  const truth = new Map<string, Rect>();
  let hits = 0;
  for (let i = 0; i < 2000; i++) {
    const op = rnd();
    const key = `k${Math.floor(rnd() * 400)}`;
    if (op < 0.6) {
      const x = (rnd() - 0.5) * 2000;
      const y = (rnd() - 0.5) * 2000;
      const big = rnd() < 0.02 ? 5000 : rnd() * 120;
      const r = { minX: x, minY: y, maxX: x + big, maxY: y + rnd() * 120 };
      grid.insert(key, r);
      truth.set(key, r);
    } else if (op < 0.8) {
      assert.equal(grid.remove(key), truth.delete(key));
    } else {
      const x = (rnd() - 0.5) * 2000;
      const y = (rnd() - 0.5) * 2000;
      const qr = { minX: x, minY: y, maxX: x + rnd() * 600, maxY: y + rnd() * 600 };
      const expected = [...truth].filter(([, r]) => rectsIntersect(r, qr)).map(([k]) => k).sort();
      assert.deepEqual(grid.query(qr), expected);
      hits += expected.length;
    }
  }
  assert.equal(grid.size, truth.size);
  assert.ok(hits > 100, "queries found entities");
});

test("property: indexed overlap / segment / point predicates equal brute force on large polygons", async () => {
  const { setEdgeIndexThreshold, pointStrictlyInPolygon, segmentIntersectsPolygonInterior } = await import("../src/geom/predicates.ts");
  const rnd = lcg(4242);
  // Wiggly star-shaped ring of n vertices on the 0.1 m grid (simple: strictly increasing angle).
  const star = (cx: number, cy: number, r0: number, n: number): Vec[] => {
    const out: Vec[] = [];
    for (let i = 0; i < n; i++) {
      const ang = (2 * Math.PI * i) / n, rr = r0 * (0.6 + 0.4 * rnd());
      out.push([Math.round((cx + rr * Math.cos(ang)) * 10) / 10, Math.round((cy + rr * Math.sin(ang)) * 10) / 10]);
    }
    return out;
  };
  let positives = 0, negatives = 0, ptIn = 0, ptOut = 0;
  for (let t = 0; t < 12; t++) {
    const big: Polygon = { outer: star(0, 0, 500, 300 + t * 20), ...(t % 2 ? { holes: [star(0, 0, 60, 300).reverse()] } : {}) };
    const smalls: Polygon[] = [];
    for (let k = 0; k < 120; k++) smalls.push({ outer: star((rnd() - 0.5) * 1200, (rnd() - 0.5) * 1200, 5 + rnd() * 80, 4 + Math.floor(rnd() * 5)) });
    smalls.push({ outer: sq(-10, -10, 20) }, { outer: big.outer.map((v) => v) }, { outer: sq(0, 0, 3000) });
    const pts: Vec[] = [];
    for (let k = 0; k < 150; k++) pts.push([Math.round((rnd() - 0.5) * 12000) / 10, Math.round((rnd() - 0.5) * 12000) / 10]);
    for (const v of big.outer.slice(0, 40)) pts.push(v);
    const brute = setEdgeIndexThreshold(Infinity);
    const wantO = smalls.map((s) => polygonsOverlap(s, big) && polygonsOverlap(big, s));
    const wantP = pts.map((p) => pointStrictlyInPolygon(p, big));
    const wantS = pts.map((p, i) => segmentIntersectsPolygonInterior(p, pts[(i + 7) % pts.length]!, big));
    setEdgeIndexThreshold(brute);
    smalls.forEach((s, i) => {
      assert.equal(polygonsOverlap(s, big) && polygonsOverlap(big, s), wantO[i]);
      if (wantO[i]) positives++; else negatives++;
    });
    pts.forEach((p, i) => {
      assert.equal(pointStrictlyInPolygon(p, big), wantP[i]);
      assert.equal(segmentIntersectsPolygonInterior(p, pts[(i + 7) % pts.length]!, big), wantS[i]);
      if (wantP[i]) ptIn++; else ptOut++;
    });
  }
  assert.ok(positives > 50 && negatives > 50 && ptIn > 50 && ptOut > 50, `${positives} ${negatives} ${ptIn} ${ptOut}`);
});
