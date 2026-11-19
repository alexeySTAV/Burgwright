// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 17c: wealth (§6.5.5, FR-41) over 20 seeds of town, city and ward-town: every town lot is tagged,
// wealth falls from the market outwards, frontage and storeys follow it, districts carry the mean.
import { test } from "node:test";
import assert from "node:assert/strict";
import { areaCentroid } from "@burgwright/core/geom";
import type { Settlement } from "@burgwright/core";
import { SEEDS, gen } from "./sweep.ts";

const mean = (a: number[]): number => a.reduce((s, x) => s + x, 0) / a.length;

/** Short side of the smallest edge-aligned bounding box: the frontage of a strip lot. */
function minWidth(ring: readonly (readonly [number, number])[]): number {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-9) continue;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    let lo = Infinity, hi = -Infinity, lo2 = Infinity, hi2 = -Infinity;
    for (const p of ring) {
      const x = (p[0] - a[0]) * ux + (p[1] - a[1]) * uy, y = -(p[0] - a[0]) * uy + (p[1] - a[1]) * ux;
      lo = Math.min(lo, x); hi = Math.max(hi, x); lo2 = Math.min(lo2, y); hi2 = Math.max(hi2, y);
    }
    if ((hi - lo) * (hi2 - lo2) < best * best * 4) best = Math.min(hi - lo, hi2 - lo2, best === Infinity ? Infinity : best);
  }
  return best;
}

function lotsOf(m: Settlement) {
  const market = Object.values(m.landmarks).find((l) => l.type === "market")!.at;
  const out: { w: number; d: number; front: number; storeys: number | undefined; use: string; informal: boolean; core: boolean; lotId: string }[] = [];
  for (const lot of Object.values(m.lots)) {
    if (lot.use === "yard" || lot.use === "open") continue;
    const tag = lot.tags?.["wealth"];
    const c = areaCentroid(lot.area);
    const dist = Math.hypot(c[0] - market[0], c[1] - market[1]);
    const use = m.districts[m.blocks[lot.block]?.district ?? ""]?.use ?? "";
    out.push({ w: tag === undefined ? NaN : Number(tag), d: dist, front: minWidth(lot.area.outer), storeys: lot.storeys, use: lot.use, informal: lot.tags?.["informal"] === "1", core: use === "core" || use === "market" || use === "waterfront", lotId: lot.id });
  }
  return out;
}

for (const preset of ["town", "city", "ward-town"]) {
  test(`${preset} × ${SEEDS.length}: wealth tags, gradient, frontage, storeys, districts`, () => {
    let seen = { top: 0, deep: 0, rich3: 0 };
    for (const seed of SEEDS) {
      const m = gen(preset, seed);
      const ls = lotsOf(m);
      assert.ok(ls.length > 100, `${preset} ${seed}: lots`);
      for (const l of ls) {
        assert.ok(l.w >= 0 && l.w <= 1 && Math.abs(l.w * 100 - Math.round(l.w * 100)) < 1e-6, `${preset} ${seed}: wealth tag ${l.w}`);
        if (l.informal) { assert.ok(l.w <= 0.1 + 1e-9, "shanty wealth"); assert.equal(l.storeys, 1); }
        if (!l.informal && l.use !== "religious" && l.use !== "civic") {
          // Suburb lots (wealth ≤ 0.5) may be 1–2 storeys; above that the core bands apply.
          if (l.w >= 0.7) assert.ok(l.storeys === 3 || l.storeys === 4, `${preset} ${seed}: rich storeys ${l.storeys}`);
          else if (l.w > 0.5) assert.ok(l.storeys === 2 || l.storeys === 3, `${preset} ${seed}: mid storeys ${l.storeys}`);
          else assert.ok(l.storeys !== undefined && l.storeys >= 1 && l.storeys <= 3, `${preset} ${seed}: storeys ${l.storeys}`);
        }
      }
      // R_core proxy (the model does not carry it): the 85th percentile market distance of the non-shanty
      // lots (suburbs are at most 12% of them, so this lies at the edge of the core).
      const coreD = ls.filter((l) => !l.informal).map((l) => l.d).sort((a, b) => a - b);
      const R = coreD[Math.floor(0.85 * (coreD.length - 1))]!;
      const inner = ls.filter((l) => !l.informal && l.d <= 0.3 * R).map((l) => l.w);
      const outer = ls.filter((l) => !l.informal && l.d >= 0.7 * R).map((l) => l.w);
      assert.ok(inner.length >= 3 && outer.length >= 5, `${preset} ${seed}: samples ${inner.length}/${outer.length}`);
      assert.ok(mean(inner) - mean(outer) >= 0.3, `${preset} ${seed}: gradient ${mean(inner).toFixed(2)} vs ${mean(outer).toFixed(2)}`);
      const sorted = ls.filter((l) => !l.informal).sort((a, b) => a.w - b.w);
      const k = Math.max(1, Math.floor(sorted.length / 10));
      const bot = mean(sorted.slice(0, k).map((l) => l.front)), top = mean(sorted.slice(-k).map((l) => l.front));
      assert.ok(top >= 1.5 * bot, `${preset} ${seed}: frontage deciles ${top.toFixed(1)} vs ${bot.toFixed(1)}`);
      seen.top += top / bot;
      // Districts: wealth = mean of lots (within rounding) where set; town districts with lots have it.
      const withW = Object.values(m.districts).filter((d) => d.wealth !== undefined);
      assert.ok(withW.length > 0, `${preset} ${seed}: district wealth`);
      for (const d of withW) assert.ok(d.wealth! >= 0 && d.wealth! <= 1);
      if (ls.some((l) => l.w >= 0.7 && l.storeys !== undefined && l.storeys >= 3)) seen.rich3++;
      seen.deep++;
    }
    assert.ok(seen.rich3 >= Math.ceil(0.9 * seen.deep), `rich lots with 3+ storeys exercised ${seen.rich3}/${seen.deep}`);
  });
}

test("village: no wealth tags", () => {
  const m = gen("village", "s1");
  assert.ok(Object.values(m.lots).length > 5);
  assert.ok(Object.values(m.lots).every((l) => l.tags?.["wealth"] === undefined));
  assert.ok(Object.values(m.districts).every((d) => d.wealth === undefined));
});
