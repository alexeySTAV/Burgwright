// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Blocks (M2 FR-32): the land within lot depth of the streets, minus the street carriageways, water
// (grown 0.3 m), reserved areas and other cuts, clipped to the frame. Each resulting polygon is a block,
// so blocks never overlap and follow the planar street graph's faces. Deep blocks get a lane first.
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { difference, intersection, union } from "../geom2/boolean.ts";
import { capsules } from "../geom2/buffer.ts";
import { add, obb } from "../geom2/util.ts";
import type { GEdge, StreetGraph } from "./graph.ts";
import type { Obstacles } from "./obstacles.ts";

export interface BlockOptions {
  /** Lot depth reach of an edge (0: no lots along it). */
  depthFor(e: GEdge): number;
  /** Polygons subtracted besides streets (water grown, reserved sites, wall strips). */
  cuts: readonly Polygon[];
  frame: Rect;
}

export const fronts = (e: GEdge): boolean => e.crossing === undefined && e.alive;

export function computeBlocks(g: StreetGraph, opt: BlockOptions): Polygon[] {
  const live = g.live();
  const reach: Polygon[] = [];
  for (const e of live) {
    const d = fronts(e) ? opt.depthFor(e) : 0;
    if (d > 0) reach.push(...capsules(e.path, e.width / 2 + d, 1));
  }
  if (reach.length === 0) return [];
  const f = opt.frame;
  const inset: Polygon = { outer: [[f.minX + 1, f.minY + 1], [f.maxX - 1, f.minY + 1], [f.maxX - 1, f.maxY - 1], [f.minX + 1, f.maxY - 1]] };
  const extent = intersection(union(reach), inset);
  const streets = union(live.flatMap((e) => capsules(e.path, e.width / 2, 0.15)));
  const cuts = opt.cuts.length > 0 ? union([...opt.cuts]) : [];
  return difference(extent, streets, cuts);
}

/**
 * Inserts a lane along the long axis of every block deeper than `maxDepth` on both sides (FR-32).
 * Returns the number of lanes added.
 */
export function insertLanes(g: StreetGraph, blocks: readonly Polygon[], maxDepth: (b: Polygon) => number, obstacles: Obstacles): number {
  let added = 0;
  for (const b of blocks) {
    const box = obb(b.outer);
    const D = maxDepth(b);
    if (2 * box.halfWid < 2.6 * D || box.halfLen < 2 * D) continue;
    const dirs: Vec[] = [box.u, [-box.u[0], -box.u[1]]];
    const hits = dirs.map((u) => g.firstHit([box.c, add(box.c, u, box.halfLen + 40)], 0.01, new Set()));
    if (hits[0] === null || hits[1] === null) continue;
    const h0 = hits[0]!, h1 = hits[1]!;
    if (h0.e.crossing !== undefined || h1.e.crossing !== undefined || h0.e.id === h1.e.id) continue;
    const path: Vec[] = [h1.pt, h0.pt];
    if (obstacles.firstHit(path) !== null) continue;
    const n1 = g.split(h1.e.id, h1.es);
    const h0b = g.firstHit([box.c, add(box.c, box.u, box.halfLen + 40)], 0.01, new Set());
    if (h0b === null) continue;
    const n0 = g.split(h0b.e.id, h0b.es);
    if (n0 === n1) continue;
    if (g.edge(n1, n0, [g.nodes[n1]!.at, g.nodes[n0]!.at], { cls: "lane", role: "lane", depth: 2 }) !== null) added++;
  }
  return added;
}
