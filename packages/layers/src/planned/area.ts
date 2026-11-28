// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Extension area (M3a §6.2 steps 1–3): the old built area O, a ring line, and the area E grown
// outward from the ring over a 20 m raster until it reaches the target A_t. Pure geometry over a
// lower-layer model; no demolition and no streets here.
import type { Settlement } from "@burgwright/core";
import { polygonArea } from "@burgwright/core/geom";
import type { Polygon, Polyline, Vec } from "@burgwright/core/geom";
import { booleanStats, difference, differenceKeepingHoles, intersection, intersectionArea, totalArea, union } from "../geom2/boolean.ts";
import { capsules, grow, shrinkConvex } from "../geom2/buffer.ts";
import { gridOf, sampleHeights } from "../water/terrain.ts";
import {
  AREA_AVENUE_REACH_M, AREA_AVENUE_WEIGHT, AREA_CELL_M, AREA_CLOSE_M, AREA_FRAME_MARGIN_M, AREA_MAX_ATTEMPTS, AREA_MIN_COMPONENT_M2, AREA_SLOPE_COST_M, AREA_SLOPE_MAX,
  AREA_TOLERANCE, AREA_WATER_CLEARANCE_M, INFILL_LOT_BUFFER_M, INFILL_MIN_M2, LANDMARK_HOLE_M, OLD_AREA_EXCLUDED_USES, OLD_AREA_GROW_M, OLD_AREA_SHRINK_M, PROVISIONAL_RING_OFFSET_M,
} from "./tuning.ts";

/** The ring line E grows from: polylines (closed rings repeat their first point) and the land they enclose. */
export interface RingLine {
  lines: Polyline[];
  enclosed: Polygon[];
}

export interface ExtensionOpts {
  targetAreaM2: number;
  ring: RingLine;
  /** Approach avenues: E prefers land near them. */
  avenues?: readonly Polyline[];
  /** Precomputed old built area (oldBuiltArea(m)); saves a second union. */
  old?: readonly Polygon[];
  /**
   * Baroque (§6.10, Step 21): E stays on one side of the town. Only cells whose centre, seen from `from`, lies
   * within the half-angle of `dir` (cos ≥ `cosMin`) and outside `ring.enclosed` may join E, by growth, hole fill
   * or infill (the wall-enclosed town is never part of E).
   */
  side?: { from: Vec; dir: Vec; cosMin: number };
  signal?: AbortSignal;
}

export interface ExtensionResult {
  /** The extension area E. */
  extension: Polygon[];
  /** Old built area O. */
  old: readonly Polygon[];
  areaM2: number;
  targetAreaM2: number;
  attempts: number;
  /** Landmark lots grown by LANDMARK_HOLE_M and water grown by the clearance (both subtracted from E). */
  holes: Polygon[];
  /** Growth score at a point (lower = taken earlier; filled holes and infill 0): block pruning drops the highest first. */
  costAt: (p: Vec) => number;
  /** Infilled lower blocks (§6.2 step 4, Amendment 2), by id order, with the interior pieces that joined E. */
  infill: { block: string; pieces: Polygon[] }[];
  /** Blocks whose interior qualifies but which hold a landmark lot: kept (logged INFO by the caller). */
  infillKeptLandmark: { block: string; areaM2: number }[];
  /** Pieces of E dropped because their overlap with another piece could not be cut away (logged WARN). */
  overlapDropped: number;
}

/** Landmark lot ids of a model (lots a landmark stands on). */
function landmarkLotIds(m: Settlement): Set<string> {
  const s = new Set<string>();
  for (const l of Object.values(m.landmarks)) if (l.lot !== null && m.lots[l.lot] !== undefined) s.add(l.lot);
  return s;
}

/** Pairwise (balanced) union: far cheaper than one n-ary union of thousands of touching lots. */
export function treeUnion(groups: readonly Polygon[][], outlines = false): Polygon[] {
  let level: Polygon[][] = [...groups];
  const o = (ps: Polygon[]): Polygon[] => (outlines ? ps.map((p): Polygon => ({ outer: p.outer })) : ps);
  while (level.length > 1) {
    const next: Polygon[][] = [];
    for (let i = 0; i < level.length; i += 2) next.push(i + 1 < level.length ? o(union(level[i]!, level[i + 1]!)) : level[i]!);
    level = next;
  }
  return level[0] ?? [];
}

/** Each polygon grown by r with capsules at 0.5 m tolerance (geom2 grow()'s 0.05 m is needlessly fine at metre scale). */
function dilateEach(polys: readonly Polygon[], r: number): Polygon[][] {
  return polys.map((p): Polygon[] => union(p, ...[p.outer, ...(p.holes ?? [])].flatMap((ring) => capsules([...ring, ring[0]!], r, 0.5))));
}

/**
 * O (§6.2 step 1): union of non-demolished core lots (every lot not in a suburb, shanty or farmstead
 * district) and landmark lots, closed by +8/−4 m. ASSUMPTION: "core" = any district use outside
 * OLD_AREA_EXCLUDED_USES, so market, castle, religious and waterfront lots count with the core.
 */
export function oldBuiltArea(m: Settlement, warn?: OldAreaWarn): Polygon[] {
  const keep = landmarkLotIds(m);
  const polys: Polygon[] = [];
  for (const l of Object.values(m.lots)) {
    if (l.demolishedBy !== undefined) continue;
    const use = m.districts[m.blocks[l.block]?.district ?? ""]?.use;
    if (!keep.has(l.id) && (use === undefined || OLD_AREA_EXCLUDED_USES.includes(use))) continue;
    polys.push(l.area);
  }
  if (polys.length === 0) return [];
  // Per-lot dilation (capsules at 0.5 m tolerance: the 0.05 m of geom2 grow() is needlessly fine for
  // a 20 m raster input), merged pairwise; then the −4 m erosion of each resulting piece.
  const dilated = dilateEach(polys, OLD_AREA_GROW_M);
  const d0 = booleanStats.dropped;
  let grown = treeUnion(dilated);
  if (booleanStats.dropped !== d0) {
    // A merge came out self-touching with holes and was dropped (fromPc): merge outlines only, so no piece is lost.
    warn?.("planned.extension: old built area: the lot union lost a piece; O's holes are filled", { dropped: booleanStats.dropped - d0 });
    grown = treeUnion(dilated, true);
  }
  return grown.flatMap((p) => shrinkSafe(p, OLD_AREA_SHRINK_M, warn));
}

