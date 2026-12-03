// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:astar
//
// A* on a regular grid with 8-neighbour moves (M2 §6.3). Ties in f are broken by cell index, so the
// path depends only on the costs. Cells are row-major indexes.
import { PROBE } from "../probe.ts";

export interface GridGraph {
  cols: number;
  rows: number;
  /** Cost of moving from cell a to the neighbouring cell b (Infinity = impassable). */
  cost(a: number, b: number): number;
  /** Admissible estimate of the remaining cost from a to the goal. */
  heuristic(a: number): number;
}

class Heap {
  private f: number[] = [];
  private v: number[] = [];
  get size(): number {
    return this.v.length;
  }
  private less(i: number, j: number): boolean {
    return this.f[i]! < this.f[j]! || (this.f[i] === this.f[j] && this.v[i]! < this.v[j]!);
  }
  private swap(i: number, j: number): void {
    [this.f[i], this.f[j]] = [this.f[j]!, this.f[i]!];
    [this.v[i], this.v[j]] = [this.v[j]!, this.v[i]!];
  }
  push(f: number, v: number): void {
    this.f.push(f);
    this.v.push(v);
    let i = this.v.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(i, p)) break;
      this.swap(i, p);
      i = p;
    }
  }
  pop(): number {
    const top = this.v[0]!;
    const lf = this.f.pop()!;
    const lv = this.v.pop()!;
    if (this.v.length > 0) {
      this.f[0] = lf;
      this.v[0] = lv;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < this.v.length && this.less(l, m)) m = l;
        if (r < this.v.length && this.less(r, m)) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }
}

const NB: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** Cheapest path of cell indexes from start to goal (inclusive), or null if unreachable. */
export function astar(g: GridGraph, start: number, goal: number, maxExpand = Infinity): number[] | null {
  const n = g.cols * g.rows;
  const gs = new Float64Array(n).fill(Infinity);
  const from = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const heap = new Heap();
  gs[start] = 0;
  heap.push(g.heuristic(start), start);
  let expanded = 0;
  while (heap.size > 0) {
    const cur = heap.pop();
    if (PROBE !== null) PROBE.count("astar.pops", 1);
    if (closed[cur] === 1) continue;
    if (cur === goal) break;
    closed[cur] = 1;
    if (++expanded > maxExpand) return null;
    const cx = cur % g.cols;
    const cy = (cur - cx) / g.cols;
    for (const [dx, dy] of NB) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= g.cols || ny >= g.rows) continue;
      const nb = ny * g.cols + nx;
      if (closed[nb] === 1) continue;
      const c = g.cost(cur, nb);
      if (!(c < Infinity)) continue;
      const ng = gs[cur]! + c;
      if (ng < gs[nb]!) {
        gs[nb] = ng;
        from[nb] = cur;
        heap.push(ng + g.heuristic(nb), nb);
      }
    }
  }
  if (gs[goal] === Infinity) return null;
  const path: number[] = [];
  for (let c = goal; c !== -1; c = from[c]!) path.push(c);
  return path.reverse();
}
