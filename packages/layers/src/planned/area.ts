// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Extension area (M3a §6.2 steps 1–3): the old built area O, a ring line, and the area E grown
// outward from the ring over a 20 m raster until it reaches the target A_t. Pure geometry over a
// lower-layer model; no demolition and no streets here.
import type { Settlement } from "@burgwright/core";
import { polygonArea } from "@burgwright/core/geom";
import type { Polygon, Polyline, Vec } from "@burgwright/core/geom";
import { difference, totalArea, union } from "../geom2/boolean.ts";
import { capsules, grow, shrink } from "../geom2/buffer.ts";
import { gridOf, sampleHeights } from "../water/terrain.ts";
import {
  AREA_AVENUE_WEIGHT, AREA_CELL_M, AREA_CLOSE_M, AREA_FRAME_MARGIN_M, AREA_MAX_ATTEMPTS, AREA_MIN_COMPONENT_M2, AREA_SLOPE_COST_M, AREA_SLOPE_MAX,
  AREA_TOLERANCE, AREA_WATER_CLEARANCE_M, LANDMARK_HOLE_M, OLD_AREA_EXCLUDED_USES, OLD_AREA_GROW_M, OLD_AREA_SHRINK_M, PROVISIONAL_RING_OFFSET_M,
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
}

/** Landmark lot ids of a model (lots a landmark stands on). */
function landmarkLotIds(m: Settlement): Set<string> {
  const s = new Set<string>();
  for (const l of Object.values(m.landmarks)) if (l.lot !== null && m.lots[l.lot] !== undefined) s.add(l.lot);
  return s;
}

/** Pairwise (balanced) union: far cheaper than one n-ary union of thousands of touching lots. */
function treeUnion(groups: readonly Polygon[][]): Polygon[] {
  let level: Polygon[][] = [...groups];
  while (level.length > 1) {
    const next: Polygon[][] = [];
    for (let i = 0; i < level.length; i += 2) next.push(i + 1 < level.length ? union(level[i]!, level[i + 1]!) : level[i]!);
    level = next;
  }
  return level[0] ?? [];
}

/**
 * O (§6.2 step 1): union of non-demolished core lots (every lot not in a suburb, shanty or farmstead
 * district) and landmark lots, closed by +8/−4 m. ASSUMPTION: "core" = any district use outside
 * OLD_AREA_EXCLUDED_USES, so market, castle, religious and waterfront lots count with the core.
 */
