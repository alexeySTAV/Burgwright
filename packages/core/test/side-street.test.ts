// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 22 (Amendment 3, C2): sideStreet's bbox prefilter returns exactly what the unfiltered scan returns.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Polygon, ReadonlyModel } from "../src/model/types.ts";
import { distPointSegment } from "../src/geom/predicates.ts";
import { sideStreet } from "../src/derive/buildings.ts";
import { lcg } from "./testrng.ts";

type P = [number, number];
function scan(edges: Record<string, { path: P[] }>, area: Polygon, frontageId: string): P[] | null {
  const r = area.outer;
  for (const id of Object.keys(edges).sort()) {
    if (id === frontageId) continue;
    const path = edges[id]!.path;
    if (path.length < 2) continue;
    for (let i = 0; i < r.length; i++) {
      const a = r[i]!, b = r[(i + 1) % r.length]!;
      const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      let d = Infinity;
      for (let k = 1; k < path.length; k++) d = Math.min(d, distPointSegment(m, path[k - 1]! as never, path[k]! as never));
      if (d <= 0.5) return path;
    }
  }
  return null;
}

test("sideStreet equals the unfiltered scan; hits and misses both occur", () => {
  const rnd = lcg(7);
  let hits = 0, misses = 0;
  for (let t = 0; t < 60; t++) {
    const edges: Record<string, { path: P[] }> = {};
    for (let e = 0; e < 40; e++) {
      const x = Math.round(rnd() * 200), y = Math.round(rnd() * 200);
      edges[`e${String(e).padStart(2, "0")}`] = { path: [[x, y], [x + Math.round(rnd() * 60) - 30, y], [x + 10, y + Math.round(rnd() * 60) - 30]] };
    }
    const x = Math.round(rnd() * 200), y = Math.round(rnd() * 200);
    const area: Polygon = { outer: [[x, y], [x + 20, y], [x + 20, y + 15], [x, y + 15]] };
    // Make half of the lots sit exactly on an edge of the first street so hits happen.
    if (t % 2 === 0) edges["e05"]!.path = [[x - 5, y + 15], [x + 30, y + 15]];
    const model = { streetEdges: edges } as unknown as ReadonlyModel;
    const got = sideStreet(model, area, "e01");
    assert.deepEqual(got, scan(edges, area, "e01"));
    if (got) hits++; else misses++;
  }
  assert.ok(hits > 10 && misses > 5, `hits ${hits}, misses ${misses}`);
});
