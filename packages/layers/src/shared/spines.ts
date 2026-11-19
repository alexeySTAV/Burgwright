// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Main-street spines (M2 §6.5.7, FR-44): every bridge and the citadel (and an off-market major place
// of worship) reach the main market along main streets named from the culture profile. Only existing
// edges are upgraded; no edge is added.
import type { Polygon, Vec } from "@burgwright/core/geom";
import { dist, distPointSegment } from "@burgwright/core/geom";
import type { CultureProfile } from "../culture/index.ts";
import { arcLengths } from "../geom2/util.ts";
import { CLASS_RANK, CLASS_WIDTH } from "./graph.ts";
import type { GEdge, StreetGraph } from "./graph.ts";

export interface SpineOptions {
  market: Vec;
  marketNode: number;
  culture: CultureProfile;
  /** True for a point inside the town (core envelope or city patches): bounds the far-bank continuation. */
  inTown(p: Vec): boolean;
  citadel?: Polygon | null;
  /** The major place of worship's site when it does not face the main market (absent today). */
  worshipSite?: Vec | null;
  debug?(msg: string, fields: Record<string, unknown>): void;
}

export interface SpineResult { bridges: number; citadel: number; worship: number }

const isRoute = (e: GEdge): boolean => e.alive && e.crossing === undefined && (e.role === "approach" || e.role === "main");

/** Shortest path (by length) from `from` to the first node satisfying `stop` (not `from` itself), as edges in order. */
function shortest(g: StreetGraph, adj: Map<number, GEdge[]>, from: number, stop: (n: number) => boolean, banned: ReadonlySet<number>, nodeOk: (n: number) => boolean): GEdge[] | null {
  const best = new Map<number, number>([[from, 0]]);
  const via = new Map<number, GEdge>();
  const done = new Set<number>();
  const heap: [number, number][] = [[0, from]];
  const push = (d: number, n: number): void => {
    heap.push([d, n]);
    let i = heap.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p]![0] < heap[i]![0] || (heap[p]![0] === heap[i]![0] && heap[p]![1] <= heap[i]![1])) break; [heap[p], heap[i]] = [heap[i]!, heap[p]!]; i = p; }
  };
  const pop = (): [number, number] => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        const lt = (x: number, y: number): boolean => heap[x]![0] < heap[y]![0] || (heap[x]![0] === heap[y]![0] && heap[x]![1] < heap[y]![1]);
        if (l < heap.length && lt(l, m)) m = l;
        if (r < heap.length && lt(r, m)) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i]!, heap[m]!];
        i = m;
      }
    }
    return top;
  };
  while (heap.length > 0) {
    const [d, n] = pop();
    if (done.has(n)) continue;
    done.add(n);
    if (n !== from && stop(n)) {
      const out: GEdge[] = [];
      for (let c = n; c !== from;) { const e = via.get(c)!; out.push(e); c = e.a === c ? e.b : e.a; }
      return out.reverse();
    }
    for (const e of adj.get(n) ?? []) {
      if (banned.has(e.id)) continue;
      const o = e.a === n ? e.b : e.a;
      if (!nodeOk(o)) continue;
      const nd = d + arcLengths(e.path).at(-1)!;
      if (nd < (best.get(o) ?? Infinity) - 1e-9) { best.set(o, nd); via.set(o, e); push(nd, o); }
    }
  }
  return null;
}

