// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 FR-40 / build Step 8: property test of the building derivation over 5 000 random lots.
import { test } from "node:test";
import assert from "node:assert/strict";
import { streamFor } from "@burgwright/core";
import { isCCW, isQuantized, isSimplePolygon, polygonArea, polygonsOverlap, qVec } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { lcg } from "./testrng.ts";
import { deriveFootprints, insideLot, MIN_FOOTPRINT_M2 } from "../src/derive/rules.ts";

const USES = ["residential", "commercial", "agricultural", "religious", "civic", "open", "yard"];

/** A random lot: a quadrilateral or pentagon with a front edge along y = 0, skewed sides, rotated. */
function randomLot(rnd: () => number): { area: Polygon; frontage: Vec[]; use: string } {
  const farm = rnd() < 0.3;
  const w = farm ? 20 + rnd() * 25 : 5 + rnd() * 20;
  const d = farm ? 50 + rnd() * 80 : 15 + rnd() * 45;
  const skewL = (rnd() - 0.5) * 0.4 * d;
  const skewR = (rnd() - 0.5) * 0.4 * d;
  const pts: Vec[] = [[0, 0], [w, 0], [w + skewR, d * (0.8 + rnd() * 0.4)]];
  if (rnd() < 0.4) pts.push([w / 2 + (rnd() - 0.5) * w * 0.4, d * (1 + rnd() * 0.3)]);
  pts.push([skewL, d * (0.8 + rnd() * 0.4)]);
  const ang = rnd() * Math.PI * 2;
  const c = Math.cos(ang), s = Math.sin(ang); // test-only trig
  const ox = (rnd() - 0.5) * 2000, oy = (rnd() - 0.5) * 2000;
  const tr = (p: Vec): Vec => qVec([ox + p[0] * c - p[1] * s, oy + p[0] * s + p[1] * c]);
  let ring = pts.map(tr);
  if (!isCCW(ring)) ring = ring.reverse();
  const use = farm ? "agricultural" : USES[Math.floor(rnd() * USES.length)]!;
  return { area: { outer: ring }, frontage: [tr([-5, -4]), tr([w + 5, -4])], use };
}

test("derived footprints: inside the lot, non-overlapping, ≥ 12 m², quantized, deterministic (5 000 random lots)", () => {
  const rnd = lcg(2026);
  const seen: Record<string, number> = {};
  let lots = 0;
  let narrow = 0;
  for (let i = 0; i < 5000; i++) {
    const lot = randomLot(rnd);
    if (!isSimplePolygon(lot.area)) continue;
    lots++;
    const input = { area: lot.area, use: lot.use, density: 0.5, frontage: lot.frontage };
    const fs = deriveFootprints(input, streamFor("seed", "buildings", `l${i}`));
    assert.deepEqual(deriveFootprints(input, streamFor("seed", "buildings", `l${i}`)), fs, "deterministic");
    if (lot.use === "open" || lot.use === "yard") assert.equal(fs.length, 0);
    for (const f of fs) {
      seen[f.use] = (seen[f.use] ?? 0) + 1;
      assert.ok(isSimplePolygon(f.footprint) && isCCW(f.footprint.outer));
      assert.ok(polygonArea(f.footprint) >= MIN_FOOTPRINT_M2 - 1e-9);
      assert.ok(f.footprint.outer.every((v) => isQuantized(v[0]) && isQuantized(v[1])));
      assert.ok(insideLot(f.footprint.outer, lot.area), `lot ${i}: footprint inside`);
    }
    for (let a = 0; a < fs.length; a++) for (let b = a + 1; b < fs.length; b++) assert.ok(!polygonsOverlap(fs[a]!.footprint, fs[b]!.footprint), `lot ${i}: overlap`);
    if (fs.length >= 1 && lot.use === "residential" && fs[0]!.footprint.outer.length >= 4) narrow++;
  }
  assert.ok(lots > 4500);
  assert.ok((seen["agricultural"] ?? 0) > 500 && (seen["residential"] ?? 0) > 500 && (seen["outbuilding"] ?? 0) > 50, JSON.stringify(seen));
  assert.ok(narrow > 100);
});
