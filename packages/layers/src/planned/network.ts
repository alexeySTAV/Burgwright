// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a §6.4 "Graph": turns the planned layer's tensor field into a street graph over the extension E.
// Assembles the field (water banks and coast, avenues, ring, market radial, global grid), traces
// streamlines per E component (streamlines.ts), separates them from the ring and avenues ("anchors"),
// then simplifies (RDP 1 m), planarizes with the anchors, snaps nodes within 6 m, merges junction
// angles under 25°, drops short dangling edges and removes components that do not reach an anchor.
// Pure geometry: no model types; strategy.ts maps the result to street nodes and edges.
import type { Polygon, Vec } from "@burgwright/core/geom";
import { pointInPolygon, polygonArea, polylineIntersectsPolygonInterior, qVec } from "@burgwright/core/geom";
import { polyIndex } from "../geom2/polyindex.ts";
import type { Rng } from "@burgwright/core";
import { cos } from "@burgwright/core/math";
import { SegmentIndex } from "../geom2/segindex.ts";
import { rdp } from "../geom2/simplify.ts";
import { segIntersect } from "../geom2/util.ts";
import { TensorField, globalGrid, gridBasesAlong, gridBasis, radialBasis } from "./field.ts";
import type { BasisField } from "./field.ts";
import { STREAMLINE_DEFAULTS, traceStreamlines } from "./streamlines.ts";
import { parcelField, splitParcels } from "./parcels.ts";
import type { DirectionField, EndKind, Family, Streamline, StreamlineParams } from "./streamlines.ts";
import { BAROQUE_BLOCK_LONG_M, BAROQUE_BLOCK_SHORT_M, BLOCK_LONG_M, BLOCK_SHORT_M,
  NET_ANCHOR_CLEAR_EXTRA_M, NET_CROSS_MAX_FACTOR, NET_DANGLE_MIN_M, NET_JOIN_M, NET_JUNCTION_MIN_DEG, NET_RDP_M, NET_SNAP_M,
  PLANNED_MAJOR_STREET_M, PLANNED_MINOR_STREET_M, AVENUE_WIDTH_M, RADIAL_WEIGHT, SEAM_WIDTH_M, DIAG_WIDTH_M,
  DIAG_HA, DIAG_INSIDE_SHARE, DIAG_MIN_DEG, DIAG_MIN_M, DIAG_STYLES, CORRIDOR_GAP_M, CORRIDOR_MAX_DEG, PLANNED_LOT_D_MIN,
  DIAG_WEDGE_MEET_M, DIAG_WEDGE_MIN_M, DIAG_WEDGE_REACH_M,
} from "./tuning.ts";

export type PlannedStyle = "grid" | "radial" | "mixed" | "baroque";

/** A ring or avenue edge the planned streets attach to; its end nodes keep their ids. */
export interface Anchor {
  path: readonly Vec[];
  widthM: number;
  ring: boolean;
  from: string;
  to: string;
}

export interface NetworkInput {
  /** Components of the extension area E. */
  regions: readonly Polygon[];
  /** Water bodies and landmark lots: streets never enter them. */
  obstacles: readonly Polygon[];
  /** Polylines streets never cross (standing walls). */
  barriers: readonly (readonly Vec[])[];
  /** Water outlines (banks and coast) for the field. */
  waterLines: readonly { pl: readonly Vec[]; closed: boolean }[];
  /** Ring runs for the field (tangent grids). */
  ringLines: readonly { pl: readonly Vec[]; closed: boolean }[];
  anchors: readonly Anchor[];
  market: Vec;
  style: PlannedStyle;
  /** Baroque only: the unit direction of the one global grid (the gate road). */
  gridDir?: Vec;
  /** [seed, "planned", "field", "global"] */
  globalRng: Rng;
  /** [seed, "planned", "field", "seeds"] */
  seedsRng: Rng;
  /** Streamline separations for this layer (§6.4, drawn once per layer); defaults to STREAMLINE_DEFAULTS. */
  dsep?: { major: number; minor: number };
  /** §6.4 Patchwork [Amendment 3]: split E into parcels along `cutLines` (anchors and kept lower streets) and straight
   *  cuts; `rng(key)` is [seed, "planned", "parcel", key]. */
  patchwork?: { cutLines: readonly (readonly Vec[])[]; rng: (key: string | number) => Rng };
  /** The old town O: diagonals never enter it (§6.4). Diagonals are laid for styles grid and mixed only (Amendment 5). */
  old?: readonly Polygon[];
  /** §6.4 corridor separation [Amendment 5]: kept lower street centrelines and widths; with the anchors (ring, avenues,
   *  fan) they are the corridors streamlines keep clear of. */
  keptStreets?: readonly { path: readonly Vec[]; widthM: number }[];
  signal?: AbortSignal;
}

export interface NetNode {
  at: Vec;
  /** Id of the anchor end node this node is (kept as is), else undefined. */
  id?: string;
}

export interface NetEdge {
  a: number;
  b: number;
  path: Vec[];
  /** Index into input.anchors for a piece of an anchor, else null. */
  anchor: number | null;
  /** Arc position of the piece's start along its anchor (for ordering). */
  s: number;
  cls: "avenue" | "street" | null;
  widthM: number;
  family: Family | null;
  /** role=seam (patchwork parcel border) or role=diagonal; absent for streamline streets. */
  role?: "seam" | "diagonal";
}

export interface NetworkResult {
  nodes: NetNode[];
  edges: NetEdge[];
  stats: { major: number; minor: number; planned: number; avenues: number; parcels?: number; seams?: number; diagonals?: number };
}

// ---- small helpers -------------------------------------------------------------------------------

/** Diagonal anchors closer than this merge (m); seam ends within DIAG_SEAM_AVENUE_M of an avenue are anchors. */
const DIAG_POINT_MERGE_M = 30;
const DIAG_SEAM_AVENUE_M = 12;
/** Longest diagonal considered (m). */
const DIAG_MAX_M = 3000;
/** A diagonal keeps this far from a nearly parallel diagonal already taken (m). */
const DIAG_CLEAR_M = 150;
/** A diagonal with more than DIAG_ALONG_SHARE of its samples within DIAG_ALONG_M of the ring or an avenue duplicates it. */
const DIAG_ALONG_M = 20;
const DIAG_ALONG_SHARE = 0.15;

