// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 24a (§6.4 block shape, §6.5 built cover, §7.4 INV-P6, §8.2): per-seed measurements of the planned layer
// for the probe (scripts/planned-probe.ts) and, later, the sweep shards.
import { deriveBuildings } from "@burgwright/core";
import type { Invariant, Polygon, ReadonlyModel, Settlement } from "@burgwright/core";
import { distPointSegment, polygonArea } from "@burgwright/core/geom";
import type { Vec } from "@burgwright/core/geom";
import { obb } from "../src/geom2/util.ts";
import { PLANNED_LOT_D_MIN } from "../src/planned/tuning.ts";

export interface PlannedMetrics {
  year: number;
  baroque: boolean;
  blocks: number;
  blocksHa: number;
  lotless: number;
  yardHa: number;
  /** Footprint and block area (m²) over planned blocks holding lots (all), and the per-block cover ratios. */
  builtM2: number;
  coverAll: number;
  coverMedian: number;
  /** §6.4 numbers over street-bounded perimeter blocks (no park, landmark, from; not cut by E's edge; not residual). */
  shapeBlocks: number;
  shortMedian: number;
  aspectMedian: number;
  thinShare: number;
  /** The measured blocks thinner than thinLimitM (dev diagnosis): id, short and long side (m), street roles around. */
  thinBlocks?: { id: string; short: number; long: number; roles: string[] }[];
  thinLimitM: number;
  /** Residual pieces (§6.4, Amendment 4): street-bounded perimeter blocks with less than half their boundary on
   *  planned streamline streets (role=planned); left out of the shape numbers above. */
  residual: number;
  residualHa: number;
  plannedLots: number;
  /** Per-block values for pooling over seeds (Step 24d): shape blocks' short sides and aspects; built cover of
   *  perimeter blocks (no villa lot) and of villa blocks (any villa lot). */
  shorts: number[];
  aspects: number[];
  perimeterCovers: number[];
  villaCovers: number[];
  /** §6.4 Patchwork orientation (Step 25): share of the planned layer's street length (role planned, seam, diagonal)
   *  per 10° orientation bin, folded mod 90° (9 circular bins); and the edge counts by role. */
  orientShares: number[];
  roles: Record<string, number>;
}

/** Roles of planned streamline-type streets: counted as "planned streamline streets" for residual pieces and orientation. */
export const STREAMLINE_ROLES = new Set(["planned", "seam", "diagonal"]);

/** A block side counts as on a street when its midpoint lies within half the street's width + this (m). */
const ON_STREET_M = 2;
/** Share of a block's boundary on streets for it to count as street-bounded (not cut by E's edge). */
const STREET_BOUNDED = 0.9;
/** Share of a block's boundary on planned streamline streets below which it is a residual piece (§6.4, Amendment 4). */
const STREAMLINE_MIN = 0.5;

/**
 * §6.4 orientation invariant [Amendment 5]: bins of `binDeg` over a 90° circle; a peak is a local maximum (>= the left
 * neighbour, > the right, circular) holding >= `share`; the invariant holds when two peaks are >= `sepDeg` apart (circular).
 * Returns the qualifying peaks as bin indices.
 */
export function orientationPeaks(shares: readonly number[], share: number, sepDeg: number, binDeg = 10): { peaks: number[]; ok: boolean } {
  const n = shares.length, peaks: number[] = [];
  for (let i = 0; i < n; i++) if (shares[i]! >= share && shares[i]! >= shares[(i + n - 1) % n]! && shares[i]! > shares[(i + 1) % n]!) peaks.push(i);
  const sep = (a: number, b: number): number => { const d = Math.abs(a - b) * binDeg; return Math.min(d, n * binDeg - d); };
  const ok = peaks.some((a, i) => peaks.some((b, j) => j > i && sep(a, b) >= sepDeg));
  return { peaks, ok };
}

export const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const k = s.length >> 1;
  return s.length === 0 ? NaN : s.length % 2 === 1 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
};

