// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Pruning (M2 §6.5.1 step 7): graph distances from a centre node, lot selection outside-in, and removal
// of dead-end streets left without lots and without a through role.
import { dist } from "@burgwright/core/geom";
import type { Vec } from "@burgwright/core/geom";
import { areaCentroid } from "@burgwright/core/geom";
import { arcLengths } from "../geom2/util.ts";
import { PROBE } from "../probe.ts";
import type { EdgeRole, StreetGraph } from "./graph.ts";
import type { LotOut } from "./lots.ts";

/** Shortest-path distance (m) from `from` to every node over live edges (Dijkstra, ties by id). */
export function nodeDistances(g: StreetGraph, from: number): Map<number, number> {
  const adj = new Map<number, { to: number; w: number }[]>();
  for (const e of g.live()) {
    const w = arcLengths(e.path).at(-1)!;
    (adj.get(e.a) ?? adj.set(e.a, []).get(e.a)!).push({ to: e.b, w });
    (adj.get(e.b) ?? adj.set(e.b, []).get(e.b)!).push({ to: e.a, w });
  }
  const d = new Map<number, number>([[from, 0]]);
  const done = new Set<number>();
  const open: number[] = [from];
  while (open.length > 0) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) {
      const a = d.get(open[i]!)!, b = d.get(open[bi]!)!;
      if (a < b || (a === b && open[i]! < open[bi]!)) bi = i;
    }
    const u = open.splice(bi, 1)[0]!;
    if (PROBE !== null) PROBE.count("dijkstra.pops", 1);
    if (done.has(u)) continue;
    done.add(u);
    for (const { to, w } of adj.get(u) ?? []) {
      const nd = d.get(u)! + w;
      if (nd < (d.get(to) ?? Infinity)) {
        d.set(to, nd);
        open.push(to);
      }
    }
  }
  return d;
}

/** Lots ordered inside-out: graph distance of their frontage edge, then distance to `focus`, then index. */
export function insideOut(g: StreetGraph, lots: readonly LotOut[], centreNode: number, focus: Vec): number[] {
  const d = nodeDistances(g, centreNode);
  const key = lots.map((l) => {
    const e = g.edges[l.edge]!;
    const c = areaCentroid(l.poly);
    const ge = Math.min(d.get(e.a) ?? Infinity, d.get(e.b) ?? Infinity);
    return { ge: Number.isFinite(ge) ? ge + dist(c, g.nodes[d.get(e.a)! <= (d.get(e.b) ?? Infinity) ? e.a : e.b]!.at) : 1e12, eu: dist(c, focus) };
  });
  return lots.map((_, i) => i).sort((a, b) => key[a]!.ge - key[b]!.ge || key[a]!.eu - key[b]!.eu || a - b);
}

/** Removes dead-end edges without lots whose role is not in `keep`, repeatedly. */
export function pruneStreets(g: StreetGraph, usedEdges: ReadonlySet<number>, keep: ReadonlySet<EdgeRole>): number {
  let removed = 0;
  for (;;) {
    const deg = g.degrees();
    let did = false;
    for (const e of g.live()) {
      if (usedEdges.has(e.id) || keep.has(e.role) || e.crossing !== undefined) continue;
      if (g.nodes[e.a]!.type === "gate" || g.nodes[e.b]!.type === "gate") continue;
      const leafA = (deg.get(e.a) ?? 0) === 1 && g.nodes[e.a]!.type !== "frameEdge";
      const leafB = (deg.get(e.b) ?? 0) === 1 && g.nodes[e.b]!.type !== "frameEdge";
      if (leafA || leafB) {
        g.kill(e.id);
        removed++;
        did = true;
      }
    }
    if (!did) return removed;
  }
}
