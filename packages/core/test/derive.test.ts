// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 FR-40 / build Step 8: property test of the building derivation over 5 000 random lots.
import { test } from "node:test";
import assert from "node:assert/strict";
import { streamFor } from "@burgwright/core";
import { isCCW, isQuantized, isSimplePolygon, polygonArea, polygonsOverlap, qVec } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { lcg } from "./testrng.ts";
import { deriveHousehold } from "../src/derive/households.ts";
import { canHostBuilding, deriveFootprints, footprintSound, insideLot, MIN_FOOTPRINT_M2 } from "../src/derive/rules.ts";

const USES = ["residential", "commercial", "agricultural", "religious", "civic", "open", "yard"];

/** A random lot: a quadrilateral or pentagon with a front edge along y = 0, skewed sides, rotated. */
function randomLot(rnd: () => number): { area: Polygon; frontage: Vec[]; use: string } {
  const farm = rnd() < 0.3;
  const w = farm ? 20 + rnd() * 25 : 5 + rnd() * 20;
  const d = farm ? 50 + rnd() * 80 : 15 + rnd() * 45;
  const skewL = (rnd() - 0.5) * 0.4 * d;
  const skewR = (rnd() - 0.5) * 0.4 * d;
  const pts: Vec[] = [[0, 0], [w, 0], [w + skewR, d * (0.8 + rnd() * 0.4)]];
  if (rnd() < 0.4) pts.push([w / 2 + (rnd() - 0.5) * w * 0.4, d * (1 + rnd() * 0.3)]);
  pts.push([skewL, d * (0.8 + rnd() * 0.4)]);
  const ang = rnd() * Math.PI * 2;
  const c = Math.cos(ang), s = Math.sin(ang); // test-only trig
  const ox = (rnd() - 0.5) * 2000, oy = (rnd() - 0.5) * 2000;
  const tr = (p: Vec): Vec => qVec([ox + p[0] * c - p[1] * s, oy + p[0] * s + p[1] * c]);
  let ring = pts.map(tr);
  if (!isCCW(ring)) ring = ring.reverse();
  const use = farm ? "agricultural" : USES[Math.floor(rnd() * USES.length)]!;
  return { area: { outer: ring }, frontage: [tr([-5, -4]), tr([w + 5, -4])], use };
}

test("derived footprints: inside the lot, non-overlapping, ≥ 12 m², quantized, deterministic (5 000 random lots)", () => {
  const rnd = lcg(2026);
  const seen: Record<string, number> = {};
  let lots = 0;
  let narrow = 0;
  for (let i = 0; i < 5000; i++) {
    const lot = randomLot(rnd);
    if (!isSimplePolygon(lot.area)) continue;
    lots++;
    const input = { area: lot.area, use: lot.use, density: 0.5, frontage: lot.frontage };
    const fs = deriveFootprints(input, streamFor("seed", "buildings", `l${i}`));
    assert.deepEqual(deriveFootprints(input, streamFor("seed", "buildings", `l${i}`)), fs, "deterministic");
    if (lot.use === "open" || lot.use === "yard") assert.equal(fs.length, 0);
    for (const f of fs) {
      seen[f.use] = (seen[f.use] ?? 0) + 1;
      assert.ok(isSimplePolygon(f.footprint) && isCCW(f.footprint.outer));
      assert.ok(polygonArea(f.footprint) >= MIN_FOOTPRINT_M2 - 1e-9);
      assert.ok(f.footprint.outer.every((v) => isQuantized(v[0]) && isQuantized(v[1])));
      assert.ok(insideLot(f.footprint.outer, lot.area), `lot ${i}: footprint inside`);
    }
    for (let a = 0; a < fs.length; a++) for (let b = a + 1; b < fs.length; b++) assert.ok(!polygonsOverlap(fs[a]!.footprint, fs[b]!.footprint), `lot ${i}: overlap`);
    if (fs.length >= 1 && lot.use === "residential" && fs[0]!.footprint.outer.length >= 4) narrow++;
  }
  assert.ok(lots > 4500);
  assert.ok((seen["agricultural"] ?? 0) > 500 && (seen["residential"] ?? 0) > 500 && (seen["outbuilding"] ?? 0) > 50, JSON.stringify(seen));
  assert.ok(narrow > 100);
});

