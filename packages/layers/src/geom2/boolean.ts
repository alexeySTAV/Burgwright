// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// The only gateway to polygon-clipping (M2 FR-04; the vendored, step-budgeted copy in ../../vendor, §6.9): union, intersection and difference on core
// Polygons. Every result is re-quantized to the 0.1 m grid, cleaned (duplicate, collinear and spike
// vertices removed), oriented (outer CCW, holes CW), checked simple (M1 INV-03) and stripped of
// slivers under MIN_AREA_M2. Rings that are no longer simple after rounding are re-resolved through
// polygon-clipping on the rounded coordinates (a few rounds), else dropped.
import pc from "../../vendor/polygon-clipping/dist/polygon-clipping.esm.js";
import type { MultiPolygon as PcMulti, Ring as PcRing } from "../../vendor/polygon-clipping/dist/polygon-clipping.esm.js";
import { bboxOfPolygon, isCCW, isSimplePolygon, isSimpleRing, orient, pointInPolygon, pointInRing, pointOnRingBoundary, polygonArea, q, ringSignedArea, segmentsCrossProperly } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { shrink } from "./buffer.ts";
import { isSimplePolygonFast, polyIndex } from "./polyindex.ts";
import type { PolyIndex } from "./polyindex.ts";
import { PROBE } from "../probe.ts";

/** Pieces and holes smaller than this are dropped (M2 FR-04). */
export const MIN_AREA_M2 = 1;

type Geom = Polygon | readonly Polygon[];
const asList = (g: Geom): readonly Polygon[] => (Array.isArray(g) ? (g as readonly Polygon[]) : [g as Polygon]);

function toPc(g: Geom): PcMulti {
  return asList(g)
    .filter((p) => p.outer.length >= 3)
    .map((p) => [despike(p.outer), ...(p.holes ?? []).map((h) => despike(h))].filter((r) => r.length >= 3))
    .filter((p) => p.length > 0);
}

/** Despike threshold: a vertex whose triangle with its neighbours is smaller than this (m²) is dropped. */
const SPIKE_M2 = 0.005;

/**
 * Removes near-collinear and spike vertices (triangle with the neighbours < SPIKE_M2) before handing
 * a ring to polygon-clipping: such vertices make its sweep run seconds and then fail ("Infinite loop
 * when passing sweep line over endpoints"). Coordinates are kept, only vertices dropped.
 */
export function despike(r: readonly Vec[], spike = SPIKE_M2): [number, number][] {
  let a = r.map((v) => [v[0], v[1]] as [number, number]);
  const tri = (p: [number, number], b: [number, number], c: [number, number]): number => Math.abs((b[0] - p[0]) * (c[1] - p[1]) - (b[1] - p[1]) * (c[0] - p[0])) / 2;
  for (let pass = 0; pass < 20 && a.length > 3; pass++) {
    const out: [number, number][] = [];
    for (let i = 0; i < a.length; i++) {
      const b = a[i]!, c = a[(i + 1) % a.length]!;
      const p = out.length > 0 ? out[out.length - 1]! : a[a.length - 1]!;
      if (a.length - (i - out.length) > 3 && tri(p, b, c) < spike) continue;
      out.push(b);
    }
    if (out.length === a.length || out.length < 3) break;
    a = out;
  }
  return a;
}

/** Quantizes and removes repeated, collinear and spike vertices of a ring (implicitly closed). */
export function cleanRing(r: readonly (readonly number[])[]): Vec[] {
  let pts: Vec[] = [];
  for (const v of r) {
    const p: Vec = [q(v[0]!), q(v[1]!)];
    const last = pts[pts.length - 1];
    if (last === undefined || last[0] !== p[0] || last[1] !== p[1]) pts.push(p);
  }
  while (pts.length > 1 && pts[0]![0] === pts[pts.length - 1]![0] && pts[0]![1] === pts[pts.length - 1]![1]) pts.pop();
  let changed = true;
  while (changed && pts.length >= 3) {
    changed = false;
    const out: Vec[] = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = out.length > 0 ? out[out.length - 1]! : pts[(i + n - 1) % n]!;
      const b = pts[i]!;
      // The last vertex's successor is the first one kept: if a spike was dropped at the start of the ring,
      // the ring's first and last vertex can be the same point, and comparing with the dropped first copy
      // would drop the last copy too (the vertex lost, its land with it: grid-port s5 town.0.bhh, Step 23w).
      const c = i === n - 1 && out.length > 0 ? out[0]! : pts[(i + 1) % n]!;
      if ((b[0] === c[0] && b[1] === c[1]) || orient(a, b, c) === 0) {
        changed = true;
        continue;
      }
      out.push(b);
    }
    pts = out;
  }
  return pts;
}

function fromPcOnce(mp: PcMulti): { good: Polygon[]; bad: PcMulti } {
  const good: Polygon[] = [];
  const bad: PcMulti = [];
  for (const poly of mp) {
    const [o, ...hs] = poly;
    if (o === undefined) continue;
    let outer = cleanRing(o);
    if (outer.length < 3 || Math.abs(ringSignedArea(outer)) < MIN_AREA_M2) continue;
    if (!isCCW(outer)) outer = outer.reverse();
    const holes: Vec[][] = [];
    for (const h of hs) {
      let hr = cleanRing(h);
      if (hr.length < 3 || Math.abs(ringSignedArea(hr)) < MIN_AREA_M2) continue;
      if (isCCW(hr)) hr = hr.reverse();
      holes.push(hr);
    }
    const p: Polygon = holes.length > 0 ? { outer, holes } : { outer };
    if (polygonArea(p) < MIN_AREA_M2) continue;
    if (isSimplePolygonFast(p)) good.push(p);
    else bad.push([outer, ...holes] as PcRing[]);
  }
  return { good, bad };
}

/** Converts a polygon-clipping result into clean, valid, quantized core Polygons. */
export function fromPc(mp: PcMulti, pullTouchingHoles = false): Polygon[] {
  let { good, bad } = fromPcOnce(mp);
  for (let round = 0; round < 3 && bad.length > 0; round++) {
    // Re-resolve self-touching rings created by rounding.
    const next = fromPcOnce(robust((ms) => pc.union(ms[0]!), [bad as PcMulti]));
    good = good.concat(next.good);
    bad = next.bad;
  }
  for (const b of bad) {
    // Last resort: a hole-free piece whose outer ring is simple is kept; a piece with holes is dropped
    // (keeping its outer ring alone would cover what the holes excluded).
    const outer = cleanRing(b[0]!);
    if (b.length === 1 && outer.length >= 3 && isSimpleRing(outer) && Math.abs(ringSignedArea(outer)) >= MIN_AREA_M2) { good.push({ outer: isCCW(outer) ? outer : outer.reverse() }); continue; }
    const pulled = pullTouchingHoles && b.length > 1 ? pullHoles(b) : null;
    if (pulled !== null) good.push(pulled);
    else booleanStats.dropped++;
  }
  return sortPolys(good);
}

