// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// The working street graph shared by the M2 strategies: quantized nodes, polyline edges whose paths
// start and end exactly at their nodes (INV-08), a spatial index over edge segments, planar insertion
// (stop at the first hit, snapping, splitting), and emission as core entities.
import type { IdAllocator, StreetClass, StreetEdge, StreetNode, StreetNodeType } from "@burgwright/core";
import { SpatialGrid, dist, q, qVec } from "@burgwright/core/geom";
import type { Rect, Vec } from "@burgwright/core/geom";
import { arcLengths, closestOnPolyline, closestOnSegment, segIntersect, slice } from "../geom2/util.ts";

/** Carriageway widths by class (m). [VERIFY] */
export const CLASS_WIDTH: Readonly<Record<StreetClass, number>> = {
  path: 2.5, lane: 4, street: 6, avenue: 10, boulevard: 16, highway: 7, quay: 8,
};
export const CLASS_RANK: Readonly<Record<StreetClass, number>> = { path: 0, lane: 1, street: 2, quay: 2, highway: 3, avenue: 3, boulevard: 4 };

export type EdgeRole = "approach" | "main" | "growth" | "quay" | "plaza" | "crossing" | "lane" | "village" | "track";

export interface GNode {
  id: number;
  at: Vec;
  type?: StreetNodeType;
}
export interface GEdge {
  id: number;
  a: number;
  b: number;
  path: Vec[];
  cls: StreetClass;
  width: number;
  name?: string;
  crossing?: { type: "bridge" | "ford" | "ferry"; over: string };
  role: EdgeRole;
  depth: number;
  alive: boolean;
  /** Approach index this edge belongs to (approach/main roles), for naming and pruning. */
  route?: number;
  /** Tags emitted on the street edge (crossings: demand, material, …). */
  tags?: Record<string, string>;
}

const key = (p: Vec): string => `${p[0]},${p[1]}`;

export class StreetGraph {
  /** When set, emitted approach-route edges carry the tag role=approach (towns; the served-streets test needs it). */
  tagApproach = false;
  readonly nodes: GNode[] = [];
  readonly edges: GEdge[] = [];
  private readonly at = new Map<string, number>();
  private readonly grid = new SpatialGrid(60);
  private readonly nodeGrid = new SpatialGrid(60);

  node(p: Vec, type?: StreetNodeType): number {
    const qp = qVec(p);
    const k = key(qp);
    const found = this.at.get(k);
    if (found !== undefined) {
      if (type !== undefined && this.nodes[found]!.type === undefined) this.nodes[found]!.type = type;
      return found;
    }
    const id = this.nodes.length;
    this.nodes.push(type !== undefined ? { id, at: qp, type } : { id, at: qp });
    this.at.set(k, id);
    this.nodeGrid.insert(String(id).padStart(7, "0"), { minX: qp[0], minY: qp[1], maxX: qp[0], maxY: qp[1] });
    return id;
  }

  edge(a: number, b: number, path: readonly Vec[], props: Omit<GEdge, "id" | "a" | "b" | "path" | "alive" | "width"> & { width?: number }): number | null {
    const pts = cleanPath([this.nodes[a]!.at, ...path.slice(1, -1).map(qVec), this.nodes[b]!.at]);
    if (a === b || pts.length < 2) return null;
    const id = this.edges.length;
    const e: GEdge = { id, a, b, path: pts, cls: props.cls, width: props.width ?? CLASS_WIDTH[props.cls], role: props.role, depth: props.depth, alive: true };
    if (props.name !== undefined) e.name = props.name;
    if (props.crossing !== undefined) e.crossing = props.crossing;
    if (props.route !== undefined) e.route = props.route;
    if (props.tags !== undefined) e.tags = { ...props.tags };
    this.edges.push(e);
    this.index(e);
    return id;
  }

