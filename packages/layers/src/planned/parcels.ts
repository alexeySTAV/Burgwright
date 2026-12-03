// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a §6.4 Patchwork [Amendment 3]: the extension E split into parcels (former fields), first along the ring,
// avenues and kept lower streets (water already separates E's components), then by straight cuts across the
// longest axis of any piece over PARCEL_MAX_HA (or with aspect over PARCEL_MAX_ASPECT). Each parcel gets its own
// grid field (its longest bounding road's direction, else its longest edge's, ± PARCEL_ANGLE_JITTER_DEG) plus the
// water-bank grids within PARCEL_WATER_M; no radial field, no blending across parcel borders. The straight cuts are
// the seams (parcel borders not on an existing street). Pure geometry: no model types.
import type { Polygon, Vec } from "@burgwright/core/geom";
import { pointInPolygon, polygonArea } from "@burgwright/core/geom";
import type { Rng } from "@burgwright/core";
import { cos, sin } from "@burgwright/core/math";
import { differencePieces, intersectConvex } from "../geom2/boolean.ts";
import { bufferPolyline } from "../geom2/buffer.ts";
import { polyIndex } from "../geom2/polyindex.ts";
import { SegmentIndex } from "../geom2/segindex.ts";
import { rdp } from "../geom2/simplify.ts";
import { obb, segIntersect } from "../geom2/util.ts";
import { TensorField, gridBasesAlong, gridBasis } from "./field.ts";
import type { BasisField } from "./field.ts";
import { PARCEL_ANGLE_JITTER_DEG, PARCEL_MAX_ASPECT, PARCEL_MAX_HA, PARCEL_MIN_HA, PARCEL_ROAD_TOL_M, PARCEL_WATER_M } from "./tuning.ts";

/** Half-width of the strip cut along a road to split E (m); streamlines stop at the strip's edge and join the road. */
const CUT_HALF_M = 1;
/** Pieces smaller than this get no streets of their own (m²). */
const MIN_PIECE_M2 = 2000;
/** Seam pieces shorter than this are not emitted (m). */
const MIN_SEAM_M = 20;
const BIG = 1e5;

export interface Parcel {
  /** "p<index>", in creation order. */
  id: string;
  poly: Polygon;
  /** Unit direction of the parcel's grid (major family). */
  dir: Vec;
}

export interface ParcelSplit {
  parcels: Parcel[];
  /** Straight cut segments inside E: parcel borders not on an existing street. */
  seams: Vec[][];
}

const dist = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
function boxOf(pts: readonly Vec[]): [number, number, number, number] {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, y] of pts) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }
  return [a, b, c, d];
}
const meet = (p: readonly number[], q: readonly number[], pad = 0): boolean => p[0]! - pad <= q[2]! && p[2]! + pad >= q[0]! && p[1]! - pad <= q[3]! && p[3]! + pad >= q[1]!;
const areaOf = (ps: readonly Polygon[]): number => ps.reduce((s, p) => s + polygonArea(p), 0);

/** The parts of the line X + τ·v inside poly, as segments. */
function clipLine(X: Vec, v: Vec, poly: Polygon): Vec[][] {
  const A: Vec = [X[0] - v[0] * BIG, X[1] - v[1] * BIG], B: Vec = [X[0] + v[0] * BIG, X[1] + v[1] * BIG];
  const ts: number[] = [];
  for (const ring of [poly.outer, ...(poly.holes ?? [])]) for (let i = 0; i < ring.length; i++) {
    const h = segIntersect(A, B, ring[i] as Vec, ring[(i + 1) % ring.length] as Vec);
    if (h !== null) ts.push(h.t);
  }
  ts.sort((a, b) => a - b);
  const at = (t: number): Vec => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
  const out: Vec[][] = [];
  for (let i = 0; i + 1 < ts.length; i++) {
    const p = at(ts[i]!), q = at(ts[i + 1]!);
    if (dist(p, q) < MIN_SEAM_M) continue;
    if (pointInPolygon(at((ts[i]! + ts[i + 1]!) / 2), poly)) out.push([p, q]);
  }
  return out;
}

/** Half-plane {q : (q − X)·u ≤ 0} as a big rectangle. */
function halfPlane(X: Vec, u: Vec, side: 1 | -1): Vec[] {
  const v: Vec = [-u[1], u[0]];
  const s = side * BIG;
  return [
    [X[0] + v[0] * BIG, X[1] + v[1] * BIG],
    [X[0] - v[0] * BIG, X[1] - v[1] * BIG],
    [X[0] - v[0] * BIG + u[0] * s, X[1] - v[1] * BIG + u[1] * s],
    [X[0] + v[0] * BIG + u[0] * s, X[1] + v[1] * BIG + u[1] * s],
  ];
}

/**
 * §6.4 parcels of E. `cutLines` are the ring, avenue and kept lower street paths; `rng(pieceIndex)` is the cut
 * stream [seed, "planned", "parcel", pieceIndex]; `parcelRng(parcelId)` is [seed, "planned", "parcel", parcelId].
 */