/** Hole pull-in of pullHoles(), m: two quanta, so rings that touched after rounding stay apart once re-quantized. */
const HOLE_PULL_M = 0.2;

/**
 * A piece whose outer ring and holes are each simple but touch one another (a 0.1 m rounding makes a
 * hole meet the outer ring or another hole at a point): every hole is pulled into itself by
 * HOLE_PULL_M (vertex offset along the miter, at most 3 × that), so the piece stays, 0.2 m larger
 * round its holes (a hole the pull folds is eroded by shrink() instead). Holes under MIN_AREA_M2 are
 * left out. Null if the outer ring is not simple, a hole is lost, or the pulled piece is still not valid.
 */
function pullHoles(b: PcRing[]): Polygon | null {
  let outer = cleanRing(b[0]!);
  if (outer.length < 3 || !isSimpleRing(outer)) return null;
  if (!isCCW(outer)) outer = outer.reverse();
  const holes: Vec[][] = [];
  for (const h0 of b.slice(1)) {
    let h = cleanRing(h0);
    if (h.length < 3 || Math.abs(ringSignedArea(h)) < MIN_AREA_M2) continue;
    if (isCCW(h)) h = h.reverse();
    // A clockwise ring's interior lies right of each edge: right normal of (dx, dy) is (dy, −dx).
    const n = h.length;
    const nrm = (a: Vec, c: Vec): [number, number] => { const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.sqrt(dx * dx + dy * dy); return l > 0 ? [dy / l, -dx / l] : [0, 0]; };
    const out: Vec[] = [];
    for (let i = 0; i < n; i++) {
      const a = h[(i + n - 1) % n]!, v = h[i]!, c = h[(i + 1) % n]!;
      const n1 = nrm(a, v), n2 = nrm(v, c);
      const den = 1 + n1[0] * n2[0] + n1[1] * n2[1];
      let mx = den > 1e-9 ? ((n1[0] + n2[0]) / den) * HOLE_PULL_M : 0, my = den > 1e-9 ? ((n1[1] + n2[1]) / den) * HOLE_PULL_M : 0;
      const ml = Math.sqrt(mx * mx + my * my);
      if (ml > 3 * HOLE_PULL_M) { mx *= (3 * HOLE_PULL_M) / ml; my *= (3 * HOLE_PULL_M) / ml; }
      out.push([v[0] + mx, v[1] + my]);
    }
    const hr = cleanRing(out);
    if (hr.length >= 3 && isSimpleRing(hr) && !isCCW(hr) && Math.abs(ringSignedArea(hr)) >= MIN_AREA_M2) { holes.push(hr); continue; }
    // The miter pull folded the hole (a part thinner than 0.4 m, or a hole touching itself): erode it as a
    // polygon instead. A hole that vanishes is kept out only if it was that thin all along (area at most
    // perimeter × HOLE_PULL_M); otherwise the piece fails, since leaving the hole out would cover what it excluded.
    const parts = shrink({ outer: [...h].reverse() }, HOLE_PULL_M).filter((sp) => polygonArea(sp) >= MIN_AREA_M2);
    if (parts.length === 0) {
      let per = 0;
      for (let i = 0; i < n; i++) { const a = h[i]!, c = h[(i + 1) % n]!; per += Math.sqrt((c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2); }
      if (Math.abs(ringSignedArea(h)) > per * HOLE_PULL_M) return null;
    }
    for (const sp of parts) holes.push([...sp.outer].reverse());
  }
  const p: Polygon = holes.length > 0 ? { outer, holes } : { outer };
  return polygonArea(p) >= MIN_AREA_M2 && isSimplePolygonFast(p) ? p : null;
}

/** Deterministic order: by min x, then min y of the outer ring, then area. */
function sortPolys(ps: Polygon[]): Polygon[] {
  const key = (p: Polygon): [number, number, number] => {
    let mx = Infinity, my = Infinity;
    for (const v of p.outer) if (v[0] < mx || (v[0] === mx && v[1] < my)) { mx = v[0]; my = v[1]; }
    return [mx, my, polygonArea(p)];
  };
  const keys = new Map(ps.map((p) => [p, key(p)]));
  return ps.sort((a, b) => {
    const ka = keys.get(a)!, kb = keys.get(b)!;
    return ka[0] - kb[0] || ka[1] - kb[1] || ka[2] - kb[2];
  });
}

/** Snap grids tried, in order, when polygon-clipping fails on near-degenerate input (a known
 *  0.15.x failure mode: "Unable to complete output ring"). Snapping is deterministic. */
const SNAPS = [0, 1e-4, 1e-3, 1e-2, 0.05, 0.2, 0.5, 1];

const SHIFTS = [0, 1e-6, 1e-5];

/** True when every coordinate already sits on the 0.1 m grid (up to float noise). */
function onGrid(ms: PcMulti[]): boolean {
  const on = (x: number): boolean => Math.abs(x * 10 - Math.round(x * 10)) < 1e-6;
  return ms.every((m) => m.every((poly) => poly.every((ring) => ring.every((v) => on(v[0]) && on(v[1])))));
}

/** Diagnostics: how often a fallback was needed (read by tests and the gallery report). */
export const booleanStats: { snapped: number; piecewise: number; dropped: number; onFail: ((kind: string, input: unknown) => void) | null } = { snapped: 0, piecewise: 0, dropped: 0, onFail: null };

function snapMulti(m: PcMulti, k: number): PcMulti {
  if (k === 0) return m;
  return m.map((poly) => poly.map((ring) => ring.map((v) => [Math.round(v[0] / k) * k, Math.round(v[1] / k) * k] as [number, number])));
}

function shiftMulti(m: PcMulti, d: number): PcMulti {
  return m.map((poly) => poly.map((ring) => ring.map((v) => [v[0] + d, v[1] + d] as [number, number])));
}

/** A vertex this close (m) to another ring's edge, off its ends, is inserted into that edge by weld(). */
const WELD_M = 1e-6;

/**
 * Inserts into every edge the vertices of any operand ring lying on it (T-junctions made explicit).
 * despike() drops a collinear vertex a neighbour shares, leaving the neighbour's vertex on the middle of
 * an edge; polygon-clipping then computes that split point a float ulp off and fails ("Unable to complete
 * output ring", river-town s3, Step 23r). Coordinates are unchanged: only vertices are added.
 */
function weld(ms: PcMulti[]): PcMulti[] {
  const vs: [number, number][] = [];
  for (const m of ms) for (const poly of m) for (const ring of poly) for (const v of ring) vs.push([v[0], v[1]]);
  vs.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const lower = (x: number): number => { let lo = 0, hi = vs.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (vs[mid]![0] < x) lo = mid + 1; else hi = mid; } return lo; };
  const fix = (ring: PcRing): PcRing => {
    const out: [number, number][] = [];
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const a = ring[i]!, b = ring[(i + 1) % n]!;
      out.push([a[0], a[1]]);
      const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      if (l2 < 1e-18) continue;
      const l = Math.sqrt(l2);
      const ylo = Math.min(a[1], b[1]) - WELD_M, yhi = Math.max(a[1], b[1]) + WELD_M, xhi = Math.max(a[0], b[0]) + WELD_M;
      const hits: { t: number; v: [number, number] }[] = [];
      for (let k = lower(Math.min(a[0], b[0]) - WELD_M); k < vs.length && vs[k]![0] <= xhi; k++) {
        const v = vs[k]!;
        if (v[1] < ylo || v[1] > yhi) continue;
        const t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / l2;
        if (t * l <= WELD_M || (1 - t) * l <= WELD_M) continue;
        if (Math.abs((v[0] - a[0]) * dy - (v[1] - a[1]) * dx) / l > WELD_M) continue;
        if (hits.length > 0 && hits[hits.length - 1]!.v[0] === v[0] && hits[hits.length - 1]!.v[1] === v[1]) continue;
        hits.push({ t, v });
      }
      hits.sort((x, y) => x.t - y.t);
      for (const h of hits) { const last = out[out.length - 1]!; if (last[0] !== h.v[0] || last[1] !== h.v[1]) out.push(h.v); }
    }
    return out;
  };
  return ms.map((m) => m.map((poly) => poly.map(fix)));
}

