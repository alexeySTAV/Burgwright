// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — MapGenerator@f487e4c src/ts/impl/streamlines.ts, src/ts/impl/integrator.ts (RK4 along eigenvector directions, dsep/dtest separation, seeds from earlier streamlines, dangling-end joining); ref:chen2008
//
// M3a §6.4 streamlines: integrate the major and minor eigenvector directions of a tensor field by RK4
// into evenly separated polylines (Chen et al. 2008). Ideas only, written fresh: the seed flood, loop
// closing and stop rules below are Burgwright's own. Pure geometry: inputs are polygons, polylines
// and a direction field; no model types. Step 6 turns the result into a street graph.
//
// Order is deterministic: seeds are tried in list order (priority seeds, then a Poisson-disc set
// sorted by distance to the centre); after each accepted streamline, seeds offset by dsep on both
// sides of it are flooded FIFO before the next listed seed. Proximity uses SpatialGrid (§5).
import { SpatialGrid, pointInPolygon } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import type { Rng } from "@burgwright/core";
import { cos } from "@burgwright/core/math";
import { SegmentIndex } from "../geom2/segindex.ts";
import { dirOf } from "../geom2/util.ts";

export type Family = "major" | "minor";

/** Why a streamline end stopped. "loop": closed ring (both ends at the seed). "corridor": ran along a corridor within
 *  its separation (§6.4 corridor separation, Amendment 5). */
export type EndKind = "boundary" | "obstacle" | "degenerate" | "length" | "near" | "self" | "joined" | "loop" | "corridor";

export interface Streamline {
  /** Sequential in acceptance order. */
  id: number;
  family: Family;
  points: Vec[];
  /** True for a closed ring: last point equals the first. */
  closed: boolean;
  /** Stop reason at points[0] and at the last point. */
  ends: [EndKind, EndKind];
}

export interface DirectionField {
  major(p: Vec): Vec | null;
  minor(p: Vec): Vec | null;
}

export interface StreamlineInput {
  field: DirectionField;
  /** The extension area E: streamlines stay inside it. */
  region: Polygon;
  /** Areas streamlines must not enter (water, landmark lots, O). */
  obstacles?: readonly Polygon[];
  /** Polylines streamlines must not cross. */
  barriers?: readonly (readonly Vec[])[];
  /** Tried first, in order (ring and avenue nodes, §6.4). */
  prioritySeeds?: readonly Vec[];
  /** Poisson seeds are sorted by distance to this point (the main market). */
  centre: Vec;
  /** Stream for the Poisson-disc seed set ([seed, "planned", "field", "seeds"]). */
  rng: Rng;
  /** §6.4 corridor separation [Amendment 5]: ring, avenue, fan and kept lower street centrelines with their half-widths.
   *  A streamline stops when it runs within halfWidth + its own half-width + corridorGap of one at < corridorMaxDeg to
   *  it (lines from priority seeds only once they have travelled that separation, Amendment 7). Absent: no corridor separation. */
  corridors?: readonly { path: readonly Vec[]; halfWidth: number }[];
}

/** §6.4 starting values, all [VERIFY] at CP-M3a. dtest = dtestFactor · dsep. */
export interface StreamlineParams {
  dsepMajor: number;
  dsepMinor: number;
  dtestFactor: number;
  /** RK4 step (m). */
  step: number;
  /** Maximum length of one streamline (m). */
  maxLength: number;
  /** Lookahead joining distance for dangling ends (m). */
  joinDist: number;
  /** Radius of the Poisson-disc seed set (m). */
  seedSpacing: number;
  /** Streamlines shorter than this are discarded (m). */
  minLength: number;
  /** A step turning tighter than this radius (m) counts as a degenerate point (spirals at singularities). */
  minRadius: number;
  /** Corridor separation: clear strip between the two street edges (m) and the largest angle it applies at (degrees). */
  corridorGap: number;
  corridorMaxDeg: number;
  /** Street half-widths of major and minor streamlines, for the corridor separation (m). */
  halfWidthMajor: number;
  halfWidthMinor: number;
}

export const STREAMLINE_DEFAULTS: Readonly<StreamlineParams> = Object.freeze({
  dsepMajor: 140,
  dsepMinor: 75,
  dtestFactor: 0.5,
  step: 5,
  maxLength: 4000,
  joinDist: 40,
  seedSpacing: 75,
  minLength: 20,
  minRadius: 15,
  corridorGap: 40,
  corridorMaxDeg: 30,
  halfWidthMajor: 9,
  halfWidthMinor: 7,
});

