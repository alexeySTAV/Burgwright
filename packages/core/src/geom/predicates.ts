// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Geometric predicates: orientation, segment intersection, point-in-polygon, simplicity, overlap,
// distances. On the 0.1 m grid every non-zero orientation determinant is a multiple of 0.01 m², so
// comparing against EPS (far below 0.01, far above float error at 24 km) is exact for stored geometry.
import type { Polygon, Rect, Ring, Vec } from "./types.ts";
import { bboxOfPoints, rectsIntersect } from "./basic.ts";

export const EPS = 1e-6;

/** Orientation of c relative to a→b: 1 left (CCW), -1 right, 0 collinear. */
export function orient(a: Vec, b: Vec, c: Vec): -1 | 0 | 1 {
  const d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  return d > EPS ? 1 : d < -EPS ? -1 : 0;
}

/** For c collinear with a,b: is c within the closed bbox of segment ab? */
function onSegmentCollinear(a: Vec, b: Vec, c: Vec): boolean {
  return (
    Math.min(a[0], b[0]) - EPS <= c[0] && c[0] <= Math.max(a[0], b[0]) + EPS &&
    Math.min(a[1], b[1]) - EPS <= c[1] && c[1] <= Math.max(a[1], b[1]) + EPS
  );
}

export const pointOnSegment = (p: Vec, a: Vec, b: Vec): boolean => onSegmentCollinear(a, b, p) && orient(a, b, p) === 0;

/** Closed segments ab and cd share at least one point (touching and collinear overlap count). */
export function segmentsIntersect(a: Vec, b: Vec, c: Vec, d: Vec): boolean {
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  if (o1 !== o2 && o3 !== o4 && o1 !== 0 && o2 !== 0 && o3 !== 0 && o4 !== 0) return true;
  if (o1 === 0 && onSegmentCollinear(a, b, c)) return true;
  if (o2 === 0 && onSegmentCollinear(a, b, d)) return true;
  if (o3 === 0 && onSegmentCollinear(c, d, a)) return true;
  if (o4 === 0 && onSegmentCollinear(c, d, b)) return true;
  return false;
}

