// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Secondary markets (M2 §6.5.4, FR-35, Amendment 24): floor(P / MARKET_EXTRA_POPULATION) typed markets, each an `open`
// lot of 600–1 500 m² reserved before the split (landfirst/sites.ts places the polygon, step 5b; the split leaves it
// out). This module wires a reserve into the lot list: one strip lot on its own block fronting the main it sits by.
import { qPolygon } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";

/** What the landmark and the lot name are drawn from (the profile's `marketGoods` row). */
export interface MarketPlacement { goods: string; name: string; at: Vec }

/** Tag a market reserve carries (§6.5.8 registry type). */
export const MARKET_ATTRACTOR = "market-secondary";

/** The reserve pulled in by 0.2 m (the plaza block's trick: the split's cells and the lot rounding must not overlap). */
export function insetReserve(poly: Polygon, by = 0.2): Polygon {
  const n = poly.outer.length;
  let cx = 0, cy = 0;
  for (const v of poly.outer) { cx += v[0]; cy += v[1]; }
  cx /= n; cy /= n;
  let a2 = 0;
  for (let i = 0; i < n; i++) { const p = poly.outer[i]!, q = poly.outer[(i + 1) % n]!; a2 += p[0] * q[1] - q[0] * p[1]; }
  const ring = a2 < 0 ? [...poly.outer].reverse() : poly.outer;
  return qPolygon({ outer: ring.map((v): Vec => { const d = Math.sqrt((v[0] - cx) ** 2 + (v[1] - cy) ** 2); const k = Math.max(0, (d - by * 1.414) / d); return [cx + (v[0] - cx) * k, cy + (v[1] - cy) * k]; }) });
}
