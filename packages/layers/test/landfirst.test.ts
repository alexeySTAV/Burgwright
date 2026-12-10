// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 28b (Amendment 20): the land-first footprint (§6.5.1 step 3) and main streets (step 4) as modules, on
// the sites of town, river-town, port-town and city (s0–s2). The site, market, plaza, citadel and approach routes
// are read from a generated model (the modules are not yet wired into organic.streets).
import { test } from "node:test";
import assert from "node:assert/strict";
import { areaCentroid, distPointSegment, pointInPolygon, polygonArea } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { intersection } from "../src/geom2/boolean.ts";
import { closestOnPolyline } from "../src/geom2/util.ts";
import { CUT_ANGLE_MIN_DEG } from "../src/tuning.ts";
import { genCached, run } from "./landfirst-input.ts";
import { gen } from "./sweep.ts";
import { streamFor } from "@burgwright/core";
import { infill, infillTap } from "../src/shared/infill.ts";
import { landFirstTap } from "../src/shared/landfirst/calibrate.ts";
import { undistrictedLots } from "../src/invariants/holes.ts";
import { MARKET_MAINS_MAX, TYPE_FRONT_M } from "../src/tuning.ts";
import { junctionAngles, splitBlocks } from "../src/shared/landfirst/split.ts";
import type { SplitResult } from "../src/shared/landfirst/split.ts";

const PRESETS = ["town", "river-town", "port-town", "city"];
const SEEDS = ["s0", "s1", "s2"];
const seen = { multiBank: 0, bridgeMains: 0, citadels: 0, tracks: 0, tracksCut: 0, crossings: 0 };
const net = { junctions: 0, fourWay: 0, under60: [] as number[], blocks: 0, deadEnds: 0, throughCuts: 0, streetCuts: 0, laneCuts: 0 };

const insideFp = (polys: readonly Polygon[], p: Vec): boolean => polys.some((q) => pointInPolygon(p, q));
function samples(pl: readonly Vec[], step: number): Vec[] {
  const out: Vec[] = [pl[0]!];
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1]!, b = pl[i]!, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let t = 1; t <= n; t++) out.push([a[0] + ((b[0] - a[0]) * t) / n, a[1] + ((b[1] - a[1]) * t) / n]);
  }
  return out;
}
const distToRing = (p: Vec, r: readonly Vec[]): number => { let d = Infinity; for (let i = 0; i < r.length; i++) d = Math.min(d, distPointSegment(p, r[i]!, r[(i + 1) % r.length]!)); return d; };
const distToPl = (p: Vec, pl: readonly Vec[]): number => { let d = Infinity; for (let i = 1; i < pl.length; i++) d = Math.min(d, distPointSegment(p, pl[i - 1]!, pl[i]!)); return d; };