/** Segments cross at a single point interior to both (no touching, no collinearity). */
export function segmentsCrossProperly(a: Vec, b: Vec, c: Vec, d: Vec): boolean {
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

/** Crossing-number test against one ring. Points exactly on the boundary may go either way. */
export function pointInRing(p: Vec, r: readonly Vec[]): boolean {
  let inside = false;
  const n = r.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const a = r[i]!;
    const b = r[j]!;
    if (a[1] > p[1] !== b[1] > p[1]) {
      const x = a[0] + ((p[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1]);
      if (p[0] < x) inside = !inside;
    }
  }
  return inside;
}

export function pointOnRingBoundary(p: Vec, r: readonly Vec[]): boolean {
  const n = r.length;
  for (let i = 0; i < n; i++) if (pointOnSegment(p, r[i]!, r[(i + 1) % n]!)) return true;
  return false;
}

/** Point inside the polygon's area (inside outer, outside every hole). Boundary is unspecified. */
export function pointInPolygon(p: Vec, poly: Polygon): boolean {
  if (!pointInRing(p, poly.outer)) return false;
  for (const h of poly.holes ?? []) if (pointInRing(p, h)) return false;
  return true;
}

/** Point strictly inside the polygon's area: inside and on no boundary. */
export function pointStrictlyInPolygon(p: Vec, poly: Polygon): boolean {
  if (poly.outer.length > INDEX_MIN_VERTICES) return pointStrictlyIndexed(p, indexFor(poly));
  if (pointOnRingBoundary(p, poly.outer)) return false;
  for (const h of poly.holes ?? []) if (pointOnRingBoundary(p, h)) return false;
  return pointInPolygon(p, poly);
}

function* ringEdges(r: readonly Vec[]): Generator<[Vec, Vec]> {
  const n = r.length;
  for (let i = 0; i < n; i++) yield [r[i]!, r[(i + 1) % n]!];
}

export function* polygonEdges(p: Polygon): Generator<[Vec, Vec]> {
  yield* ringEdges(p.outer);
  for (const h of p.holes ?? []) yield* ringEdges(h);
}

/**
 * True if a ring is simple: no two non-adjacent edges touch, adjacent edges meet only at their
 * shared vertex (no fold-back), and no zero-length edges. Uses a uniform grid for long rings.
 */
export function isSimpleRing(r: readonly Vec[]): boolean {
  const n = r.length;
  if (n < 3) return false;
  for (let i = 0; i < n; i++) {
    const a = r[i]!;
    const b = r[(i + 1) % n]!;
    if (a[0] === b[0] && a[1] === b[1]) return false;
  }
  // Short rings: every pair, without materializing the pair list (hot; same tests as below).
  if (n <= 64) {
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (edgePairBad(r, n, i, j)) return false;
    return true;
  }
  for (const [i, j] of candidatePairs(r)) if (edgePairBad(r, n, i, j)) return false;
  return true;
}

/** Edges i < j of ring r (n vertices) fold back onto each other (adjacent) or touch (non-adjacent). */
function edgePairBad(r: readonly Vec[], n: number, i: number, j: number): boolean {
  const a = r[i]!;
  const b = r[(i + 1) % n]!;
  const c = r[j]!;
  const d = r[(j + 1) % n]!;
  const adjacent = j === i + 1 || (i === 0 && j === n - 1);
  if (adjacent) {
    // Shared vertex: (i+1 === j) shares b===c; (0, n-1) shares a===d. Fold-back = collinear overlap.
    const shared = j === i + 1 ? b : a, p = j === i + 1 ? a : b, s = j === i + 1 ? d : c;
    // collinear: overlapping if s lies back along shared→p, or p along shared→s
    return orient(p, shared, s) === 0 && (onSegmentCollinear(shared, p, s) || onSegmentCollinear(shared, s, p));
  }
  // Segments whose boxes are disjoint (strictly) cannot touch.
  if (Math.max(a[0], b[0]) < Math.min(c[0], d[0]) || Math.max(c[0], d[0]) < Math.min(a[0], b[0])
    || Math.max(a[1], b[1]) < Math.min(c[1], d[1]) || Math.max(c[1], d[1]) < Math.min(a[1], b[1])) return false;
  return segmentsIntersect(a, b, c, d);
}

/** Pairs (i<j) of edge indices whose bboxes may intersect; all pairs for short rings. */
function candidatePairs(r: readonly Vec[]): [number, number][] {
  const n = r.length;
  const out: [number, number][] = [];
  if (n <= 64) {
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j]);
    return out;
  }
  const bb = bboxOfPoints(r)!;
  const cells = Math.max(1, Math.ceil(Math.sqrt(n)));
  const cw = (bb.maxX - bb.minX) / cells || 1;
  const ch = (bb.maxY - bb.minY) / cells || 1;
  const grid = new Map<number, number[]>();
  const cellOf = (x: number, y: number): [number, number] => [
    Math.min(cells - 1, Math.max(0, Math.floor((x - bb.minX) / cw))),
    Math.min(cells - 1, Math.max(0, Math.floor((y - bb.minY) / ch))),
  ];
  for (let i = 0; i < n; i++) {
    const a = r[i]!;
    const b = r[(i + 1) % n]!;
    const [x0, y0] = cellOf(Math.min(a[0], b[0]) - EPS, Math.min(a[1], b[1]) - EPS);
    const [x1, y1] = cellOf(Math.max(a[0], b[0]) + EPS, Math.max(a[1], b[1]) + EPS);
    for (let cx = x0; cx <= x1; cx++)
      for (let cy = y0; cy <= y1; cy++) {
        const k = cy * cells + cx;
        let list = grid.get(k);
        if (list === undefined) grid.set(k, (list = []));
        list.push(i);
      }
  }
  const seen = new Set<number>();
  for (const list of grid.values()) {
    for (let x = 0; x < list.length; x++)
      for (let y = x + 1; y < list.length; y++) {
        const i = Math.min(list[x]!, list[y]!);
        const j = Math.max(list[x]!, list[y]!);
        const key = i * n + j;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push([i, j]);
      }
  }
  out.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  return out;
}

