// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 build Step 10: organic.streets preset sweeps × 20 seeds with per-preset kind assertions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { polygonArea } from "@burgwright/core/geom";
import { deriveBuildings, type Settlement } from "@burgwright/core";
import { SEEDS, gen, lotAccuracy } from "./sweep.ts";
import { closestOnPolyline } from "../src/geom2/util.ts";
import { assertServed, assertTally, newTally } from "./served.ts";
import { assertBridgeTally, assertBridges, newBridgeTally } from "./bridges.ts";
import { TOWN_CORE_MEDIAN_MIN as CORE_MEDIAN_MIN, TOWN_OVERALL_MEDIAN_MIN as OVERALL_MEDIAN_MIN, assertShape, median } from "./shape.ts";

const edges = (m: Settlement) => Object.values(m.streetEdges);
const common = (m: Settlement, rec: { core: number[]; overall: number[] }): void => {
  assert.ok(Object.keys(m.lots).length > 100 && Object.keys(m.blocks).length > 10 && Object.keys(m.districts).length > 0, "kinds exercised");
  assert.ok(Object.values(m.landmarks).some((l) => l.type === "market"), "market");
  assert.ok(Object.values(m.landmarks).some((l) => l.type === "church" || l.type === "cathedral"), "temple");
  lotAccuracy(m, "town");
  assertShape(m, rec);
};

/**
 * Step 23l: no live town-layer street edge crosses another one except at a shared node (the graph is
 * planar, FR-32). Returns the number of edges tested.
 */
export function assertPlanarTown(m: Settlement, label: string): number {
  const E = edges(m).filter((e) => e.layer === "town" && e.demolishedBy === undefined);
  const box = E.map((e) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of e.path) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    return [x0, y0, x1, y1] as const;
  });
  const bad: string[] = [];
  for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
    const a = box[i]!, b = box[j]!;
    if (a[0] > b[2] || b[0] > a[2] || a[1] > b[3] || b[1] > a[3]) continue;
    const P = E[i]!.path, Q = E[j]!.path;
    for (let p = 1; p < P.length; p++) for (let q = 1; q < Q.length; q++) {
      const [ax, ay] = P[p - 1]!, [bx, by] = P[p]!, [cx, cy] = Q[q - 1]!, [dx, dy] = Q[q]!;
      const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy;
      const den = rx * sy - ry * sx;
      if (Math.abs(den) < 1e-12) continue;
      const t = ((cx - ax) * sy - (cy - ay) * sx) / den, u = ((cx - ax) * ry - (cy - ay) * rx) / den;
      if (t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6) bad.push(`${E[i]!.id} × ${E[j]!.id} at ${(ax + t * rx).toFixed(1)},${(ay + t * ry).toFixed(1)}`);
    }
  }
  assert.deepEqual(bad, [], `${label}: town streets crossing without a junction`);
  return E.length;
}

/**
 * Step 29g (FR-33, Amendment 23): a field main whose track was cut back ends at the wall, at a gate. Every free end of
 * a main street of a walled town that lies within 40 m of the wall is within 1 m of a gate; returns the number of such dead-end gates (cut-back mains).
 */
export function assertFieldMainsGated(m: Settlement): number {
  const E = edges(m).filter((e) => e.layer === "town" && e.demolishedBy === undefined);
  const deg = new Map<string, number>();
  for (const e of E) for (const n of [e.from, e.to]) deg.set(n, (deg.get(n) ?? 0) + 1);
  const gates = Object.values(m.gates).map((g) => g.at);
  const atGate = (p: readonly number[]): boolean => gates.some((g) => Math.hypot(g[0]! - p[0]!, g[1]! - p[1]!) < 1);
  const nearWall = (p: readonly number[]): boolean => Object.values(m.walls).filter((w) => w.tags?.["role"] === "town").some((w) => {
    const pl = w.closed ? [...w.path, w.path[0]!] : w.path;
    return pl.some((q, i) => {
      if (i === 0) return false;
      const a = pl[i - 1]!, dx = q[0]! - a[0]!, dy = q[1]! - a[1]!, l2 = dx * dx + dy * dy;
      const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0]! - a[0]!) * dx + (p[1]! - a[1]!) * dy) / l2));
      return Math.hypot(a[0]! + dx * t - p[0]!, a[1]! + dy * t - p[1]!) < 40;
    });
  });
  let deadGates = 0;
  for (const e of E) {
    for (const [n, p] of [[e.from, e.path[0]!], [e.to, e.path[e.path.length - 1]!]] as const) {
      if (deg.get(n) !== 1) continue;
      if (atGate(p)) deadGates++;
      else if (e.tags?.["role"] === "main" && nearWall(p)) assert.fail(`main ${e.id} ends at ${p} without a gate`);
    }
  }
  return deadGates;
}