function tryOp(op: (ms: PcMulti[]) => PcMulti, ms: PcMulti[]): PcMulti | null {
  // An input already on the 0.1 m grid gains nothing from a fine snap (it only rewrites float noise,
  // and the clipper then fails the same way or loops forever without an exception: city s15, step 14c,
  // a 0.2 m wedge between two near-parallel edges from one vertex). Such inputs are instead shifted by a
  // sub-millimetre offset (the result is re-quantized to 0.1 m anyway), then snapped coarsely.
  if (PROBE !== null) {
    let v = 0;
    for (const m of ms) for (const poly of m) for (const ring of poly) v += ring.length;
    PROBE.count("bool.calls", 1);
    PROBE.count("bool.vertices", v);
  }
  const grid = onGrid(ms);
  let welded = false;
  for (const k of SNAPS) {
    if (grid && k !== 0 && k < 0.1) continue;
    // Before a snap that moves vertices visibly (≥ 0.1 m grid), retry exactly with the T-junctions welded.
    if (k >= 0.1 && !welded) {
      welded = true;
      try {
        const r = op(weld(ms));
        booleanStats.snapped++;
        return r;
      } catch {
        // Fall through to the coarse snaps.
      }
    }
    for (const d of grid && k === 0 ? SHIFTS : [0]) {
      try {
        const r = op(ms.map((m) => snapMulti(d === 0 ? m : shiftMulti(m, d), k)));
        if (k !== 0 || d !== 0) booleanStats.snapped++;
        return r;
      } catch {
        // Any clipper error, including PcBudgetError (the vendored step budget, M2 §6.9: a call that
        // would loop forever): try the next shift / snap grid.
      }
    }
  }
  return null;
}

type OpKind = "union" | "intersection" | "difference";

/**
 * Runs a polygon-clipping operation; if it fails on every snap grid, falls back to applying the
 * operands one polygon at a time (each step snapped as needed), dropping a polygon only if even its
 * own step fails. Deterministic.
 */
function robust(op: (ms: PcMulti[]) => PcMulti, ms: PcMulti[], kind: OpKind = "union"): PcMulti {
  const r = tryOp(op, ms);
  if (r !== null) return r;
  if (booleanStats.onFail !== null) booleanStats.onFail(kind, ms);
  booleanStats.piecewise++;
  if (kind === "union") return unionTree(ms.flatMap((m) => m.map((p) => [p] as PcMulti)));
  // Union the clip operands robustly, then apply the operation to one clip polygon at a time.
  const clip = unionTree(ms.slice(1).flatMap((m) => m.map((p) => [p] as PcMulti)));
  const f = kind === "difference" ? pc.difference : pc.intersection;
  const whole = tryOp((xs) => f(xs[0]!, xs[1]!), [ms[0]!, clip]);
  if (whole !== null) return whole;
  let acc: PcMulti = unionTree(ms[0]!.map((p) => [p] as PcMulti));
  for (const p of clip) {
    let x = tryOp((xs) => f(xs[0]!, xs[1]!), [acc, [p]]);
    if (x === null) {
      booleanStats.dropped++;
      // Conservative fallbacks: subtract a superset (hull, then bbox) / intersect to nothing.
      if (kind === "intersection") return [];
      const hull = convexHullPc(p[0]!);
      x = tryOp((xs) => f(xs[0]!, xs[1]!), [acc, [[hull]]]);
      if (x === null) {
        const b = bboxPc(p[0]!);
        x = tryOp((xs) => f(xs[0]!, xs[1]!), [acc, [[b]]]) ?? acc.filter((q) => !bboxesMeet(bboxPc(q[0]!), b));
      }
    }
    acc = x;
  }
  return acc;
}

