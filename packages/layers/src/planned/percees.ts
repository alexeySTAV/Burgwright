// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Percées (M3a §6.8, Step 10): straight avenues cut from ring gate junctions through the old core to
// the main market (a street junction at the plaza edge) or the principal worship landmark. Candidates
// that come within 5 m of a landmark lot, a landmark footprint or a citadel wall, or within the corridor
// of water, are rejected; one bend of at most 15° is allowed. Score: fewer lots demolished per 100 m,
// then shorter, ties by gate id. The corridor demolishes the lower lots and street edges it overlaps;
// each cut street is re-emitted from its outside ends to new junctions on the percée (fragments < 20 m
// dropped unless the graph needs them); lots fronting a cut street are re-emitted fronting its new
// parts; the remainder of each demolished lot becomes a margin lot fronting the percée. When no base line is admissible,
// a wider search (more end junctions, bends anywhere within 15°) runs (Step 21n).
import type { Id, Lot, Rng, Settlement, StreetClass, StreetEdge, StreetNode } from "@burgwright/core";
import { SpatialGrid, polygonArea, qVec } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { bufferPolyline, grow, shrink } from "../geom2/buffer.ts";
import { difference, intersection, intersectionArea } from "../geom2/boolean.ts";
import { SegmentIndex } from "../geom2/segindex.ts";
import { arcLengths, closestOnPolyline, closestOnSegment, segIntersect, slice } from "../geom2/util.ts";
import { lotsInCorridor } from "./corridor.ts";
import type { LotIndex } from "./corridor.ts";
import { PERCEE_WIDTH_M, STRICT_M2 } from "./tuning.ts";

const HALF = PERCEE_WIDTH_M / 2;
/** Clearance from landmark lots, footprints and citadel walls beyond the corridor (§6.8). */
const LANDMARK_CLEAR_M = 5;
/** cos 15°: the largest bend allowed (§6.8). */
const COS_MAX_BEND = 0.9659258262890683;
/** Percées closer than this are not both taken (§6.8). */
const MIN_SEPARATION_M = 200;
/** Re-emitted street fragments shorter than this are dropped (§6.8). */
const MIN_FRAGMENT_M = 20;
/** Margin lot thresholds (§6.8). */
const MARGIN_MIN_M2 = 120;
const MARGIN_MIN_DEPTH_M = 10;
/** Remainders smaller than this are dropped, not made `open` lots. ASSUMPTION [VERIFY] */
const OPEN_MIN_M2 = 15;
/** Gap between the corridor and the margin lots (absorbs quantization; INV-P4 allows 1 m²). */
const MARGIN_GAP_M = 0.3;
/** A margin piece outside its block is clipped to the block shrunk by this (absorbs 0.1 m rounding). */
const BLOCK_PULL_M = 0.1;
/** A margin piece standing more than BLOCK_TOL_M2 outside its block is clipped; a final piece may stand out up to
 * BLOCK_KEEP_M2 (INV-L2 allows 0.5 m²). */
const BLOCK_TOL_M2 = 0.05, BLOCK_KEEP_M2 = 0.25;
/**
 * A margin piece leaning over a neighbour lot by more than this (m²) is cut against the neighbour grown by
 * NEIGHBOUR_PULL_M: two 0.1 m quanta, so re-rounded cut ends stay on the piece's side of the shared side.
 */
const NEIGHBOUR_TOL_M2 = 0.05;
const NEIGHBOUR_PULL_M = 0.2;
/** Target junctions lie this far from the market / worship lot. ASSUMPTION [VERIFY] */
const TARGET_REACH_M = { min: HALF + LANDMARK_CLEAR_M + 0.5, max: 90 } as const;
const TARGET_NODES = 6;
/** Wide search (no base candidate admissible): end junctions per target, bend positions and offsets (share of the
 * largest offset a bend at that position may take). ASSUMPTION [VERIFY] */
const WIDE_TARGET_NODES = 12;
const WIDE_BEND_AT = [0.5, 0.35, 0.65, 0.2, 0.8] as const;
const WIDE_BEND_OFFSETS = [0.25, 0.5, 0.75, 0.98] as const;
/** Near the ring junction the ring boulevard's own corridor applies (RING_WIDTH_M / 2). */
const START_EXEMPT_M = 20;
/** Streets meeting the end junction keep their first metres in the corridor's end cap. */
const END_EXEMPT_M = HALF + 2;
/** Shared-target percées are compared beyond this distance from their ends. ASSUMPTION [VERIFY] */
const SHARED_END_M = 60, SHARED_END_SKIP_M = 250;
const MIN_LENGTH_M = 100;

