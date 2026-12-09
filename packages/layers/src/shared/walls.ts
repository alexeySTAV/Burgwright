// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Town walls (M2 FR-33): the wall line is the core's town outline grown by 15 m (Amendment 19), open where it
// comes near water (so it ends at the bank); every street-class or higher edge crossing it gets a
// gate (a `gate` node splitting the edge); lanes and paths that would cross it are cut back, and
// any street fragment left cut off from the town (and not reaching the frame) is removed.
import type { Rng } from "@burgwright/core";
import { dist, qVec } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { rdp } from "../geom2/simplify.ts";
import { arcLengths, resample, segIntersect, slice } from "../geom2/util.ts";
import { CLASS_RANK, cleanPath } from "./graph.ts";
import type { StreetGraph } from "./graph.ts";
import type { Site } from "./site.ts";
import { closeMask, edt2, fillPolys, INF } from "./outline.ts";
import type { Grid } from "./outline.ts";

export interface WallLine {
  path: Vec[];
  closed: boolean;
}

/** Distance from water within which the wall is left open (m). [VERIFY] */
export const WALL_OPEN_NEAR_WATER_M = 15;

/**
 * The wall ring (FR-33, Amendment 19): tight round the core. The core lots (`polys`) are rasterised, closed by
 * `close` metres (the town outline, §8.1), grown outward by `offset`, holes filled; the outer boundary is traced,
 * simplified to 8–40 vertices, each vertex pulled inward by at most min(5% of its radius, WALL_NOISE_MAX_M), and
 * every convex corner under 100° chamfered. It may be concave; it never follows suburb arms (the caller passes
 * core lots only). If the closed core falls apart into several large pieces (a wide river), the closing radius
 * grows until it is one; pieces under WALL_PIECE_SHARE of the land are left outside the wall.
 */
export function tightWallRing(polys: readonly Polygon[], centre: Vec, offset: number, close: number, rng: Rng): Vec[] {
  if (polys.length === 0) return [];
  const s = WALL_GRID_M;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (const v of p.outer) { x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); }
  let ring: Vec[] = [];
  for (let r = close, it = 0; it < 4 && ring.length === 0; it++, r *= 1.5) {
    const pad = r + offset + 4 * s;
    const g: Grid = { x0: x0 - pad, y0: y0 - pad, nx: Math.ceil((x1 - x0 + 2 * pad) / s), ny: Math.ceil((y1 - y0 + 2 * pad) / s), s };
    const base = new Uint8Array(g.nx * g.ny);
    fillPolys(base, g, polys);
    const closed = closeMask(base, g, r);
    // Grow by offset: cells within offset of the closed core.
    const f = new Float64Array(closed.length);
    for (let k = 0; k < f.length; k++) f[k] = closed[k] === 1 ? 0 : INF;
    edt2(f, g.nx, g.ny);
    const o2 = (offset / s) * (offset / s);
    const grown = new Uint8Array(closed.length);
    for (let k = 0; k < f.length; k++) grown[k] = f[k]! <= o2 ? 1 : 0;
    const comps = components4(grown, g.nx, g.ny);
    const total = comps.reduce((t, c) => t + c.length, 0);
    const big = comps.filter((c) => c.length >= WALL_PIECE_SHARE * total);
    if (big.length > 1 && it < 3) continue;
    const keep = new Uint8Array(grown.length);
    for (const k of big.sort((a, b) => b.length - a.length)[0]!) keep[k] = 1;
    fillHoles(keep, g.nx, g.ny);
    ring = traceOuter(keep, g);
  }
  if (ring.length < 3) return [];
  // Simplify to at most WALL_MAX_VERTS vertices.
  let tol = s;
  let out = rdp([...ring, ring[0]!], tol).slice(0, -1);
  while (out.length > WALL_MAX_VERTS && tol < 1000) { tol *= 1.3; out = rdp([...ring, ring[0]!], tol).slice(0, -1); }
  while (out.length < WALL_MIN_VERTS) {
    const sub: Vec[] = [];
    for (let i = 0; i < out.length; i++) { const a = out[i]!, b = out[(i + 1) % out.length]!; sub.push(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); }
    out = sub;
  }
  // Inward noise (not a perfect polygon), bounded so the tight wall does not cut the lots it encloses.
  out = out.map((v): Vec => {
    const d = dist(v, centre);
    const k = d > 0 ? rng.float(0, Math.min(WALL_NOISE_SHARE, WALL_NOISE_MAX_M / d)) : 0;
    return [v[0] + (centre[0] - v[0]) * k, v[1] + (centre[1] - v[1]) * k];
  });
  return chamferSharp(out).map(qVec);
}