export type OldAreaWarn = (msg: string, data: Record<string, unknown>) => void;

/**
 * shrinkO(p, r), checked: fromPc() drops a result piece that has holes and comes out self-touching, and
 * on a large O piece that was the whole town (haussmann-city s2: 231 ha of O became 3.5 ha, so E
 * ignored the town). On a drop: erode the outline alone and subtract the holes grown by r; if that
 * subtraction drops too, the holes stay part of O; if the outline's erosion drops, O keeps the
 * outline of the +8 m closing (4 m wider). Each fallback is logged.
 */
function shrinkSafe(p: Polygon, r: number, warn?: OldAreaWarn): Polygon[] {
  const big = [p.outer, ...(p.holes ?? [])].reduce((s, ring) => s + ring.length, 0) > SHRINK_DIRECT_MAX_VERTS;
  const d0 = booleanStats.dropped;
  // A large piece goes straight to the outline-then-holes erosion (same shape; the one-pass band
  // difference lost haussmann-city s2's whole town and cost 10 s before failing).
  const res = big ? [] : shrinkO(p, r);
  if (!big && booleanStats.dropped === d0) return res;
  const outline: Polygon = { outer: p.outer };
  const d1 = booleanStats.dropped;
  let er = shrinkO(outline, r);
  if (booleanStats.dropped !== d1 || er.length === 0) {
    warn?.("planned.extension: old built area: erosion failed; O keeps the +8 m outline", { areaM2: Math.round(polygonArea(outline)) });
    return [outline];
  }
  const holes = p.holes ?? [];
  if (holes.length > 0) {
    const d2 = booleanStats.dropped;
    // Hole by hole: one grow() over all of them unions every capsule at once (13 s on haussmann-city s2).
    // Each hole is cleaned first like shrinkO's rings: on haussmann-city s18 a 117-vertex hole with 0.1 m
    // steps gave capsules that toPc's despike left near-coincident, and polygon-clipping's union of the
    // hole and its band looped forever (no exception). Dropping < 0.25 m steps moves the hole by less
    // than that inside its 4 m band.
    const hg = holes.flatMap((h0) => { const h = cleanRing(h0); const ring = ringIsCCW(h) ? [...h] : [...h].reverse(); return union([{ outer: ring }, ...erosionBand([ring], r)]); });
    const cut = differenceKeepingHoles(er, hg);
    if (booleanStats.dropped === d2) er = cut;
    else warn?.("planned.extension: old built area: holes could not be cut; they stay in O", { holes: holes.length });
  }
  if (!big) warn?.("planned.extension: old built area: erosion lost a piece; outline eroded and holes cut separately", { areaM2: Math.round(totalArea(er)) });
  return er;
}

function ringIsCCW(r: readonly Vec[]): boolean {
  let a = 0;
  for (let i = 0; i < r.length; i++) { const p = r[i]!, q = r[(i + 1) % r.length]!; a += p[0] * q[1] - q[0] * p[1]; }
  return a > 0;
}

/**
 * Vertex count above which O's erosion merges its band pairwise before the difference. shrink()
 * differences the polygon with one n-ary list of per-edge capsules; on a large O piece
 * (haussmann-city s2: 8 200 vertices, 146 holes) polygon-clipping's sweep did not finish in an hour,
 * while the merged band takes about 10 s. Smaller pieces keep shrink(), so their output is unchanged.
 */
const SHRINK_DIRECT_MAX_VERTS = 2000;
const SHRINK_CHUNK = 32;

/**
 * Rings without vertices closer than 0.25 m to the previous one. A 0.14 m step in a lot union
 * (baroque-residenz s4) made polygon-clipping loop forever on the union of its erosion capsules.
 */
function cleanRing(ring: readonly Vec[]): Vec[] {
  const out: Vec[] = [];
  for (const q of ring) {
    const l = out[out.length - 1];
    if (l === undefined || Math.sqrt((q[0] - l[0]) ** 2 + (q[1] - l[1]) ** 2) >= 0.25) out.push(q);
  }
  while (out.length > 3 && Math.sqrt((out[0]![0] - out[out.length - 1]![0]) ** 2 + (out[0]![1] - out[out.length - 1]![1]) ** 2) < 0.25) out.pop();
  return out.length >= 3 ? out : [...ring];
}

/** Grid of O's erosion band vertices (m); see erosionBand. */
const BAND_GRID_M = 1e-3;

/**
 * The capsules of a width-r band along closed rings (geom2 grow/shrink's band), vertices on a 1 mm
 * grid. Raw, the float noise of capsules around a sub-metre zigzag (ring-city s5: a 0.8 m spike on a
 * hole edge of O, capsule centres 0.45 m apart) gives near-coincident, near-parallel edges once the
 * clipper's despike drops a hull vertex of one capsule but not of its neighbour: polygon-clipping's
 * sweep then looped forever, in the band difference and in a hole's grow(), with no exception for
 * boolean.ts's snap fallbacks to catch. On the grid it finishes or throws (then the fallbacks run).
 */
function erosionBand(rings: readonly (readonly Vec[])[], r: number): Polygon[] {
  const g = (x: number): number => Math.round(x / BAND_GRID_M) * BAND_GRID_M;
  const out: Polygon[] = [];
  for (const ring of rings) for (const c of capsules([...ring, ring[0]!], r, 0.05)) out.push({ outer: c.outer.map((v): Vec => [g(v[0]), g(v[1])]) });
  return out;
}

/** shrink(p, r) on the 1 mm band (erosionBand), with the band unioned in chunks and pairwise first when p is large. */
function shrinkO(p0: Polygon, r: number): Polygon[] {
  const p: Polygon = { outer: cleanRing(p0.outer), ...(p0.holes !== undefined ? { holes: p0.holes.map(cleanRing) } : {}) };
  const rings = [p.outer, ...(p.holes ?? [])];
  if (rings.reduce((s, ring) => s + ring.length, 0) <= SHRINK_DIRECT_MAX_VERTS) return shrinkConvex(p, r) ?? difference(p, erosionBand(rings, r));
  const caps = erosionBand(rings, r);
  const groups: Polygon[][] = [];
  for (let i = 0; i < caps.length; i += SHRINK_CHUNK) groups.push(union(caps.slice(i, i + SHRINK_CHUNK)));
  // One n-ary difference with the whole band hung polygon-clipping on a 2 708-vertex piece (baroque-residenz s4):
  // subtracting the band polygon by polygon gives the same shape and finishes.
  let rest: Polygon[] = [p];
  for (const b of treeUnion(groups)) rest = difference(rest, [b]);
  return rest;
}