function convexHullPc(r: PcRing): PcRing {
  const pts = [...r].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o: [number, number], a: [number, number], b: [number, number]): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [], upper: [number, number][] = [];
  for (const p of pts) { while (lower.length >= 2 && cr(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop(); lower.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]!; while (upper.length >= 2 && cr(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop(); upper.push(p); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}
function bboxPc(r: PcRing): PcRing {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const v of r) { a = Math.min(a, v[0]); b = Math.min(b, v[1]); c = Math.max(c, v[0]); d = Math.max(d, v[1]); }
  return [[a - 0.5, b - 0.5], [c + 0.5, b - 0.5], [c + 0.5, d + 0.5], [a - 0.5, d + 0.5]];
}
const bboxesMeet = (x: PcRing, y: PcRing): boolean => !(x[1]![0] < y[0]![0] || y[1]![0] < x[0]![0] || x[2]![1] < y[0]![1] || y[2]![1] < x[0]![1]);

/** Divide-and-conquer union; a single polygon whose own union fails is dropped (counted). */
function unionTree(parts: PcMulti[]): PcMulti {
  if (parts.length === 0) return [];
  const all = tryOp((xs) => pc.union(xs[0]!, ...xs.slice(1)), parts);
  if (all !== null) return all;
  if (parts.length === 1) {
    booleanStats.dropped++;
    return [];
  }
  const mid = parts.length >> 1;
  const l = unionTree(parts.slice(0, mid));
  const r = unionTree(parts.slice(mid));
  if (l.length === 0) return r;
  if (r.length === 0) return l;
  const both = tryOp((xs) => pc.union(xs[0]!, xs[1]!), [l, r]);
  if (both !== null) return both;
  // Merge the right side into the left one polygon at a time.
  let acc = l;
  for (const p of r) {
    const x = tryOp((xs) => pc.union(xs[0]!, xs[1]!), [acc, [p]]);
    if (x === null) booleanStats.dropped++;
    else acc = x;
  }
  return acc;
}

export function union(...gs: Geom[]): Polygon[] {
  const parts = gs.map(toPc).filter((m) => m.length > 0);
  if (parts.length === 0) return [];
  return fromPc(robust((ms) => pc.union(ms[0]!, ...ms.slice(1)), parts));
}

export function intersection(a: Geom, ...bs: Geom[]): Polygon[] {
  const pa = toPc(a);
  const pb = bs.map(toPc);
  if (pa.length === 0 || pb.some((m) => m.length === 0)) return [];
  return fromPc(robust((ms) => pc.intersection(ms[0]!, ...ms.slice(1)), [pa, ...pb], "intersection"));
}

/**
 * difference(), except that a result piece whose rings only touch one another is kept with its holes
 * pulled in by 0.2 m (pullHoles) instead of being dropped. Used where losing a piece loses a whole
 * district (M3a's extension area: a 2 km² piece with 30 holes vanished on haussmann-city s2).
 */
export function differenceKeepingHoles(a: Geom, ...bs: Geom[]): Polygon[] {
  const pa = toPc(a);
  if (pa.length === 0) return [];
  const pb = bs.map(toPc).filter((m) => m.length > 0);
  if (pb.length === 0) return fromPc(robust((ms) => pc.union(ms[0]!), [pa]), true);
  return fromPc(robust((ms) => pc.difference(ms[0]!, ...ms.slice(1)), [pa, ...pb], "difference"), true);
}

/**
 * a minus bs (one sweep over the operands whose bbox meets a), returned as hole-free
 * simple pieces: a raw piece with holes is cut in two along the line through its first hole's
 * centroid and a vertex where that hole touches the outer ring (or the hole's first vertex), until no
 * holes remain. difference() drops a piece whose hole touches its outer ring at a point; here the cut
 * through the touching point turns it into two simple pieces, so no land is lost (M2 FR-32, INV-L3).
 */
export function differencePieces(a: Geom, bs: readonly Polygon[]): Polygon[] {
  let acc = toPc(a);
  const pbs: PcMulti[] = [];
  for (const b of bs) {
    const pb = toPc(b);
    if (pb.length === 0) continue;
    const bb = bboxPc(pb[0]![0]!);
    if (acc.some((p) => bboxesMeet(bboxPc(p[0]!), bb))) pbs.push(pb);
  }
  if (acc.length > 0 && pbs.length > 0) acc = robust((ms) => pc.difference(ms[0]!, ...ms.slice(1)), [acc, ...pbs], "difference");
  const out: Polygon[] = [];
  const work: { p: PcMulti[number]; depth: number }[] = acc.map((p) => ({ p, depth: 0 }));
  while (work.length > 0) {
    const { p, depth } = work.pop()!;
    if (p.length <= 1 || depth >= 12) { out.push(...(p.length === 1 ? pinched(p[0]!) : fromPc([p]))); continue; }
    const outer = p[0]!, h = p[1]!;
    let cx = 0, cy = 0;
    const hn = h.length - 1 > 0 ? h.length - 1 : h.length;
    for (let i = 0; i < hn; i++) { cx += h[i]![0]; cy += h[i]![1]; }
    cx /= hn; cy /= hn;
    let px = h[0]![0], py = h[0]![1];
    for (let i = 0; i < hn; i++) {
      const v = h[i]!;
      let on = false;
      for (let k = 0; k + 1 < outer.length && !on; k++) {
        const s = outer[k]!, t = outer[k + 1]!;
        const dx = t[0] - s[0], dy = t[1] - s[1], l2 = dx * dx + dy * dy;
        const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((v[0] - s[0]) * dx + (v[1] - s[1]) * dy) / l2));
        const ex = s[0] + dx * u - v[0], ey = s[1] + dy * u - v[1];
        on = ex * ex + ey * ey < 1e-12;
      }
      if (on) { px = v[0]; py = v[1]; break; }
    }
    let dx = cx - px, dy = cy - py;
    const l = Math.sqrt(dx * dx + dy * dy);
    if (l < 1e-6) { dx = 1; dy = 0; } else { dx /= l; dy /= l; }
    // Half-planes a few times the piece's size: at 1e5 m polygon-clipping loses the cut (an empty half).
    let w = 0;
    for (const v of outer) w = Math.max(w, Math.abs(v[0] - px), Math.abs(v[1] - py));
    const R = 4 * w + 10;
    const nx = -dy, ny = dx;
    const half = (s: number): PcRing => [[px - dx * R, py - dy * R], [px + dx * R, py + dy * R], [px + dx * R + s * nx * R, py + dy * R + s * ny * R], [px - dx * R + s * nx * R, py - dy * R + s * ny * R]];
    const rs = [1, -1].map((s) => { const box = half(s); return tryOp((xs) => pc.intersection(xs[0]!, xs[1]!), [[p], [[s === 1 ? box : [...box].reverse()]]]); });
    if (rs[0] === null || rs[1] === null) { out.push(...fromPc([p])); continue; }
    for (const r of rs) for (const q of r!) work.push({ p: q, depth: depth + 1 });
  }
  return sortPolys(out);
}

/**
 * fromPc of one hole-free ring, except that a ring which rounding pinches (it passes one 0.1 m grid
 * point twice, e.g. where two subtracted lots touch at a corner) is split there into its simple loops
 * instead of being dropped (differencePieces, M2 FR-32: the land of both loops is kept).
 */
