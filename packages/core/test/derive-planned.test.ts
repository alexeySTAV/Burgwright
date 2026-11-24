// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 8: perimeter and villa building derivation (§6.6) on synthetic lots; C6 properties hold,
// and lots without a form are unchanged.
import { test } from "node:test";
import assert from "node:assert/strict";
import { streamFor } from "@burgwright/core";
import { isCCW, isQuantized, isSimplePolygon, polygonArea, polygonsOverlap } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { lcg } from "./testrng.ts";
import { deriveFootprints, insideLot, MIN_FOOTPRINT_M2 } from "../src/derive/rules.ts";
import type { DeriveInput } from "../src/derive/rules.ts";

const lotOf = (w: number, d: number, skew = 0): Polygon => ({ outer: [[0, 0], [w, 0], [w + skew, d], [0, d]] });
const front = (w: number): Vec[] => [[-5, -3], [w + 5, -3]];

function check(input: DeriveInput, id: string) {
  const fs = deriveFootprints(input, streamFor("s", "buildings", id));
  assert.deepEqual(deriveFootprints(input, streamFor("s", "buildings", id)), fs, "deterministic");
  for (const f of fs) {
    assert.ok(isSimplePolygon(f.footprint) && isCCW(f.footprint.outer));
    assert.ok(polygonArea(f.footprint) >= MIN_FOOTPRINT_M2 - 1e-9);
    assert.ok(f.footprint.outer.every((v) => isQuantized(v[0]) && isQuantized(v[1])));
    assert.ok(insideLot(f.footprint.outer, input.area), `${id}: inside`);
  }
  for (let a = 0; a < fs.length; a++) for (let b = a + 1; b < fs.length; b++) assert.ok(!polygonsOverlap(fs[a]!.footprint, fs[b]!.footprint), `${id}: overlap`);
  return fs;
}

test("perimeter: narrow lot is one full-width range, wide lot gets a wing, storeys from the lot", () => {
  let wings = 0, narrowOne = 0;
  for (let i = 0; i < 200; i++) {
    const rnd = lcg(i + 1);
    const wn = 12 + rnd() * 3.9, ww = 16 + rnd() * 6, d = 16 + rnd() * 10;
    const n = check({ area: lotOf(wn, d), use: "residential", density: 0.8, frontage: front(wn), form: "perimeter", storeys: 5 }, `n${i}`);
    if (n.length === 1) narrowOne++;
    assert.ok(n.every((f) => f.storeys >= 1));
    assert.equal(n[0]!.storeys, 5);
    const w = check({ area: lotOf(ww, d), use: "residential", density: 0.8, frontage: front(ww), form: "perimeter", storeys: 5 }, `w${i}`);
    if (w.length === 2) wings++;
  }
  assert.ok(narrowOne === 200, `narrow: ${narrowOne}`);
  assert.ok(wings > 150, `wings: ${wings}`);
});

test("perimeter: corner lot gets an L along both frontages", () => {
  let ls = 0;
  for (let i = 0; i < 100; i++) {
    const area = lotOf(18, 24);
    const fs = check({ area, use: "residential", density: 0.8, frontage: front(18), form: "perimeter", storeys: 5, sideFrontage: [[0, -5], [0, 30]] }, `c${i}`);
    if (fs.length === 2) {
      assert.ok(Math.min(...fs[1]!.footprint.outer.map((v) => v[0])) <= 0.31, "wing hugs the side street");
      ls++;
    }
  }
  assert.ok(ls > 90, `L shapes: ${ls}`);
});

test("villa: 120–300 m², set back 5–10 m, 2–3 storeys, coach house sometimes", () => {
  let coach = 0;
  for (let i = 0; i < 200; i++) {
    const rnd = lcg(i + 7);
    const w = 24 + rnd() * 16, d = 30 + rnd() * 20;
    const fs = check({ area: lotOf(w, d), use: "residential", density: 0.3, frontage: front(w), form: "villa" }, `v${i}`);
    const house = fs[0]!;
    assert.ok(house.storeys >= 2 && house.storeys <= 3);
    const a = polygonArea(house.footprint);
    assert.ok(a >= 120 * 0.85 ** 2 && a <= 300 + 1, `area ${a}`);
    assert.ok(Math.min(...house.footprint.outer.map((v) => v[1])) >= 5 - 0.2);
    if (fs.length === 2) coach++;
  }
  assert.ok(coach > 40 && coach < 160, `coach: ${coach}`);
});

test("lots without a form are unchanged by the planned cases", () => {
  const input = { area: lotOf(10, 30), use: "residential", density: 0.5, frontage: front(10) };
  assert.deepEqual(deriveFootprints(input, streamFor("s", "buildings", "x")), deriveFootprints({ ...input, form: "other" }, streamFor("s", "buildings", "x")));
});