const dist = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
const plen = (pts: readonly Vec[]): number => { let s = 0; for (let i = 1; i < pts.length; i++) s += dist(pts[i - 1]!, pts[i]!); return s; };
interface Box { minX: number; minY: number; maxX: number; maxY: number }
function boxOf(pts: readonly Vec[]): Box {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
  return { minX, minY, maxX, maxY };
}
const boxesMeet = (a: Box, b: Box, pad = 0): boolean => a.minX - pad <= b.maxX && a.maxX + pad >= b.minX && a.minY - pad <= b.maxY && a.maxY + pad >= b.minY;
function foot(p: Vec, a: Vec, b: Vec): { pt: Vec; t: number; d: number } {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  const pt: Vec = [a[0] + dx * t, a[1] + dy * t];
  return { pt, t, d: dist(p, pt) };
}

/** Bucket grid over the segments of numbered polylines; candidates come back sorted. */
class SegGrid {
  private readonly cell: number;
  private readonly buckets = new Map<string, number[]>();
  readonly segs: { line: number; seg: number; a: Vec; b: Vec }[] = [];
  constructor(cell: number) { this.cell = cell; }
  add(line: number, pts: readonly Vec[]): void {
    for (let i = 1; i < pts.length; i++) {
      const id = this.segs.length;
      const a = pts[i - 1]!, b = pts[i]!;
      this.segs.push({ line, seg: i - 1, a, b });
      const c = this.cell;
      for (let x = Math.floor(Math.min(a[0], b[0]) / c); x <= Math.floor(Math.max(a[0], b[0]) / c); x++)
        for (let y = Math.floor(Math.min(a[1], b[1]) / c); y <= Math.floor(Math.max(a[1], b[1]) / c); y++) {
          const k = `${x},${y}`;
          let l = this.buckets.get(k);
          if (l === undefined) this.buckets.set(k, (l = []));
          l.push(id);
        }
    }
  }
  near(b: Box): number[] {
    const c = this.cell, out = new Set<number>();
    for (let x = Math.floor(b.minX / c); x <= Math.floor(b.maxX / c); x++)
      for (let y = Math.floor(b.minY / c); y <= Math.floor(b.maxY / c); y++) for (const i of this.buckets.get(`${x},${y}`) ?? []) out.add(i);
    return [...out].sort((p, q) => p - q);
  }
  /** Closest segment point within r (ties: lowest segment id), optionally filtered. */
  closest(p: Vec, r: number, keep?: (line: number) => boolean): { line: number; seg: number; t: number; pt: Vec; d: number } | null {
    let best: { line: number; seg: number; t: number; pt: Vec; d: number } | null = null;
    for (const i of this.near({ minX: p[0] - r, minY: p[1] - r, maxX: p[0] + r, maxY: p[1] + r })) {
      const s = this.segs[i]!;
      if (keep !== undefined && !keep(s.line)) continue;
      const f = foot(p, s.a, s.b);
      if (f.d <= r && (best === null || f.d < best.d)) best = { line: s.line, seg: s.seg, t: f.t, pt: f.pt, d: f.d };
    }
    return best;
  }
}

// ---- field ---------------------------------------------------------------------------------------

/** §6.4 field over E. Radial weight by style; the radial basis has no decay (see DECISIONS.md). */
export function plannedField(inp: Pick<NetworkInput, "regions" | "waterLines" | "ringLines" | "anchors" | "market" | "style" | "globalRng" | "gridDir">): TensorField {
  // §6.10: one global grid aligned to the gate road, weight 1, nothing else (straight regular streets).
  if (inp.style === "baroque") return new TensorField([gridBasis([0, 0], inp.gridDir ?? [1, 0], 1, null)]);
  const eBox = boxOf(inp.regions.flatMap((r) => r.outer));
  const reach = 3.5 * 350;
  const near = (b: BasisField): boolean => b.centre[0] >= eBox.minX - reach && b.centre[0] <= eBox.maxX + reach && b.centre[1] >= eBox.minY - reach && b.centre[1] <= eBox.maxY + reach;
  const bases: BasisField[] = [];
  for (const w of inp.waterLines) bases.push(...gridBasesAlong(w.pl, w.closed).filter(near));
  for (const a of inp.anchors) if (!a.ring) bases.push(...gridBasesAlong(a.path).filter(near));
  for (const r of inp.ringLines) bases.push(...gridBasesAlong(r.pl, r.closed).filter(near));
  const rw = RADIAL_WEIGHT[inp.style as "grid" | "radial" | "mixed"];
  if (rw > 0) bases.push(radialBasis(inp.market, rw, null));
  bases.push(globalGrid(inp.globalRng.float(0, Math.PI / 2)));
  return new TensorField(bases);
}

// ---- network -------------------------------------------------------------------------------------

interface Line { pts: Vec[]; anchor: number | null; family: Family | null; sl: number; role?: "seam" | "diagonal" }
/** An anchor, or a seam (no fixed end ids) treated like one while streamlines are separated and joined. */
type AnchorX = Omit<Anchor, "from" | "to"> & { from?: string; to?: string; seam?: true };

/** §6.4 Separation [Amendment 3]: major dsep = BLOCK_LONG_M, minor = BLOCK_SHORT_M (baroque: the smaller pair), drawn once
 *  per layer from stream [seed, "planned", "blocks", "sep"]. */
export function blockSeparation(baroque: boolean, rng: Rng): { major: number; minor: number } {
  const L = baroque ? BAROQUE_BLOCK_LONG_M : BLOCK_LONG_M, S = baroque ? BAROQUE_BLOCK_SHORT_M : BLOCK_SHORT_M;
  const major = rng.float(L.lo, L.hi);
  return { major, minor: rng.float(S.lo, S.hi) };
}