  private index(e: GEdge): void {
    for (let i = 1; i < e.path.length; i++) {
      const p = e.path[i - 1]!, r = e.path[i]!;
      this.grid.insert(`${String(e.id).padStart(7, "0")}:${i}`, { minX: Math.min(p[0], r[0]), minY: Math.min(p[1], r[1]), maxX: Math.max(p[0], r[0]), maxY: Math.max(p[1], r[1]) });
    }
  }
  private unindex(e: GEdge): void {
    for (let i = 1; i < e.path.length; i++) this.grid.remove(`${String(e.id).padStart(7, "0")}:${i}`);
  }

  kill(id: number): void {
    const e = this.edges[id]!;
    if (!e.alive) return;
    e.alive = false;
    this.unindex(e);
    this.killed?.push(id);
  }

  /** Edges killed since a grow() attempt started (undo journal), or null outside one. */
  private killed: number[] | null = null;

  /** Undoes a grow() attempt: drops the edges and nodes made since (n0, m0), revives what it killed. */
  private rollback(n0: number, m0: number, killed: readonly number[]): void {
    while (this.edges.length > n0) {
      const e = this.edges.pop()!;
      if (e.alive) this.unindex(e);
    }
    while (this.nodes.length > m0) {
      const n = this.nodes.pop()!;
      this.at.delete(key(n.at));
      this.nodeGrid.remove(String(n.id).padStart(7, "0"));
    }
    for (const id of killed) if (id < n0) this.revive(id);
  }

  /** Undoes kill() (the edge keeps its id). */
  revive(id: number): void {
    const e = this.edges[id]!;
    if (e.alive) return;
    e.alive = true;
    this.index(e);
  }

  live(): GEdge[] {
    return this.edges.filter((e) => e.alive);
  }

  edgesAt(n: number): GEdge[] {
    return this.edges.filter((e) => e.alive && (e.a === n || e.b === n));
  }

  degrees(): Map<number, number> {
    const d = new Map<number, number>();
    for (const e of this.edges) if (e.alive) { d.set(e.a, (d.get(e.a) ?? 0) + 1); d.set(e.b, (d.get(e.b) ?? 0) + 1); }
    return d;
  }

  /** Segments (edge id, segment index) whose bbox meets r, in id order. */
  segmentsNear(r: Rect): { e: GEdge; i: number }[] {
    return this.grid.query(r).map((k) => {
      const [eid, i] = k.split(":");
      return { e: this.edges[Number(eid)]!, i: Number(i) };
    });
  }

  nodesNear(p: Vec, r: number): number[] {
    return this.nodeGrid.query({ minX: p[0] - r, minY: p[1] - r, maxX: p[0] + r, maxY: p[1] + r }).map(Number).filter((n) => dist(this.nodes[n]!.at, p) <= r);
  }

  /** Nearest live edge point to p within r: edge, point, arc length. */
  nearestEdge(p: Vec, r: number, accept: (e: GEdge) => boolean = () => true): { e: GEdge; pt: Vec; s: number; d: number } | null {
    let best: { e: GEdge; pt: Vec; s: number; d: number } | null = null;
    for (const { e, i } of this.segmentsNear({ minX: p[0] - r, minY: p[1] - r, maxX: p[0] + r, maxY: p[1] + r })) {
      if (!e.alive || !accept(e)) continue;
      const c = closestOnSegment(p, e.path[i - 1]!, e.path[i]!);
      if (c.d <= r && (best === null || c.d < best.d - 1e-9)) {
        const cum = arcLengths(e.path);
        best = { e, pt: c.pt, s: cum[i - 1]! + c.t * (cum[i]! - cum[i - 1]!), d: c.d };
      }
    }
    return best;
  }

  /**
   * Splits a live edge at arc length s (snapping to an existing vertex within 0.5 m) and returns the
   * node there. Returns the end node if s is at an end.
   */
  split(eid: number, s: number, type?: StreetNodeType): number {
    const e = this.edges[eid]!;
    const cum = arcLengths(e.path);
    const total = cum[cum.length - 1]!;
    if (s <= 0.5) return this.retag(e.a, type);
    if (s >= total - 0.5) return this.retag(e.b, type);
    const p = qVec(slice(e.path, 0, s, cum).at(-1)!);
    if (key(p) === key(this.nodes[e.a]!.at)) return this.retag(e.a, type);
    if (key(p) === key(this.nodes[e.b]!.at)) return this.retag(e.b, type);
    const n = this.node(p, type);
    const first = slice(e.path, 0, s, cum);
    const second = slice(e.path, s, total, cum);
    this.kill(eid);
    const props = { cls: e.cls, width: e.width, role: e.role, depth: e.depth, ...(e.name !== undefined ? { name: e.name } : {}), ...(e.crossing !== undefined ? { crossing: e.crossing } : {}), ...(e.route !== undefined ? { route: e.route } : {}), ...(e.tags !== undefined ? { tags: e.tags } : {}) };
    this.edge(e.a, n, first, props);
    this.edge(n, e.b, second, props);
    return n;
  }

