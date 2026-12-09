// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:chaikin; ref:rdp
// Growth, clean-up and main-street rules are original, promoted from spike M2/land-first.
//
// Land-first footprint (M2 §6.5.1 step 3, Amendment 20): the town's land grown from the plaza (and a forced
// citadel) on a raster by cheapest path, until its smoothed outline holds A_core. Water is crossable at
// WATER_COST but never footprint; slope > FOOTPRINT_MAX_SLOPE is excluded; holes are filled; per bank only the
// largest piece is kept and pieces under MIN_PIECE_SHARE of A_core are dropped and their area regrown. The
// outline is traced, simplified and Chaikin-smoothed, minus water: the town outline of §8.1 for an unwalled town.
import type { Rng } from "@burgwright/core";
import { polygonArea, pointInRing, ringSignedArea } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { difference } from "../../geom2/boolean.ts";
import { chaikinRing } from "../../geom2/chaikin.ts";
import { fbm2, saltFrom } from "../../geom2/noise.ts";
import { rdp } from "../../geom2/simplify.ts";
import { distPointSegment } from "@burgwright/core/geom";
import { closeMask, fillPolys } from "../outline.ts";
import type { Grid } from "../outline.ts";
import type { Site } from "../site.ts";
import {
  FOOTPRINT_AREA_TOL, FOOTPRINT_CELL_M, FOOTPRINT_CHAIKIN, FOOTPRINT_CLOSE_M, FOOTPRINT_MAX_SLOPE, FOOTPRINT_NOISE, FOOTPRINT_RDP_M,
  FOOTPRINT_ROUTE, FOOTPRINT_STEEP_COST, MIN_PIECE_SHARE, SUBURB_SHARE, WATER_COST,
} from "../../tuning.ts";
import type { SizePlan } from "../../size/model.ts";

export interface FootprintPiece {
  id: number;
  /** Dry-land component of the raster the piece lies on (pieces on different banks are separated by water). */
  bank: number;
  /** Holds a plaza or citadel cell: never dropped. */
  anchored: boolean;
  cells: number;
  areaM2: number;
  polygon: Polygon[];
}

export interface Footprint {
  /** The outline: every piece's smoothed polygon, minus water. */
  polygon: Polygon[];
  pieces: FootprintPiece[];
  areaM2: number;
  targetM2: number;
  grid: Grid;
  /** 1 = footprint cell (after closing, hole filling and piece clean-up). */
  mask: Uint8Array;
  /** Cell → piece id, -1 outside. */
  piece: Int32Array;
  wet: Uint8Array;
  /** Cell → bank id (dry-land component), -1 on water. */
  bank: Int32Array;
  /** Slope (rise/run) at each cell centre. */
  slope: Float64Array;
  /** Cells of the plaza polygon (seeds of the growth). */
  plazaCells: number[];
  /** Area-fitting passes run. */
  passes: number;
}

/** A_core (§6.5.1 step 3): the built-area estimate of the core's share of lots (1 − suburb share − shanty share). */
export function coreArea(plan: SizePlan): number {
  const shantyShare = plan.total > 0 ? plan.shanty / plan.total : 0;
  return plan.builtAreaM2 * (1 - SUBURB_SHARE - shantyShare);
}

/** Binary min-heap of (key, cell) with cell-index tie-breaking (deterministic). */
export class CellHeap {
  private k: number[] = [];
  private v: number[] = [];
  get size(): number { return this.v.length; }
  private less(i: number, j: number): boolean { return this.k[i]! < this.k[j]! || (this.k[i] === this.k[j] && this.v[i]! < this.v[j]!); }
  private swap(i: number, j: number): void {
    const tk = this.k[i]!, tv = this.v[i]!;
    this.k[i] = this.k[j]!; this.v[i] = this.v[j]!; this.k[j] = tk; this.v[j] = tv;
  }
  push(key: number, val: number): void {
    this.k.push(key); this.v.push(val);
    let i = this.v.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (!this.less(i, p)) break; this.swap(i, p); i = p; }
  }
  pop(): [number, number] {
    const rk = this.k[0]!, rv = this.v[0]!;
    const lk = this.k.pop()!, lv = this.v.pop()!;
    if (this.v.length > 0) {
      this.k[0] = lk; this.v[0] = lv;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < this.v.length && this.less(l, m)) m = l;
        if (r < this.v.length && this.less(r, m)) m = r;
        if (m === i) break;
        this.swap(i, m); i = m;
      }
    }
    return [rk, rv];
  }
}

