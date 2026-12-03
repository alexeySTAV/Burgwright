// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Bucket grid over line segments (polygon rings, polylines): nearest distance and first crossing
// queries without scanning every segment.
import type { Polygon, Vec } from "@burgwright/core/geom";
import { segIntersect } from "./util.ts";
import { PROBE } from "../probe.ts";

export class SegmentIndex {
  private readonly cell: number;
  private readonly buckets = new Map<string, number[]>();
  private readonly segs: [Vec, Vec, number][] = [];

  constructor(cell: number) {
    this.cell = cell;
  }

  add(a: Vec, b: Vec, tag = 0): void {
    const i = this.segs.length;
    this.segs.push([a, b, tag]);
    const c = this.cell;
    const x0 = Math.floor(Math.min(a[0], b[0]) / c), x1 = Math.floor(Math.max(a[0], b[0]) / c);
    const y0 = Math.floor(Math.min(a[1], b[1]) / c), y1 = Math.floor(Math.max(a[1], b[1]) / c);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const k = `${x},${y}`;
      let l = this.buckets.get(k);
      if (l === undefined) this.buckets.set(k, (l = []));
      l.push(i);
    }
  }

  addRing(r: readonly Vec[], tag = 0): void {
    for (let i = 0; i < r.length; i++) this.add(r[i]!, r[(i + 1) % r.length]!, tag);
  }
  addPolygon(p: Polygon, tag = 0): void {
    this.addRing(p.outer, tag);
    for (const h of p.holes ?? []) this.addRing(h, tag);
  }
  addPolyline(pl: readonly Vec[], tag = 0): void {
    for (let i = 1; i < pl.length; i++) this.add(pl[i - 1]!, pl[i]!, tag);
  }

  private candidates(minX: number, minY: number, maxX: number, maxY: number): number[] {
    const c = this.cell;
    const out = new Set<number>();
    for (let x = Math.floor(minX / c); x <= Math.floor(maxX / c); x++)
      for (let y = Math.floor(minY / c); y <= Math.floor(maxY / c); y++) for (const i of this.buckets.get(`${x},${y}`) ?? []) out.add(i);
    if (PROBE !== null) { PROBE.count("segIndex.queries", 1); PROBE.count("segIndex.candidates", out.size); }
    return [...out].sort((a, b) => a - b);
  }

  /** Distance from p to the nearest segment, if within r (else Infinity). */
  nearest(p: Vec, r: number): number {
    let best = Infinity;
    for (const i of this.candidates(p[0] - r, p[1] - r, p[0] + r, p[1] + r)) {
      const [a, b] = this.segs[i]!;
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const l2 = dx * dx + dy * dy;
      const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
      const d = Math.sqrt((a[0] + dx * t - p[0]) ** 2 + (a[1] + dy * t - p[1]) ** 2);
      if (d < best) best = d;
    }
    return best <= r ? best : Infinity;
  }

  /** Smallest parameter t ∈ [0, 1] at which segment a→b meets an indexed segment (null if none). */
  firstCrossing(a: Vec, b: Vec): { t: number; tag: number } | null {
    let best: { t: number; tag: number } | null = null;
    for (const i of this.candidates(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]))) {
      const [c, d, tag] = this.segs[i]!;
      const h = segIntersect(a, b, c, d);
      if (h !== null && (best === null || h.t < best.t)) best = { t: h.t, tag };
    }
    return best;
  }
}