for (const preset of PRESETS) {
  test(`landfirst: footprint and mains on ${preset} s0–s2`, () => {
    for (const seed of SEEDS) {
      const m = genCached(preset, seed);
      const t0 = performance.now();
      const r = run(m);
      const ms = performance.now() - t0;
      const { fp, A, plaza, citadel } = r;
      const tag = `${preset} ${seed}`;
      // Area within ±1% of A_core (measured on the polygon itself).
      const area = fp.polygon.reduce((t, p) => t + polygonArea(p), 0);
      assert.ok(Math.abs(area / A - 1) <= 0.01, `${tag}: footprint ${area.toFixed(0)} m² vs A_core ${A.toFixed(0)} m²`);
      assert.ok(fp.pieces.length >= 1 && insideFp(fp.polygon, areaCentroid(plaza)), `${tag}: plaza inside the footprint`);
      // Citadel inside.
      if (citadel !== null) {
        seen.citadels++;
        const inter = intersection(citadel, fp.polygon).reduce((t, p) => t + polygonArea(p), 0);
        assert.ok(insideFp(fp.polygon, areaCentroid(citadel)) && inter >= 0.95 * polygonArea(citadel), `${tag}: citadel inside (${(100 * inter / polygonArea(citadel)).toFixed(1)}%)`);
      }
      // Every piece reached by a main (some main sample inside the piece).
      const pts = r.ms.mains.map((mn) => samples(mn.path, 4));
      for (const pc of fp.pieces) assert.ok(pts.some((ps) => ps.some((p) => insideFp(pc.polygon, p))), `${tag}: piece ${pc.id} (${pc.areaM2.toFixed(0)} m², bank ${pc.bank}) reached by no main`);
      // At most MARKET_MAINS_MAX mains end on the plaza; the others end on a main ≥ 30 m from it.
      const onPlaza = r.ms.mains.filter((mn) => distToRing(mn.path[mn.path.length - 1]!, plaza.outer) <= 1);
      assert.ok(onPlaza.length <= MARKET_MAINS_MAX, `${tag}: ${onPlaza.length} mains end on the plaza`);
      for (const mn of r.ms.mains) if (mn.end === "main") assert.ok(distToPl(mn.path[mn.path.length - 1]!, r.ms.mains[mn.joins!]!.path) <= 1, `${tag}: main ${mn.id} ends on main ${mn.joins}`);
      assert.ok(r.ms.mains.length >= Math.min(4, r.routes.length), `${tag}: ${r.ms.mains.length} mains`);
      // No track ends on nothing.
      for (const mn of r.ms.mains) {
        if (mn.track === undefined || mn.track === null) continue;
        seen.tracks++;
        const e = mn.track.path[mn.track.path.length - 1]!;
        const f = m.frame;
        const onFrame = Math.min(Math.abs(e[0] - f.minX), Math.abs(e[0] - f.maxX), Math.abs(e[1] - f.minY), Math.abs(e[1] - f.maxY)) <= 1;
        // Amendment 22 C3 / §13: a track ends only at a farm lot, never on the frame or a route.
        assert.ok(mn.track.endsOn === "farm" && !onFrame, `${tag}: track of main ${mn.id} ends on nothing (${mn.track.endsOn})`);
      }
      seen.tracksCut += r.ms.tracksCut;
      if (new Set(fp.pieces.map((p) => p.bank)).size >= 2) seen.multiBank++;
      seen.bridgeMains += r.ms.mains.filter((mn) => mn.kind === "bridge").length;
      seen.crossings += r.ms.mains.filter((mn) => mn.crossesWater).length;
      // A split footprint without approach routes: every other-bank piece gets its own bridge main.
      const banks = new Set(fp.pieces.map((p) => p.bank)).size;
      if (banks >= 2) {
        const nr = run(m, true);
        const npts = nr.ms.mains.map((mn) => samples(mn.path, 4));
        for (const pc of nr.fp.pieces) assert.ok(npts.some((ps) => ps.some((p) => insideFp(pc.polygon, p))), `${tag} (no routes): piece ${pc.id} reached by no main`);
        const b = nr.ms.mains.filter((mn) => mn.kind === "bridge");
        if (new Set(nr.fp.pieces.map((p) => p.bank)).size >= 2) assert.ok(b.length > 0 && b.every((mn) => mn.crossesWater), `${tag} (no routes): bridge mains cross water`);
        seen.bridgeMains += b.length;
      }
      // Two runs byte-identical.
      const again = run(m);
      const key = (x: ReturnType<typeof run>): string => JSON.stringify({ fp: x.fp.polygon, pieces: x.fp.pieces, mains: x.ms });
      assert.equal(key(again), key(r), `${tag}: two runs differ`);
      splitChecks(tag, m.seed, r);
      console.log(`${tag}: A_core ${(A / 1e6).toFixed(3)} km² fp ${(area / 1e6).toFixed(3)} (${fp.passes} passes), pieces ${fp.pieces.map((p) => `${p.bank}:${(p.areaM2 / 1e3).toFixed(0)}k`).join(" ")}, mains ${r.ms.mains.map((mn) => mn.kind[0] + (mn.end === "plaza" ? "P" : "M") + (mn.crossesWater ? "~" : "")).join(" ")}, routes ${r.routes.length}, tracks cut ${r.ms.tracksCut}, ${ms.toFixed(0)} ms`);
    }
  });
}