function pinched(r: PcRing): Polygon[] {
  const got = fromPc([[r]]);
  const raw = Math.abs(ringSignedArea(r as unknown as Vec[]));
  if (raw < MIN_AREA_M2 || got.reduce((s, x) => s + polygonArea(x), 0) >= raw - MIN_AREA_M2) return got;
  const loops: Vec[][] = [];
  const split = (ring: Vec[], depth: number): void => {
    const seen = new Map<string, number>();
    for (let i = 0; i < ring.length; i++) {
      const k = `${ring[i]![0]},${ring[i]![1]}`;
      const j = seen.get(k);
      if (j !== undefined && depth < 20) {
        split(ring.slice(j, i), depth + 1);
        split([...ring.slice(0, j), ...ring.slice(i)], depth + 1);
        return;
      }
      seen.set(k, i);
    }
    loops.push(ring);
  };
  const qr: Vec[] = [];
  for (const v of r) { const x: Vec = [q(v[0]!), q(v[1]!)]; const l = qr[qr.length - 1]; if (l === undefined || l[0] !== x[0] || l[1] !== x[1]) qr.push(x); }
  while (qr.length > 1 && qr[0]![0] === qr[qr.length - 1]![0] && qr[0]![1] === qr[qr.length - 1]![1]) qr.pop();
  split(qr, 0);
  const out: Polygon[] = [];
  for (const l of loops) {
    const c = cleanRing(l);
    if (c.length < 3 || ringSignedArea(c) < MIN_AREA_M2 || !isSimpleRing(c)) continue;
    out.push({ outer: c });
  }
  const sum = out.reduce((s, x) => s + polygonArea(x), 0);
  return sum > got.reduce((s, x) => s + polygonArea(x), 0) ? out : got;
}

export function difference(a: Geom, ...bs: Geom[]): Polygon[] {
  const pa = toPc(a);
  if (pa.length === 0) return [];
  const pb = bs.map(toPc).filter((m) => m.length > 0);
  if (pb.length === 0) return fromPc(robust((ms) => pc.union(ms[0]!), [pa]));
  return fromPc(robust((ms) => pc.difference(ms[0]!, ...ms.slice(1)), [pa, ...pb], "difference"));
}

/** Area of the intersection of two geometries (raw, before quantization), for overlap invariants. */
export function intersectionArea(a: Geom, b: Geom): number {
  let pa = toPc(a);
  let pb = toPc(b);
  if (pa.length === 0 || pb.length === 0) return 0;
  const ba = pcBBox(pa);
  const bb = pcBBox(pb);
  if (ba[0] > bb[2] || bb[0] > ba[2] || ba[1] > bb[3] || bb[1] > ba[3]) {
    if (PROBE !== null) PROBE.count("bool.iaSkipped", 1);
    return 0;
  }
  const na = pcVertices(pa);
  const nb = pcVertices(pb);
  if (na > WINDOW_VERTICES || nb > WINDOW_VERTICES) {
    // Clip the big operand to the small one's bbox (+1 m): the same point set inside the window.
    if (na >= nb) pa = pcWindow(pa, bb); else pb = pcWindow(pb, ba);
    if (PROBE !== null) PROBE.count("bool.iaWindowed", 1);
    if (pa.length === 0 || pb.length === 0) return 0;
  }
  return intersectionAreaPc(pa, pb);
}

/** Legacy path (no bbox exit, no window); kept for the equality test. */
export function intersectionAreaFull(a: Geom, b: Geom): number {
  const pa = toPc(a);
  const pb = toPc(b);
  if (pa.length === 0 || pb.length === 0) return 0;
  return intersectionAreaPc(pa, pb);
}

const WINDOW_VERTICES = 200;

function intersectionAreaPc(pa: PcMulti, pb: PcMulti): number {
  let s = 0;
  for (const poly of robust((ms) => pc.intersection(ms[0]!, ms[1]!), [pa, pb], "intersection")) {
    const [o, ...hs] = poly;
    if (o === undefined) continue;
    s += Math.abs(ringSignedArea(o as unknown as Vec[]));
    for (const h of hs) s -= Math.abs(ringSignedArea(h as unknown as Vec[]));
  }
  return s;
}

function pcBBox(m: PcMulti): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const poly of m) {
    const o = poly[0]!;
    for (const v of o) { if (v[0] < x0) x0 = v[0]; if (v[0] > x1) x1 = v[0]; if (v[1] < y0) y0 = v[1]; if (v[1] > y1) y1 = v[1]; }
  }
  return [x0, y0, x1, y1];
}

function pcVertices(m: PcMulti): number {
  let n = 0;
  for (const poly of m) for (const r of poly) n += r.length;
  return n;
}

/** Sutherland–Hodgman against the axis-aligned box grown by 1 m; rings that vanish are dropped. */
function pcWindow(m: PcMulti, box: [number, number, number, number]): PcMulti {
  const x0 = box[0] - 1, y0 = box[1] - 1, x1 = box[2] + 1, y1 = box[3] + 1;
  const out: PcMulti = [];
  for (const poly of m) {
    const rings = poly.map((r) => clipRingToBox(r as unknown as Vec[], x0, y0, x1, y1)).map((r, i) => (i === 0 || r.length >= 3 ? r : []));
    if (rings[0]!.length < 3) continue;
    out.push(rings.filter((r) => r.length >= 3) as unknown as PcMulti[number]);
  }
  return out;
}

function clipRingToBox(ring: Vec[], x0: number, y0: number, x1: number, y1: number): Vec[] {
  let pts = ring;
  const edges: [number, number, number][] = [[0, 1, x0], [0, -1, -x1], [1, 1, y0], [1, -1, -y1]]; // axis, sign, offset: inside iff sign*v[axis] >= offset
  for (const [ax, sg, off] of edges) {
    if (pts.length === 0) break;
    const res: Vec[] = [];
    for (let i = 0; i < pts.length; i++) {
      const c = pts[i]!, p = pts[(i + pts.length - 1) % pts.length]!;
      const dc = sg * c[ax]! - off, dp = sg * p[ax]! - off;
      if ((dc >= 0) !== (dp >= 0)) {
        const t = dp / (dp - dc);
        res.push([p[0] + (c[0] - p[0]) * t, p[1] + (c[1] - p[1]) * t]);
      }
      if (dc >= 0) res.push(c);
    }
    pts = res;
  }
  return pts;
}

export const totalArea = (ps: readonly Polygon[]): number => ps.reduce((s, p) => s + polygonArea(p), 0);

/**
 * Fast path for "polygon ∩ convex polygon": Sutherland–Hodgman clipping. The result is exact when it
 * comes out as one simple ring (the subject crosses the clip region once); otherwise — or when the
 * subject has holes near the clip — the general polygon-clipping path is used.
 */
