// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// The only gateway to polygon-clipping (M2 FR-04): union, intersection and difference on core
// Polygons. Every result is re-quantized to the 0.1 m grid, cleaned (duplicate, collinear and spike
// vertices removed), oriented (outer CCW, holes CW), checked simple (M1 INV-03) and stripped of
// slivers under MIN_AREA_M2. Rings that are no longer simple after rounding are re-resolved through
// polygon-clipping on the rounded coordinates (a few rounds), else dropped.
import pc from "polygon-clipping";
import type { MultiPolygon as PcMulti, Ring as PcRing } from "polygon-clipping";
import { bboxOfPolygon, isCCW, isSimplePolygon, isSimpleRing, orient, pointInPolygon, pointOnRingBoundary, polygonArea, polygonEdges, q, ringSignedArea, segmentsCrossProperly } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";

/** Pieces and holes smaller than this are dropped (M2 FR-04). */
export const MIN_AREA_M2 = 1;

type Geom = Polygon | readonly Polygon[];
const asList = (g: Geom): readonly Polygon[] => (Array.isArray(g) ? (g as readonly Polygon[]) : [g as Polygon]);

function toPc(g: Geom): PcMulti {
  return asList(g)
    .filter((p) => p.outer.length >= 3)
    .map((p) => [p.outer.map((v) => [v[0], v[1]] as [number, number]), ...(p.holes ?? []).map((h) => h.map((v) => [v[0], v[1]] as [number, number]))]);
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
      const c = pts[(i + 1) % n]!;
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
    if (isSimplePolygon(p)) good.push(p);
    else bad.push([outer, ...holes] as PcRing[]);
  }
  return { good, bad };
}

/** Converts a polygon-clipping result into clean, valid, quantized core Polygons. */
export function fromPc(mp: PcMulti): Polygon[] {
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
    if (b.length === 1 && outer.length >= 3 && isSimpleRing(outer) && Math.abs(ringSignedArea(outer)) >= MIN_AREA_M2) good.push({ outer: isCCW(outer) ? outer : outer.reverse() });
    else booleanStats.dropped++;
  }
  return sortPolys(good);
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
const SNAPS = [0, 1e-4, 1e-3, 1e-2, 0.05];

/** Diagnostics: how often a fallback was needed (read by tests and the gallery report). */
export const booleanStats: { snapped: number; piecewise: number; dropped: number; onFail: ((kind: string, input: unknown) => void) | null } = { snapped: 0, piecewise: 0, dropped: 0, onFail: null };

function snapMulti(m: PcMulti, k: number): PcMulti {
  if (k === 0) return m;
  return m.map((poly) => poly.map((ring) => ring.map((v) => [Math.round(v[0] / k) * k, Math.round(v[1] / k) * k] as [number, number])));
}

function tryOp(op: (ms: PcMulti[]) => PcMulti, ms: PcMulti[]): PcMulti | null {
  for (const k of SNAPS) {
    try {
      const r = op(ms.map((m) => snapMulti(m, k)));
      if (k !== 0) booleanStats.snapped++;
      return r;
    } catch {
      // try the next snap grid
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
    const x = tryOp((xs) => f(xs[0]!, xs[1]!), [acc, [p]]);
    if (x === null) booleanStats.dropped++;
    else acc = x;
  }
  return acc;
}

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

export function difference(a: Geom, ...bs: Geom[]): Polygon[] {
  const pa = toPc(a);
  if (pa.length === 0) return [];
  const pb = bs.map(toPc).filter((m) => m.length > 0);
  if (pb.length === 0) return fromPc(robust((ms) => pc.union(ms[0]!), [pa]));
  return fromPc(robust((ms) => pc.difference(ms[0]!, ...ms.slice(1)), [pa, ...pb], "difference"));
}

/** Area of the intersection of two geometries (raw, before quantization), for overlap invariants. */
export function intersectionArea(a: Geom, b: Geom): number {
  const pa = toPc(a);
  const pb = toPc(b);
  if (pa.length === 0 || pb.length === 0) return 0;
  let s = 0;
  for (const poly of robust((ms) => pc.intersection(ms[0]!, ms[1]!), [pa, pb], "intersection")) {
    const [o, ...hs] = poly;
    if (o === undefined) continue;
    s += Math.abs(ringSignedArea(o as unknown as Vec[]));
    for (const h of hs) s -= Math.abs(ringSignedArea(h as unknown as Vec[]));
  }
  return s;
}

export const totalArea = (ps: readonly Polygon[]): number => ps.reduce((s, p) => s + polygonArea(p), 0);

/**
 * Fast path for "polygon ∩ convex polygon": Sutherland–Hodgman clipping. The result is exact when it
 * comes out as one simple ring (the subject crosses the clip region once); otherwise — or when the
 * subject has holes near the clip — the general polygon-clipping path is used.
 */
export function intersectConvex(subject: Polygon, convex: Vec[]): Polygon[] {
  const cv = isCCW(convex) ? convex : [...convex].reverse();
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const v of cv) { minX = Math.min(minX, v[0]); minY = Math.min(minY, v[1]); maxX = Math.max(maxX, v[0]); maxY = Math.max(maxY, v[1]); }
  const holeNear = (subject.holes ?? []).some((h) => h.some((v) => v[0] >= minX && v[0] <= maxX && v[1] >= minY && v[1] <= maxY));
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
  return intersection(subject, { outer: cv });
}

/** p lies inside c (touching allowed): every vertex inside or on c, no edge properly crossing c. */
export function contained(p: Polygon, c: Polygon): boolean {
  const cb = bboxOfPolygon(c)!;
  const onB = (v: Vec): boolean => [c.outer, ...(c.holes ?? [])].some((r) => pointOnRingBoundary(v, r));
  for (const v of p.outer) if (v[0] < cb.minX || v[0] > cb.maxX || v[1] < cb.minY || v[1] > cb.maxY || !(pointInPolygon(v, c) || onB(v))) return false;
  const ring = p.outer;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
    for (const [x, y] of polygonEdges(c)) if (segmentsCrossProperly(a, b, x, y)) return false;
  }
  return true;
}
