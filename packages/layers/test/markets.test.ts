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
import { SEEDS, gen } from "./sweep.ts";
import { MARKET_SPACING } from "../src/tuning.ts";
import { westernEuropean } from "../src/culture/western-european.ts";

const names = new Map(westernEuropean.marketGoods.map((g) => [g.goods, g.name]));

function markets(m: Settlement) {
  return Object.values(m.landmarks).filter((l) => l.type === "market");
}

for (const [preset, want] of [["city", 4], ["town", 1]] as const) {
  test(`${preset} × ${SEEDS.length}: ${want} market(s), typed, spaced, merged lots`, () => {
    let fish = 0;
    for (const seed of SEEDS) {
      const m = gen(preset, seed);
      const ms = markets(m);
      assert.equal(ms.length, want, `${preset} ${seed}: markets ${ms.length}`);
      const typed = ms.filter((l) => l.tags?.["goods"] !== undefined);
      assert.equal(typed.length, want - 1, `${preset} ${seed}: typed`);
      for (const l of typed) {
        const goods = l.tags!["goods"]!;
        assert.equal(l.name, names.get(goods), `${preset} ${seed}: name`);
        const lot = m.lots[l.lot ?? ""]!;
        assert.equal(lot.use, "open", `${preset} ${seed}: lot use`);
        const a = polygonArea(lot.area);
        assert.ok(a >= 600 && a <= 1500, `${preset} ${seed}: area ${a.toFixed(0)}`);
        if (goods === "fish") fish++;
      }
      for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
        const d = Math.hypot(ms[i]!.at[0] - ms[j]!.at[0], ms[i]!.at[1] - ms[j]!.at[1]);
        assert.ok(d >= MARKET_SPACING - 1, `${preset} ${seed}: spacing ${d.toFixed(0)}`);
      }
    }
    if (preset === "city") assert.equal(fish, SEEDS.length, "city: a fish market in every seed");
    else assert.equal(fish, 0);
  });
}
