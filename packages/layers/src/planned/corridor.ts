// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Street corridors (path ± width/2) against lots: shared by the planned strategy (which demolishes
// the lots in a corridor) and INV-P4 (which checks none is left).
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { SpatialGrid } from "@burgwright/core/geom";
import { bufferPolyline } from "../geom2/buffer.ts";
import { intersectionArea } from "../geom2/boolean.ts";
import { CORRIDOR_OVERLAP_M2 } from "./tuning.ts";

export interface LotLike {
  id: string;
  area: Polygon;
}

export class LotIndex {
  private readonly grid = new SpatialGrid(50);
  private readonly byId = new Map<string, LotLike>();

  constructor(lots: Iterable<LotLike>) {
    for (const l of lots) {
      this.byId.set(l.id, l);
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const [x, y] of l.area.outer) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
      this.grid.insert(l.id, { minX, minY, maxX, maxY });
    }
  }

  near(r: Rect): LotLike[] {
    return this.grid.query(r).map((id) => this.byId.get(id)!);
  }
}

const CHUNK = 20;

/** Ids of the indexed lots overlapping the corridor of `path` by more than `minM2` (chunk by chunk). */
export function lotsInCorridor(path: readonly Vec[], widthM: number, index: LotIndex, minM2 = CORRIDOR_OVERLAP_M2): string[] {
  const hit = new Set<string>();
  for (let i = 0; i < path.length - 1; i += CHUNK) {
    const part = path.slice(i, Math.min(path.length, i + CHUNK + 1));
    if (part.length < 2) continue;
    const poly = bufferPolyline(part, widthM / 2, 0.5);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of poly) for (const [x, y] of p.outer) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
    if (minX === Infinity) continue;
    for (const lot of index.near({ minX, minY, maxX, maxY })) {
      if (hit.has(lot.id)) continue;
      if (intersectionArea(lot.area, poly) > minM2) hit.add(lot.id);
    }
  }
  return [...hit].sort();
}