test("walled-town: every field main ends at a gate, cut-back mains exercised (s16)", () => {
  assert.ok(assertFieldMainsGated(gen("walled-town", "s16")) >= 1, "a cut-back field main reached the wall");
  assertFieldMainsGated(gen("walled-town", "s0"));
});

export const TOWN_CHECKS: [string, (m: Settlement) => void][] = [
  ["town", (m) => assert.equal(Object.keys(m.walls).length, 0, "unwalled by default")],
  ["walled-town", (m) => {
    assert.ok(Object.values(m.walls).some((w) => w.tags?.["role"] === "town"), "town wall");
    assert.ok(Object.keys(m.gates).length >= 2, `gates ${Object.keys(m.gates).length}`);
    assert.ok(Object.values(m.walls).some((w) => w.tags?.["role"] === "citadel" && w.closed) && Object.values(m.landmarks).some((l) => l.type === "castle"), "citadel");
  }],
  ["river-town", (m) => assert.ok(edges(m).some((e) => e.crossing?.type === "bridge"), "≥ 1 bridge")],
  ["confluence-town", (m) => {
    assert.equal(Object.values(m.water).filter((w) => w.type === "river").length, 2);
    assert.ok(edges(m).filter((e) => e.crossing !== undefined).length >= 2, "≥ 2 crossings");
  }],
  ["port-town", (m) => {
    const quays = new Set(edges(m).filter((e) => e.class === "quay").map((e) => e.id));
    assert.ok(quays.size >= 1, "quay edges");
    // FR-36 + §6.5.1 step 8 (Waterfront): a wharf plot fronts the quay; a through plot fronts the street and reaches the quay at its
    // back (tag back=<quay edge id>), which counts as fronting it (s5 has only through plots on its quays).
    assert.ok(Object.values(m.lots).some((l) => quays.has(l.frontage) || quays.has(l.tags?.["back"] ?? "")), "lots fronting a quay");
    assert.ok(Object.values(m.water).some((w) => w.type === "basin"), "harbour basin");
  }],
];

const tally = newTally();
const btally = newBridgeTally();
for (const [preset, check] of TOWN_CHECKS) {
  test(`${preset} × ${SEEDS[0]}…${SEEDS[SEEDS.length - 1]}: valid, on target, kinds present`, () => {
    const rec = { core: [] as number[], overall: [] as number[] };
    let planar = 0;
    for (const seed of SEEDS) {
      const m = gen(preset, seed);
      common(m, rec);
      planar += assertPlanarTown(m, `${preset} ${seed}`);
      assertServed(m, `${preset} ${seed}`, tally);
      assertBridges(m, `${preset} ${seed}`, btally);
      try { check(m); } catch (e) { throw new Error(`${preset} ${seed}: ${(e as Error).message}`, { cause: e }); }
    }
    assert.ok(planar > 0, "town street edges tested for crossings");
    assert.ok(median(rec.core) >= CORE_MEDIAN_MIN, `median core compactness ${median(rec.core).toFixed(2)}`);
    assert.ok(median(rec.overall) >= OVERALL_MEDIAN_MIN, `median overall compactness ${median(rec.overall).toFixed(2)}`);
  });
}


test("served streets and bridges: exercised over all town presets and seeds", () => assertTally(tally, "town presets", false));