export function buildPlannedNetwork(inp: NetworkInput): NetworkResult {
  const real = inp.anchors;
  const nReal = real.length;
  const blockers = new SegmentIndex(50);
  for (const o of inp.obstacles) blockers.addPolygon(o);
  for (const b of inp.barriers) blockers.addPolyline(b);
  const obsBoxes = inp.obstacles.map((o) => boxOf(o.outer));

  // Priority seeds: ring and avenue nodes.
  const prio: Vec[] = [];
  const seen = new Set<string>();
  for (const a of real) for (const p of [a.path[0]!, a.path[a.path.length - 1]!]) { const k = `${p[0]},${p[1]}`; if (!seen.has(k)) { seen.add(k); prio.push(p); } }

  // §6.4 corridor separation [Amendment 5]: ring, avenues, fan and kept lower streets.
  const corridorsAll = [...real.map((a) => ({ path: a.path, halfWidth: a.widthM / 2 })), ...(inp.keptStreets ?? []).map((k) => ({ path: k.path, halfWidth: k.widthM / 2 }))];
  const corridorBoxes = corridorsAll.map((c) => boxOf(c.path));
  const corridorParams = { corridorGap: CORRIDOR_GAP_M, corridorMaxDeg: CORRIDOR_MAX_DEG, halfWidthMajor: PLANNED_MAJOR_STREET_M / 2, halfWidthMinor: PLANNED_MINOR_STREET_M / 2 };
  const corridorReach = Math.max(0, ...corridorsAll.map((c) => c.halfWidth)) + CORRIDOR_GAP_M + PLANNED_MAJOR_STREET_M / 2;
  const sepParams = inp.dsep === undefined ? {} : { dsepMajor: inp.dsep.major, dsepMinor: inp.dsep.minor };
  // --- trace per component (patchwork: per parcel, each with its own field and separation)
  const traced: { sl: Streamline; key: number; sep: { major: number; minor: number } }[] = [];
  const defSep = { major: inp.dsep?.major ?? STREAMLINE_DEFAULTS.dsepMajor, minor: inp.dsep?.minor ?? STREAMLINE_DEFAULTS.dsepMinor };
  const traceIn = (region: Polygon, field: DirectionField, params: Partial<StreamlineParams>, sep: { major: number; minor: number }, keyBase: number): void => {
    inp.signal?.throwIfAborted();
    const rb = boxOf(region.outer);
    const obstacles = inp.obstacles.filter((_, i) => boxesMeet(obsBoxes[i]!, rb, 1));
    const barriers = inp.barriers.filter((b) => boxesMeet(boxOf(b), rb, 1));
    const corridors = corridorsAll.filter((_, i) => boxesMeet(corridorBoxes[i]!, rb, corridorReach));
    const res = traceStreamlines({ field, region, obstacles, barriers, prioritySeeds: prio.filter((p) => p[0] >= rb.minX && p[0] <= rb.maxX && p[1] >= rb.minY && p[1] <= rb.maxY), centre: inp.market, rng: inp.seedsRng, corridors }, { ...corridorParams, ...params });
    for (const l of [...res.major, ...res.minor]) traced.push({ sl: l, key: keyBase + l.id + (l.family === "minor" ? 1e6 : 0), sep });
  };
  const seamAnchors: AnchorX[] = [];
  let parcelCount: number | undefined;
  /** The field that governs a point (its parcel's with patchwork), for the diagonal angle test. */
  const fieldAt: { poly: Polygon | null; field: DirectionField }[] = [];
  if (inp.patchwork !== undefined && inp.style !== "baroque") {
    const pw = inp.patchwork;
    const split = splitParcels(inp.regions, pw.cutLines, (k) => pw.rng(k), (id) => pw.rng(id));
    parcelCount = split.parcels.length;
    split.parcels.forEach((pc, i) => {
      const sep = blockSeparation(false, pw.rng(`${pc.id}:sep`));
      const pf = parcelField(pc, inp.waterLines);
      fieldAt.push({ poly: pc.poly, field: pf });
      traceIn(pc.poly, pf, { dsepMajor: sep.major, dsepMinor: sep.minor }, sep, 2e6 * (i + 1));
    });
    for (const sm of split.seams) seamAnchors.push({ path: sm, widthM: SEAM_WIDTH_M, ring: false, seam: true });
  } else {
    const field = plannedField(inp);
    fieldAt.push({ poly: null, field });
    for (const region of inp.regions) traceIn(region, field, sepParams, defSep, 0);
  }
  const anchors: AnchorX[] = [...real, ...seamAnchors];
  const anchorGrid = new SegGrid(50);
  anchors.forEach((a, k) => anchorGrid.add(k, a.path));
  const isReal = (k: number | null): boolean => k !== null && k < nReal;
  const stats: NetworkResult["stats"] = { major: traced.filter((t) => t.sl.family === "major").length, minor: traced.filter((t) => t.sl.family === "minor").length, planned: 0, avenues: 0,
    ...(parcelCount !== undefined ? { parcels: parcelCount, seams: seamAnchors.length } : {}) };

  // --- separate streamlines from anchors: near runs that cross an anchor stay, others are cut and
  // the cut ends are joined to the anchor's nearest point.
  const lines: Line[] = anchors.map((a, k) => ({ pts: a.path.map((p) => [p[0], p[1]] as Vec), anchor: k, family: null, sl: -1 }));

  const joinTo = (end: Vec, r: number): Vec | null => {
    const c = anchorGrid.closest(end, r);
    if (c === null || c.d < 1e-6) return null;
    const hit = blockers.firstCrossing(end, c.pt);
    return hit === null ? c.pt : null;
  };
  const dangling = (k: EndKind): boolean => k !== "joined" && k !== "loop";
  // A connector from a corridor end or a cut end to the anchor runs across the strip along the anchor; when another
  // streamline runs beside it (< 30°, centrelines closer than two lot depths + 8 m + the two half-widths), it would cut
  // a wedge block. Such an end is trimmed back to its last crossing with that streamline instead (DECISIONS, Step 25b2).
  const slGrid = new SegGrid(50);
  traced.forEach((t, i) => slGrid.add(i, t.sl.points));
  const slIdx = new Map(traced.map((t, i) => [t.sl, i] as const));
  const wedgeCl = 2 * PLANNED_LOT_D_MIN + 8 + PLANNED_MAJOR_STREET_M / 2 + PLANNED_MINOR_STREET_M / 2;
  const wedgeCos = cos((CORRIDOR_MAX_DEG * Math.PI) / 180);
  /** piece ends (last point) at a corridor end whose connector goes to c: the trimmed piece, or null to keep the connector. */
  const trimCorridorEnd = (piece: readonly Vec[], c: Vec, self: number): Vec[] | null => {
    const end = piece[piece.length - 1]!;
    const cl = dist(end, c);
    if (cl < 1e-6) return null;
    const u: Vec = [(c[0] - end[0]) / cl, (c[1] - end[1]) / cl];
    const mid: Vec = [(end[0] + c[0]) / 2, (end[1] + c[1]) / 2];
    const r = wedgeCl + cl / 2;
    const beside = new Set<number>();
    for (const si of slGrid.near({ minX: mid[0] - r, minY: mid[1] - r, maxX: mid[0] + r, maxY: mid[1] + r })) {
      const g = slGrid.segs[si]!;
      if (g.line === self || beside.has(g.line)) continue;
      const gl = dist(g.a, g.b);
      if (gl < 1e-9 || Math.abs(((g.b[0] - g.a[0]) * u[0] + (g.b[1] - g.a[1]) * u[1]) / gl) < wedgeCos) continue;
      const dx = g.b[0] - g.a[0], dy = g.b[1] - g.a[1];
      const t = Math.max(0, Math.min(1, ((mid[0] - g.a[0]) * dx + (mid[1] - g.a[1]) * dy) / (dx * dx + dy * dy)));
      if (dist(mid, [g.a[0] + dx * t, g.a[1] + dy * t]) < wedgeCl) beside.add(g.line);
    }
    if (beside.size === 0) return null;
    // Walk back from the end at most the corridor reach; the last crossing with a line beside it is the new end.
    let walked = 0;
    for (let k = piece.length - 1; k >= 1 && walked <= corridorReach + wedgeCl; k--) {
      const a = piece[k - 1]!, b = piece[k]!;
      let best: { t: number; pt: Vec } | null = null;
      const bb = boxOf([a, b]);
      for (const si of slGrid.near(bb)) {
        const g = slGrid.segs[si]!;
        if (!beside.has(g.line)) continue;
        const h = segIntersect(a, b, g.a, g.b);
        if (h !== null && h.t > 1e-6 && (best === null || h.t > best.t)) best = { t: h.t, pt: h.pt };
      }
      if (best !== null) return [...piece.slice(0, k), best.pt];
      walked += dist(a, b);
    }
    return null;
  };
  for (const { sl, key, sep } of traced) {
    const pts = sl.points;
    const f = sl.family;
    const dsep = (g: Family): number => (g === "major" ? sep.major : sep.minor);
    const thrOf = (k: number): number => Math.max(0.5 * dsep(f), anchors[k]!.widthM / 2 + NET_ANCHOR_CLEAR_EXTRA_M);
    const maxThr = Math.max(0.5 * dsep(f), ...anchors.map((a) => a.widthM / 2 + NET_ANCHOR_CLEAR_EXTRA_M));
    const near = pts.map((p) => { const c = anchorGrid.closest(p, maxThr); return c !== null && c.d < thrOf(c.line); });
    const keep = near.map(() => true);
    for (let i = 0; i < pts.length; ) {
      if (!near[i]) { i++; continue; }
      let j = i;
      while (j + 1 < pts.length && near[j + 1]) j++;
      const lo = Math.max(0, i - 1), hi = Math.min(pts.length - 1, j + 1);
      const run = pts.slice(lo, hi + 1);
      let crosses = false;
      for (let q = 1; q < run.length && !crosses; q++) {
        const a = run[q - 1]!, b = run[q]!;
        for (const si of anchorGrid.near(boxOf([a, b]))) { const s = anchorGrid.segs[si]!; if (segIntersect(a, b, s.a, s.b) !== null) { crosses = true; break; } }
      }
      const thr = 0.5 * dsep(f);
      const interior = i > 0 && j < pts.length - 1;
      if (!(crosses && interior && plen(run) <= NET_CROSS_MAX_FACTOR * thr)) for (let q = i; q <= j; q++) keep[q] = false;
      i = j + 1;
    }
    // Pieces of kept points; cut ends (and dangling streamline ends) join the nearest anchor.
    const cutR = maxThr + 2 * STREAMLINE_DEFAULTS.step;
    // An end stopped by the corridor separation lies up to that separation from the corridor: join it from there.
    const endR = (k: EndKind): number => (k === "corridor" ? Math.max(NET_JOIN_M, corridorReach + 2 * STREAMLINE_DEFAULTS.step) : NET_JOIN_M);
    let cur: Vec[] = [];
    let startCut = false;
    const flush = (endCut: boolean): void => {
      if (cur.length >= 2) {
        const piece = [...cur];
        let j0 = startCut ? joinTo(piece[0]!, cutR) : piece[0] === pts[0] && dangling(sl.ends[0]) ? joinTo(piece[0]!, endR(sl.ends[0])) : null;
        const last = piece[piece.length - 1]!;
        let j1 = endCut ? joinTo(last, cutR) : last === pts[pts.length - 1] && dangling(sl.ends[1]) ? joinTo(last, endR(sl.ends[1])) : null;
        const self = slIdx.get(sl)!;
        if (j1 !== null && (endCut || sl.ends[1] === "corridor")) {
          const tr = trimCorridorEnd(piece, j1, self);
          if (tr !== null) { piece.splice(0, piece.length, ...tr); j1 = null; }
        }
        if (j0 !== null && (startCut || sl.ends[0] === "corridor")) {
          const tr = trimCorridorEnd([...piece].reverse(), j0, self);
          if (tr !== null) { piece.splice(0, piece.length, ...tr.reverse()); j0 = null; }
        }
        if (j0 !== null) piece.unshift(j0);
        if (j1 !== null) piece.push(j1);
        if (plen(piece) > 1) lines.push({ pts: rdp(piece, NET_RDP_M), anchor: null, family: f, sl: key });
      }
      cur = [];
    };
    for (let q = 0; q < pts.length; q++) {
      if (keep[q]) { cur.push(pts[q]!); continue; }
      if (cur.length > 0) flush(true);
      cur = [];
      startCut = true;
    }
    if (cur.length > 0) flush(false);
  }

  // --- diagonals and star squares (§6.4, Amendments 3, 5): straight streets between anchors, laid over the grid;
  // styles grid and mixed only.
  if (DIAG_STYLES.includes(inp.style)) {
    const diags = chooseDiagonals(inp, real, seamAnchors, fieldAt, blockers, anchorGrid, nReal, diagonalWedges(lines, anchors, nReal, inp.keptStreets ?? []));
    diags.forEach((d, k) => lines.push({ pts: d, anchor: null, family: "major", sl: -1 - k, role: "diagonal" }));
    stats.diagonals = diags.length;
  }

  // --- planarize: crossings split both lines; ends within NET_SNAP_M of another line split it.
  const grid = new SegGrid(50);
  lines.forEach((l, i) => grid.add(i, l.pts));
  const cuts: { seg: number; t: number; pt: Vec }[][] = lines.map(() => []);
  for (let i = 0; i < grid.segs.length; i++) {
    const s = grid.segs[i]!;
    for (const j of grid.near(boxOf([s.a, s.b]))) {
      if (j <= i) continue;
      const o = grid.segs[j]!;
      if (s.line < nReal && o.line < nReal) continue;
      if (s.line === o.line) {
        const n = lines[s.line]!.pts.length - 1;
        if (Math.abs(s.seg - o.seg) <= 1 || (Math.min(s.seg, o.seg) === 0 && Math.max(s.seg, o.seg) === n - 1)) continue;
      }
      const h = segIntersect(s.a, s.b, o.a, o.b);
      if (h === null) continue;
      cuts[s.line]!.push({ seg: s.seg, t: h.t, pt: h.pt });
      cuts[o.line]!.push({ seg: o.seg, t: h.u, pt: h.pt });
    }
  }
  for (let i = nReal; i < lines.length; i++) {
    const l = lines[i]!;
    for (const endI of [0, 1] as const) {
      const e = endI === 0 ? l.pts[0]! : l.pts[l.pts.length - 1]!;
      const c = grid.closest(e, NET_SNAP_M, (line) => line !== i);
      if (c === null) continue;
      cuts[c.line]!.push({ seg: c.seg, t: c.t, pt: c.pt });
    }
  }

  // --- node candidates and 6 m snapping (anchor end nodes are fixed and never merge with each other)
  interface Cand { pt: Vec; id?: string; onAnchor: boolean }
  const cands: Cand[] = [];
  const lineCuts: { seg: number; t: number; cand: number }[][] = lines.map((l, i) => {
    const out: { seg: number; t: number; cand: number }[] = [];
    const add = (seg: number, t: number, pt: Vec, id?: string): void => { out.push({ seg, t, cand: cands.length }); cands.push({ pt, onAnchor: l.anchor !== null, ...(id !== undefined ? { id } : {}) }); };
    const a = l.anchor !== null ? anchors[l.anchor]! : null;
    add(0, 0, l.pts[0]!, a?.from);
    for (const c of cuts[i]!) add(c.seg, c.t, c.pt);
    add(l.pts.length - 2, 1, l.pts[l.pts.length - 1]!, a?.to);
    return out.sort((p, q) => p.seg - q.seg || p.t - q.t || p.cand - q.cand);
  });
  const parent = cands.map((_, i) => i);
  const fixed: (string | undefined)[] = cands.map((c) => c.id);
  const find = (x: number): number => { while (parent[x] !== x) { parent[x] = parent[parent[x]!]!; x = parent[x]!; } return x; };
  const cgrid = new Map<string, number[]>();
  const ck = (x: number, y: number): string => `${Math.floor(x / NET_SNAP_M)},${Math.floor(y / NET_SNAP_M)}`;
  cands.forEach((c, i) => { const k = ck(c.pt[0], c.pt[1]); const l = cgrid.get(k); if (l === undefined) cgrid.set(k, [i]); else l.push(i); });
  cands.forEach((c, i) => {
    const cx = Math.floor(c.pt[0] / NET_SNAP_M), cy = Math.floor(c.pt[1] / NET_SNAP_M);
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (const j of cgrid.get(`${x},${y}`) ?? []) {
      if (j <= i || dist(c.pt, cands[j]!.pt) > NET_SNAP_M) continue;
      const ri = find(i), rj = find(j);
      if (ri === rj) continue;
      const fi = fixed[ri], fj = fixed[rj];
      if (fi !== undefined && fj !== undefined && fi !== fj) continue;
      const [lo, hi] = ri < rj ? [ri, rj] : [rj, ri];
      parent[hi] = lo;
      fixed[lo] = fi ?? fj;
    }
  });
  // Cluster position: its fixed node, else its first on-anchor candidate, else its first candidate.
  const rep = new Map<number, number>();
  cands.forEach((c, i) => {
    const r = find(i);
    const cur = rep.get(r);
    const score = (k: number): number => (cands[k]!.id !== undefined ? 0 : cands[k]!.onAnchor ? 1 : 2);
    if (cur === undefined || score(i) < score(cur)) rep.set(r, i);
  });
  const nodes: NetNode[] = [];
  const nodeOf = new Map<number, number>();
  const nodeIdx = (cand: number): number => {
    const r = find(cand);
    let n = nodeOf.get(r);
    if (n === undefined) {
      const c = cands[rep.get(r)!]!;
      n = nodes.length;
      nodes.push({ at: [c.pt[0], c.pt[1]], ...(fixed[r] !== undefined ? { id: fixed[r] } : {}) });
      nodeOf.set(r, n);
    }
    return n;
  };

  // --- pieces
  interface E { a: number; b: number; path: Vec[]; anchor: number | null; s: number; family: Family | null; sl: number; alive: boolean; len: number; role?: "seam" | "diagonal" }
  const edges: E[] = [];
  lines.forEach((l, li) => {
    const cs = lineCuts[li]!;
    let acc = 0;
    const cum = [0];
    for (let i = 1; i < l.pts.length; i++) cum.push((acc += dist(l.pts[i - 1]!, l.pts[i]!)));
    for (let k = 0; k + 1 < cs.length; k++) {
      const p = cs[k]!, q = cs[k + 1]!;
      const a = nodeIdx(p.cand), b = nodeIdx(q.cand);
      const path: Vec[] = [nodes[a]!.at];
      for (let v = p.seg + 1; v <= q.seg; v++) if (!(v === p.seg + 1 && p.t >= 1 - 1e-9) && !(v === q.seg && q.t <= 1e-9)) path.push(l.pts[v]!);
      path.push(nodes[b]!.at);
      const clean = path.filter((v, i) => i === 0 || dist(v, path[i - 1]!) > 1e-6);
      const len = plen(clean);
      if (a === b || clean.length < 2) continue; // a piece shorter than the snap radius (or a lone loop)
      const s = cum[p.seg]! + p.t * (cum[p.seg + 1]! - cum[p.seg]!);
      edges.push({ a, b, path: clean, anchor: l.anchor, s, family: l.family, sl: l.sl, alive: true, len, ...(l.role !== undefined ? { role: l.role } : {}) });
    }
  });
  // Duplicate planned edges between the same nodes.
  const pairKey = new Map<string, number>();
  edges.forEach((e, i) => {
    const k = e.a < e.b ? `${e.a},${e.b}` : `${e.b},${e.a}`;
    const f = pairKey.get(k);
    if (f === undefined) { pairKey.set(k, i); return; }
    const o = edges[f]!;
    if (e.anchor === null && Math.abs(e.len - o.len) < Math.max(10, 0.2 * o.len)) e.alive = false;
    else if (o.anchor === null && e.anchor !== null && Math.abs(e.len - o.len) < Math.max(10, 0.2 * o.len)) { o.alive = false; pairKey.set(k, i); }
  });

  // A planned edge that RDP, snapping or a straight join pulled into an obstacle (water, landmark lot) goes;
  // the dangling and component passes below tidy up after it. Tested on the 0.1 m-quantized path the strategy emits.
  for (const e of edges) {
    if (!e.alive || isReal(e.anchor)) continue;
    const eb = boxOf(e.path);
    const q = e.path.map((p) => qVec(p));
    if (inp.obstacles.some((o, i) => boxesMeet(obsBoxes[i]!, eb, 1) && polylineIntersectsPolygonInterior(q, o))) e.alive = false;
  }

  // --- clean-up passes
  const incident =(): number[][] => {
    const inc: number[][] = nodes.map(() => []);
    edges.forEach((e, i) => { if (e.alive) { inc[e.a]!.push(i); inc[e.b]!.push(i); } });
    return inc;
  };
  const dirAt = (e: E, n: number): Vec => {
    const pts = e.a === n ? e.path : [...e.path].reverse();
    const o = pts[0]!;
    let acc = 0, p = pts[1]!;
    for (let i = 1; i < pts.length; i++) { acc += dist(pts[i - 1]!, pts[i]!); p = pts[i]!; if (acc >= 10) break; }
    const l = dist(o, p);
    return l > 0 ? [(p[0] - o[0]) / l, (p[1] - o[1]) / l] : [1, 0];
  };
  const cosMin = cosDeg(NET_JUNCTION_MIN_DEG);
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    // Junction angles under NET_JUNCTION_MIN_DEG: the planned (shorter) edge goes.
    let inc = incident();
    for (let n = 0; n < nodes.length; n++) {
      const list = inc[n]!.filter((i) => edges[i]!.alive);
      for (let x = 0; x < list.length; x++) for (let y = x + 1; y < list.length; y++) {
        const ea = edges[list[x]!]!, eb = edges[list[y]!]!;
        if (!ea.alive || !eb.alive || (isReal(ea.anchor) && isReal(eb.anchor))) continue;
        const da = dirAt(ea, n), db = dirAt(eb, n);
        if (da[0] * db[0] + da[1] * db[1] < cosMin) continue;
        // Real anchors stay, then seams; among equals the shorter goes.
        const rank = (e: E): number => (isReal(e.anchor) ? 2 : e.anchor !== null ? 1 : 0);
        const drop = rank(ea) !== rank(eb) ? (rank(ea) > rank(eb) ? eb : ea) : ea.len < eb.len || (ea.len === eb.len && list[x]! > list[y]!) ? ea : eb;
        drop.alive = false;
        changed = true;
      }
    }
    // Short dangling planned edges.
    inc = incident();
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i]!;
      if (!e.alive || isReal(e.anchor) || e.len >= NET_DANGLE_MIN_M) continue;
      const deg = (n: number): number => inc[n]!.filter((k) => edges[k]!.alive).length;
      if ((deg(e.a) === 1 && nodes[e.a]!.id === undefined) || (deg(e.b) === 1 && nodes[e.b]!.id === undefined)) { e.alive = false; changed = true; }
    }
    if (!changed) break;
  }
  // Components that reach no anchor.
  const up = nodes.map((_, i) => i);
  const f2 = (x: number): number => { while (up[x] !== x) { up[x] = up[up[x]!]!; x = up[x]!; } return x; };
  for (const e of edges) if (e.alive) { const ra = f2(e.a), rb = f2(e.b); if (ra !== rb) up[Math.max(ra, rb)] = Math.min(ra, rb); }
  const anchored = new Set<number>();
  for (const e of edges) if (e.alive && isReal(e.anchor)) anchored.add(f2(e.a));
  if (nReal > 0) for (const e of edges) if (e.alive && !isReal(e.anchor) && !anchored.has(f2(e.a))) e.alive = false;

  // --- classes: a major streamline whose both outermost surviving ends sit on the ring is an avenue.
  const onRing = new Set<number>();
  for (const e of edges) if (e.alive && e.anchor !== null && anchors[e.anchor]!.ring) { onRing.add(e.a); onRing.add(e.b); }
  const bySl = new Map<number, E[]>();
  for (const e of edges) if (e.alive && e.anchor === null && e.family === "major") { const l = bySl.get(e.sl) ?? []; l.push(e); bySl.set(e.sl, l); }
  const avenueSl = new Set<number>();
  for (const [sl, list] of bySl) {
    const deg = new Map<number, number>();
    for (const e of list) for (const n of [e.a, e.b]) deg.set(n, (deg.get(n) ?? 0) + 1);
    const ends = [...deg].filter(([, d]) => d === 1).map(([n]) => n);
    if (ends.length === 2 && ends.every((n) => onRing.has(n))) avenueSl.add(sl);
  }
  const out: NetEdge[] = [];
  for (const e of edges) {
    if (!e.alive) continue;
    if (isReal(e.anchor)) { out.push({ a: e.a, b: e.b, path: e.path, anchor: e.anchor, s: e.s, cls: null, widthM: anchors[e.anchor!]!.widthM, family: null }); continue; }
    if (e.anchor !== null || e.role !== undefined) {
      // A seam piece (role=seam, class street) or a diagonal (role=diagonal).
      const seam = e.anchor !== null;
      out.push({ a: e.a, b: e.b, path: e.path, anchor: null, s: 0, cls: "street", widthM: seam ? SEAM_WIDTH_M : DIAG_WIDTH_M, family: seam ? "minor" : "major", role: seam ? "seam" : "diagonal" });
      stats.planned++;
      continue;
    }
    const ave = avenueSl.has(e.sl);
    out.push({ a: e.a, b: e.b, path: e.path, anchor: null, s: 0, cls: ave ? "avenue" : "street", widthM: ave ? AVENUE_WIDTH_M : e.family === "major" ? PLANNED_MAJOR_STREET_M : PLANNED_MINOR_STREET_M, family: e.family });
    stats.planned++;
    if (ave) stats.avenues++;
  }
  return { nodes, edges: out, stats };
}

