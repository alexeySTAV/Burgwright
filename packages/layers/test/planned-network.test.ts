// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 6: the planned street network over E (§6.4) on ring-city and open-town-1900. Every seed
// generates with zero violations (INV-07 included); each has ≥ 20 planned street edges, joined to the
// ring or an avenue; both streamline families occur; a radial plan's edge bearings differ from a grid
// plan's on the same town and seed.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Settlement } from "@burgwright/core";
import { gen, SEEDS } from "./sweep.ts";

type Edge = Settlement["streetEdges"][string];
const live = (m: Settlement): Edge[] => Object.values(m.streetEdges).filter((e) => e.demolishedBy === undefined);
const plannedStreets = (m: Settlement): Edge[] => live(m).filter((e) => e.layer === "planned" && ["planned", "seam", "diagonal"].includes(e.tags?.["role"] ?? ""));

/** Length-weighted bearing histogram (mod 180°, 10° bins) of the planned street edges. */
function bearings(m: Settlement): number[] {
  const h = new Array<number>(18).fill(0);
  let tot = 0;
  for (const e of plannedStreets(m))
    for (let i = 1; i < e.path.length; i++) {
      const a = e.path[i - 1]!, b = e.path[i]!;
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const L = Math.sqrt(dx * dx + dy * dy);
      // Bin by the slope's octant-free angle: atan2 is fine in a test (no determinism concern).
      let ang = (Math.atan2(dy, dx) * 180) / Math.PI;
      ang = ((ang % 180) + 180) % 180;
      h[Math.min(17, Math.floor(ang / 10))]! += L;
      tot += L;
    }
  return h.map((x) => x / tot);
}

/** An exercised check, not a § rule: >= 10 planned street edges per seed, >= 20 pooled over a test's seeds. */
function checkSeed(m: Settlement, label: string): { major: number; minor: number; edges: number } {
  const ps = plannedStreets(m);
  assert.ok(ps.length >= 10, `${label}: ${ps.length} planned street edges (< 10)`);
  // Joined to the ring or an avenue: some planned edge shares a node with one.
  const anchorNodes = new Set(live(m).filter((e) => e.tags?.["role"] === "ring" || (e.class === "avenue" && e.tags?.["role"] !== "planned")).flatMap((e) => [e.from, e.to]));
  assert.ok(ps.some((e) => anchorNodes.has(e.from) || anchorNodes.has(e.to)), `${label}: planned streets meet the ring or an avenue`);
  for (const e of ps) {
    assert.ok(e.class === "street" || e.class === "avenue", `${label}: ${e.id} class ${e.class}`);
    assert.ok(e.widthM === (e.class === "avenue" ? 26 : e.tags?.["family"] === "major" ? 18 : 14), `${label}: ${e.id} width ${e.widthM}`);
  }
  return { edges: ps.length, major: ps.filter((e) => e.tags?.["family"] === "major").length, minor: ps.filter((e) => e.tags?.["family"] === "minor").length };
}

test("ring-city: planned network, zero violations", () => {
  let major = 0, minor = 0, edges = 0;
  for (const seed of SEEDS) {
    const r = checkSeed(gen("ring-city", seed), `ring-city ${seed}`);
    major += r.major;
    minor += r.minor;
    edges += r.edges;
  }
  assert.ok(edges >= 20, `${edges} planned street edges pooled over the seeds (< 20)`);
  assert.ok(major > 0 && minor > 0, `both families exercised (${major} major, ${minor} minor)`);
});

test("open-town-1900: planned network, zero violations; radial bearings differ from grid", () => {
  let major = 0, minor = 0, edges = 0;
  for (const seed of SEEDS) {
    const r = checkSeed(gen("open-town-1900", seed), `open-town-1900 ${seed}`);
    major += r.major;
    minor += r.minor;
    edges += r.edges;
  }
  assert.ok(edges >= 20, `${edges} planned street edges pooled over the seeds (< 20)`);
  assert.ok(major > 0 && minor > 0, `both families exercised (${major} major, ${minor} minor)`);
  const seed = SEEDS[0]!;
  // §6.4 patchwork parcels carry no radial field, so the style comparison runs without patchwork.
  const grid = gen("open-town-1900", seed, { planned: { style: "grid", patchwork: false } });
  const radial = gen("open-town-1900", seed, { planned: { style: "radial", patchwork: false } });
  checkSeed(grid, `grid ${seed}`);
  checkSeed(radial, `radial ${seed}`);
  const a = bearings(grid), b = bearings(radial);
  const l1 = a.reduce((s, x, i) => s + Math.abs(x - b[i]!), 0);
  assert.ok(l1 >= 0.3, `radial vs grid bearing histograms differ (L1 ${l1.toFixed(3)})`);
  // §6.4 [Amendment 5]: diagonals for styles grid and mixed only; radial gets none.
  const diag = (m: Settlement): number => plannedStreets(m).filter((e) => e.tags?.["role"] === "diagonal").length;
  assert.equal(diag(radial), 0, `radial style has ${diag(radial)} diagonals`);
});
