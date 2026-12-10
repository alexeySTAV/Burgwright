// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 30j (gallery cp6, town s0): the lot and building defects Alexey found, as assertions over the model.
// Per preset, 3 seeds: (1) a lot with buildings is served: its outline reaches its frontage street, and every
// building stands within BUILD_MAX_M of some street; (2) a lot reads as one piece (area / convex hull >= 0.35, asserted [Step 31b2]); (3) no building narrower than the §6.6 short-side
// minimum (3 m, sheds under 20 m2 excepted), none a non-rectangle clipped to the lot's borders on a household lot.
import { test } from "node:test";
import assert from "node:assert/strict";
import { deriveBuildings } from "@burgwright/core";
import { distPointSegment, polygonArea } from "@burgwright/core/geom";
import { rectLike } from "../../core/src/derive/rules.ts";
import { gen } from "./sweep.ts";

const SEEDS = (process.env["LS_SEEDS"] ?? "s0,s1,s2").split(",");
const BUILD_MAX_M = 45, SERVED_SLACK_M = 2.5, LOT_HULL_MIN = 0.35;
type V = [number, number];
function hullArea(pts: readonly V[]): number {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: V, a: V, b: V): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: V[] = [], up: V[] = [];
  for (const q of s) { while (lo.length >= 2 && cr(lo[lo.length - 2]!, lo[lo.length - 1]!, q) <= 0) lo.pop(); lo.push(q); }
  for (const q of [...s].reverse()) { while (up.length >= 2 && cr(up[up.length - 2]!, up[up.length - 1]!, q) <= 0) up.pop(); up.push(q); }
  lo.pop(); up.pop();
  return Math.abs(polygonArea({ outer: lo.concat(up) }));
}
function shortSide(r: readonly V[]): number {
  let bestA = Infinity, bestS = 0;
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!, b = r[(i + 1) % r.length]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-9) continue;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const q of r) { const u = (q[0] - a[0]) * ux + (q[1] - a[1]) * uy, v = -(q[0] - a[0]) * uy + (q[1] - a[1]) * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    if ((u1 - u0) * (v1 - v0) < bestA) { bestA = (u1 - u0) * (v1 - v0); bestS = Math.min(u1 - u0, v1 - v0); }
  }
  return bestS;
}

for (const preset of ["town", "walled-town", "river-town", "confluence-town", "port-town"]) {
  test(`lots-sound: ${preset}`, () => {
    let built = 0, rectBuildings = 0;
    const bad: string[] = [], tails: string[] = [];
    const ok = (c: boolean, msg: string): void => { if (!c) bad.push(msg); };
    for (const seed of SEEDS) {
      const m = gen(preset, seed);
      const edges = Object.values(m.streetEdges).filter((e) => e.demolishedBy === undefined);
      for (const l of Object.values(m.lots)) {
        if (l.demolishedBy !== undefined || l.layer !== "town") continue;
        const bs = deriveBuildings(m, l.id);
        if (bs.length === 0) continue;
        built++;
        const fe = m.streetEdges[l.frontage];
        const r = l.area.outer as V[];
        if (fe !== undefined) {
          let d = Infinity;
          for (const q of r) for (let k = 1; k < fe.path.length; k++) d = Math.min(d, distPointSegment(q, fe.path[k - 1]! as V, fe.path[k]! as V));
          ok(d - fe.widthM / 2 <= SERVED_SLACK_M, `${preset} ${seed} ${l.id}: built lot ${d.toFixed(1)} m from its frontage street`);
        }
        const hull = hullArea(r), a = polygonArea(l.area);
        if (hull > 1e-9 && a / hull < LOT_HULL_MIN) tails.push(`${preset} ${seed} ${l.id}: area/hull ${(a / hull).toFixed(2)} area ${a.toFixed(0)} tags ${JSON.stringify(l.tags)} ring ${JSON.stringify(r.map((q) => [+q[0].toFixed(1), +q[1].toFixed(1)]))}`);
        for (const b of bs) {
          const ring = b.footprint.outer as V[];
          const c: V = [ring.reduce((t, q) => t + q[0], 0) / ring.length, ring.reduce((t, q) => t + q[1], 0) / ring.length];
          let d = Infinity;
          for (const e of edges) for (let k = 1; k < e.path.length; k++) d = Math.min(d, distPointSegment(c, e.path[k - 1]! as V, e.path[k]! as V) - e.widthM / 2);
          if (l.tags?.["household"] !== undefined && b.use !== "barn" && b.use !== "outbuilding") ok(d <= BUILD_MAX_M, `${preset} ${seed} ${l.id}: ${b.use} building ${d.toFixed(0)} m from any street`);
          if (l.tags?.["household"] !== undefined && polygonArea(b.footprint) >= 20) ok(shortSide(ring) >= 2.95, `${preset} ${seed} ${l.id}: ${b.use} building ${shortSide(ring).toFixed(1)} m wide`);
          if (l.tags?.["household"] !== undefined && b.use === "residential") { rectBuildings++; ok(rectLike(ring), `${preset} ${seed} ${l.id}: fallback building follows the lot borders`); }
        }
      }
    }
    // Tails (a body joined to a far corner by slivers) still occur: reported, not yet asserted (STUBS / progress 30j).
    if (tails.length > 0) console.log(`lots-sound ${preset}: ${tails.length} built lots with area/hull < ${LOT_HULL_MIN}: ${tails.slice(0, 8).join("\n")}`);
    assert.deepEqual(tails.map((t) => t.slice(0, 60)), [], `${preset}: ${tails.length} hair-tail lots`);
    assert.deepEqual(bad.slice(0, 12), [], `${preset}: ${bad.length} defects`);
    assert.ok(built > 100, `${preset}: only ${built} built lots exercised`);
    console.log(`lots-sound ${preset}: ${built} built lots, ${rectBuildings} household fallback buildings`);
  });
}
