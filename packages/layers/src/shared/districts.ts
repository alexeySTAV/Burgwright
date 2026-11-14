// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Districts (M2 FR-38): for each use, in priority order, the union of its blocks closed over the
// streets between them (each block grown by `gap`), minus the districts already made; every connected
// component is its own district. Blocks reference the district that contains most of them.
import type { Block, District, IdAllocator } from "@burgwright/core";
import { areaCentroid, pointInPolygon } from "@burgwright/core/geom";
import type { Polygon, Rect } from "@burgwright/core/geom";
import { difference, intersection, union } from "../geom2/boolean.ts";
import { capsules } from "../geom2/buffer.ts";
import { rdp } from "../geom2/simplify.ts";

export function makeDistricts(
  ids: IdAllocator, layer: string, blocks: Block[], useOf: (b: Block) => string | null, priority: readonly string[], gap: number, frame: Rect,
): District[] {
  const inset: Polygon = { outer: [[frame.minX + 0.5, frame.minY + 0.5], [frame.maxX - 0.5, frame.minY + 0.5], [frame.maxX - 0.5, frame.maxY - 0.5], [frame.minX + 0.5, frame.maxY - 0.5]] };
  const out: District[] = [];
  let taken: Polygon[] = [];
  for (const use of priority) {
    const mine = blocks.filter((b) => useOf(b) === use);
    if (mine.length === 0) continue;
    const parts: Polygon[] = [];
    for (const b of mine) {
      parts.push(b.area);
      parts.push(...capsules(rdp([...b.area.outer, b.area.outer[0]!], 1.5), gap, 1));
    }
    let area = intersection(union(parts), inset);
    if (taken.length > 0) area = difference(area, taken);
    for (const poly of area) {
      if (poly.outer.length < 3) continue;
      const id = ids.next("districts");
      out.push({ id, layer, origin: "generated", area: poly, use });
    }
    taken = union([...taken, ...area]);
  }
  for (const b of blocks) {
    const c = areaCentroid(b.area);
    const d = out.find((x) => pointInPolygon(c, x.area));
    if (d !== undefined) b.district = d.id;
  }
  return out;
}
