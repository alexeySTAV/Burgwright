// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 28g (§13 "Street net"): degree <= 4; the median share of junctions with an angle under 60 degrees <= 10%;
// at most MARKET_MAINS_MAX mains end on the plaza; no track outside the outline ends on nothing. The test also
// asserts it exercised tracks and 4-way junctions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dist, distPointSegment } from "@burgwright/core/geom";
import type { Vec } from "@burgwright/core/geom";
import type { Settlement, ReadonlyModel } from "@burgwright/core";
import { townOutlineMask } from "../src/shared/outline.ts";
import { MARKET_MAINS_MAX } from "../src/tuning.ts";
import { genCached, run } from "./landfirst-input.ts";
import { deadEnds } from "./served.ts";
import { classDips } from "./classdip.ts";

const PRESETS = ["town", "river-town", "port-town", "city"];
const SEEDS = Array.from({ length: Number(process.env["BURGWRIGHT_SWEEP_SEEDS"] ?? 20) }, (_, i) => `s${i}`);

function net(m: Settlement): { degMax: number; fourWay: number; junctions: number; sharp: number; tracks: number; nowhere: string[] } {
  const edges = Object.values(m.streetEdges).filter((e) => e.demolishedBy === undefined && e.layer === "town");
  const inc = new Map<string, typeof edges>();
  for (const e of edges) for (const n of [e.from, e.to]) (inc.get(n) ?? inc.set(n, []).get(n)!).push(e);
  const dirAway = (e: (typeof edges)[number], n: string): number => {
    const p = e.from === n ? e.path : [...e.path].reverse();
    const o = p[0]!;
    let q = p[p.length - 1]!, acc = 0;
    for (let i = 1; i < p.length; i++) { acc += dist(p[i - 1]!, p[i]!); if (acc >= 12) { q = p[i]!; break; } }
    return Math.atan2(q[1] - o[1], q[0] - o[0]);
  };
  let degMax = 0, fourWay = 0, junctions = 0, sharp = 0;
  for (const [n, es] of inc) {
    degMax = Math.max(degMax, es.length);
    if (es.length === 4) fourWay++;
    if (es.length < 3) continue;
    void n;
    junctions++;
    const ds = es.map((e) => dirAway(e, n)).sort((a, b) => a - b);
    let minA = Infinity;
    for (let i = 0; i < ds.length; i++) minA = Math.min(minA, (i + 1 < ds.length ? ds[i + 1]! : ds[0]! + 2 * Math.PI) - ds[i]!);
    if (minA < Math.PI / 3) sharp++;
  }
  // Tracks (class path) outside the outline: the far end of each must be a non-leaf node, a frame/gate node,
  // or have a lot within 30 m.
  const outline = townOutlineMask(m as unknown as ReadonlyModel, "town", 8);
  const inside = (p: Vec): boolean => {
    if (outline === null) return false;
    const { g, mask } = outline;
    const i = Math.floor((p[0] - g.x0) / g.s), j = Math.floor((p[1] - g.y0) / g.s);
    return i >= 0 && j >= 0 && i < g.nx && j < g.ny && mask[j * g.nx + i] === 1;
  };
  const lots = Object.values(m.lots).filter((l) => l.demolishedBy === undefined);
  const nearLot = (p: Vec): boolean => lots.some((l) => { const r = l.area.outer; for (let i = 0; i < r.length; i++) if (distPointSegment(p, r[i]! as Vec, r[(i + 1) % r.length]! as Vec) <= 30) return true; return false; });
  let tracks = 0;
  const nowhere: string[] = [];
  for (const e of edges) {
    if (e.class !== "path") continue;
    const mid = e.path[Math.floor(e.path.length / 2)]!;
    if (inside(mid as Vec)) continue;
    tracks++;
    for (const n of [e.from, e.to]) {
      if ((inc.get(n)?.length ?? 0) !== 1) continue;
      const nd = m.streetNodes[n]!;
      const f = m.frame, a = nd.at as Vec;
      const onFrame = Math.min(Math.abs(a[0] - f.minX), Math.abs(a[0] - f.maxX), Math.abs(a[1] - f.minY), Math.abs(a[1] - f.maxY)) <= 1;
      if (onFrame) { nowhere.push(`${e.id}@${n} (frame)`); continue; }
      if (["frameEdge", "gate", "landing", "bridgeHead"].includes(nd.type ?? "") || inside(nd.at as Vec) || nearLot(nd.at as Vec)) continue;
      nowhere.push(`${e.id}@${n}`);
    }
  }
  return { degMax, fourWay, junctions, sharp, tracks, nowhere };
}

let totalTracks = 0, routeCrossings = 0, routesWalked = 0, cutBackTracks = 0;
const allShares: number[] = [];
for (const preset of PRESETS) {
  test(`streetnet: ${preset}`, () => {
    let fourWay = 0;
    const shares: number[] = [];
    for (const seed of SEEDS) {
      const m = genCached(preset, seed);
      const tag = `${preset} ${seed}`;
      const r = net(m);
      assert.ok(r.degMax <= 4, `${tag}: junction of degree ${r.degMax}`);
      assert.deepEqual(r.nowhere, [], `${tag}: track ends on nothing`);
      assert.deepEqual(deadEnds(m).into, [], `${tag}: dead-end chain into empty land`);
      const dip = classDips(m);
      assert.deepEqual(dip.dips, [], `${tag}: class dip on an approach route`);
      routesWalked += dip.routes; routeCrossings += dip.crossingRoutes;
      const ms = run(m).ms.mains;
      cutBackTracks += ms.filter((mn) => mn.kind === "field" && mn.track === null).length;
      for (const mn of ms) if (mn.track != null) assert.equal(mn.track.endsOn, "farm", `${tag}: track ends on ${mn.track.endsOn}`);
      const onPlaza = ms.filter((mn) => mn.end === "plaza").length;
      assert.ok(onPlaza <= MARKET_MAINS_MAX, `${tag}: ${onPlaza} mains on the plaza`);
      shares.push(r.junctions === 0 ? 0 : r.sharp / r.junctions);
      totalTracks += r.tracks; fourWay += r.fourWay;
    }
    allShares.push(...shares);
    console.log(`${preset}: under-60 shares ${shares.map((x) => x.toFixed(3)).join(" ")}, tracks so far ${totalTracks}`);
    assert.ok(fourWay > 0, `${preset}: no 4-way junction exercised`);
  });
}

test("streetnet: tracks and dead-end rules were exercised", () => {
  assert.ok(totalTracks > 0 || cutBackTracks > 0, "no track outside the outline in any preset");
  assert.ok(cutBackTracks > 0, "no cut-back track exercised");
  assert.ok(routesWalked > 0 && routeCrossings > 0, `class dip: walked ${routesWalked} routes, ${routeCrossings} with a crossing`);
  // The sweep median over all town presets and city (§13), not per preset.
  assert.ok(allShares.length > 0, "no settlement was measured (the per-preset tests above failed before recording)");
  allShares.sort((a, b) => a - b);
  const med = allShares[Math.floor(allShares.length / 2)]!;
  assert.ok(med <= 0.1, `median share of junctions under 60 deg ${med.toFixed(3)} over ${allShares.length} settlements`);
});
