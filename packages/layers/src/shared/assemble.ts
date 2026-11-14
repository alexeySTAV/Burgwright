// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Turns the working graph, blocks and lots into core entities with ids from the allocator, in a fixed
// order: street nodes, street edges, blocks (only those holding a lot, or kept explicitly), lots.
import type { Block, IdAllocator, Lot, StreetEdge, StreetNode } from "@burgwright/core";
import type { Polygon } from "@burgwright/core/geom";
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
  blocks.forEach((b, i) => {
    if (!used.has(i) && !keepBlocks.has(i)) return;
    const id = ids.next("blocks");
    blockId.set(i, id);
    outBlocks.push({ id, layer, origin: "generated", area: b });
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
