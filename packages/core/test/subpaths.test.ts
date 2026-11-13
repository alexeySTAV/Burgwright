// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { SpatialGrid, areaCentroid, clipConvexToRect, isSimplePolygon, pointInPolygon, q, ringSignedArea } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { atan2, cos, hypot, sin } from "@burgwright/core/math";

test("public subpaths @burgwright/core/geom and /math (amendment 3 C1)", () => {
  const sq: Vec[] = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const p: Polygon = { outer: sq };
  assert.equal(q(1.04), 1);
  assert.equal(ringSignedArea(sq), 100);
  assert.deepEqual(areaCentroid(p), [5, 5]);
  assert.equal(isSimplePolygon(p), true);
  assert.equal(pointInPolygon([5, 5], p), true);
  assert.equal(clipConvexToRect(sq, { minX: 5, minY: 5, maxX: 20, maxY: 20 }).length, 4);
  const g = new SpatialGrid(10);
  g.insert("a", { minX: 0, minY: 0, maxX: 1, maxY: 1 });
  assert.deepEqual(g.query({ minX: 0, minY: 0, maxX: 5, maxY: 5 }), ["a"]);
  assert.equal(sin(0), 0);
  assert.equal(cos(0), 1);
  assert.equal(atan2(0, 1), 0);
  assert.equal(hypot(3, 4), 5);
});