const cosDeg = (deg: number): number => cos((deg * Math.PI) / 180);

/**
 * §6.4 Diagonals [Amendment 3]: candidates between anchors (ring×avenue junctions, avenue ends including gate
 * junctions, seam ends on avenues), each ≥ DIAG_INSIDE_SHARE inside E, crossing no water, landmark lot, wall or O,
 * meeting the local grid's two families at ≥ DIAG_MIN_DEG; taken longest first (ties by anchor keys), at most one per
 * DIAG_HA of E, never within DIAG_MIN_DEG and DIAG_CLEAR_M of a diagonal already taken. Squares, parks and church sites
 * are placed after the network (townscape), so they are not anchors here (DECISIONS, Step 25).
 */
function chooseDiagonals(inp: NetworkInput, real: readonly Anchor[], seams: readonly AnchorX[], fieldAt: readonly { poly: Polygon | null; field: DirectionField }[],
  blockers: SegmentIndex, anchorGrid: SegGrid, nReal: number, wedges: Wedges): Vec[][] {
  const eHa = inp.regions.reduce((s, r) => s + polygonArea(r), 0) / 10_000;
  const quota = Math.floor(eHa / DIAG_HA);
  const corrR = Math.max(0, ...real.map((a) => a.widthM / 2)) + DIAG_WIDTH_M / 2 + CORRIDOR_GAP_M;
  const corrCos = cos((CORRIDOR_MAX_DEG * Math.PI) / 180);
  if (quota < 1) return [];
  // Anchor points, keyed for tie-breaks.
  const pts: { key: string; at: Vec }[] = [];
  const add = (key: string, at: Vec): void => { if (!pts.some((q) => dist(q.at, at) < DIAG_POINT_MERGE_M)) pts.push({ key, at: [at[0], at[1]] }); };
  const ringIds = new Set<string>();
  for (const a of real) if (a.ring) { ringIds.add(a.from); ringIds.add(a.to); }
  const ends: { key: string; at: Vec }[] = [];
  for (const a of real) if (!a.ring) { ends.push({ key: a.from, at: a.path[0]! }); ends.push({ key: a.to, at: a.path[a.path.length - 1]! }); }
  ends.sort((p, q) => Number(ringIds.has(q.key)) - Number(ringIds.has(p.key)) || (p.key < q.key ? -1 : p.key > q.key ? 1 : 0));
  for (const e of ends) add(e.key, e.at);
  const avenueGrid = new SegGrid(50);
  real.forEach((a, k) => { if (!a.ring) avenueGrid.add(k, a.path); });
  seams.forEach((sm, k) => { for (const [i, p] of [sm.path[0]!, sm.path[sm.path.length - 1]!].entries()) { const c = avenueGrid.closest(p, DIAG_SEAM_AVENUE_M); if (c !== null) add(`~seam${String(k).padStart(4, "0")}.${i}`, c.pt); } });
  if (pts.length < 2) return [];
  const regionIdx = inp.regions.map((r) => polyIndex(r));
  const inE = (p: Vec): boolean => inp.regions.some((r, i) => (regionIdx[i] !== null ? regionIdx[i]!.inPolygon(p) : pointInPolygon(p, r)));
  const old = inp.old ?? [];
  const oldIdx = old.map((o) => polyIndex(o));
  const inOld = (p: Vec): boolean => old.some((o, i) => (oldIdx[i] !== null ? oldIdx[i]!.inPolygon(p) : pointInPolygon(p, o)));
  const fieldOf = (p: Vec): DirectionField | null => {
    for (const f of fieldAt) if (f.poly === null || pointInPolygon(p, f.poly)) return f.field;
    return null;
  };
  const cMax = cosDeg(DIAG_MIN_DEG), cMin = cosDeg(90 - DIAG_MIN_DEG);
  interface Cand { a: number; b: number; len: number; key: string }
  const cands: Cand[] = [];
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const len = dist(pts[i]!.at, pts[j]!.at);
    if (len < DIAG_MIN_M || len > DIAG_MAX_M) continue;
    const [ka, kb] = pts[i]!.key < pts[j]!.key ? [pts[i]!.key, pts[j]!.key] : [pts[j]!.key, pts[i]!.key];
    cands.push({ a: i, b: j, len, key: `${ka}|${kb}` });
  }
  cands.sort((p, q) => q.len - p.len || (p.key < q.key ? -1 : p.key > q.key ? 1 : 0));
  const taken: [Vec, Vec][] = [];
  for (const c of cands) {
    if (taken.length >= quota) break;
    const A = pts[c.a]!.at, B = pts[c.b]!.at;
    const d: Vec = [(B[0] - A[0]) / c.len, (B[1] - A[1]) / c.len];
    // Cheap first test: the grid angle at the midpoint.
    const mid: Vec = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    const mm = fieldOf(mid)?.major(mid) ?? null;
    if (mm !== null) { const cm = Math.abs(mm[0] * d[0] + mm[1] * d[1]); if (cm > cMax || cm < cMin) continue; }
    // Not along or close to a diagonal already taken.
    if (taken.some(([P, Q]) => { const l = dist(P, Q); const cc = Math.abs(((Q[0] - P[0]) * d[0] + (Q[1] - P[1]) * d[1]) / l); return cc > cMax && segDist(A, B, P, Q) < DIAG_CLEAR_M; })) continue;
    // Samples: inside share, O, the grid angle, and runs along an existing ring or avenue.
    const n = Math.max(2, Math.ceil(c.len / 10));
    let inside = 0, bad = false, alongAnchor = 0;
    for (let k = 0; k <= n && !bad; k++) {
      const p: Vec = [A[0] + (B[0] - A[0]) * (k / n), A[1] + (B[1] - A[1]) * (k / n)];
      if (inOld(p)) { bad = true; break; }
      if (!inE(p)) continue;
      inside++;
      if (anchorGrid.closest(p, DIAG_ALONG_M, (line) => line < nReal) !== null) alongAnchor++;
      else {
        // §6.4 corridor separation [Amendment 5] applied to diagonals too (DECISIONS): a sample within the two half-widths
        // + CORRIDOR_GAP_M of the ring or an avenue running at < CORRIDOR_MAX_DEG to the diagonal counts as along it.
        const cl = anchorGrid.closest(p, corrR, (line) => line < nReal);
        if (cl !== null) {
          const ap = real[cl.line]!.path, a0 = ap[cl.seg]!, a1 = ap[cl.seg + 1]!, al = dist(a0, a1);
          if (al > 1e-9 && cl.d < real[cl.line]!.widthM / 2 + DIAG_WIDTH_M / 2 + CORRIDOR_GAP_M && Math.abs(((a1[0] - a0[0]) * d[0] + (a1[1] - a0[1]) * d[1]) / al) >= corrCos) alongAnchor++;
        }
      }
      if (k % 5 !== 0) continue;
      const m = fieldOf(p)?.major(p) ?? null;
      if (m === null) continue;
      const cc = Math.abs(m[0] * d[0] + m[1] * d[1]);
      if (cc > cMax || cc < cMin) bad = true;
    }
    if (bad || inside < DIAG_INSIDE_SHARE * (n + 1) || alongAnchor > DIAG_ALONG_SHARE * (n + 1)) continue;
    // No water, landmark lot or wall on the way (the ends sit on streets, so the test runs 1 m in from them).
    const a1: Vec = [A[0] + d[0], A[1] + d[1]], b1: Vec = [B[0] - d[0], B[1] - d[1]];
    if (blockers.firstCrossing(a1, b1) !== null) continue;
    if (inp.obstacles.some((o) => pointInPolygon(a1, o) || pointInPolygon(b1, o))) continue;
    // Step 25f (DECISIONS): no thin corner wedge cut off a grid block; the next candidate by length is tried instead.
    if (wedges.thin(A, B, inE)) continue;
    taken.push([A, B]);
    wedges.add(A, B);
  }
  return taken.map(([A, B]) => [A, B]);
}