/** A straight (non-smooth) ring line: O grown by `offsetM`, holes filled. Replaced by the real ring in Step 4. */
export function provisionalRing(old: readonly Polygon[], offsetM = PROVISIONAL_RING_OFFSET_M): RingLine {
  // Holes do not move the outer boundary of a dilation, and growing them is most of the cost on a large O.
  const outlines = old.map((p): Polygon => ({ outer: p.outer }));
  const big = outlines.reduce((s, p) => s + p.outer.length, 0) > SHRINK_DIRECT_MAX_VERTS;
  const enclosed = (big ? growOutlinesChunked(outlines, offsetM) : grow(outlines, offsetM)).map((p): Polygon => ({ outer: p.outer }));
  const lines = enclosed.map((p) => [...p.outer, p.outer[0]!] as Polyline);
  return { lines, enclosed };
}

/**
 * grow() of outlines whose holes are discarded, for a large O: the band's capsules are unioned in
 * chunks and merged pairwise with the outlines, outer rings only. On haussmann-city s10 grow()'s one
 * n-ary union of every capsule failed on each snap grid before boolean.ts's piecewise fallback
 * finished it (70 s of a 219 s planned layer). Same outer boundary; small O keeps grow().
 */
function growOutlinesChunked(outlines: readonly Polygon[], r: number): Polygon[] {
  const groups: Polygon[][] = outlines.map((p) => [p]);
  for (const p of outlines) {
    const caps = capsules([...p.outer, p.outer[0]!], r, 0.05);
    for (let i = 0; i < caps.length; i += SHRINK_CHUNK) groups.push(union(caps.slice(i, i + SHRINK_CHUNK)).map((q): Polygon => ({ outer: q.outer })));
  }
  return treeUnion(groups, true);
}

// ---- raster helpers ------------------------------------------------------------------------------

interface Grid {
  ox: number; oy: number; cols: number; rows: number; cell: number;
}

/** Even-odd scanline fill of polygon rings into `mask` (cell centres inside → 1). */
function fillPolygons(g: Grid, polys: readonly Polygon[], mask: Uint8Array): void {
  const rowsX: number[][] = Array.from({ length: g.rows }, () => []);
  for (const p of polys) {
    for (const ring of [p.outer, ...(p.holes ?? [])]) {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
        if (a[1] === b[1]) continue;
        const [lo, hi] = a[1] < b[1] ? [a, b] : [b, a];
        const j0 = Math.max(0, Math.ceil((lo[1] - g.oy) / g.cell - 0.5));
        const j1 = Math.min(g.rows - 1, Math.ceil((hi[1] - g.oy) / g.cell - 0.5) - 1);
        for (let j = j0; j <= j1; j++) {
          const yc = g.oy + (j + 0.5) * g.cell;
          rowsX[j]!.push(lo[0] + ((yc - lo[1]) / (hi[1] - lo[1])) * (hi[0] - lo[0]));
        }
      }
    }
  }
  for (let j = 0; j < g.rows; j++) {
    const xs = rowsX[j]!.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, Math.ceil((xs[k]! - g.ox) / g.cell - 0.5));
      const i1 = Math.min(g.cols - 1, Math.ceil((xs[k + 1]! - g.ox) / g.cell - 0.5) - 1);
      for (let i = i0; i <= i1; i++) mask[j * g.cols + i] = 1;
    }
  }
}

/** Chamfer distance (m) from the cells touched by the polylines (only cells where `only` is 1, if given). Infinity where there are no sources. */
function distanceField(g: Grid, lines: readonly Polyline[], only?: Uint8Array): Float64Array {
  const d = new Float64Array(g.cols * g.rows).fill(Infinity);
  for (const pl of lines) {
    for (let k = 0; k + 1 < pl.length; k++) {
      const a = pl[k]!, b = pl[k + 1]!;
      const n = Math.max(1, Math.ceil(Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) / (g.cell / 2)));
      for (let t = 0; t <= n; t++) {
        const i = Math.floor((a[0] + ((b[0] - a[0]) * t) / n - g.ox) / g.cell), j = Math.floor((a[1] + ((b[1] - a[1]) * t) / n - g.oy) / g.cell);
        if (i >= 0 && j >= 0 && i < g.cols && j < g.rows && (only === undefined || only[j * g.cols + i] === 1)) d[j * g.cols + i] = 0;
      }
    }
  }
  const D = Math.SQRT2 * g.cell, S = g.cell, C = g.cols;
  for (let j = 0; j < g.rows; j++) for (let i = 0; i < C; i++) {
    const x = j * C + i;
    let v = d[x]!;
    if (i > 0) v = Math.min(v, d[x - 1]! + S);
    if (j > 0) {
      v = Math.min(v, d[x - C]! + S);
      if (i > 0) v = Math.min(v, d[x - C - 1]! + D);
      if (i < C - 1) v = Math.min(v, d[x - C + 1]! + D);
    }
    d[x] = v;
  }
  for (let j = g.rows - 1; j >= 0; j--) for (let i = C - 1; i >= 0; i--) {
    const x = j * C + i;
    let v = d[x]!;
    if (i < C - 1) v = Math.min(v, d[x + 1]! + S);
    if (j < g.rows - 1) {
      v = Math.min(v, d[x + C]! + S);
      if (i < C - 1) v = Math.min(v, d[x + C + 1]! + D);
      if (i > 0) v = Math.min(v, d[x + C - 1]! + D);
    }
    d[x] = v;
  }
  return d;
}

/** Disc offsets (in cells) of radius `r` cells, integer arithmetic only. */
/** Extra points of a cell (in cells from its centre) whose slope must also be within the limit. */
const SLOPE_PROBES: readonly (readonly [number, number])[] = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0, -0.5], [0, 0.5], [-0.5, 0], [0.5, 0], [-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]];

function discOffsets(r: number): [number, number][] {
  const out: [number, number][] = [];
  for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if (di * di + dj * dj <= r * r) out.push([di, dj]);
  return out;
}