export function plannedMetrics(model: Settlement): PlannedMetrics | null {
  const Ls = model.layers.filter((x) => x.strategy.id === "planned.extension");
  if (Ls.length === 0) return null;
  const ids = new Set(Ls.map((L) => L.id));
  const ro = model as unknown as ReadonlyModel;
  const live = <T extends { demolishedBy?: string }>(o: Record<string, T>): T[] => Object.values(o).filter((e) => e.demolishedBy === undefined);
  const L = Ls[0]!;
  const year = L.era?.to ?? L.era?.from ?? 1850;
  const lm = new Set<string>();
  for (const x of live(model.landmarks)) if (x.lot !== null && x.lot !== undefined) lm.add(x.lot);
  const lotsOf = new Map<string, (typeof model.lots)[string][]>();
  for (const l of live(model.lots)) { const a = lotsOf.get(l.block); if (a === undefined) lotsOf.set(l.block, [l]); else a.push(l); }
  const edges = live(model.streetEdges);
  const thinM = 2 * PLANNED_LOT_D_MIN + 8;
  const shorts: number[] = [], aspects: number[] = [], covers: number[] = [];
  const out: PlannedMetrics = { year, baroque: (L.params as { style?: string }).style === "baroque", blocks: 0, blocksHa: 0, lotless: 0, yardHa: 0, builtM2: 0, coverAll: NaN, coverMedian: NaN, shapeBlocks: 0, shortMedian: NaN, aspectMedian: NaN, thinShare: NaN, thinLimitM: thinM, residual: 0, residualHa: 0, plannedLots: 0, shorts: [], aspects: [], perimeterCovers: [], villaCovers: [], orientShares: [], roles: {} };
  const bins = new Array<number>(9).fill(0);
  let streetLen = 0;
  for (const e of edges) {
    if (!ids.has(e.layer)) continue;
    const role = e.tags?.["role"] ?? "-";
    out.roles[role] = (out.roles[role] ?? 0) + 1;
    if (!STREAMLINE_ROLES.has(role)) continue;
    for (let k = 1; k < e.path.length; k++) {
      const dx = e.path[k]![0] - e.path[k - 1]![0], dy = e.path[k]![1] - e.path[k - 1]![1], len = Math.sqrt(dx * dx + dy * dy);
      if (!(len > 0)) continue;
      let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      deg = ((deg % 90) + 90) % 90; // folded mod 90°: one grid's two families are one direction (§6.4, Amendment 5)
      bins[Math.min(8, Math.floor(deg / 10))]! += len;
      streetLen += len;
    }
  }
  out.orientShares = bins.map((b) => (streetLen > 0 ? b / streetLen : 0));
  let areaSum = 0;
  for (const b of live(model.blocks).filter((x) => ids.has(x.layer)).sort((a, c) => (a.id < c.id ? -1 : 1))) {
    const ls = lotsOf.get(b.id) ?? [];
    const A = polygonArea(b.area as Polygon);
    out.blocks++; out.blocksHa += A / 10_000;
    if (ls.length === 0) { out.lotless++; continue; }
    for (const l of ls) { if (l.tags?.["form"] === "perimeter" || l.tags?.["form"] === "villa") out.plannedLots++; if (l.use === "yard") out.yardHa += polygonArea(l.area as Polygon) / 10_000; }
    const special = ls.some((l) => l.tags?.["park"] === "1" || lm.has(l.id) || l.tags?.["landmark"] !== undefined || l.tags?.["from"] !== undefined);
    if (special) continue;
    let built = 0;
    for (const l of ls) for (const s of deriveBuildings(ro, l.id)) built += polygonArea(s.footprint);
    out.builtM2 += built; areaSum += A; covers.push(built / A);
    if (ls.some((l) => l.tags?.["form"] === "villa")) out.villaCovers.push(built / A);
    else if (ls.some((l) => l.tags?.["form"] === "perimeter")) out.perimeterCovers.push(built / A);
    if (ls.some((l) => l.tags?.["form"] === "villa") || !ls.some((l) => l.tags?.["form"] === "perimeter")) continue;
    const ring = b.area.outer as Vec[];
    const bx = ring.reduce((r, p) => [Math.min(r[0]!, p[0]), Math.min(r[1]!, p[1]), Math.max(r[2]!, p[0]), Math.max(r[3]!, p[1])], [Infinity, Infinity, -Infinity, -Infinity]);
    const near = edges.filter((e) => e.path.some((p) => p[0] >= bx[0]! - 60 && p[0] <= bx[2]! + 60 && p[1] >= bx[1]! - 60 && p[1] <= bx[3]! + 60));
    let on = 0, onSl = 0, tot = 0;
    const roles = new Set<string>();
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i]!, q = ring[(i + 1) % ring.length]!, len = Math.sqrt((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2);
      const mid: Vec = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      tot += len;
      const hit = near.filter((e) => e.path.some((_, k) => k > 0 && distPointSegment(mid, e.path[k - 1] as Vec, e.path[k] as Vec) <= e.widthM / 2 + ON_STREET_M));
      if (hit.length > 0) on += len;
      for (const e of hit) roles.add(`${e.tags?.["role"] ?? e.class}${ids.has(e.layer) ? "" : "(old)"}`);
      if (hit.some((e) => ids.has(e.layer) && STREAMLINE_ROLES.has(e.tags?.["role"] ?? ""))) onSl += len;
    }
    if (on < STREET_BOUNDED * tot) continue;
    if (onSl < STREAMLINE_MIN * tot) { out.residual++; out.residualHa += A / 10_000; continue; }
    const o = obb(ring);
    shorts.push(2 * o.halfWid); aspects.push(o.halfLen / Math.max(o.halfWid, 1e-6));
    if (2 * o.halfWid < thinM) (out.thinBlocks ??= []).push({ id: b.id, short: 2 * o.halfWid, long: 2 * o.halfLen, roles: [...roles].sort() });
  }
  out.coverAll = areaSum > 0 ? out.builtM2 / areaSum : NaN;
  out.coverMedian = median(covers);
  out.shapeBlocks = shorts.length;
  out.shorts = shorts; out.aspects = aspects;
  out.shortMedian = median(shorts);
  out.aspectMedian = median(aspects);
  out.thinShare = shorts.length > 0 ? shorts.filter((s) => s < thinM).length / shorts.length : NaN;
  return out;
}

/** Violation ids of an invariant over the whole model, restricted to the planned layer's blocks (INV-L3, INV-P6). */
export function plannedFailures(model: Settlement, inv: Invariant): number {
  return inv.check(model as unknown as ReadonlyModel, "all").length;
}
