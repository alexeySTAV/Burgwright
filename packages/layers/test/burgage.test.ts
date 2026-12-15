// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Burgage plot layer, step 34a (M2 §6.5.9): demand rank and fronted runs on product street graphs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { streamFor } from "@burgwright/core";
import { burgage, frontageRuns, rankModel } from "../src/shared/burgage/index.ts";
import type { StreetInput } from "../src/shared/burgage/index.ts";
import { BURGAGE_RANK_BREAKS_M } from "../src/tuning.ts";
import { streetInputFor } from "./burgage-adapter.ts";

const CASES = ["town", "walled-town", "river-town"].flatMap((p) => ["s0", "s1", "s2"].map((s) => [p, s] as const));
const RADIUS = 800;
const streamsOf = (seed: string) => (...path: (string | number)[]) => streamFor(seed, "town", "burgage", ...path);

const cache = new Map<string, StreetInput>();
function input(p: string, s: string): StreetInput {
  const k = `${p}/${s}`;
  let v = cache.get(k);
  if (v === undefined) { v = streetInputFor(p, s); cache.set(k, v); }
  return v;
}

test("burgage: all four ranks fronted, market frontage first, on town, walled-town and river-town s0-s2", () => {
  for (const [p, s] of CASES) {
    const i = input(p, s);
    const { runs } = frontageRuns(i, streamsOf(s));
    const ranks = new Set(runs.map((r) => r.rank));
    for (const r of [0, 1, 2, 3, 4]) assert.ok(ranks.has(r as 0), `${p} ${s}: rank ${r} has no fronted run`);
    assert.equal(runs[0]!.rank, 0, `${p} ${s}: market frontage is not first`);
    assert.ok(runs.every((r) => r.cls !== "path"), `${p} ${s}: a path was fronted`);
    const res = burgage(i, streamsOf(s));
    assert.ok(res.counts.marketFrontM > 0, `${p} ${s}: marketFrontM`);
    const mkLen = i.edges.filter((e) => e.cls === "market").map((e) => e.path.slice(1).reduce((b, q, k) => b + Math.hypot(q[0] - e.path[k]![0], q[1] - e.path[k]![1]), 0)).filter((l) => l >= 6).reduce((a, l) => a + l, 0);
    assert.ok(Math.abs(res.counts.marketFrontM - 2 * mkLen) < 1e-6, `${p} ${s}: market frontage is continuous on both sides`);
    assert.equal(res.counts.edgesFronted + res.counts.edgesUnfronted, i.edges.length);
    assert.ok(res.counts.edgesFronted > 0 && res.counts.edgesUnfronted > 0, `${p} ${s}: fronted/unfronted both exercised`);
  }
});

/** Synthetic exemplar-sized town: 24 spokes and rings every 100 m out to `radius`, market at the centre (street length grows with distance as in a real town). */
function radialTown(radius: number): StreetInput {
  const SP = 24, edges: StreetInput["edges"] = [];
  const at = (r: number, k: number): [number, number] => [Math.round(r * Math.cos((2 * Math.PI * k) / SP) * 10) / 10, Math.round(r * Math.sin((2 * Math.PI * k) / SP) * 10) / 10];
  for (let r = 100; r <= radius; r += 100) for (let k = 0; k < SP; k++) {
    edges.push({ id: `ring${r}.${k}`, cls: "street", path: [at(r, k), at(r, (k + 1) % SP)] });
    edges.push({ id: `spoke${r}.${k}`, cls: r <= 300 ? "main" : "lane", path: [r === 100 ? [0, 0] : at(r - 100, k), at(r, k)] });
  }
  return { edges, market: [0, 0], reserved: [], landmarks: [], era: { from: 1100 } };
}

test("burgage: rank breaks on an exemplar-sized town are within 15% of B1's", () => {
  const m = rankModel(radialTown(RADIUS));
  console.log(`exemplar-sized fixture: radial town, radius ${RADIUS} m, 24 spokes; breaks ${m.breaks.map(Math.round).join("/")} vs B1 ${BURGAGE_RANK_BREAKS_M.join("/")}`);
  m.breaks.forEach((b, k) => assert.ok(Math.abs(b / BURGAGE_RANK_BREAKS_M[k]! - 1) <= 0.15, `break ${k} = ${b.toFixed(0)} vs ${BURGAGE_RANK_BREAKS_M[k]}`));
});

test("burgage: product towns' breaks reported (their street length is skewed to the near rings, so breaks run below B1's)", () => {
  const rows: string[] = [];
  for (const [p, s] of CASES) rows.push(`${p}/${s}: ${rankModel(input(p, s)).breaks.map(Math.round).join("/")}`);
  console.log(rows.join("  "));
});

test("burgage: breaks scale with the settlement (a 10x settlement still has all four ranks)", () => {
  const i = input("town", "s0");
  const big: StreetInput = { ...i, market: [i.market[0] * 10, i.market[1] * 10], edges: i.edges.map((e) => ({ ...e, path: e.path.map((q): [number, number] => [q[0] * 10, q[1] * 10]) })) };
  const ranks = new Set(frontageRuns(big, streamsOf("s0")).runs.map((r) => r.rank));
  assert.equal(ranks.size, 5);
});

test("burgage: same input gives identical JSON", () => {
  const i = input("river-town", "s0");
  const a = JSON.stringify([burgage(i, streamsOf("s0")), frontageRuns(i, streamsOf("s0")).runs]);
  assert.equal(JSON.stringify([burgage(i, streamsOf("s0")), frontageRuns(i, streamsOf("s0")).runs]), a);
});
