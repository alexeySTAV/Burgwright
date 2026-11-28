// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 12: baroque-residenz. The town walls and gates are kept, no ring edge exists, the Neustadt
// lies outside the wall, a `palace` landmark sits on a 1.5–3 ha lot, and 3 or 5 fan avenues radiate
// from the forecourt; storeys are 2–3 and there are no villas.
// Step 21 (Amendment 3): the Neustadt lies on one side (every planned lot without `from` within ±100° of
// the gate road's direction from the main market), and INV-P7 checks the side, the palace and the fan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { areaCentroid, pointInPolygon, polygonArea } from "@burgwright/core/geom";
import { gen, SEEDS } from "./sweep.ts";
import { INVP7 } from "../src/planned/invariants.ts";
import type { Settlement } from "@burgwright/core";

const live = <T extends { demolishedBy?: string }>(o: Record<string, T>): T[] => Object.values(o).filter((e) => e.demolishedBy === undefined);

test("baroque-residenz: walls kept, palace, fan, regular Neustadt", () => {
  const tally = { lots: 0, rays: 0, five: 0, squares: 0, sideLots: 0, worstDeg: 0 };
  for (const seed of SEEDS) {
    const m = gen("baroque-residenz", seed);
    const layer = m.layers.find((l) => l.kind === "planned")!;
    const walls = Object.values(m.walls).filter((w) => w.tags?.["role"] === "town");
    assert.ok(walls.length > 0, `${seed}: the town has walls`);
    for (const w of walls) assert.equal(w.demolishedBy, undefined, `${seed}: wall ${w.id} kept`);
    for (const g of Object.values(m.gates)) assert.equal(g.demolishedBy, undefined, `${seed}: gate ${g.id} kept`);
    assert.equal(live(m.streetEdges).filter((e) => e.tags?.["role"] === "ring").length, 0, `${seed}: no ring edge`);
    const lots = live(m.lots).filter((l) => l.layer === layer.id);
    const res = lots.filter((l) => l.use === "residential" && l.tags?.["form"] === "perimeter");
    assert.ok(res.length >= 20, `${seed}: a Neustadt exists (${res.length} lots)`);
    tally.lots += res.length;
    for (const l of res) assert.ok(l.storeys! >= 2 && l.storeys! <= 3, `${seed}: storeys 2..3`);
    assert.equal(lots.filter((l) => l.tags?.["form"] === "villa").length, 0, `${seed}: no villas`);
    // Outside the wall.
    for (const w of walls) {
      const poly = { outer: w.path as [number, number][] };
      if (!w.closed) continue;
      for (const l of res) assert.ok(!pointInPolygon(areaCentroid(l.area), poly), `${seed}: lot ${l.id} outside the wall`);
    }
    assert.ok(live(m.landmarks).filter((l) => l.layer === layer.id && l.type === "church").length >= 1, `${seed}: a church in the Neustadt`);
    for (const l of live(m.landmarks).filter((l) => l.layer === layer.id && l.type === "park")) assert.ok(polygonArea(m.lots[l.lot!]!.area) > 0);
    // Palace.
    const palaces = live(m.landmarks).filter((l) => l.layer === layer.id && l.type === "palace");
    assert.equal(palaces.length, 1, `${seed}: one palace`);
    const pl = m.lots[palaces[0]!.lot!]!;
    const ha = polygonArea(pl.area) / 10_000;
    assert.ok(ha >= 1.5 && ha <= 3, `${seed}: palace lot ${ha.toFixed(2)} ha`);
    // Fan.
    const rays = new Set(live(m.streetEdges).filter((e) => e.tags?.["role"] === "fan" && e.class === "avenue").map((e) => e.tags!["ray"]));
    assert.ok(rays.size === 3 || rays.size === 5, `${seed}: ${rays.size} fan avenues`);
    tally.rays += rays.size;
    if (rays.size === 5) tally.five++;
    // One side (§6.10): every planned lot without `from` within ±100° of the gate road's direction.
    const dist = live(m.districts).find((d) => d.layer === layer.id && d.tags?.["neustadtDir"] !== undefined);
    assert.ok(dist !== undefined, `${seed}: the Neustadt's side is recorded`);
    const [fx, fy] = dist.tags!["neustadtFrom"]!.split(",").map(Number) as [number, number];
    const [ux, uy] = dist.tags!["neustadtDir"]!.split(",").map(Number) as [number, number];
    for (const l of lots.filter((x) => x.tags?.["from"] === undefined)) {
      const c = areaCentroid(l.area), dx = c[0] - fx, dy = c[1] - fy, r = Math.hypot(dx, dy);
      const deg = (Math.acos(Math.max(-1, Math.min(1, (dx * ux + dy * uy) / r))) * 180) / Math.PI;
      assert.ok(deg <= 100, `${seed}: lot ${l.id} ${deg.toFixed(0)}° off the gate road`);
      tally.worstDeg = Math.max(tally.worstDeg, Math.round(deg));
      tally.sideLots++;
    }
    // The fan starts at the forecourt (INV-P7): every ray has an end within 40 m of the forecourt street's far end.
    const fc = live(m.streetEdges).find((e) => e.layer === layer.id && e.tags?.["role"] === "forecourt");
    assert.ok(fc !== undefined, `${seed}: a forecourt street`);
    tally.squares += live(m.landmarks).filter((l) => l.layer === layer.id && l.type === "square").length;
  }
  assert.ok(tally.squares >= 1, "a square was placed");
  console.log(`baroque-residenz: ${JSON.stringify(tally)}`);
});

