// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Bucketed point/segment queries against one large polygon (M3a Step 14, speed only). Every answer is
// bit-identical to the core predicates it replaces (pointInPolygon, pointOnRingBoundary, the edge scan
// of `contained`): the buckets only skip edges that cannot change the answer; the per-edge arithmetic
// is the core one. Indexes are cached per polygon object (polygons are never mutated in place).
import { EPS, isSimpleRing, pointInPolygon, pointInRing, pointOnRingBoundary, pointOnSegment, segmentsCrossProperly, segmentsIntersect } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";

/** Below this many vertices the plain scans are as fast. */
const MIN_VERTICES = 48;

interface RingBands { ring: readonly Vec[]; y0: number; h: number; bands: Int32Array[] }

export class PolyIndex {
  private readonly rings: (readonly Vec[])[];
  private readonly bands: RingBands[];
  private readonly ox: number;
  private readonly oy: number;
  private readonly cs: number;
  private readonly gx: number;
  private readonly gy: number;
  /** Per cell: flat list of (ring, edge start index) pairs whose EPS-grown bbox meets the cell. */
  private readonly cells: Int32Array[];
  private stamp = 0;
  private readonly seen: Int32Array[];

  constructor(p: Polygon) {
    this.rings = [p.outer, ...(p.holes ?? [])];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, n = 0;
    for (const r of this.rings) for (const v of r) { n++; if (v[0] < minX) minX = v[0]; if (v[0] > maxX) maxX = v[0]; if (v[1] < minY) minY = v[1]; if (v[1] > maxY) maxY = v[1]; }
    this.bands = this.rings.map((r) => {
      const m = r.length;
      let y0 = Infinity, y1 = -Infinity;
      for (const v of r) { if (v[1] < y0) y0 = v[1]; if (v[1] > y1) y1 = v[1]; }
      const nb = Math.max(1, Math.min(4096, m >> 1));
      const h = (y1 - y0) / nb || 1;
      const lists: number[][] = Array.from({ length: nb }, () => []);
      for (let i = 0; i < m; i++) {
        const a = r[i]!, b = r[i === 0 ? m - 1 : i - 1]!;
        const lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]);
        const b0 = Math.max(0, Math.floor((lo - y0) / h)), b1 = Math.min(nb - 1, Math.floor((hi - y0) / h));
        for (let k = b0; k <= b1; k++) lists[k]!.push(i);
      }
      return { ring: r, y0, h, bands: lists.map((l) => Int32Array.from(l)) };
    });
    const side = Math.max(maxX - minX, maxY - minY, 1);
    const per = Math.max(1, Math.ceil(Math.sqrt(n)));
    this.cs = side / per;
    this.ox = minX - 2 * EPS;
    this.oy = minY - 2 * EPS;
    this.gx = Math.floor((maxX + 2 * EPS - this.ox) / this.cs) + 1;
    this.gy = Math.floor((maxY + 2 * EPS - this.oy) / this.cs) + 1;
    const lists: number[][] = Array.from({ length: this.gx * this.gy }, () => []);
    this.rings.forEach((r, ri) => {
      const m = r.length;
      for (let i = 0; i < m; i++) {
        const a = r[i]!, b = r[(i + 1) % m]!;
        const [c0, r0] = this.cellOf(Math.min(a[0], b[0]) - EPS, Math.min(a[1], b[1]) - EPS);
        const [c1, r1] = this.cellOf(Math.max(a[0], b[0]) + EPS, Math.max(a[1], b[1]) + EPS);
        for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1; x++) lists[y * this.gx + x]!.push(ri, i);
      }
    });
    this.cells = lists.map((l) => Int32Array.from(l));
    this.seen = this.rings.map((r) => new Int32Array(r.length));
  }

  private cellOf(x: number, y: number): [number, number] {
    return [Math.min(this.gx - 1, Math.max(0, Math.floor((x - this.ox) / this.cs))), Math.min(this.gy - 1, Math.max(0, Math.floor((y - this.oy) / this.cs)))];
  }

  /** core pointInRing, scanning only the edges of p's y band (the parity is order-independent). */
  private inRing(p: Vec, rb: RingBands): boolean {
    // Clamped like the build, so a point a rounding step below the top still finds its band.
    const k = Math.min(rb.bands.length - 1, Math.floor((p[1] - rb.y0) / rb.h));
    if (!(k >= 0)) return false;
    const r = rb.ring, n = r.length;
    let inside = false;
    for (const i of rb.bands[k]!) {
      const a = r[i]!;
      const b = r[i === 0 ? n - 1 : i - 1]!;
      if (a[1] > p[1] !== b[1] > p[1]) {
        const x = a[0] + ((p[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1]);
        if (p[0] < x) inside = !inside;
      }
    }
    return inside;
  }

  /** = pointInPolygon(p, poly). */
  inPolygon(p: Vec): boolean {
    if (!this.inRing(p, this.bands[0]!)) return false;
    for (let h = 1; h < this.bands.length; h++) if (this.inRing(p, this.bands[h]!)) return false;
    return true;
  }

  /** = some ring of poly has p on its boundary (pointOnRingBoundary). */
  onBoundary(p: Vec): boolean {
    const x = Math.floor((p[0] - this.ox) / this.cs), y = Math.floor((p[1] - this.oy) / this.cs);
    if (x < 0 || y < 0 || x >= this.gx || y >= this.gy) return false;
    const c = this.cells[y * this.gx + x]!;
    for (let k = 0; k < c.length; k += 2) {
      const r = this.rings[c[k]!]!, i = c[k + 1]!;
      if (pointOnSegment(p, r[i]!, r[(i + 1) % r.length]!)) return true;
    }
    return false;
  }

  /** Calls f on every edge [a, b] whose bbox may meet the rect (a superset; each edge once). Stops when f returns true. */
  someEdgeNear(minX: number, minY: number, maxX: number, maxY: number, f: (a: Vec, b: Vec) => boolean): boolean {
    const [c0, r0] = this.cellOf(minX, minY);
    const [c1, r1] = this.cellOf(maxX, maxY);
    const st = ++this.stamp;
    for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1; x++) {
      const c = this.cells[y * this.gx + x]!;
      for (let k = 0; k < c.length; k += 2) {
        const ri = c[k]!, i = c[k + 1]!;
        const s = this.seen[ri]!;
        if (s[i] === st) continue;
        s[i] = st;
        const r = this.rings[ri]!;
        if (f(r[i]!, r[(i + 1) % r.length]!)) return true;
      }
    }
    return false;
  }
}

