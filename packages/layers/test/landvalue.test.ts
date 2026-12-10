// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 30a: the land-value field (§6.5.8) on synthetic sources and a hand-built model; no generation.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { StreetEdge } from "@burgwright/core";
import type { Settlement } from "@burgwright/core";
import {
  attractorSpec, buildLandValueField, hump, landValueFromModel, modelOutline, registerAttractor, streetFactor,
} from "../src/shared/landvalue/index.ts";
import { LV_RING_V } from "../src/shared/landvalue/constants.ts";
import type { AttractorSource, FieldContext } from "../src/shared/landvalue/index.ts";

registerAttractor({ type: "t-half", c: { w: 0.5, falloff: { kind: "half", halfM: 80 } } });
registerAttractor({ type: "t-full", c: { w: 1, falloff: { kind: "half", halfM: 80 } } });
registerAttractor({ type: "t-pow", c: { w: 1, falloff: { kind: "power", d0: 40, k: 0.43 } } });
registerAttractor({ type: "t-amen", a: { w: 0.7, falloff: { kind: "band", fullM: 10, zeroM: 50 } } });

const base = (sources: AttractorSource[], year = 1700): FieldContext => ({
  sources, outline: [{ outer: [[-1000, -1000], [1000, -1000], [1000, 1000], [-1000, 1000]] }], rivers: [], year,
});
const edge = (cls: StreetEdge["class"], tags?: Record<string, string>): StreetEdge =>
  ({ id: "e", layer: "town", origin: "generated", from: "a", to: "b", class: cls, path: [[0, 0], [10, 0]], widthM: 6, ...(tags ? { tags } : {}) });