/** Two rings share any point (edge contact or crossing). */
function ringsTouch(r1: readonly Vec[], r2: readonly Vec[]): boolean {
  const n1 = r1.length, n2 = r2.length;
  for (let i = 0; i < n1; i++) {
    const a = r1[i]!, b = r1[i + 1 === n1 ? 0 : i + 1]!;
    for (let j = 0; j < n2; j++) if (segmentsIntersect(a, b, r2[j]!, r2[j + 1 === n2 ? 0 : j + 1]!)) return true;
  }
  return false;
}

/**
 * A polygon is simple (INV-03 geometry part): every ring simple, holes strictly inside the outer
 * ring, rings pairwise non-touching, holes not nested in each other.
 */
export function isSimplePolygon(p: Polygon): boolean {
  if (!isSimpleRing(p.outer)) return false;
  const holes = p.holes ?? [];
  for (let i = 0; i < holes.length; i++) {
    const h = holes[i]!;
    if (!isSimpleRing(h)) return false;
    if (ringsTouch(p.outer, h)) return false;
    if (!pointInRing(h[0]!, p.outer)) return false;
    for (let j = i + 1; j < holes.length; j++) {
      const k = holes[j]!;
      if (ringsTouch(h, k) || pointInRing(k[0]!, h) || pointInRing(h[0]!, k)) return false;
    }
  }
  return true;
}

/** Segment ab passes through the polygon's interior (not merely touching its boundary). */
export function segmentIntersectsPolygonInterior(a: Vec, b: Vec, poly: Polygon): boolean {
  return segInterior(a, b, poly, bboxOfPoints(poly.outer), poly.outer.length > INDEX_MIN_VERTICES ? indexFor(poly) : null);
}

