// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Town outline (M2 §8.1, Amendment 19): for a walled town the area inside the town wall (closed by a chord
// where the wall is open at water); for an unwalled town the morphological closing of the union of the core
// lots (offset +OUTLINE_CLOSE_M, then −OUTLINE_CLOSE_M). Suburb, shanty and farm lots are outside it. Both
// are minus water. Raster helpers (distance transform, scanline fill) live here too. Used by INV-T1 (invariants/holes.ts) and, from Step 26c, by the wall.
import type { Polygon, Vec } from "@burgwright/core/geom";
import type { ReadonlyModel } from "@burgwright/core";

/** Radius of the morphological closing of the core lots (m) [VERIFY, Step 26b table]. */
export const OUTLINE_CLOSE_M = 60;

/**
 * The non-demolished core lots of a layer. The model carries no zone tag, so the core is read from what the
 * generator wrote per zone (town.ts): core residential and commercial lots have density 0.8, suburb lots 0.5,
 * shanty lots 0.6 with `informal=1`; civic, market and religious lots count as core wherever they stand;
 * yards (gardens) and farmland do not. [Step 26b: a zone tag on lots would make this exact.]
 */
export function coreLotPolygons(m: ReadonlyModel, layerId: string, ignoreBy?: string): Polygon[] {
  const out: Polygon[] = [];
  for (const id of Object.keys(m.lots).sort()) {
    const l = m.lots[id]!;
    if (l.layer !== layerId || (l.demolishedBy !== undefined && l.demolishedBy !== ignoreBy) || l.use === "agricultural" || l.use === "yard" || l.tags?.informal === "1") continue;
    if (l.density >= 0.75 || l.use === "civic" || l.use === "open" || l.use === "religious") out.push(l.area as Polygon);
  }
  return out;
}

/**
 * Morphological closing of a raster mask by r metres (dilate, then erode), both by exact distance transforms.
 * The polygon route (union of ~2600 overlapping 60 m capsules) does not finish in the clipper; the raster closing
 * is deterministic and takes milliseconds. The grid must extend at least r beyond the mask.
 */
export function closeMask(mask: Uint8Array, g: Grid, r: number): Uint8Array {
  const N = g.nx * g.ny;
  const f = new Float64Array(N);
  for (let k = 0; k < N; k++) f[k] = mask[k] === 1 ? 0 : INF;
  edt2(f, g.nx, g.ny);
  const rc2 = (r / g.s) * (r / g.s);
  for (let k = 0; k < N; k++) f[k] = f[k]! <= rc2 ? INF : 0; // grown cells are the erosion's foreground
  edt2(f, g.nx, g.ny);
  const out = new Uint8Array(N);
  for (let k = 0; k < N; k++) out[k] = f[k]! > rc2 ? 1 : 0;
  return out;
}

/**
 * The area inside the town wall of a layer: a closed ring, or the open wall paths chained (nearest end first,
 * water gaps closed by chords) into one ring; null if the layer has no town wall.
 */
export function wallInterior(m: ReadonlyModel, layerId: string, ignoreBy?: string): Polygon | null {
  const ws: { id: string; path: readonly (readonly [number, number])[]; closed: boolean }[] = [];
  for (const id of Object.keys(m.walls).sort()) {
    const w = m.walls[id]!;
    if (w.layer !== layerId || (w.demolishedBy !== undefined && w.demolishedBy !== ignoreBy) || w.tags?.role !== "town") continue;
    ws.push({ id, path: w.path, closed: w.closed });
  }
  return chainWalls(ws);
}

/** The ring of town walls given as paths, in id order: the first closed wall, else the open paths chained (see wallInterior). */
export function chainWalls(ws: readonly { id: string; path: readonly (readonly [number, number])[]; closed: boolean }[]): Polygon | null {
  const paths: Vec[][] = [];
  for (const w of [...ws].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    if (w.path.length < 2) continue;
    if (w.closed && w.path.length >= 3) return { outer: w.path.map((v): Vec => [v[0], v[1]]) };
    paths.push(w.path.map((v): Vec => [v[0], v[1]]));
  }
  if (paths.length === 0) return null;
  const len = (p: Vec[]): number => p.reduce((t, v, i) => (i === 0 ? 0 : t + hyp(v[0] - p[i - 1]![0], v[1] - p[i - 1]![1])), 0);
  paths.sort((a, b) => len(b) - len(a));
  const ring: Vec[] = [...paths.shift()!];
  while (paths.length > 0) {
    const end = ring[ring.length - 1]!;
    let bi = 0, bRev = false, bd = Infinity;
    paths.forEach((p, i) => {
      const d0 = hyp(p[0]![0] - end[0], p[0]![1] - end[1]), d1 = hyp(p[p.length - 1]![0] - end[0], p[p.length - 1]![1] - end[1]);
      if (d0 < bd) { bd = d0; bi = i; bRev = false; }
      if (d1 < bd) { bd = d1; bi = i; bRev = true; }
    });
    const p = paths.splice(bi, 1)[0]!;
    ring.push(...(bRev ? [...p].reverse() : p));
  }
  return ring.length >= 3 ? { outer: ring } : null;
}

/**
 * The town outline of a layer (§8.1) as a raster mask on grid step `step`, minus water: the inside of the town wall,
 * else the closing of the core lots by OUTLINE_CLOSE_M. (A polygon form of the unwalled outline is left to Step 26c,
 * which needs it for the wall: trace this mask.)
 */