export function addSpines(g: StreetGraph, o: SpineOptions): SpineResult {
  const adj = new Map<number, GEdge[]>();
  for (const e of g.live()) {
    (adj.get(e.a) ?? adj.set(e.a, []).get(e.a)!).push(e);
    (adj.get(e.b) ?? adj.set(e.b, []).get(e.b)!).push(e);
  }
  const onRoute = (n: number): boolean => (adj.get(n) ?? []).some(isRoute);
  // The main market: its node, or (wards, where that node is a bare point) any node of the plaza ring.
  const atMarket = (n: number): boolean => n === o.marketNode || (adj.get(n) ?? []).some((e) => e.role === "plaza");
  const none = new Set<number>();
  const upgrade = (edges: readonly GEdge[], name: string | undefined): void => {
    for (const e of edges) {
      if (e.crossing !== undefined || e.role === "plaza" || e.role === "quay") continue;
      e.role = "main";
      if (CLASS_RANK[e.cls] < CLASS_RANK.street) { e.cls = "street"; e.width = CLASS_WIDTH.street; }
      if (e.name === undefined && name !== undefined) e.name = name;
    }
  };
  const res: SpineResult = { bridges: 0, citadel: 0, worship: 0 };
  // Targets: bridges (an island crossing is one target), nearest the market first.
  const bridgeEdges = g.live().filter((e) => e.crossing?.type === "bridge");
  const used = new Set<number>();
  const groups: { edges: GEdge[]; d: number; id: number }[] = [];
  for (const b of bridgeEdges) {
    if (used.has(b.id)) continue;
    used.add(b.id);
    const grp = [b];
    for (const end of [b.a, b.b]) {
      const at = adj.get(end) ?? [];
      if (at.length === 2 && g.nodes[end]!.type === "junction" && at.every((e) => e.crossing?.type === "bridge")) {
        const other = at.find((e) => e !== b)!;
        if (!used.has(other.id)) { used.add(other.id); grp.push(other); }
      }
    }
    const d = Math.min(...grp.map((e) => dist(e.path[Math.floor(e.path.length / 2)]!, o.market)));
    groups.push({ edges: grp, d, id: Math.min(...grp.map((e) => e.id)) });
  }
  groups.sort((x, y) => x.d - y.d || x.id - y.id);
  const names = o.culture.streets;
  groups.forEach((grp, k) => {
    const nodeCount = new Map<number, number>();
    for (const e of grp.edges) for (const n of [e.a, e.b]) nodeCount.set(n, (nodeCount.get(n) ?? 0) + 1);
    const ends = [...nodeCount].filter(([, c]) => c === 1).map(([n]) => n);
    if (ends.length !== 2) { o.debug?.("spine skipped: bridge ends", { edge: grp.id }); return; }
    const stop = (n: number): boolean => atMarket(n) || onRoute(n);
    // The far bridgehead is the one with no way to the market except over the bridge (else the one farther by street distance); that makes the path run over the bridge.
    const banned = new Set(grp.edges.map((e) => e.id));
    const len = (p: GEdge[] | null): number => (p === null ? Infinity : p.reduce((t, e) => t + arcLengths(e.path).at(-1)!, 0));
    const dd = ends.map((n) => len(shortest(g, adj, n, atMarket, banned, () => true)) + (atMarket(n) ? -Infinity : 0));
    const [i0] = dd[0]! >= dd[1]! ? [0] : [1];
    const far = ends[i0]!;
    // Over the bridge, then from the near bridgehead to the first route node (or the market) on the market's bank.
    const near = ends[1 - i0]!;
    const rest = stop(near) ? [] : shortest(g, adj, near, stop, banned, () => true);
    const path = rest === null ? null : [...grp.edges, ...rest];
    if (path === null) { o.debug?.("spine unreachable: bridge", { edge: grp.id }); return; }
    const name = names.bridge[k];
    upgrade(path, name);
    // Beyond the far bridgehead: to the nearest route on its bank, inside the town, never back over the bridge.
    if (!onRoute(far) && !atMarket(far)) {
      const ext = shortest(g, adj, far, (n) => onRoute(n), banned, (n) => o.inTown(g.nodes[n]!.at));
      if (ext !== null) upgrade(ext, name);
    }
    res.bridges++;
  });
  const toMarket = (anchor: number, name: string | undefined, label: string): boolean => {
    if (atMarket(anchor)) return true;
    const path = shortest(g, adj, anchor, (n) => atMarket(n) || onRoute(n), none, () => true);
    if (path === null) { o.debug?.("spine unreachable: " + label, { anchor }); return false; }
    upgrade(path, name);
    return true;
  };
  const nearestNode = (d: (p: Vec) => number): number | null => {
    let best: number | null = null, bd = Infinity;
    for (const n of adj.keys()) { const v = d(g.nodes[n]!.at); if (v < bd - 1e-9 || (Math.abs(v - bd) <= 1e-9 && best !== null && n < best)) { bd = v; best = n; } }
    return best;
  };
  if (o.citadel != null) {
    const ring = o.citadel.outer;
    const dRing = (p: Vec): number => Math.min(...ring.map((a, i) => distPointSegment(p, a, ring[(i + 1) % ring.length]!)));
    const gate = null as number | null; // a citadel wall has no gate in the model (the wall entity carries none)
    const anchor = gate ?? nearestNode(dRing);
    if (anchor !== null && toMarket(anchor, names.castle[0], "citadel")) res.citadel++;
  }
  if (o.worshipSite != null) {
    const w = o.worshipSite;
    const anchor = nearestNode((p) => dist(p, w));
    if (anchor !== null && toMarket(anchor, names.worship[0], "worship")) res.worship++;
  }
  return res;
}