function segInterior(a: Vec, b: Vec, poly: Polygon, pb: Rect | null, idx: EdgeIndex | null = null): boolean {
  const loMX = Math.min(a[0], b[0]), hiMX = Math.max(a[0], b[0]), loMY = Math.min(a[1], b[1]), hiMY = Math.max(a[1], b[1]);
  if (pb === null || !(loMX <= pb.maxX && pb.minX <= hiMX && loMY <= pb.maxY && pb.minY <= hiMY)) return false;
  if (idx !== null) return segInteriorIndexed(a, b, poly, pb, idx, loMX, hiMX, loMY, hiMY);
  const rings = poly.holes === undefined || poly.holes.length === 0 ? [poly.outer] : [poly.outer, ...poly.holes];
  for (const r of rings) {
    const n = r.length;
    for (let i = 0; i < n; i++) {
      const c = r[i]!, d = r[i + 1 === n ? 0 : i + 1]!;
      // A proper crossing needs overlapping bboxes; skip the exact test for the rest.
      if ((c[0] < loMX && d[0] < loMX) || (c[0] > hiMX && d[0] > hiMX) || (c[1] < loMY && d[1] < loMY) || (c[1] > hiMY && d[1] > hiMY)) continue;
      if (segmentsCrossProperly(a, b, c, d)) return true;
    }
  }
  // No proper crossing: the segment is split by boundary vertices into pieces that are each wholly
  // inside or outside. Test the midpoint of every piece.
  const ts: number[] = [0, 1];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return pointStrictlyInPolygon(a, poly);
  for (const r of rings) {
    for (const c of r) {
      if (c[0] < loMX - EPS || c[0] > hiMX + EPS || c[1] < loMY - EPS || c[1] > hiMY + EPS) continue;
      if (pointOnSegment(c, a, b)) ts.push(((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / len2);
    }
  }
  ts.sort((x, y) => x - y);
  for (let i = 1; i < ts.length; i++) {
    const t = (ts[i - 1]! + ts[i]!) / 2;
    if (ts[i]! - ts[i - 1]! <= 0) continue;
    const mx = a[0] + dx * t, my = a[1] + dy * t;
    // Outside the outer ring's bbox a point is never strictly inside (pointInRing finds no crossing parity).
    if (mx < pb.minX || mx > pb.maxX || my < pb.minY || my > pb.maxY) continue;
    if (pointStrictlyInPolygon([mx, my], poly)) return true;
  }
  return false;
}

// ---- Edge index for large polygons (river, coast, E): bucket grid of edges, built once per polygon
// object. Queries only narrow the candidate edge set; every predicate applied to a candidate is the same
// exact one as the brute-force path, so results are identical (candidates are a superset of what matters).
let INDEX_MIN_VERTICES = 256;
/** Test hook: set the vertex count above which the edge index is used (Infinity = brute force); returns the old value. */
export function setEdgeIndexThreshold(n: number): number {
  const old = INDEX_MIN_VERTICES;
  INDEX_MIN_VERTICES = n;
  return old;
}

interface EdgeIndex {
  outer: readonly Vec[];
  holes: readonly (readonly Vec[])[] | undefined;
  outerLen: number;
  nRings: number;
  ax: Float64Array; ay: Float64Array; bx: Float64Array; by: Float64Array; // edge start, end (ring order)
  ring: Int32Array;
  minX: number; minY: number; cw: number; ch: number; nx: number; ny: number;
  cellStart: Int32Array; cellEdges: Int32Array;
  stamp: Int32Array; gen: number;
}

const edgeIndexCache = new WeakMap<object, EdgeIndex>();

function indexFor(poly: Polygon): EdgeIndex {
  let ix = edgeIndexCache.get(poly);
  if (ix === undefined || ix.outer !== poly.outer || ix.holes !== poly.holes || ix.outerLen !== poly.outer.length) {
    ix = buildEdgeIndex(poly);
    edgeIndexCache.set(poly, ix);
  }
  return ix;
}

function buildEdgeIndex(poly: Polygon): EdgeIndex {
  const rings: (readonly Vec[])[] = [poly.outer, ...(poly.holes ?? [])];
  let n = 0;
  for (const r of rings) n += r.length;
  const ax = new Float64Array(n), ay = new Float64Array(n), bx = new Float64Array(n), by = new Float64Array(n);
  const ring = new Int32Array(n);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let k = 0;
  for (let ri = 0; ri < rings.length; ri++) {
    const r = rings[ri]!;
    const m = r.length;
    for (let i = 0; i < m; i++, k++) {
      const a = r[i]!, b = r[i + 1 === m ? 0 : i + 1]!;
      ax[k] = a[0]; ay[k] = a[1]; bx[k] = b[0]; by[k] = b[1]; ring[k] = ri;
      if (a[0] < minX) minX = a[0];
      if (a[0] > maxX) maxX = a[0];
      if (a[1] < minY) minY = a[1];
      if (a[1] > maxY) maxY = a[1];
    }
  }
  const w = maxX - minX, h = maxY - minY;
  const s = Math.sqrt(Math.max(w * h, 1e-9) / Math.max(1, n / 2));
  const nx = Math.min(1024, Math.max(1, Math.ceil(w / s))), ny = Math.min(1024, Math.max(1, Math.ceil(h / s)));
  const cw = w / nx || 1, ch = h / ny || 1;
  const ix: EdgeIndex = {
    outer: poly.outer, holes: poly.holes, outerLen: poly.outer.length, nRings: rings.length,
    ax, ay, bx, by, ring, minX, minY, cw, ch, nx, ny,
    cellStart: new Int32Array(nx * ny + 1), cellEdges: new Int32Array(0), stamp: new Int32Array(n), gen: 0,
  };
  const range = (e: number): [number, number, number, number] => [
    cellCol(ix, Math.min(ax[e]!, bx[e]!) - EPS), cellRow(ix, Math.min(ay[e]!, by[e]!) - EPS),
    cellCol(ix, Math.max(ax[e]!, bx[e]!) + EPS), cellRow(ix, Math.max(ay[e]!, by[e]!) + EPS),
  ];
  const counts = ix.cellStart;
  for (let e = 0; e < n; e++) {
    const [c0, r0, c1, r1] = range(e);
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) counts[cy * nx + cx + 1]!++;
  }
  for (let c = 0; c < nx * ny; c++) counts[c + 1]! += counts[c]!;
  const fill = counts.slice(0, nx * ny);
  const cellEdges = new Int32Array(counts[nx * ny]!);
  for (let e = 0; e < n; e++) {
    const [c0, r0, c1, r1] = range(e);
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) cellEdges[fill[cy * nx + cx]!++] = e;
  }
  ix.cellEdges = cellEdges;
  return ix;
}

