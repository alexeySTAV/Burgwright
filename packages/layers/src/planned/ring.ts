// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Ring boulevard centreline (M3a §6.3): the town wall path offset outward (walled), or the offset
// convex hull of the old built area (unwalled, large). Bent clear of landmark lots, simplified,
// smoothed, and cut short of water. Pure geometry; the strategy turns runs into street edges.
import type { Polygon, Vec } from "@burgwright/core/geom";
import { distPointSegment, pointInPolygon } from "@burgwright/core/geom";
import type { Rng } from "@burgwright/core";
import { atan2, sin } from "@burgwright/core/math";
import { chaikin, chaikinRing } from "../geom2/chaikin.ts";
import { rdp } from "../geom2/simplify.ts";
import { convexHull } from "../geom2/util.ts";
import {
  RING_BEND_MAX_M, RING_BEND_SLACK_M, RING_BEND_STEP_M, RING_CHAIKIN_PASSES, RING_LANDMARK_CLEAR_M, RING_MIN_RUN_M, RING_OPEN_NOISE, RING_OPEN_OFFSET_M,
  RING_BEND_SLOPE, RING_PIN_FADE_M, RING_PIN_NEAR_M, RING_PIN_PULL_M, RING_RDP_M, RING_WIDTH_M,
} from "./tuning.ts";

/** One piece of ring centreline. Closed runs do not repeat their first point. */
export interface RingRun {
  pts: Vec[];
  closed: boolean;
}

export interface RingGeometry {
  runs: RingRun[];
  /** Uncut closed offset outlines (for the area the ring encloses). */
  outlines: Polygon[];
}

interface Obstacle {
  poly: Polygon;
  minX: number; minY: number; maxX: number; maxY: number;
}

export interface RingInputs {
  /** Closed or open wall paths (walled town), or null for the unwalled hull ring. */
  walls: { path: readonly Vec[]; closed: boolean }[] | null;
  /** Old built area O (hull ring and the outward direction). */
  old: readonly Polygon[];
  /** Landmark lot / footprint polygons the corridor must clear. */
  landmarks: readonly Polygon[];
  /** Water grown by the stop distance. */
  wetGrown: readonly Polygon[];
  frame: { minX: number; minY: number; maxX: number; maxY: number };
  /** Gate points: the ring passes close to them (INV-P3 needs a junction within 20 m). */
  pins?: readonly Vec[];
  rng: Rng;
}

const bboxOf = (poly: Polygon): Obstacle => {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of poly.outer) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
  return { poly, minX, minY, maxX, maxY };
};

/** Points every ≤ step m along the path (closed paths do not repeat the first point). */
export function densify(pts: readonly Vec[], closed: boolean, step: number): Vec[] {
  const out: Vec[] = [];
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
    const k = Math.max(1, Math.ceil(Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) / step));
    for (let j = 0; j < k; j++) out.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
  }
  if (!closed) out.push([pts[pts.length - 1]![0], pts[pts.length - 1]![1]]);
  return out;
}

/** Unit left normals with a mitre factor (≥ 1, capped at 2) so offsets keep their width at corners. */
function normals(pts: readonly Vec[], closed: boolean): { n: Vec; miter: number }[] {
  const N = pts.length;
  const dir = (i: number): Vec => {
    const a = pts[i]!, b = pts[(i + 1) % N]!;
    const d = Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) || 1;
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  };
  const out: { n: Vec; miter: number }[] = [];
  for (let i = 0; i < N; i++) {
    const hasPrev = closed || i > 0, hasNext = closed || i < N - 1;
    const d1 = hasPrev ? dir((i - 1 + N) % N) : dir(i);
    const d2 = hasNext ? dir(i) : d1;
    let tx = d1[0] + d2[0], ty = d1[1] + d2[1];
    const tl = Math.sqrt(tx * tx + ty * ty);
    if (tl < 1e-6) { tx = d2[0]; ty = d2[1]; } else { tx /= tl; ty /= tl; }
    const n: Vec = [-ty, tx];
    const c = -d1[1] * n[0] + d1[0] * n[1];
    out.push({ n, miter: 1 / Math.max(c, 0.5) });
  }
  return out;
}

