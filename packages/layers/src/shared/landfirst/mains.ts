// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:astar; ref:rdp; ref:chaikin
// Growth, clean-up and main-street rules are original, promoted from spike M2/land-first.
//
// Land-first main streets (M2 §6.5.1 step 4, Amendment 20), on the footprint raster:
//  - approach mains: each approach route from where it enters the footprint to the plaza (A* with slope and water
//    costs; a main over water is a crossing demand, §6.4);
//  - bridge mains: one per footprint piece no main reaches;
//  - field mains: from the outline in the largest angular gap, up to MAINS_TOWN / MAINS_CITY;
//  - at most MARKET_MAINS_MAX end on the plaza; the others end on a main ≥ MARKET_ROW_M from it;
//  - a field main continues as a track (class path) of TRACK_LEN_M that ends on an approach route, the frame or
//    a farm lot; otherwise it is cut back to the outline.
import type { Rng } from "@burgwright/core";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { atan2, cos, sin } from "@burgwright/core/math";
import { chaikin } from "../../geom2/chaikin.ts";
import { rdp } from "../../geom2/simplify.ts";
import { closestOnPolyline } from "../../geom2/util.ts";
import { edt2, fillPolys, INF } from "../outline.ts";
import type { Site } from "../site.ts";
import {
  MAIN_JOIN_CELLS, MAIN_REACH, MAIN_ROUTE_COST, MAINS_CITY, MAINS_CITY_POPULATION, MAINS_TOWN, MARKET_MAINS_MAX, MARKET_ROW_M,
  TRACK_LEN_M, TRACK_MAX_TURN, TRACK_WIGGLE_M,
} from "../../tuning.ts";
import { cellAt, cellCentre, CellHeap, NB8 } from "./footprint.ts";
import type { Footprint } from "./footprint.ts";

export type MainKind = "approach" | "bridge" | "field";

export interface Track {
  path: Vec[];
  endsOn: "route" | "frame" | "farm";
}

export interface Main {
  id: number;
  kind: MainKind;
  /** Approach route index (approach mains). */
  route?: number;
  /** From the outer end (outline entry or piece far end) to the inner end; smoothed. */
  path: Vec[];
  /** Raster cells, outer end first. */
  cells: number[];
  /** "plaza", or "main" with `joins` = the main it ends on. */
  end: "plaza" | "main";
  joins?: number;
  /** Runs over water: a crossing demand (§6.4). */
  crossesWater: boolean;
  /** Field mains: the track beyond the outline, or null if cut back. */
  track?: Track | null;
}

export interface MainsInput {
  site: Site;
  fp: Footprint;
  plaza: Polygon;
  /** Market point (the plaza's centre); bearings of mains are taken around it. */
  market: Vec;
  /** Approach routes, each from the frame toward the market. */
  approaches: readonly (readonly Vec[])[];
  population: number;
  /** Stream [seed, layer, "mains"]. */
  rng: Rng;
  /** Village or farm lots a track may end at. */
  farmLots?: readonly Polygon[];
}

export interface MainsResult {
  mains: Main[];
  /** Approach routes that share an existing main (they enter on it). */
  joinedRoutes: number[];
  /** Piece ids reached by some main. */
  reached: number[];
  plazaEnds: number;
  /** Field mains whose track was cut back to the outline. */
  tracksCut: number;
}

const dst = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);