export function townOutlineMask(m: ReadonlyModel, layerId: string, step: number, ignoreBy?: string): { mask: Uint8Array; g: Grid; walled: boolean; area: number } | null {
  const wall = wallInterior(m, layerId, ignoreBy);
  const polys: Polygon[] = wall !== null ? [wall] : coreLotPolygons(m, layerId, ignoreBy);
  const waters: Polygon[] = [];
  for (const id of Object.keys(m.water).sort()) waters.push(...(m.water[id]!.area as Polygon[]));
  return outlineMaskOf(polys, wall !== null, waters, step);
}

/** The raster outline of `polys` (the wall interior, or the core lots closed by OUTLINE_CLOSE_M) minus `waters`; shared by the model and by generation (Step 31a2). */
export function outlineMaskOf(polys: readonly Polygon[], walled: boolean, waters: readonly Polygon[], step: number): { mask: Uint8Array; g: Grid; walled: boolean; area: number } | null {
  if (polys.length === 0) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (const v of p.outer) { x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); }
  const pad = (walled ? 0 : OUTLINE_CLOSE_M) + 3 * step;
  const g: Grid = { x0: x0 - pad, y0: y0 - pad, nx: Math.ceil((x1 - x0 + 2 * pad) / step), ny: Math.ceil((y1 - y0 + 2 * pad) / step), s: step };
  let mask: Uint8Array = new Uint8Array(g.nx * g.ny);
  fillPolys(mask, g, polys);
  if (!walled) mask = closeMask(mask, g, OUTLINE_CLOSE_M);
  const water = new Uint8Array(mask.length);
  fillPolys(water, g, waters);
  let n = 0;
  for (let k = 0; k < mask.length; k++) { if (water[k] === 1) mask[k] = 0; n += mask[k]!; }
  return { mask, g, walled, area: n * step * step };
}

/** Signed depth inside a raster outline, m (positive inside, negative outside), by exact distance transforms. */
export function maskDepthFn(o: { mask: Uint8Array; g: Grid }): (p: Vec) => number {
  const { mask, g } = o;
  const N = g.nx * g.ny;
  const fin = new Float64Array(N), fout = new Float64Array(N);
  for (let k = 0; k < N; k++) { fin[k] = mask[k] === 1 ? INF : 0; fout[k] = mask[k] === 1 ? 0 : INF; }
  edt2(fin, g.nx, g.ny); edt2(fout, g.nx, g.ny);
  return (p) => {
    const ix = Math.floor((p[0] - g.x0) / g.s), iy = Math.floor((p[1] - g.y0) / g.s);
    if (ix < 0 || iy < 0 || ix >= g.nx || iy >= g.ny) return -1;
    const k = iy * g.nx + ix;
    return mask[k] === 1 ? Math.sqrt(fin[k]!) * g.s : -Math.sqrt(fout[k]!) * g.s;
  };
}

export interface Grid { x0: number; y0: number; nx: number; ny: number; s: number }
export const INF = 1e20;

/** Exact squared Euclidean distance transform (Felzenszwalb–Huttenlocher), in place: f = 0 at sources, INF elsewhere. */
export function edt2(f: Float64Array, nx: number, ny: number): void {
  const n = Math.max(nx, ny);
  const d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const pass = (len: number, get: (i: number) => number, set: (i: number, x: number) => void): void => {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) {
      let sx = ((get(q) + q * q) - (get(v[k]!) + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!);
      while (k > 0 && sx <= z[k]!) { k--; sx = ((get(q) + q * q) - (get(v[k]!) + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!); }
      k++; v[k] = q; z[k] = sx; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) {
      while (z[k + 1]! < q) k++;
      const p = v[k]!;
      d[q] = (q - p) * (q - p) + get(p);
    }
    for (let q = 0; q < len; q++) set(q, d[q]!);
  };
  for (let x = 0; x < nx; x++) pass(ny, (i) => f[i * nx + x]!, (i, val) => { f[i * nx + x] = val; });
  for (let y = 0; y < ny; y++) pass(nx, (i) => f[y * nx + i]!, (i, val) => { f[y * nx + i] = val; });
}

/** Even-odd scanline fill of polygons' rings into mask (cell centres), value 1. */
export function fillPolys(mask: Uint8Array, g: Grid, polys: readonly Polygon[]): void {
  const rows: number[][] = Array.from({ length: g.ny }, () => []);
  for (const p of polys) {
    for (const r of [p.outer, ...(p.holes ?? [])]) {
      for (let i = 0; i < r.length; i++) {
        const a = r[i]!, b = r[(i + 1) % r.length]!;
        if (a[1] === b[1]) continue;
        const lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]);
        const j0 = Math.max(0, Math.ceil((lo - g.y0) / g.s - 0.5)), j1 = Math.min(g.ny - 1, Math.ceil((hi - g.y0) / g.s - 0.5) - 1);
        for (let j = j0; j <= j1; j++) {
          const y = g.y0 + (j + 0.5) * g.s;
          rows[j]!.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      }
    }
  }
  // One row at a time per polygon set would double-fill under XOR, so the set is filled per call: even-odd over all given polygons (disjoint, or hole-nested).
  for (let j = 0; j < g.ny; j++) {
    const xs = rows[j]!.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, Math.ceil((xs[k]! - g.x0) / g.s - 0.5)), i1 = Math.min(g.nx - 1, Math.ceil((xs[k + 1]! - g.x0) / g.s - 0.5) - 1);
      for (let i = i0; i <= i1; i++) mask[j * g.nx + i] = 1;
    }
  }
}


const hyp = (a: number, b: number): number => Math.sqrt(a * a + b * b);
