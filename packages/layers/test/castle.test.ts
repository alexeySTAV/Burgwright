// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 28f (FR-34): `castleSite` central (castle-town: the main market within 30 m of the castle) and edge
// (the footprint is forced to include the castle and the town reaches it, INV-T2); `auto` draws both across seeds.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Settlement } from "@burgwright/core";
import { SEEDS, gen } from "./sweep.ts";
import { INVT1, INVT2, measureCastles } from "../src/invariants/holes.ts";
import { planSettlement } from "../src/planner/plan.ts";

type Pt = readonly number[];
function segD(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0]! - a[0]!) * dx + (p[1]! - a[1]!) * dy) / l2));
  return Math.hypot(p[0]! - a[0]! - t * dx, p[1]! - a[1]! - t * dy);
}

/** Distance from the castle footprint to the main plaza's ring street ("Market Place" edges). */
function plazaGap(m: Settlement): number {
  const castle = Object.values(m.landmarks).find((l) => l.type === "castle")!;
  const ring = castle.footprint!.outer as Pt[];
  const pts = Object.values(m.streetEdges).filter((e) => e.name === "Market Place").flatMap((e) => e.path as Pt[]);
  return Math.min(...pts.map((p) => ring.reduce((d, q, i) => Math.min(d, segD(p, q, ring[(i + 1) % ring.length]!)), Infinity)));
}
/** Central: the plaza polygon lies within 30 m of the castle; its ring street is a few metres beyond. Edge castles stand 70+ m off. */
const CENTRAL_GAP_M = 45;

for (const site of ["central", "edge"] as const) {
  test(`castle: castleSite ${site} on a walled town holds INV-T1/INV-T2`, () => {
    let central = 0;
    for (const seed of SEEDS) {
      const m = gen("walled-town", seed, { town: { castleSite: site } });
      assert.equal(INVT1.check(m, "all").length, 0, `${seed}: INV-T1`);
      assert.equal(INVT2.check(m, "all").length, 0, `${seed}: INV-T2`);
      const c = measureCastles(m, "town");
      assert.equal(c.length, 1, `${seed}: one castle exercised`);
      const gap = plazaGap(m);
      if (gap <= CENTRAL_GAP_M) central++;
    }
    // Central falls back to edge only when no plaza site exists; at least one seed must show a plaza at the gate.
    if (site === "central") assert.ok(central >= 1, "a castle-town was exercised");
    else assert.equal(central, 0, "an edge castle has no plaza within 30 m");
  });
}

test("castle: auto draws both sites across seeds s0..s5", () => {
  let central = 0, edge = 0;
  for (const seed of ["s0", "s1", "s2", "s3", "s4", "s5"]) {
    const m = gen("walled-town", seed);
    assert.equal(INVT2.check(m, "all").length, 0, `${seed}: INV-T2`);
    if (plazaGap(m) <= CENTRAL_GAP_M) central++; else edge++;
  }
  assert.ok(central > 0 && edge > 0, `both sites appear (central ${central}, edge ${edge})`);
});

test("castle: castleSite is validated by the planner", () => {
  const ok = planSettlement({ seed: "x", population: 6000, citadel: true, castleSite: "central" } as never);
  assert.ok(ok.ok);
  const bad = planSettlement({ seed: "x", population: 6000, citadel: true, castleSite: "middle" } as never);
  assert.ok(!bad.ok && bad.refusals.some((r) => r.param === "castleSite"));
});
