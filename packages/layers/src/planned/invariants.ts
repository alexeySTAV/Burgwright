// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a invariants INV-P1…INV-P4 (§7.4). Scoped mode finds the same violations as the full check
// that involve a scoped entity (it computes all and filters).
import type { Invariant, Settlement, Violation } from "@burgwright/core";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { SpatialGrid } from "@burgwright/core/geom";
import { grow } from "../geom2/buffer.ts";
import { LotIndex, lotsInCorridor } from "./corridor.ts";
import { GATE_JUNCTION_MAX_M, RING_WIDTH_M } from "./tuning.ts";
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

export const PLANNED_INVARIANTS: readonly Invariant[] = [INVP1, INVP2, INVP3, INVP4];