/** Grid step (m) of the wall raster. */
const WALL_GRID_M = 4;
const WALL_MIN_VERTS = 8;
const WALL_MAX_VERTS = 40;
/** Inward noise: at most this share of a vertex's radius (FR-33: ≤ 5%) and this many metres. [VERIFY] */
const WALL_NOISE_SHARE = 0.05;
const WALL_NOISE_MAX_M = 6;
/** A piece of the closed core smaller than this share of it stays outside the wall. [VERIFY] */
const WALL_PIECE_SHARE = 0.1;
/** cos 100°: a convex corner whose sides meet at less than 100° is chamfered (FR-33). */
const COS_100 = -0.17364817766693033;

/** Chamfers each convex corner under 100° (CCW ring) by cutting it at a quarter of the shorter side (≤ 20 m), repeatedly. */
function chamferSharp(ring0: readonly Vec[]): Vec[] {
  let ring = ring0.slice();
  const ccw = signedArea(ring) > 0;
  for (let pass = 0; pass < 6; pass++) {
    const out: Vec[] = [];
    let changed = false;
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const a = ring[(i + n - 1) % n]!, b = ring[i]!, c = ring[(i + 1) % n]!;
      const ux = a[0] - b[0], uy = a[1] - b[1], vx = c[0] - b[0], vy = c[1] - b[1];
      const lu = Math.sqrt(ux * ux + uy * uy), lv = Math.sqrt(vx * vx + vy * vy);
      const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      const convex = ccw ? cross > 0 : cross < 0;
      if (!convex || lu === 0 || lv === 0 || (ux * vx + uy * vy) / (lu * lv) <= COS_100 || out.length + (n - i) + 1 > WALL_MAX_VERTS) { out.push(b); continue; }
      const t = Math.min(20, 0.25 * Math.min(lu, lv));
      out.push([b[0] + (ux / lu) * t, b[1] + (uy / lu) * t], [b[0] + (vx / lv) * t, b[1] + (vy / lv) * t]);
      changed = true;
    }
    ring = out;
    if (!changed) break;
  }
  return ring;
}

const signedArea = (r: readonly Vec[]): number => {
  let a = 0;
  for (let i = 0; i < r.length; i++) { const p = r[i]!, q = r[(i + 1) % r.length]!; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
};

/** 4-connected components of the set cells, each a list of cell indices in scan order. */
function components4(m: Uint8Array, nx: number, ny: number): number[][] {
  const seen = new Uint8Array(m.length);
  const out: number[][] = [];
  for (let k0 = 0; k0 < m.length; k0++) {
    if (m[k0] !== 1 || seen[k0] === 1) continue;
    const comp: number[] = [];
    const st = [k0];
    seen[k0] = 1;
    while (st.length > 0) {
      const k = st.pop()!;
      comp.push(k);
      const x = k % nx, y = (k - x) / nx;
      for (const [dx, dy] of N4) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= nx || yy >= ny) continue;
        const kk = yy * nx + xx;
        if (m[kk] === 1 && seen[kk] === 0) { seen[kk] = 1; st.push(kk); }
      }
    }
    out.push(comp);
  }
  return out;
}
const N4: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Sets every empty cell not 4-connected to the grid border. */
function fillHoles(m: Uint8Array, nx: number, ny: number): void {
  const out = new Uint8Array(m.length);
  const st: number[] = [];
  const push = (k: number): void => { if (m[k] === 0 && out[k] === 0) { out[k] = 1; st.push(k); } };
  for (let x = 0; x < nx; x++) { push(x); push((ny - 1) * nx + x); }
  for (let y = 0; y < ny; y++) { push(y * nx); push(y * nx + nx - 1); }
  while (st.length > 0) {
    const k = st.pop()!;
    const x = k % nx, y = (k - x) / nx;
    if (x > 0) push(k - 1);
    if (x < nx - 1) push(k + 1);
    if (y > 0) push(k - nx);
    if (y < ny - 1) push(k + nx);
  }
  for (let k = 0; k < m.length; k++) if (out[k] === 0) m[k] = 1;
}