function distToPolygon(p: Vec, o: Obstacle, r: number): number {
  if (p[0] < o.minX - r || p[0] > o.maxX + r || p[1] < o.minY - r || p[1] > o.maxY + r) return Infinity;
  if (pointInPolygon(p, o.poly)) return 0;
  let best = Infinity;
  const ring = o.poly.outer;
  for (let i = 0; i < ring.length; i++) best = Math.min(best, distPointSegment(p, ring[i]!, ring[(i + 1) % ring.length]!));
  return best;
}

/**
 * Offsets `pts` by `base(i)` metres to the outward side, adding extra distance where the corridor
 * would otherwise lie within `clear` of a landmark polygon (bend ≤ RING_BEND_MAX_M, smoothed).
 */
function offsetBend(pts: readonly Vec[], closed: boolean, base0: readonly number[], sign: 1 | -1, obstacles: readonly Obstacle[], pins: readonly Vec[] = []): Vec[] {
  // Near a pin the ring hugs the pin (offset pulled in by RING_PIN_PULL_M, no bend), fading over RING_PIN_FADE_M.
  const taper = pts.map((p) => {
    let d = Infinity;
    for (const q of pins) d = Math.min(d, Math.sqrt((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2));
    return Math.min(1, Math.max(0, (d - RING_PIN_NEAR_M) / RING_PIN_FADE_M));
  });
  const base = base0.map((b, i) => b - RING_PIN_PULL_M * (1 - taper[i]!));
  const N = pts.length, nm = normals(pts, closed);
  const clear = RING_WIDTH_M / 2 + RING_LANDMARK_CLEAR_M + RING_BEND_SLACK_M;
  const at = (i: number, d: number): Vec => [pts[i]![0] + sign * nm[i]!.n[0] * d * nm[i]!.miter, pts[i]![1] + sign * nm[i]!.n[1] * d * nm[i]!.miter];
  let extra = new Array<number>(N).fill(0);
  if (obstacles.length > 0) {
    for (let i = 0; i < N; i++) {
      const near = obstacles.filter((o) => pts[i]![0] > o.minX - 140 && pts[i]![0] < o.maxX + 140 && pts[i]![1] > o.minY - 140 && pts[i]![1] < o.maxY + 140);
      if (near.length === 0) continue;
      let e = 0;
      for (; e <= RING_BEND_MAX_M; e += RING_BEND_STEP_M) {
        const p = at(i, base[i]! + e);
        if (near.every((o) => distToPolygon(p, o, clear) >= clear)) break;
      }
      extra[i] = Math.min(e, RING_BEND_MAX_M);
    }
    // A cone (1 m of bend per RING_BEND_SLOPE m along the ring) keeps the bend local and smooth.
    const reach = Math.ceil((RING_BEND_MAX_M * RING_BEND_SLOPE) / 8);
    const raw = extra;
    extra = raw.map((_, i) => {
      let m = 0;
      for (let k = -reach; k <= reach; k++) {
        const j = closed ? (i + k + N) % N : i + k;
        if (j >= 0 && j < N) m = Math.max(m, raw[j]! - (Math.abs(k) * 8) / RING_BEND_SLOPE);
      }
      return Math.max(0, m);
    });
  }
  return pts.map((_, i) => at(i, base[i]! + extra[i]!));
}

const outwardSign = (pts: readonly Vec[], closed: boolean, c: Vec): 1 | -1 => {
  const nm = normals(pts, closed);
  let s = 0;
  for (let i = 0; i < pts.length; i++) s += (pts[i]![0] - c[0]) * nm[i]!.n[0] + (pts[i]![1] - c[1]) * nm[i]!.n[1];
  return s >= 0 ? 1 : -1;
};

function centroidOf(polys: readonly Polygon[]): Vec {
  let sx = 0, sy = 0, n = 0;
  for (const p of polys) for (const v of p.outer) { sx += v[0]; sy += v[1]; n++; }
  return n === 0 ? [0, 0] : [sx / n, sy / n];
}

/** Splits a (dense) closed or open polyline at the points `bad` flags; returns the good runs. */
function cutRuns(pts: readonly Vec[], closed: boolean, bad: (p: Vec) => boolean): RingRun[] {
  const flags = pts.map(bad);
  if (!flags.some(Boolean)) return [{ pts: pts.map((p) => [p[0], p[1]] as Vec), closed }];
  const N = pts.length;
  const runs: RingRun[] = [];
  const start = closed ? flags.indexOf(true) : 0;
  let cur: Vec[] = !closed && !flags[0] ? [pts[0]!] : [];
  const flush = (): void => {
    if (cur.length >= 2) runs.push({ pts: cur, closed: false });
    cur = [];
  };
  for (let k = 1; k <= N; k++) {
    const i = (start + k) % N;
    if (!closed && k === N) break;
    if (flags[i]) flush(); else cur.push(pts[i]!);
  }
  flush();
  return runs;
}

const runLen = (pts: readonly Vec[]): number => {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.sqrt((pts[i]![0] - pts[i - 1]![0]) ** 2 + (pts[i]![1] - pts[i - 1]![1]) ** 2);
  return s;
};

/** Ring centreline runs for the inputs (§6.3). */
export function buildRing(inp: RingInputs): RingGeometry {
  const obstacles = inp.landmarks.map(bboxOf);
  const wet = inp.wetGrown.map(bboxOf);
  const f = inp.frame;
  const bad = (p: Vec): boolean => {
    if (p[0] < f.minX + 2 || p[0] > f.maxX - 2 || p[1] < f.minY + 2 || p[1] > f.maxY - 2) return true;
    // Where bending could not clear a landmark lot, the ring is left open (a gap) rather than overlap it.
    for (const o of obstacles) if (distToPolygon(p, o, RING_WIDTH_M / 2 + 1) < RING_WIDTH_M / 2 + 1) return true;
    for (const o of wet) if (p[0] >= o.minX && p[0] <= o.maxX && p[1] >= o.minY && p[1] <= o.maxY && pointInPolygon(p, o.poly)) return true;
    return false;
  };
  const centre = centroidOf(inp.old);
  const raw: { pts: Vec[]; closed: boolean }[] = [];
  if (inp.walls !== null) {
    for (const w of inp.walls) {
      const dense = densify(w.path, w.closed, 8);
      if (dense.length < 3) continue;
      const sign = outwardSign(dense, w.closed, centre);
      raw.push({ pts: offsetBend(dense, w.closed, dense.map(() => RING_WIDTH_M / 2), sign, obstacles, inp.pins), closed: w.closed });
    }
  } else {
    const hull = convexHull(inp.old.flatMap((p) => p.outer));
    if (hull.length >= 3) {
      const dense = densify(hull, true, 10);
      const rm = dense.reduce((s, p) => s + Math.sqrt((p[0] - centre[0]) ** 2 + (p[1] - centre[1]) ** 2), 0) / dense.length;
      const ph = [inp.rng.next() * 6.283, inp.rng.next() * 6.283, inp.rng.next() * 6.283];
      const base = dense.map((p) => {
        const th = atan2(p[1] - centre[1], p[0] - centre[0]);
        const v = (sin(2 * th + ph[0]!) + 0.6 * sin(3 * th + ph[1]!) + 0.4 * sin(5 * th + ph[2]!)) / 2 + 0.5; // 0..1 roughly
        return RING_OPEN_OFFSET_M + RING_OPEN_NOISE * rm * Math.min(1, Math.max(0, v));
      });
      raw.push({ pts: offsetBend(dense, true, base, outwardSign(dense, true, centre), obstacles), closed: true });
    }
  }
  const outlines: Polygon[] = [];
  const runs: RingRun[] = [];
  for (const r of raw) {
    if (r.closed) outlines.push({ outer: r.pts.map((p) => [p[0], p[1]] as Vec) });
    // RDP and Chaikin, then a dense pass to cut the line short of water and the frame.
    let sm: Vec[];
    if (r.closed) sm = chaikinRing(rdp([...r.pts, r.pts[0]!], RING_RDP_M).slice(0, -1), RING_CHAIKIN_PASSES);
    else sm = chaikin(rdp(r.pts, RING_RDP_M), RING_CHAIKIN_PASSES);
    const dense = densify(sm, r.closed, 3);
    for (const run of cutRuns(dense, r.closed, bad)) {
      const pts = run.closed ? run.pts : rdp(run.pts, 0.3);
      if (run.closed ? true : runLen(pts) >= RING_MIN_RUN_M) runs.push({ pts: run.closed ? rdp([...pts, pts[0]!], 0.3).slice(0, -1) : pts, closed: run.closed });
    }
  }
  return { runs, outlines };
}

// ---- projection on runs ----------------------------------------------------------------------------

export interface RunIndex {
  run: RingRun;
  /** Vertices of the walkable polyline (closed runs repeat the first point). */
  pl: Vec[];
  cum: number[];
}

export function indexRun(run: RingRun): RunIndex {
  const pl = run.closed ? [...run.pts, run.pts[0]!] : run.pts;
  const cum = [0];
  for (let i = 1; i < pl.length; i++) cum.push(cum[i - 1]! + Math.sqrt((pl[i]![0] - pl[i - 1]![0]) ** 2 + (pl[i]![1] - pl[i - 1]![1]) ** 2));
  return { run, pl, cum };
}

export interface RunHit { run: number; s: number; pt: Vec; d: number }

/** Nearest point on any run to p. */
export function nearestOnRuns(runs: readonly RunIndex[], p: Vec): RunHit | null {
  let best: RunHit | null = null;
  runs.forEach((r, k) => {
    for (let i = 1; i < r.pl.length; i++) {
      const a = r.pl[i - 1]!, b = r.pl[i]!;
      const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
      const t = L2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
      const x = a[0] + t * dx, y = a[1] + t * dy, d = Math.sqrt((p[0] - x) ** 2 + (p[1] - y) ** 2);
      if (best === null || d < best.d) best = { run: k, s: r.cum[i - 1]! + t * (r.cum[i]! - r.cum[i - 1]!), pt: [x, y], d };
    }
  });
  return best;
}

/** The polyline of run `r` from arclength s0 to s1 (closed runs wrap when s1 < s0). */
export function subPath(r: RunIndex, s0: number, s1: number): Vec[] {
  const total = r.cum[r.cum.length - 1]!;
  const pointAt = (s: number): { p: Vec; i: number } => {
    let i = 1;
    while (i < r.cum.length - 1 && r.cum[i]! < s) i++;
    const a = r.pl[i - 1]!, b = r.pl[i]!, seg = r.cum[i]! - r.cum[i - 1]! || 1;
    const t = Math.max(0, Math.min(1, (s - r.cum[i - 1]!) / seg));
    return { p: [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])], i };
  };
  const walk = (a: number, b: number): Vec[] => {
    const A = pointAt(a), B = pointAt(b);
    const out: Vec[] = [A.p];
    for (let i = A.i; i < B.i; i++) out.push(r.pl[i]!);
    out.push(B.p);
    return out;
  };
  if (s1 >= s0) return walk(s0, s1);
  const first = walk(s0, total), second = walk(0, s1);
  return [...first, ...second.slice(1)];
}

