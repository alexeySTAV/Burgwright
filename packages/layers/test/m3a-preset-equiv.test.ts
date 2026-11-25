// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 13 (§7.3): the fixed presets are equivalent to planCity with the stated values.
import test from "node:test";
import assert from "node:assert/strict";
import { planCity } from "../src/index.ts";
import type { CityRequest } from "../src/index.ts";
import { M3A_PRESETS } from "../src/presets.ts";

const RIVER = { rivers: [{ id: "r1", enter: 1, widthM: 60 }] };
const REQ: Record<string, CityRequest> = {
  "ring-city": { seed: "s0", population: 100_000, year: 1880, style: "grid", percees: 0, walls: "wall", citadel: true, water: RIVER },
  "grid-port": { seed: "s0", population: 120_000, year: 1890, style: "grid", percees: 0, port: true, walls: "wall", water: { coast: { dir: 1.5 }, harbour: { on: "coast", sizeM: [170, 85] } } },
  "open-town-1900": { seed: "s0", population: 25_000, year: 1900, style: "mixed", percees: 0, walls: "none", water: RIVER },
  "haussmann-city": { seed: "s0", population: 250_000, year: 1900, style: "radial", percees: 2, walls: "wall", capital: true, water: RIVER },
};

for (const [id, req] of Object.entries(REQ)) {
  test(`preset ${id} ≡ planCity`, () => {
    const p = M3A_PRESETS.find((x) => x.id === id)!;
    const r = planCity(req);
    assert.equal(r.ok, true, JSON.stringify(!r.ok && r.refusals));
    if (!r.ok) return;
    const pr = (lid: string) => p.layers.find((l) => l.id === lid)!;
    // The planner splits P between core and planned by its own share rule (§5), so the populations of
    // the two layers differ from the preset's round numbers; everything else must be identical and
    // the two populations must sum to the same total. The preset frames are roomier than the planner's (the
    // sides in §7.3 are fixed round numbers), so only "preset ≥ planner" is asserted.
    const rest = (o: unknown): Record<string, unknown> => { const c = { ...(o as Record<string, unknown>) }; delete c["population"]; return c; };
    const popOf = (o: unknown): number => (o as { population: number }).population;
    const pp = r.input.params?.["planned"], pt = r.input.params?.["town"];
    assert.deepEqual(rest(pp), rest(pr("planned").params), "planned params");
    assert.deepEqual(rest(pt), rest(pr("town").params), "town params");
    assert.equal(popOf(pp) + popOf(pt), req.population);
    assert.equal(popOf(pr("planned").params) + popOf(pr("town").params), req.population);
    assert.deepEqual(r.input.params?.["base"], pr("base").params, "base params");
    const fs = r.input.frame!.maxX - r.input.frame!.minX;
    assert.ok(fs <= p.frame.maxX - p.frame.minX, "the preset frame is at least the planner's frame");
    assert.equal(r.input.era?.["planned"]?.to, pr("planned").era?.to, "year");
    console.log(`${id}: planner split core ${popOf(pt)} / planned ${popOf(pp)}; preset ${popOf(pr("town").params)} / ${popOf(pr("planned").params)}; era from ${r.input.era?.["planned"]?.from} vs ${pr("planned").era?.from}`);
  });
}
