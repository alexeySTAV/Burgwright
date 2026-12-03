// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// What a settlement strategy knows about its site: frame, terrain (from the base layer), water bodies
// with spatial indexes, and the terrain-grid nodes too close to water for a road.
import type { LayerContext, Terrain, WaterBody } from "@burgwright/core";
import { pointInPolygon } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { grow } from "../geom2/buffer.ts";
import { SegmentIndex } from "../geom2/segindex.ts";
import { WaterIndex } from "../water/read.ts";
import { PROBE } from "../probe.ts";
import { frameGrid, gridOf, heightAt, nodePos, slopeAt } from "../water/terrain.ts";
import type { Grid } from "../water/terrain.ts";

export interface Site {
  frame: Rect;
  centre: Vec;
  side: number;
  terrain: Terrain;
  grid: Grid;
  water: WaterIndex;
  waterSeg: SegmentIndex;
  /** 1 where a grid node is inside water or within one cell of it. */
  blocked: Uint8Array;
  height(p: Vec): number;
  slope(p: Vec): number;
  /** Distance from p to the nearest water (0 inside), capped at r. */
  waterDist(p: Vec, r: number): number;
  /** Water grown by 0.3 m (computed once, on first use): what blocks subtract. */
  waterCut(): Polygon[];
}

export function makeSite(ctx: LayerContext): Site {
  const f = ctx.frame;
  const below = ctx.below;
  const terrain: Terrain = below.terrain !== null
    ? { cellM: below.terrain.cellM, origin: [below.terrain.origin[0], below.terrain.origin[1]] as Vec, cols: below.terrain.cols, rows: below.terrain.rows, heights: Array.from(below.terrain.heights) }
    : (() => {
      const g = frameGrid(f);
      return { cellM: g.cellM, origin: [g.ox, g.oy] as Vec, cols: g.cols, rows: g.rows, heights: new Array<number>(g.cols * g.rows).fill(5) };
    })();
  const grid = gridOf(terrain);
  const bodies = Object.keys(below.water).sort().map((id) => plain(below.water[id]) as WaterBody).filter((w) => w.demolishedBy === undefined);
  const water = new WaterIndex(bodies);
  const waterSeg = new SegmentIndex(Math.max(50, grid.cellM * 2));
  for (const p of water.pieces) waterSeg.addPolygon(p.poly);
  const N = grid.cols * grid.rows;
  const blocked = new Uint8Array(N);
  if (water.pieces.length > 0) {
    for (let i = 0; i < N; i++) {
      const p = nodePos(grid, i);
      if (water.at(p, false) !== null || waterSeg.nearest(p, grid.cellM) < grid.cellM) blocked[i] = 1;
    }
  }
  const site: Site = {
    frame: { ...f },
    centre: [(f.minX + f.maxX) / 2, (f.minY + f.maxY) / 2],
    side: Math.max(f.maxX - f.minX, f.maxY - f.minY),
    terrain, grid, water, waterSeg, blocked,
    height: (p) => heightAt(terrain, p),
    slope: (p) => slopeAt(terrain, p),
    waterDist: (p, r) => (water.pieces.some((w) => pointInPolygon(p, w.poly)) ? 0 : Math.min(r, waterSeg.nearest(p, r))),
    waterCut: () => (cut ??= water.pieces.length > 0 ? grow(water.pieces.map((w) => w.poly), 0.3) : []),
  };
  let cut: Polygon[] | undefined;
  return site;
}

/** A plain deep copy of a read-only view (structuredClone cannot clone the core's proxies). */
export const plain = <T>(x: unknown): T => {
  if (PROBE !== null) PROBE.count("clone.plain", 1);
  return JSON.parse(JSON.stringify(x)) as T;
};