const cache = new WeakMap<Polygon, { outer: readonly Vec[]; n: number; holes: readonly (readonly Vec[])[] | undefined; idx: PolyIndex }>();

/** The cached index of a polygon with at least MIN_VERTICES vertices, else null (use the plain scans). */
export function polyIndex(p: Polygon): PolyIndex | null {
  const c = cache.get(p);
  if (c !== undefined && c.outer === p.outer && c.n === p.outer.length && c.holes === p.holes) return c.idx;
  let n = p.outer.length;
  for (const h of p.holes ?? []) n += h.length;
  if (n < MIN_VERTICES) return null;
  const idx = new PolyIndex(p);
  cache.set(p, { outer: p.outer, n: p.outer.length, holes: p.holes, idx });
  return idx;
}

/** pointInPolygon(v, c) || v on a ring of c — through the index when c is large. */
export function inOrOn(v: Vec, c: Polygon): boolean {
  const ix = polyIndex(c);
  if (ix === null) return pointInPolygon(v, c) || [c.outer, ...(c.holes ?? [])].some((r) => pointOnRingBoundary(v, r));
  return ix.inPolygon(v) || ix.onBoundary(v);
}

/**
 * Conservative test that p lies in the closure of c (false means "not shown", not "outside"). True only
 * when every vertex of p's outer ring and the midpoint of every piece of its edges (split where c's
 * vertices lie on them) is inside or on c, no edge of p properly crosses c, and no hole of c is near p.
 * Then area(p ∩ c) = area(p), so callers may skip a clipper call that only measures what sticks out.
 */
