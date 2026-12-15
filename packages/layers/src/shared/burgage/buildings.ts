// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (idea source: spikes/M2/oracle/b1.ts, ours; the 0.5 m occupancy raster there is replaced by exact geometry in a local spatial hash)
//
// Burgage layer, step 34b (M2 §6.5.9): obstacle index (streets, reserved land, landmarks, placed buildings) and the exact
// rectangle tests behind the hard-validity rules. Nothing is rasterised, so cost scales with local density, not settlement area.
export type Pt = [number, number];
/** Hit kinds returned by `Occupancy.hit`. */
export const HIT_NONE = 0, HIT_BLOCK = 1, HIT_RESERVED = 2;

interface Prim {
  k: 0 | 1 | 2; // capsule, solid polygon (outer minus holes), convex rect
  x0: number; y0: number; x1: number; y1: number; // bbox
  res: boolean;
  mk?: boolean; // the market square's own reserved land: market-front plots may abut it (see hit)
  a?: Pt; b?: Pt; r?: number;
  outer?: Pt[]; holes?: Pt[][];
  ring?: Pt[];
}

const CELL = 30;
const cellKey = (i: number, j: number): number => (i + 32768) * 65536 + (j + 32768);

function pip(p: Pt, ring: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!, b = ring[j]!;
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
const cross = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
function segSeg(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const d1 = cross(a[0], a[1], b[0], b[1], c[0], c[1]), d2 = cross(a[0], a[1], b[0], b[1], d[0], d[1]);
  const d3 = cross(c[0], c[1], d[0], d[1], a[0], a[1]), d4 = cross(c[0], c[1], d[0], d[1], b[0], b[1]);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}
function ptSegD2(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  let t = L2 > 0 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = a[0] + dx * t - p[0], qy = a[1] + dy * t - p[1];
  return qx * qx + qy * qy;
}
/** Is a point inside (or on) the convex quad? */
function inQuad(p: Pt, q: readonly Pt[]): boolean {
  let pos = false, neg = false;
  for (let i = 0; i < 4; i++) {
    const a = q[i]!, b = q[(i + 1) % 4]!, c = cross(a[0], a[1], b[0], b[1], p[0], p[1]);
    if (c > 0) pos = true; else if (c < 0) neg = true;
  }
  return !(pos && neg);
}
/** Does the segment ab come within r of the convex quad (touching counts)? */
function segQuadWithin(a: Pt, b: Pt, r: number, q: readonly Pt[]): boolean {
  if (inQuad(a, q) || inQuad(b, q)) return true;
  const r2 = r * r;
  for (let i = 0; i < 4; i++) {
    const c = q[i]!, d = q[(i + 1) % 4]!;
    if (segSeg(a, b, c, d)) return true;
    if (Math.min(ptSegD2(a, c, d), ptSegD2(b, c, d), ptSegD2(c, a, b), ptSegD2(d, a, b)) <= r2) return true;
  }
  return false;
}
/** Do two convex quads overlap by more than a hair (shared edges are fine)? */
function quadsOverlap(p: readonly Pt[], q: readonly Pt[]): boolean {
  for (const s of [p, q]) for (let i = 0; i < 4; i++) {
    const a = s[i]!, b = s[(i + 1) % 4]!, nx = a[1] - b[1], ny = b[0] - a[0];
    let p0 = Infinity, p1 = -Infinity, q0 = Infinity, q1 = -Infinity;
    for (const v of p) { const d = v[0] * nx + v[1] * ny; if (d < p0) p0 = d; if (d > p1) p1 = d; }
    for (const v of q) { const d = v[0] * nx + v[1] * ny; if (d < q0) q0 = d; if (d > q1) q1 = d; }
    const len = Math.sqrt(nx * nx + ny * ny) || 1;
    if ((Math.min(p1, q1) - Math.max(p0, q0)) / len <= 1e-6) return false;
  }
  return true;
}

export class Occupancy {
  private prims: Prim[] = [];
  private grid = new Map<number, number[]>();
  private seen: number[] = [];
  private stamp = 0;

  private put(p: Prim): void {
    const id = this.prims.length;
    this.prims.push(p);
    this.seen.push(0);
    const i0 = Math.floor(p.x0 / CELL), i1 = Math.floor(p.x1 / CELL), j0 = Math.floor(p.y0 / CELL), j1 = Math.floor(p.y1 / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = cellKey(i, j);
      let l = this.grid.get(k);
      if (l === undefined) { l = []; this.grid.set(k, l); }
      l.push(id);
    }
  }
  /** A street, wall or quay line with a clearance radius. */
  addCapsule(a: Pt, b: Pt, r: number, res: boolean, mk = false): void {
    this.put({ k: 0, a, b, r, res, mk, x0: Math.min(a[0], b[0]) - r, x1: Math.max(a[0], b[0]) + r, y0: Math.min(a[1], b[1]) - r, y1: Math.max(a[1], b[1]) + r });
  }
  addLine(line: readonly Pt[], r: number, res: boolean, mk = false): void {
    for (let i = 1; i < line.length; i++) this.addCapsule(line[i - 1]!, line[i]!, r, res, mk);
  }
  /** A solid polygon (outer minus holes); `margin` also keeps buildings that far from its boundary. */
  addPoly(outer: readonly Pt[], holes: readonly (readonly Pt[])[], res: boolean, margin = 0, mk = false): void {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of outer) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    this.put({ k: 1, outer: outer as Pt[], holes: holes as Pt[][], res, mk, x0, y0, x1, y1 });
    for (const ring of [outer, ...holes]) for (let i = 0; i < ring.length; i++) this.addCapsule(ring[i]!, ring[(i + 1) % ring.length]!, Math.max(margin, 1e-6), res, mk);
  }
  /** A placed building rectangle. */
  addRect(q: readonly Pt[]): void {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of q) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    this.put({ k: 2, ring: q as Pt[], res: false, x0, y0, x1, y1 });
  }

  /** First obstacle the convex quad `q` touches; HIT_NONE when it is free. `front` (quad built from the kerb, far side = q[2], q[3]): the market square's own
   *  reserved polygon (whose boundary lies at or just outside the market edges) only refuses a quad that reaches into it, so rank-0 plots may abut the square. */
  hit(q: readonly Pt[], front = false): number {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of q) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const st = ++this.stamp;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) {
      const l = this.grid.get(cellKey(i, j));
      if (l === undefined) continue;
      for (const id of l) {
        if (this.seen[id] === st) continue;
        this.seen[id] = st;
        const p = this.prims[id]!;
        if (p.x1 < x0 || p.x0 > x1 || p.y1 < y0 || p.y0 > y1) continue;
        let h = false;
        if (front && p.mk === true) {
          if (p.k === 1 && (pip(q[2]!, p.outer!) || pip(q[3]!, p.outer!)) && !p.holes!.some((hh) => pip(q[2]!, hh))) return HIT_RESERVED;
          continue;
        }
        if (p.k === 0) h = segQuadWithin(p.a!, p.b!, p.r!, q);
        else if (p.k === 2) h = quadsOverlap(q, p.ring!);
        else {
          const c: Pt = [cx, cy];
          if (inQuad(p.outer![0]!, q)) h = true;
          else if (pip(c, p.outer!) && inQuad(c, q) && !p.holes!.some((hh) => pip(c, hh))) h = true;
          else if (pip(q[0]!, p.outer!) && !p.holes!.some((hh) => pip(q[0]!, hh))) h = true;
        }
        if (h) return p.res ? HIT_RESERVED : HIT_BLOCK;
      }
    }
    return HIT_NONE;
  }
}
