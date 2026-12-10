// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 17e: secondary markets (§6.5.4, FR-35, §13 Markets): the city (P 40 000) has 4 markets including a
// `fish` market, a town (P 4 000) has 1; each secondary market is an `open` lot of 600–1 500 m² with a
// `goods`-tagged landmark named from the profile, and markets lie at least 250 m apart.
import { test } from "node:test";
import assert from "node:assert/strict";
import { polygonArea } from "@burgwright/core/geom";
import type { Settlement } from "@burgwright/core";
import { streamFor } from "@burgwright/core";
import type { Vec } from "@burgwright/core/geom";
import type { Site } from "../src/shared/site.ts";
import { chooseMarket } from "../src/strategies/organic-streets.ts";
import { SEEDS, gen } from "./sweep.ts";
import { MARKET_SPACING_MIN, MARKET_REACH_M, extraMarkets } from "../src/tuning.ts";
import { marketTarget } from "../src/shared/landfirst/sites.ts";
import { westernEuropean } from "../src/culture/western-european.ts";

const names = new Map(westernEuropean.marketGoods.map((g) => [g.goods, g.name]));

function markets(m: Settlement) {
  return Object.values(m.landmarks).filter((l) => l.type === "market");
}

for (const [preset, want] of [["city", 6], ["town", 1]] as const) {
  test(`${preset} × ${SEEDS.length}: ${want} market(s), typed, spaced, merged lots`, () => {
    let fish = 0, far = 0, total = 0;
    const areas: number[] = [];
    for (const seed of SEEDS) {
      const m = gen(preset, seed);
      const ms = markets(m);
      assert.equal(ms.filter((l) => l.tags?.["attractor"] === "market-main").length, 1, `${preset} ${seed}: one market-main`);
      assert.equal(ms.length, want, `${preset} ${seed}: markets ${ms.length}`);
      // Step 32a (Amendment 27): the main plaza is within 10% of clamp(0.9 P, 1 500, 12 000) m2.
      const mainM = ms.find((l) => l.tags?.["attractor"] === "market-main")!;
      const P = (m.layers.find((l) => l.id === "town")!.params as { population: number }).population;
      const law = Math.min(12000, Math.max(1500, 0.9 * P)), pa = polygonArea(m.lots[mainM.lot ?? ""]!.area);
      console.log(`${preset} ${seed}: plaza ${pa.toFixed(0)} m2, law ${law.toFixed(0)}`);
      assert.ok(Math.abs(pa / law - 1) <= 0.1, `${preset} ${seed}: plaza ${pa.toFixed(0)} vs law ${law.toFixed(0)}`);
      const typed = ms.filter((l) => l.tags?.["goods"] !== undefined);
      assert.equal(typed.length, want - 1, `${preset} ${seed}: typed`);
      for (const l of typed) {
        const goods = l.tags!["goods"]!;
        assert.equal(l.name, names.get(goods), `${preset} ${seed}: name`);
        const lot = m.lots[l.lot ?? ""]!;
        assert.equal(lot.use, "open", `${preset} ${seed}: lot use`);
        assert.equal(l.tags?.["attractor"], "market-secondary", `${preset} ${seed}: attractor tag`);
        const a = polygonArea(lot.area);
        assert.ok(a >= 600 && a <= 3000, `${preset} ${seed}: area ${a.toFixed(0)}`);
        if (goods === "fish") fish++;
        const dm = Math.hypot(l.at[0] - mainM.at[0], l.at[1] - mainM.at[1]);
        assert.ok(dm >= MARKET_SPACING_MIN - 1, `${preset} ${seed}: ${goods} ${dm.toFixed(0)} m from the main market`);
        total++;
        areas.push(a);
        console.log(`${preset} ${seed}: ${goods} market ${a.toFixed(0)} m2`);
        if (dm > MARKET_REACH_M) far++;
      }
      for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
        const d = Math.hypot(ms[i]!.at[0] - ms[j]!.at[0], ms[i]!.at[1] - ms[j]!.at[1]);
        assert.ok(d >= MARKET_SPACING_MIN - 1, `${preset} ${seed}: spacing ${d.toFixed(0)}`);
      }
    }
    // FR-35: pooled median ~1 500 m2 (Step 32c1).
    if (areas.length >= 8) {
      const sorted = [...areas].sort((x, y) => x - y), med = sorted[Math.floor(sorted.length / 2)]!;
      console.log(`${preset}: ${areas.length} secondary markets, median ${med.toFixed(0)} m2`);
      assert.ok(med >= 1300 && med <= 1700, `${preset}: pooled median ${med.toFixed(0)}`);
    }
    // Aim: within MARKET_REACH_M of the main market where a site allows; most secondary markets of the city are.
    if (preset === "city") assert.ok(far <= total / 2, `city: ${far} of ${total} secondary markets beyond ${MARKET_REACH_M} m`);
    if (preset === "city") assert.equal(fish, SEEDS.length, "city: a fish market in every seed");
    else assert.equal(fish, 0);
  });
}

// [Amendment 11] A port whose only dry band (30–180 m from the shore for clear 0) is narrower than the
// first-pass step finds no market on the coarse grid; the finer second pass finds one.
test("chooseMarket: second finer pass finds a band narrower than the first-pass step", () => {
  const side = 6000; // first-pass step 100 m
  const centre: Vec = [0, 0];
  const rng = streamFor("market-test", "a");
  // Dry band: only x in (410, 440) m (wd 60) qualifies; the first-pass grid (x = multiples of 100) misses it.
  const thin = { side, centre, slope: () => 0, waterDist: (p: Vec) => (p[0] > 410 && p[0] < 440 ? 60 : 1000) } as unknown as Site;
  assert.equal(scanFirst(thin), null, "no first-pass grid point lies in the 30 m band");
  const m = chooseMarket(thin, [[3000, 0]], true, 0, rng);
  assert.ok(m !== null && m[0] > 410 && m[0] < 440, `market ${JSON.stringify(m)}`);
});

function scanFirst(site: Site): Vec | null {
  const step = site.side / 60;
  for (let dy = -21; dy <= 21; dy++) for (let dx = -21; dx <= 21; dx++) {
    const p: Vec = [site.centre[0] + dx * step, site.centre[1] + dy * step];
    if (site.waterDist(p, 400) < 1000) return p;
  }
  return null;
}

test("extraMarkets: clamp(floor((P - 3 000) / 2 000), 0, 5)", () => {
  for (const [P, n] of [[500, 0], [3000, 0], [4999, 0], [5000, 1], [8000, 2], [13000, 5], [40000, 5]] as const) assert.equal(extraMarkets(P), n, `P ${P}`);
});

// Step 32c1 (FR-35): the target-area draw spans 600-3 000 m2 with median ~1 500, per market id.
test("marketTarget: 600-3 000 m2, median 1 500", () => {
  const v: number[] = [];
  for (let i = 0; i < 400; i++) v.push(marketTarget(`s${i}`, "town", i % 5));
  v.sort((a, b) => a - b);
  assert.ok(v[0]! >= 600 && v[v.length - 1]! <= 3000);
  const med = v[v.length >> 1]!;
  assert.ok(med >= 1400 && med <= 1600, `median ${med.toFixed(0)}`);
});