/** Morphological closing (dilate then erode) of the selected cells, restricted to `allowed`; small components dropped. */
function smooth(g: Grid, sel: Uint8Array, allowed: Uint8Array, bbox: [number, number, number, number], closeCells: number, minCells: number): Uint8Array {
  const pad = closeCells + 1;
  const i0 = Math.max(0, bbox[0] - pad), j0 = Math.max(0, bbox[1] - pad), i1 = Math.min(g.cols - 1, bbox[2] + pad), j1 = Math.min(g.rows - 1, bbox[3] + pad);
  const off = discOffsets(closeCells);
  const dil = new Uint8Array(g.cols * g.rows);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    if (sel[j * g.cols + i] === 0) continue;
    for (const [di, dj] of off) {
      const x = i + di, y = j + dj;
      if (x >= 0 && y >= 0 && x < g.cols && y < g.rows) dil[y * g.cols + x] = 1;
    }
  }
  const out = new Uint8Array(g.cols * g.rows);
  const I0 = Math.max(0, i0 - pad), J0 = Math.max(0, j0 - pad), I1 = Math.min(g.cols - 1, i1 + pad), J1 = Math.min(g.rows - 1, j1 + pad);
  for (let j = J0; j <= J1; j++) for (let i = I0; i <= I1; i++) {
    if (dil[j * g.cols + i] === 0 || allowed[j * g.cols + i] === 0) continue;
    let all = true;
    for (const [di, dj] of off) {
      const x = i + di, y = j + dj;
      if (x < 0 || y < 0 || x >= g.cols || y >= g.rows || dil[y * g.cols + x] === 0) { all = false; break; }
    }
    if (all) out[j * g.cols + i] = 1;
  }
  // Drop components below minCells (4-neighbour flood fill).
  const seen = new Uint8Array(g.cols * g.rows);
  for (let j = J0; j <= J1; j++) for (let i = I0; i <= I1; i++) {
    const s = j * g.cols + i;
    if (out[s] === 0 || seen[s] === 1) continue;
    const comp: number[] = [s];
    seen[s] = 1;
    for (let q = 0; q < comp.length; q++) {
      const x = comp[q]!, cx = x % g.cols, cy = (x - cx) / g.cols;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= g.cols || ny >= g.rows) continue;
        const n = ny * g.cols + nx;
        if (out[n] === 1 && seen[n] === 0) { seen[n] = 1; comp.push(n); }
      }
    }
    if (comp.length < minCells) for (const x of comp) out[x] = 0;
  }
  return out;
}

/**
 * Clears cells until no 2×2 window is a checkerboard (two cells touching only at a corner). Such a
 * corner is where the mask's outline touches itself; the union of the cell rectangles then comes out
 * as a self-touching ring, which fromPc() cannot repair when the piece has holes, and drops: E that
 * wrapped around the ring vanished (haussmann-city s2: 4.8 km² of cells gave 0 m²). Of the two
 * diagonal cells the later one (by index) goes; repeated until stable (each pass only clears cells).
 */
function clearPinches(g: Grid, mask: Uint8Array): Uint8Array {
  const out = Uint8Array.from(mask);
  const C = g.cols;
  for (let changed = true; changed;) {
    changed = false;
    for (let j = 0; j + 1 < g.rows; j++) for (let i = 0; i + 1 < C; i++) {
      const a = j * C + i, b = a + 1, c = a + C, d = c + 1;
      if (out[a] === 1 && out[d] === 1 && out[b] === 0 && out[c] === 0) { out[d] = 0; changed = true; }
      else if (out[b] === 1 && out[c] === 1 && out[a] === 0 && out[d] === 0) { out[c] = 0; changed = true; }
    }
  }
  return out;
}

/** The mask as polygons: row runs merged vertically, then unioned. */
function maskPolygons(g: Grid, mask0: Uint8Array): Polygon[] {
  const mask = clearPinches(g, mask0);
  const rects: Polygon[] = [];
  for (let j = 0; j < g.rows; j++) {
    let i = 0;
    while (i < g.cols) {
      if (mask[j * g.cols + i] === 0) { i++; continue; }
      let k = i;
      while (k < g.cols && mask[j * g.cols + k] === 1) k++;
      const x0 = g.ox + i * g.cell, x1 = g.ox + k * g.cell, y0 = g.oy + j * g.cell, y1 = y0 + g.cell;
      rects.push({ outer: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });
      i = k;
    }
  }
  return rects.length === 0 ? [] : union(rects);
}

function bboxOf(p: Polygon): [number, number, number, number] {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, y] of p.outer) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }
  return [a, b, c, d];
}

/** 4-neighbour steps on the grid (dx, dy). */
const NB4: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Hole fill (§6.2 step 3, Amendment 1): cells that are not E, not O, not on the ring line and not water
 * (+ clearance), and that the grid border cannot reach through such cells, are enclosed. Each 4-connected
 * group of enclosed `fillable` cells (dry, gentle, outside O, landmarks, kept lower lots and the frame
 * margin) of at least `minCells` that touches E or the ring line, or lies inside the ring, is a hole of E
 * and is returned (1 = add to E). Land between the ring and the old town counts (also where a river,
 * not the ring line, closes it off): the ring is where E grows from.
 */
function enclosedHoles(g: Grid, sel: Uint8Array, oldMask: Uint8Array, lineMask: Uint8Array, waterMask: Uint8Array, encMask: Uint8Array, fillable: Uint8Array, minCells: number): Uint8Array {
  const C = g.cols, R = g.rows, N = C * R;
  const barrier = (x: number): boolean => sel[x] === 1 || oldMask[x] === 1 || lineMask[x] === 1 || waterMask[x] === 1;
  // Outside: flood from the border through non-barrier cells.
  const out = new Uint8Array(N);
  const stack: number[] = [];
  const push = (x: number): void => { if (out[x] === 0 && !barrier(x)) { out[x] = 1; stack.push(x); } };
  for (let i = 0; i < C; i++) { push(i); push((R - 1) * C + i); }
  for (let j = 0; j < R; j++) { push(j * C); push(j * C + C - 1); }
  while (stack.length > 0) {
    const x = stack.pop()!, i = x % C, j = (x - i) / C;
    for (const [dx, dy] of NB4) { const a = i + dx, b = j + dy; if (a >= 0 && b >= 0 && a < C && b < R) push(b * C + a); }
  }
  const fill = new Uint8Array(N), seen = new Uint8Array(N);
  for (let s = 0; s < N; s++) {
    if (seen[s] === 1 || out[s] === 1 || fillable[s] === 0 || barrier(s)) continue;
    const comp: number[] = [s];
    seen[s] = 1;
    let touches = false;
    for (let q = 0; q < comp.length; q++) {
      const x = comp[q]!, i = x % C, j = (x - i) / C;
      for (const [dx, dy] of NB4) {
        const a = i + dx, b = j + dy;
        if (a < 0 || b < 0 || a >= C || b >= R) continue;
        const n = b * C + a;
        if (sel[n] === 1 || lineMask[n] === 1 || encMask[n] === 1) touches = true;
        if (seen[n] === 0 && out[n] === 0 && fillable[n] === 1 && !barrier(n)) { seen[n] = 1; comp.push(n); }
      }
    }
    if (touches && comp.length >= minCells) for (const x of comp) fill[x] = 1;
  }
  return fill;
}

