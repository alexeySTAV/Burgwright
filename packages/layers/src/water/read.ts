// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Read helpers over the water and terrain of the layers below, for strategies (village, organic) and
// the M2 invariants: live water bodies, point-in-water, segment-in-water, and the joins tag.
import type { ReadonlyModel, WaterBody } from "@burgwright/core";
import { SpatialGrid, bboxOfPolygon, pointInPolygon, pointStrictlyInPolygon, polylineIntersectsPolygonInterior, rectsIntersect } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";

/** The `joins` tag holds a comma-separated sorted list of water ids. */
export const joinsOf = (w: { tags?: Readonly<Record<string, string>> }): string[] => (w.tags?.["joins"] ?? "").split(",").filter((s) => s.length > 0);
export const joinsTag = (ids: Iterable<string>): string => [...new Set(ids)].sort().join(",");

export interface WaterPiece {
  body: WaterBody;
  poly: Polygon;
  bbox: Rect;
}

/** Spatially indexed live water pieces (one per polygon of every body). */
export class WaterIndex {
  readonly bodies: WaterBody[];
  readonly pieces: WaterPiece[];
  private readonly grid = new SpatialGrid(200);
  constructor(bodies: readonly WaterBody[]) {
    this.bodies = [...bodies].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    this.pieces = [];
    for (const b of this.bodies) for (const p of b.area) this.pieces.push({ body: b, poly: p, bbox: bboxOfPolygon(p)! });
    this.pieces.forEach((p, i) => this.grid.insert(String(i).padStart(6, "0"), p.bbox));
  }
  static of(model: ReadonlyModel): WaterIndex {
    return new WaterIndex(Object.keys(model.water).sort().map((id) => model.water[id] as unknown as WaterBody).filter((w) => w.demolishedBy === undefined));
  }
  near(r: Rect): WaterPiece[] {
    return this.grid.query(r).map((k) => this.pieces[Number(k)]!);
  }
  /** The body whose area contains p (strictly inside), if any. */
  at(p: Vec, strict = true): WaterBody | null {
    for (const w of this.near({ minX: p[0], minY: p[1], maxX: p[0], maxY: p[1] })) {
      if (strict ? pointStrictlyInPolygon(p, w.poly) : pointInPolygon(p, w.poly)) return w.body;
    }
    return null;
  }
  /** Bodies whose interior the polyline enters. */
  crossedBy(pl: readonly Vec[]): WaterBody[] {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pl) { minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]); maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]); }
    const out = new Map<string, WaterBody>();
    for (const w of this.near({ minX, minY, maxX, maxY })) {
      if (out.has(w.body.id) || !rectsIntersect(w.bbox, { minX, minY, maxX, maxY })) continue;
      if (polylineIntersectsPolygonInterior(pl, w.poly)) out.set(w.body.id, w.body);
    }
    return [...out.keys()].sort().map((k) => out.get(k)!);
  }
}
