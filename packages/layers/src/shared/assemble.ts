// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Turns the working graph, blocks and lots into core entities with ids from the allocator, in a fixed
// order: street nodes, street edges, blocks (only those holding a lot, or kept explicitly), lots.
import type { Block, IdAllocator, Lot, StreetEdge, StreetNode } from "@burgwright/core";
import { polygonArea } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { contained, intersection } from "../geom2/boolean.ts";
import { convexHull } from "../geom2/util.ts";
import type { StreetGraph } from "./graph.ts";
import type { LotOut } from "./lots.ts";

export interface LotAttrs {
  use: string;
  density: number;
  storeys?: number;
  tags?: Record<string, string>;
  name?: string;
}

export interface Assembled {
  nodes: StreetNode[];
  edges: StreetEdge[];
  blocks: Block[];
  lots: Lot[];
  nodeId: Map<number, string>;
  edgeId: Map<number, string>;
  blockId: Map<number, string>;
  /** Index into the `lots` argument → emitted lot. */
  lotId: Map<number, string>;
}

export function assemble(
  ids: IdAllocator, layer: string, g: StreetGraph, blocks: readonly Polygon[], lots: readonly LotOut[],
  attrs: (l: LotOut, i: number) => LotAttrs, keepBlocks: ReadonlySet<number> = new Set(),
): Assembled {
  const { nodes, edges, nodeId, edgeId } = g.emit(ids, layer);
  const used = new Set(lots.map((l) => l.block));
  const blockId = new Map<number, string>();
  const outBlocks: Block[] = [];
  // A block is trimmed to its lots (their convex hull grown 6 m) so that blocks hug the built-up area
  // rather than running along roads to the frame; a trim that would split it is skipped.
  const lotPts = new Map<number, Vec[]>();
  for (const l of lots) (lotPts.get(l.block) ?? lotPts.set(l.block, []).get(l.block)!).push(...l.poly.outer);
  blocks.forEach((b, i) => {
    if (!used.has(i) && !keepBlocks.has(i)) return;
    const id = ids.next("blocks");
    blockId.set(i, id);
    let area = b;
    const pts = lotPts.get(i);
    if (pts !== undefined && !keepBlocks.has(i)) {
      const all: Vec[] = [];
      for (const p of pts) for (const [dx, dy] of [[6, 0], [-6, 0], [0, 6], [0, -6], [4.3, 4.3], [-4.3, 4.3], [4.3, -4.3], [-4.3, -4.3]] as const) all.push([p[0] + dx, p[1] + dy]);
      const t = intersection(b, { outer: convexHull(all) });
      // Keep the trim only if every lot still lies inside it (rounding can shave a long edge).
      if (t.length === 1 && polygonArea(t[0]!) < polygonArea(b) - 1 && lots.every((l) => l.block !== i || contained(l.poly, t[0]!))) area = t[0]!;
    }
    outBlocks.push({ id, layer, origin: "generated", area });
  });
  const outLots: Lot[] = [];
  const lotId = new Map<number, string>();
  lots.forEach((l, i) => {
    const front = edgeId.get(l.edge);
    if (front === undefined) throw new Error(`assemble: lot ${i} fronts a dead edge ${l.edge}`);
    const a = attrs(l, i);
    const id = ids.next("lots");
    lotId.set(i, id);
    const lot: Lot = { id, layer, origin: "generated", area: l.poly, block: blockId.get(l.block)!, frontage: front, use: a.use, buildings: "derived", density: Math.round(a.density * 100) / 100 };
    if (a.storeys !== undefined) lot.storeys = a.storeys;
    if (a.tags !== undefined) lot.tags = a.tags;
    if (a.name !== undefined) lot.name = a.name;
    outLots.push(lot);
  });
  return { nodes, edges, blocks: outBlocks, lots: outLots, nodeId, edgeId, blockId, lotId };
}