interface Wedges {
  /** Would the diagonal A→B cut a thin measured corner wedge off a grid block? */
  thin(A: Vec, B: Vec, inE: (p: Vec) => boolean): boolean;
  /** A diagonal taken: later candidates see it as a street. */
  add(A: Vec, B: Vec): void;
}

/**
 * §6.4 Diagonals, Step 25f (DECISIONS): blocks do not exist yet when diagonals are chosen, so the wedge a candidate
 * cuts is estimated from the streets it crosses (streamlines, ring, avenues, seams, kept lower streets, diagonals taken).
 * For two consecutive crossings P (street L1) and Q (street L2) of non-parallel streets, the tangents at P and Q meet at
 * C; when both streets pass within DIAG_WEDGE_MEET_M of C (the block corner), the face between them is the triangle
 * PQC. Inset by the street half-widths (uniform inset d scales a triangle by (r − d)/r, r its inradius), its smallest
 * altitude is the block's short side. A wedge that still holds a lot (≥ PLANNED_LOT_D_MIN; smaller ones are merged or
 * dropped by the served rule) but is thinner than DIAG_WEDGE_MIN_M, with C in E and at least half its boundary on
 * planned streamline streets (the measured blocks of the §6.4 shape invariant), makes the candidate thin.
 */
function diagonalWedges(lines: readonly Line[], anchors: readonly AnchorX[], nReal: number, kept: readonly { path: readonly Vec[]; widthM: number }[]): Wedges {
  const grid = new SegGrid(50);
  const halfW: number[] = [], measured: boolean[] = [];
  lines.forEach((l, i) => {
    grid.add(i, l.pts);
    if (l.anchor !== null) { halfW.push(anchors[l.anchor]!.widthM / 2); measured.push(l.anchor >= nReal); }
    else { halfW.push((l.family === "minor" ? PLANNED_MINOR_STREET_M : PLANNED_MAJOR_STREET_M) / 2); measured.push(true); }
  });
  for (const k of kept) { grid.add(halfW.length, k.path); halfW.push(k.widthM / 2); measured.push(false); }
  const unit = (a: Vec, b: Vec): Vec => { const l = dist(a, b); return l > 1e-9 ? [(b[0] - a[0]) / l, (b[1] - a[1]) / l] : [1, 0]; };
  const crossZ = (u: Vec, v: Vec): number => u[0] * v[1] - u[1] * v[0];
  const sinPar = Math.sqrt(1 - cosDeg(DIAG_MIN_DEG / 2) ** 2);
  return {
    thin(A, B, inE) {
      const len = dist(A, B);
      const xs: { t: number; line: number; pt: Vec; dir: Vec }[] = [];
      for (const si of grid.near(boxOf([A, B]))) {
        const s = grid.segs[si]!;
        const h = segIntersect(A, B, s.a, s.b);
        if (h !== null) xs.push({ t: h.t * len, line: s.line, pt: h.pt, dir: unit(s.a, s.b) });
      }
      xs.sort((p, q) => p.t - q.t || p.line - q.line);
      const X = xs.filter((x, i) => !xs.slice(0, i).some((y) => y.line === x.line && Math.abs(y.t - x.t) < 1));
      for (let i = 0; i + 1 < X.length; i++) {
        const p = X[i]!, q = X[i + 1]!;
        if (p.line === q.line) continue;
        const den = crossZ(p.dir, q.dir);
        if (Math.abs(den) < sinPar) continue;
        const a = crossZ([q.pt[0] - p.pt[0], q.pt[1] - p.pt[1]], q.dir) / den;
        const C: Vec = [p.pt[0] + a * p.dir[0], p.pt[1] + a * p.dir[1]];
        const s1 = dist(p.pt, q.pt), s2 = dist(p.pt, C), s3 = dist(q.pt, C);
        if (s2 > DIAG_WEDGE_REACH_M || s3 > DIAG_WEDGE_REACH_M || s2 < 1 || s3 < 1) continue;
        if (grid.closest(C, DIAG_WEDGE_MEET_M, (l) => l === p.line) === null || grid.closest(C, DIAG_WEDGE_MEET_M, (l) => l === q.line) === null) continue;
        const per = s1 + s2 + s3;
        if ((s1 + (measured[p.line]! ? s2 : 0) + (measured[q.line]! ? s3 : 0)) < 0.5 * per) continue;
        const area = Math.abs(crossZ([q.pt[0] - p.pt[0], q.pt[1] - p.pt[1]], [C[0] - p.pt[0], C[1] - p.pt[1]])) / 2;
        const r = (2 * area) / per;
        const d = (s1 * DIAG_WIDTH_M / 2 + s2 * halfW[p.line]! + s3 * halfW[q.line]!) / per;
        if (r <= d) continue;
        const short = ((2 * area) / Math.max(s1, s2, s3)) * ((r - d) / r);
        if (short >= PLANNED_LOT_D_MIN && short < DIAG_WEDGE_MIN_M && inE(C)) return true;
      }
      return false;
    },
    add(A, B) { grid.add(halfW.length, [A, B]); halfW.push(DIAG_WIDTH_M / 2); measured.push(true); },
  };
}

function segDist(a: Vec, b: Vec, c: Vec, d: Vec): number {
  if (segIntersect(a, b, c, d) !== null) return 0;
  return Math.min(foot(a, c, d).d, foot(b, c, d).d, foot(c, a, b).d, foot(d, a, b).d);
}