/**
 * Grow E (§6.2 step 3): cells outside the ring scored by distance to the ring line, distance to an
 * approach avenue (AREA_AVENUE_WEIGHT) and slope; slope above 10%, water (+3 m), the 100 m frame margin
 * and landmark lots (+5 m) are excluded. Cells are taken in score order (ties by cell index); the
 * selection is closed (40 m), components under 2 ha are dropped and enclosed holes of at least 2 ha
 * (enclosedHoles) are added, until the result reaches A_t (re-grown up to AREA_MAX_ATTEMPTS times; the
 * closest result wins). Both banks of a river are allowed.
 */
export function growExtension(m: Settlement, opts: ExtensionOpts): ExtensionResult {
  const cell = AREA_CELL_M, f = m.frame;
  const g: Grid = { ox: f.minX, oy: f.minY, cols: Math.ceil((f.maxX - f.minX) / cell), rows: Math.ceil((f.maxY - f.minY) / cell), cell };
  const N = g.cols * g.rows;
  const old = opts.old ?? oldBuiltArea(m);

  const waterGrown = grow(Object.values(m.water).flatMap((w) => w.area), AREA_WATER_CLEARANCE_M);
  const keep = landmarkLotIds(m);
  const holePolys: Polygon[] = [];
  for (const id of [...keep].sort()) holePolys.push(...grow([m.lots[id]!.area], LANDMARK_HOLE_M));
  for (const l of Object.values(m.landmarks)) if (l.lot === null && l.footprint !== undefined) holePolys.push(...grow([l.footprint], LANDMARK_HOLE_M));
  const holes = [...waterGrown, ...holePolys];

  // One polygon at a time: the fill is even-odd, so overlapping inputs would cancel.
  const encMask = new Uint8Array(N), oldMask = new Uint8Array(N), holeMask = new Uint8Array(N), lowerMask = new Uint8Array(N);
  for (const p of opts.ring.enclosed) fillPolygons(g, [p], encMask);
  for (const p of old) fillPolygons(g, [p], oldMask);
  for (const p of holes) fillPolygons(g, [p], holeMask);
  const waterMask = new Uint8Array(N);
  for (const p of waterGrown) fillPolygons(g, [p], waterMask);
  // Kept lower blocks and lots (suburbs, farmsteads, and core blocks with open land inside): never a hole
  // to fill (§6.2 step 3); the planned layer cannot overlap them (INV-L2).
  for (const b of Object.values(m.blocks).filter((x) => x.demolishedBy === undefined).sort((a, c) => (a.id < c.id ? -1 : 1))) fillPolygons(g, [b.area], lowerMask);
  for (const l of Object.values(m.lots).filter((x) => x.demolishedBy === undefined && !keep.has(x.id)).sort((a, c) => (a.id < c.id ? -1 : 1))) fillPolygons(g, [l.area], lowerMask);
  // Gentle cells: dry, outside O and landmarks, within the frame margin, the whole cell at most 10%.
  const gentle = new Uint8Array(N);
  const slope = new Float64Array(N);
  const mi = Math.ceil(AREA_FRAME_MARGIN_M / cell);
  // slopeAt with the heights copied out of the read-only view once (same arithmetic, bit for bit).
  const t = m.terrain, tg = t === null ? null : gridOf(t), th = t === null ? null : Float64Array.from(t.heights);
  const slopeAt = (p: readonly [number, number]): number => {
    const c = tg!.cellM;
    const gx = (sampleHeights(tg!, th!, [p[0] + c / 2, p[1]]) - sampleHeights(tg!, th!, [p[0] - c / 2, p[1]])) / c;
    const gy = (sampleHeights(tg!, th!, [p[0], p[1] + c / 2]) - sampleHeights(tg!, th!, [p[0], p[1] - c / 2])) / c;
    return Math.sqrt(gx * gx + gy * gy);
  };
  for (let j = mi; j < g.rows - mi; j++) for (let i = mi; i < g.cols - mi; i++) {
    const x = j * g.cols + i;
    if (oldMask[x] === 1 || holeMask[x] === 1) continue;
    const s = t === null ? 0 : slopeAt([g.ox + (i + 0.5) * cell, g.oy + (j + 0.5) * cell]);
    slope[x] = s;
    if (s > AREA_SLOPE_MAX) continue;
    // The whole cell must be gentle, not only its centre: E is cut from cells, and any point of it may be built on.
    let ok = true;
    if (t !== null) for (const [fx, fy] of SLOPE_PROBES) if (slopeAt([g.ox + (i + 0.5 + fx) * cell, g.oy + (j + 0.5 + fy) * cell]) > AREA_SLOPE_MAX) { ok = false; break; }
    if (ok) gentle[x] = 1;
  }
  const allowed = new Uint8Array(N), fillable = new Uint8Array(N);
  const side = opts.side;
  const onSide = new Uint8Array(N).fill(1);
  if (side !== undefined) {
    for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) {
      const x = j * g.cols + i, dx = g.ox + (i + 0.5) * cell - side.from[0], dy = g.oy + (j + 0.5) * cell - side.from[1];
      const r = Math.sqrt(dx * dx + dy * dy);
      if (encMask[x] === 1 || r < 1e-9 || (dx * side.dir[0] + dy * side.dir[1]) / r < side.cosMin) onSide[x] = 0;
    }
  }
  for (let x = 0; x < N; x++) {
    if (gentle[x] === 0 || onSide[x] === 0) continue;
    if (encMask[x] === 0) allowed[x] = 1;
    if (lowerMask[x] === 0) fillable[x] = 1;
  }

  // Infill candidates (§6.2 step 4, Amendment 2): the interior of a kept lower block (the block minus its
  // lots + INFILL_LOT_BUFFER_M, minus landmark lots + 5 m and water + 3 m); each 4-connected group of its
  // gentle cells of at least 2 ha is a candidate, its polygon the interior piece clipped to those cells
  // (grown by one cell, so the cell staircase does not cut the piece's edge).
  const infillGroups: { block: string; cells: number[]; polys: Polygon[] }[] = [];
  const infillKeptLandmark: { block: string; areaM2: number }[] = [];
  {
    const lotsOf = new Map<string, Polygon[]>();
    for (const l of Object.values(m.lots).filter((x) => x.demolishedBy === undefined).sort((a, c) => (a.id < c.id ? -1 : 1))) {
      if (keep.has(l.id)) continue;
      const a = lotsOf.get(l.block);
      if (a === undefined) lotsOf.set(l.block, [l.area]); else a.push(l.area);
    }
    const boxOf = bboxOf;
    const holeBoxes = holes.map((h) => ({ h, bb: boxOf(h) }));
    const scratch = new Uint8Array(N), seen = new Uint8Array(N), lotCells = new Uint8Array(N);
    for (const ps of lotsOf.values()) for (const p of ps) fillPolygons(g, [p], lotCells);
    for (const b of Object.values(m.blocks).filter((x) => x.demolishedBy === undefined).sort((a, c) => (a.id < c.id ? -1 : 1))) {
      if (polygonArea(b.area) < INFILL_MIN_M2) continue;
      const bb = boxOf(b.area);
      // Raster pre-check (the exact interior is costly on blocks of hundreds of lots): the largest 4-connected
      // group of the block's gentle cells outside every lot must reach 3/4 of 2 ha. A block that holds a landmark lot is
      // a candidate like any other (landmark lot + 5 m is cut from its interior).
      const bi0 = Math.max(0, Math.floor((bb[0] - g.ox) / cell) - 1), bj0 = Math.max(0, Math.floor((bb[1] - g.oy) / cell) - 1);
      const bi1 = Math.min(g.cols - 1, Math.ceil((bb[2] - g.ox) / cell) + 1), bj1 = Math.min(g.rows - 1, Math.ceil((bb[3] - g.oy) / cell) + 1);
      fillPolygons(g, [b.area], scratch);
      let bigCells = 0;
      for (let j = bj0; j <= bj1; j++) for (let i = bi0; i <= bi1; i++) {
        const s0 = j * g.cols + i;
        if (scratch[s0] !== 1 || gentle[s0] === 0 || lotCells[s0] === 1) continue;
        const comp = [s0];
        scratch[s0] = 2;
        for (let q = 0; q < comp.length; q++) {
          const x = comp[q]!, ci = x % g.cols, cj = (x - ci) / g.cols;
          for (const [dx, dy] of NB4) {
            const a = ci + dx, c = cj + dy;
            if (a < 0 || c < 0 || a >= g.cols || c >= g.rows) continue;
            const n = c * g.cols + a;
            if (scratch[n] === 1 && gentle[n] === 1 && lotCells[n] === 0) { scratch[n] = 2; comp.push(n); }
          }
        }
        if (comp.length > bigCells) bigCells = comp.length;
      }
      for (let j = bj0; j <= bj1; j++) for (let i = bi0; i <= bi1; i++) scratch[j * g.cols + i] = 0;
      if (bigCells * cell * cell < 0.75 * INFILL_MIN_M2) continue;
      const near = holeBoxes.filter((o) => o.bb[0] <= bb[2] && o.bb[2] >= bb[0] && o.bb[1] <= bb[3] && o.bb[3] >= bb[1]).map((o) => o.h);
      // Lots + 8 m: per-lot dilation merged pairwise (one grow() over 1 300 lots took 17 s on haussmann-city s2).
      // A dropped merge (self-touching piece with holes) would leave lots out of the cut: then the fine grow().
      const bl = lotsOf.get(b.id) ?? [], d0 = booleanStats.dropped;
      let grownLots = treeUnion(dilateEach(bl, INFILL_LOT_BUFFER_M));
      if (booleanStats.dropped !== d0) grownLots = grow(bl, INFILL_LOT_BUFFER_M);
      const cut = [...grownLots, ...near];
      let interior: Polygon[];
      try { interior = cut.length > 0 ? difference([b.area], cut) : [b.area]; } catch { continue; }

      for (const piece of interior) {
        if (polygonArea(piece) < INFILL_MIN_M2) continue;
        const pb = boxOf(piece);
        const i0 = Math.max(0, Math.floor((pb[0] - g.ox) / cell) - 1), j0 = Math.max(0, Math.floor((pb[1] - g.oy) / cell) - 1);
        const i1 = Math.min(g.cols - 1, Math.ceil((pb[2] - g.ox) / cell) + 1), j1 = Math.min(g.rows - 1, Math.ceil((pb[3] - g.oy) / cell) + 1);
        fillPolygons(g, [piece], scratch);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const s = j * g.cols + i;
          if (scratch[s] === 0 || seen[s] === 1 || gentle[s] === 0) continue;
          const comp = [s];
          seen[s] = 1;
          for (let q = 0; q < comp.length; q++) {
            const x = comp[q]!, ci = x % g.cols, cj = (x - ci) / g.cols;
            for (const [dx, dy] of NB4) {
              const a = ci + dx, c = cj + dy;
              if (a < 0 || c < 0 || a >= g.cols || c >= g.rows) continue;
              const n = c * g.cols + a;
              if (scratch[n] === 1 && seen[n] === 0 && gentle[n] === 1) { seen[n] = 1; comp.push(n); }
            }
          }
          if (comp.length * cell * cell < INFILL_MIN_M2) continue;
          const grown = new Uint8Array(N);
          for (const x of comp) {
            const ci = x % g.cols, cj = (x - ci) / g.cols;
            for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = ci + di, c = cj + dj; if (a >= 0 && c >= 0 && a < g.cols && c < g.rows) grown[c * g.cols + a] = 1; }
          }
          let polys: Polygon[] = [];
          try { polys = intersection(maskPolygons(g, grown), [piece]).filter((p) => polygonArea(p) >= 1); } catch { polys = []; }
          // Baroque: an interior that is not wholly on the Neustadt's side stays as it is (§6.10, Step 21).
          if (side !== undefined && comp.some((x) => onSide[x] === 0)) continue;
          if (totalArea(polys) >= INFILL_MIN_M2) infillGroups.push({ block: b.id, cells: comp, polys });
        }
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) scratch[j * g.cols + i] = 0;
      }
    }
  }

  const dRing = distanceField(g, opts.ring.lines);
  const lineMask = new Uint8Array(N);
  for (let x = 0; x < N; x++) if (dRing[x] === 0) lineMask[x] = 1;
  // The pull comes from the avenues proper: approach routes beyond the ring and O (§6.3), not their old-town stretches.
  const outside = new Uint8Array(N);
  for (let x = 0; x < N; x++) if (encMask[x] === 0 && oldMask[x] === 0) outside[x] = 1;
  const dAve = opts.avenues !== undefined && opts.avenues.length > 0 ? distanceField(g, opts.avenues, outside) : null;
  const order: number[] = [];
  const cost = new Float64Array(N);
  for (let x = 0; x < N; x++) {
    if (dRing[x] === Infinity) continue;
    cost[x] = growthCost(dRing[x]!, dAve === null ? Infinity : dAve[x]!, slope[x]!);
    if (allowed[x] === 1) order.push(x);
  }
  order.sort((a, b) => cost[a]! - cost[b]! || a - b);

  const closeCells = Math.round(AREA_CLOSE_M / cell), minCells = Math.ceil(AREA_MIN_COMPONENT_M2 / (cell * cell));
  const cuts = [...holes, ...opts.ring.enclosed, ...old];
  // Cell centres decide the raster; the exact shapes are cut out of the polygons, so the area is
  // measured after the cut and k is re-calibrated against it. Cells inside the ring (hole fill) are
  // clipped to the ring's enclosed area instead, and reach the ring line through its cells.
  const run = (k: number): { polys: Polygon[]; area: number; fill: Uint8Array; groups: number[]; dropped: number } => {
    const sel = new Uint8Array(N);
    let b0 = g.cols, b1 = g.rows, b2 = 0, b3 = 0;
    for (let q = 0; q < Math.min(k, order.length); q++) {
      const x = order[q]!;
      sel[x] = 1;
      const i = x % g.cols, j = (x - i) / g.cols;
      if (i < b0) b0 = i; if (j < b1) b1 = j; if (i > b2) b2 = i; if (j > b3) b3 = j;
    }
    const mask = smooth(g, sel, allowed, [b0, b1, b2, b3], closeCells, minCells);
    // Infill (§6.2 step 4): a candidate inside the ring line or touching E (or the ring line) joins E; joined
    // candidates bound holes like E does, and a candidate touching a filled hole joins too.
    const near = (cells: readonly number[], a: Uint8Array, b?: Uint8Array): boolean => cells.some((x) => {
      const i = x % g.cols, j = (x - i) / g.cols;
      if (a[x] === 1 || b?.[x] === 1) return true;
      for (const [dx, dy] of NB4) { const u = i + dx, v = j + dy; if (u >= 0 && v >= 0 && u < g.cols && v < g.rows && (a[v * g.cols + u] === 1 || b?.[v * g.cols + u] === 1)) return true; }
      return false;
    });
    const groups: number[] = [];
    infillGroups.forEach((gr, q) => { if (gr.cells.some((x) => encMask[x] === 1) || near(gr.cells, mask, lineMask)) groups.push(q); });
    let selH = mask;
    if (groups.length > 0) { selH = Uint8Array.from(mask); for (const q of groups) for (const x of infillGroups[q]!.cells) selH[x] = 1; }
    const fill = enclosedHoles(g, selH, oldMask, lineMask, waterMask, encMask, fillable, minCells);
    if (groups.length < infillGroups.length) infillGroups.forEach((gr, q) => { if (!groups.includes(q) && near(gr.cells, fill)) groups.push(q); });
    groups.sort((a, b) => a - b);
    const outer = new Uint8Array(N), inner = new Uint8Array(N);
    let anyInner = false;
    for (let x = 0; x < N; x++) {
      if (mask[x] === 0 && fill[x] === 0) continue;
      if (encMask[x] === 1) { inner[x] = 1; anyInner = true; } else outer[x] = 1;
    }
    if (anyInner) {
      for (let x = 0; x < N; x++) {
        if (lineMask[x] === 0 || inner[x] === 1) continue;
        const i = x % g.cols, j = (x - i) / g.cols;
        for (const [dx, dy] of NB4) { const a = i + dx, b = j + dy; if (a >= 0 && b >= 0 && a < g.cols && b < g.rows && inner[b * g.cols + a] === 1 && lineMask[b * g.cols + a] === 0) { inner[x] = 2; break; } }
      }
      for (let x = 0; x < N; x++) if (inner[x] === 2) inner[x] = 1;
    }
    let polys = maskPolygons(g, outer);
    if (polys.length > 0) polys = differenceKeepingHoles(polys, cuts);
    if (anyInner) {
      let ip = maskPolygons(g, inner);
      if (ip.length > 0) ip = intersection(ip, opts.ring.enclosed);
      if (ip.length > 0) ip = differenceKeepingHoles(ip, [...holes, ...old]);
      polys = [...polys, ...ip];
    }
    // Infill pieces lie inside kept blocks, where E (cut from cells) may already reach: only what E lacks is added.
    for (const q of groups) {
      for (const gp of infillGroups[q]!.polys) {
        const [x0, y0, x1, y1] = bboxOf(gp);
        const over = polys.filter((p) => { const [a, b, c, d] = bboxOf(p); return a <= x1 && c >= x0 && b <= y1 && d >= y0; });
        let add: Polygon[] = [gp];
        // E near the piece grown by 0.25 m: differenceKeepingHoles pulls touching holes in by 0.2 m, which would
        // leave the added piece overlapping E (two planned blocks overlapping on ring-city s0). The grown E is
        // passed as E plus capsules along its rings, not as one grow() result: a quantized grow() of an E piece
        // whose hole holds the infill piece came out with its hole edge 0.2 m past E's (haussmann-city s5, 0.8 m²
        // overlap of two planned blocks, Step 19e).
        const box: Vec[] = [[x0 - 1, y0 - 1], [x1 + 1, y0 - 1], [x1 + 1, y1 + 1], [x0 - 1, y1 + 1]];
        if (over.length > 0) {
          try {
            // One piece at a time: E's pieces may touch (pulled-in holes), and a multi-polygon operand whose members
            // overlap gave an invalid result piece that was dropped, so nothing was cut (planned-city s17, Step 19h).
            const near = over.flatMap((p) => intersection([p], { outer: box }));
            const band = near.flatMap((p) => [p.outer, ...(p.holes ?? [])].flatMap((ring) => capsules([...ring, ring[0]!], 0.25, 0.05)));
            add = near.length > 0 ? differenceKeepingHoles([gp], near, band) : [gp];
          } catch { add = []; }
        }
        polys.push(...add.filter((p) => polygonArea(p) >= 1));
      }
    }
    const dj = disjointPieces(polys.filter((p) => polygonArea(p) >= 1));
    polys = dj.polys.filter((p) => polygonArea(p) >= 1);
    return { polys, area: totalArea(polys), fill, groups, dropped: dj.dropped };
  };

  // Bracketing search on the cell count k, converging on A_t.
  let lo = 0, hi = order.length, k = Math.min(order.length, Math.round(opts.targetAreaM2 / (cell * cell)));
  let best: { polys: Polygon[]; err: number; fill: Uint8Array; groups: number[]; dropped: number } | null = null;
  let attempts = 0;
  while (attempts < AREA_MAX_ATTEMPTS) {
    opts.signal?.throwIfAborted();
    attempts++;
    const r = run(k);
    const err = Math.abs(r.area - opts.targetAreaM2) / opts.targetAreaM2;
    if (best === null || err < best.err) best = { polys: r.polys, err, fill: r.fill, groups: r.groups, dropped: r.dropped };
    if (err <= AREA_TOLERANCE || hi - lo <= 1) break;
    if (r.area < opts.targetAreaM2) lo = k; else hi = k;
    const guess = Math.round(k * (opts.targetAreaM2 / Math.max(r.area, cell * cell)));
    k = guess > lo && guess < hi ? guess : Math.floor((lo + hi) / 2);
  }
  const extension = best!.polys;
  const fill = Uint8Array.from(best!.fill);
  const infill: { block: string; pieces: Polygon[] }[] = [];
  for (const q of best!.groups) {
    const gr = infillGroups[q]!;
    for (const x of gr.cells) fill[x] = 1;
    const last = infill[infill.length - 1];
    if (last !== undefined && last.block === gr.block) last.pieces.push(...gr.polys); else infill.push({ block: gr.block, pieces: [...gr.polys] });
  }
  /** Growth score of the cell holding `p` (0 for filled holes and infill: they go last when blocks are pruned). */
  const costAt = (p: Vec): number => {
    const i = Math.floor((p[0] - g.ox) / cell), j = Math.floor((p[1] - g.oy) / cell);
    if (i < 0 || j < 0 || i >= g.cols || j >= g.rows) return Infinity;
    const x = j * g.cols + i;
    return fill[x] === 1 ? 0 : cost[x]!;
  };
  return { extension, old, areaM2: totalArea(extension), targetAreaM2: opts.targetAreaM2, attempts, holes, costAt, infill, infillKeptLandmark, overlapDropped: best!.dropped };
}