/** Court share of a courtyard house (4 ranges): the enclosure is the bounding rectangle in the front range's frame. */
function courtShare(fs: { footprint: Polygon }[]): number {
  const a = fs[0]!.footprint.outer;
  const L = Math.hypot(a[1]![0] - a[0]![0], a[1]![1] - a[0]![1]);
  const u: Vec = [(a[1]![0] - a[0]![0]) / L, (a[1]![1] - a[0]![1]) / L];
  const n: Vec = [-u[1], u[0]];
  let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
  for (const f of fs) for (const v of f.footprint.outer) {
    const s = v[0] * u[0] + v[1] * u[1], t = v[0] * n[0] + v[1] * n[1];
    s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t);
  }
  const encl = (s1 - s0) * (t1 - t0);
  return (encl - fs.reduce((x, f) => x + polygonArea(f.footprint), 0)) / encl;
}

test("merchant and courtyard houses (wealth ≥ WEALTH_MERCHANT): valid footprints, court ≥ 25%, poor lots unchanged", () => {
  const rnd = lcg(77);
  let merchant = 0, courtyard = 0, rich = 0;
  for (let i = 0; i < 3000; i++) {
    const lot = randomLot(rnd);
    if (!isSimplePolygon(lot.area) || (lot.use !== "residential" && lot.use !== "commercial")) continue;
    const base = { area: lot.area, use: lot.use, density: 0.5, frontage: lot.frontage };
    const rng = (): ReturnType<typeof streamFor> => streamFor("seed", "buildings", `r${i}`);
    // Lots without the tag, or below the threshold, are unchanged.
    assert.deepEqual(deriveFootprints({ ...base, wealth: 0.5 }, rng()), deriveFootprints(base, rng()));
    const fs = deriveFootprints({ ...base, wealth: 0.8 }, rng());
    assert.deepEqual(deriveFootprints({ ...base, wealth: 0.8 }, rng()), fs, "deterministic");
    for (const f of fs) {
      assert.ok(isSimplePolygon(f.footprint) && polygonArea(f.footprint) >= MIN_FOOTPRINT_M2 - 1e-9 && insideLot(f.footprint.outer, lot.area));
    }
    for (let a = 0; a < fs.length; a++) for (let b = a + 1; b < fs.length; b++) assert.ok(!polygonsOverlap(fs[a]!.footprint, fs[b]!.footprint), `lot ${i}: overlap`);
    const w = Math.hypot(lot.frontage[1]![0] - lot.frontage[0]![0], lot.frontage[1]![1] - lot.frontage[0]![1]) - 10;
    if (w >= 12 && fs.length > 0) rich++;
    if (fs.length === 4) { courtyard++; assert.ok(courtShare(fs) >= 0.25 - 1e-6, `lot ${i}: court ${courtShare(fs)}`); }
    else if (fs.length >= 1 && w >= 12) merchant++;
  }
  assert.ok(rich > 200 && merchant > 100 && courtyard >= 3, `rich ${rich} merchant ${merchant} courtyard ${courtyard}`);
});

test("courtyard house on a rotated rectangular lot gets all four wings (quantization never refuses a joint)", () => {
  let four = 0, n = 0;
  for (const deg of [17, 31, 53, 77, 103]) for (let k = 0; k < 8; k++) {
    const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    const ox = 100 + 3.37 * k, oy = 50 + 1.91 * k;
    const to = (x: number, y: number): Vec => qVec([ox + x * c - y * s, oy + x * s + y * c]);
    const W = 25.7, D = 42; // deep enough that the random wing depths always fit
    const area: Polygon = { outer: [to(0, 0), to(W, 0), to(W, D), to(0, D)] };
    const input = { area, use: "residential", density: 0.5, frontage: [to(0, 0), to(W, 0)], wealth: 0.8 };
    const fs = deriveFootprints(input, streamFor("seed", "buildings", `rot${deg}-${k}`));
    n++;
    if (fs.length === 4) four++;
  }
  assert.equal(four, n, `courtyard on ${four}/${n} rotated lots`);
});