test("bridges: demands, spacing and budget over all town presets and seeds", () => assertBridgeTally(btally, "town presets"));

// Step 29e (Amendment 23 C7): port quays are lined with merchant houses and warehouses; blocks between a street and a quay are
// through plots (tag `back`) with a warehouse range at the quay end. Counted over 3 seeds; quay edges stay fronted.
test("port-town waterfront: through plots with warehouses and wharf merchant houses (3 seeds)", () => {
  let through = 0, withWarehouse = 0, wharfMerchants = 0, wharfWarehouses = 0, quayLots = 0, quayTop = 0;
  for (const seed of SEEDS.slice(0, 3)) {
    const m = gen("port-town", seed);
    const quays = new Set(edges(m).filter((e) => e.class === "quay").map((e) => e.id));
    // Step 30k: a quay edge lies along water (4.5 m offset): never inland (a bank link once ran 300 m from the bay).
    const rings = Object.values(m.water).flatMap((w) => w.area.map((a) => [...a.outer, a.outer[0]!]));
    for (const e of edges(m).filter((x) => quays.has(x.id))) {
      for (let i = 0; i < e.path.length; i++) for (const t of i === 0 ? [0] : [0.5, 1]) {
        const a = e.path[i - (i === 0 ? 0 : 1)]!, b = e.path[i]!;
        const p: [number, number] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        const d = Math.min(...rings.map((r) => closestOnPolyline(p, r).d));
        assert.ok(d <= 9, `port-town ${seed}: quay ${e.id} point ${p.map(Math.round)} is ${d.toFixed(0)} m from water`);
      }
    }
    for (const l of Object.values(m.lots)) {
      const hh = l.tags?.["household"];
      if (quays.has(l.frontage)) {
        quayLots++;
        if (Number(l.tags?.["rank"] ?? 1) <= 2) quayTop++;
        if (hh === "merchant") wharfMerchants++;
        if (hh === "warehouse") wharfWarehouses++;
      }
      const back = l.tags?.["back"];
      if (back !== undefined) {
        through++;
        assert.ok(quays.has(back), `lot ${l.id} back ${back} is a quay edge`);
        if (deriveBuildings(m, l.id).some((b) => b.use === "warehouse")) withWarehouse++;
        else console.log(`port-town ${seed}: through lot ${l.id} has no warehouse (area ${Math.round(Math.abs(polygonArea(l.area)))}, household ${hh})`);
      }
    }
  }
  console.log(`port-town waterfront: quay lots ${quayLots}, wharf merchants ${wharfMerchants}, wharf warehouses ${wharfWarehouses}, through ${through}, with warehouse ${withWarehouse}`);
  assert.ok(quayLots >= 1, "quay edges still fronted");
  assert.ok(quayTop >= 0.9 * quayLots, `quay plots are rank 1-2 (FR-36): ${quayTop}/${quayLots}`);
  assert.ok(through >= 1 && withWarehouse >= 0.95 * through, `through plots with a warehouse (>= 95%): ${withWarehouse}/${through}`);
  assert.ok(wharfMerchants >= 1, "a wharf merchant house");
});

test("shantytown paths: every informal lot fronts a street or a path >= 1.5 m, and paths carry lots (3 seeds)", () => {
  let onPath = 0, informal = 0;
  for (const seed of SEEDS.slice(0, 3)) {
    const m = gen("town", seed, { town: { shanty: true } });
    lotAccuracy(m, "town");
    const byEdge = new Map<string, number>();
    for (const l of Object.values(m.lots)) {
      if (l.tags?.["informal"] !== "1") continue;
      const e = m.streetEdges[l.frontage];
      assert.ok(e !== undefined, `${seed}: informal lot without a street or path`);
      informal++;
      if (e.class === "path") { assert.ok(e.widthM >= 1.5); onPath++; byEdge.set(l.frontage, (byEdge.get(l.frontage) ?? 0) + 1); }
    }
  }
  assert.ok(onPath >= 6 && informal > onPath, `informal ${informal}, on a path ${onPath}`);
});
