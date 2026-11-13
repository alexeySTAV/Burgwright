// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Uniform-grid spatial index over axis-aligned rectangles (§5: scoped invariants and edits must not
// scan the whole model). Keys are strings (entity ids). Query results are sorted, so iteration order
// never depends on insertion history.
import type { Rect } from "./types.ts";
import { rectsIntersect } from "./basic.ts";

/** Rects spanning more cells than this go into an always-scanned overflow list. */
const MAX_CELLS_PER_ITEM = 1024;

export class SpatialGrid {
  readonly cellM: number;
  private readonly cells = new Map<string, Set<string>>();
  private readonly rects = new Map<string, Rect>();
  private readonly overflow = new Set<string>();

  constructor(cellM: number) {
    if (!(cellM > 0) || !Number.isFinite(cellM)) throw new TypeError(`SpatialGrid: cellM must be > 0, got ${cellM}`);
    this.cellM = cellM;
  }

  get size(): number {
    return this.rects.size;
  }

  has(key: string): boolean {
    return this.rects.has(key);
  }

  rectOf(key: string): Rect | undefined {
    return this.rects.get(key);
  }

  private span(r: Rect): [number, number, number, number] {
    const c = this.cellM;
    return [Math.floor(r.minX / c), Math.floor(r.minY / c), Math.floor(r.maxX / c), Math.floor(r.maxY / c)];
  }

  insert(key: string, r: Rect): void {
    if (this.rects.has(key)) this.remove(key);
    this.rects.set(key, r);
    const [x0, y0, x1, y1] = this.span(r);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > MAX_CELLS_PER_ITEM) {
      this.overflow.add(key);
      return;
    }
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++) {
        const k = `${x},${y}`;
        let s = this.cells.get(k);
        if (s === undefined) this.cells.set(k, (s = new Set()));
        s.add(key);
      }
  }

  remove(key: string): boolean {
    const r = this.rects.get(key);
    if (r === undefined) return false;
    this.rects.delete(key);
    if (this.overflow.delete(key)) return true;
    const [x0, y0, x1, y1] = this.span(r);
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++) {
        const k = `${x},${y}`;
        const s = this.cells.get(k);
        if (s === undefined) continue;
        s.delete(key);
        if (s.size === 0) this.cells.delete(k);
      }
    return true;
  }

  /** Keys whose rect intersects `r` (closed), sorted. */
  query(r: Rect): string[] {
    const found = new Set<string>();
    const [x0, y0, x1, y1] = this.span(r);
    const cellCount = (x1 - x0 + 1) * (y1 - y0 + 1);
    if (cellCount > this.cells.size) {
      // The query covers more cells than are populated: scan populated cells instead.
      for (const [key, rect] of this.rects) if (rectsIntersect(rect, r)) found.add(key);
    } else {
      for (let x = x0; x <= x1; x++)
        for (let y = y0; y <= y1; y++) {
          const s = this.cells.get(`${x},${y}`);
          if (s === undefined) continue;
          for (const key of s) if (!found.has(key) && rectsIntersect(this.rects.get(key)!, r)) found.add(key);
        }
      for (const key of this.overflow) if (rectsIntersect(this.rects.get(key)!, r)) found.add(key);
    }
    return [...found].sort();
  }
}