test("Shape (Amendment 22): every footprint of random acute, triangular and skewed lots is sound; unbuildable lots are exercised", () => {
  const rnd = lcg(722);
  let lots = 0, tri = 0, hosted = 0, refused = 0, shapes = 0, residentialNone = 0;
  for (let i = 0; i < 4000; i++) {
    // Triangles, kites and wedges around a front edge along y = 0, rotated by a random angle.
    const kind = i % 4;
    const w = 4 + rnd() * 26, d = 6 + rnd() * 40;
    const pts: Vec[] = kind === 0 ? [[0, 0], [w, 0], [rnd() * w, d]]
      : kind === 1 ? [[0, 0], [w, 0], [w / 2 + (rnd() - 0.5) * w, d], [w / 2, d * 0.3]]
      : kind === 2 ? [[0, 0], [w, 0], [w * (0.2 + rnd() * 0.6), d * 0.15]]
      : [[0, 0], [w, 0], [w + (rnd() - 0.5) * d, d], [(rnd() - 0.5) * d, d]];
    const ang = rnd() * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang); // test-only trig
    let ring = pts.map((p) => qVec([p[0] * c - p[1] * s, p[0] * s + p[1] * c]));
    if (!isCCW(ring)) ring = ring.reverse();
    const area: Polygon = { outer: ring };
    if (!isSimplePolygon(area) || polygonArea(area) < 1) continue;
    lots++;
    if (kind === 0 || kind === 2) tri++;
    const frontage: Vec[] = [qVec([-5 * c + 4 * s, -5 * s - 4 * c]), qVec([(w + 5) * c + 4 * s, (w + 5) * s - 4 * c])];
    const use = i % 3 === 0 ? "agricultural" : "residential";
    const fs = deriveFootprints({ area, use, density: 0.5, frontage, ...(i % 5 === 0 ? { core: true } : {}) }, streamFor("seed", "buildings", `t${i}`));
    const can = canHostBuilding(area, frontage);
    if (can) hosted++; else refused++;
    if (use === "residential" && fs.length === 0) { residentialNone++; assert.ok(!can, `lot ${i}: canHostBuilding but no footprint`); }
    for (const f of fs) {
      shapes++;
      assert.ok(footprintSound(f.footprint.outer), `lot ${i}: footprint meets Shape ${JSON.stringify(f.footprint.outer)}`);
      assert.ok(insideLot(f.footprint.outer, area));
    }
  }
  assert.ok(lots > 3000 && tri > 1500, "acute and triangular lots exercised");
  assert.ok(shapes > 1500 && hosted > 300, `footprints exercised (${shapes}, hosted ${hosted})`);
  assert.ok(refused > 300 && residentialNone > 100, `rejected cases exercised (refused ${refused}, none ${residentialNone})`);
});

// M2 §6.6 Households (Step 29d): strip, corner and curved-frontage lots.
const HH_TYPES = ["cottage", "row-house", "shop-house", "hall-house", "workshop", "smithy", "merchant", "inn"];
const NAMED_LONG = new Set(["inn-wing", "warehouse"]);

function householdLot(rnd: () => number, kind: "strip" | "corner" | "curved"): { area: Polygon; frontage: Vec[]; side: Vec[] | null } {
  const w = 6 + rnd() * 14, d = 14 + rnd() * 30;
  const bend = kind === "curved" ? 40 + rnd() * 80 : 0; // radius of the frontage arc (m)
  const yAt = (x: number): number => (bend > 0 ? ((x - w / 2) * (x - w / 2)) / (2 * bend) : 0);
  const front: Vec[] = [];
  const nF = bend > 0 ? 4 : 1;
  for (let k = 0; k <= nF; k++) { const x = (w * k) / nF; front.push([x, yAt(x)]); }
  const sk = (rnd() - 0.5) * 0.04 * d; // side lines up to ~1° off the street normal
  const pts: Vec[] = [...front, [w + sk, d], [-sk, d]];
  const ang = rnd() * Math.PI * 2;
  const c = Math.cos(ang), s = Math.sin(ang);
  const ox = (rnd() - 0.5) * 2000, oy = (rnd() - 0.5) * 2000;
  const tr = (p: Vec): Vec => qVec([ox + p[0] * c - p[1] * s, oy + p[0] * s + p[1] * c]);
  const side: Vec[] | null = kind === "corner" ? [tr([w + sk * 0.5, -2]), tr([w + sk * 0.5, d + 2])] : null;
  let ring = pts.map(tr);
  if (!isCCW(ring)) ring = ring.reverse();
  return { area: { outer: ring }, frontage: front.map((p) => tr([p[0], p[1] - 0.2])), side };
}

