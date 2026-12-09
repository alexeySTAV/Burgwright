// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { planSettlement } from "@burgwright/layers";
import { frameSide, sizePlan } from "../src/size/model.ts";
import { HOUSEHOLD_SIZE } from "../src/tuning.ts";

test("size model targets and frame sizing for P ∈ {10, 100, 800, 5 000, 40 000, 150 000}", () => {
  const rows: string[] = [];
  for (const P of [10, 100, 800, 5_000, 40_000, 150_000]) {
    const form = P < 800 ? "village" : "town";
    const s = sizePlan(P, form);
    const perHh = P / s.households;
    assert.ok(perHh >= 4 && perHh <= 6, `household size ${perHh}`);
    const density = P / (s.builtAreaM2 / 10_000);
    if (form === "village") {
      assert.ok(s.farm >= s.residential, "most village households farm");
      assert.ok(density >= 10 && density <= 40, `village density ${density.toFixed(1)} p/ha`);
    } else {
      const hhPerLot = s.households / s.residential;
      assert.ok(hhPerLot >= 1 && hhPerLot <= 2, `households per lot ${hhPerLot}`);
      assert.ok(s.nonResidential / s.total > 0.03 && s.nonResidential / s.total < 0.05, "non-residential ≈ 4% (civic, religious, open)");
      assert.ok(density >= 150 && density <= 300, `town density ${density.toFixed(1)} p/ha`);
    }
    assert.equal(s.target, s.residential + s.farm + s.shanty);
    const side = frameSide(s.builtDiameterM);
    assert.ok(side >= 600 && side <= 24_000 && side % 100 === 0);
    assert.ok(side >= s.builtDiameterM * 2, "the frame holds the built area with margin");
    rows.push(`${P}: target ${s.target}, total ${s.total}, D ${Math.round(s.builtDiameterM)} m, frame ${side} m`);
  }
  assert.equal(HOUSEHOLD_SIZE.town, 4.5);
  assert.equal(frameSide(sizePlan(150_000, "town").builtDiameterM) <= 24_000, true);
  void rows;
});

test("planSettlement: auto picks village/streets, sizes the frame, routes params; refuses bad input", () => {
  const v = planSettlement({ seed: "a", population: 300, farms: true });
  assert.ok(v.ok);
  if (v.ok) {
    assert.equal(v.input.preset, "village");
    assert.deepEqual(Object.keys(v.input.params!).sort(), ["base", "village"]);
    assert.ok(v.notes.some((n) => n.startsWith("farms")));
    assert.equal(v.input.frame!.maxX - v.input.frame!.minX, frameSide(sizePlan(300, "village").builtDiameterM));
  }
  const t = planSettlement({ seed: "a", population: 4000, walls: "wall", water: { rivers: [{ id: "r1", enter: 1 }] } });
  assert.ok(t.ok && t.input.preset === "town" && (t.input.params!["town"] as { walls: string }).walls === "wall");
  const bad = planSettlement({ seed: "a", population: 0 });
  assert.ok(!bad.ok && bad.refusals.some((r) => r.param === "population"));
  const big = planSettlement({ seed: "a", population: 150_001 });
  assert.ok(!big.ok && /M3/.test(big.refusals[0]!.message));
  const port = planSettlement({ seed: "a", population: 4000, port: true });
  assert.ok(!port.ok && port.refusals[0]!.param === "port");
  const wards = planSettlement({ seed: "a", population: 5000, strategy: "wards" as never });
  assert.ok(!wards.ok && wards.refusals[0]!.param === "strategy");
  const ws = planSettlement({ seed: "a", population: 500, water: { rivers: [{ id: "r1", enter: 0, exit: { joins: "x" } }] } });
  assert.ok(!ws.ok && ws.refusals[0]!.param === "water.rivers[0].exit.joins");
  const unk = planSettlement({ seed: "a", population: 500, colour: 1 } as never);
  assert.ok(!unk.ok && unk.refusals[0]!.param === "colour");
});
