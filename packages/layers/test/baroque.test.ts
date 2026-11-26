// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 12: baroque-residenz. The town walls and gates are kept, no ring edge exists, the Neustadt
// lies outside the wall, a `palace` landmark sits on a 1.5–3 ha lot, and 3 or 5 fan avenues radiate
// from the forecourt; storeys are 2–3 and there are no villas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { areaCentroid, pointInPolygon, polygonArea } from "@burgwright/core/geom";
import { gen, SEEDS } from "./sweep.ts";

const live = <T extends { demolishedBy?: string }>(o: Record<string, T>): T[] => Object.values(o).filter((e) => e.demolishedBy === undefined);

test("baroque-residenz: walls kept, palace, fan, regular Neustadt", () => {
  const tally = { lots: 0, rays: 0, five: 0, squares: 0 };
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
    tally.squares += live(m.landmarks).filter((l) => l.layer === layer.id && l.type === "square").length;
  }
  assert.ok(tally.squares >= 1, "a square was placed");
  console.log(`baroque-residenz: ${JSON.stringify(tally)}`);
});
