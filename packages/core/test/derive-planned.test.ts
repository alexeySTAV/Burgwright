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

test("perimeter: front range on the full width; wing, rear range and garden court by year and wealth (§6.6)", () => {
  const span = (f: { footprint: Polygon }, k: 0 | 1): [number, number] => { const v = f.footprint.outer.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; };
  let wings = 0, rears = 0, gardens = 0, pre1850Out = 0, pre1850None = 0;
  for (let i = 0; i < 200; i++) {
    const rnd = lcg(i + 1);
    const w = 14 + rnd() * 8, d = 20 + rnd() * 8, dd = 36 + rnd() * 8;
    const base = { use: "residential", density: 0.8, frontage: front(w), form: "perimeter", storeys: 5 } as const;
    // year >= 1850, wealth < 0.7: front range + side wing; deep lots also a rear range.
    const a = check({ ...base, area: lotOf(w, d), year: 1900, wealth: 0.4 }, `a${i}`);
    assert.equal(a[0]!.storeys, 5);
    assert.ok(span(a[0]!, 0)[1] - span(a[0]!, 0)[0] >= w - 0.7, "front range spans the lot width");
    assert.ok(span(a[0]!, 1)[1] - span(a[0]!, 1)[0] >= 11.5 && span(a[0]!, 1)[1] <= 16.1, "front depth 12–16");
    if (a.length === 2) wings++;
    const deep = check({ ...base, area: lotOf(w, dd), year: 1900, wealth: 0.4 }, `r${i}`);
    if (deep.length === 3) {
      rears++;
      const gap = Math.max(...deep.map((x) => span(x, 1)[0])) - span(deep[0]!, 1)[1];
      assert.ok(gap >= 5.3 - 1e-6, `court depth ${gap}`);
    }
    // wealth >= 0.7: one wing to 70% of the rest, no rear range.
    const g = check({ ...base, area: lotOf(w, dd), year: 1900, wealth: 0.85 }, `g${i}`);
    assert.ok(g.length <= 2);
    if (g.length === 2) gardens++;
    // before 1850: no wing; rear outbuilding in about half.
    const p = check({ ...base, area: lotOf(w, d), year: 1750, wealth: 0.4 }, `p${i}`);
    assert.ok(p.length <= 2);
    if (p.length === 2) { pre1850Out++; assert.equal(p[1]!.use, "outbuilding"); } else pre1850None++;
  }
  assert.ok(wings > 150, `wings: ${wings}`);
  assert.ok(rears > 100, `rear ranges: ${rears}`);
  assert.ok(gardens > 150, `garden-court wings: ${gardens}`);
  assert.ok(pre1850Out > 60 && pre1850None > 60, `pre-1850 outbuildings ${pre1850Out}/${pre1850None}`);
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
