// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Districts (M2 FR-38): for each use, in priority order, the union of its blocks closed over the
// streets between them (each block grown by `gap`), minus the districts already made; every connected
// component is its own district. Blocks reference the district that contains most of them.
import type { Block, District, IdAllocator } from "@burgwright/core";
import { areaCentroid, distPointSegment, pointInPolygon, polygonArea } from "@burgwright/core/geom";
import type { Polygon, Rect, Vec } from "@burgwright/core/geom";
import { booleanStats, difference, intersection, union } from "../geom2/boolean.ts";
import { capsules, shrink } from "../geom2/buffer.ts";
import { convexHull } from "../geom2/util.ts";
import { cos, sin } from "@burgwright/core/math";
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

/**
 * Districts that hug the built-up area (FR-38, amendment 1): per use, in priority order, each lot is
 * taken as its convex hull, grown by 8 m (an octagon Minkowski sum), unioned, shrunk by
 * 4 m, clipped to the frame and to what earlier uses did not take; every component is a district.
 * Blocks reference the district that contains the centroid of their first lot.
 */
export function districtsFromLots(
  ids: IdAllocator, layer: string, blocks: Block[], lotsByUse: ReadonlyMap<string, readonly { poly: Polygon; block: string }[]>,
  firstLotOfBlock: ReadonlyMap<string, Polygon>, priority: readonly string[], frame: Rect,
): District[] {
  const inset: Polygon = { outer: [[frame.minX + 0.5, frame.minY + 0.5], [frame.maxX - 0.5, frame.minY + 0.5], [frame.maxX - 0.5, frame.maxY - 0.5], [frame.minX + 0.5, frame.maxY - 0.5]] };
  const out: District[] = [];
  let taken: Polygon[] = [];
  const grown = (pts: readonly Vec[], r: number): Polygon => {
    const all: Vec[] = [];
    for (const p of pts) for (let k = 0; k < 8; k++) all.push([p[0] + r * OCT[k]![0], p[1] + r * OCT[k]![1]]);
    return { outer: convexHull(all) };
  };
  for (const use of priority) {
    const lots = lotsByUse.get(use) ?? [];
    if (lots.length === 0) continue;
    // +4 m around each lot (closes street gaps up to 8 m); see DECISIONS for why not +8 / −4.
    // A big union (hundreds of hulls, many holes) can come out with rings that touch after rounding; the boolean layer then
    // drops that piece, and a whole town ends in no district (INV-T3, city s6, walled-town s0). Retry with the margin a hair wider.
    const clusters = clusterHulls(lots, 25);
    let area: Polygon[] = [];
    for (const r of [4, 4.03, 4.07, 4.13, 4.2]) {
      const dropped = booleanStats.dropped;
      area = intersection(union(clusters.map((pts) => grown(pts, r))), inset);
      if (taken.length > 0) area = difference(area, taken);
      if (booleanStats.dropped === dropped) break;
    }
    // Slivers left by the difference against earlier uses (a 1 m2 triangle, walled-town s11) are not districts; the land stays with `taken`'s owner.
    for (const poly of area) if (polygonArea(poly) >= MIN_DISTRICT_M2) out.push({ id: ids.next("districts"), layer, origin: "generated", area: poly, use });
    taken = union([...taken, ...area]);
  }
  for (const b of blocks) {
    const first = firstLotOfBlock.get(b.id);
    const c = first !== undefined ? areaCentroid(first) : areaCentroid(b.area);
    let d = out.find((x) => pointInPolygon(c, x.area));
    // A concave lot's centroid can sit on the seam between two districts (1 mm off, city s0): take the nearest district within 2 m.
    if (d === undefined) {
      let bd = 2;
      for (const x of out) for (const ring of [x.area.outer, ...(x.area.holes ?? [])]) for (let i = 0; i < ring.length; i++) {
        const dd = distPointSegment(c, ring[i]!, ring[(i + 1) % ring.length]!);
        if (dd < bd) { bd = dd; d = x; }
      }
    }
    if (d !== undefined) b.district = d.id;
  }
  return out;
}

const MIN_DISTRICT_M2 = 4;
const OCT: Vec[] = Array.from({ length: 8 }, (_, k): Vec => [cos((k * Math.PI) / 4 + Math.PI / 8) / cos(Math.PI / 8), sin((k * Math.PI) / 4 + Math.PI / 8) / cos(Math.PI / 8)]);

/** Lots chained by centroid distance ≤ gap, each chain as the vertex set of its lots (for one hull). */
function clusterHulls(lots: readonly { poly: Polygon; block: string }[], gap: number): Vec[][] {
  const c = lots.map((l) => areaCentroid(l.poly));
  const parent = lots.map((_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x]!)));
  const cell = new Map<string, number[]>();
  c.forEach((p, i) => {
    const k = `${Math.floor(p[0] / gap)},${Math.floor(p[1] / gap)}`;
    (cell.get(k) ?? cell.set(k, []).get(k)!).push(i);
  });
  c.forEach((p, i) => {
    const cx = Math.floor(p[0] / gap), cy = Math.floor(p[1] / gap);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const j of cell.get(`${cx + dx},${cy + dy}`) ?? []) {
      if (j <= i) continue;
      const q = c[j]!;
      // Chain only short hops along a run (both close and small hulls stay faithful to the shape).
      if (lots[i]!.block === lots[j]!.block && (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 <= gap * gap) parent[find(j)] = find(i);
    }
  });
  const groups = new Map<number, Vec[]>();
  lots.forEach((l, i) => {
    const r = find(i);
    (groups.get(r) ?? groups.set(r, []).get(r)!).push(...l.poly.outer);
  });
  return [...groups.keys()].sort((a, b) => a - b).map((k) => groups.get(k)!);
}
