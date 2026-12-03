// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 3: planned size model (§8.2) and extension area E (§6.2 steps 1–3) over the M2 lower
// layers of ring-city and open-town-1900 (§7.3 values; the planned layer is not generated).
import { test } from "node:test";
import assert from "node:assert/strict";
import { generate } from "@burgwright/core";
import type { Preset, Settlement } from "@burgwright/core";
import { pointInPolygon, closestOnPolylineXY } from "./planned-area-helpers.ts";
import { fullRegistries } from "./helpers.ts";
import { growExtension, oldBuiltArea, provisionalRing } from "../src/planned/area.ts";
import { householdsPerLot, plannedSize } from "../src/planned/size.ts";
import { difference, intersectionArea } from "../src/geom2/boolean.ts";
import { slopeAt } from "../src/water/terrain.ts";
import { distPointSegment } from "@burgwright/core/geom";
import { AREA_SLOPE_MAX, PLANNED_DENSITY_BAND, VILLA_MAX_SHARE } from "../src/planned/tuning.ts";

const ERA = { from: 1100, to: 1800 };
const sq = (s: number) => ({ minX: -s / 2, minY: -s / 2, maxX: s / 2, maxY: s / 2 });
const river = { rivers: [{ id: "r1", enter: 1, widthM: 60 }] };
const LOWER: { id: string; frame: number; planned: number; params: { base: object; town: object } }[] = [
  { id: "ring-city", frame: 10_000, planned: 60_000, params: { base: river, town: { population: 40_000, walls: "wall", citadel: true } } },
  { id: "open-town-1900", frame: 6_000, planned: 19_000, params: { base: river, town: { population: 6_000, walls: "none" } } },
];
const reg = fullRegistries();
for (const l of LOWER) {
  const p: Preset = {
    id: `test-lower-${l.id}`, summary: "M3a Step 3 test: M2 lower layers only", frame: sq(l.frame),
    layers: [
      { id: "base", kind: "base", strategy: "base.water", params: l.params.base as never, era: ERA },
      { id: "town", kind: "organic", strategy: "organic.streets", params: l.params.town as never, era: ERA },
    ],
  };
  reg.presets.set(p.id, p);
}
const lower = (id: string, seed: string): Settlement => {
  const r = generate({ preset: `test-lower-${id}`, seed }, { registries: reg });
  assert.equal(r.ok, true, `${id} ${seed}`);
  if (!r.ok) throw new Error("unreachable");
  return r.model;
};

test("size model invariants (§8.2)", () => {
  for (const P of [3_000, 19_000, 60_000, 180_000]) {
    const s = plannedSize(P);
    assert.ok(Math.abs(s.households - P / 4.3) < 1e-6);
    assert.ok(s.householdsPerLot >= 8 && s.householdsPerLot <= 35, `hh/lot ${s.householdsPerLot}`);
    assert.ok(s.targetAreaM2 > 0 && s.lots > 0 && s.lotsEquivalent > 0);
    const v = plannedSize(P, { villaShare: VILLA_MAX_SHARE });
    assert.ok(Math.abs(v.villas - 0.15 * v.lots) < 1e-6 && v.lots > s.lots, "villas are a minority and need more lots for the same households");
    // Households are conserved: tenement households plus one per villa.
    assert.ok(Math.abs(v.lots * (1 - 0.15) * v.householdsPerLot + v.villas - v.households) < 1e-6);
    assert.ok(s.densityPerHa <= PLANNED_DENSITY_BAND.late.max && s.densityPerHa >= PLANNED_DENSITY_BAND.late.min, `density ${s.densityPerHa}`);
    const b = plannedSize(P, { year: 1760, baroque: true });
    assert.ok(b.densityPerHa <= PLANNED_DENSITY_BAND.early.max && b.densityPerHa >= PLANNED_DENSITY_BAND.early.min, `baroque density ${b.densityPerHa}`);
  }
  // §8.2 (Amendment 3): a 5-storey front house (15 m lot, front range only) holds ~8–14 households, with side wing
  // and rear range ~20–35 (the 0.8 ÷ 55 m² rule lands slightly above both; [VERIFY]).
  const front = householdsPerLot(15, 17.5, 5, 1900, 0.5), full = householdsPerLot(15, 40, 5, 1900, 0.5);
  assert.ok(front >= 8 && front <= 16, `front house ${front.toFixed(1)} households`);
  assert.ok(full >= 20 && full <= 38 && full > 2 * front, `front house with wing and rear range ${full.toFixed(1)} households`);
  assert.ok(householdsPerLot(15, 40, 5, 1900, 0.85) < front, "rich lots hold fewer, larger dwellings");
});