/** Step 28c: the recursive block split on the same case (§6.5.1 step 6). */
function splitChecks(tag: string, seed: string, r: ReturnType<typeof run>): void {
  const t0 = performance.now();
  const inp = { fp: r.fp, plaza: r.plaza, market: areaCentroid(r.plaza), mains: r.ms.mains, reserves: r.citadel !== null ? [r.citadel] : [], population: r.population, seed, layer: "town" };
  const s = splitBlocks(inp);
  const ms = performance.now() - t0;
  const ja = junctionAngles(s);
  for (const n of s.nodes) assert.ok(n.degree <= 4, `${tag}: junction ${n.id} of degree ${n.degree} at ${n.at.map((x) => x.toFixed(1))}`);
  // Every block has frontage: some boundary side (> 2 m) runs along a street, lane or the plaza edge.
  const roads = s.edges.filter((e) => e.cls !== "path").map((e) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of e.path) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    return { e, bb: [x0 - e.widthM / 2 - 2, y0 - e.widthM / 2 - 2, x1 + e.widthM / 2 + 2, y1 + e.widthM / 2 + 2] };
  });
  const fronted = (mid: Vec): boolean => roads.some(({ e, bb }) => mid[0] >= bb[0]! && mid[0] <= bb[2]! && mid[1] >= bb[1]! && mid[1] <= bb[3]! && distToPl(mid, e.path) <= e.widthM / 2 + 1.6);
  for (const b of s.blocks) {
    const o = b.polygon.outer;
    const ok = o.some((a, i) => { const c = o[(i + 1) % o.length]!; return Math.hypot(c[0] - a[0], c[1] - a[1]) > 2 && fronted([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]); });
    assert.ok(ok, `${tag}: block ${b.id} (${polygonArea(b.polygon).toFixed(0)} m² at ${areaCentroid(b.polygon).map((x) => x.toFixed(0))}) has no frontage`);
    assert.ok(polygonArea(b.polygon) <= 1.4 * b.maxAreaM2, `${tag}: block ${b.id} ${polygonArea(b.polygon).toFixed(0)} m² > 1.4 × max ${b.maxAreaM2.toFixed(0)}`);
  }
  // No path inside the outline (tracks start on it).
  for (const e of s.edges) {
    if (e.cls !== "path") continue;
    for (const p of samples(e.path, 4)) {
      if (!insideFp(r.fp.polygon, p)) continue;
      const d = Math.min(...r.fp.polygon.flatMap((q) => [q.outer, ...(q.holes ?? [])].map((ring) => distToRing(p, ring))));
      assert.ok(d <= 1, `${tag}: path ${e.id} runs inside the outline (${d.toFixed(1)} m in)`);
    }
  }
  // Square cut ends (Amendment 28): a cut meets the street it lands on at 75-105 degrees (last-resort exceptions <= 2% of cuts).
  {
    const bins = [0, 0, 0, 0, 0, 0]; // <45, 45-60, 60-75, 75-105, 105-120.., see below
    let ends = 0, outside = 0;
    for (const st of s.streets) {
      if (st.role !== "cut" && st.role !== "through") continue;
      for (const k of [0, 1]) {
        const p = k === 0 ? st.pl[0]! : st.pl[st.pl.length - 1]!;
        let q: Vec | null = null;
        for (let i = 1; i < st.pl.length && q === null; i++) { const v = k === 0 ? st.pl[i]! : st.pl[st.pl.length - 1 - i]!; if (Math.hypot(v[0] - p[0], v[1] - p[1]) >= 4) q = v; }
        if (q === null) continue;
        let best: { d: number; tan: Vec } | null = null;
        for (const o of s.streets) {
          if (o === st) continue;
          // A cut and its through continuation are one straight line: not a landing.
          if ((o.role === "cut" || o.role === "through") && [o.pl[0]!, o.pl[o.pl.length - 1]!].some((e) => Math.hypot(e[0] - p[0], e[1] - p[1]) <= 0.6)) continue;
          const c = closestOnPolyline(p, o.pl);
          if (c.d <= 0.6 && (best === null || c.d < best.d)) { const a = o.pl[Math.min(c.seg, o.pl.length - 2)]!, b = o.pl[Math.min(c.seg, o.pl.length - 2) + 1]!; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; best = { d: c.d, tan: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] }; }
        }
        if (best === null) continue;
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const ang = (Math.asin(Math.min(1, Math.abs(((q[0] - p[0]) * best.tan[1] - (q[1] - p[1]) * best.tan[0]) / L))) * 180) / Math.PI;
        ends++;
        bins[ang < 45 ? 0 : ang < 60 ? 1 : ang < 75 ? 2 : ang < 80 ? 3 : ang < 85 ? 4 : 5]!++;
        if (ang < CUT_ANGLE_MIN_DEG - 5) { outside++; if (process.env.DBG) console.log("  low", ang.toFixed(0), st.role, st.cls, k, p.map((x) => x.toFixed(0)).join(","), "len", st.pl.length, "host", s.streets.filter((o) => o !== st && closestOnPolyline(p, o.pl).d <= 0.6).map((o) => o.role + o.cls + closestOnPolyline(p, o.pl).d.toFixed(2)).join(" ")); }
      }
    }
    console.log(`${tag} cut-angle (acute side) <45/45-60/60-75/75-80/80-85/85-90: ${bins.join("/")}; ends ${ends}, outside band ${outside}, last-resort cuts ${s.stats.lastResortAngle}, refused ${s.stats.refusedAngle}, unsplit ${s.stats.unsplit}`);
    assert.ok(s.stats.lastResortAngle <= Math.max(1, 0.02 * s.stats.cuts), `${tag}: ${s.stats.lastResortAngle} last-resort cuts of ${s.stats.cuts}`);
  }
  const key = (x: SplitResult): string => JSON.stringify({ e: x.edges, b: x.blocks, n: x.nodes });
  assert.equal(key(splitBlocks(inp)), key(s), `${tag}: two split runs differ`);
  const j = ja.minAngleDeg.length, u60 = ja.minAngleDeg.filter((a) => a < 60).length, d4 = ja.degree.filter((d) => d === 4).length;
  net.junctions += j; net.fourWay += d4; net.under60.push(j > 0 ? u60 / j : 0); net.blocks += s.blocks.length; net.deadEnds += s.stats.deadEnds; net.throughCuts += s.stats.throughCuts;
  net.streetCuts += s.streets.filter((x) => x.role !== "main" && x.cls === "street" && x.depth >= 0).length; net.laneCuts += s.streets.filter((x) => x.cls === "lane").length;
  const hist = [1, 2, 3, 4].map((d) => ja.degree.filter((x) => x === d).length).join("/");
  console.log(`${tag} split: ${s.blocks.length} blocks, cuts ${s.stats.cuts} (through ${s.stats.throughCuts}, dead ends ${s.stats.deadEnds}, unsplit ${s.stats.unsplit}, degree refusals ${s.stats.refusedDegree}), degree 1/2/3/4 ${hist}, 4-way ${(100 * d4 / Math.max(1, j)).toFixed(1)}%, <60° ${(100 * u60 / Math.max(1, j)).toFixed(1)}%, ${ms.toFixed(0)} ms`);
}

