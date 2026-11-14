// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Blocks (M2 FR-32): the land within lot depth of the streets, minus the street carriageways, water
// (grown 0.3 m), reserved areas and other cuts, clipped to the frame. Each resulting polygon is a block,
// so blocks never overlap and follow the planar street graph's faces. Deep blocks get a lane first.
import { bboxOfPolygon, isCCW, isSimplePolygon, polygonArea } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { rdp } from "../geom2/simplify.ts";
import { SegmentIndex } from "../geom2/segindex.ts";
import { difference, intersection, union } from "../geom2/boolean.ts";
import { capsules, sausage } from "../geom2/buffer.ts";
import { add, dirOf, obb } from "../geom2/util.ts";
import type { GEdge, StreetGraph } from "./graph.ts";
import type { Obstacles } from "./obstacles.ts";

export interface BlockOptions {
  /** Lot depth reach of an edge (0: no lots along it). */
  depthFor(e: GEdge): number;
  /** Polygons subtracted besides streets (reserved sites, wall strips); may overlap each other. */
  cuts: readonly Polygon[];
  /** Already-valid geometry subtracted as is (the grown water). */
  cutValid?: readonly Polygon[];
  frame: Rect;
}

export const fronts = (e: GEdge): boolean => e.crossing === undefined && e.alive;

export function computeBlocks(g: StreetGraph, opt: BlockOptions & { within?: { c: Vec; r: number } }): Polygon[] {
  let live = g.live();
  const f = opt.frame;
  let region: Polygon = { outer: [[f.minX + 1, f.minY + 1], [f.maxX - 1, f.minY + 1], [f.maxX - 1, f.maxY - 1], [f.minX + 1, f.maxY - 1]] };
  if (opt.within !== undefined) {
    const { c, r } = opt.within;
    const ring: Vec[] = [];
    for (let i = 0; i < 48; i++) ring.push(add(c, dirOf((2 * Math.PI * i) / 48), r));
    region = intersection({ outer: ring }, region)[0] ?? region;
    live = live.filter((e) => e.path.some((p) => Math.abs(p[0] - c[0]) <= r + 50 && Math.abs(p[1] - c[1]) <= r + 50));
  }
  if (live.length === 0) return [];
  // Every street buffer is its own clip operand: one sweep, no separate union pass.
  const streets: Polygon[][] = live.map((e) => sausage(rdp(e.path, 0.3), e.width / 2, 0.15));
  const cuts = opt.cuts.length > 0 ? union([...opt.cuts]) : [];
  const faces = difference(region, ...streets, cuts, opt.cutValid ?? []);
  // Faces reaching the frame (or very large) are trimmed to lot depth of the streets beside them.
  const out: Polygon[] = [];
  const touchesFrame = (p: Polygon): boolean => p.outer.some((v) => v[0] <= f.minX + 1.5 || v[0] >= f.maxX - 1.5 || v[1] <= f.minY + 1.5 || v[1] >= f.maxY - 1.5);
  for (const face of faces) {
    if (!touchesFrame(face) && polygonArea(face) < 250_000) {
      out.push(simplifyBlock(face));
      continue;
    }
    // Only the streets that border this face can put lots on it.
    const edgeIdx = new SegmentIndex(40);
    for (const ring of [face.outer, ...(face.holes ?? [])]) edgeIdx.addRing(ring);
    const near = live.filter((e) => fronts(e) && opt.depthFor(e) > 0 && e.path.some((p) => edgeIdx.nearest(p, e.width / 2 + 1.5) <= e.width / 2 + 1.5));
    if (near.length === 0) continue;
    const reach = union(near.flatMap((e) => sausage(rdp(e.path, 1), e.width / 2 + opt.depthFor(e), 1)));
    for (const piece of intersection(face, reach)) out.push(simplifyBlock(piece));
  }
  return out;
}

/** Drops near-collinear vertices (≤ 0.25 m off), keeping the ring simple; within the 0.3 m water gap. */
function simplifyBlock(p: Polygon): Polygon {
  if (p.outer.length < 12) return p;
  const r = rdp([...p.outer, p.outer[0]!], 0.25).slice(0, -1);
  const q: Polygon = p.holes !== undefined ? { outer: r, holes: p.holes } : { outer: r };
  return r.length >= 3 && isSimplePolygon(q) && isCCW(r) && polygonArea(q) > 1 ? q : p;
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