/**
 * E's pieces made pairwise disjoint (Step 19h): each piece minus the earlier pieces it overlaps by more than
 * OVERLAP_EPS_M2. Pieces overlap where differenceKeepingHoles pulled a hole in by 0.2 m round a piece inside that
 * hole, or where an infill piece's cut failed; overlapping pieces give overlapping planned blocks (INV-L2) and lots
 * (INV-L1). The earlier pieces are subtracted clipped to the piece's box plus capsules of OVERLAP_CLEAR_M along
 * their rings (a plain difference re-quantized to 0.1 m left 0.6 m² of a 0.2 m pull-in on planned-city s17). A
 * piece left overlapping by more than OVERLAP_KEEP_M2 in all is dropped and counted (the caller logs WARN).
 */
function disjointPieces(ps: readonly Polygon[]): { polys: Polygon[]; dropped: number } {
  const out: { p: Polygon; bb: [number, number, number, number] }[] = [];
  let dropped = 0;
  const hits = (bb: [number, number, number, number]): Polygon[] =>
    out.filter((o) => o.bb[0] <= bb[2] && o.bb[2] >= bb[0] && o.bb[1] <= bb[3] && o.bb[3] >= bb[1]).map((o) => o.p);
  const overlap = (p: Polygon, bb: [number, number, number, number]): number => hits(bb).reduce((t, o) => t + intersectionArea(p, o), 0);
  for (const p of ps) {
    const bb = bboxOf(p);
    const ov = hits(bb).filter((o) => intersectionArea(p, o) > OVERLAP_EPS_M2);
    if (ov.length === 0) { out.push({ p, bb }); continue; }
    const box: Vec[] = [[bb[0] - 1, bb[1] - 1], [bb[2] + 1, bb[1] - 1], [bb[2] + 1, bb[3] + 1], [bb[0] - 1, bb[3] + 1]];
    let parts: Polygon[];
    try {
      const near = ov.flatMap((o) => intersection([o], { outer: box }));
      const band = near.flatMap((q) => [q.outer, ...(q.holes ?? [])].flatMap((ring) => capsules([...ring, ring[0]!], OVERLAP_CLEAR_M, 0.05)));
      parts = differenceKeepingHoles([p], ...near.map((q) => [q]), band);
    } catch { dropped++; continue; }
    for (const q of parts) {
      const qb = bboxOf(q);
      if (overlap(q, qb) <= OVERLAP_KEEP_M2) out.push({ p: q, bb: qb });
      else if (polygonArea(q) >= 1) dropped++;
    }
  }
  return { polys: out.map((o) => o.p), dropped };
}
/** Overlap of two pieces of E taken as real, m². */
const OVERLAP_EPS_M2 = 0.05;
/** Clearance kept from an earlier piece of E when cutting an overlap away, m. */
const OVERLAP_CLEAR_M = 0.25;
/** Overlap a cut piece may keep (its blocks then overlap by less than INV-L2's 0.5 m² tolerance), m². */
const OVERLAP_KEEP_M2 = 0.2;

/**
 * Growth score of a cell (§6.2 step 3): distance to the ring, stretched by up to (1 + AREA_AVENUE_WEIGHT)
 * away from the approach avenues (full stretch from AREA_AVENUE_REACH_M on), plus slope. The stretch is
 * a factor, not an added term: an added avenue distance left the sectors without an avenue empty
 * (ring-city s0), while a factor keeps a belt everywhere, about 1 / (1 + weight) as deep as the wedges.
 */
function growthCost(dRing: number, dAve: number, slope: number): number {
  // No avenue at all (Infinity): no pull, a uniform belt.
  const stretch = dAve === Infinity ? 1 : 1 + (AREA_AVENUE_WEIGHT * Math.min(dAve, AREA_AVENUE_REACH_M)) / AREA_AVENUE_REACH_M;
  return dRing * stretch + AREA_SLOPE_COST_M * slope;
}