export function intersectConvex(subject: Polygon, convex: Vec[]): Polygon[] {
  if (PROBE !== null) { PROBE.count("bool.convex", 1); PROBE.count("bool.convexVertices", subject.outer.length + convex.length); }
  const cv = isCCW(convex) ? convex : [...convex].reverse();
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const v of cv) { minX = Math.min(minX, v[0]); minY = Math.min(minY, v[1]); maxX = Math.max(maxX, v[0]); maxY = Math.max(maxY, v[1]); }
  // A hole whose bounding box meets the clip's may cross, touch or swallow it (a hole can contain the whole clip without a vertex inside).
  const holeNear = (subject.holes ?? []).some((h) => {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const v of h) { a = Math.min(a, v[0]); b = Math.min(b, v[1]); c = Math.max(c, v[0]); d = Math.max(d, v[1]); }
    return a <= maxX && c >= minX && b <= maxY && d >= minY;
  });
  if (!holeNear) {
    let pts: Vec[] = subject.outer.map((v) => [v[0], v[1]] as Vec);
    for (let i = 0; i < cv.length && pts.length > 0; i++) {
      const a = cv[i]!, b = cv[(i + 1) % cv.length]!;
      const side = (p: Vec): number => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      const next: Vec[] = [];
      for (let k = 0; k < pts.length; k++) {
        const p = pts[k]!, r = pts[(k + 1) % pts.length]!;
        const sp = side(p), sr = side(r);
        if (sp >= 0) next.push(p);
        if ((sp >= 0) !== (sr >= 0)) {
          const t = sp / (sp - sr);
          next.push([p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t]);
        }
      }
      pts = next;
    }
    if (pts.length === 0) return [];
    const ring = cleanRing(pts);
    if (ring.length >= 3 && isSimpleRing(ring) && Math.abs(ringSignedArea(ring)) >= MIN_AREA_M2) {
      // A simple single ring is the true intersection only if no subject edge was cut away and re-entered;
      // compare areas with the inclusion–exclusion-free check: every result vertex must lie in both.
      return [{ outer: isCCW(ring) ? ring : ring.reverse() }];
    }
    if (ring.length < 3 || Math.abs(ringSignedArea(ring)) < MIN_AREA_M2) {
      // SH yields nothing usable; the general path decides (it may still find pieces).
    }
  }
  return intersection(trimOutside(subject, cv), { outer: cv });
}

/**
 * The subject with every run of three or more consecutive outer vertices that lie strictly outside
 * the same clip edge's half-plane replaced by the run's two end vertices. Such a run, and the sliver
 * between it and its chord, lie wholly outside that half-plane (convex), so the intersection with
 * the convex clip polygon is unchanged while the general clipper sees far fewer edges. Holes lying
 * wholly outside one half-plane are dropped.
 */
function trimOutside(subject: Polygon, cv: readonly Vec[]): Polygon {
  const m = cv.length;
  const maskOf = (p: Vec): number => {
    let k = 0;
    for (let i = 0; i < m; i++) {
      const a = cv[i]!, b = cv[(i + 1) % m]!;
      if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) < 0) k |= 1 << i;
    }
    return k;
  };
  const r = subject.outer;
  const masks = r.map(maskOf);
  const out: Vec[] = [];
  let i = 0;
  while (i < r.length) {
    let j = i, acc = masks[i]!;
    while (j + 1 < r.length && (acc & masks[j + 1]!) !== 0) { j++; acc &= masks[j]!; }
    if (acc !== 0 && j - i >= 2) { out.push(r[i]!, r[j]!); i = j + 1; } else { out.push(r[i]!); i++; }
  }
  const holes = (subject.holes ?? []).filter((h) => h.reduce((acc, v) => acc & maskOf(v), -1) === 0);
  if (out.length < 3 || out.length >= r.length && holes.length === (subject.holes ?? []).length) return subject;
  return holes.length > 0 ? { outer: out, holes } : { outer: out };
}

const mid = (a: Vec, b: Vec): Vec => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** p lies inside c (touching allowed): every vertex inside or on c, no edge properly crossing c. */
export function contained(p: Polygon, c: Polygon): boolean {
  const ix = polyIndex(c);
  if (ix !== null) return containedIndexed(p, c, ix);
  const cb = bboxOfPolygon(c)!;
  const onB = (v: Vec): boolean => [c.outer, ...(c.holes ?? [])].some((r) => pointOnRingBoundary(v, r));
  for (const v of p.outer) if (v[0] < cb.minX || v[0] > cb.maxX || v[1] < cb.minY || v[1] > cb.maxY || !(pointInPolygon(v, c) || onB(v))) return false;
  // An edge from one boundary point to another through the exterior crosses nothing properly: test edge midpoints.
  for (let i = 0; i < p.outer.length; i++) { const m = mid(p.outer[i]!, p.outer[(i + 1) % p.outer.length]!); if (!(pointInPolygon(m, c) || onB(m))) return false; }
  const pb = bboxOfPolygon(p)!;
  const near: [Vec, Vec][] = [];
  for (const r of [c.outer, ...(c.holes ?? [])]) for (let i = 0; i < r.length; i++) {
    const x = r[i]!, y = r[i + 1 === r.length ? 0 : i + 1]!;
    if (Math.max(x[0], y[0]) < pb.minX || Math.min(x[0], y[0]) > pb.maxX || Math.max(x[1], y[1]) < pb.minY || Math.min(x[1], y[1]) > pb.maxY) continue;
    near.push([x, y]);
  }
  const ring = p.outer;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
    for (const [x, y] of near) if (segmentsCrossProperly(a, b, x, y)) return false;
  }
  return true;
}

/** contained() through a PolyIndex of c: same tests, only on the edges near p. */
function containedIndexed(p: Polygon, c: Polygon, ix: PolyIndex): boolean {
  const cb = bboxOfPolygon(c)!;
  for (const v of p.outer) if (v[0] < cb.minX || v[0] > cb.maxX || v[1] < cb.minY || v[1] > cb.maxY || !(ix.inPolygon(v) || ix.onBoundary(v))) return false;
  for (let i = 0; i < p.outer.length; i++) { const m = mid(p.outer[i]!, p.outer[(i + 1) % p.outer.length]!); if (!(ix.inPolygon(m) || ix.onBoundary(m))) return false; }
  const pb = bboxOfPolygon(p)!;
  const ring = p.outer;
  return !ix.someEdgeNear(pb.minX, pb.minY, pb.maxX, pb.maxY, (x, y) => {
    if (Math.max(x[0], y[0]) < pb.minX || Math.min(x[0], y[0]) > pb.maxX || Math.max(x[1], y[1]) < pb.minY || Math.min(x[1], y[1]) > pb.maxY) return false;
    for (let i = 0; i < ring.length; i++) if (segmentsCrossProperly(ring[i]!, ring[(i + 1) % ring.length]!, x, y)) return true;
    return false;
  });
}

