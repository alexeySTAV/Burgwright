// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Turns the working graph, blocks and lots into core entities with ids from the allocator, in a fixed
// order: street nodes, street edges, blocks (only those holding a lot, or kept explicitly), lots, then
// the garden lots that cover freed block land (FR-32, amendment 12).
import type { Block, IdAllocator, Lot, StreetEdge, StreetNode } from "@burgwright/core";
import { isSimplePolygon, polygonArea, qPolygon } from "@burgwright/core/geom";
import type { Polygon } from "@burgwright/core/geom";
import { contained, intersectionArea, union } from "../geom2/boolean.ts";
import type { StreetGraph } from "./graph.ts";
import { coverBlock } from "./lots.ts";
import type { LotOut } from "./lots.ts";

/** Area (m²) a lot may stick out of its cut-down block after quantization (INV-L2 allows 0.5). */
const HOLD_M2 = 0.3;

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
  // Blocks stay covered (FR-32, INV-L3): each street face keeps the land near and between its lots, and
  // the land its lots leave free goes to them or becomes gardens (coverBlock); a face with no lot is no
  // block. Kept blocks (plaza, church) are emitted as they are.
  const byBlock = new Map<number, number[]>();
  lots.forEach((l, i) => void (byBlock.get(l.block) ?? byBlock.set(l.block, []).get(l.block)!).push(i));
  const lotBlock: string[] = [];
  const lotPoly: Polygon[] = lots.map((l) => l.poly);
  const gardens: { poly: Polygon; edge: number; block: string; nb: number }[] = [];
  blocks.forEach((b, i) => {
    if (!used.has(i) && !keepBlocks.has(i)) return;
    const mine = byBlock.get(i) ?? [];
    if (keepBlocks.has(i)) {
      const id = ids.next("blocks");
      blockId.set(i, id);
      for (const k of mine) lotBlock[k] = id;
      outBlocks.push({ id, layer, origin: "generated", area: b });
      return;
    }
    const cv = coverBlock(g, b, mine.map((k) => lots[k]!));
    // INV-L2 on the 0.1 m grid the model stores: if a cut-down block no longer holds one of its lots or
    // gardens (a slit cut along a lot's side, river-village P150 s2), the face stays whole, uncovered.
    const holds = (area: Polygon, p: Polygon): boolean => {
      const qa = qPolygon(area), qp = qPolygon(p);
      return contained(qp, qa) || polygonArea(qp) - intersectionArea(qp, qa) <= HOLD_M2;
    };
    // A part that rounding leaves a lot sticking out of first takes in the bits that stick out.
    const fits = cv.parts.every((pt) => {
      const held = [...pt.lots.map((j) => cv.polys[j]!), ...pt.gardens.map((gi) => cv.gardens[gi]!.poly)];
      const out = held.filter((p) => !holds(pt.area, p));
      if (out.length === 0) return true;
      const u = union(qPolygon(pt.area), ...out.map((p) => qPolygon(p)));
      if (u.length !== 1 || !isSimplePolygon(u[0]!) || !held.every((p) => holds(u[0]!, p))) return false;
      pt.area = u[0]!;
      return true;
    });
    if (!fits) {
      const id = ids.next("blocks");
      blockId.set(i, id);
      for (const k of mine) lotBlock[k] = id;
      outBlocks.push({ id, layer, origin: "generated", area: b });
      return;
    }
    for (const part of cv.parts) {
      const id = ids.next("blocks");
      if (!blockId.has(i)) blockId.set(i, id);
      outBlocks.push({ id, layer, origin: "generated", area: part.area });
      for (const j of part.lots) { lotBlock[mine[j]!] = id; lotPoly[mine[j]!] = cv.polys[j]!; }
      for (const gi of part.gardens) gardens.push({ poly: cv.gardens[gi]!.poly, edge: cv.gardens[gi]!.edge, block: id, nb: cv.gardens[gi]!.nb >= 0 ? mine[cv.gardens[gi]!.nb]! : -1 });
    }
    // A lot no part holds (it lay outside every piece of the face) keeps the face as its block.
    if (mine.some((k) => lotBlock[k] === undefined)) {
      const id = ids.next("blocks");
      outBlocks.push({ id, layer, origin: "generated", area: b });
      for (const k of mine) if (lotBlock[k] === undefined) lotBlock[k] = id;
      if (!blockId.has(i)) blockId.set(i, id);
    }
  });
  const outLots: Lot[] = [];
  const lotId = new Map<number, string>();
  // A garden next to a shanty lot is part of the shanty (FR-37: informal land lines the approach roads).
  const informal = new Set<number>();
  lots.forEach((l, i) => {
    const front = edgeId.get(l.edge);
    if (front === undefined) throw new Error(`assemble: lot ${i} fronts a dead edge ${l.edge}`);
    const a = attrs(l, i);
    const id = ids.next("lots");
    lotId.set(i, id);
    const lot: Lot = { id, layer, origin: "generated", area: lotPoly[i]!, block: lotBlock[i]!, frontage: front, use: a.use, buildings: "derived", density: Math.round(a.density * 100) / 100 };
    if (a.storeys !== undefined) lot.storeys = a.storeys;
    if (a.tags !== undefined) lot.tags = a.tags;
    if (a.name !== undefined) lot.name = a.name;
    outLots.push(lot);
    if (a.tags?.["informal"] === "1") informal.add(i);
  });
  for (const gd of gardens) {
    const front = edgeId.get(gd.edge);
    if (front === undefined) continue;
    outLots.push({ id: ids.next("lots"), layer, origin: "generated", area: gd.poly, block: gd.block, frontage: front, use: "yard", buildings: "derived", density: 0, tags: informal.has(gd.nb) ? { garden: "1", informal: "1" } : { garden: "1" } });
  }
  return { nodes, edges, blocks: outBlocks, lots: outLots, nodeId, edgeId, blockId, lotId };
}