  private retag(n: number, type?: StreetNodeType): number {
    if (type !== undefined && this.nodes[n]!.type === undefined) this.nodes[n]!.type = type;
    return n;
  }

  /** Attaches p to the network: an existing node within snap, else a split of the nearest edge within snap. */
  attach(p: Vec, snap: number, accept: (e: GEdge) => boolean = (e) => e.crossing === undefined): number | null {
    const ns = this.nodesNear(p, snap).sort((a, b) => dist(this.nodes[a]!.at, p) - dist(this.nodes[b]!.at, p) || a - b);
    const near = this.nearestEdge(p, snap, accept);
    if (ns.length > 0 && (near === null || dist(this.nodes[ns[0]!]!.at, p) <= near.d + 2)) return ns[0]!;
    if (near === null) return null;
    return this.split(near.e.id, near.s);
  }

  /**
   * First hit of the polyline (walking from its start) with the live network, ignoring segments of
   * edges in `ignore` and hits within `skip` metres of the start. Returns the arc length on the new
   * path, the point, and the edge hit. With `overlap`, a segment running along an edge (collinear,
   * overlapping) hits it where the overlap starts.
   */
  firstHit(path: readonly Vec[], skip: number, ignore: ReadonlySet<number>, overlap = false): { s: number; pt: Vec; e: GEdge; es: number } | null {
    let acc = 0;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1]!, b = path[i]!;
      const L = dist(a, b);
      const r: Rect = { minX: Math.min(a[0], b[0]), minY: Math.min(a[1], b[1]), maxX: Math.max(a[0], b[0]), maxY: Math.max(a[1], b[1]) };
      let best: { s: number; pt: Vec; e: GEdge; es: number } | null = null;
      for (const { e, i: k } of this.segmentsNear(r)) {
        if (!e.alive || ignore.has(e.id)) continue;
        const x = segIntersect(a, b, e.path[k - 1]!, e.path[k]!), o = overlap ? overlapStart(a, b, e.path[k - 1]!, e.path[k]!) : null;
        const hit = o !== null && (x === null || o.t < x.t) ? o : x;
        if (hit === null) continue;
        const s = acc + hit.t * L;
        if (s <= skip) continue;
        if (best === null || s < best.s - 1e-9 || (Math.abs(s - best.s) < 1e-9 && e.id < best.e.id)) {
          const cum = arcLengths(e.path);
          best = { s, pt: hit.pt, e, es: cum[k - 1]! + hit.u * (cum[k]! - cum[k - 1]!) };
        }
      }
      if (best !== null) return best;
      acc += L;
    }
    return null;
  }

  /**
   * First point (walking from the start) where the polyline crosses a live edge away from both
   * segments' ends, i.e. without a junction (Step 23l), as firstHit's { s, pt, e, es }. Touching at
   * an end or running along an edge does not count.
   */
  firstCrossing(path: readonly Vec[]): { s: number; pt: Vec; e: GEdge; es: number } | null {
    let acc = 0;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1]!, b = path[i]!;
      const L = dist(a, b);
      const r: Rect = { minX: Math.min(a[0], b[0]) - TOUCH, minY: Math.min(a[1], b[1]) - TOUCH, maxX: Math.max(a[0], b[0]) + TOUCH, maxY: Math.max(a[1], b[1]) + TOUCH };
      let best = null as { t: number; pt: Vec; e: GEdge; k: number; u: number } | null;
      // Contact at a node (either path's end) is a junction; anywhere else it is a crossing.
      const atPathEnd = (t: number): boolean => (i === 1 && t <= 1e-6) || (i === path.length - 1 && t >= 1 - 1e-6);
      for (const { e, i: k } of this.segmentsNear(r)) {
        if (!e.alive) continue;
        const c = e.path[k - 1]!, d = e.path[k]!;
        const atEdgeEnd = (u: number): boolean => (k === 1 && u <= 1e-6) || (k === e.path.length - 1 && u >= 1 - 1e-6);
        const take = (t: number, u: number, pt: Vec): void => {
          if (atPathEnd(t) || atEdgeEnd(u)) return;
          if (best === null || t < best.t - 1e-12) best = { t, pt, e, k, u };
        };
        const h = segIntersect(a, b, c, d);
        if (h !== null && h.t > 1e-6 && h.t < 1 - 1e-6 && h.u > 1e-6 && h.u < 1 - 1e-6) { take(h.t, h.u, h.pt); continue; }
        // Touching at an inner vertex (or passing within one quantum of it) is no junction either: a later
        // split re-quantizes the vertex or the segment and turns the touch into a crossing (Step 23p,
        // confluence-town s6: a radial ran through an approach route's vertex).
        if (i < path.length - 1) {
          const o = closestOnSegment(b, c, d);
          if (o.d <= TOUCH) take(1, o.t, o.pt);
        }
        if (k < e.path.length - 1) {
          const o = closestOnSegment(d, a, b);
          if (o.d <= TOUCH) take(o.t, 1, o.pt);
        }
      }
      if (best !== null) {
        const cum = arcLengths(best.e.path);
        return { s: acc + best.t * L, pt: best.pt, e: best.e, es: cum[best.k - 1]! + best.u * (cum[best.k]! - cum[best.k - 1]!) };
      }
      acc += L;
    }
    return null;
  }

  /**
   * Inserts a polyline that starts at node `from`: it is cut at its first hit with the network (which
   * becomes a junction) or, failing that, its end is snapped to a node or edge within `snap`. Returns
   * the new edge id, or null if nothing usable remains (shorter than `minLen`).
   */
  grow(from: number, path: readonly Vec[], props: Omit<GEdge, "id" | "a" | "b" | "path" | "alive" | "width"> & { width?: number }, snap: number, minLen: number): number | null {
    let start = this.nodes[from]!.at;
    let pts: Vec[] = [start, ...path.slice(1)];
    let ignore = new Set(this.edgesAt(from).map((e) => e.id));
    let straight: { e: number; s: number } | null = null;
    // A path that runs along an edge (two approach routes sharing their last cells) joins it where
    // they meet; unseen, the overlap turns into a crossing once either is split (Step 23l).
    let hit = this.firstHit(pts, 0.5, ignore, true);
    for (let attempt = 0; ; attempt++) {
      let end: number;
      let body: Vec[];
      const n0 = this.edges.length, m0 = this.nodes.length;
      this.killed = [];
      if (hit !== null) {
        if (hit.s < minLen) { this.killed = null; return null; }
        body = slice(pts, 0, hit.s);
        end = this.split(hit.e.id, hit.es);
      } else {
        body = pts;
        const last = pts[pts.length - 1]!;
        const t = this.attach(last, snap, (e) => !ignore.has(e.id) && e.crossing === undefined);
        if (t !== null && t !== from && !this.edgesAt(from).some((e) => e.a === t || e.b === t)) {
          // The snap segment must not cross anything else.
          const tail = [last, this.nodes[t]!.at];
          const h2 = this.firstHit(tail, 0.01, new Set(this.edgesAt(t).map((e) => e.id)));
          if (h2 === null) {
            body = [...pts.slice(0, -1), this.nodes[t]!.at];
            end = t;
          } else end = this.node(last, "end");
        } else end = this.node(last, "end");
      }
      const killed = this.killed;
      this.killed = null;
      if (arcLengths(body).at(-1)! < minLen) return null;
      // The path as edge() will store it. The edges at `from` are skipped by the hit search, and the
      // junction may sit up to 0.5 m from the hit (an end node), so either can leave a crossing without
      // a junction (Step 23l). The path is then undone and cut at that crossing instead, which becomes
      // the junction (Step 23m: refusing it lost approaches, given roads and their bridges).
      const stored = cleanPath([start, ...body.slice(1, -1).map(qVec), this.nodes[end]!.at]);
      const c = this.firstCrossing(stored);
      if (c === null) return this.edge(from, end, body, props);
      this.rollback(n0, m0, killed);
      // A crossing with a piece of the edge just split maps to that edge, now whole again.
      const c2 = c.e.id < n0 ? c : this.firstCrossing(stored);
      if (c2 === null || attempt >= GROW_RETRIES) return null;
      if (c2.e.a === from || c2.e.b === from) {
        // Crossing a street that leaves `from` (a routed path zigzags across it by a grid cell near its
        // start): cutting there would leave a sliver beside that street, so the path instead runs
        // straight from `from` to its first vertex past the crossing.
        const cum = arcLengths(stored);
        if (straight !== null && straight.e === c2.e.id && Math.abs(straight.s - c2.s) < 0.5) {
          // Running straight still crosses it (the path leaves `from` on the far side of that street,
          // not a zigzag): the path starts from the crossing instead, which becomes a junction on that
          // street; the part before it would run beside the street (Step 23n).
          const rest = slice(stored, c2.s, cum[cum.length - 1]!);
          if (arcLengths(rest).at(-1)! < minLen) return null;
          from = this.split(c2.e.id, c2.es, "junction");
          start = this.nodes[from]!.at;
          pts = [start, ...rest.slice(1)];
          ignore = new Set(this.edgesAt(from).map((e) => e.id));
          straight = null;
          hit = this.firstHit(pts, 0.5, ignore, true);
          continue;
        }
        straight = { e: c2.e.id, s: c2.s };
        const i = cum.findIndex((x) => x >= c2.s);
        if (i < 1) return null;
        pts = [start, ...stored.slice(i)];
        hit = this.firstHit(pts, 0.5, ignore, true);
        continue;
      }
      pts = stored;
      hit = c2;
    }
  }

  /**
   * Inserts a polyline, splitting it and every live edge it meets (except those in `ignore`) at each
   * intersection, so the graph stays planar. Returns the new edge ids in path order.
   */
  insertSplitting(path: readonly Vec[], props: Omit<GEdge, "id" | "a" | "b" | "path" | "alive" | "width"> & { width?: number }, ignore: ReadonlySet<number> = new Set()): number[] {
    const pts = cleanPath(path);
    if (pts.length < 2) return [];
    const cum = arcLengths(pts);
    const total = cum[cum.length - 1]!;
    const hits: { s: number; pt: Vec }[] = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!, b = pts[i]!;
      const r: Rect = { minX: Math.min(a[0], b[0]), minY: Math.min(a[1], b[1]), maxX: Math.max(a[0], b[0]), maxY: Math.max(a[1], b[1]) };
      for (const { e, i: k } of this.segmentsNear(r)) {
        if (!e.alive || ignore.has(e.id)) continue;
        const h = segIntersect(a, b, e.path[k - 1]!, e.path[k]!);
        if (h !== null) hits.push({ s: cum[i - 1]! + h.t * (cum[i]! - cum[i - 1]!), pt: h.pt });
      }
    }
    hits.sort((x, y) => x.s - y.s);
    const stops: { s: number; node: number }[] = [];
    const startN = this.attach(pts[0]!, 0.3) ?? this.node(pts[0]!, "end");
    stops.push({ s: 0, node: startN });
    // A hit within 1 m of a bare end (a new node, no junction) is not skipped: the line starts or ends
    // there instead, else the stub across the street it hits stays a crossing (Step 23p, port-town s10:
    // a basin quay starting 0.8 m beyond the harbour quay).
    const bare = (n: number): boolean => this.edgesAt(n).length === 0;
    let endHit: { s: number; node: number } | null = null;
    for (const h of hits) {
      const nearStart = h.s - stops[stops.length - 1]!.s < 1, nearEnd = total - h.s < 1;
      const startOver = nearStart && stops.length === 1 && bare(stops[0]!.node) && !nearEnd;
      if ((nearStart && !startOver) || (nearEnd && endHit !== null)) continue;
      const host0 = this.nearestEdge(h.pt, 0.05, (e) => !ignore.has(e.id));
      if (host0 === null) continue;
      // A crossing is never split (Step 30k3: the bank-side piece would not enter the water, INV-05): the line joins the
      // crossing's end node when the hit is within 8 m of it, else the hit is skipped.
      let host = host0;
      if (host0.e.crossing !== undefined) {
        const L = arcLengths(host0.e.path).at(-1)!;
        if (host0.s > 8 && host0.s < L - 8) continue;
        host = { ...host0, s: host0.s <= 8 ? 0 : L };
      }
      if (nearEnd) {
        const t = this.attach(pts[pts.length - 1]!, 0.3);
        if (t !== null) continue;
        endHit = { s: h.s, node: this.split(host.e.id, host.s, "junction") };
        continue;
      }
      const n = this.split(host.e.id, host.s, "junction");
      if (startOver) { stops[0] = { s: h.s, node: n }; continue; }
      if (n === stops[stops.length - 1]!.node) continue;
      stops.push({ s: h.s, node: n });
    }
    const endN = endHit !== null ? endHit.node : this.attach(pts[pts.length - 1]!, 0.3) ?? this.node(pts[pts.length - 1]!, "end");
    if (endN !== stops[stops.length - 1]!.node) stops.push({ s: endHit !== null ? endHit.s : total, node: endN });
    const out: number[] = [];
    for (let k = 1; k < stops.length; k++) {
      const a = stops[k - 1]!, b = stops[k]!;
      const piece = slice(pts, a.s, b.s, cum);
      piece[0] = this.nodes[a.node]!.at;
      piece[piece.length - 1] = this.nodes[b.node]!.at;
      const id = this.edge(a.node, b.node, piece, props);
      if (id !== null) out.push(id);
    }
    return out;
  }

  /** Emits core entities; node and edge ids come from the allocator in graph order (live only). */
  emit(ids: IdAllocator, layer: string): { nodes: StreetNode[]; edges: StreetEdge[]; nodeId: Map<number, string>; edgeId: Map<number, string> } {
    const used = new Set<number>();
    const live = this.live();
    // A landing whose ford/ferry edge was pruned reverts to a plain node (INV-08).
    const landed = new Set<number>();
    for (const e of live) {
      used.add(e.a); used.add(e.b);
      if (e.crossing !== undefined && e.crossing.type !== "bridge") { landed.add(e.a); landed.add(e.b); }
    }
    const nodeId = new Map<number, string>();
    const nodes: StreetNode[] = [];
    for (const n of this.nodes) {
      if (!used.has(n.id)) continue;
      const id = ids.next("streetNodes");
      nodeId.set(n.id, id);
      nodes.push({ id, layer, origin: "generated", at: n.at, ...(n.type !== undefined && (n.type !== "landing" || landed.has(n.id)) ? { type: n.type } : {}), ...(this.tagApproach && n.type === "bridgeHead" ? { tags: { attractor: "bridgehead" } } : {}) });
    }
    const edgeId = new Map<number, string>();
    const edges: StreetEdge[] = [];
    for (const e of live) {
      const id = ids.next("streetEdges");
      edgeId.set(e.id, id);
      const se: StreetEdge = { id, layer, origin: "generated", from: nodeId.get(e.a)!, to: nodeId.get(e.b)!, class: e.cls, path: unhooked(e.path), widthM: q(e.width) };
      if (e.name !== undefined) se.name = e.name;
      if (e.crossing !== undefined) se.crossing = e.crossing;
      const isApproach = this.tagApproach && (e.crossing !== undefined ? e.depth === 0 : e.route !== undefined && (e.role === "approach" || e.role === "main"));
      // Town land-value tags (§6.5.8): plaza and main edges carry `role`, quay edges are attractor sources (Amendment 24).
      const lv: Record<string, string> = !this.tagApproach || isApproach ? {} : e.role === "plaza" ? { role: "plaza" } : e.role === "main" ? { role: "main" } : {};
      if (this.tagApproach && e.role === "quay" && e.crossing === undefined) lv["attractor"] = "quay";
      if (e.tags !== undefined || isApproach || Object.keys(lv).length > 0) se.tags = { ...lv, ...(e.tags ?? {}), ...(isApproach ? { role: "approach" } : {}) };
      edges.push(se);
    }
    return { nodes, edges, nodeId, edgeId };
  }
}