/**
 * The outer boundary of a hole-free set of cells, along cell sides, counter-clockwise (y up); collinear
 * corners dropped. At a corner where two set cells touch diagonally the trace turns right, so the loop
 * stays one; the loop of largest area is the outer one.
 */
function traceOuter(m: Uint8Array, g: Grid): Vec[] {
  const { nx, ny } = g;
  const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < nx && y < ny && m[y * nx + x] === 1;
  // Directed sides with the set on the left; keyed by start corner (cx, cy) in (nx+1)×(ny+1) corners.
  const W = nx + 1;
  const outs = new Map<number, number[]>(); // corner → directions (0 E, 1 N, 2 W, 3 S)
  const add = (cx: number, cy: number, d: number): void => { const k = cy * W + cx; (outs.get(k) ?? outs.set(k, []).get(k)!).push(d); };
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    if (!at(x, y)) continue;
    if (!at(x, y - 1)) add(x, y, 0);
    if (!at(x + 1, y)) add(x + 1, y, 1);
    if (!at(x, y + 1)) add(x + 1, y + 1, 2);
    if (!at(x - 1, y)) add(x, y + 1, 3);
  }
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
  let best: Vec[] = [];
  let bestA = 0;
  for (const k0 of [...outs.keys()].sort((a, b) => a - b)) {
    while ((outs.get(k0)?.length ?? 0) > 0) {
      let k = k0;
      let d = outs.get(k0)!.shift()!;
      const pts: Vec[] = [];
      let prev = -1;
      for (let guard = 0; guard < 4 * m.length; guard++) {
        const cx = k % W, cy = (k - cx) / W;
        if (d !== prev) pts.push([g.x0 + cx * g.s, g.y0 + cy * g.s]);
        prev = d;
        k = (cy + DY[d]!) * W + (cx + DX[d]!);
        const os = outs.get(k);
        if (os === undefined || os.length === 0) break;
        // Prefer a right turn, then straight, then left.
        const pref = [(d + 3) % 4, d, (d + 1) % 4];
        const pick = pref.find((q) => os.includes(q)) ?? os[0]!;
        os.splice(os.indexOf(pick), 1);
        d = pick;
      }
      const a = signedArea(pts);
      if (a > bestA) { bestA = a; best = pts; }
    }
  }
  return best;
}