export interface PEdge { from: Id; to: Id; path: Vec[]; cls: StreetClass; widthM: number; name?: string; tags?: Record<string, string> }
export interface PerceeStart { gate: Id; node: Id; at: Vec }
export interface PerceeLot { area: Polygon; front: PEdge; src: Lot; kind: "margin" | "open" | "copy"; storeys?: number; wealth?: number }

export interface PerceeInput {
  m: Settlement;
  count: number;
  starts: readonly PerceeStart[];
  /** Live lower edges still kept (not re-emitted or demolished). */
  lowerEdges: readonly StreetEdge[];
  /** New edges so far (ring, gate links, approach pieces). */
  newEdges: readonly PEdge[];
  landmarkPolys: readonly Polygon[];
  servedByLandmark: ReadonlySet<string>;
  lots: readonly Lot[];
  lotIndex: LotIndex;
  /** Lots already demolished by this layer. */
  skipLots: ReadonlySet<string>;
  posOf: ReadonlyMap<Id, Vec>;
  newNode: (p: Vec, type?: StreetNode["type"]) => Id;
  rng: (key: string) => Rng;
  info: (msg: string, f: Record<string, unknown>) => void;
}

export interface PerceeResult {
  /** Percée pieces and re-emitted street parts. */
  edges: PEdge[];
  cutEdges: Id[];
  /** New edges to remove (gate links left without their gate street). */
  dropNew: Set<PEdge>;
  demolishLots: Id[];
  lots: PerceeLot[];
  stats: Record<string, number>;
}

const d2 = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
const pathLen = (pl: readonly Vec[]): number => { let s = 0; for (let i = 1; i < pl.length; i++) s += d2(pl[i - 1]!, pl[i]!); return s; };

function samples(pl: readonly Vec[], step: number): Vec[] {
  const out: Vec[] = [pl[0]!];
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1]!, b = pl[i]!, n = Math.max(1, Math.ceil(d2(a, b) / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/** Smallest distance between two segments. */
function segSegDist(a: Vec, b: Vec, c: Vec, d: Vec): number {
  if (segIntersect(a, b, c, d) !== null) return 0;
  return Math.min(closestOnSegment(a, c, d).d, closestOnSegment(b, c, d).d, closestOnSegment(c, a, b).d, closestOnSegment(d, a, b).d);
}

/** Smallest distance from a polyline to a closed ring. */
export function distPolylineRing(pl: readonly Vec[], ring: readonly Vec[]): number {
  let best = Infinity;
  for (let i = 0; i + 1 < pl.length; i++) for (let j = 0; j < ring.length; j++) {
    const d = segSegDist(pl[i]!, pl[i + 1]!, ring[j]!, ring[(j + 1) % ring.length]!);
    if (d < best) best = d;
  }
  return best;
}

/** True iff distPolylineRing(pl, ring) < d. Skips a ring whose bbox is >= d from every segment of pl. */
function withinPolylineRing(pl: readonly Vec[], ring: readonly Vec[], d: number): boolean {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of ring) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
  const corners: Vec[] = [[minX, minY], [maxX, minY], [maxX, maxY], [minX, maxY]];
  const live: number[] = [];
  for (let i = 0; i + 1 < pl.length; i++) {
    const a = pl[i]!, b = pl[i + 1]!;
    if (Math.max(Math.min(a[0], b[0]) - maxX, minX - Math.max(a[0], b[0]), 0) >= d) continue;
    if (Math.max(Math.min(a[1], b[1]) - maxY, minY - Math.max(a[1], b[1]), 0) >= d) continue;
    if (a[0] < minX || a[0] > maxX || a[1] < minY || a[1] > maxY || b[0] < minX || b[0] > maxX || b[1] < minY || b[1] > maxY) {
      let bd = Infinity;
      for (let k = 0; k < 4; k++) { const e = segSegDist(a, b, corners[k]!, corners[(k + 1) % 4]!); if (e < bd) bd = e; }
      if (bd >= d && !(a[0] >= minX && a[0] <= maxX && a[1] >= minY && a[1] <= maxY)) continue;
    }
    live.push(i);
  }
  for (const i of live) for (let j = 0; j < ring.length; j++) {
    if (segSegDist(pl[i]!, pl[i + 1]!, ring[j]!, ring[(j + 1) % ring.length]!) < d) return true;
  }
  return false;
}

function bboxOf(pts: readonly Vec[], pad: number): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

/** Largest offset h (share of the chord) of a bend at f (share of the chord) that keeps the bend within 15°. */
function maxBendOffset(f: number): number {
  const cosAt = (h: number): number => (f * (1 - f) - h * h) / (Math.sqrt(f * f + h * h) * Math.sqrt((1 - f) * (1 - f) + h * h));
  let lo = 0, hi = 0.5;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (cosAt(mid) >= COS_MAX_BEND) lo = mid; else hi = mid; }
  return lo;
}