const SEEDS = Array.from({ length: 5 }, (_, i) => `s${i}`);
for (const l of LOWER) {
  test(`E over ${l.id} lower layers`, () => {
    let bothBanks = false, steepCells = 0, landmarkLots = 0;
    for (const seed of SEEDS) {
      const m = lower(l.id, seed);
      const size = plannedSize(l.planned);
      const old = oldBuiltArea(m);
      assert.ok(old.length > 0, "old built area exists");
      const res = growExtension(m, { targetAreaM2: size.targetAreaM2, ring: provisionalRing(old), old });
      const E = res.extension;
      assert.ok(E.length > 0, "E exists");
      const ratio = res.areaM2 / size.targetAreaM2;
      assert.ok(Math.abs(ratio - 1) <= 0.15, `${l.id} ${seed}: area ratio ${ratio.toFixed(3)} (attempts ${res.attempts})`);
      // Water.
      const waters = Object.values(m.water);
      assert.ok(waters.length > 0, "water exists");
      for (const w of waters) assert.ok(intersectionArea(E, w.area) < 1, `E overlaps water ${w.id}`);
      // Landmark lots.
      const lms = Object.values(m.landmarks).filter((x) => x.lot !== null && m.lots[x.lot] !== undefined);
      landmarkLots += lms.length;
      for (const lm of lms) assert.ok(intersectionArea(E, m.lots[lm.lot!]!.area) < 1, `E overlaps landmark lot of ${lm.id}`);
      // Sample every 20 m inside each E polygon (bbox-limited): slope and river side.
      const rv = Object.values(m.water).find((w) => w.type === "river" && w.centreline !== undefined);
      const infillAll = res.infill.flatMap((i) => i.pieces);
      let samples = 0, pos = 0, neg = 0;
      for (const poly of E) {
        const xs = poly.outer.map((q) => q[0]), ys = poly.outer.map((q) => q[1]);
        for (let y = Math.min(...ys) + 10; y < Math.max(...ys); y += 20) for (let x = Math.min(...xs) + 10; x < Math.max(...xs); x += 20) {
          if (!pointInPolygon([x, y], poly)) continue;
          samples++;
          // Infill pieces (§6.2 step 4, Amendment 2) are whole interior pieces that contain a gentle part, so their
          // margin may be steeper than 10%; everything else must be gentle.
          if (!infillAll.some((q) => pointInPolygon([x, y], q))) assert.ok(slopeAt(m.terrain!, [x, y]) <= AREA_SLOPE_MAX + 1e-9, `steep sample at ${x},${y}`);
          if (rv !== undefined) { if (closestOnPolylineXY([x, y], rv.centreline!) > 0) pos++; else neg++; }
        }
      }
      assert.ok(samples > 50, "slope samples exercised");
      if (m.terrain !== null) {
        const t = m.terrain;
        for (let y = t.origin[1]; y < t.origin[1] + t.rows * t.cellM; y += 100) for (let x = t.origin[0]; x < t.origin[0] + t.cols * t.cellM; x += 100) if (slopeAt(t, [x, y]) > AREA_SLOPE_MAX) steepCells++;
      }
      // Not inside O, except infill pieces (§6.2 step 4, Amendment 2): the interior of a demolished lower block
      // joins E, and O (lots closed by +8/-4 m) may cover part of it.
      const infillPieces = infillAll;
      const grown = infillPieces.length > 0 ? difference(E, infillPieces) : E;
      // Tolerance (§6.2, Amendment 5): 0.05 m (half the 0.1 m grid) x the length of O's boundary within 0.2 m of E's boundary.
      const eEdges = grown.flatMap((g) => [g.outer, ...(g.holes ?? [])]).flatMap((r) => r.map((a, i) => [a, r[(i + 1) % r.length]!] as const));
      for (const p of old) {
        const ov = intersectionArea(grown, p);
        if (ov === 0) continue;
        let near = 0;
        for (const r of [p.outer, ...(p.holes ?? [])]) for (let i = 0; i < r.length; i++) {
          const a = r[i]!, b = r[(i + 1) % r.length]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(len / 0.5));
          for (let k = 0; k < n; k++) {
            const t = (k + 0.5) / n, pt: [number, number] = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
            if (eEdges.some(([u, v]) => distPointSegment(pt, u, v) <= 0.2)) near += len / n;
          }
        }
        assert.ok(ov <= 0.05 * near, `E outside O: overlap ${ov.toFixed(2)} m² > 0.05 m x ${near.toFixed(1)} m of shared boundary`);
      }
      const ha = (n: number) => (n * 400) / 10_000;
      if (rv !== undefined && ha(pos) >= 3 && ha(neg) >= 3) bothBanks = true;
    }
    assert.ok(landmarkLots > 0, "landmark lots exercised");
    if (steepCells === 0) console.warn(`${l.id}: no slope > 10% in any seed (slope test weak)`);
    assert.ok(bothBanks, `${l.id}: some seed uses both banks`);
  });
}