/** The wall line(s) along a closed outline, left open where it nears water, a crossing or the frame. */
export function wallLines(outline: readonly Vec[], site: Site, avoid: readonly (readonly Vec[])[] = []): WallLine[] {
  if (outline.length < 3) return [];
  const pts = resample([...outline, outline[0]!], 5).slice(0, -1).map(qVec);
  const f = site.frame;
  // Open near water, near the frame, and where a bridge, ford or ferry passes (they never get gates).
  const near = (p: Vec): boolean => avoid.some((pl) => pl.some((_, i) => i > 0 && segDistW(p, pl[i - 1]!, pl[i]!) < 12));
  const wet = pts.map((p) => near(p) || site.waterDist(p, WALL_OPEN_NEAR_WATER_M) < WALL_OPEN_NEAR_WATER_M || p[0] <= f.minX + 2 || p[0] >= f.maxX - 2 || p[1] <= f.minY + 2 || p[1] >= f.maxY - 2);
  if (!wet.some((w) => w)) return [{ path: cleanPath(rdp([...pts, pts[0]!], 0.5).slice(0, -1)), closed: true }];
  const n = pts.length;
  const start = wet.indexOf(true);
  const out: WallLine[] = [];
  let cur: Vec[] = [];
  for (let k = 1; k <= n; k++) {
    const i = (start + k) % n;
    if (wet[i]) {
      if (cur.length >= 2) out.push({ path: cur, closed: false });
      cur = [];
    } else cur.push(pts[i]!);
  }
  return out
    .map((w) => ({ path: cleanPath(rdp(w.path, 0.5)), closed: false }))
    .filter((w) => w.path.length >= 2 && arcLengths(w.path).at(-1)! >= 40);
}

const ringArea = (r: readonly Vec[]): number => {
  let s = 0;
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!, b = r[(i + 1) % r.length]!;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s / 2);
};

export interface GateRec {
  wall: number;
  node: number;
}

/**
 * Splits gated edges at the wall and cuts back the others; returns the gates. Edges with a crossing
 * never cross a wall (the wall is open near water), so they are left alone.
 */
export function gatesAndCuts(g: StreetGraph, walls: readonly WallLine[], keepNode: number): GateRec[] {
  const gates: GateRec[] = [];
  const gateNodes = new Set<number>();
  const cuts: { wall: number; pt: Vec; a: number; b: number; pa: Vec[]; pb: Vec[]; props: { cls: import("@burgwright/core").StreetClass; width: number; role: import("./graph.ts").EdgeRole; depth: number }; done?: boolean }[] = [];
  const pass = (final: boolean): void => {
  walls.forEach((w, wi) => {
    const path = w.closed ? [...w.path, w.path[0]!] : w.path;
    for (let guard = 0; guard < 5000; guard++) {
      let found: { pt: Vec; eid: number; es: number } | null = null;
      outer: for (let i = 1; i < path.length; i++) {
        const a = path[i - 1]!, b = path[i]!;
        const r: Rect = { minX: Math.min(a[0], b[0]), minY: Math.min(a[1], b[1]), maxX: Math.max(a[0], b[0]), maxY: Math.max(a[1], b[1]) };
        for (const { e, i: k } of g.segmentsNear(r)) {
          if (!e.alive || e.crossing !== undefined) continue;
          const h = segIntersect(a, b, e.path[k - 1]!, e.path[k]!);
          if (h === null) continue;
          // A crossing at (or right next to) a gate on this very edge is that gate.
          if ((gateNodes.has(e.a) && dist(g.nodes[e.a]!.at, h.pt) < 1.5) || (gateNodes.has(e.b) && dist(g.nodes[e.b]!.at, h.pt) < 1.5)) continue;
          const cum = arcLengths(e.path);
          found = { pt: h.pt, eid: e.id, es: cum[k - 1]! + h.u * (cum[k]! - cum[k - 1]!) };
          break outer;
        }
      }
      if (found === null) break;
      const e = g.edges[found.eid]!;
      // Streets get gates; in the final pass (after posterns) any remaining crossing is gated too.
      if (CLASS_RANK[e.cls] >= 2 || final || (e.role === "track" && e.width >= 3)) { // a field main's track (3 m) is gated; shanty footways (2 m) are cut
        const n = g.split(found.eid, found.es, "gate");
        g.nodes[n]!.type = "gate";
        gateNodes.add(n);
        gates.push({ wall: wi, node: n });
      } else if (found.es <= 0.6 || found.es >= arcLengths(e.path).at(-1)! - 0.6) {
        // The lane touches the wall at one of its ends (a junction): pull only this lane back.
        const j = found.es <= 0.6 ? e.a : e.b;
        const r = cutBack(g, found.eid, j, 5);
        const props = { cls: e.cls, width: e.width, role: e.role, depth: e.depth };
        if (!final && r !== null) cuts.push({ wall: wi, pt: g.nodes[j]!.at, a: j, b: r.end, pa: [g.nodes[j]!.at, g.nodes[j]!.at], pb: r.removed, props });
      } else {
        const x = g.split(found.eid, found.es);
        const props = { cls: e.cls, width: e.width, role: e.role, depth: e.depth };
        const ends: { end: number; removed: Vec[] }[] = [];
        for (const piece of g.edgesAt(x)) {
          const r = cutBack(g, piece.id, x, 5);
          if (r !== null) ends.push(r);
        }
        // A cut that did not remove the crossing point (degenerate) must not loop forever.
        if (g.edgesAt(x).length > 0) for (const p of g.edgesAt(x)) g.kill(p.id);
        if (!final && ends.length === 2) cuts.push({ wall: wi, pt: g.nodes[x]!.at, a: ends[0]!.end, b: ends[1]!.end, pa: ends[0]!.removed, pb: ends[1]!.removed, props });
      }
    }
  });
  };
  pass(false);
  // A cut that left part of the town cut off is restored through a postern gate instead.
  for (let guard = 0; guard < cuts.length + 1; guard++) {
    const comp = components(g);
    const main = new Set<number>();
    const keepC = comp.get(keepNode);
    for (const [n, c] of comp) if (c === keepC || frameComps(g, comp).has(c)) main.add(n);
    const fix = cuts.find((c) => !c.done && (main.has(c.a) !== main.has(c.b)));
    if (fix === undefined) break;
    fix.done = true;
    const gn = g.node(fix.pt, "gate");
    g.nodes[gn]!.type = "gate";
    g.edge(fix.a, gn, fix.pa, fix.props);
    g.edge(fix.b, gn, fix.pb, fix.props);
    gates.push({ wall: fix.wall, node: gn });
  }
  // Posterns follow the old lane, so they cannot cross elsewhere; a final pass catches any crossing left.
  pass(true);
  removeIsland(g, keepNode);
  return gates;
}

