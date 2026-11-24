// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Small geometry helpers for planned-area.test.ts.
import { pointInPolygon as pip } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";

export const pointInPolygon = (p: Vec, poly: Polygon): boolean => pip(p, poly);

/** Signed distance of p from the polyline: positive on its left, by the closest segment. */
export function closestOnPolylineXY(p: Vec, pl: readonly Vec[]): number {
  let best = Infinity, sign = 1;
  for (let i = 0; i + 1 < pl.length; i++) {
    const a = pl[i]!, b = pl[i + 1]!;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const L2 = dx * dx + dy * dy;
    const t = L2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
    const ex = p[0] - (a[0] + t * dx), ey = p[1] - (a[1] + t * dy), d = Math.sqrt(ex * ex + ey * ey);
    if (d < best) { best = d; sign = dx * (p[1] - a[1]) - dy * (p[0] - a[0]) >= 0 ? 1 : -1; }
  }
  return sign * best;
}
