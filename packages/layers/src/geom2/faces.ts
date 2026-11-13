// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Faces of a planar straight-line graph by half-edge traversal: at each vertex, leave by the next
// edge clockwise from the one arrived on. Bounded faces come out CCW; the unbounded face is dropped.
import type { Vec } from "@burgwright/core/geom";
import { ringSignedArea } from "@burgwright/core/geom";
import { atan2 } from "@burgwright/core/math";

/** Bounded faces (rings of vertex indexes, CCW) of a planar graph with straight edges. */
export function planarFaces(points: readonly Vec[], edges: readonly [number, number][]): number[][] {
  const out = points.map(() => [] as number[]);
  const seen = new Set<string>();
  for (const [a, b] of edges) {
    if (a === b) continue;
    const k = a < b ? `${a},${b}` : `${b},${a}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out[a]!.push(b);
    out[b]!.push(a);
  }
  const ang = (a: number, b: number): number => atan2(points[b]![1] - points[a]![1], points[b]![0] - points[a]![0]);
  for (let v = 0; v < out.length; v++) out[v]!.sort((x, y) => ang(v, x) - ang(v, y) || x - y);
  const used = new Set<string>();
  const faces: number[][] = [];
  for (let a = 0; a < out.length; a++) {
    for (const b of out[a]!) {
      if (used.has(`${a}>${b}`)) continue;
      const face: number[] = [];
      let u = a;
      let v = b;
      for (let guard = 0; guard < 4 * edges.length + 8; guard++) {
        used.add(`${u}>${v}`);
        face.push(u);
        const list = out[v]!;
        const i = list.indexOf(u);
        const w = list[(i + list.length - 1) % list.length]!; // next clockwise from the reverse edge
        u = v;
        v = w;
        if (u === a && v === b) break;
      }
      if (face.length >= 3 && ringSignedArea(face.map((i) => points[i]!)) > 0) faces.push(face);
    }
  }
  return faces;
}
