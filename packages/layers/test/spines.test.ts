// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 §13 Spines (amendment 5): from each bridge's far bridgehead and from the citadel, a path of
// street-class-or-wider edges reaches the main market; counted over all seeds (0 fails).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Settlement } from "@burgwright/core";
import { SEEDS, gen } from "./sweep.ts";

const WIDE = new Set(["street", "avenue", "boulevard", "highway", "quay"]);
const d = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);

function segD(p: readonly number[], a: readonly number[], b: readonly number[]): number {
  const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0]! - a[0]!) * dx + (p[1]! - a[1]!) * dy) / l2));
  return d(p, [a[0]! + t * dx, a[1]! + t * dy]);
}

/** True if `from` reaches a node of a market-place edge over street-or-wider edges (bridges included). */
function reachesMarket(m: Settlement, from: string, anyClass = false): boolean {
  const edges = Object.values(m.streetEdges).filter((e) => anyClass || WIDE.has(e.class) || e.crossing !== undefined);
  const goal = new Set<string>();
  for (const e of Object.values(m.streetEdges)) if (e.name === "Market Place") { goal.add(e.from); goal.add(e.to); }
  const seen = new Set([from]);
  const stack = [from];
  while (stack.length > 0) {
    const n = stack.pop()!;
    if (goal.has(n)) return true;
    for (const e of edges) {
      const o = e.from === n ? e.to : e.to === n ? e.from : null;
      if (o !== null && !seen.has(o)) { seen.add(o); stack.push(o); }
    }
  }
  return false;
}

test("spines: bridges and the citadel reach the main market over main streets", () => {
  let skipped = 0, bridgeSpines = 0, citadelSpines = 0, bridgeStreets = 0;
  const bad: string[] = [];
  for (const preset of ["town", "river-town", "walled-town", "city", "ward-town", "ward-city"]) {
    for (const seed of SEEDS) {
      const m = gen(preset, seed);
      const market = Object.values(m.landmarks).find((l) => l.type === "market");
      assert.ok(market !== undefined, `${preset} ${seed}: market`);
      for (const b of Object.values(m.streetEdges).filter((e) => e.crossing?.type === "bridge")) {
        // Skip the inner half of an island crossing: judged from its far end.
        const ends = [b.from, b.to].sort((x, y) => d(m.streetNodes[y]!.at, market.at) - d(m.streetNodes[x]!.at, market.at));
        const far = ends[0]!;
        // The bridgehead the spine starts from is the one whose path runs over the bridge (the farther one unless the market lies on its bank), so either end may reach.
        // The inner half of an island crossing is judged through its outer half; a bridge whose far bank is cut off from the market at any class is not a spine.
        if (ends.some((n) => m.streetNodes[n]!.type === "junction") || !reachesMarket(m, far, true)) { skipped++; continue; }
        if (reachesMarket(m, far) || reachesMarket(m, ends[1]!)) bridgeSpines++; else bad.push(`${preset} ${seed} bridge ${b.id}`);
      }
      if (Object.values(m.landmarks).some((l) => l.type === "castle")) {
        const castle = Object.values(m.landmarks).find((l) => l.type === "castle")!;
        const nodes = Object.values(m.streetNodes).filter((n) => Object.values(m.streetEdges).some((e) => e.from === n.id || e.to === n.id));
        const ring = castle.footprint!.outer;
        const dr = (p: readonly number[]): number => Math.min(...ring.map((a, i) => segD(p, a, ring[(i + 1) % ring.length]!)));
        const near = nodes.reduce((a, n) => (dr(n.at) < dr(a.at) ? n : a));
        if (reachesMarket(m, near.id)) citadelSpines++; else bad.push(`${preset} ${seed} citadel`);
      }
      if (preset === "ward-city" && Object.values(m.streetEdges).some((e) => e.name === "Bridge Street")) bridgeStreets++;
    }
  }
  assert.ok(skipped < bridgeSpines, `too many skipped bridges (${skipped} vs ${bridgeSpines})`);
  assert.ok(bridgeSpines > 0, "bridge spines exercised");
  assert.ok(citadelSpines > 0, "citadel spines exercised");
  assert.ok(bridgeStreets > 0, 'a ward-city street named "Bridge Street"');
  assert.deepEqual(bad.slice(0, 10), [], `${bad.length} unreachable`);
});