export function oldBuiltArea(m: Settlement): Polygon[] {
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
  const grown = treeUnion(polys.map((p): Polygon[] => union(p, ...[p.outer, ...(p.holes ?? [])].flatMap((ring) => capsules([...ring, ring[0]!], OLD_AREA_GROW_M, 0.5)))));
  return grown.flatMap((p) => shrinkO(p, OLD_AREA_SHRINK_M));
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

/** shrink(p, r), with the band unioned in chunks and pairwise first when p is large. */
function shrinkO(p0: Polygon, r: number): Polygon[] {
  const p: Polygon = { outer: cleanRing(p0.outer), ...(p0.holes !== undefined ? { holes: p0.holes.map(cleanRing) } : {}) };
  const rings = [p.outer, ...(p.holes ?? [])];
  if (rings.reduce((s, ring) => s + ring.length, 0) <= SHRINK_DIRECT_MAX_VERTS) return shrink(p, r);
  const caps: Polygon[] = [];
  for (const ring of rings) caps.push(...capsules([...ring, ring[0]!], r, 0.05));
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
  const enclosed = grow(old, offsetM).map((p): Polygon => ({ outer: p.outer }));
  const lines = enclosed.map((p) => [...p.outer, p.outer[0]!] as Polyline);
  return { lines, enclosed };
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

/** Chamfer distance (m) from the cells touched by the polylines. Infinity where there are no sources. */
function distanceField(g: Grid, lines: readonly Polyline[]): Float64Array {
  const d = new Float64Array(g.cols * g.rows).fill(Infinity);
  for (const pl of lines) {
    for (let k = 0; k + 1 < pl.length; k++) {
      const a = pl[k]!, b = pl[k + 1]!;
      const n = Math.max(1, Math.ceil(Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) / (g.cell / 2)));
      for (let t = 0; t <= n; t++) {
        const i = Math.floor((a[0] + ((b[0] - a[0]) * t) / n - g.ox) / g.cell), j = Math.floor((a[1] + ((b[1] - a[1]) * t) / n - g.oy) / g.cell);
        if (i >= 0 && j >= 0 && i < g.cols && j < g.rows) d[j * g.cols + i] = 0;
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

/** The mask as polygons: row runs merged vertically, then unioned. */
function maskPolygons(g: Grid, mask: Uint8Array): Polygon[] {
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

/**
 * Grow E (§6.2 step 3): cells outside the ring scored by distance to the ring line, distance to an
 * approach avenue (weight 0.5) and slope; slope above 10%, water (+3 m), the 100 m frame margin and
 * landmark lots (+5 m) are excluded. Cells are taken in score order (ties by cell index) until the
 * result, after closing (40 m) and dropping components under 2 ha, reaches A_t (re-grown up to
 * AREA_MAX_ATTEMPTS times; the closest result wins). Both banks of a river are allowed.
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

  // Allowed cells: outside the ring, O, water, holes, steep land and the frame margin.
  const blocked = new Uint8Array(N);
  // One polygon at a time: the fill is even-odd, so overlapping inputs would cancel.
  for (const p of [...opts.ring.enclosed, ...old, ...holes]) fillPolygons(g, [p], blocked);
  const allowed = new Uint8Array(N);
  const slope = new Float64Array(N);
  const mi = Math.ceil(AREA_FRAME_MARGIN_M / cell);
  // slopeAt with the heights copied out of the read-only view once (same arithmetic, bit for bit).
  const t = m.terrain, tg = t === null ? null : gridOf(t), th = t === null ? null : Float64Array.from(t.heights);
  const slopeAt = (_t: unknown, p: readonly [number, number]): number => {
    const c = tg!.cellM;
    const gx = (sampleHeights(tg!, th!, [p[0] + c / 2, p[1]]) - sampleHeights(tg!, th!, [p[0] - c / 2, p[1]])) / c;
    const gy = (sampleHeights(tg!, th!, [p[0], p[1] + c / 2]) - sampleHeights(tg!, th!, [p[0], p[1] - c / 2])) / c;
    return Math.sqrt(gx * gx + gy * gy);
  };
  for (let j = mi; j < g.rows - mi; j++) for (let i = mi; i < g.cols - mi; i++) {
    const x = j * g.cols + i;
    if (blocked[x] === 1) continue;
    const s = m.terrain === null ? 0 : slopeAt(m.terrain, [g.ox + (i + 0.5) * cell, g.oy + (j + 0.5) * cell]);
    slope[x] = s;
    if (s > AREA_SLOPE_MAX) continue;
    // The whole cell must be gentle, not only its centre: E is cut from cells, and any point of it may be built on.
    let gentle = true;
    if (m.terrain !== null) for (const [fx, fy] of SLOPE_PROBES) if (slopeAt(m.terrain, [g.ox + (i + 0.5 + fx) * cell, g.oy + (j + 0.5 + fy) * cell]) > AREA_SLOPE_MAX) { gentle = false; break; }
    if (gentle) allowed[x] = 1;
  }

  const dRing = distanceField(g, opts.ring.lines);
  const dAve = opts.avenues !== undefined && opts.avenues.length > 0 ? distanceField(g, opts.avenues) : null;
  const order: number[] = [];
  const cost = new Float64Array(N);
  for (let x = 0; x < N; x++) {
    if (allowed[x] === 0 || dRing[x] === Infinity) continue;
    cost[x] = dRing[x]! + (dAve !== null && dAve[x] !== Infinity ? AREA_AVENUE_WEIGHT * dAve[x]! : 0) + AREA_SLOPE_COST_M * slope[x]!;
    order.push(x);
  }
  order.sort((a, b) => cost[a]! - cost[b]! || a - b);

  const closeCells = Math.round(AREA_CLOSE_M / cell), minCells = Math.ceil(AREA_MIN_COMPONENT_M2 / (cell * cell));
  const cuts = [...holes, ...opts.ring.enclosed, ...old];
  // Cell centres decide the raster; the exact shapes are cut out of the polygons, so the area is
  // measured after the cut and k is re-calibrated against it.
  const run = (k: number): { polys: Polygon[]; area: number } => {
    const sel = new Uint8Array(N);
    let b0 = g.cols, b1 = g.rows, b2 = 0, b3 = 0;
    for (let q = 0; q < Math.min(k, order.length); q++) {
      const x = order[q]!;
      sel[x] = 1;
      const i = x % g.cols, j = (x - i) / g.cols;
      if (i < b0) b0 = i; if (j < b1) b1 = j; if (i > b2) b2 = i; if (j > b3) b3 = j;
    }
    const mask = smooth(g, sel, allowed, [b0, b1, b2, b3], closeCells, minCells);
    let polys = maskPolygons(g, mask);
    if (polys.length > 0) polys = difference(polys, cuts);
    polys = polys.filter((p) => polygonArea(p) >= 1);
    return { polys, area: totalArea(polys) };
  };

  // Bracketing search on the cell count k, converging on A_t.
  let lo = 0, hi = order.length, k = Math.min(order.length, Math.round(opts.targetAreaM2 / (cell * cell)));
  let best: { polys: Polygon[]; err: number } | null = null;
  let attempts = 0;
  while (attempts < AREA_MAX_ATTEMPTS) {
    opts.signal?.throwIfAborted();
    attempts++;
    const r = run(k);
    const err = Math.abs(r.area - opts.targetAreaM2) / opts.targetAreaM2;
    if (best === null || err < best.err) best = { polys: r.polys, err };
    if (err <= AREA_TOLERANCE || hi - lo <= 1) break;
    if (r.area < opts.targetAreaM2) lo = k; else hi = k;
    const guess = Math.round(k * (opts.targetAreaM2 / Math.max(r.area, cell * cell)));
    k = guess > lo && guess < hi ? guess : Math.floor((lo + hi) / 2);
  }
  const extension = best!.polys;
  return { extension, old, areaM2: totalArea(extension), targetAreaM2: opts.targetAreaM2, attempts, holes };
}
