// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Served streets and bridges (M2 §6.4, §6.5.1 step 9; amendment 7): after lot selection, non-approach
// street edges that no kept building lot fronts are removed (dead ends first, repeatedly; an edge
// stays only if removing it would cut off an edge that carries lots), and a town bridge that does not
// land among houses on both banks is removed. Main streets, spines and crossing-role retags get no
// exemption; approach routes are kept.
import { dist, distPolylineRing } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { arcLengths, pointAt } from "../geom2/util.ts";
import { BRIDGE_LOT_REACH, STUB_EDGES } from "../tuning.ts";
import { CLASS_RANK } from "./graph.ts";
import { dropOrphanCrossings } from "./approach.ts";
import type { GEdge, StreetGraph } from "./graph.ts";
import { FRONT_TOL } from "./lots.ts";
import { removeIsland } from "./walls.ts";

/** An edge that belongs to an approach route (kept): a routed approach/main edge, or an approach crossing. */
export function isApproachEdge(e: GEdge): boolean {
  if (e.crossing !== undefined) return e.depth === 0;
  return e.route !== undefined && (e.role === "approach" || e.role === "main");
}

export interface ServedOptions {
  marketNode: number;
  /** Centroids of the kept (non-yard) lots, with the edge each fronts (lots on dead edges stop counting). */
  lotPoints: readonly { at: Vec; edge: number; poly: Polygon }[];
  /** Edges of special sites (market, temple): a bridge whose removal would strand one is kept. */
  fixed: ReadonlySet<number>;
  /** Edges that lots (any kind) or special sites front: never removed. */
  carry: ReadonlySet<number>;
  /** Lots stub removal may drop in total: min(STUB_LOT_SHARE · lots, lots above 0.9 · size target) (computed by the caller). */
  stubBudget: number;
  /** The citadel spine's anchor node (§6.5.7): its street-class-or-wider path to the main market is guarded (amendment 17). */
  citadelAnchor?: number | null;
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

/** Length (m) from which a quay is never pruned for lack of frontage. */
const QUAY_KEEP_M = 60;

/** Runs the pruning; returns counts of removed streets and bridges and of exceptions kept for connectivity. */
export function pruneUnserved(g: StreetGraph, o: ServedOptions): { streets: number; bridges: number; exceptions: number; exceptionEdges: number[]; guardedEdges: number[] } {
  let front = new Set<number>();
  let bgrid = new PointGrid([], BRIDGE_LOT_REACH);
  const refresh = (): void => {
    const live = o.lotPoints.filter((l) => g.edges[l.edge]!.alive);
    const pts = live.map((l) => l.at);
    // A street is served by frontage: a kept non-yard lot fronts it (or a special site stands on it).
    // "Fronts" is geometric: a lot whose outline touches the street's carriageway counts (corner lots at a junction).
    front = new Set([...live.map((l) => l.edge), ...o.fixed]);
    const cells = new Map<string, number[]>();
    live.forEach((l, i) => { const k = `${Math.floor(l.at[0] / 60)},${Math.floor(l.at[1] / 60)}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); });
    for (const e of g.live()) {
      if (front.has(e.id) || e.crossing !== undefined) continue;
      const cum = arcLengths(e.path), total = cum[cum.length - 1]!;
      const tol = e.width / 2 + FRONT_TOL + 0.3;
      let hit = false;
      for (let t = 0, step = Math.max(total / Math.ceil(total / 25), 1e-9); t <= total + 1e-6 && !hit; t += step) {
        const q = pointAt(e.path, Math.min(t, total), cum).pt;
        const cx = Math.floor(q[0] / 60), cy = Math.floor(q[1] / 60);
        for (let dx = -1; dx <= 1 && !hit; dx++) for (let dy = -1; dy <= 1 && !hit; dy++) {
          for (const i of cells.get(`${cx + dx},${cy + dy}`) ?? []) if (distPolylineRing(e.path, live[i]!.poly.outer) <= tol) { hit = true; break; }
        }
      }
      if (hit) front.add(e.id);
    }
    bgrid = new PointGrid(pts, BRIDGE_LOT_REACH);
  };
  refresh();
  let changed = false;
  // A house-less plaza ring edge may go, but the last one at a node where a wide street ends stays: that street keeps a
  // main-street link to the market (a ring piece pruned there left Water Lane dead-ending beside the plaza).
  const lastPlazaAt = (e: GEdge): boolean => e.role === "plaza" && [e.a, e.b].some((n) => {
    const at = g.edgesAt(n).filter((x) => x.id !== e.id && x.alive);
    return !at.some((x) => x.role === "plaza") && at.some((x) => x.role !== "plaza" && CLASS_RANK[x.cls] >= CLASS_RANK.street);
  });
  // A quay of QUAY_KEEP_M or more stays without frontage: FR-36 wants the port to have a quay, and infill (below) gives the
  // house-less exception wharf lots (port-town s2, s4: every lot on the quay was dropped and the pass took the whole quay).
  const quayKept = (e: GEdge): boolean => e.role === "quay" && arcLengths(e.path).at(-1)! >= QUAY_KEEP_M;
  const fails = (e: GEdge): boolean => e.alive && e.crossing === undefined && !isApproachEdge(e) && e.role !== "track" && !front.has(e.id) && !lastPlazaAt(e) && !quayKept(e);
  // Edges whose loss would be a disconnection: those carrying lots, approach routes and surviving bridges.
  const needed = (e: GEdge): boolean => o.carry.has(e.id) || quayKept(e) || isApproachEdge(e) || e.crossing !== undefined;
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
  // Nodes connected to the market before pruning: pruning must not split them (INV-07), frame-touching components excepted.
  const market0 = reachable().inMarket;
  const ok = (): boolean => {
    const { inMarket, frame } = reachable();
    return g.live().every((e) => !needed(e) || inMarket.has(e.a) || (frame.has(e.a) && !market0.has(e.a)));
  };
  // Citadel-spine guard (§6.5.1 step 9, amendment 17): the citadel's anchor keeps a path of street-class-or-wider
  // edges to the main market (its node or any node of a plaza edge). Lanes never carry it, so only wide edges are checked.
  const wide = (e: GEdge): boolean => CLASS_RANK[e.cls] >= CLASS_RANK.street || e.crossing !== undefined;
  const citadelReaches = (): boolean => {
    const from = o.citadelAnchor!;
    const adj = new Map<number, number[]>();
    const goal = new Set<number>([o.marketNode]);
    for (const e of g.live()) {
      if (e.role === "plaza") { goal.add(e.a); goal.add(e.b); }
      if (!wide(e)) continue;
      (adj.get(e.a) ?? adj.set(e.a, []).get(e.a)!).push(e.b);
      (adj.get(e.b) ?? adj.set(e.b, []).get(e.b)!).push(e.a);
    }
    const seen = new Set<number>([from]);
    const stack = [from];
    while (stack.length > 0) {
      const n = stack.pop()!;
      if (goal.has(n)) return true;
      for (const v of adj.get(n) ?? []) if (!seen.has(v)) { seen.add(v); stack.push(v); }
    }
    return false;
  };
  const guardOn = o.citadelAnchor != null && citadelReaches();
  if (o.citadelAnchor != null && !guardOn) o.debug?.("served: citadel has no wide path to the market before pruning", { anchor: o.citadelAnchor });
  /** Called with `e` already killed: true (and `e` revived and logged) if the citadel spine needs it. */
  const guarded = (e: GEdge): boolean => {
    if (!guardOn || !wide(e) || citadelReaches()) return false;
    g.revive(e.id);
    o.debug?.("served: citadel-spine street kept", { edge: e.id });
    return true;
  };
  const out = { streets: 0, bridges: 0, exceptions: 0, exceptionEdges: [] as number[], guardedEdges: [] as number[] };
  const kept = new Set<number>();
  const guard = (e: GEdge): void => {
    out.guardedEdges.push(e.id);
    if (kept.has(e.id)) return;
    kept.add(e.id); out.exceptions++; out.exceptionEdges.push(e.id);
  };
  let stubLotsGone = 0;
  // A field main that ends at a gate in the wall stays (FR-33, Amendment 23).
  const gateEnd = (e: GEdge): boolean => [e.a, e.b].some((n) => g.nodes[n]!.type === "gate" && g.edgesAt(n).length === 1);
  for (let round = 0; round < 50; round++) {
    let did = false;
    // Dead ends first, repeatedly.
    for (let again = true; again;) {
      again = false;
      const deg = g.degrees();
      for (const e of g.live()) {
        if (!fails(e) || gateEnd(e) || out.guardedEdges.includes(e.id)) continue;
        const leaf = (n: number): boolean => n !== o.marketNode && (deg.get(n) ?? 0) === 1 && g.nodes[n]!.type !== "frameEdge";
        if (leaf(e.a) || leaf(e.b)) {
          g.kill(e.id);
          if (guarded(e)) { guard(e); continue; }
          out.streets++; again = true; did = true; deg.set(e.a, (deg.get(e.a) ?? 1) - 1); deg.set(e.b, (deg.get(e.b) ?? 1) - 1); }
      }
    }
    // Then the rest, unless removing one disconnects something that carries lots.
    for (const e of g.live()) {
      if (!fails(e) || gateEnd(e) || kept.has(e.id)) continue;
      g.kill(e.id);
      // A guarded citadel-spine edge is kept, and never removed with a stub (amendment 17).
      if (guarded(e)) { guard(e); continue; }
      if (ok()) { out.streets++; did = true; continue; }
      // A tiny lot-bearing stub hanging off a house-less link goes with it (its few lots are dropped by the caller).
      const r = reachable();
      const cut = g.live().filter((x) => !r.inMarket.has(x.a) && !r.frame.has(x.a));
      const cutIds = new Set(cut.map((x) => x.id));
      const stubLots = o.lotPoints.filter((l) => cutIds.has(l.edge)).length;
      if (cut.length > 0 && cut.length <= STUB_EDGES && stubLotsGone + stubLots <= o.stubBudget && !cut.some((x) => isApproachEdge(x) || quayKept(x) || o.fixed.has(x.id) || x.crossing !== undefined)) {
        removeIsland(g, o.marketNode);
        stubLotsGone += stubLots;
        out.streets++; did = true; changed = true;
        o.debug?.("served: house-less link removed with a tiny stub", { edge: e.id, edges: cut.length });
        continue;
      }
      { g.revive(e.id); kept.add(e.id); out.exceptions++; out.exceptionEdges.push(e.id); o.debug?.("served: street kept for connectivity", { edge: e.id }); }
    }
    // Town bridges must land among houses on both banks.
    for (const e of g.live()) {
      if (e.crossing === undefined || isApproachEdge(e)) continue;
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