test("landfirst: street net over the cases (4-way share > 0; share under 60° reported)", () => {
  const sorted = [...net.under60].sort((a, b) => a - b);
  const med = sorted.length > 0 ? sorted[Math.floor(sorted.length / 2)]! : 0;
  console.log(`street net: ${JSON.stringify({ ...net, under60: undefined })}, junctions under 60°: median ${(100 * med).toFixed(1)}% (target ≤ 10%), per case ${sorted.map((x) => (100 * x).toFixed(1)).join(" ")}`);
  assert.ok(net.blocks > 0 && net.junctions > 0, "blocks and junctions were made");
  assert.ok(net.fourWay > 0, "some 4-way junctions");
  assert.ok(net.streetCuts > 0 && net.laneCuts > 0 && net.deadEnds > 0, "street cuts, lane cuts and edge lanes were exercised");
});

// Step 30k3: none of the 12 cases above has a footprint that still splits without its approach routes (30k2/32a/32b moved the
// footprints), so the bridge-main case is pinned on the one the sweep found: confluence-town s0 (river-town s4/s5 also bridge).
test("landfirst: bridge mains reach the other-bank piece (confluence-town s0, no routes)", () => {
  const m = genCached("confluence-town", "s0");
  const nr = run(m, true);
  const npts = nr.ms.mains.map((mn) => samples(mn.path, 4));
  assert.ok(new Set(nr.fp.pieces.map((p) => p.bank)).size >= 2, "a multi-bank footprint (exercised)");
  for (const pc of nr.fp.pieces) assert.ok(npts.some((ps) => ps.some((p) => insideFp(pc.polygon, p))), `confluence-town s0 (no routes): piece ${pc.id} reached by no main`);
  const b = nr.ms.mains.filter((mn) => mn.kind === "bridge");
  assert.ok(b.length > 0 && b.every((mn) => mn.crossesWater), "confluence-town s0 (no routes): bridge mains cross water");
  seen.bridgeMains += b.length;
});