const cellCol = (ix: EdgeIndex, x: number): number => Math.min(ix.nx - 1, Math.max(0, Math.floor((x - ix.minX) / ix.cw)));
const cellRow = (ix: EdgeIndex, y: number): number => Math.min(ix.ny - 1, Math.max(0, Math.floor((y - ix.minY) / ix.ch)));

/** Distinct edges registered in any cell of the column/row box (inclusive), each once. */
function edgesInCells(ix: EdgeIndex, c0: number, r0: number, c1: number, r1: number): number[] {
  const out: number[] = [];
  if (++ix.gen >= 0x7ffffff0) { ix.stamp.fill(0); ix.gen = 1; }
  const g = ix.gen;
  for (let cy = r0; cy <= r1; cy++)
    for (let cx = c0; cx <= c1; cx++) {
      const c = cy * ix.nx + cx;
      for (let q = ix.cellStart[c]!, qe = ix.cellStart[c + 1]!; q < qe; q++) {
        const e = ix.cellEdges[q]!;
        if (ix.stamp[e] !== g) { ix.stamp[e] = g; out.push(e); }
      }
    }
  return out;
}

function pointStrictlyIndexed(p: Vec, ix: EdgeIndex): boolean {
  const px = p[0], py = p[1];
  // Boundary: edges whose EPS-grown bbox holds p.
  const near = edgesInCells(ix, cellCol(ix, px - EPS), cellRow(ix, py - EPS), cellCol(ix, px + EPS), cellRow(ix, py + EPS));
  for (const e of near) if (pointOnSegment(p, [ix.ax[e]!, ix.ay[e]!], [ix.bx[e]!, ix.by[e]!])) return false;
  // Parity per ring (as pointInRing): only edges straddling py with crossing x right of px matter, all
  // of which are registered in row(py) at columns >= col(px) (small margin for float rounding of x).
  const row = cellRow(ix, py);
  const cand = edgesInCells(ix, cellCol(ix, px - 1e-3), row, ix.nx - 1, row);
  const toggles = new Uint8Array(ix.nRings);
  for (const e of cand) {
    const a0 = ix.bx[e]!, a1 = ix.by[e]!, b0 = ix.ax[e]!, b1 = ix.ay[e]!; // pointInRing: a = r[i], b = r[i-1]
    if (a1 > py !== b1 > py) {
      const x = a0 + ((py - a1) * (b0 - a0)) / (b1 - a1);
      if (px < x) toggles[ix.ring[e]!]! ^= 1;
    }
  }
  if (toggles[0] === 0) return false;
  for (let i = 1; i < ix.nRings; i++) if (toggles[i] === 1) return false;
  return true;
}