/** 8-neighbour offsets and their step lengths in cells. */
export const NB8: readonly (readonly [number, number, number])[] = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
];

export const cellCentre = (g: Grid, k: number): Vec => [g.x0 + ((k % g.nx) + 0.5) * g.s, g.y0 + (Math.floor(k / g.nx) + 0.5) * g.s];
export function cellAt(g: Grid, p: Vec): number {
  const i = Math.floor((p[0] - g.x0) / g.s), j = Math.floor((p[1] - g.y0) / g.s);
  return i >= 0 && j >= 0 && i < g.nx && j < g.ny ? j * g.nx + i : -1;
}

/** 4-connected component labels of the cells where `on(k)`; label order follows the first cell index. */
function components(n: number, nx: number, ny: number, on: (k: number) => boolean): { lab: Int32Array; sizes: number[]; first: number[] } {
  const lab = new Int32Array(n).fill(-1);
  const sizes: number[] = [], first: number[] = [];
  const st: number[] = [];
  for (let k0 = 0; k0 < n; k0++) {
    if (lab[k0]! >= 0 || !on(k0)) continue;
    const c = sizes.length;
    let cnt = 0;
    lab[k0] = c; st.push(k0);
    while (st.length > 0) {
      const k = st.pop()!;
      cnt++;
      const i = k % nx, j = (k - i) / nx;
      const nbs = [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, j > 0 ? k - nx : -1, j < ny - 1 ? k + nx : -1];
      for (const q of nbs) if (q >= 0 && lab[q]! < 0 && on(q)) { lab[q] = c; st.push(q); }
    }
    sizes.push(cnt); first.push(k0);
  }
  return { lab, sizes, first };
}

/**
 * Boundary rings of a raster mask, inside on the left (outer rings CCW, holes CW). At a pinch vertex (two
 * cells touching at a corner) the walk turns left, so diagonal neighbours stay separate rings.
 */
export function traceMask(on: (i: number, j: number) => boolean, g: Grid): Vec[][] {
  const { nx, ny } = g;
  const W = nx + 1;
  const V = (i: number, j: number): number => j * W + i;
  const out = new Map<number, number[]>();
  const add = (a: number, b: number): void => { let l = out.get(a); if (l === undefined) out.set(a, (l = [])); l.push(b); };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    if (!on(i, j)) continue;
    if (j === 0 || !on(i, j - 1)) add(V(i, j), V(i + 1, j));
    if (i === nx - 1 || !on(i + 1, j)) add(V(i + 1, j), V(i + 1, j + 1));
    if (j === ny - 1 || !on(i, j + 1)) add(V(i + 1, j + 1), V(i, j + 1));
    if (i === 0 || !on(i - 1, j)) add(V(i, j + 1), V(i, j));
  }
  const dirOf = (a: number, b: number): [number, number] => [(b % W) - (a % W), Math.floor(b / W) - Math.floor(a / W)];
  const rings: Vec[][] = [];
  for (const start of [...out.keys()].sort((a, b) => a - b)) {
    while ((out.get(start)?.length ?? 0) > 0) {
      const ring: Vec[] = [];
      let prev = -1, cur = start;
      for (let guard = 0; guard < 4 * W * (ny + 1); guard++) {
        const l = out.get(cur);
        if (l === undefined || l.length === 0) break;
        let pick = 0;
        if (l.length > 1 && prev >= 0) {
          // Prefer the left turn (cross product of incoming and outgoing > 0).
          const din = dirOf(prev, cur);
          let best = -Infinity;
          for (let q = 0; q < l.length; q++) {
            const dout = dirOf(cur, l[q]!);
            const turn = din[0] * dout[1] - din[1] * dout[0];
            if (turn > best) { best = turn; pick = q; }
          }
        }
        const to = l.splice(pick, 1)[0]!;
        ring.push([g.x0 + (cur % W) * g.s, g.y0 + Math.floor(cur / W) * g.s]);
        prev = cur; cur = to;
        if (cur === start) break;
      }
      if (ring.length >= 4) rings.push(ring);
    }
  }
  return rings;
}

