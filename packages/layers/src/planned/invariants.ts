// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a invariants INV-P1…INV-P7 (§7.4). Scoped mode finds the same violations as the full check
// that involve a scoped entity (it computes all and filters).
import { deriveBuildings } from "@burgwright/core";
import type { Invariant, Settlement, Violation } from "@burgwright/core";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { SpatialGrid, distPolylineRing } from "@burgwright/core/geom";
import { grow } from "../geom2/buffer.ts";
import { LotIndex, lotsInCorridor } from "./corridor.ts";
import { BAROQUE_FAN_APEX_M, BAROQUE_SIDE_COS, GATE_JUNCTION_MAX_M, PLANNED_YARD_MAX_SHARE, RING_WIDTH_M, isGateLink } from "./tuning.ts";
import { polygonArea } from "@burgwright/core/geom";
import { areaCentroid } from "@burgwright/core/geom";
import { pointInPolygon } from "@burgwright/core/geom";

type Scope = "all" | { ids: readonly string[]; bbox?: unknown };
const d2 = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
const inScope = (v: Violation, scope: Scope): boolean => scope === "all" || v.entities.some((e) => scope.ids.includes(e.id));
const live = <T extends { demolishedBy?: string }>(o: Record<string, T>): T[] => Object.values(o).filter((e) => e.demolishedBy === undefined);