interface Candidate { start: PerceeStart; target: string; end: Id; path: Vec[]; len: number; lots: number; score: number }

export function cutPercees(I: PerceeInput): PerceeResult {
  const res: PerceeResult = { edges: [], cutEdges: [], dropNew: new Set(), demolishLots: [], lots: [], stats: { percees: 0, candidates: 0 } };
  if (I.count <= 0 || I.starts.length === 0) return res;
  const m = I.m;
  const live = <T extends { demolishedBy?: string }>(o: Record<string, T>): T[] => Object.values(o).filter((e) => e.demolishedBy === undefined);

  // --- targets: the main market (no goods) and the principal worship landmark
  const lms = live(m.landmarks).sort((a, b) => (a.id < b.id ? -1 : 1));
  const polyOf = (l: (typeof lms)[number]): Polygon | null => (l.lot !== null && m.lots[l.lot] !== undefined ? m.lots[l.lot]!.area : l.footprint ?? null);
  const market = lms.filter((l) => l.type === "market" && l.tags?.["goods"] === undefined && polyOf(l) !== null)[0];
  const worshipRank = (t: string): number => (t === "cathedral" ? 0 : t === "church" || t === "temple" || t === "mosque" || t === "synagogue" ? 1 : 9);
  const worship = lms.filter((l) => worshipRank(l.type) < 9 && polyOf(l) !== null)
    .sort((a, b) => worshipRank(a.type) - worshipRank(b.type) || polygonArea(polyOf(b)!) - polygonArea(polyOf(a)!) || (a.id < b.id ? -1 : 1))[0];
  const targets = [market, worship].filter((l): l is NonNullable<typeof l> => l !== undefined);

  // --- indexes
  const obstacles = new SegmentIndex(40);
  for (const p of I.landmarkPolys) obstacles.addPolygon(p);
  for (const w of live(m.walls)) if (w.tags?.["role"] !== "town") obstacles.addPolyline(w.closed ? [...w.path, w.path[0]!] as Vec[] : w.path as Vec[]);
  const water = new SegmentIndex(40);
  for (const w of live(m.water)) for (const p of w.area) water.addPolygon(p);
  const edgeGrid = new SpatialGrid(60);
  const lowerById = new Map<Id, StreetEdge>();
  for (const e of I.lowerEdges) { lowerById.set(e.id, e); edgeGrid.insert(e.id, bboxOf(e.path as Vec[], 0)); }
  const deg = new Map<Id, number>();
  for (const e of I.lowerEdges) { deg.set(e.from, (deg.get(e.from) ?? 0) + 1); deg.set(e.to, (deg.get(e.to) ?? 0) + 1); }

  /** Inside the corridor of C for the overlap test (ends exempt where the ring / end cap apply). */
  const insideOf = (C: readonly Vec[], S: Vec, T: Vec, nearT: boolean) => (p: Vec): boolean =>
    closestOnPolyline(p, C).d < HALF - 0.25 && d2(p, S) > START_EXEMPT_M && !(nearT && d2(p, T) < END_EXEMPT_M);

  const overlapped = (C: readonly Vec[], S: Vec, T: Vec, endNode: Id): StreetEdge[] => {
    const out: StreetEdge[] = [];
    for (const id of edgeGrid.query(bboxOf(C, HALF)).sort()) {
      const e = lowerById.get(id)!;
      const inside = insideOf(C, S, T, e.from === endNode || e.to === endNode);
      if (samples(e.path as Vec[], 2).some(inside)) out.push(e);
    }
    return out;
  };

  const evaluate = (start: PerceeStart, end: Id, C: Vec[]): { lots: number; len: number } | null => {
    const len = pathLen(C);
    if (len < MIN_LENGTH_M) return null;
    for (let i = 1; i + 1 < C.length; i++) {
      const u: Vec = [C[i]![0] - C[i - 1]![0], C[i]![1] - C[i - 1]![1]], v: Vec = [C[i + 1]![0] - C[i]![0], C[i + 1]![1] - C[i]![1]];
      if ((u[0] * v[0] + u[1] * v[1]) / (Math.sqrt(u[0] ** 2 + u[1] ** 2) * Math.sqrt(v[0] ** 2 + v[1] ** 2)) < COS_MAX_BEND) return null;
    }
    for (const p of samples(C, 2)) {
      if (obstacles.nearest(p, HALF + LANDMARK_CLEAR_M) !== Infinity) return null;
      if (water.nearest(p, HALF + 0.5) !== Infinity) return null;
    }
    const S = C[0]!, T = C[C.length - 1]!;
    for (const e of overlapped(C, S, T, end)) if (e.crossing !== undefined || I.servedByLandmark.has(e.id)) return null;
    for (const ne of I.newEdges) {
      const nearT = ne.from === end || ne.to === end;
      const inside = insideOf(C, S, T, nearT);
      if (samples(ne.path, 2).some(inside)) return null;
    }
    let lots = 0;
    for (const l of I.lotIndex.near(bboxOf(C, HALF))) {
      if (I.skipLots.has(l.id)) continue;
      if (withinPolylineRing(C, l.area.outer, HALF - 1)) lots++;
    }
    return { lots, len };
  };

  // --- candidates
  const cands: Candidate[] = [];
  const nodeIds = [...deg.keys()].sort();
  const startsSorted = [...I.starts].sort((a, b) => (a.gate < b.gate ? -1 : 1));
  /** Base variants: the straight line, then a bend at 0.5 / 0.3 / 0.7 of the way, offset ±3 % / ±6.5 % of the length. */
  const baseVariants = (S: Vec, T: Vec): Vec[][] => {
    const L = d2(S, T), nx = -(T[1] - S[1]) / L, ny = (T[0] - S[0]) / L;
    const out: Vec[][] = [[S, T]];
    for (const f of [0.5, 0.3, 0.7]) for (const k of [0.03, -0.03, 0.065, -0.065]) out.push([S, [S[0] + (T[0] - S[0]) * f + nx * k * L, S[1] + (T[1] - S[1]) * f + ny * k * L], T]);
    return out;
  };
  /** Wide variants (only when the base search admits nothing): a bend at 0.2..0.8 of the way, offset up to the 15° limit. */
  const wideVariants = (S: Vec, T: Vec): Vec[][] => {
    const L = d2(S, T), nx = -(T[1] - S[1]) / L, ny = (T[0] - S[0]) / L;
    const out: Vec[][] = [];
    for (const f of WIDE_BEND_AT) {
      const hMax = maxBendOffset(f);
      for (const r of WIDE_BEND_OFFSETS) for (const sg of [1, -1]) {
        const k = sg * r * hMax;
        out.push([S, [S[0] + (T[0] - S[0]) * f + nx * k * L, S[1] + (T[1] - S[1]) * f + ny * k * L], T]);
      }
    }
    return out;
  };
  const search = (nEnds: number, variantsOf: (S: Vec, T: Vec) => Vec[][]): void => {
    for (const t of targets) {
      const poly = polyOf(t)!;
      const ends = nodeIds.map((id) => ({ id, d: distPolylineRing([I.posOf.get(id)!, I.posOf.get(id)!], poly.outer) }))
        .filter((x) => x.d >= TARGET_REACH_M.min && x.d <= TARGET_REACH_M.max).sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1)).slice(0, nEnds);
      for (const st of startsSorted) {
        for (const en of ends) {
          const S = st.at, T = I.posOf.get(en.id)!;
          for (const C of variantsOf(S, T)) {
            const ev = evaluate(st, en.id, C);
            res.stats["candidates"]!++;
            if (ev === null) continue;
            cands.push({ start: st, target: t.id, end: en.id, path: C.map((p) => qVec(p)), len: ev.len, lots: ev.lots, score: (100 * ev.lots) / ev.len });
            break; // the straight line, else the first admissible bend
          }
        }
      }
    }
  };
  search(TARGET_NODES, baseVariants);
  // A town layout can leave no base line clear of the old core's landmarks (haussmann-city s10 / s16, Step 21n):
  // then search wider (more end junctions, bends anywhere within the 15° limit). DECISIONS.md.
  if (cands.length === 0) { res.stats["wideSearch"] = 1; search(WIDE_TARGET_NODES, wideVariants); }
  cands.sort((a, b) => a.score - b.score || a.len - b.len || (a.start.gate < b.start.gate ? -1 : a.start.gate > b.start.gate ? 1 : 0) || (a.end < b.end ? -1 : a.end > b.end ? 1 : 0));

  const apart = (A: Candidate, B: Candidate): boolean => {
    if (A.start.node === B.start.node) return false;
    for (let i = 0; i + 1 < A.path.length; i++) for (let j = 0; j + 1 < B.path.length; j++) {
      const h = segIntersect(A.path[i]!, A.path[i + 1]!, B.path[j]!, B.path[j + 1]!);
      if (h !== null && d2(h.pt, A.path[A.path.length - 1]!) > 1) return false;
    }
    const TA = A.path[A.path.length - 1]!, TB = B.path[B.path.length - 1]!;
    const shared = d2(TA, TB) < SHARED_END_M;
    const far = (X: Candidate, Y: Candidate): boolean => samples(X.path, 10).every((p) => (shared && (d2(p, TA) < SHARED_END_SKIP_M || d2(p, TB) < SHARED_END_SKIP_M)) || closestOnPolyline(p, Y.path).d >= MIN_SEPARATION_M);
    return far(A, B) && far(B, A);
  };
  const chosen: Candidate[] = [];
  for (const c of cands) {
    if (chosen.length >= I.count) break;
    if (chosen.every((o) => apart(c, o))) chosen.push(c);
  }
  for (let k = chosen.length; k < I.count; k++) I.info("planned.extension: percée skipped, no admissible candidate", { percee: k, candidates: cands.length });

  // --- cut the chosen percées together: a street runs from each outside end to the first corridor it enters
  const cut = new Set<Id>();
  const fragments: { part: PEdge; outer: Id; dropped: boolean; src: Id }[] = [];
  const pieces: PEdge[] = [];
  const geo = chosen.map((c) => ({ c, C: c.path, S: c.path[0]!, T: c.path[c.path.length - 1]!, cum: arcLengths(c.path) }));
  /** Index of the corridor p lies inside (nearest first), or -1. */
  const insideAny = (e: StreetEdge) => (p: Vec): number => {
    let best = -1, bd = Infinity;
    geo.forEach((g, k) => {
      const d = closestOnPolyline(p, g.C).d;
      if (d < HALF - 0.25 && d < bd && d2(p, g.S) > START_EXEMPT_M && !((e.from === g.c.end || e.to === g.c.end) && d2(p, g.T) < END_EXEMPT_M)) { best = k; bd = d; }
    });
    return best;
  };
  const feet: { s: number; part: { pts: Vec[]; outer: Id; src: StreetEdge } }[][] = geo.map(() => []);
  const touched = new Map<Id, StreetEdge>();
  for (const g of geo) for (const e of overlapped(g.C, g.S, g.T, g.c.end)) touched.set(e.id, e);
  for (const e of [...touched.values()].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    cut.add(e.id);
    const inside = insideAny(e);
    for (const side of [0, 1] as const) {
      const N = side === 0 ? e.from : e.to;
      if (geo.some((g) => g.c.end === N)) continue;
      const path = (side === 0 ? [...e.path] : [...e.path].reverse()) as Vec[];
      if (inside(path[0]!) >= 0) continue;
      const pts: Vec[] = [path[0]!];
      let Q: Vec | null = null, k = -1;
      for (let i = 1; i < path.length && Q === null; i++) {
        const a = path[i - 1]!, b = path[i]!, n = Math.max(1, Math.ceil(d2(a, b)));
        for (let j = 1; j <= n; j++) {
          const p: Vec = [a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n];
          k = inside(p);
          if (k >= 0) { Q = p; break; }
        }
        if (Q === null) pts.push(b);
      }
      if (Q === null) continue;
      if (d2(pts[pts.length - 1]!, Q) > 0.2) pts.push(Q);
      feet[k]!.push({ s: closestOnPolyline(Q, geo[k]!.C).s, part: { pts, outer: N, src: e } });
    }
  }
  geo.forEach((g, gi) => {
    const { c, C, cum } = g, total = cum[cum.length - 1]!;
    // Junctions on the percée (feet within 3 m share one; the ends snap to S / T).
    const fs = feet[gi]!.sort((a, b) => a.s - b.s || (a.part.src.id < b.part.src.id ? -1 : 1));
    const junctions: { s: number; id: Id }[] = [{ s: 0, id: c.start.node }];
    const nodeAtS = (s: number): Id => {
      if (s < 3) return c.start.node;
      if (total - s < 3) return c.end;
      const last = junctions[junctions.length - 1]!;
      if (s - last.s < 3) return last.id;
      const id = I.newNode(slice(C, s, s, cum)[0]!, "junction");
      junctions.push({ s, id });
      return id;
    };
    for (const f of fs) {
      const node = nodeAtS(f.s);
      const at = I.posOf.get(node)!;
      const pts = [...f.part.pts];
      if (d2(pts[pts.length - 1]!, at) > 0.2) pts.push(at); else pts[pts.length - 1] = at;
      const e = f.part.src;
      if (f.part.outer === node) continue;
      const part: PEdge = { from: f.part.outer, to: node, path: pts, cls: e.class, widthM: e.widthM, ...(e.name !== undefined ? { name: e.name } : {}), tags: { ...(e.tags ?? {}), replaces: e.id } };
      fragments.push({ part, outer: f.part.outer, dropped: pathLen(pts) < MIN_FRAGMENT_M, src: e.id });
    }
    junctions.push({ s: total, id: c.end });
    const sOf = new Map<Id, number>();
    for (const j of junctions) if (!sOf.has(j.id)) sOf.set(j.id, j.s);
    const order = [...sOf.entries()].sort((a, b) => a[1] - b[1]);
    for (let i = 0; i + 1 < order.length; i++) {
      const [a, sa] = order[i]!, [b, sb] = order[i + 1]!;
      const path = slice(C, sa, sb, cum);
      path[0] = I.posOf.get(a)!; path[path.length - 1] = I.posOf.get(b)!;
      pieces.push({ from: a, to: b, path, cls: "avenue", widthM: PERCEE_WIDTH_M, tags: { role: "percee", percee: String(gi) } });
    }
    res.stats["percees"]!++;
    I.info("planned.extension: percée cut", { gate: c.start.gate, target: c.target, lengthM: Math.round(c.len), lotsPer100m: Number(c.score.toFixed(2)), junctions: order.length - 2, feet: fs.length });
  });
  if (chosen.length === 0) return res;
  res.cutEdges = [...cut].sort();

  // --- connectivity: dropped fragments come back where the cut would split the graph
  const alive = (): { a: Id; b: Id }[] => [
    ...I.lowerEdges.filter((e) => !cut.has(e.id)).map((e) => ({ a: e.from, b: e.to })),
    ...I.newEdges.filter((e) => !res.dropNew.has(e)).map((e) => ({ a: e.from, b: e.to })),
    ...pieces.map((e) => ({ a: e.from, b: e.to })),
    ...fragments.filter((f) => !f.dropped).map((f) => ({ a: f.part.from, b: f.part.to })),
  ];
  const comps = (es: readonly { a: Id; b: Id }[]): Map<Id, Id> => {
    const parent = new Map<Id, Id>();
    const find = (x: Id): Id => { let r = x; while (parent.get(r) !== r) r = parent.get(r)!; let y = x; while (parent.get(y) !== r) { const n = parent.get(y)!; parent.set(y, r); y = n; } return r; };
    for (const { a, b } of es) { if (!parent.has(a)) parent.set(a, a); if (!parent.has(b)) parent.set(b, b); }
    for (const { a, b } of es) { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); }
    const out = new Map<Id, Id>();
    for (const k of parent.keys()) out.set(k, find(k));
    return out;
  };
  const before = comps([...I.lowerEdges.map((e) => ({ a: e.from, b: e.to })), ...I.newEdges.map((e) => ({ a: e.from, b: e.to }))]);
  const root0 = before.get(chosen[0]!.start.node);
  for (let guard = 0; guard < 50; guard++) {
    const after = comps(alive());
    const main = after.get(chosen[0]!.start.node);
    let changed = false;
    for (const f of fragments) {
      if (!f.dropped || before.get(f.outer) !== root0) continue;
      if (after.get(f.outer) !== main) { f.dropped = false; changed = true; }
    }
    if (!changed) break;
  }
  // Gate links whose gate node is left with nothing else go too.
  {
    const degAfter = new Map<Id, number>();
    for (const { a, b } of alive()) { degAfter.set(a, (degAfter.get(a) ?? 0) + 1); degAfter.set(b, (degAfter.get(b) ?? 0) + 1); }
    for (const ne of I.newEdges) if (ne.tags?.["role"] === "gate-link" && ((degAfter.get(ne.from) ?? 0) <= 1 || (degAfter.get(ne.to) ?? 0) <= 1)) {
      const startNode = chosen.some((c) => c.start.node === ne.from || c.start.node === ne.to);
      if (startNode) res.dropNew.add(ne);
    }
  }
  const kept = fragments.filter((f) => !f.dropped);
  res.edges = [...pieces, ...kept.map((f) => f.part)];
  res.stats["fragmentsKept"] = kept.length;
  res.stats["fragmentsDropped"] = fragments.length - kept.length;

  // --- lots: the corridor's lots become margins; lots fronting a cut street follow its parts
  const byId = new Map(I.lots.map((l) => [l.id, l] as const));
  const corridorLots = new Set<Id>();
  // Strict tolerance, as for the ring and avenue demolitions: the percée's final edges are pieces of c.path with
  // quantized ends, so a lot at 0.99 m² here came out at 1.006 m² against planned.0.se6d (INV-P4, haussmann-city s16,
  // Step 21g).
  for (const c of chosen) for (const id of lotsInCorridor(c.path, PERCEE_WIDTH_M, I.lotIndex, STRICT_M2)) if (!I.skipLots.has(id) && byId.has(id)) corridorLots.add(id);
  const cutters = chosen.map((c) => ({ C: c.path, poly: bufferPolyline(c.path, HALF + MARGIN_GAP_M) }));
  const nearestPiece = (ring: readonly Vec[]): { e: PEdge; d: number } => {
    let best: { e: PEdge; d: number } = { e: pieces[0]!, d: Infinity };
    for (const pc of pieces) { const d = distPolylineRing(pc.path, ring); if (d < best.d) best = { e: pc, d }; }
    return best;
  };
  const margin = (src: Lot, area0: Polygon, k: number): void => {
    const blk = I.m.blocks[src.block];
    const outside = (p: Polygon): number => (blk === undefined ? 0 : polygonArea(p) - intersectionArea(p, blk.area));
    const largest = (ps: readonly Polygon[]): Polygon | null => ps.reduce<Polygon | null>((b, p) => (b === null || polygonArea(p) > polygonArea(b) ? p : b), null);
    // The piece's cut ends (corridor buffer, pulled-in block side) are rounded to the 0.1 m grid; where such an end
    // lies on a side shared with a neighbour lot, rounding can move it into the neighbour, and over a long side the
    // sliver exceeds INV-L1's 0.5 m² (haussmann-city s11, Step 21f: 1.06 m² over an infill copy). The neighbours are
    // the source's fellow lower lots, whatever becomes of them (kept, copied, infill copy or margin of their own,
    // each inside the original), so the piece is cut against them, pulled back two quanta.
    const offNeighbours = (p: Polygon): Polygon | null => {
      const nb = I.lotIndex.near(bboxOf(p.outer, 0)).filter((o) => o.id !== src.id).map((o) => o.area);
      if (nb.length === 0 || intersectionArea(p, nb) <= NEIGHBOUR_TOL_M2) return p;
      let cut: Polygon[] = [];
      try { cut = difference([p], grow(nb, NEIGHBOUR_PULL_M)); } catch { cut = []; }
      const q = largest(cut);
      return q === null || intersectionArea(q, nb) > NEIGHBOUR_TOL_M2 ? null : q;
    };
    // A remainder re-rounded to the 0.1 m grid can stand a few cm outside its block along a slanted side, which
    // over a long side exceeds INV-L2's 0.5 m²: such a piece is clipped to the block pulled in by BLOCK_PULL_M. The
    // neighbour cut re-rounds its own new ends, which can lean out of the block again where a neighbour's side meets
    // the block side (haussmann-city s4, Step 21j: 0.50 m² along a slanted side), so the block test is repeated on
    // the final piece, pulling the block in one more quantum per try; a piece that stays outside is dropped.
    let area: Polygon | null = null;
    for (let t = 0; t < 4 && area === null; t++) {
      let p: Polygon | null = area0;
      if (t > 0) {
        if (blk === undefined) break;
        let inner: Polygon[] = [];
        try { inner = shrink(blk.area, BLOCK_PULL_M * t); } catch { inner = []; }
        let cut: Polygon[] = [];
        try { cut = inner.length > 0 ? intersection(area0, inner) : []; } catch { cut = []; }
        p = largest(cut);
      }
      if (p === null) continue;
      if (t === 0 && outside(p) > BLOCK_TOL_M2) continue;
      p = offNeighbours(p);
      if (p === null) return;
      if (outside(p) <= BLOCK_KEEP_M2) area = p;
    }
    if (area === null) return;
    const near = nearestPiece(area.outer);
    if (near.d > HALF + 0.9) return;
    const a = polygonArea(area);
    let depth = 0;
    for (const v of area.outer) { let d = Infinity; for (const c of cutters) d = Math.min(d, closestOnPolyline(v, c.C).d); depth = Math.max(depth, d - HALF - MARGIN_GAP_M); }
    if (a >= MARGIN_MIN_M2 && depth >= MARGIN_MIN_DEPTH_M) {
      const r = I.rng(`${src.id}:${k}`);
      res.lots.push({ area, front: near.e, src, kind: "margin", storeys: r.chance(0.5) ? 6 : 5, wealth: 0.7 + 0.25 * r.next() });
    } else if (a >= OPEN_MIN_M2) res.lots.push({ area, front: near.e, src, kind: "open" });
  };
  for (const id of [...corridorLots].sort()) {
    const src = byId.get(id)!;
    let rem: Polygon[] = [];
    try { rem = difference([src.area], ...cutters.map((c) => c.poly)); } catch { rem = []; }
    rem.forEach((p, k) => margin(src, p, k));
  }
  const partsOf = new Map<Id, PEdge[]>();
  for (const f of kept) { const l = partsOf.get(f.src) ?? []; l.push(f.part); partsOf.set(f.src, l); }
  const affected = new Set<Id>(corridorLots);
  let copies = 0, lost = 0;
  for (const l of [...I.lots].filter((x) => cut.has(x.frontage) && !corridorLots.has(x.id) && !I.skipLots.has(x.id))) {
    affected.add(l.id);
    const e = lowerById.get(l.frontage)!;
    let best: { e: PEdge; d: number } | null = null;
    for (const pt of partsOf.get(e.id) ?? []) { const d = distPolylineRing(pt.path, l.area.outer); if (d <= e.widthM / 2 + 0.9 && (best === null || d < best.d)) best = { e: pt, d }; }
    if (best !== null) { res.lots.push({ area: l.area, front: best.e, src: l, kind: "copy" }); copies++; continue; }
    const before = res.lots.length;
    let rem: Polygon[] = [l.area];
    try { rem = difference([l.area], ...cutters.map((c) => c.poly)); } catch { /* keep the whole lot */ }
    rem.forEach((p, k) => margin(l, p, k));
    if (res.lots.length === before) lost++;
  }
  res.demolishLots = [...affected].sort();
  res.stats["corridorLots"] = corridorLots.size;
  res.stats["copies"] = copies;
  res.stats["lostLots"] = lost;
  res.stats["margins"] = res.lots.filter((l) => l.kind === "margin").length;
  res.stats["openLots"] = res.lots.filter((l) => l.kind === "open").length;
  return res;
}