function components(g: StreetGraph): Map<number, number> {
  const adj = new Map<number, number[]>();
  for (const e of g.live()) {
    (adj.get(e.a) ?? adj.set(e.a, []).get(e.a)!).push(e.b);
    (adj.get(e.b) ?? adj.set(e.b, []).get(e.b)!).push(e.a);
  }
  const comp = new Map<number, number>();
  let c = 0;
  for (const start of [...adj.keys()].sort((a, b) => a - b)) {
    if (comp.has(start)) continue;
    comp.set(start, c);
    const stack = [start];
    while (stack.length > 0) for (const v of adj.get(stack.pop()!)!) if (!comp.has(v)) { comp.set(v, c); stack.push(v); }
    c++;
  }
  return comp;
}

function frameComps(g: StreetGraph, comp: Map<number, number>): Set<number> {
  const s = new Set<number>();
  for (const [n, c] of comp) if (g.nodes[n]!.type === "frameEdge") s.add(c);
  return s;
}

/**
 * Shortens edge `eid` by `by` metres at its end touching node `at` (removes it whole if too short);
 * returns the new end node and the removed path, from that node to `at`.
 */
function cutBack(g: StreetGraph, eid: number, at: number, by: number): { end: number; removed: Vec[] } | null {
  const e = g.edges[eid]!;
  const L = arcLengths(e.path).at(-1)!;
  g.kill(eid);
  if (L - by < 8) return e.a === at ? { end: e.b, removed: [...e.path].reverse() } : { end: e.a, removed: [...e.path] };
  const props = { cls: e.cls, width: e.width, role: e.role, depth: e.depth, ...(e.name !== undefined ? { name: e.name } : {}), ...(e.route !== undefined ? { route: e.route } : {}) };
  if (e.a === at) {
    const piece = slice(e.path, by, L);
    const n = g.node(piece[0]!, "end");
    g.edge(n, e.b, piece, props);
    return { end: n, removed: slice(e.path, 0, by).reverse() };
  }
  const piece = slice(e.path, 0, L - by);
  const n = g.node(piece[piece.length - 1]!, "end");
  g.edge(e.a, n, piece, props);
  return { end: n, removed: slice(e.path, L - by, L) };
}