/** Sample points along a polyline about `step` m apart. */
function sampleLine(pl: readonly Vec[], step: number): Vec[] {
  const out: Vec[] = [pl[0]!];
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1]!, b = pl[i]!, n = Math.max(1, Math.ceil(d2(a, b) / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/**
 * INV-P2's measure: the share of a wall's path (5 m samples, those within `wet` excluded) lying within
 * RING_WIDTH_M/2 + 25 m of a ring polyline; null when no sample counts. Also used by the strategy, which
 * keeps a town wall standing when the ring cannot follow it.
 */
export function ringCoverage(ringPaths: readonly (readonly Vec[])[], wet: readonly Polygon[]): (path: readonly Vec[], closed: boolean) => number | null {
  const grid = new SpatialGrid(60);
  const pts: Vec[] = [];
  for (const pl of ringPaths) for (const p of sampleLine(pl, 5)) { grid.insert(String(pts.length), { minX: p[0], minY: p[1], maxX: p[0], maxY: p[1] }); pts.push(p); }
  const R = RING_WIDTH_M / 2 + 25;
  return (path, closed) => {
    let total = 0, covered = 0;
    for (const p of sampleLine(closed ? [...path, path[0]!] : path, 5)) {
      if (wet.some((poly) => pointInPolygon(p, poly))) continue;
      total++;
      if (grid.query({ minX: p[0] - R, minY: p[1] - R, maxX: p[0] + R, maxY: p[1] + R }).some((k) => d2(pts[Number(k)]!, p) <= R)) covered++;
    }
    return total > 0 ? covered / total : null;
  };
}

const ringEdges = (m: Settlement) => live(m.streetEdges).filter((e) => e.tags?.["role"] === "ring").sort((a, b) => (a.id < b.id ? -1 : 1));

export const INVP1: Invariant = {
  id: "INV-P1",
  summary: "No landmark of a lower layer, nor its lot, is demolished by a higher layer.",
  kinds: ["landmarks", "lots"],
  check(model, scope) {
    const m = model as unknown as Settlement;
    const out: Violation[] = [];
    for (const l of Object.values(m.landmarks).sort((a, b) => (a.id < b.id ? -1 : 1))) {
      if (l.demolishedBy !== undefined && l.demolishedBy !== l.layer) out.push({ invariant: "INV-P1", message: `landmark ${l.id} is demolished by layer ${l.demolishedBy}`, entities: [{ kind: "landmarks", id: l.id }] });
      const lot = l.lot !== null ? m.lots[l.lot] : undefined;
      if (lot !== undefined && lot.demolishedBy !== undefined && lot.demolishedBy !== lot.layer) out.push({ invariant: "INV-P1", message: `lot ${lot.id} of landmark ${l.id} is demolished by layer ${lot.demolishedBy}`, entities: [{ kind: "lots", id: lot.id }, { kind: "landmarks", id: l.id }] });
    }
    return out.filter((v) => inScope(v, scope as Scope));
  },
};

export const INVP2: Invariant = {
  id: "INV-P2",
  summary: "A demolished town wall with a ring laid has ring edges within RING_WIDTH_M/2 + 25 m along ≥ 80% of its length (parts within 30 m of water excluded).",
  kinds: ["walls", "streetEdges"],
  check(model, scope) {
    const m = model as unknown as Settlement;
    const ring = ringEdges(m);
    const out: Violation[] = [];
    if (ring.length === 0) return out;
    const cover = ringCoverage(ring.map((e) => e.path as Vec[]), grow(Object.values(m.water).flatMap((w) => w.area), 30));
    for (const w of Object.values(m.walls).sort((a, b) => (a.id < b.id ? -1 : 1))) {
      if (w.demolishedBy === undefined || w.tags?.["role"] !== "town") continue;
      const c = cover(w.path as Vec[], w.closed);
      if (c !== null && c < 0.8) out.push({ invariant: "INV-P2", message: `ring covers only ${Math.round(100 * c)}% of demolished wall ${w.id}`, entities: [{ kind: "walls", id: w.id }] });
    }
    return out.filter((v) => inScope(v, scope as Scope));
  },
};

export const INVP3: Invariant = {
  id: "INV-P3",
  summary: "Every demolished town-wall gate has a street node within 20 m that ends a ring edge.",
  kinds: ["gates", "streetNodes", "streetEdges"],
  check(model, scope) {
    const m = model as unknown as Settlement;
    const ring = ringEdges(m);
    const out: Violation[] = [];
    if (ring.length === 0) return out;
    const ends = new Set<string>();
    for (const e of ring) { ends.add(e.from); ends.add(e.to); }
    for (const g of Object.values(m.gates).sort((a, b) => (a.id < b.id ? -1 : 1))) {
      if (g.demolishedBy === undefined || m.walls[g.wall]?.tags?.["role"] !== "town") continue;
      const ok = [...ends].some((id) => m.streetNodes[id] !== undefined && d2(m.streetNodes[id]!.at as Vec, g.at as Vec) <= GATE_JUNCTION_MAX_M + 1e-6);
      if (!ok) out.push({ invariant: "INV-P3", message: `demolished gate ${g.id} has no ring junction within ${GATE_JUNCTION_MAX_M} m`, entities: [{ kind: "gates", id: g.id }] });
    }
    return out.filter((v) => inScope(v, scope as Scope));
  },
};

export const INVP4: Invariant = {
  id: "INV-P4",
  summary: "No non-demolished lot overlaps the corridor of a non-demolished avenue or boulevard edge by more than 1 m².",
  kinds: ["lots", "streetEdges"],
  check(model, scope) {
    const m = model as unknown as Settlement;
    const edges = live(m.streetEdges).filter((e) => e.class === "avenue" || e.class === "boulevard").sort((a, b) => (a.id < b.id ? -1 : 1));
    const out: Violation[] = [];
    if (edges.length === 0) return out;
    const index = new LotIndex(live(m.lots).map((l) => ({ id: l.id, area: l.area })));
    for (const e of edges) {
      for (const id of lotsInCorridor(e.path as Vec[], e.widthM, index)) out.push({ invariant: "INV-P4", message: `lot ${id} overlaps the corridor of ${e.class} ${e.id}`, entities: [{ kind: "lots", id }, { kind: "streetEdges", id: e.id }] });
    }
    return out.filter((v) => inScope(v, scope as Scope));
  },
};

/** INV-P5 tolerance beyond half the street width (m); equals the core FRONTAGE_TOLERANCE_M. */
const P5_TOLERANCE_M = 1.0;


export const INVP5: Invariant = {
  id: "INV-P5",
  summary: "Every live planned street or lane (not a gate-link, planned-link, approach or bridge) has a non-open lot with a building, or a landmark lot, within widthM/2 + FRONTAGE_TOLERANCE_M, unless removing it would disconnect a component.",
  kinds: ["streetEdges", "lots", "landmarks"],
  check(model, scope) {
    const m = model as unknown as Settlement;
    const edges = live(m.streetEdges).filter((e) => e.layer === "planned" && (e.class === "street" || e.class === "lane") && !isGateLink(e.tags) && e.tags?.["role"] !== "planned-link" && e.tags?.["role"] !== "approach" && e.crossing === undefined).sort((a, b) => (a.id < b.id ? -1 : 1));
    const out: Violation[] = [];
    if (edges.length === 0) return out;
    const lm = new Set<string>();
    for (const l of live(m.landmarks)) if (l.lot !== null && l.lot !== undefined) lm.add(l.lot);
    const grid = new SpatialGrid(60);
    const lots = live(m.lots).filter((l) => l.use !== "open" || lm.has(l.id) || l.tags?.["park"] === "1");
    for (const l of lots) {
      let xs = Infinity, ys = Infinity, xe = -Infinity, ye = -Infinity;
      for (const [x, y] of l.area.outer) { if (x < xs) xs = x; if (y < ys) ys = y; if (x > xe) xe = x; if (y > ye) ye = y; }
      grid.insert(l.id, { minX: xs, minY: ys, maxX: xe, maxY: ye });
    }
    const builds = new Map<string, boolean>();
    const has = (id: string): boolean => { let b = builds.get(id); if (b === undefined) { b = lm.has(id) || m.lots[id]?.tags?.["park"] === "1" || deriveBuildings(model as never, id).length > 0; builds.set(id, b); } return b; };
    const unserved: typeof edges = [];
    for (const e of edges) {
      const r = e.widthM / 2 + P5_TOLERANCE_M;
      let xs = Infinity, ys = Infinity, xe = -Infinity, ye = -Infinity;
      for (const [x, y] of e.path) { if (x < xs) xs = x; if (y < ys) ys = y; if (x > xe) xe = x; if (y > ye) ye = y; }
      const near = grid.query({ minX: xs - r, minY: ys - r, maxX: xe + r, maxY: ye + r }).sort();
      if (!near.some((id) => distPolylineRing(e.path as Vec[], m.lots[id]!.area.outer) <= r + 1e-9 && has(id))) unserved.push(e);
    }
    if (unserved.length === 0) return out;
    // Needed for INV-07: an edge whose removal would cut a piece with edges of its own off its component.
    const all = live(m.streetEdges);
    const adj = new Map<string, string[]>();
    for (const e of all) for (const n of [e.from, e.to]) { const l = adj.get(n) ?? []; l.push(e.id); adj.set(n, l); }
    const byId = new Map(all.map((e) => [e.id, e]));
    for (const e of unserved) {
      const leaf = (adj.get(e.from)?.length ?? 0) <= 1 || (adj.get(e.to)?.length ?? 0) <= 1;
      let needed = false;
      if (!leaf && e.from !== e.to) {
        // Is the end `to` still reachable from `from` without `e`? If not, `e` is a bridge between two pieces.
        const seen = new Set<string>([e.from]);
        const stack = [e.from];
        while (stack.length > 0 && !seen.has(e.to)) {
          const x = stack.pop()!;
          for (const k of adj.get(x) ?? []) { if (k === e.id) continue; const f = byId.get(k)!; const y = f.from === x ? f.to : f.from; if (!seen.has(y)) { seen.add(y); stack.push(y); } }
        }
        needed = !seen.has(e.to);
      }
      if (!needed) out.push({ invariant: "INV-P5", message: `planned ${e.class} ${e.id} is fronted by no lot with a building and no landmark lot`, entities: [{ kind: "streetEdges", id: e.id }] });
    }
    return out.filter((v) => inScope(v, scope as Scope));
  },
};

const vecTag = (t: string | undefined): Vec | null => {
  if (t === undefined) return null;
  const [a, b] = t.split(",").map(Number);
  return Number.isFinite(a) && Number.isFinite(b) ? [a!, b!] : null;
};

export const INVP7: Invariant = {
  id: "INV-P7",
  summary: "A baroque planned layer keeps every planned lot without `from` within ±100° of its gate road's direction seen from the main market; a capital has exactly one palace and 3 or 5 role=fan avenues (by `ray` tag) ending within 40 m of its forecourt.",
  kinds: ["lots", "landmarks", "streetEdges", "districts"],
  check(model, scope) {
    const m = model as unknown as Settlement;
    const out: Violation[] = [];
    for (const layer of m.layers.filter((l) => l.kind === "planned")) {
      const P = layer.params as { style?: string; capital?: boolean } | null;
      if (P?.style !== "baroque") continue;
      const L = layer.id;
      // The side the strategy chose (§6.10): market point and gate-road direction, recorded on the layer's districts.
      const d = live(m.districts).filter((x) => x.layer === L && x.tags?.["neustadtDir"] !== undefined).sort((a, b) => (a.id < b.id ? -1 : 1))[0];
      const from = vecTag(d?.tags?.["neustadtFrom"]), dir = vecTag(d?.tags?.["neustadtDir"]);
      const lots = live(m.lots).filter((l) => l.layer === L && l.tags?.["from"] === undefined).sort((a, b) => (a.id < b.id ? -1 : 1));
      if (lots.length > 0 && (from === null || dir === null)) out.push({ invariant: "INV-P7", message: `baroque layer ${L} records no Neustadt side on its districts`, entities: [{ kind: "lots", id: lots[0]!.id }] });
      else if (from !== null && dir !== null) {
        for (const l of lots) {
          const c = areaCentroid(l.area), dx = c[0] - from[0], dy = c[1] - from[1], r = Math.sqrt(dx * dx + dy * dy);
          if (r > 1e-9 && (dx * dir[0] + dy * dir[1]) / r < BAROQUE_SIDE_COS) out.push({ invariant: "INV-P7", message: `planned lot ${l.id} lies more than 100° off the Neustadt's gate road`, entities: [{ kind: "lots", id: l.id }] });
        }
      }
      if (P.capital !== true) continue;
      const palaces = live(m.landmarks).filter((l) => l.layer === L && l.type === "palace").sort((a, b) => (a.id < b.id ? -1 : 1));
      if (palaces.length !== 1) { out.push({ invariant: "INV-P7", message: `baroque capital layer ${L} has ${palaces.length} palace landmarks, not 1`, entities: palaces.map((p) => ({ kind: "landmarks" as const, id: p.id })) }); continue; }
      const pal = palaces[0]!;
      const edges = live(m.streetEdges).filter((e) => e.layer === L).sort((a, b) => (a.id < b.id ? -1 : 1));
      const nodeAt = (id: string): Vec | null => (m.streetNodes[id]?.at as Vec | undefined) ?? null;
      // The forecourt square: the end of the forecourt street away from the palace front (else the front itself).
      let apex: Vec = pal.at as Vec;
      const fc = edges.find((e) => e.tags?.["role"] === "forecourt");
      if (fc !== undefined) {
        const a = nodeAt(fc.from), b = nodeAt(fc.to);
        if (a !== null && b !== null) apex = d2(a, pal.at as Vec) >= d2(b, pal.at as Vec) ? a : b;
      }
      const fan = edges.filter((e) => e.class === "avenue" && e.tags?.["role"] === "fan" && [nodeAt(e.from), nodeAt(e.to)].some((p) => p !== null && d2(p, apex) <= BAROQUE_FAN_APEX_M));
      // The planarized network splits a ray into pieces (tag `ray` kept): one avenue per ray.
      const rays = new Set(fan.map((e) => e.tags?.["ray"] ?? e.id)).size;
      if (rays !== 3 && rays !== 5) out.push({ invariant: "INV-P7", message: `palace ${pal.id} has ${rays} fan avenues from its forecourt, not 3 or 5`, entities: [{ kind: "landmarks", id: pal.id }, ...fan.map((e) => ({ kind: "streetEdges" as const, id: e.id }))] });
    }
    return out.filter((v) => inScope(v, scope as Scope));
  },
};

/**
 * INV-P6 (§7.4, Amendment 3): in every live planned block holding no `park=1` and no landmark lot, `yard` lots cover at
 * most PLANNED_YARD_MAX_SHARE of the block (year >= 1850: 0.25; baroque, villa blocks and earlier years: 0.5), and at
 * least one lot is a non-open lot with a building.
 */
export const INVP6: Invariant = {
  id: "INV-P6",
  summary: "A planned block without a park or landmark lot has yards on at most 25% of its area (baroque, villa: 50%) and a lot with a building.",
  kinds: ["blocks", "lots"],
  check(model, scope) {
    const m = model as unknown as Settlement;
    const out: Violation[] = [];
    const layers = new Map(m.layers.filter((L) => L.strategy.id === "planned.extension").map((L) => [L.id, L] as const));
    if (layers.size === 0) return out;
    const lm = new Set<string>();
    for (const l of live(m.landmarks)) if (l.lot !== null && l.lot !== undefined) lm.add(l.lot);
    const lotsOf = new Map<string, typeof m.lots[string][]>();
    for (const l of live(m.lots).sort((a, b) => (a.id < b.id ? -1 : 1))) { const a = lotsOf.get(l.block); if (a === undefined) lotsOf.set(l.block, [l]); else a.push(l); }
    for (const b of live(m.blocks).sort((a, c) => (a.id < c.id ? -1 : 1))) {
      const L = layers.get(b.layer);
      if (L === undefined) continue;
      const ls = lotsOf.get(b.id) ?? [];
      if (ls.some((l) => l.tags?.["park"] === "1" || lm.has(l.id) || l.tags?.["landmark"] !== undefined)) continue;
      const year = L.era?.to ?? L.era?.from ?? 1850;
      const baroque = (L.params as { style?: string } | undefined)?.style === "baroque";
      const villa = ls.some((l) => l.tags?.["form"] === "villa");
      const share = year >= 1850 && !baroque && !villa ? PLANNED_YARD_MAX_SHARE.modern : PLANNED_YARD_MAX_SHARE.other;
      const A = polygonArea(b.area as Polygon);
      const yard = ls.filter((l) => l.use === "yard").reduce((s2, l) => s2 + polygonArea(l.area as Polygon), 0);
      if (yard > share * A) out.push({ invariant: "INV-P6", message: `planned block ${b.id}: yards cover ${((100 * yard) / A).toFixed(0)}% of ${A.toFixed(0)} m² (max ${share * 100}%)`, entities: [{ kind: "blocks", id: b.id }] });
      if (!ls.some((l) => l.use !== "open" && l.use !== "yard" && deriveBuildings(model, l.id).length > 0)) out.push({ invariant: "INV-P6", message: `planned block ${b.id} has no lot with a building`, entities: [{ kind: "blocks", id: b.id }] });
    }
    return out.filter((v) => inScope(v, scope as Scope));
  },
};

/** INV-P6 is a check for the Step 24a probe; Step 24b adds it here once generation satisfies it. */
export const PLANNED_INVARIANTS: readonly Invariant[] = [INVP1, INVP2, INVP3, INVP4, INVP5, INVP7];
