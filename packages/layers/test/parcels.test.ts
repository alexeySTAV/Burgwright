// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 25 (§6.4 Patchwork): parcels of a synthetic extension area: split along a road, then straight cuts
// until every parcel is at most PARCEL_MAX_HA with aspect at most PARCEL_MAX_ASPECT; seams lie inside E; each
// parcel's grid follows its longest bounding road within the jitter; deterministic.
import test from "node:test";
import assert from "node:assert/strict";
import { pointInPolygon, polygonArea } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { streamFor } from "@burgwright/core";
import { splitParcels } from "../src/planned/parcels.ts";
import { PARCEL_ANGLE_JITTER_DEG, PARCEL_MAX_ASPECT, PARCEL_MAX_HA, PARCEL_MIN_HA } from "../src/planned/tuning.ts";
import { obb } from "../src/geom2/util.ts";

const E: Polygon = { outer: [[0, 0], [1600, 0], [1600, 900], [0, 900]] };
const road: Vec[] = [[800, -50], [800, 950]];

test("patchwork parcels: road split, cuts, sizes, seams, orientation, determinism", () => {
  for (const seed of ["s0", "s1", "s2"]) {
    const split = splitParcels([E], [road], (k) => streamFor(seed, "planned", "parcel", k), (id) => streamFor(seed, "planned", "parcel", id));
    assert.ok(split.parcels.length >= 6, `${seed}: ${split.parcels.length} parcels`);
    assert.ok(split.seams.length >= 2, `${seed}: ${split.seams.length} seams (cuts exercised)`);
    let total = 0;
    for (const p of split.parcels) {
      const A = polygonArea(p.poly);
      total += A;
      const o = obb(p.poly.outer);
      assert.ok(A <= PARCEL_MAX_HA * 1e4 + 1, `${seed} ${p.id}: ${(A / 1e4).toFixed(1)} ha`);
      assert.ok(A >= PARCEL_MIN_HA * 1e4 * 0.5, `${seed} ${p.id}: ${(A / 1e4).toFixed(1)} ha`);
      assert.ok(o.halfLen / o.halfWid <= PARCEL_MAX_ASPECT + 1e-6, `${seed} ${p.id}: aspect`);
      // No parcel straddles the road.
      const xs = p.poly.outer.map((v) => v[0]);
      assert.ok(Math.max(...xs) <= 800 || Math.min(...xs) >= 800, `${seed} ${p.id} crosses the road`);
      // Grid within the jitter of the road (x = 800 is vertical) or of an edge of the box (all axis-aligned here).
      const dev = (Math.acos(Math.min(1, Math.max(Math.abs(p.dir[0]), Math.abs(p.dir[1])))) * 180) / Math.PI;
      assert.ok(dev <= PARCEL_ANGLE_JITTER_DEG + 1e-6, `${seed} ${p.id}: grid ${dev.toFixed(1)}° off the box axes`);
    }
    assert.ok(Math.abs(total - polygonArea(E)) < 0.01 * polygonArea(E), `${seed}: parcels cover E less the road strip`);
    for (const s of split.seams) { const m: Vec = [(s[0]![0] + s[1]![0]) / 2, (s[0]![1] + s[1]![1]) / 2]; assert.ok(pointInPolygon(m, E), `${seed}: seam outside E`); }
    const again = splitParcels([E], [road], (k) => streamFor(seed, "planned", "parcel", k), (id) => streamFor(seed, "planned", "parcel", id));
    assert.deepEqual(again, split, `${seed}: deterministic`);
  }
});