/** Removes every live component not connected to `keep` that does not reach the frame. */
export function removeIsland(g: StreetGraph, keep: number): number {
  const adj = new Map<number, number[]>();
  for (const e of g.live()) {
    (adj.get(e.a) ?? adj.set(e.a, []).get(e.a)!).push(e.id);
    (adj.get(e.b) ?? adj.set(e.b, []).get(e.b)!).push(e.id);
  }
  const comp = new Map<number, number>();
  let c = 0;
  for (const start of [...adj.keys()].sort((a, b) => a - b)) {
    if (comp.has(start)) continue;
    const stack = [start];
    comp.set(start, c);
    while (stack.length > 0) {
      const u = stack.pop()!;
      for (const eid of adj.get(u)!) {
        const e = g.edges[eid]!;
        for (const v of [e.a, e.b]) if (!comp.has(v)) { comp.set(v, c); stack.push(v); }
      }
    }
    c++;
  }
  const keepC = comp.get(keep);
  const reaches = new Set<number>();
  for (const [n, k] of comp) if (g.nodes[n]!.type === "frameEdge") reaches.add(k);
  let removed = 0;
  for (const e of g.live()) {
    const k = comp.get(e.a)!;
    if (k !== keepC && !reaches.has(k)) { g.kill(e.id); removed++; }
  }
  return removed;
}

function segDistW(p: Vec, a: Vec, b: Vec): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.sqrt((a[0] + dx * t - p[0]) ** 2 + (a[1] + dy * t - p[1]) ** 2);
}

export interface FieldStub {
  /** The wall crossing the stub is meant to end at. */
  at: Vec;
  /** The stub's far end, 1.5 m beyond the wall. */
  tip: Vec;
}

/**
 * FR-33 (Amendment 23): a field main whose track was cut back ends at the outline, 15 m inside the wall. Extends it
 * along its heading to a short stub past the wall; `gatesAndCuts` then gates the crossing and `dropStubs` removes
 * the part beyond the wall.
 */
export function fieldMainStubs(g: StreetGraph, walls: readonly WallLine[], ends: readonly { p: Vec; d: Vec; cut: boolean }[]): FieldStub[] {
  const out: FieldStub[] = [];
  for (const f of ends) {
    if (!f.cut) continue;
    const far: Vec = [f.p[0] + f.d[0] * 90, f.p[1] + f.d[1] * 90];
    let best: { pt: Vec; u: number } | null = null;
    for (const w of walls) {
      const path = w.closed ? [...w.path, w.path[0]!] : w.path;
      for (let i = 1; i < path.length; i++) {
        const h = segIntersect(f.p, far, path[i - 1]!, path[i]!);
        if (h !== null && (best === null || h.t < best.u)) best = { pt: h.pt, u: h.t };
      }
    }
    if (best === null) continue;
    const tip: Vec = [best.pt[0] + f.d[0] * 1.5, best.pt[1] + f.d[1] * 1.5];
    const ids = g.insertSplitting([f.p, tip], { cls: "street", role: "main", depth: -1 });
    if (ids.length > 0) out.push({ at: best.pt, tip });
  }
  return out;
}

/** Removes the stub beyond each gate made by `fieldMainStubs`. */
export function dropStubs(g: StreetGraph, stubs: readonly FieldStub[]): void {
  for (const s of stubs) {
    for (const e of g.live()) {
      const last = e.path[e.path.length - 1]!, first = e.path[0]!;
      const tipEnd = dist(last, s.tip) < 0.2 ? e.b : dist(first, s.tip) < 0.2 ? e.a : -1;
      if (tipEnd >= 0 && g.edgesAt(tipEnd).length === 1) g.kill(e.id);
    }
  }
}
