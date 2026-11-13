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
import { isCCW, isSimplePolygon, isSimpleRing, orient, polygonArea, q, ringSignedArea } from "@burgwright/core/geom";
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
    const next = fromPcOnce(pc.union(bad as PcMulti));
    good = good.concat(next.good);
    bad = next.bad;
  }
  for (const b of bad) {
    // Last resort: keep the outer ring alone if it is simple (holes that touched it are dropped).
    const outer = cleanRing(b[0]!);
    if (outer.length >= 3 && isSimpleRing(outer) && Math.abs(ringSignedArea(outer)) >= MIN_AREA_M2) good.push({ outer: isCCW(outer) ? outer : outer.reverse() });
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

export function union(...gs: Geom[]): Polygon[] {
  const parts = gs.map(toPc).filter((m) => m.length > 0);
  if (parts.length === 0) return [];
  return fromPc(pc.union(parts[0]!, ...parts.slice(1)));
}

export function intersection(a: Geom, ...bs: Geom[]): Polygon[] {
  const pa = toPc(a);
  const pb = bs.map(toPc);
  if (pa.length === 0 || pb.some((m) => m.length === 0)) return [];
  return fromPc(pc.intersection(pa, ...pb));
}

export function difference(a: Geom, ...bs: Geom[]): Polygon[] {
  const pa = toPc(a);
  if (pa.length === 0) return [];
  const pb = bs.map(toPc).filter((m) => m.length > 0);
  if (pb.length === 0) return fromPc(pc.union(pa));
  return fromPc(pc.difference(pa, ...pb));
}

/** Area of the intersection of two geometries (raw, before quantization), for overlap invariants. */
export function intersectionArea(a: Geom, b: Geom): number {
  const pa = toPc(a);
  const pb = toPc(b);
  if (pa.length === 0 || pb.length === 0) return 0;
  let s = 0;
  for (const poly of pc.intersection(pa, pb)) {
    const [o, ...hs] = poly;
    if (o === undefined) continue;
    s += Math.abs(ringSignedArea(o as unknown as Vec[]));
    for (const h of hs) s -= Math.abs(ringSignedArea(h as unknown as Vec[]));
  }
  return s;
}

export const totalArea = (ps: readonly Polygon[]): number => ps.reduce((s, p) => s + polygonArea(p), 0);
