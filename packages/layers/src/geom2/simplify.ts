// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:rdp
//
// Ramer–Douglas–Peucker polyline simplification (iterative, keeps both ends).
import type { Vec } from "@burgwright/core/geom";
import { distPointSegment } from "@burgwright/core/geom";

export function rdp(pl: readonly Vec[], tol: number): Vec[] {
  const n = pl.length;
  if (n <= 2) return pl.map((p) => [p[0], p[1]] as Vec);
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length > 0) {
    const [i, j] = stack.pop()!;
    let worst = -1;
    let wd = tol;
    for (let k = i + 1; k < j; k++) {
      const d = distPointSegment(pl[k]!, pl[i]!, pl[j]!);
      if (d > wd) {
        wd = d;
        worst = k;
      }
    }
    if (worst >= 0) {
      keep[worst] = 1;
      stack.push([i, worst], [worst, j]);
    }
  }
  const out: Vec[] = [];
  for (let k = 0; k < n; k++) if (keep[k] === 1) out.push([pl[k]![0], pl[k]![1]]);
  return out;
}
