// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Served streets and bridges (M2 §6.4, §6.5.1 step 9; amendment 7): after lot selection, non-approach
// street edges without a kept lot near their midpoint are removed (dead ends first, repeatedly; an edge
// stays only if removing it would cut off an edge that carries lots), and a town bridge that does not
// land among houses on both banks is removed. Main streets, spines and crossing-role retags get no
// exemption; approach routes are kept.
import { dist } from "@burgwright/core/geom";
import type { Vec } from "@burgwright/core/geom";
import { arcLengths, pointAt } from "../geom2/util.ts";
import { BRIDGE_LOT_REACH, STREET_LOT_REACH } from "../tuning.ts";
import { dropOrphanCrossings } from "./approach.ts";
import type { GEdge, StreetGraph } from "./graph.ts";
import { removeIsland } from "./walls.ts";

/** An edge that belongs to an approach route (kept): a routed approach/main edge, or an approach crossing. */
export function isApproachEdge(e: GEdge): boolean {
  if (e.crossing !== undefined) return e.depth === 0;
  return e.route !== undefined && (e.role === "approach" || e.role === "main");
}

export interface ServedOptions {
  marketNode: number;
  /** Centroids of the kept (non-yard) lots, with the edge each fronts (lots on dead edges stop counting). */
  lotPoints: readonly { at: Vec; edge: number }[];
  /** Edges of special sites (market, temple): a bridge whose removal would strand one is kept. */
  fixed: ReadonlySet<number>;
  /** Edges that lots (any kind) or special sites front: never removed. */
  carry: ReadonlySet<number>;
  debug?(msg: string, fields: Record<string, unknown>): void;
}