export interface StreamlineResult {
  major: Streamline[];
  minor: Streamline[];
}

interface Sample {
  line: number;
  s: number;
  p: Vec;
}

/** Streamline vertices of one family in a SpatialGrid. */
class SampleIndex {
  private readonly grid: SpatialGrid;
  private readonly samples = new Map<string, Sample>();
  private n = 0;

  constructor(cell: number) {
    this.grid = new SpatialGrid(cell);
  }

  add(line: number, s: number, p: Vec): string {
    const key = String(this.n++).padStart(9, "0");
    this.samples.set(key, { line, s, p });
    this.grid.insert(key, { minX: p[0], minY: p[1], maxX: p[0], maxY: p[1] });
    return key;
  }

  remove(key: string): void {
    this.samples.delete(key);
    this.grid.remove(key);
  }

  /** Nearest sample within r passing `keep` (ties: lowest key), or null. */
  nearest(p: Vec, r: number, keep?: (s: Sample) => boolean): Sample | null {
    let best: Sample | null = null;
    let bd = r * r;
    for (const k of this.grid.query(box(p, r))) {
      const sm = this.samples.get(k)!;
      const dx = sm.p[0] - p[0], dy = sm.p[1] - p[1];
      const d2 = dx * dx + dy * dy;
      if (d2 <= bd && (keep === undefined || keep(sm)) && (best === null || d2 < bd)) {
        best = sm;
        bd = d2;
      }
    }
    return best;
  }
}

const box = (p: Vec, r: number): Rect => ({ minX: p[0] - r, minY: p[1] - r, maxX: p[0] + r, maxY: p[1] + r });
const d2 = (a: Vec, b: Vec): number => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
const dist = (a: Vec, b: Vec): number => Math.sqrt(d2(a, b));

