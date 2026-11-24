// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Post-1800 crossings of the planned layer (M3a §6.7, Step 9). Uses C3's water classes and costs
// (shared/crossings.ts: waterClass, crossingParam, sideOf) with the planned changes: fresh budget of
// P/3000 points, monopoly 1, popMin on total city population, spacing max(150, 2w) from every bridge,
// iron/stone, grid demands (a planned street end facing planned streets across the water) and upgrades
// of lower-layer fords, ferries and pontoons. Navigation as in C3 (no bridge downstream of a port head).
import type { Id, Settlement, StreetClass, StreetEdge, WaterBody } from "@burgwright/core";
import { qVec } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { arcLengths, closestOnPolyline, perp, pointAt, segIntersect } from "../geom2/util.ts";
import { BRIDGE_PARAMS } from "../tuning.ts";
import { crossingParam, sideOf, waterClass } from "../shared/crossings.ts";
import type { WaterClass } from "../shared/crossings.ts";
import {
  GRID_BANK_REACH_M, GRID_FAR_BANK_M, GRID_LATERAL_M, PLANNED_BRIDGE_BUDGET_POP, PLANNED_BRIDGE_POP_MIN, PLANNED_BRIDGE_SPACING_MIN_M,
  PLANNED_BRIDGE_SPACING_PER_W, PLANNED_IRON_MIN_W_M, PLANNED_IRON_MIN_YEAR, PLANNED_MAJOR_STREET_M, UPGRADE_AVENUE_M,
} from "./tuning.ts";

/** A planned edge as the strategy builds it (structurally the strategy's NewEdge). */
export interface CEdge { crossing?: { type: "bridge" | "ford" | "ferry"; over: Id }; id?: Id; from: Id; to: Id; path: Vec[]; cls: StreetClass; widthM: number; name?: string; tags?: Record<string, string> }

export interface CrossInput {
  m: Settlement;
  edges: CEdge[];
  lowerKept: () => StreetEdge[];
  posOf: Map<Id, Vec>;
  newNode: (p: Vec, type?: "junction" | "end" | "landing" | "bridgeHead") => Id;
  inE: (p: Vec) => boolean;
  /** Demolish a lower entity (reason `bridge-upgrade`). */
  demolish: (kind: "streetEdges" | "streetNodes", id: Id, reason: string) => void;
  /** Street edges some live lot fronts. */
  fronted: ReadonlySet<Id>;
  plannedPopulation: number;
  townPopulation: number;
  year: number;
}
export interface CrossStats { grid: number; upgrades: number; fallbacks: number; demands: number; unserved: Record<string, number> }

const d2 = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
const mid = (p: readonly Vec[]): Vec => [(p[0]![0] + p[p.length - 1]![0]) / 2, (p[0]![1] + p[p.length - 1]![1]) / 2];

/** Distance from p to the rings of the polygons. */
function distToRings(p: Vec, polys: readonly Polygon[]): number {
  let best = Infinity;
  for (const poly of polys) { const r = closestOnPolyline(p, [...poly.outer, poly.outer[0]!]); if (r.d < best) best = r.d; }
  return best;
}
/** Ring crossings of segment a→b with the river outlines: distances from a, sorted. */
function ringHits(a: Vec, b: Vec, polys: readonly Polygon[]): number[] {
  const out: number[] = [];
  const len = d2(a, b);
  for (const poly of polys) {
    const r = poly.outer;
    for (let i = 0; i < r.length; i++) { const h = segIntersect(a, b, r[i]!, r[(i + 1) % r.length]!); if (h !== null) out.push(h.t * len); }
  }
  return out.sort((x, y) => x - y);
}
/** River width across its centreline at arc length s (the narrowest-site measure of C3), or null. */
function widthAt(river: WaterBody, s: number, cum: readonly number[]): number | null {
  const cl = river.centreline as Vec[];
  const { pt, dir } = pointAt(cl, s, cum);
  const n = perp(dir);
  const reach = (river.widthM ?? 30) * 3 + 20;
  const a: Vec = [pt[0] - n[0] * reach, pt[1] - n[1] * reach], b: Vec = [pt[0] + n[0] * reach, pt[1] + n[1] * reach];
  const pos: number[] = [], neg: number[] = [];
  for (const poly of river.area as Polygon[]) {
    const r = poly.outer;
    for (let i = 0; i < r.length; i++) {
      const h = segIntersect(a, b, r[i]!, r[(i + 1) % r.length]!);
      if (h !== null) { const t = (h.t - 0.5) * 2 * reach; (t >= 0 ? pos : neg).push(t); }
    }
  }
  if (pos.length === 0 || neg.length === 0) return null;
  return Math.min(...pos) - Math.max(...neg);
}