class PointGrid {
  private readonly cells = new Map<string, Vec[]>();
  private readonly cell: number;
  constructor(pts: readonly Vec[], cell: number) {
    this.cell = cell;
    for (const p of pts) {
      const k = `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`;
      (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(p);
    }
  }
  near(p: Vec, r: number): boolean {
    const cx = Math.floor(p[0] / this.cell), cy = Math.floor(p[1] / this.cell);
    const n = Math.ceil(r / this.cell);
    for (let dx = -n; dx <= n; dx++) for (let dy = -n; dy <= n; dy++) for (const q of this.cells.get(`${cx + dx},${cy + dy}`) ?? []) if (dist(p, q) <= r) return true;
    return false;
  }
}

export const midpointOf = (e: GEdge): Vec => {
  const cum = arcLengths(e.path);
  return pointAt(e.path, cum[cum.length - 1]! / 2, cum).pt;
};

/** Runs the pruning; returns counts of removed streets and bridges and of exceptions kept for connectivity. */
export function pruneUnserved(g: StreetGraph, o: ServedOptions): { streets: number; bridges: number; exceptions: number } {
  let grid = new PointGrid([], STREET_LOT_REACH);
  let bgrid = new PointGrid([], BRIDGE_LOT_REACH);
  const refresh = (): void => {
    const pts = o.lotPoints.filter((l) => g.edges[l.edge]!.alive).map((l) => l.at);
    grid = new PointGrid(pts, STREET_LOT_REACH);
    bgrid = new PointGrid(pts, BRIDGE_LOT_REACH);
  };
  refresh();
  let changed = false;
  const fails = (e: GEdge): boolean => e.alive && e.crossing === undefined && !isApproachEdge(e) && !o.carry.has(e.id) && !grid.near(midpointOf(e), STREET_LOT_REACH);
  // Edges whose loss would be a disconnection: those carrying lots, approach routes and surviving bridges.
  const needed = (e: GEdge): boolean => o.carry.has(e.id) || isApproachEdge(e) || e.crossing !== undefined;
  const reachable = (): { inMarket: Set<number>; frame: Set<number> } => {
    const adj = new Map<number, number[]>();
    for (const e of g.live()) {
      (adj.get(e.a) ?? adj.set(e.a, []).get(e.a)!).push(e.b);
      (adj.get(e.b) ?? adj.set(e.b, []).get(e.b)!).push(e.a);
    }
    const seen = new Set<number>([o.marketNode]);
    const stack = [o.marketNode];
    while (stack.length > 0) for (const v of adj.get(stack.pop()!) ?? []) if (!seen.has(v)) { seen.add(v); stack.push(v); }
    // Components that touch the frame edge are exempt from INV-07 (roads leaving the map).
    const frame = new Set<number>();
    for (const n of g.nodes) {
      if (n.type !== "frameEdge" || seen.has(n.id) || !adj.has(n.id)) continue;
      frame.add(n.id);
      const st = [n.id];
      while (st.length > 0) for (const v of adj.get(st.pop()!) ?? []) if (!frame.has(v)) { frame.add(v); st.push(v); }
    }
    return { inMarket: seen, frame };
  };
  const ok = (): boolean => {
    const { inMarket, frame } = reachable();
    return g.live().every((e) => !needed(e) || inMarket.has(e.a) || frame.has(e.a));
  };
  const out = { streets: 0, bridges: 0, exceptions: 0 };
  const kept = new Set<number>();
  for (let round = 0; round < 50; round++) {
    let did = false;
    // Dead ends first, repeatedly.
    for (let again = true; again;) {
      again = false;
      const deg = g.degrees();
      for (const e of g.live()) {
        if (!fails(e)) continue;
        const leaf = (n: number): boolean => (deg.get(n) ?? 0) === 1 && g.nodes[n]!.type !== "frameEdge";
        if (leaf(e.a) || leaf(e.b)) { g.kill(e.id); out.streets++; again = true; did = true; deg.set(e.a, (deg.get(e.a) ?? 1) - 1); deg.set(e.b, (deg.get(e.b) ?? 1) - 1); }
      }
    }
    // Then the rest, unless removing one disconnects something that carries lots.
    for (const e of g.live()) {
      if (!fails(e) || kept.has(e.id)) continue;
      g.kill(e.id);
      if (ok()) { out.streets++; did = true; } else { g.revive(e.id); kept.add(e.id); out.exceptions++; o.debug?.("served: street kept for connectivity", { edge: e.id }); }
    }
    // Town bridges must land among houses on both banks.
    for (const e of g.live()) {
      if (e.crossing?.type !== "bridge" || isApproachEdge(e)) continue;
      const at = (n: number): boolean => bgrid.near(g.nodes[n]!.at, BRIDGE_LOT_REACH);
      // A bridgehead whose street was pruned leaves the bridge in open land: that fails too.
      const open = (n: number): boolean => g.nodes[n]!.type !== "frameEdge" && g.edgesAt(n).filter((x) => x.id !== e.id).length === 0;
      if (at(e.a) && at(e.b) && !open(e.a) && !open(e.b)) continue;
      if (kept.has(e.id)) continue;
      g.kill(e.id);
      // A bridge that is the only link to lots on its far bank stays (INV-07), logged.
      if (!ok()) {
        // The bridge is the only link to a district: removing it takes the cut-off district with it, unless that
        // district holds an approach route or a special site (market, temple, castle), which stays (exception).
        const r = reachable();
        const cut = g.live().filter((x) => !r.inMarket.has(x.a) && !r.frame.has(x.a));
        if (cut.some((x) => isApproachEdge(x) || o.fixed.has(x.id) || x.crossing !== undefined && x.id !== e.id)) { g.revive(e.id); kept.add(e.id); out.exceptions++; o.debug?.("served: bridge kept for connectivity", { edge: e.id }); continue; }
        removeIsland(g, o.marketNode);
        out.bridges++; did = true; changed = true;
        o.debug?.("served: bridge removed with the district it served", { edge: e.id, edges: cut.length });
        continue;
      }
      out.bridges++;
      did = true;
      o.debug?.("served: bridge removed, no houses at a bridgehead", { edge: e.id });
    }
    dropOrphanCrossings(g);
    removeIsland(g, o.marketNode);
    if (changed) { refresh(); changed = false; }
    if (!did) break;
  }
  return out;
}

