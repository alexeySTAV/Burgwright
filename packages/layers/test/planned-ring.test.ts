// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 4: ring boulevard, gate junctions and avenues on ring-city and open-town-1900
// (§6.3, §6.2 step 4, INV-P1…P4). Every seed must generate with zero violations of any invariant.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Settlement } from "@burgwright/core";
import type { Vec } from "@burgwright/core/geom";
import { gen, SEEDS } from "./sweep.ts";
import { ringCoverage } from "../src/planned/invariants.ts";
import { grow } from "../src/geom2/buffer.ts";

const ring = (m: Settlement) => Object.values(m.streetEdges).filter((e) => e.tags?.["role"] === "ring" && e.tags["link"] === undefined && e.demolishedBy === undefined);
const ringEnds = (m: Settlement) => new Set(Object.values(m.streetEdges).filter((e) => e.tags?.["role"] === "ring" && e.demolishedBy === undefined).flatMap((e) => [e.from, e.to]));
const avenues = (m: Settlement) => Object.values(m.streetEdges).filter((e) => e.class === "avenue" && e.demolishedBy === undefined);

test("ring-city: ring, gate junctions, avenues", () => {
  let gatesSeen = 0, lotsGone = 0, wallsGone = 0;
  const standing: string[] = [];
  for (const seed of SEEDS) {
    const m = gen("ring-city", seed);
    const rs = ring(m);
    assert.ok(rs.length > 0, `${seed}: a ring exists`);
    assert.ok(rs.every((e) => e.class === "boulevard" && e.widthM === 40), `${seed}: ring class and width`);
    const walls = Object.values(m.walls).filter((w) => w.tags?.["role"] === "town");
    assert.ok(walls.length > 0, `${seed}: a town wall exists`);
    const cover = ringCoverage(Object.values(m.streetEdges).filter((e) => e.tags?.["role"] === "ring" && e.demolishedBy === undefined).map((e) => e.path as Vec[]), grow(Object.values(m.water).flatMap((x) => x.area), 30));
    for (const w of walls) {
      if (w.demolishedBy === "planned") { wallsGone++; continue; }
      const c = cover(w.path as Vec[], w.closed);
      assert.ok(w.demolishedBy === undefined && c !== null && c < 0.8, `${seed}: town wall ${w.id} neither demolished nor under-covered (cover ${c})`);
      assert.ok(Object.values(m.gates).filter((g) => g.wall === w.id).every((g) => g.demolishedBy === undefined), `${seed}: gates of standing wall ${w.id} stand`);
      standing.push(`${seed}:${w.id}@${Math.round(100 * c)}%`);
    }
    assert.ok(Object.values(m.walls).some((w) => w.tags?.["role"] === "citadel" && w.demolishedBy === undefined), `${seed}: citadel wall stays`);
    const ends = ringEnds(m);
    const gates = Object.values(m.gates).filter((g) => g.demolishedBy === "planned");
    assert.ok(gates.length > 0, `${seed}: gates demolished`);
    for (const g of gates) {
      gatesSeen++;
      const near = [...ends].filter((id) => Math.hypot(m.streetNodes[id]!.at[0] - g.at[0], m.streetNodes[id]!.at[1] - g.at[1]) <= 20);
      assert.ok(near.length > 0, `${seed}: gate ${g.id} has a ring junction`);
    }
    assert.ok(avenues(m).length > 0, `${seed}: an avenue exists`);
    assert.ok(avenues(m).every((e) => e.widthM === 26), `${seed}: avenue width`);
    lotsGone += Object.values(m.lots).filter((l) => l.demolishedBy === "planned").length;
    assert.ok(Object.values(m.landmarks).every((l) => l.demolishedBy === undefined && (l.lot === null || m.lots[l.lot]!.demolishedBy === undefined)), `${seed}: landmarks and their lots stay`);
  }
  console.log(`ring-city: ${wallsGone} town walls demolished, ${standing.length} standing: ${standing.join(", ")}`);
  assert.ok(wallsGone > 0, "exercised: at least one town wall demolished");
  assert.ok(gatesSeen > 0 && lotsGone > 0, "exercised gates and demolished lots");
});

test("open-town-1900: no ring below 20 000, avenues in the extension", () => {
  let lotsGone = 0;
  for (const seed of SEEDS) {
    const m = gen("open-town-1900", seed);
    assert.equal(ring(m).length, 0, `${seed}: no ring for P < 20 000`);
    assert.ok(avenues(m).length > 0, `${seed}: an avenue exists`);
    lotsGone += Object.values(m.lots).filter((l) => l.demolishedBy === "planned").length;
  }
  assert.ok(lotsGone > 0, "suburb lots in the extension were demolished");
});