export function mains(inp: MainsInput): MainsResult {
  const { site, fp, plaza, market, rng } = inp;
  const g = fp.grid, s = g.s, N = g.nx * g.ny;
  const fr = site.frame;
  // Distance (m) of each cell to the plaza (0 inside).
  const pm = new Uint8Array(N);
  fillPolys(pm, g, [plaza]);
  for (const k of fp.plazaCells) pm[k] = 1;
  const df = new Float64Array(N);
  for (let k = 0; k < N; k++) df[k] = pm[k] === 1 ? 0 : INF;
  edt2(df, g.nx, g.ny);
  const dPlaza = new Float64Array(N);
  for (let k = 0; k < N; k++) dPlaza[k] = Math.sqrt(df[k]!) * s;
  const cellCost = new Float64Array(N);
  for (let k = 0; k < N; k++) {
    let c = fp.wet[k] === 1 ? MAIN_ROUTE_COST.water : 1 + MAIN_ROUTE_COST.slopeK * fp.slope[k]!;
    if (fp.mask[k] === 0) c *= MAIN_ROUTE_COST.outside;
    cellCost[k] = c;
  }
  /** Corridor owner: cell → main id within MAIN_JOIN_CELLS of its cells (-1 none). */
  const owner = new Int32Array(N).fill(-1);
  const out: Main[] = [];
  let plazaEnds = 0;

  /** Cheapest path from start to the first cell satisfying goal; heuristic h (admissible, m). */
  const route = (start: number, goal: (k: number) => boolean, h: (k: number) => number): number[] | null => {
    const gs = new Float64Array(N).fill(Infinity);
    const from = new Int32Array(N).fill(-1);
    const heap = new CellHeap();
    gs[start] = 0;
    heap.push(h(start), start);
    while (heap.size > 0) {
      const [f, k] = heap.pop();
      if (f - h(k) > gs[k]! + 1e-9) continue;
      if (goal(k)) {
        const path: number[] = [];
        for (let q = k; q !== -1; q = from[q]!) path.push(q);
        return path.reverse();
      }
      const i = k % g.nx, j = (k - i) / g.nx;
      for (const [di, dj, l] of NB8) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= g.nx || b >= g.ny) continue;
        const q = b * g.nx + a;
        const ng = gs[k]! + s * l * 0.5 * (cellCost[k]! + cellCost[q]!);
        if (ng < gs[q]!) { gs[q] = ng; from[q] = k; heap.push(ng + h(q), q); }
      }
    }
    return null;
  };
  const atPlaza = (k: number): boolean => dPlaza[k]! <= s;
  const hPlaza = (k: number): number => Math.max(0, dPlaza[k]! - s);
  const joinable = (k: number): boolean => owner[k]! >= 0 && dPlaza[k]! >= MARKET_ROW_M;

  const mark = (id: number, cells: readonly number[]): void => {
    const r = MAIN_JOIN_CELLS;
    for (const k of cells) {
      const i = k % g.nx, j = (k - i) / g.nx;
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= g.nx || b >= g.ny) continue;
        const q = b * g.nx + a;
        if (owner[q]! < 0) owner[q] = id;
      }
    }
  };

  /** Route a main from `start` (exact point p) and record it; null if it is degenerate (starts on a main). */
  const addMain = (p: Vec, kind: MainKind, routeIdx?: number): Main | null => {
    const start = cellAt(g, p);
    if (start < 0) return null;
    if (joinable(start)) return null;
    let cells = route(start, atPlaza, hPlaza);
    let end: "plaza" | "main" = "plaza";
    let joins: number | undefined;
    if (cells !== null) {
      const hit = cells.findIndex((k) => joinable(k));
      if (hit >= 0) { cells = cells.slice(0, hit + 1); end = "main"; joins = owner[cells[cells.length - 1]!]!; }
    }
    if (cells !== null && end === "plaza" && plazaEnds >= MARKET_MAINS_MAX) {
      cells = route(start, joinable, () => 0);
      if (cells !== null) { end = "main"; joins = owner[cells[cells.length - 1]!]!; }
    }
    if (cells === null || cells.length < 2) return null;
    const last = cellCentre(g, cells[cells.length - 1]!);
    const endPt = end === "plaza"
      ? closestOnPolyline(last, [...plaza.outer, plaza.outer[0]!]).pt
      : closestOnPolyline(last, out[joins!]!.path).pt;
    const raw: Vec[] = [p, ...cells.slice(1, -1).map((k) => cellCentre(g, k)), endPt];
    const path = raw.length > 2 ? chaikin(rdp(raw, 6), 2) : raw;
    const m: Main = { id: out.length, kind, path, cells, end, crossesWater: cells.some((k) => fp.wet[k] === 1) };
    if (routeIdx !== undefined) m.route = routeIdx;
    if (joins !== undefined) m.joins = joins;
    if (end === "plaza") plazaEnds++;
    out.push(m);
    mark(m.id, cells);
    return m;
  };

  // 1. Approach mains, in route order.
  const joinedRoutes: number[] = [];
  inp.approaches.forEach((rt, ri) => {
    let entry: Vec | null = null;
    for (let q = 1; q < rt.length && entry === null; q++) {
      const a = rt[q - 1]!, b = rt[q]!, n = Math.max(1, Math.ceil(dst(a, b) / 4));
      for (let t = 0; t <= n; t++) {
        const p: Vec = [a[0] + ((b[0] - a[0]) * t) / n, a[1] + ((b[1] - a[1]) * t) / n];
        const k = cellAt(g, p);
        if (k >= 0 && fp.mask[k] === 1) { entry = p; break; }
      }
    }
    if (entry === null) {
      const endP = rt[rt.length - 1]!;
      let bk = -1, bd = Infinity;
      for (let k = 0; k < N; k++) if (fp.mask[k] === 1) { const d = dst(cellCentre(g, k), endP); if (d < bd) { bd = d; bk = k; } }
      if (bk < 0) return;
      entry = cellCentre(g, bk);
    }
    if (addMain(entry, "approach", ri) === null) joinedRoutes.push(ri);
  });

  // 2. Bridge mains: one per piece no main reaches (from the piece's cell farthest from the plaza).
  const reachedSet = (): Set<number> => {
    const run = new Map<number, number>();
    for (const m of out) for (const k of m.cells) { const pc = fp.piece[k]!; if (pc >= 0) run.set(pc, (run.get(pc) ?? 0) + s); }
    const r = new Set<number>();
    for (const pc of fp.pieces) {
      if (fp.plazaCells.some((k) => fp.piece[k] === pc.id)) { r.add(pc.id); continue; }
      if ((run.get(pc.id) ?? 0) >= Math.min(MAIN_REACH.share * Math.sqrt(pc.areaM2), MAIN_REACH.maxM)) r.add(pc.id);
    }
    return r;
  };
  for (const pc of fp.pieces) {
    if (reachedSet().has(pc.id)) continue;
    let bk = -1;
    for (let k = 0; k < N; k++) if (fp.piece[k] === pc.id && (bk < 0 || dPlaza[k]! > dPlaza[bk]!)) bk = k;
    if (bk >= 0) addMain(cellCentre(g, bk), "bridge");
  }

  // 3. Field mains in the largest angular gap, until the town has its quota.
  const want = inp.population < MAINS_CITY_POPULATION ? MAINS_TOWN : MAINS_CITY;
  const bearing = (p: Vec): number => atan2(p[1] - market[1], p[0] - market[0]);
  const TAU = 2 * Math.PI;
  const R = Math.max(g.nx, g.ny) * s;
  /** Walk out from the market along a bearing: the last footprint point before the first exit, and what lies beyond. */
  const exitAlong = (th: number): { p: Vec; land: boolean } | null => {
    const d: Vec = [cos(th), sin(th)];
    let last: Vec | null = null;
    for (let r = 0; r < R; r += 4) {
      const p: Vec = [market[0] + d[0] * r, market[1] + d[1] * r];
      const k = cellAt(g, p);
      if (k >= 0 && fp.mask[k] === 1) { last = p; continue; }
      if (last === null) continue;
      return { p: last, land: k >= 0 && fp.wet[k] === 0 && fp.wet[cellAt(g, [p[0] + d[0] * 12, p[1] + d[1] * 12])] !== 1 };
    }
    return last === null ? null : { p: last, land: false };
  };
  const tried = new Set<number>();
  for (let guard = 0; out.length < want && guard < 2 * want; guard++) {
    const have = out.map((m) => bearing(m.path[0]!)).sort((a, b) => a - b);
    let gapA = 0, gapW = TAU;
    if (have.length > 0) {
      gapW = -1;
      for (let i = 0; i < have.length; i++) {
        const a = have[i]!, b = i + 1 < have.length ? have[i + 1]! : have[0]! + TAU;
        if (b - a > gapW) { gapW = b - a; gapA = a; }
      }
    }
    const mid = gapA + gapW / 2;
    let pick: { p: Vec; land: boolean } | null = null;
    for (const f of [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3]) {
      const e = exitAlong(mid + f * gapW);
      if (e === null) continue;
      if (pick === null) pick = e;
      if (e.land) { pick = e; break; }
    }
    if (pick === null) break;
    const key = cellAt(g, pick.p);
    if (tried.has(key)) break;
    tried.add(key);
    const m = addMain(pick.p, "field");
    if (m === null) continue;
    m.track = track(m);
  }

  // 4. Tracks: candidates on approach routes outside the footprint, the frame, farm lots.
  function track(m: Main): Track | null {
    const a = m.path[0]!;
    const outward = bearing(a);
    const ends: { p: Vec; on: Track["endsOn"] }[] = [];
    for (const rt of inp.approaches) for (let q = 1; q < rt.length; q++) {
      const u = rt[q - 1]!, v = rt[q]!, n = Math.max(1, Math.ceil(dst(u, v) / 10));
      for (let t = 0; t < n; t++) {
        const p: Vec = [u[0] + ((v[0] - u[0]) * t) / n, u[1] + ((v[1] - u[1]) * t) / n];
        const k = cellAt(g, p);
        if (k < 0 || fp.mask[k] === 0) ends.push({ p, on: "route" });
      }
    }
    const d: Vec = [cos(outward), sin(outward)];
    const tx = d[0] > 0 ? (fr.maxX - a[0]) / d[0] : d[0] < 0 ? (fr.minX - a[0]) / d[0] : Infinity;
    const ty = d[1] > 0 ? (fr.maxY - a[1]) / d[1] : d[1] < 0 ? (fr.minY - a[1]) / d[1] : Infinity;
    const tf = Math.min(tx, ty);
    if (Number.isFinite(tf)) ends.push({ p: [a[0] + d[0] * tf, a[1] + d[1] * tf], on: "frame" });
    for (const lot of inp.farmLots ?? []) {
      const c = closestOnPolyline(a, [...lot.outer, lot.outer[0]!]).pt;
      ends.push({ p: c, on: "farm" });
    }
    const ok = ends.map((e) => ({ e, L: dst(a, e.p) })).filter(({ e, L }) => {
      if (L < TRACK_LEN_M[0] || L > TRACK_LEN_M[1]) return false;
      let turn = Math.abs(bearing2(a, e.p) - outward) % TAU;
      if (turn > Math.PI) turn = TAU - turn;
      return turn <= TRACK_MAX_TURN;
    }).sort((x, y) => x.L - y.L);
    const ph = rng.float(0, TAU);
    for (const { e, L } of ok) {
      const u: Vec = [(e.p[0] - a[0]) / L, (e.p[1] - a[1]) / L], nn: Vec = [-u[1], u[0]];
      const pl: Vec[] = [a];
      let bad = false;
      const steps = Math.max(2, Math.ceil(L / 10));
      for (let q = 1; q < steps && !bad; q++) {
        const t = (q / steps) * L;
        const off = TRACK_WIGGLE_M * sin((Math.PI * t) / L) * sin(ph + t / 45);
        const p: Vec = [a[0] + u[0] * t + nn[0] * off, a[1] + u[1] * t + nn[1] * off];
        const k = cellAt(g, p);
        if (k >= 0 && (fp.wet[k] === 1 || (t > 20 && fp.mask[k] === 1))) bad = true;
        if (k < 0 && site.waterDist(p, 1) === 0) bad = true;
        pl.push(p);
      }
      if (bad) continue;
      pl.push(e.p);
      return { path: pl, endsOn: e.on };
    }
    return null;
  }

  const reached = [...reachedSet()].sort((x, y) => x - y);
  const tracksCut = out.filter((m) => m.kind === "field" && m.track === null).length;
  return { mains: out, joinedRoutes, reached, plazaEnds, tracksCut };
}

const bearing2 = (a: Vec, b: Vec): number => atan2(b[1] - a[1], b[0] - a[0]);