export function splitParcels(regions: readonly Polygon[], cutLines: readonly (readonly Vec[])[], rng: (pieceIndex: number) => Rng, parcelRng: (parcelId: string) => Rng): ParcelSplit {
  const lineBoxes = cutLines.map((l) => boxOf(l));
  let pieces: Polygon[] = [];
  for (const region of regions) {
    const rb = boxOf(region.outer);
    const pi = polyIndex(region);
    const inside = (q: Vec): boolean => (pi !== null ? pi.inPolygon(q) : pointInPolygon(q, region));
    // Only lines that run through the region cut it (sampled every ~10 m).
    const through = (l: readonly Vec[]): boolean => {
      for (let k = 1; k < l.length; k++) {
        const a = l[k - 1]!, b = l[k]!, n = Math.max(1, Math.ceil(dist(a, b) / 10));
        for (let j = 0; j <= n; j++) if (inside([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n])) return true;
      }
      return false;
    };
    const strips = cutLines.filter((l, i) => meet(lineBoxes[i]!, rb, CUT_HALF_M) && through(l)).flatMap((l) => bufferPolyline(l, CUT_HALF_M));
    pieces.push(...(strips.length > 0 ? differencePieces(region, strips) : [region]));
  }
  pieces = pieces.filter((p) => polygonArea(p) >= MIN_PIECE_M2);
  const maxM2 = PARCEL_MAX_HA * 10_000, minM2 = PARCEL_MIN_HA * 10_000;
  const out: Polygon[] = [];
  const seams: Vec[][] = [];
  const queue = [...pieces];
  let pieceIndex = 0;
  while (queue.length > 0) {
    const p = queue.shift()!;
    const A = polygonArea(p);
    const o = obb(p.outer);
    const aspect = o.halfLen / Math.max(o.halfWid, 1e-6);
    if ((A <= maxM2 && aspect <= PARCEL_MAX_ASPECT) || A < 2 * minM2 || pieceIndex > 400) { out.push(p); continue; }
    const r = rng(pieceIndex++);
    const cutAt = (t: number): { a: Polygon[]; b: Polygon[]; X: Vec } => {
      const s = (2 * t - 1) * o.halfLen;
      const X: Vec = [o.c[0] + o.u[0] * s, o.c[1] + o.u[1] * s];
      return { a: intersectConvex(p, halfPlane(X, o.u, -1)), b: intersectConvex(p, halfPlane(X, o.u, 1)), X };
    };
    let cut = cutAt(r.float(0.35, 0.65));
    if (Math.min(areaOf(cut.a), areaOf(cut.b)) < minM2) cut = cutAt(0.5);
    if (cut.a.length === 0 || cut.b.length === 0) { out.push(p); continue; }
    seams.push(...clipLine(cut.X, [-o.u[1], o.u[0]], p));
    queue.push(...[...cut.a, ...cut.b].filter((q) => polygonArea(q) >= MIN_PIECE_M2));
  }
  const roads = new SegmentIndex(50);
  for (const l of cutLines) roads.addPolyline(l);
  const parcels = out.map((poly, i): Parcel => {
    const id = `p${i}`;
    // Longest bounding road (a simplified border edge near a road), else the longest border edge.
    const ring = rdp([...poly.outer, poly.outer[0]!] as Vec[], 5);
    let best: Vec | null = null, bestL = 0, any: Vec = [1, 0], anyL = 0;
    for (let k = 1; k < ring.length; k++) {
      const a = ring[k - 1]!, b = ring[k]!, L = dist(a, b);
      if (!(L > 0)) continue;
      const d: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      if (L > anyL) { anyL = L; any = d; }
      const mid: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (L > bestL && roads.nearest(mid, PARCEL_ROAD_TOL_M) !== Infinity) { bestL = L; best = d; }
    }
    const d0 = best ?? any;
    const ang = (parcelRng(id).float(-PARCEL_ANGLE_JITTER_DEG, PARCEL_ANGLE_JITTER_DEG) * Math.PI) / 180;
    const c = cos(ang), s = sin(ang);
    return { id, poly, dir: [d0[0] * c - d0[1] * s, d0[0] * s + d0[1] * c] };
  });
  return { parcels, seams };
}

/** A parcel's field: its own grid (weight 1, constant) plus the water-bank grids within PARCEL_WATER_M. */
export function parcelField(parcel: Parcel, waterLines: readonly { pl: readonly Vec[]; closed: boolean }[]): TensorField {
  const b = boxOf(parcel.poly.outer);
  const bases: BasisField[] = [gridBasis([0, 0], parcel.dir, 1, null)];
  const rim = new SegmentIndex(50);
  rim.addPolygon(parcel.poly);
  for (const w of waterLines) {
    if (!meet(boxOf(w.pl as Vec[]), b, PARCEL_WATER_M)) continue;
    for (const g of gridBasesAlong(w.pl, w.closed)) {
      if (pointInPolygon(g.centre, parcel.poly) || rim.nearest(g.centre, PARCEL_WATER_M) !== Infinity) bases.push(g);
    }
  }
  return new TensorField(bases);
}