/** Times grow() cuts a path short at a crossing it would leave before giving up (Step 23m). [VERIFY-free] */
const GROW_RETRIES = 6;
/** Distance (m) at which an inner vertex counts as touching another street: one quantum (Step 23p). [VERIFY-free] */
const TOUCH = 0.01;

/**
 * Where segment ab starts to run along segment cd (both ends of cd within 0.1 m of ab's line, one
 * quantum: grow() paths are not yet quantized, the network's are; overlapping by more than 1 cm), as
 * segIntersect's { t, u, pt }; null otherwise.
 */
function overlapStart(a: Vec, b: Vec, c: Vec, d: Vec): { t: number; u: number; pt: Vec } | null {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
  const L2 = rx * rx + ry * ry, M2 = sx * sx + sy * sy;
  if (L2 < 1e-12 || M2 < 1e-12) return null;
  const L = Math.sqrt(L2);
  if (Math.abs((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / L > 0.1 || Math.abs((d[0] - a[0]) * ry - (d[1] - a[1]) * rx) / L > 0.1) return null;
  const tc = ((c[0] - a[0]) * rx + (c[1] - a[1]) * ry) / L2, td = ((d[0] - a[0]) * rx + (d[1] - a[1]) * ry) / L2;
  const t0 = Math.max(0, Math.min(tc, td)), t1 = Math.min(1, Math.max(tc, td));
  if ((t1 - t0) * L <= 0.01) return null;
  const pt: Vec = [a[0] + t0 * rx, a[1] + t0 * ry];
  const u = Math.min(1, Math.max(0, ((pt[0] - c[0]) * sx + (pt[1] - c[1]) * sy) / M2));
  return { t: t0, u, pt };
}

/** Quantized path without repeated points (ends kept). */
export function cleanPath(pts: readonly Vec[]): Vec[] {
  const out: Vec[] = [];
  for (const p of pts) {
    const r = qVec(p);
    const l = out[out.length - 1];
    if (l === undefined || l[0] !== r[0] || l[1] !== r[1]) out.push(r);
  }
  if (out.length >= 2) {
    // A vertex rounded onto the last point would duplicate it.
    const last = qVec(pts[pts.length - 1]!);
    if (out[out.length - 1]![0] !== last[0] || out[out.length - 1]![1] !== last[1]) out.push(last);
  }
  return out;
}

export const nearestOnPath = closestOnPolyline;

/**
 * The path as emitted (quantized): a vertex that rounds onto its neighbour, or sits within 0.5 m of it with the
 * path doubling back over itself (a 0.1 m hook beside a node), is dropped, so no edge folds onto a street that
 * leaves the same node (INV planarity, port-town s0).
 */
function unhooked(path: readonly Vec[]): Vec[] {
  const out: Vec[] = path.map((p) => [q(p[0]), q(p[1])]);
  for (let changed = true; changed && out.length > 2;) {
    changed = false;
    for (let k = 1; k + 1 < out.length; k++) {
      const a = out[k - 1]!, v = out[k]!, c = out[k + 1]!;
      const near = Math.min(Math.sqrt((v[0] - a[0]) ** 2 + (v[1] - a[1]) ** 2), Math.sqrt((c[0] - v[0]) ** 2 + (c[1] - v[1]) ** 2)) < 0.5;
      if (near && ((v[0] - a[0]) * (c[0] - v[0]) + (v[1] - a[1]) * (c[1] - v[1]) <= 0 || (v[0] === a[0] && v[1] === a[1]))) { out.splice(k, 1); changed = true; break; }
    }
  }
  return out;
}