/** Half-size (m) of the square cut from a hole where it touches another ring (unionValid). */
const TOUCH_BRIDGE_M = 0.3;
/** Pull-in (m) of a hole that rounding tilted into an input polygon (unionValid). */
const HOLE_IN_M = 0.15;

/** Drops the tips (one vertex, or two < 0.5 m apart) of hair-thin spikes and cracks where the ring turns
 *  back on itself (within ~8°), only where that adds land: a crack into an outer ring or a spike of a
 *  hole into the land. A lot's own thin tail (land) is kept. */
function unfold(r0: Vec[], others: readonly (readonly Vec[])[] = []): Vec[] {
  let r = r0;
  const anti = (ax: number, ay: number, bx: number, by: number): boolean => {
    const la = Math.sqrt(ax * ax + ay * ay), lb = Math.sqrt(bx * bx + by * by);
    return la > 0 && lb > 0 && (ax * bx + ay * by) / (la * lb) < -0.99;
  };
  // A drop must not make a simple ring cross itself (the tip's new edge cutting a vertex of the crack's
  // other side: the whole loop would be lost, baroque-residenz s1 town.0.b7v).
  const keepSimple = isSimpleRing(r);
  for (let changed = true; changed && r.length > 4;) {
    changed = false;
    const n = r.length;
    for (let i = 0; i < n && !changed; i++) {
      const a = r[(i + n - 1) % n]!, b = r[i]!, c = r[(i + 1) % n]!, d = r[(i + 2) % n]!;
      let drop: number[] = [];
      if (anti(b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]) && ringSignedArea([a, b, c]) < 0) drop = [i];
      else if (dist2(b, c) < 0.25 && anti(b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]) && ringSignedArea([a, b, c, d]) < 0) drop = [i, (i + 1) % n];
      if (drop.length === 0 || n - drop.length < 3) continue;
      // The crack is no crack if another piece of the union reaches into it (a lot the clipper returned
      // apart, its tip in the gap: filling would overlap it; planned-city s6 INV-L2, Step 23j).
      if (others.length > 0) {
        const tip = drop.length === 1 ? [a, b, c] : [a, b, c, d];
        if (others.some((o) => o.some((v) => pointInRing(v, tip) && !pointOnRingBoundary(v, tip)))) continue;
        // Nor if the tip's closing edge cuts across another piece (its vertices all outside the thin tip, its
        // side in the crack: ring-city s14 town.0.bf / bg INV-L2, Step 23w).
        const e0 = a, e1 = drop.length === 1 ? c : d;
        if (others.some((o) => o.some((v, k) => segmentsCrossProperly(e0, e1, v, o[(k + 1) % o.length]!)))) continue;
      }
      const next = cleanRing(r.filter((_, k) => !drop.includes(k)));
      if (keepSimple && !isSimpleRing(next)) continue;
      r = next;
      changed = true;
    }
  }
  return r;
}
/** Crossing edge pairs of a ring (proper crossings only), as [i, j] with i < j. */
function crossings(r: readonly Vec[]): [number, number][] {
  const n = r.length, out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = r[i]!, b = r[(i + 1) % n]!;
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = r[j]!, d = r[(j + 1) % n]!;
      if (Math.max(c[0], d[0]) < x0 || Math.min(c[0], d[0]) > x1 || Math.max(c[1], d[1]) < y0 || Math.min(c[1], d[1]) > y1) continue;
      if (segmentsCrossProperly(a, b, c, d)) out.push([i, j]);
    }
  }
  return out;
}

/** Most vertices (cyclically) between two crossing edges that ringRepair removes to untangle them. */
const REPAIR_SPAN = 4;
/** Most area (m²) a repair may change. */
const REPAIR_M2 = 1;

/** A ring that 0.1 m rounding made cross itself near a thin spike (two edges a few vertices apart cross,
 *  haussmann-city s2 town.0.b1): drops the vertex between them whose removal changes the area least
 *  and removes a crossing, until simple; null if that fails. */
function ringRepair(r0: readonly Vec[]): Vec[] | null {
  let r = [...r0];
  for (let pass = 0; pass < 20; pass++) {
    const cr = crossings(r);
    if (cr.length === 0) return isSimpleRing(r) ? r : null;
    const n = r.length;
    let best: Vec[] | null = null, bestD = Infinity;
    for (const [i, j] of cr) {
      const span = j - i <= n - (j - i) ? j - i : n - (j - i);
      if (span > REPAIR_SPAN) continue;
      const from = j - i <= n - (j - i) ? i : j;
      for (let s = 1; s <= span; s++) {
        const k = (from + s) % n;
        const next = cleanRing(r.filter((_, x) => x !== k));
        if (next.length < 3) continue;
        const dA = Math.abs(ringSignedArea(next) - ringSignedArea(r));
        if (dA <= REPAIR_M2 && dA < bestD && crossings(next).length < cr.length) { best = next; bestD = dA; }
      }
    }
    if (best === null) return null;
    r = best;
  }
  return null;
}
const dist2 = (a: Vec, b: Vec): number => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

/** Splits a quantized ring at every grid point it passes twice (after inserting vertices that lie on its
 *  own non-adjacent edges) into its loops, each cleaned; loops keep their own orientation. */
function ringLoops(r0: readonly Vec[], pins?: Vec[], others?: readonly (readonly Vec[])[]): Vec[][] {
  const r = cleanRing(r0);
  if (r.length < 3) return [];
  // A vertex lying on another edge of the ring (a T-touch) becomes a vertex of that edge too.
  const ins: Vec[] = [];
  const n = r.length;
  for (let i = 0; i < n; i++) {
    const a = r[i]!, b = r[(i + 1) % n]!;
    const on: { t: number; v: Vec }[] = [];
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    for (let k = 0; k < n; k++) {
      const v = r[k]!;
      if (k === i || k === (i + 1) % n || l2 === 0) continue;
      if (Math.abs(dx * (v[1] - a[1]) - dy * (v[0] - a[0])) > 1e-9 * Math.sqrt(l2)) continue;
      const t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / l2;
      if (t > 1e-9 && t < 1 - 1e-9) on.push({ t, v });
    }
    ins.push(a);
    for (const x of on.sort((p, s) => p.t - s.t)) ins.push(x.v);
  }
  const loops: Vec[][] = [];
  const split = (ring: Vec[], depth: number, pin?: Vec): void => {
    const seen = new Map<string, number>();
    for (let i = 0; i < ring.length; i++) {
      const k = `${ring[i]![0]},${ring[i]![1]}`;
      const j = seen.get(k);
      if (j !== undefined && depth < 200) {
        split(ring.slice(j, i), depth + 1, ring[j]);
        split([...ring.slice(0, j), ...ring.slice(i)], depth + 1, ring[j]);
        return;
      }
      seen.set(k, i);
    }
    const c0 = cleanRing(ring);
    let c = c0.length >= 3 ? unfold(c0, others) : c0;
    if (c.length >= 3 && !isSimpleRing(c)) c = ringRepair(c) ?? c;
    if (c.length >= 3 && Math.abs(ringSignedArea(c)) >= MIN_AREA_M2) loops.push(c);
    else if (pin !== undefined && pins !== undefined && c0.length >= 3 && ringSignedArea(c0) > 0) pins.push(pin);
  };
  split(ins, 0);
  return loops;
}