/** Largest deviation (deg) of an interior angle of a convex ring from 90, via the cosine (no trig). */
function maxRightAngleDev(ring: readonly Vec[]): number {
  let worst = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[(i + ring.length - 1) % ring.length]!, b = ring[i]!, n = ring[(i + 1) % ring.length]!;
    const ux = a[0] - b[0], uy = a[1] - b[1], vx = n[0] - b[0], vy = n[1] - b[1];
    const cosA = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy));
    worst = Math.max(worst, Math.abs(cosA)); // |cos| of the angle = sin of its deviation from 90
  }
  return worst;
}

test("household buildings: rect/L/T or <= 10 deg taper, short side >= 3 m, aspect <= 5, inside the lot, no overlaps (strip, corner, curved lots)", () => {
  const rnd = lcg(2929);
  const seen: Record<string, number> = {};
  let lots = 0, corners = 0, curved = 0, pend = 0, fellBack = 0;
  const SIN20 = 0.3420; // each side within 10 deg of the plot frame: an interior angle is within 20 deg of 90
  for (const kind of ["strip", "corner", "curved"] as const) {
    for (let i = 0; i < 700; i++) {
      const lot = householdLot(rnd, kind);
      if (!isSimplePolygon(lot.area)) continue;
      const household = HH_TYPES[i % HH_TYPES.length]!;
      const input = { area: lot.area, use: "residential", density: 0.8, frontage: lot.frontage, household, rank: 1 + (i % 4) };
      const rng = () => streamFor("seed", "buildings", `${kind}${i}`, "household");
      const fs = deriveHousehold(input, rng(), lot.side);
      assert.deepEqual(deriveHousehold(input, rng(), lot.side), fs, "deterministic");
      lots++;
      if (fs === null) { fellBack++; continue; }
      if (kind === "corner") corners++;
      if (kind === "curved") curved++;
      for (let a = 0; a < fs.length; a++) {
        const f = fs[a]!;
        seen[f.use] = (seen[f.use] ?? 0) + 1;
        if (f.tags?.["pend"] === "1") pend++;
        const ring = f.footprint.outer, area = polygonArea(f.footprint);
        assert.ok(ring.length === 4, `${kind}${i}: part is a quadrilateral (rect or taper)`);
        assert.ok(maxRightAngleDev(ring) <= SIN20 + 1e-3, `${kind}${i}: ${f.use} tapers by more than 10 deg`);
        const e = ring.map((p, k) => Math.hypot(ring[(k + 1) % 4]![0] - p[0], ring[(k + 1) % 4]![1] - p[1]));
        const short = Math.min(...e), long = Math.max(...e);
        assert.ok(short >= 3 - 0.15 || (f.use === "outbuilding" && area < 20), `${kind}${i}: ${f.use} short side ${short}`);
        assert.ok(long / short <= 5 + 0.05 || NAMED_LONG.has(f.use), `${kind}${i}: ${f.use} aspect ${long / short}`);
        assert.ok(insideLot(ring, lot.area), `${kind}${i}: inside the lot`);
        for (let b = a + 1; b < fs.length; b++) assert.ok(!polygonsOverlap(f.footprint, fs[b]!.footprint), `${kind}${i}: overlap`);
      }
    }
  }
  assert.ok(lots > 1800 && fellBack < lots * 0.25, `fallbacks ${fellBack}/${lots}`);
  for (const u of ["house", "wing", "outbuilding", "inn-wing", "barn"]) assert.ok((seen[u] ?? 0) > 20, `use ${u} not exercised: ${JSON.stringify(seen)}`);
  assert.ok(pend > 20 && corners > 300 && curved > 300, `pend ${pend} corners ${corners} curved ${curved}`);
});

test("canHostBuilding with a household: a cottage of 4 m depth fits; 3.5 m does not", () => {
  const lot = (d: number): Polygon => ({ outer: [[0, 0], [8, 0], [8, d], [0, d]] });
  const fr: Vec[] = [[-2, -0.2], [10, -0.2]];
  assert.ok(canHostBuilding(lot(5), fr, "cottage"));
  assert.ok(!canHostBuilding(lot(4.2), fr, "cottage"));
});