function segInteriorIndexed(
  a: Vec, b: Vec, poly: Polygon, pb: Rect, ix: EdgeIndex, loMX: number, hiMX: number, loMY: number, hiMY: number,
): boolean {
  const cand = edgesInCells(ix, cellCol(ix, loMX - EPS), cellRow(ix, loMY - EPS), cellCol(ix, hiMX + EPS), cellRow(ix, hiMY + EPS));
  for (const e of cand) {
    const cx = ix.ax[e]!, cy = ix.ay[e]!, dx = ix.bx[e]!, dy = ix.by[e]!;
    if ((cx < loMX && dx < loMX) || (cx > hiMX && dx > hiMX) || (cy < loMY && dy < loMY) || (cy > hiMY && dy > hiMY)) continue;
    if (segmentsCrossProperly(a, b, [cx, cy], [dx, dy])) return true;
  }
  const ts: number[] = [0, 1];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return pointStrictlyIndexed(a, ix);
  for (const e of cand) {
    const c: Vec = [ix.ax[e]!, ix.ay[e]!];
    if (c[0] < loMX - EPS || c[0] > hiMX + EPS || c[1] < loMY - EPS || c[1] > hiMY + EPS) continue;
    if (pointOnSegment(c, a, b)) ts.push(((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / len2);
  }
  ts.sort((x, y) => x - y);
  for (let i = 1; i < ts.length; i++) {
    const t = (ts[i - 1]! + ts[i]!) / 2;
    if (ts[i]! - ts[i - 1]! <= 0) continue;
    const mx = a[0] + dx * t, my = a[1] + dy * t;
    if (mx < pb.minX || mx > pb.maxX || my < pb.minY || my > pb.maxY) continue;
    if (pointStrictlyIndexed([mx, my], ix)) return true;
  }
  return false;
}

export function polylineIntersectsPolygonInterior(pl: readonly Vec[], poly: Polygon): boolean {
  for (let i = 1; i < pl.length; i++) if (segmentIntersectsPolygonInterior(pl[i - 1]!, pl[i]!, poly)) return true;
  return false;
}

/** The interiors of two polygons overlap (sharing only boundary does not count). */
export function polygonsOverlap(p: Polygon, r: Polygon): boolean {
  const pb = bboxOfPoints(p.outer);
  const rb = bboxOfPoints(r.outer);
  if (pb === null || rb === null || !rectsIntersect(pb, rb)) return false;
  // Index loops, not the polygonEdges generator: this is the hottest predicate in town generation.
  if (ringsEnterInterior(p, r, rb) || ringsEnterInterior(r, p, pb)) return true;
  // Boundaries do not enter each other's interiors: either disjoint, one inside the other, or equal.
  const ip = interiorPoint(p);
  const ir = interiorPoint(r);
  return (ip !== null && pointStrictlyInPolygon(ip, r)) || (ir !== null && pointStrictlyInPolygon(ir, p));
}

/** Some edge of p (outer ring, then holes, in order) passes through r's interior (segInterior). */
function ringsEnterInterior(p: Polygon, r: Polygon, rb: Rect): boolean {
  const rings = p.holes === undefined || p.holes.length === 0 ? [p.outer] : [p.outer, ...p.holes];
  const idx = r.outer.length > INDEX_MIN_VERTICES ? indexFor(r) : null;
  for (const ring of rings) {
    const n = ring.length;
    for (let i = 0; i < n; i++) if (segInterior(ring[i]!, ring[i + 1 === n ? 0 : i + 1]!, r, rb, idx)) return true;
  }
  return false;
}

/** Some point strictly inside the polygon, found deterministically; null if none was found. */
export function interiorPoint(p: Polygon): Vec | null {
  const r = p.outer;
  const n = r.length;
  // Try midpoints of chords between vertex i and its neighbours' midpoint, then the vertex mean.
  for (let i = 0; i < n; i++) {
    const a = r[(i + n - 1) % n]!;
    const b = r[i]!;
    const c = r[(i + 1) % n]!;
    for (const t of [0.5, 0.1, 0.01]) {
      const m: Vec = [b[0] + (((a[0] + c[0]) / 2 - b[0]) * t), b[1] + (((a[1] + c[1]) / 2 - b[1]) * t)];
      if (pointStrictlyInPolygon(m, p)) return m;
    }
  }
  return null;
}

/** Distance from p to segment ab. */
export function distPointSegment(p: Vec, a: Vec, b: Vec): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const x = a[0] + t * dx - p[0];
  const y = a[1] + t * dy - p[1];
  return Math.sqrt(x * x + y * y);
}

/** Distance between segments ab and cd (0 if they intersect). */
export function distSegmentSegment(a: Vec, b: Vec, c: Vec, d: Vec): number {
  if (segmentsIntersect(a, b, c, d)) return 0;
  return Math.min(distPointSegment(a, c, d), distPointSegment(b, c, d), distPointSegment(c, a, b), distPointSegment(d, a, b));
}

/** Minimum distance between a polyline and a ring's boundary. */
export function distPolylineRing(pl: readonly Vec[], r: Ring): number {
  let best = Infinity;
  const n = r.length;
  for (let i = 1; i < pl.length; i++)
    for (let j = 0; j < n; j++) {
      const x = distSegmentSegment(pl[i - 1]!, pl[i]!, r[j]!, r[j + 1 === n ? 0 : j + 1]!);
      if (x < best) best = x;
    }
  return best;
}