const near = (a: number, b: number, eps: number, msg?: string): void => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ""} ${a} vs ${b}`);

test("registry refuses a duplicate and an unregistered source type", () => {
  assert.throws(() => registerAttractor({ type: "gate" }), /already registered/);
  assert.ok(attractorSpec("market-main") !== undefined);
  assert.throws(() => buildLandValueField(base([{ type: "no-such-thing", at: [0, 0] }])), /no-such-thing/);
});

test("C saturates (probabilistic OR); A is a clamped sum", () => {
  const p = [0, 0] as const;
  const two1 = buildLandValueField(base([{ type: "t-full", id: "a", at: [0, 0] }, { type: "t-full", id: "b", at: [0, 0] }])).at([...p]);
  near(two1.C, 1, 1e-12);
  const two05 = buildLandValueField(base([{ type: "t-half", id: "a", at: [0, 0] }, { type: "t-full", id: "b", at: [0, 0], weight: 0.5 }])).at([...p]);
  near(two05.C, 0.75, 1e-12);
  const many = Array.from({ length: 5 }, (_, i): AttractorSource => ({ type: "t-amen", id: `a${i}`, at: [0, 0] }));
  near(buildLandValueField(base(many)).at([0, 0]).A, 1, 1e-12, "clamped at +1");
  const neg = Array.from({ length: 3 }, (_, i): AttractorSource => ({ type: "tannery", id: `a${i}`, at: [0, 0] }));
  near(buildLandValueField(base(neg)).at([0, 0]).A, -1, 1e-12, "clamped at -1");
});

test("power falloff loses ~0.74 per doubling of distance (k 0.43)", () => {
  const f = buildLandValueField(base([{ type: "t-pow", at: [0, 0] }]));
  for (const d of [4000, 8000]) near(f.at([2 * d, 0]).C / f.at([d, 0]).C, 0.74, 0.01);
});

test("half and band falloffs, polyline and polygon distance", () => {
  const f = buildLandValueField(base([{ type: "t-half", at: [0, 0] }]));
  near(f.at([80, 0]).C, 0.25, 1e-12);
  const band = buildLandValueField(base([{ type: "t-amen", area: { outer: [[0, 0], [100, 0], [100, 100], [0, 100]] } }]));
  // periphery is 0 inside the 2000 m outline only at depth >= 150; the point is 1000+ m deep in
  near(band.at([50, 50]).A, 0.7, 1e-9, "inside the polygon: d = 0");
  near(band.at([130, 50]).A, 0.7 * 0.5, 1e-9, "30 m off the edge: band 10/50");
  const line = buildLandValueField(base([{ type: "t-half", line: [[0, 0], [100, 0]] }]));
  near(line.at([50, 80]).C, 0.25, 1e-12);
});

test("hump: h(1)/h(LV_RING_V) is 0.90 at 1600 and 0.65 at 1800", () => {
  near(hump(1, 1600) / hump(LV_RING_V, 1600), 0.9, 1e-12);
  near(hump(1, 1800) / hump(LV_RING_V, 1800), 0.65, 1e-12);
  near(hump(1, 1700) / hump(LV_RING_V, 1700), 1 - 0.225, 1e-12);
  near(hump(1, 1200) / hump(LV_RING_V, 1200), 0.9, 1e-12, "clamped before 1600");
  near(hump(0.5, 1800), 0.5, 1e-12);
  assert.ok(hump(0.9, 1800) < hump(LV_RING_V, 1800));
});

test("street factor and frontage value", () => {
  assert.equal(streetFactor(edge("street", { role: "main" })), 1);
  assert.equal(streetFactor(edge("street")), 0.85);
  assert.equal(streetFactor(edge("quay")), 0.85);
  assert.equal(streetFactor(edge("lane")), 0.7);
  assert.equal(streetFactor(edge("path")), 0.5);
  const f = buildLandValueField(base([{ type: "t-half", at: [0, 0] }]));
  const fr = f.frontage([0, 0], edge("lane"));
  near(fr.V, 0.5 * 0.7, 1e-12);
  assert.ok(fr.W > 0 && fr.W <= 1);
});

test("minYear gating and goods-gated amenity", () => {
  const ex: AttractorSource = { type: "exchange", at: [0, 0] };
  assert.equal(buildLandValueField(base([ex], 1500)).at([0, 0]).C, 0);
  near(buildLandValueField(base([ex], 1600)).at([0, 0]).C, 0.9, 1e-12);
  const ms = (goods?: string): number => buildLandValueField(base([{ type: "market-secondary", at: [0, 0], ...(goods ? { goods } : {}) }])).at([0, 0]).A;
  assert.ok(ms("fish") < -0.19 && ms("cattle") < -0.19);
  near(ms("hay"), 0, 1e-12);
  near(ms(), 0, 1e-12);
  assert.equal(buildLandValueField(base([{ type: "planned-frontage", line: [[0, 0], [10, 0]] }], 1500)).at([0, 0]).A, 0);
  near(buildLandValueField(base([{ type: "planned-frontage", line: [[0, 0], [10, 0]] }], 1650)).at([0, 0]).A, 0.6, 1e-12);
});

test("periphery, floodplain, wind stub, source order", () => {
  const ctx: FieldContext = { sources: [], outline: [{ outer: [[0, 0], [400, 0], [400, 400], [0, 400]] }], rivers: [], year: 1700 };
  const f = buildLandValueField(ctx);
  near(f.at([200, 200]).A, 0, 1e-12, "deep inside");
  near(f.at([75, 200]).A, -0.3 * 0.5, 1e-12, "75 m in");
  near(f.at([-50, 200]).A, -0.3, 1e-12, "outside");
  const terrain = { cellM: 100, origin: [0, 0] as [number, number], cols: 5, rows: 5, heights: Array.from({ length: 25 }, (_, i) => ((i % 5) === 0 ? 0 : 10)) };
  const river = { id: "r", layer: "base", origin: "generated" as const, type: "river" as const, area: [], centreline: [[0, 0], [0, 400]] as [number, number][] };
  const fl = buildLandValueField({ ...ctx, terrain, rivers: [river] });
  near(fl.at([10, 200]).A - f.at([10, 200]).A, -0.4, 1e-12, "low bank");
  near(fl.at([300, 200]).A - f.at([300, 200]).A, 0, 1e-12, "high ground, beyond 150 m");
  assert.throws(() => buildLandValueField({ ...ctx, wind: { dir: 0 } }), /landvalue-wind/);
  const s: AttractorSource[] = [{ type: "t-half", id: "b", at: [10, 0] }, { type: "t-full", id: "a", at: [0, 0] }, { type: "t-half", id: "a", at: [5, 5] }];
  assert.deepEqual(buildLandValueField(base(s)).at([1, 1]), buildLandValueField(base([...s].reverse())).at([1, 1]));
});

test("a hand-built model with tagged entities rebuilds the same field", () => {
  const m: Settlement = {
    format: "burgwright.settlement", schemaVersion: 1, name: "t", seed: "s", preset: "p", frame: { minX: -500, minY: -500, maxX: 500, maxY: 500 },
    meta: { core: "test" }, revision: 0, layers: [], terrain: null, water: {}, districts: {}, streetNodes: {}, streetEdges: {}, blocks: {},
    lots: {}, buildings: {}, landmarks: {}, walls: {}, gates: {}, railNodes: {}, railEdges: {}, stations: {}, edits: [], nextEditSeq: 0,
  };
  m.layers.push({ id: "town", kind: "organic", strategy: { id: "x", version: 1 }, params: null, generation: 1, era: { from: 1200, to: 1700 }, locked: false });
  const mk = { layer: "town", origin: "generated" as const };
  m.landmarks.m1 = { ...mk, id: "m1", type: "market", at: [0, 0], lot: null, tags: { attractor: "market-main" } };
  m.landmarks.fish = { ...mk, id: "fish", type: "market", at: [120, 40], lot: null, tags: { attractor: "market-secondary", goods: "fish" } };
  m.landmarks.tan = { ...mk, id: "tan", type: "tannery", at: [-80, 60], lot: null, tags: { attractor: "tannery" } };
  m.landmarks.plain = { ...mk, id: "plain", type: "well", at: [5, 5], lot: null };
  m.gates.g1 = { ...mk, id: "g1", wall: "w", at: [200, 0], tags: { attractor: "gate" } };
  m.walls.w = { ...mk, id: "w", path: [[-300, -300], [300, -300], [300, 300], [-300, 300]], closed: true, type: "wall", tags: { role: "town" } };
  m.streetEdges.q = { ...mk, id: "q", from: "a", to: "b", class: "quay", path: [[-100, 100], [100, 100]], widthM: 8, tags: { attractor: "quay" } };
  const direct = buildLandValueField({
    sources: [
      { type: "market-main", id: "landmark:m1", at: [0, 0] },
      { type: "market-secondary", id: "landmark:fish", at: [120, 40], goods: "fish" },
      { type: "tannery", id: "landmark:tan", at: [-80, 60] },
      { type: "gate", id: "gate:g1", at: [200, 0] },
      { type: "quay", id: "edge:q", line: [[-100, 100], [100, 100]] },
    ],
    outline: [{ outer: [[-300, -300], [300, -300], [300, 300], [-300, 300]] }], rivers: [], year: 1700,
  });
  const rebuilt = landValueFromModel(m, "town");
  for (const p of [[0, 0], [30, 90], [-80, 60], [210, 10], [290, -290], [450, 0]] as [number, number][]) {
    const a = direct.at(p), b = rebuilt.at(p);
    near(a.C, b.C, 1e-12); near(a.A, b.A, 1e-12);
  }
  assert.ok(rebuilt.at([0, 0]).C > 0.9);
  m.landmarks.bad = { ...mk, id: "bad", type: "x", at: [0, 0], lot: null, tags: { attractor: "nope" } };
  assert.throws(() => landValueFromModel(m, "town"), /nope/);
});

// [Step 30b3] §13 Land value: the field in force after generation (step 7b, re-issued once the gates, quay-head and quay
// edges exist) equals `landValueFromModel` at plot frontage points. C is exact; A differs only by the periphery term
// (the footprint polygon vs the model's raster outline of the closed core lots, or the wall ring vs the chained wall paths),
// and the A assertion stays `todo` until its tolerance is set (§13).
async function fieldDiff(preset: string): Promise<{ dC: number; dA: number; dADeep: number; n: number }> {
  const { landFirstTap } = await import("../src/shared/landfirst/calibrate.ts");
  const { gen } = await import("./sweep.ts");
  const { pointInPolygon, polygonEdges, distPointSegment } = await import("@burgwright/core/geom");
  const m = gen(preset, "s1");
  const fld = landFirstTap.last!.field!;
  const f = landValueFromModel(m, "town");
  const o = modelOutline(m, "town");
  let dC = 0, dA = 0, dADeep = 0, n = 0;
  for (const l of Object.values(m.lots)) {
    const e = m.streetEdges[l.frontage];
    if (e === undefined || l.layer !== "town") continue;
    const q = e.path[Math.floor(e.path.length / 2)]!;
    const p: [number, number] = [q[0], q[1]];
    const a = fld.at(p), b = f.at(p);
    dC = Math.max(dC, Math.abs(a.C - b.C));
    dA = Math.max(dA, Math.abs(a.A - b.A));
    // Far from every outline edge (periphery term 0 on both sides) the A fields must agree.
    const polys = o.outline.length > 0 ? o.outline : landFirstTap.last!.fp.polygon;
    let din = -1;
    for (const pl of polys) if (pointInPolygon(p, pl)) { let bd = Infinity; for (const [u, v] of polygonEdges(pl)) bd = Math.min(bd, distPointSegment(p, u, v)); din = Math.max(din, bd); }
    if (Math.min(din, o.outlineDepth !== undefined ? o.outlineDepth(p) : din) >= 165) dADeep = Math.max(dADeep, Math.abs(a.A - b.A));
    n++;
  }
  return { dC, dA, dADeep, n };
}
for (const preset of ["town", "walled-town", "port-town"]) {
  test(`generation field C equals landValueFromModel at frontage points (${preset} s1)`, async () => {
    const r = await fieldDiff(preset);
    assert.ok(r.n > 100);
    assert.ok(r.dC <= 1e-9, `max |ΔC| ${r.dC} over ${r.n} points`);
    assert.ok(r.dADeep <= 1e-9, `deep-interior max |ΔA| ${r.dADeep}`);
  });
  test(`generation field A equals landValueFromModel at frontage points (${preset} s1)`, async () => {
    const r = await fieldDiff(preset);
    assert.ok(r.dA <= 0.015, `max |ΔA| ${r.dA} (§13 tolerance 0.015)`);
  });
}