export function withinClosure(p: Polygon, c: Polygon): boolean {
  const r = p.outer, n = r.length;
  if (n < 3) return false;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const v of r) { if (v[0] < minX) minX = v[0]; if (v[0] > maxX) maxX = v[0]; if (v[1] < minY) minY = v[1]; if (v[1] > maxY) maxY = v[1]; }
  for (const h of c.holes ?? []) for (const v of h) if (v[0] >= minX - 1 && v[0] <= maxX + 1 && v[1] >= minY - 1 && v[1] <= maxY + 1) return false;
  const ix = polyIndex(c);
  const inC = (v: Vec): boolean => (ix !== null ? ix.inPolygon(v) || ix.onBoundary(v) : pointInPolygon(v, c) || pointOnRingBoundary(v, c.outer));
  for (const v of r) if (!inC(v)) return false;
  for (let i = 0; i < n; i++) {
    const a = r[i]!, b = r[(i + 1) % n]!;
    const ts: number[] = [0, 1];
    const dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy;
    if (len2 === 0) continue;
    const visit = (x: Vec, y: Vec): boolean => {
      if (segmentsCrossProperly(a, b, x, y)) return true;
      if (pointOnSegment(x, a, b)) ts.push(((x[0] - a[0]) * dx + (x[1] - a[1]) * dy) / len2);
      return false;
    };
    const lx = Math.min(a[0], b[0]) - 2 * EPS, hx = Math.max(a[0], b[0]) + 2 * EPS, ly = Math.min(a[1], b[1]) - 2 * EPS, hy = Math.max(a[1], b[1]) + 2 * EPS;
    if (ix !== null) { if (ix.someEdgeNear(lx, ly, hx, hy, visit)) return false; }
    else { const o = c.outer, m = o.length; for (let k = 0; k < m; k++) if (visit(o[k]!, o[(k + 1) % m]!)) return false; }
    ts.sort((u, w) => u - w);
    for (let k = 1; k < ts.length; k++) {
      if (ts[k]! - ts[k - 1]! <= 0) continue;
      const t = (ts[k - 1]! + ts[k]!) / 2;
      if (!inC([a[0] + dx * t, a[1] + dy * t])) return false;
    }
  }
  return true;
}

/** Edges [i, i+1] of r whose bbox comes within 2·EPS of the rect. */
function edgesNear(r: readonly Vec[], minX: number, minY: number, maxX: number, maxY: number): number[] {
  const out: number[] = [], n = r.length, m = 2 * EPS;
  for (let i = 0; i < n; i++) {
    const a = r[i]!, b = r[(i + 1) % n]!;
    if (Math.max(a[0], b[0]) < minX - m || Math.min(a[0], b[0]) > maxX + m || Math.max(a[1], b[1]) < minY - m || Math.min(a[1], b[1]) > maxY + m) continue;
    out.push(i);
  }
  return out;
}

const ringBox = (r: readonly Vec[]): [number, number, number, number] => {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const v of r) { if (v[0] < minX) minX = v[0]; if (v[0] > maxX) maxX = v[0]; if (v[1] < minY) minY = v[1]; if (v[1] > maxY) maxY = v[1]; }
  return [minX, minY, maxX, maxY];
};

/** core ringsTouch, skipping edge pairs whose bboxes are more than 2·EPS apart (they cannot touch). */
function ringsTouchFast(r1: readonly Vec[], r2: readonly Vec[]): boolean {
  const b1 = ringBox(r1), b2 = ringBox(r2);
  const e1 = edgesNear(r1, b2[0], b2[1], b2[2], b2[3]);
  if (e1.length === 0) return false;
  const e2 = edgesNear(r2, b1[0], b1[1], b1[2], b1[3]);
  const n1 = r1.length, n2 = r2.length, m = 2 * EPS;
  for (const i of e1) {
    const a = r1[i]!, b = r1[(i + 1) % n1]!;
    const lx = Math.min(a[0], b[0]) - m, hx = Math.max(a[0], b[0]) + m, ly = Math.min(a[1], b[1]) - m, hy = Math.max(a[1], b[1]) + m;
    for (const j of e2) {
      const c = r2[j]!, d = r2[(j + 1) % n2]!;
      if (Math.max(c[0], d[0]) < lx || Math.min(c[0], d[0]) > hx || Math.max(c[1], d[1]) < ly || Math.min(c[1], d[1]) > hy) continue;
      if (segmentsIntersect(a, b, c, d)) return true;
    }
  }
  return false;
}

/** = core isSimplePolygon (same tests, same answers), with the ring-against-ring scans bbox-filtered. */
export function isSimplePolygonFast(p: Polygon): boolean {
  const holes = p.holes ?? [];
  if (holes.length === 0) return isSimpleRing(p.outer);
  if (!isSimpleRing(p.outer)) return false;
  for (let i = 0; i < holes.length; i++) {
    const h = holes[i]!;
    if (!isSimpleRing(h)) return false;
    if (ringsTouchFast(p.outer, h)) return false;
    if (!pointInRing(h[0]!, p.outer)) return false;
    for (let j = i + 1; j < holes.length; j++) {
      const k = holes[j]!;
      if (ringsTouchFast(h, k) || pointInRing(k[0]!, h) || pointInRing(h[0]!, k)) return false;
    }
  }
  return true;
}