test("landfirst: exercised a multi-bank footprint, a bridge main and a citadel", () => {
  console.log(`exercised: ${JSON.stringify(seen)}`);
  assert.ok(seen.multiBank > 0, "a multi-bank footprint");
  assert.ok(seen.bridgeMains > 0, "a bridge main");
  assert.ok(seen.citadels > 0, "a citadel");
  // Amendment 22 C3: towns usually have no farm lot in reach, so tracks are mostly cut back; one of the two cases is exercised.
  assert.ok(seen.tracks + seen.tracksCut > 0, "a track, or a cut-back track, was exercised");
});

// Step 28o (Amendment 22, INV-T3): blocks never vanish. Old code: town s1's crescent block round a churchyard at (10,93) came out of
// the partition as 17 yards in no district; city s0's block at (-464,582) lost its one lot to the wall corridor (dropped, land back-filled).
test("landfirst: block conservation (INV-T3; the old-code losses keep lots of their use)", () => {
    let districted = 0;
  for (const [preset, seed] of [["town", "s1"], ["town", "s0"], ["city", "s0"]] as const) {
    const m = genCached(preset, seed);
    assert.deepEqual(undistrictedLots(m, "town"), [], `${preset} ${seed}: lots in no district`);
    for (const b of Object.values(m.blocks)) if (b.demolishedBy === undefined && polygonArea(b.area as Polygon) >= 200) { assert.ok(b.district !== undefined, `${preset} ${seed}: block ${b.id} in no district`); districted++; }
  }
  assert.ok(districted > 50, "blocks were checked");
  // The crescent block of town s1 moved when 28q's merges changed the calibration: the rule is now position-free (a block is never
  // left with unbuildable gardens only), exercised on the blocks that hold such a garden (28q2).
  let withUnbuildable = 0;
  for (const [preset, seed] of [["town", "s1"], ["town", "s0"], ["city", "s0"]] as const) {
    const m = genCached(preset, seed);
    for (const b of Object.values(m.blocks)) {
      const ls = Object.values(m.lots).filter((l) => l.block === b.id && l.demolishedBy === undefined);
      if (!ls.some((l) => l.tags?.["unbuildable"] === "1")) continue;
      withUnbuildable++;
      assert.ok(ls.some((l) => l.tags?.["unbuildable"] !== "1"), `${preset} ${seed}: block ${b.id} is only unbuildable gardens`);
    }
  }
  assert.ok(withUnbuildable >= 1, "blocks with an unbuildable garden were checked (exercised)");
  // The old-code loss sat at (-464,582) of city s0; the layout moved (32a/32b), so the rule is position-free: no block of city s0 is left
  // without a live lot, and the blocks it has are many (exercised).
  const cm = genCached("city", "s0");
  const blocks200 = Object.values(cm.blocks).filter((b) => b.demolishedBy === undefined && polygonArea(b.area as Polygon) >= 200);
  assert.ok(blocks200.length > 100, "city s0 blocks were checked (exercised)");
  for (const b of blocks200) assert.ok(Object.values(cm.lots).some((l) => l.block === b.id && l.demolishedBy === undefined), `city s0: block ${b.id} keeps no lot`);
});