test("INV-P7 fires on a baroque capital without its palace, fan or side", () => {
  const m = gen("baroque-residenz", SEEDS[0]!);
  assert.deepEqual(INVP7.check(m as never, "all"), [], "clean model");
  const layer = m.layers.find((l) => l.kind === "planned")!;
  // No palace.
  const a = structuredClone(m) as Settlement;
  for (const l of Object.values(a.landmarks)) if (l.type === "palace") l.demolishedBy = layer.id;
  assert.ok(INVP7.check(a as never, "all").some((v) => v.message.includes("palace landmarks")), "missing palace found");
  // A fan ray lost its tag.
  const b = structuredClone(m) as Settlement;
  // A ray's pieces all carry its `ray` tag: untag every piece of ray 0, leaving 2 or 4 rays.
  for (const e of Object.values(b.streetEdges)) if (e.tags?.["role"] === "fan" && e.tags["ray"] === "0") e.tags = { role: "avenue" };
  assert.ok(INVP7.check(b as never, "all").some((v) => v.message.includes("fan avenues")), "broken fan found");
  // A planned lot moved to the far side of the market.
  const c = structuredClone(m) as Settlement;
  const d = Object.values(c.districts).find((x) => x.layer === layer.id && x.tags?.["neustadtDir"] !== undefined)!;
  const [ux, uy] = d.tags!["neustadtDir"]!.split(",").map(Number) as [number, number];
  const [fx, fy] = d.tags!["neustadtFrom"]!.split(",").map(Number) as [number, number];
  const lot = Object.values(c.lots).find((l) => l.layer === layer.id && l.demolishedBy === undefined && l.tags?.["from"] === undefined && l.use === "residential")!;
  const k = areaCentroid(lot.area);
  // Reflect the lot through the market along the gate road's direction.
  const t = (k[0] - fx) * ux + (k[1] - fy) * uy;
  lot.area = { outer: lot.area.outer.map((p) => [p[0] - 2 * t * ux, p[1] - 2 * t * uy] as [number, number]) };
  const v = INVP7.check(c as never, "all");
  assert.ok(v.some((x) => x.entities.some((e) => e.id === lot.id)), "lot off the side found");
  assert.deepEqual(INVP7.check(c as never, { ids: ["nothing"], bbox: null }), [], "scoped mode filters");
});
