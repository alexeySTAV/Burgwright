// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 28f (FR-34): `castleSite` central (castle-town: the main market within 30 m of the castle) and edge
// (the footprint is forced to include the castle and the town reaches it, INV-T2); `auto` draws both across seeds.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Settlement } from "@burgwright/core";
import { pointInPolygon, polygonArea } from "@burgwright/core/geom";
import type { Polygon } from "@burgwright/core/geom";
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
/** The castle's site as the generator recorded it (landmark tag `site`, FR-34). */
/** The castle's esplanade mean width (m): along the footprint's outline every 2 m, the depth outward over which the esplanade lots lie (1 m steps, samples with no esplanade beside them are skipped). */
function espMeanWidth(m: Settlement): number {
  const ls = Object.values(m.lots).filter((l) => l.tags?.["esplanade"] === "1").map((l) => l.area as Polygon);
  const fp = Object.values(m.landmarks).find((l) => l.type === "castle")!.footprint as Polygon;
  const ring = fp.outer as Pt[];
  const inEsp = (p: Pt): boolean => ls.some((q) => pointInPolygon([p[0]!, p[1]!], q));
  let sum = 0, n = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!, L = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!), k = Math.max(1, Math.round(L / 2));
    let nx = (b[1]! - a[1]!) / L, ny = -(b[0]! - a[0]!) / L;
    for (let t = 0; t < k; t++) {
      const x = a[0]! + ((b[0]! - a[0]!) * (t + 0.5)) / k, y = a[1]! + ((b[1]! - a[1]!) * (t + 0.5)) / k;
      if (pointInPolygon([x + nx, y + ny], fp)) { nx = -nx; ny = -ny; }
      if (!inEsp([x + 0.5 * nx, y + 0.5 * ny])) continue;
      let d = 0.5;
      while (d < 40 && inEsp([x + (d + 1) * nx, y + (d + 1) * ny])) d++;
      sum += d + 0.5; n++;
    }
  }
  return n === 0 ? 0 : sum / n;
}
const siteOf = (m: Settlement): string | undefined => Object.values(m.landmarks).find((l) => l.type === "castle")!.tags?.["site"];

for (const site of ["central", "edge"] as const) {
  test(`castle: castleSite ${site} on a walled town holds INV-T1/INV-T2`, () => {
    let central = 0, espSeen = 0, wide = 0;
    for (const seed of SEEDS) {
      const m = gen("walled-town", seed, { town: { castleSite: site } });
      assert.equal(INVT1.check(m, "all").length, 0, `${seed}: INV-T1`);
      assert.equal(INVT2.check(m, "all").length, 0, `${seed}: INV-T2`);
      const c = measureCastles(m, "town");
      assert.equal(c.length, 1, `${seed}: one castle exercised`);
      const gap = plazaGap(m);
      if (siteOf(m) === "central") {
        central++;
        // Amendment 27: the plaza polygon lies 100-250 m from the castle gate (the ring street is a few metres inside that).
        assert.ok(gap >= 90 && gap <= 260, `${seed}: central plaza ${gap.toFixed(0)} m from the castle`);
      } else assert.ok(gap >= 45, `${seed}: edge castle ${gap.toFixed(0)} m from the plaza (strip floor)`);
      const cs = Object.values(m.landmarks).find((l) => l.type === "castle")!;
      const P = (m.layers.find((l) => l.id === "town")!.params as { population: number }).population;
      const ha = polygonArea(cs.footprint!) / 1e4;
      assert.ok(ha >= (P < 5000 ? 0.5 : 1.5) - 0.01 && ha <= (P < 5000 ? 2 : 6) + 0.01, `${seed}: castle ${ha.toFixed(2)} ha at P ${P}`);
      // The esplanade: yard lots tagged esplanade=1 round the castle (one lot where a street fronts it).
      const esp = Object.values(m.lots).filter((l) => l.tags?.["esplanade"] === "1");
      assert.ok(esp.every((l) => l.use === "yard"), `${seed}: esplanade is a yard`);
      assert.ok(esp.length >= 1, `${seed}: the castle's esplanade lot reaches the model`);
      espSeen += esp.length > 0 ? 1 : 0;
      const w = espMeanWidth(m);
      assert.ok(w >= 14 && w <= 31, `${seed}: esplanade mean width ${w.toFixed(1)} m (15-30)`);
      if (w > 20) wide++;
    }
    assert.ok(wide >= 1 || SEEDS.length < 3, `a width > 20 m passed INV-T2 (${wide} seeds)`);
    // Central falls back to edge only when no plaza site exists; at least one seed must show a plaza at the gate.
    if (site === "central") assert.ok(central >= 1, "a castle-town was exercised");
    else assert.equal(central, 0, "an edge castle is not central");
    assert.ok(espSeen >= 1, "an esplanade was exercised");
  });
}

test("castle: auto draws both sites across seeds s0..s5", () => {
  let central = 0, edge = 0;
  for (const seed of ["s0", "s1", "s2", "s3", "s4", "s5"]) {
    const m = gen("walled-town", seed);
    assert.equal(INVT2.check(m, "all").length, 0, `${seed}: INV-T2`);
    if (siteOf(m) === "central") central++; else edge++;
  }
  assert.ok(central > 0 && edge > 0, `both sites appear (central ${central}, edge ${edge})`);
});

test("castle: castleSite is validated by the planner", () => {
  const ok = planSettlement({ seed: "x", population: 6000, citadel: true, castleSite: "central" } as never);
  assert.ok(ok.ok);
  const bad = planSettlement({ seed: "x", population: 6000, citadel: true, castleSite: "middle" } as never);
  assert.ok(!bad.ok && bad.refusals.some((r) => r.param === "castleSite"));
});
