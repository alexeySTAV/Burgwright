// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:chaikin
//
// Chaikin corner cutting (1/4–3/4), for open polylines (ends fixed) and closed rings.
import type { Vec } from "@burgwright/core/geom";

export function chaikin(pl: readonly Vec[], passes: number): Vec[] {
  let pts = pl.map((p) => [p[0], p[1]] as Vec);
  for (let k = 0; k < passes && pts.length >= 3; k++) {
    const out: Vec[] = [pts[0]!];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      if (i > 0) out.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]]);
      if (i < pts.length - 2) out.push([0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
    }
    out.push(pts[pts.length - 1]!);
    pts = out;
  }
  return pts;
}

export function chaikinRing(r: readonly Vec[], passes: number): Vec[] {
  let pts = r.map((p) => [p[0], p[1]] as Vec);
  for (let k = 0; k < passes && pts.length >= 3; k++) {
    const out: Vec[] = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % n]!;
      out.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
    }
    pts = out;
  }
  return pts;
}
