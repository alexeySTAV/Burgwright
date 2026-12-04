// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 28b test input: the land-first footprint and mains run on a generated model's site, market plaza,
// citadel and approach routes (the modules are not yet wired into organic.streets).
import { streamFor } from "@burgwright/core";
import type { LayerContext, Settlement } from "@burgwright/core";
import { areaCentroid } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { makeSite } from "../src/shared/site.ts";
import { coreArea, footprint } from "../src/shared/landfirst/footprint.ts";
import { mains } from "../src/shared/landfirst/mains.ts";
import { sizePlan } from "../src/size/model.ts";

/** Approach routes: chains of role=approach edges from each frame node to the market's nearest node. */
export function approaches(m: Settlement, market: Vec): Vec[][] {
  const edges = Object.keys(m.streetEdges).sort().map((k) => m.streetEdges[k]!).filter((e) => e.layer === "town" && e.tags?.["role"] === "approach" && e.demolishedBy === undefined);
  const at = (id: string): Vec => m.streetNodes[id]!.at as Vec;
  const adj = new Map<string, { to: string; e: (typeof edges)[number] }[]>();
  for (const e of edges) {
    for (const [a, b] of [[e.from, e.to], [e.to, e.from]] as const) { let l = adj.get(a); if (l === undefined) adj.set(a, (l = [])); l.push({ to: b, e }); }
  }
  const nodes = [...adj.keys()].sort();
  // Sources: every approach node near the market (approaches end on the plaza ring, not on one node).
  const dm = (n: string): number => Math.hypot(at(n)[0] - market[0], at(n)[1] - market[1]);
  const near = Math.min(...nodes.map(dm)) + 60;
  const srcs = nodes.filter((n) => dm(n) <= near);
  const dist = new Map<string, number>(srcs.map((n) => [n, 0])), prev = new Map<string, { n: string; e: (typeof edges)[number] }>();
  const open = new Set(srcs);
  while (open.size > 0) {
    const u = [...open].sort((a, b) => dist.get(a)! - dist.get(b)! || (a < b ? -1 : 1))[0]!;
    open.delete(u);
    for (const { to, e } of adj.get(u) ?? []) {
      let L = 0;
      for (let i = 1; i < e.path.length; i++) L += Math.hypot(e.path[i]![0] - e.path[i - 1]![0], e.path[i]![1] - e.path[i - 1]![1]);
      const nd = dist.get(u)! + L;
      if (nd < (dist.get(to) ?? Infinity)) { dist.set(to, nd); prev.set(to, { n: u, e }); open.add(to); }
    }
  }
  const f = m.frame;
  const onFrame = (p: Vec): boolean => Math.abs(p[0] - f.minX) < 1 || Math.abs(p[0] - f.maxX) < 1 || Math.abs(p[1] - f.minY) < 1 || Math.abs(p[1] - f.maxY) < 1;
  const out: Vec[][] = [];
  for (const n of nodes) {
    if (!onFrame(at(n)) || !dist.has(n)) continue;
    const pl: Vec[] = [at(n)];
    for (let cur = n; prev.has(cur); ) {
      const p = prev.get(cur)!;
      const path = (p.e.from === cur ? p.e.path : [...p.e.path].reverse()) as Vec[];
      pl.push(...path.slice(1));
      cur = p.n;
    }
    out.push(pl);
  }
  return out;
}

/** `noRoutes`: run without approach routes (field and bridge mains only), to exercise bridge mains on a split footprint. */
export function run(m: Settlement, noRoutes = false) {
  const L = m.layers.find((l) => l.id === "town")!;
  const P = (L.params as { population: number }).population;
  const shanty = (L.params as { shanty?: boolean }).shanty === true;
  const site = makeSite({ frame: m.frame, below: m } as unknown as LayerContext);
  const lms = Object.keys(m.landmarks).sort().map((k) => m.landmarks[k]!);
  const mk = lms.find((l) => l.type === "market")!;
  const plaza: Polygon = mk.lot !== undefined && mk.lot !== null && m.lots[mk.lot] !== undefined ? (m.lots[mk.lot]!.area as Polygon) : { outer: [[mk.at[0] - 20, mk.at[1] - 20], [mk.at[0] + 20, mk.at[1] - 20], [mk.at[0] + 20, mk.at[1] + 20], [mk.at[0] - 20, mk.at[1] + 20]] };
  const market = areaCentroid(plaza);
  const castle = lms.find((l) => l.type === "castle" && l.footprint !== undefined);
  const citadel = castle !== undefined ? (castle.footprint as Polygon) : null;
  const routes = noRoutes ? [] : approaches(m, market);
  const A = coreArea(sizePlan(P, "town", { shanty }));
  const fp = footprint(site, plaza, citadel, A, streamFor(m.seed, "town", "footprint"), { approaches: routes });
  const ms = mains({ site, fp, plaza, market, approaches: routes, population: P, rng: streamFor(m.seed, "town", "mains") });
  return { fp, ms, A, plaza, citadel, routes, site, population: P };
}