interface Demand {
  kind: "upgrade" | "grid" | "link";
  demand: string;
  river: WaterBody;
  s: number;
  w: number;
  served: number;
  mid: Vec;
  key: string;
  // upgrade
  old?: StreetEdge;
  /** Kept lower edges that end at the old crossing's landing nodes: re-emitted on the new bridge heads. */
  attached?: StreetEdge[];
  // grid
  origin?: CEdge;
  near?: Id;
  target?: { edge: CEdge; pt: Vec };
  /** A planned-link edge that the network step already routed over water: kept as is when served, else removed. */
  link?: CEdge;
  far?: Vec;
}
interface Bridge { mid: Vec; w: number; over: Id; s: number; id: string; mine?: CEdge }

export function applyPlannedCrossings(inp: CrossInput): CrossStats {
  const { m, edges, posOf } = inp;
  const stats: CrossStats = { grid: 0, upgrades: 0, fallbacks: 0, demands: 0, unserved: {} };
  const rivers = Object.values(m.water).filter((w) => w.demolishedBy === undefined && w.type === "river" && w.centreline !== undefined).sort((a, b) => (a.id < b.id ? -1 : 1));
  if (rivers.length === 0) return stats;
  const cums = new Map<Id, number[]>(rivers.map((r) => [r.id, arcLengths(r.centreline as Vec[])]));
  const lower = inp.lowerKept();
  const sOf = (river: WaterBody, a: Vec, b: Vec): number => crossingParam(river, a, b);

  // --- existing bridges (spacing) and the old crossings that may be upgraded
  const bridges: Bridge[] = [];
  const upgradable: StreetEdge[] = [];
  for (const e of lower) {
    if (e.crossing === undefined) continue;
    const pontoon = e.crossing.type === "bridge" && e.tags?.["pontoon"] === "1";
    if ((e.crossing.type === "ford" || e.crossing.type === "ferry" || pontoon) && e.tags?.["demand"] !== undefined) upgradable.push(e);
    if (e.crossing.type === "bridge" && e.tags?.["minor"] === undefined) {
      const river = m.water[e.crossing.over];
      const p = e.path as Vec[];
      bridges.push({ mid: mid(p), w: Number(e.tags?.["w"] ?? 30), over: e.crossing.over, s: river?.centreline !== undefined ? Number(e.tags?.["s"] ?? sOf(river, p[0]!, p[p.length - 1]!)) : 0, id: e.id });
    }
  }
  const links = edges.filter((e) => e.crossing?.type === "bridge" && e.tags?.["role"] === "planned-link" && m.water[e.crossing.over]?.type === "river");
  for (const e of edges) if (e.crossing?.type === "bridge" && e.tags?.["minor"] === undefined && !links.includes(e)) {
    const river = m.water[e.crossing.over];
    bridges.push({ mid: mid(e.path), w: 30, over: e.crossing.over, s: river?.centreline !== undefined ? sOf(river, e.path[0]!, e.path[e.path.length - 1]!) : 0, id: `new:${e.from}:${e.to}`, mine: e });
  }

  // --- navigation: port head per river (C3): the quay point nearest the source end
  const heads = new Map<Id, number>();
  const quays = lower.filter((e) => e.class === "quay");
  for (const river of rivers) {
    const cl = river.centreline as Vec[];
    const reach = (river.widthM ?? 30) / 2 + 60;
    let head = Infinity;
    for (const q of quays) for (const pt of q.path as Vec[]) { const c = closestOnPolyline(pt, cl); if (c.d <= reach) head = Math.min(head, c.s); }
    if (head !== Infinity) heads.set(river.id, head);
  }

  const demands: Demand[] = [];
  const avenues = edges.filter((e) => e.crossing === undefined && (e.cls === "avenue" || e.cls === "boulevard"));
  const P = inp.plannedPopulation;

  // --- upgrades: an old ford, ferry or pontoon in E or on an avenue is a demand again
  for (const old of upgradable) {
    const river = m.water[old.crossing!.over];
    if (river === undefined || river.centreline === undefined) continue;
    const p = old.path as Vec[];
    const c = mid(p);
    const onAvenue = avenues.some((a) => closestOnPolyline(c, a.path).d <= UPGRADE_AVENUE_M);
    if (!inp.inE(c) && !onAvenue) continue;
    // A landing may not stay (INV-08): kept lower edges that end there are re-emitted on new bridge heads, unless a lot fronts them.
    const attached = lower.filter((e) => e.id !== old.id && (e.from === old.from || e.to === old.from || e.from === old.to || e.to === old.to));
    if (attached.some((e) => inp.fronted.has(e.id) || e.crossing !== undefined)) { stats.unserved["geometry"] = (stats.unserved["geometry"] ?? 0) + 1; continue; }
    const s = sOf(river, p[0]!, p[p.length - 1]!);
    const w = Number(old.tags?.["w"] ?? widthAt(river, s, cums.get(river.id)!) ?? 30);
    demands.push({ kind: "upgrade", demand: old.tags!["demand"]!, river, s, w, served: P, mid: c, key: old.id, old, attached });
  }

  // --- planned links over water (Step 6/7 routed them as bare bridges): they are grid demands like any other
  for (const l of links) {
    const river = m.water[l.crossing!.over];
    if (river === undefined || river.centreline === undefined) continue;
    const a = l.path[0]!, b = l.path[l.path.length - 1]!;
    const s = sOf(river, a, b);
    const w = widthAt(river, s, cums.get(river.id)!) ?? Math.max(1, d2(a, b) - 6);
    demands.push({ kind: "link", demand: "grid", river, s, w, served: P / Math.max(1, links.length), mid: mid(l.path), key: `link:${l.from}:${l.to}`, link: l });
  }

  // --- grid demands: a dead-end planned avenue/boulevard/major street facing planned streets across the water
  const deg = new Map<Id, number>();
  for (const e of edges) { deg.set(e.from, (deg.get(e.from) ?? 0) + 1); deg.set(e.to, (deg.get(e.to) ?? 0) + 1); }
  for (const e of lower) { deg.set(e.from, (deg.get(e.from) ?? 0) + 1); deg.set(e.to, (deg.get(e.to) ?? 0) + 1); }
  const rank = (e: CEdge): number => (e.cls === "boulevard" ? 3 : e.cls === "avenue" ? 2 : e.cls === "street" && e.tags?.["family"] === "major" ? 1 : 0);
  const sources = edges.filter((e) => e.crossing === undefined && rank(e) > 0 && e.tags?.["role"] !== "gate-link");
  const totalRank = sources.reduce((t, e) => t + rank(e), 0) || 1;
  for (const e of sources) {
    for (const atEnd of [false, true]) {
      const node = atEnd ? e.to : e.from;
      if ((deg.get(node) ?? 0) !== 1) continue;
      const pEnd = (atEnd ? e.path[e.path.length - 1]! : e.path[0]!) as Vec;
      // Direction: from the point about 15 m back along the street to its end.
      const rev = [...(atEnd ? e.path : [...e.path].reverse())].reverse();
      let back: Vec = rev[rev.length - 1]!, acc = 0;
      for (let i = 1; i < rev.length && acc < 15; i++) { acc += d2(rev[i - 1]!, rev[i]!); back = rev[i]!; }
      const len = d2(back, pEnd);
      if (len < 3) continue;
      const dir: Vec = [(pEnd[0] - back[0]) / len, (pEnd[1] - back[1]) / len];
      for (const river of rivers) {
        const polys = river.area as Polygon[];
        if (distToRings(pEnd, polys) > GRID_BANK_REACH_M) continue;
        const far: Vec = [pEnd[0] + dir[0] * 1500, pEnd[1] + dir[1] * 1500];
        const hits = ringHits(pEnd, far, polys);
        if (hits.length < 2 || hits[0]! > 2 * GRID_BANK_REACH_M) continue;
        const wRay = hits[1]! - hits[0]!;
        const F: Vec = [pEnd[0] + dir[0] * (hits[1]! + 3), pEnd[1] + dir[1] * (hits[1]! + 3)];
        const nearSide = sideOf(river, pEnd);
        let best: { edge: CEdge; pt: Vec; d: number } | null = null;
        for (const t of edges) {
          if (t === e || t.crossing !== undefined || t.tags?.["role"] === "gate-link") continue;
          const c = closestOnPolyline(F, t.path);
          if (c.d > GRID_FAR_BANK_M || sideOf(river, c.pt) === nearSide || distToRings(c.pt, polys) < 1) continue;
          const rel: Vec = [c.pt[0] - pEnd[0], c.pt[1] - pEnd[1]];
          if (rel[0] * dir[0] + rel[1] * dir[1] <= 0 || Math.abs(rel[0] * dir[1] - rel[1] * dir[0]) > GRID_LATERAL_M) continue;
          if (best === null || c.d < best.d) best = { edge: t, pt: c.pt, d: c.d };
        }
        if (best === null) continue;
        const cum = cums.get(river.id)!;
        const s = sOf(river, pEnd, best.pt);
        const w = widthAt(river, s, cum) ?? wRay;
        demands.push({ kind: "grid", demand: "grid", river, s, w, served: (P * rank(e)) / totalRank, mid: mid([pEnd, best.pt]), key: `${e.from}:${e.to}:${atEnd ? 1 : 0}`, origin: e, near: node, target: { edge: best.edge, pt: qVec(best.pt) }, far: pEnd });
        break;
      }
    }
  }
  stats.demands = demands.length;

  // --- serve: C3's kinds (upgrades) first, then grid; each by descending served population / cost
  const cost = (w: number): number => BRIDGE_PARAMS.cost[waterClass(w)];
  const order = (a: Demand, b: Demand): number => (a.kind === b.kind ? 0 : a.kind === "upgrade" ? -1 : 1) || (b.served / (cost(b.w) || 0.5)) - (a.served / (cost(a.w) || 0.5)) || (a.key < b.key ? -1 : 1);
  demands.sort(order);
  const budget = P / PLANNED_BRIDGE_BUDGET_POP;
  let spent = 0;
  // An unserved grid demand gets no fallback (§6.7). A planned link over water is not a demand but the only
  // way a detached planned network joins the town, so it falls back like C3: ford if w ≤ 30 m, else ferry.
  const fail = (why: string, d: Demand): void => {
    stats.unserved[why] = (stats.unserved[why] ?? 0) + 1;
    if (d.kind !== "link") return;
    const l = d.link!;
    // A ford or ferry joins landing nodes: two new ones 3 m in from the link's ends, joined to the old ends by short stubs.
    const a = l.path[0]!, b = l.path[l.path.length - 1]!, len = d2(a, b), u: Vec = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const la = inp.newNode(qVec([a[0] + u[0] * 3, a[1] + u[1] * 3]), "landing"), lb = inp.newNode(qVec([b[0] - u[0] * 3, b[1] - u[1] * 3]), "landing");
    const stub = (f: Id, t: Id): CEdge => ({ from: f, to: t, path: [posOf.get(f)!, posOf.get(t)!], cls: l.cls, widthM: l.widthM, tags: { role: "planned-link", family: "major" } });
    edges.push(stub(l.from, la), stub(lb, l.to));
    l.from = la; l.to = lb; l.path = [posOf.get(la)!, posOf.get(lb)!];
    l.crossing = { type: d.w <= BRIDGE_PARAMS.fordMaxW ? "ford" : "ferry", over: d.river.id };
    l.tags = { ...l.tags, class: waterClass(d.w), s: String(Math.round(d.s)), w: String(Math.round(d.w * 10) / 10), cost: "0", demand: "grid", fallback: why };
    stats.fallbacks++;
  };
  const made: { b: Bridge; edge: CEdge }[] = [];
  const lowerSegs = lower.filter((e) => e.crossing === undefined);
  for (const d of demands) {
    const cls: WaterClass = waterClass(d.w);
    const minor = cls === "minor";
    const c = minor ? 0 : cost(d.w);
    if (!minor) {
      if (inp.townPopulation < PLANNED_BRIDGE_POP_MIN[cls]) { fail("popMin", d); continue; }
      const need = Math.max(PLANNED_BRIDGE_SPACING_MIN_M, PLANNED_BRIDGE_SPACING_PER_W * d.w);
      if (bridges.some((b) => b.id !== d.old?.id && d2(b.mid, d.mid) < need)) { fail("spacing", d); continue; }
      const head = heads.get(d.river.id);
      if (head !== undefined && d.s > head) { fail("navigation", d); continue; }
      if (spent + c > budget + 1e-9) { fail("budget", d); continue; }
    }
    // Geometry: the grid bridge is a straight edge to the far street; it may cross water only (this river) and no street.
    let from: Id, to: Id, path: Vec[], cls0: StreetClass, width: number, name: string | undefined;
    if (d.kind === "link") {
      const l = d.link!;
      from = l.from; to = l.to; path = l.path; cls0 = l.cls; width = l.widthM; name = l.name;
    } else if (d.kind === "upgrade") {
      const o = d.old!;
      const na = inp.newNode(posOf.get(o.from)!, "bridgeHead"), nb = inp.newNode(posOf.get(o.to)!, "bridgeHead");
      const swap = (n: Id): Id => (n === o.from ? na : n === o.to ? nb : n);
      for (const e of edges) { e.from = swap(e.from); e.to = swap(e.to); }
      for (const e of d.attached!) {
        edges.push({ from: swap(e.from), to: swap(e.to), path: (e.path as Vec[]).map((p) => qVec(p)), cls: e.class, widthM: e.widthM, ...(e.name !== undefined ? { name: e.name } : {}), tags: { ...(e.tags ?? {}), replaces: e.id } });
        inp.demolish("streetEdges", e.id, "bridge-upgrade");
      }
      from = na; to = nb; path = (o.path as Vec[]).map((p) => qVec(p));
      cls0 = "street"; width = Math.max(o.widthM, PLANNED_MAJOR_STREET_M); name = o.name;
    } else {
      const a = posOf.get(d.near!)!, T = d.target!.pt;
      const hits = ringHits(a, T, d.river.area as Polygon[]);
      const others = Object.values(m.water).filter((w) => w.id !== d.river.id && w.demolishedBy === undefined);
      if (hits.length !== 2 || others.some((w) => ringHits(a, T, w.area as Polygon[]).length > 0)) { fail("geometry", d); continue; }
      const L = d2(a, T);
      const crossesStreet = (pa: Vec, pb: Vec): boolean => { const h = segIntersect(a, T, pa, pb); return h !== null && h.t * L > 1 && (1 - h.t) * L > 1; };
      let bad = false;
      for (const t of edges) { for (let i = 0; !bad && i + 1 < t.path.length; i++) if (crossesStreet(t.path[i]!, t.path[i + 1]!)) bad = true; if (bad) break; }
      if (!bad) for (const t of lowerSegs) { for (let i = 0; !bad && i + 1 < t.path.length; i++) if (crossesStreet(t.path[i]! as Vec, t.path[i + 1]! as Vec)) bad = true; if (bad) break; }
      for (const b of made) if (!bad && crossesStreet(b.edge.path[0]!, b.edge.path[1]!)) bad = true;
      if (bad) { fail("geometry", d); continue; }
      // Far end: a junction on the target edge (an end node if within 3 m).
      const te = d.target!.edge;
      const near = [te.from, te.to].find((n) => d2(posOf.get(n)!, T) < 3);
      if (near !== undefined) to = near;
      else {
        const cp = closestOnPolyline(T, te.path);
        to = inp.newNode(qVec(cp.pt), "junction");
        const at = posOf.get(to)!;
        const second: CEdge = { ...te, from: to, to: te.to, path: [at, ...te.path.slice(cp.seg + 1)], ...(te.tags !== undefined ? { tags: { ...te.tags } } : {}) };
        delete second.id;
        te.path = [...te.path.slice(0, cp.seg + 1), at];
        te.to = to;
        edges.splice(edges.indexOf(te) + 1, 0, second);
        // Edges that targeted the old second half now belong to `second`; the demand list only reads the first half's points.
        for (const o of demands) if (o.target?.edge === te && closestOnPolyline(o.target.pt, te.path).d > 0.5) o.target.edge = second;
      }
      from = d.near!;
      path = [posOf.get(from)!, posOf.get(to)!];
      const og = d.origin!;
      cls0 = og.cls; width = og.widthM; name = og.name;
    }
    const iron = d.w >= PLANNED_IRON_MIN_W_M && inp.year >= PLANNED_IRON_MIN_YEAR;
    const tags: Record<string, string> = { class: cls, s: String(Math.round(d.s)), w: String(Math.round(d.w * 10) / 10), cost: String(c) };
    if (minor) tags["minor"] = "1";
    else { tags["demand"] = d.demand; tags["material"] = iron ? "iron" : "stone"; }
    if (d.kind === "upgrade") { tags["replaces"] = d.old!.id; }
    const edge: CEdge = { from, to, path, cls: cls0, widthM: width, ...(name !== undefined ? { name } : {}), crossing: { type: "bridge", over: d.river.id }, tags };
    if (d.kind === "upgrade") {
      inp.demolish("streetEdges", d.old!.id, "bridge-upgrade");
      for (const n of [d.old!.from, d.old!.to]) inp.demolish("streetNodes", n, "bridge-upgrade");
    }
    if (d.kind === "link") { edge.tags = { ...d.link!.tags, ...tags }; edges.splice(edges.indexOf(d.link!), 1, edge); }
    else edges.push(edge);
    spent += c;
    if (!minor) { const b: Bridge = { mid: d.mid, w: d.w, over: d.river.id, s: d.s, id: `new:${from}:${to}`, mine: edge }; bridges.push(b); made.push({ b, edge }); }
    else made.push({ b: { mid: d.mid, w: d.w, over: d.river.id, s: d.s, id: "", mine: edge }, edge });
    if (d.kind === "upgrade") stats.upgrades++; else stats.grid++;
  }
  // The lowest bridge above a port head is the draw-span (C3).
  for (const [rid, head] of heads) {
    let lowest: Bridge | null = null;
    for (const b of bridges) if (b.over === rid && b.s <= head && (lowest === null || b.s > lowest.s)) lowest = b;
    if (lowest?.mine?.tags !== undefined && lowest.mine.tags["demand"] !== undefined) lowest.mine.tags["drawSpan"] = "1";
  }
  return stats;
}