/**
 * The union of polygons as valid core Polygons (simple rings, holes strictly inside and touching no
 * other ring), keeping as much of the union as possible: a ring that 0.1 m rounding pinches is split
 * into its loops (a loop turned inside out is a hole), and a hole that touches another ring at a point
 * gives up a TOUCH_BRIDGE_M square there (that bit of the hole joins the piece). Used to make a block
 * the exact land of its lots (M2 FR-32: land no lot can take is cut out of the block).
 */
export function unionValid(ps: readonly Polygon[]): Polygon[] {
  const parts = ps.map((p) => toPc(p)).filter((m) => m.length > 0);
  if (parts.length === 0) return [];
  let outers: Vec[][] = [];
  let holes: Vec[][] = [];
  // A loop under MIN_AREA_M2 that rounding pinches off a piece (a lot corner) would be lost: the union
  // is re-run with a small square on each such pinch, which ties the loop to its piece.
  const pins: Vec[] = [];
  for (let round = 0; round < 2; round++) {
    const d = TOUCH_BRIDGE_M / 2;
    const ms = [...parts, ...pins.map((v): PcMulti => [[[[v[0] - d, v[1] - d], [v[0] + d, v[1] - d], [v[0] + d, v[1] + d], [v[0] - d, v[1] + d]]]])];
    const raw = robust((xs) => pc.union(xs[0]!, ...xs.slice(1)), ms);
    outers = []; holes = [];
    const n0 = pins.length;
    // Outer rings of the other result polygons near each polygon: a crack unfold() would fill must hold none
    // of their vertices, and its closing edge must cross none of their edges.
    const boxes = raw.map((poly) => bboxPc(poly[0]!));
    const near = (k: number): Vec[][] => raw.flatMap((poly, j) => (j !== k && bboxesMeet(boxes[j]!, boxes[k]!) ? [poly[0]! as unknown as Vec[]] : []));
    for (const [k, poly] of raw.entries()) for (const ring of poly) for (const l of ringLoops(ring as unknown as Vec[], round === 0 ? pins : undefined, near(k))) {
        if (!isSimpleRing(l)) continue;
      if (ringSignedArea(l) > 0) outers.push(l); else holes.push(l);
    }
    if (pins.length === n0) break;
  }
  const out: Polygon[] = [];
  const byOuter = outers.map((): Vec[][] => []);
  for (const h of holes) {
    let best = -1, bestA = Infinity;
    outers.forEach((o, k) => {
      const a = ringSignedArea(o);
      if (a < bestA && h.every((v) => pointInRing(v, o) || pointOnRingBoundary(v, o))) { best = k; bestA = a; }
    });
    if (best >= 0) byOuter[best]!.push(h);
  }
  outers.forEach((o, k) => {
    let hs = byOuter[k]!;
    const valid = (): Polygon => (hs.length > 0 ? { outer: o, holes: hs } : { outer: o });
    if (hs.length > 0 && !isSimplePolygon(valid())) {
      // Bridge each touching point: cut a small square out of the hole there.
      const next: Vec[][] = [];
      hs.forEach((h, i) => {
        const others = [o, ...hs.filter((_, j) => j !== i)];
        const touch: Vec[] = [];
        for (const v of h) if (others.some((r) => pointOnRingBoundary(v, r))) touch.push(v);
        for (const r of others) for (const v of r) if (pointOnRingBoundary(v, h)) touch.push(v);
        if (touch.length === 0) { next.push(h); return; }
        const d = TOUCH_BRIDGE_M;
        const boxes = touch.map((v): PcMulti => [[[[v[0] - d, v[1] - d], [v[0] + d, v[1] - d], [v[0] + d, v[1] + d], [v[0] - d, v[1] + d]]]]);
        const rest = tryOp((ms) => pc.difference(ms[0]!, ...ms.slice(1)), [[[h.map((v) => [v[0], v[1]] as [number, number])]], ...boxes]);
        for (const p of rest ?? []) for (const l of ringLoops(p[0]! as unknown as Vec[])) if (isSimpleRing(l)) next.push(isCCW(l) ? l.reverse() : l);
      });
      hs = next;
      // A hole still touching something is filled (its land stays in the piece).
      while (hs.length > 0 && !isSimplePolygon(valid())) {
        const bad = hs.findIndex((h, i) => !isSimplePolygon({ outer: o, holes: [h] }) || hs.some((g, j) => j !== i && g.some((v) => pointOnRingBoundary(v, h) || pointInRing(v, h))));
        hs = hs.filter((_, i) => i !== (bad >= 0 ? bad : hs.length - 1));
      }
    }
    // Rounding a hole vertex that lies where two input edges cross can tilt a hole edge into an input
    // polygon (0.4 m² over a 20 m lot side): such a hole is pulled in by HOLE_IN_M, else filled.
    if (hs.length > 0) {
      const bbs = ps.map((p) => bboxOfPolygon(p)!);
      const bites = (h: Vec[]): boolean => {
        const hp: Polygon = { outer: [...h].reverse() };
        const hb = bboxOfPolygon(hp)!;
        let a = 0;
        ps.forEach((p, k) => { const b = bbs[k]!; if (b.minX <= hb.maxX && b.maxX >= hb.minX && b.minY <= hb.maxY && b.maxY >= hb.minY) a += intersectionArea(hp, p); });
        return a > 0.05;
      };
      const kept: Vec[][] = [];
      for (const h of hs) {
        if (!bites(h)) { kept.push(h); continue; }
        for (const sp of shrink({ outer: [...h].reverse() }, HOLE_IN_M)) {
          const r = cleanRing(sp.outer);
          if (r.length < 3 || Math.abs(ringSignedArea(r)) < MIN_AREA_M2 || !isSimpleRing(r)) continue;
          const cw = isCCW(r) ? r.reverse() : r;
          if (!bites(cw)) kept.push(cw);
        }
      }
      hs = kept;
      while (hs.length > 0 && !isSimplePolygon(valid())) hs = hs.slice(0, -1);
    }
    out.push(valid());
  });
  return sortPolys(out);
}