// Step 29f2 (Amendment 23 C1, Amendment 24 C4): infill lots and suburb ribbons are cut as step 8 series strips.
test("landfirst: infill and ribbon plots keep their household type's frontage range (Amendment 25) (town s0-s2 ribbons, infill on synthetic edges)", () => {
  let ribbons = 0, infillN = 0, bad = 0, total = 0, withHousehold = 0;
  // Amendment 25 supersedes the 6-10 m rule: a plot's frontage lies in its household type's range (TYPE_FRONT_M; merchants, inns
  // and wharf plots are planned wide plots with their own ranges, so they are held to the 3.5-14 m clamp only).
  const outside = (hh: string | undefined, f: number): boolean => { const r = TYPE_FRONT_M[hh ?? ""] ?? [3.5, 14]; return f < r[0]! - 0.3 || f > r[1]! + 0.3; };
  for (const [preset, seed] of [["town", "s0"], ["town", "s1"], ["town", "s2"]] as const) {
    infillTap.lots.length = 0;
    gen(preset, seed);
    const rib = (landFirstTap.last?.plots ?? []).filter((p) => p.ribbon && p.informal !== true);
    for (const p of rib) { ribbons++; total++; if (p.household !== undefined) withHousehold++; if (outside(p.household, p.frontM)) bad++; }
    for (const l of infillTap.lots) { infillN++; total++; if (l.household !== undefined) withHousehold++; if (outside(l.household, l.frontM)) bad++; }
  }
  // Infill is rare in generated towns (a connectivity-guard exception), so it is also cut on synthetic edges: a straight
  // 120 m lane and a curved 90 m street, no obstacles.
  infillTap.lots.length = 0;
  const curve: Vec[] = Array.from({ length: 10 }, (_, i): Vec => [i * 10, 0.02 * (i * 10) ** 2 / 10]);
  const edges = [{ id: 1, path: [[0, 0], [120, 0]] as Vec[], width: 6, cls: "lane", role: undefined }, { id: 2, path: curve, width: 8, cls: "street", role: undefined }] as never[];
  const res = infill({
    g: { live: () => edges } as never, edges, dimsAt: () => ({ width: [8, 12], depth: [20, 32] }) as never,
    wealthAt: () => 0.4, rankAt: () => 3, seed: "s0", layer: "town", blockers: [], walls: [], existing: [], blocks: [],
    rngFor: (id) => streamFor("s0", "town", "infill", String(id)), budget: 1000,
  });
  for (const l of res.lots) { infillN++; total++; if (l.household !== undefined) withHousehold++; if (outside(l.household, l.frontM)) bad++; }
  console.log(`infill/ribbon widths: ribbons ${ribbons}, infill ${infillN}, outside type range ${bad}/${total}, with household ${withHousehold}`);
  assert.ok(ribbons > 0, "exercised ribbon plots");
  assert.ok(infillN > 0, "exercised infill lots");
  assert.equal(withHousehold, total, "every plot carries its slot's household");
  assert.ok(bad <= 0.01 * total, `${bad} of ${total} outside their household type's frontage range`);
});