/** Rings → polygons: outer rings (positive area) with the holes inside them, each ring simplified and smoothed. */
function ringsToPolygons(rings: Vec[][]): Polygon[] {
  const sm = rings.map((r) => {
    const s = rdp([...r, r[0]!], FOOTPRINT_RDP_M).slice(0, -1);
    return s.length >= 3 ? chaikinRing(s, FOOTPRINT_CHAIKIN) : s;
  }).filter((r) => r.length >= 3);
  const outers = sm.filter((r) => ringSignedArea(r) > 0);
  const holes = sm.filter((r) => ringSignedArea(r) < 0);
  return outers.map((o) => {
    const hs = holes.filter((h) => pointInRing(h[0]!, o));
    return hs.length > 0 ? { outer: o, holes: hs } : { outer: o };
  });
}

export interface FootprintOptions {
  /** Approach routes (polylines); growth is cheaper within FOOTPRINT_ROUTE.routeM of them. */
  approaches?: readonly (readonly Vec[])[];
}

/**
 * Grow the footprint (§6.5.1 step 3). `plaza` seeds the growth; `citadel` (FR-34), if any, is forced in and seeds
 * it too. `rng` is the stream [seed, layer, "footprint"]. The polygon area is fitted to `areaM2` (A_core).
 */
export function footprint(site: Site, plaza: Polygon, citadel: Polygon | null, areaM2: number, rng: Rng, opts: FootprintOptions = {}): Footprint {
  const s = FOOTPRINT_CELL_M;
  const fr = site.frame;
  const c: Vec = [plaza.outer.reduce((t, p) => t + p[0], 0) / plaza.outer.length, plaza.outer.reduce((t, p) => t + p[1], 0) / plaza.outer.length];
  const rCore = Math.sqrt(areaM2 / Math.PI);
  let H = Math.max(500, 2.2 * rCore + 200);
  if (citadel !== null) for (const p of citadel.outer) H = Math.max(H, Math.abs(p[0] - c[0]) + 100, Math.abs(p[1] - c[1]) + 100);
  const x0 = Math.max(fr.minX, c[0] - H), y0 = Math.max(fr.minY, c[1] - H);
  const g: Grid = { x0, y0, nx: Math.ceil((Math.min(fr.maxX, c[0] + H) - x0) / s), ny: Math.ceil((Math.min(fr.maxY, c[1] + H) - y0) / s), s };
  const N = g.nx * g.ny;
  const waterPolys = site.water.pieces.map((w) => w.poly);
  const wet = new Uint8Array(N);
  if (waterPolys.length > 0) fillPolys(wet, g, waterPolys);
  const slope = new Float64Array(N);
  const steep = new Uint8Array(N);
  for (let k = 0; k < N; k++) { slope[k] = site.slope(cellCentre(g, k)); if (slope[k]! > FOOTPRINT_MAX_SLOPE) steep[k] = 1; }
  // Cells near an approach route.
  const road = new Uint8Array(N);
  const rr = FOOTPRINT_ROUTE.routeM;
  for (const route of opts.approaches ?? []) for (let q = 1; q < route.length; q++) {
    const a = route[q - 1]!, b = route[q]!;
    const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - rr - g.x0) / s)), i1 = Math.min(g.nx - 1, Math.floor((Math.max(a[0], b[0]) + rr - g.x0) / s));
    const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - rr - g.y0) / s)), j1 = Math.min(g.ny - 1, Math.floor((Math.max(a[1], b[1]) + rr - g.y0) / s));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * g.nx + i;
      if (road[k] === 0 && distPointSegment(cellCentre(g, k), a, b) <= rr) road[k] = 1;
    }
  }
  const salt = saltFrom(rng);
  const cost = new Float64Array(N);
  for (let k = 0; k < N; k++) {
    const p = cellCentre(g, k);
    const n = 0.5 + 0.5 * fbm2(salt, p[0] / FOOTPRINT_NOISE.scaleM, p[1] / FOOTPRINT_NOISE.scaleM, FOOTPRINT_NOISE.octaves);
    cost[k] = (1 + FOOTPRINT_NOISE.amp * n * n) * (road[k] === 1 ? FOOTPRINT_ROUTE.factor : 1) * (wet[k] === 1 ? WATER_COST : steep[k] === 1 ? FOOTPRINT_STEEP_COST : 1);
  }
  // Seeds: plaza cells (the plaza's own cell at least) and citadel cells.
  const seedMask = new Uint8Array(N);
  fillPolys(seedMask, g, [plaza]);
  const pc = cellAt(g, c);
  if (pc >= 0) seedMask[pc] = 1;
  const plazaCells: number[] = [];
  for (let k = 0; k < N; k++) if (seedMask[k] === 1) plazaCells.push(k);
  const forced = new Uint8Array(N);
  if (citadel !== null) {
    fillPolys(forced, g, [citadel]);
    const cc = cellAt(g, citadel.outer[0]!);
    if (cc >= 0 && !forced.some((x) => x === 1)) forced[cc] = 1;
  }
  for (let k = 0; k < N; k++) { if (forced[k] === 1) seedMask[k] = 1; if (wet[k] === 1) { seedMask[k] = 0; forced[k] = 0; } }
  // Cheapest-path growth order (multi-source Dijkstra).
  const dist = new Float64Array(N).fill(Infinity);
  const heap = new CellHeap();
  for (let k = 0; k < N; k++) if (seedMask[k] === 1) { dist[k] = 0; heap.push(0, k); }
  const order: number[] = [];
  while (heap.size > 0) {
    const [d, k] = heap.pop();
    if (d > dist[k]!) continue;
    order.push(k);
    const i = k % g.nx, j = (k - i) / g.nx;
    for (const [di, dj, l] of NB8) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= g.nx || b >= g.ny) continue;
      const q = b * g.nx + a;
      const nd = d + s * l * 0.5 * (cost[k]! + cost[q]!);
      if (nd < dist[q]!) { dist[q] = nd; heap.push(nd, q); }
    }
  }
  const banks = components(N, g.nx, g.ny, (k) => wet[k] === 0);
  const banned = new Uint8Array(N);

  /** Footprint for a grown cell count n: select, close, fill holes, drop pieces (and regrow) until stable. */
  const build = (n: number): { mask: Uint8Array; lab: Int32Array; pieces: { cells: number; bank: number; anchored: boolean; first: number }[] } => {
    for (let round = 0; ; round++) {
      const raw = new Uint8Array(N);
      let cnt = 0;
      for (const k of order) {
        if (forced[k] === 1 || seedMask[k] === 1) { if (raw[k] === 0) { raw[k] = 1; cnt++; } continue; }
        if (cnt >= n) continue;
        if (wet[k] === 1 || steep[k] === 1 || banned[k] === 1) continue;
        raw[k] = 1; cnt++;
      }
      const closed = closeMask(raw, g, FOOTPRINT_CLOSE_M);
      const inn = new Uint8Array(N);
      for (let k = 0; k < N; k++) inn[k] = closed[k] === 1 && (raw[k] === 1 || (steep[k] === 0 && banned[k] === 0)) ? 1 : 0;
      // Fill holes: everything not reachable from the grid border through non-footprint cells.
      const outside = new Uint8Array(N);
      const st: number[] = [];
      for (let i = 0; i < g.nx; i++) st.push(i, (g.ny - 1) * g.nx + i);
      for (let j = 0; j < g.ny; j++) st.push(j * g.nx, j * g.nx + g.nx - 1);
      while (st.length > 0) {
        const k = st.pop()!;
        if (outside[k] === 1 || inn[k] === 1) continue;
        outside[k] = 1;
        const i = k % g.nx, j = (k - i) / g.nx;
        if (i > 0) st.push(k - 1);
        if (i < g.nx - 1) st.push(k + 1);
        if (j > 0) st.push(k - g.nx);
        if (j < g.ny - 1) st.push(k + g.nx);
      }
      let mask = new Uint8Array(N);
      for (let k = 0; k < N; k++) mask[k] = outside[k] === 0 && wet[k] === 0 ? 1 : 0;
      // The town outline (INV-T1) is the closing of the lots by the same radius: a notch the closed footprint left open (cells
      // that were steep, banned or dropped) is part of it, so it is filled here, with 10 m of slack for the grids' rounding (Step 30i1: 20 m grew a port-town s0 dead end into empty land).
      for (let it = 0; it < 2; it++) {
        const c2 = closeMask(mask, g, FOOTPRINT_CLOSE_M + 10);
        let grew = false;
        const m2 = new Uint8Array(mask);
        for (let k = 0; k < N; k++) if (c2[k] === 1 && mask[k] === 0 && wet[k] === 0 && steep[k] === 0 && banned[k] === 0) { m2[k] = 1; grew = true; }
        if (!grew) break;
        mask = m2;
      }
      const comp = components(N, g.nx, g.ny, (k) => mask[k] === 1);
      const pieces = comp.sizes.map((cells, id) => ({ cells, bank: banks.lab[comp.first[id]!]!, anchored: false, first: comp.first[id]! }));
      for (let k = 0; k < N; k++) if (seedMask[k] === 1 && comp.lab[k]! >= 0) pieces[comp.lab[k]!]!.anchored = true;
      const largest = new Map<number, number>();
      pieces.forEach((p, id) => { const b = largest.get(p.bank); if (b === undefined || pieces[b]!.cells < p.cells) largest.set(p.bank, id); });
      const minCells = (MIN_PIECE_SHARE * areaM2) / (s * s);
      const drop = pieces.map((p, id) => !p.anchored && (largest.get(p.bank) !== id || p.cells < minCells));
      if (!drop.some((x) => x) || round >= 8) {
        if (drop.some((x) => x)) for (let k = 0; k < N; k++) if (comp.lab[k]! >= 0 && drop[comp.lab[k]!]) mask[k] = 0;
        // Re-label the kept pieces densely.
        const keepIds = pieces.map((_, id) => id).filter((id) => !drop[id]);
        const remap = new Map(keepIds.map((id, q) => [id, q]));
        const lab = new Int32Array(N).fill(-1);
        for (let k = 0; k < N; k++) if (mask[k] === 1) lab[k] = remap.get(comp.lab[k]!)!;
        return { mask, lab, pieces: keepIds.map((id) => pieces[id]!) };
      }
      for (let k = 0; k < N; k++) if (comp.lab[k]! >= 0 && drop[comp.lab[k]!]) banned[k] = 1;
    }
  };
  const polysOf = (mask: Uint8Array, lab: Int32Array, nPieces: number): Polygon[][] => {
    const out: Polygon[][] = [];
    for (let id = 0; id < nPieces; id++) {
      const rings = traceMask((i, j) => mask[j * g.nx + i] === 1 && lab[j * g.nx + i] === id, g);
      const polys = ringsToPolygons(rings);
      out.push(waterPolys.length > 0 && polys.length > 0 ? difference(polys, waterPolys) : polys);
    }
    return out;
  };

  // Fit the cell count so the smoothed polygon area hits A_core.
  let n = Math.max(1, Math.round(areaM2 / (s * s)));
  let lo = 0, hi = Infinity;
  let best: { err: number; n: number; built: ReturnType<typeof build>; polys: Polygon[][]; area: number } | null = null;
  let passes = 0;
  for (; passes < 12; ) {
    passes++;
    const built = build(n);
    const polys = polysOf(built.mask, built.lab, built.pieces.length);
    const area = polys.flat().reduce((t, p) => t + polygonArea(p), 0);
    const err = area / areaM2 - 1;
    if (best === null || Math.abs(err) < Math.abs(best.err)) best = { err, n, built, polys, area };
    if (Math.abs(err) <= FOOTPRINT_AREA_TOL) break;
    if (err < 0) lo = Math.max(lo, n); else hi = Math.min(hi, n);
    let next = Math.round(n * (areaM2 / Math.max(1, area)));
    if (next <= lo || next >= hi) next = hi === Infinity ? lo * 2 : Math.round((lo + hi) / 2);
    if (next === n || next <= lo || next >= hi) break;
    n = next;
  }
  const b = best!;
  const pieces: FootprintPiece[] = b.built.pieces.map((p, id) => ({
    id, bank: p.bank, anchored: p.anchored, cells: p.cells, areaM2: b.polys[id]!.reduce((t, q) => t + polygonArea(q), 0), polygon: b.polys[id]!,
  }));
  return {
    polygon: b.polys.flat(), pieces, areaM2: b.area, targetM2: areaM2, grid: g, mask: b.built.mask, piece: b.built.lab, wet, bank: banks.lab, slope,
    plazaCells, passes,
  };
}