function polyBox(pts: readonly Vec[]): Rect {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

/** Bridson Poisson-disc sampling over a rectangle; deterministic given the stream. */
export function poissonDisc(r: Rect, radius: number, rng: Rng, k = 20): Vec[] {
  const cell = radius / Math.SQRT2;
  const grid = new Map<string, Vec>();
  const key = (p: Vec): string => `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`;
  const out: Vec[] = [];
  const ok = (p: Vec): boolean => {
    if (p[0] < r.minX || p[0] > r.maxX || p[1] < r.minY || p[1] > r.maxY) return false;
    const cx = Math.floor(p[0] / cell), cy = Math.floor(p[1] / cell);
    for (let x = cx - 2; x <= cx + 2; x++)
      for (let y = cy - 2; y <= cy + 2; y++) {
        const q = grid.get(`${x},${y}`);
        if (q !== undefined && d2(p, q) < radius * radius) return false;
      }
    return true;
  };
  const first: Vec = [rng.float(r.minX, r.maxX), rng.float(r.minY, r.maxY)];
  out.push(first);
  grid.set(key(first), first);
  const active = [first];
  while (active.length > 0) {
    const ai = rng.int(0, active.length - 1);
    const a = active[ai]!;
    let placed = false;
    for (let i = 0; i < k; i++) {
      const d = dirOf(rng.float(0, 2 * Math.PI));
      const rr = rng.float(radius, 2 * radius);
      const c: Vec = [a[0] + d[0] * rr, a[1] + d[1] * rr];
      if (!ok(c)) continue;
      out.push(c);
      grid.set(key(c), c);
      active.push(c);
      placed = true;
      break;
    }
    if (!placed) {
      active[ai] = active[active.length - 1]!;
      active.pop();
    }
  }
  return out;
}

/** Traces separated major and minor streamlines over `input.region` (§6.4). */
export function traceStreamlines(input: StreamlineInput, params: Partial<StreamlineParams> = {}): StreamlineResult {
  const P: StreamlineParams = { ...STREAMLINE_DEFAULTS, ...params };
  const h = P.step;
  const region = input.region;
  const obstacles = input.obstacles ?? [];

  const boundaryIdx = new SegmentIndex(50);
  boundaryIdx.addPolygon(region);
  const obstacleIdx = new SegmentIndex(50);
  const obstacleGrid = new SpatialGrid(100);
  obstacles.forEach((o, i) => {
    obstacleIdx.addPolygon(o);
    obstacleGrid.insert(String(i).padStart(8, "0"), polyBox(o.outer));
  });
  for (const b of input.barriers ?? []) obstacleIdx.addPolyline(b);

  const inRegion = (p: Vec): boolean => pointInPolygon(p, region) || boundaryIdx.nearest(p, 0.05) < Infinity;
  const inObstacle = (p: Vec): boolean => {
    for (const k of obstacleGrid.query({ minX: p[0], minY: p[1], maxX: p[0], maxY: p[1] })) if (pointInPolygon(p, obstacles[Number(k)]!)) return true;
    return false;
  };
  /** First crossing of a→b with a boundary or obstacle edge (t ≥ tMin), or null. */
  const crossing = (a: Vec, b: Vec, tMin: number): { t: number; kind: EndKind } | null => {
    let best: { t: number; kind: EndKind } | null = null;
    const bh = boundaryIdx.firstCrossing(a, b);
    if (bh !== null && bh.t >= tMin) best = { t: bh.t, kind: "boundary" };
    const oh = obstacleIdx.firstCrossing(a, b);
    if (oh !== null && oh.t >= tMin && (best === null || oh.t < best.t)) best = { t: oh.t, kind: "obstacle" };
    return best;
  };

  // §6.4 corridor separation: corridor segments in a bucket grid.
  const corr: { a: Vec; b: Vec; u: Vec; hw: number }[] = [];
  const corrCell = 100;
  const corrBuckets = new Map<string, number[]>();
  let corrMaxHw = 0;
  for (const c of input.corridors ?? []) {
    for (let i = 1; i < c.path.length; i++) {
      const a = c.path[i - 1]!, b = c.path[i]!;
      const l = dist(a, b);
      if (l < 1e-9) continue;
      const id = corr.length;
      corr.push({ a, b, u: [(b[0] - a[0]) / l, (b[1] - a[1]) / l], hw: c.halfWidth });
      if (c.halfWidth > corrMaxHw) corrMaxHw = c.halfWidth;
      for (let x = Math.floor(Math.min(a[0], b[0]) / corrCell); x <= Math.floor(Math.max(a[0], b[0]) / corrCell); x++)
        for (let y = Math.floor(Math.min(a[1], b[1]) / corrCell); y <= Math.floor(Math.max(a[1], b[1]) / corrCell); y++) {
          const k = `${x},${y}`;
          let lst = corrBuckets.get(k);
          if (lst === undefined) corrBuckets.set(k, (lst = []));
          lst.push(id);
        }
    }
  }
  const corrCos = cos((P.corridorMaxDeg * Math.PI) / 180);
  /** True when p (reached after s of travel, heading d) runs along a corridor within its separation. `exempt`: the
   *  line was seeded on a ring, avenue or fan node, so its first separation of travel is not tested (§6.4,
   *  Amendment 7); every other line is tested from its seed on. */
  const alongCorridor = (f: Family, p: Vec, d: Vec, s: number, exempt: boolean): boolean => {
    if (corr.length === 0) return false;
    const hwS = f === "major" ? P.halfWidthMajor : P.halfWidthMinor;
    const R = corrMaxHw + hwS + P.corridorGap;
    if (exempt && s < hwS + P.corridorGap) return false;
    const seen = new Set<number>();
    for (let x = Math.floor((p[0] - R) / corrCell); x <= Math.floor((p[0] + R) / corrCell); x++)
      for (let y = Math.floor((p[1] - R) / corrCell); y <= Math.floor((p[1] + R) / corrCell); y++)
        for (const id of corrBuckets.get(`${x},${y}`) ?? []) {
          if (seen.has(id)) continue;
          seen.add(id);
          const c = corr[id]!;
          const sep = c.hw + hwS + P.corridorGap;
          if (exempt && s < sep) continue;
          if (Math.abs(d[0] * c.u[0] + d[1] * c.u[1]) < corrCos) continue;
          const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1];
          const t = Math.max(0, Math.min(1, ((p[0] - c.a[0]) * dx + (p[1] - c.a[1]) * dy) / (dx * dx + dy * dy)));
          if (dist(p, [c.a[0] + dx * t, c.a[1] + dy * t]) < sep) return true;
        }
    return false;
  };

  const dsep = (f: Family): number => (f === "major" ? P.dsepMajor : P.dsepMinor);
  const dtest = (f: Family): number => P.dtestFactor * dsep(f);
  const index: Record<Family, SampleIndex> = { major: new SampleIndex(P.dsepMajor), minor: new SampleIndex(P.dsepMinor) };
  const dirFn = (f: Family, p: Vec): Vec | null => (f === "major" ? input.field.major(p) : input.field.minor(p));
  const lines: Streamline[] = [];
  let nextId = 0;

  const aligned = (v: Vec | null, ref: Vec): Vec | null => (v === null ? null : v[0] * ref[0] + v[1] * ref[1] < 0 ? [-v[0], -v[1]] : v);

  /** One RK4 step of length h from p along the field, oriented like `prev`. */
  function rk4(f: Family, p: Vec, prev: Vec): Vec | null {
    const k1 = aligned(dirFn(f, p), prev);
    if (k1 === null) return null;
    const k2 = aligned(dirFn(f, [p[0] + (h / 2) * k1[0], p[1] + (h / 2) * k1[1]]), k1);
    if (k2 === null) return null;
    const k3 = aligned(dirFn(f, [p[0] + (h / 2) * k2[0], p[1] + (h / 2) * k2[1]]), k1);
    if (k3 === null) return null;
    const k4 = aligned(dirFn(f, [p[0] + h * k3[0], p[1] + h * k3[1]]), k1);
    if (k4 === null) return null;
    const vx = k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0], vy = k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1];
    const l = Math.sqrt(vx * vx + vy * vy);
    if (l < 1e-9) return null;
    return [vx / l, vy / l];
  }

  interface Half {
    pts: Vec[];
    end: EndKind;
    length: number;
  }

  /** Integrates from seed in direction sgn·dir0; samples are indexed with signed arc length. */
  function half(f: Family, id: number, seed: Vec, dir0: Vec, sgn: 1 | -1, budget: number, keys: string[], exempt: boolean): Half {
    const idx = index[f];
    const dt = dtest(f);
    const selfGap = 3 * dt;
    const pts: Vec[] = [seed];
    let p = seed;
    let prev: Vec = [dir0[0] * sgn, dir0[1] * sgn];
    let s = 0;
    let closing = false;
    let lastSeedDist = Infinity;
    for (;;) {
      if (s >= budget) return { pts, end: "length", length: s };
      const d = rk4(f, p, prev);
      if (d === null || Math.abs(prev[0] * d[1] - prev[1] * d[0]) > h / P.minRadius) return { pts, end: "degenerate", length: s };
      let next: Vec = [p[0] + h * d[0], p[1] + h * d[1]];
      const first = pts.length === 1;
      const hit = crossing(p, next, first ? 0.05 / h : 0);
      if (hit !== null) {
        next = [p[0] + (next[0] - p[0]) * hit.t, p[1] + (next[1] - p[1]) * hit.t];
        const step = h * hit.t;
        if (step > 1e-6) {
          s += step;
          pts.push(next);
          keys.push(idx.add(id, sgn * s, next));
        }
        return { pts, end: hit.kind, length: s };
      }
      if (first && (!inRegion(next) || inObstacle(next))) return { pts, end: inObstacle(next) ? "obstacle" : "boundary", length: s };
      const sNext = s + h;
      // Loop closing (forward half only): once back near the seed, close at the closest approach.
      if (sgn === 1 && sNext > selfGap) {
        const ds = dist(next, seed);
        if (!closing && ds < dt) closing = true;
        if (closing && (ds <= h || ds > lastSeedDist)) {
          if (ds <= h) pts.push(next);
          pts.push(seed);
          return { pts, end: "loop", length: s + ds };
        }
        lastSeedDist = ds;
      }
      if (alongCorridor(f, next, d, sNext, exempt)) return { pts, end: "corridor", length: s };
      if (!closing) {
        const near = idx.nearest(next, dt, (sm) => sm.line !== id || Math.abs(sm.s - sgn * sNext) > selfGap);
        if (near !== null) return { pts, end: near.line === id ? "self" : "near", length: s };
      }
      s = sNext;
      p = next;
      prev = d;
      pts.push(next);
      keys.push(idx.add(id, sgn * s, next));
    }
  }

  function seedOk(f: Family, p: Vec): boolean {
    if (!inRegion(p) || inObstacle(p)) return false;
    if (dirFn(f, p) === null) return false;
    return index[f].nearest(p, dsep(f) * (1 - 1e-3)) === null;
  }

  /** `anchored`: seed is a ring, avenue or fan node (priority seed) — keeps the corridor travel exemption. */
  function trace(f: Family, seed: Vec, anchored: boolean): Streamline | null {
    if (!seedOk(f, seed)) return null;
    const d0 = dirFn(f, seed)!;
    const id = nextId;
    const keys = [index[f].add(id, 0, seed)];
    const fwd = half(f, id, seed, d0, 1, P.maxLength, keys, anchored);
    let line: Streamline;
    let length: number;
    if (fwd.end === "loop") {
      line = { id, family: f, points: fwd.pts, closed: true, ends: ["loop", "loop"] };
      length = fwd.length;
    } else {
      const bwd = half(f, id, seed, d0, -1, P.maxLength - fwd.length, keys, anchored);
      line = { id, family: f, points: [...bwd.pts.slice(1).reverse(), ...fwd.pts], closed: false, ends: [bwd.end, fwd.end] };
      length = fwd.length + bwd.length;
    }
    // A line stopped by the corridor separation at both ends within the exempt travel never left the corridor strip
    // (seeded in it, running along it): dropped, or its two joins would cut a strip block (DECISIONS, Step 25b).
    const strip = line.ends[0] === "corridor" && line.ends[1] === "corridor" && length <= 2 * (corrMaxHw + (f === "major" ? P.halfWidthMajor : P.halfWidthMinor) + P.corridorGap) + 2 * h;
    if (strip || length < P.minLength || line.points.length < 2) {
      for (const k of keys) index[f].remove(k);
      return null;
    }
    nextId++;
    lines.push(line);
    return line;
  }

  /** Seeds offset by dsep on both sides of `line`, every dsep/2 of arc. */
  function offsetSeeds(line: Streamline): Vec[] {
    const pts = line.points;
    const D = dsep(line.family);
    const every = D / 2;
    const out: Vec[] = [];
    let acc = every;
    for (let i = 0; i < pts.length; i++) {
      if (i > 0) acc += dist(pts[i - 1]!, pts[i]!);
      if (acc < every) continue;
      acc = 0;
      const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!;
      const tx = b[0] - a[0], ty = b[1] - a[1];
      const l = Math.sqrt(tx * tx + ty * ty);
      if (l === 0) continue;
      const nx = -ty / l, ny = tx / l;
      const p = pts[i]!;
      out.push([p[0] + nx * D, p[1] + ny * D], [p[0] - nx * D, p[1] - ny * D]);
    }
    return out;
  }

  function flood(f: Family, seed: Vec, anchored: boolean): void {
    const first = trace(f, seed, anchored);
    if (first === null) return;
    const queue = offsetSeeds(first);
    for (let qi = 0; qi < queue.length; qi++) {
      const l = trace(f, queue[qi]!, false);
      if (l !== null) queue.push(...offsetSeeds(l));
    }
  }

  // Seeds: priority first, then the Poisson-disc set sorted by distance to the centre.
  const c = input.centre;
  const poisson = poissonDisc(polyBox(region.outer), P.seedSpacing, input.rng)
    .filter((p) => inRegion(p) && !inObstacle(p))
    .sort((a, b) => d2(a, c) - d2(b, c) || a[0] - b[0] || a[1] - b[1]);
  // §6.4 [Amendment 7]: only lines from priority seeds (ring, avenue, fan nodes) keep the corridor travel exemption.
  const nPrio = input.prioritySeeds?.length ?? 0;
  const allSeeds = [...(input.prioritySeeds ?? []), ...poisson];
  for (let i = 0; i < allSeeds.length; i++) {
    flood("major", allSeeds[i]!, i < nPrio);
    flood("minor", allSeeds[i]!, i < nPrio);
  }

  // Lookahead joining: dangling ends within joinDist of another streamline are extended to it.
  const dangling = (k: EndKind): boolean => k === "near" || k === "self" || k === "degenerate" || k === "length";
  for (const line of lines) {
    if (line.closed) continue;
    for (const endI of [0, 1] as const) {
      if (!dangling(line.ends[endI])) continue;
      const pts = line.points;
      const e = endI === 0 ? pts[0]! : pts[pts.length - 1]!;
      const inner = endI === 0 ? pts[1]! : pts[pts.length - 2]!;
      const out: Vec = [e[0] - inner[0], e[1] - inner[1]];
      const keep = (sm: Sample): boolean => sm.line !== line.id && (sm.p[0] - e[0]) * out[0] + (sm.p[1] - e[1]) * out[1] > 0;
      const a = index.major.nearest(e, P.joinDist, keep);
      const b = index.minor.nearest(e, P.joinDist, keep);
      const t = a === null ? b : b === null ? a : d2(b.p, e) < d2(a.p, e) ? b : a;
      if (t === null || d2(t.p, e) === 0) continue;
      const hit = crossing(e, t.p, 0);
      if (hit !== null && hit.t < 1 - 1e-6) continue;
      if (endI === 0) pts.unshift(t.p);
      else pts.push(t.p);
      line.ends[endI] = "joined";
    }
  }

  return { major: lines.filter((l) => l.family === "major"), minor: lines.filter((l) => l.family === "minor") };
}
