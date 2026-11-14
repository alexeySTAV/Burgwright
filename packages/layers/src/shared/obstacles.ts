// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Obstacles a street may not enter: water bodies (from the layers below) and areas a strategy reserves
// (plaza, citadel, church sites, the green). Queries: inside, distance, first hit along a segment.
import type { Polygon, Vec } from "@burgwright/core/geom";
import { pointInPolygon } from "@burgwright/core/geom";
import { SegmentIndex } from "../geom2/segindex.ts";

export class Obstacles {
  readonly polys: Polygon[] = [];
  private readonly seg = new SegmentIndex(50);

  add(p: Polygon): void {
    this.polys.push(p);
    this.seg.addPolygon(p, this.polys.length - 1);
  }
  addAll(ps: readonly Polygon[]): void {
    for (const p of ps) this.add(p);
  }
  contains(p: Vec): boolean {
    return this.polys.some((x) => pointInPolygon(p, x));
  }
  distance(p: Vec, r: number): number {
    return this.contains(p) ? 0 : this.seg.nearest(p, r);
  }
  /** Arc length along the polyline where it first meets an obstacle boundary (null: never). */
  firstHit(pl: readonly Vec[]): number | null {
    let acc = 0;
    for (let i = 1; i < pl.length; i++) {
      const a = pl[i - 1]!, b = pl[i]!;
      const L = Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
      const h = this.seg.firstCrossing(a, b);
      if (h !== null) return acc + h.t * L;
      acc += L;
    }
    return null;
  }
}
