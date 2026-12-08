// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 27a (measures only, no generation): the settlement outline (Amendment 8, INV-P8), the burst share
// (§6.3), and the E-rim keep share (§6.2). Reuses the M2 raster helpers (shared/outline.ts) and hole field
// (invariants/holes.ts). Dev measures: nothing here changes a model.
import type { ReadonlyModel } from "@burgwright/core";
import type { Polygon } from "@burgwright/core/geom";
import { OUTLINE_CLOSE_M, closeMask, edt2, fillPolys, INF, townOutlineMask } from "../shared/outline.ts";
import type { Grid } from "../shared/outline.ts";
import { HOLE_GRID_M, HOLE_MAX_R_M, holeField } from "../invariants/holes.ts";
import type { HoleScope } from "../invariants/holes.ts";

const E_OPEN_RADIUS_M = 50; // BLOCK_SHORT_M.lo / 2
const WATER_EXEMPT_M = 60;
const FRAME_EXEMPT_M = 100;

const plannedLayerIds = (m: ReadonlyModel): Set<string> => new Set(m.layers.filter((l) => l.kind === "planned").map((l) => l.id));

/** Formal lots of every layer: non-demolished, not agricultural, yard or informal; lower layers only their core lots (as M2's outline). */
export function formalLotPolygons(m: ReadonlyModel): Polygon[] {
  const pl = plannedLayerIds(m), out: Polygon[] = [];
  for (const id of Object.keys(m.lots).sort()) {
    const l = m.lots[id]!;
    if (l.demolishedBy !== undefined || l.use === "agricultural" || l.use === "yard" || l.tags?.["informal"] === "1") continue;
    if (pl.has(l.layer) || l.density >= 0.75 || l.use === "civic" || l.use === "open" || l.use === "religious") out.push(l.area as Polygon);
  }
  return out;
}

/** The settlement outline (INV-P8): closing by OUTLINE_CLOSE_M of the formal lots of all layers, minus water. null if no lots. */
export function settlementOutline(m: ReadonlyModel, step: number): HoleScope["outline"] | null {
  const polys = formalLotPolygons(m);
  if (polys.length === 0) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (const v of p.outer) { x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); }
  const pad = OUTLINE_CLOSE_M + 3 * step;
  const g: Grid = { x0: x0 - pad, y0: y0 - pad, nx: Math.ceil((x1 - x0 + 2 * pad) / step), ny: Math.ceil((y1 - y0 + 2 * pad) / step), s: step };
  let mask: Uint8Array = new Uint8Array(g.nx * g.ny);
  fillPolys(mask, g, polys);
  mask = closeMask(mask, g, OUTLINE_CLOSE_M);
  const water = new Uint8Array(mask.length);
  for (const id of Object.keys(m.water).sort()) fillPolys(water, g, m.water[id]!.area as Polygon[]);
  let n = 0;
  for (let k = 0; k < mask.length; k++) { if (water[k] === 1) mask[k] = 0; n += mask[k]!; }
  return { mask, g, walled: false, area: n * step * step };
}

export interface SettlementHoleReport { outlineArea: number; r: number; at: [number, number]; overCells: number }

/** INV-P8's measure: INV-T1's empty-disk measure over the settlement outline, lots of all layers. */
export function measureSettlementHoles(m: ReadonlyModel, step = HOLE_GRID_M): SettlementHoleReport {
  const outline = settlementOutline(m, step);
  if (outline === null) return { outlineArea: 0, r: 0, at: [0, 0], overCells: 0 };
  const f = holeField(m, "", step, { outline, allLayers: true });
  if (f === null) return { outlineArea: 0, r: 0, at: [0, 0], overCells: 0 };
  const { g, d2f } = f;
  let best = -1, bk = -1, over = 0;
  for (let k = 0; k < d2f.length; k++) {
    const d = d2f[k]!;
    if (d < 0) continue;
    if (d > best) { best = d; bk = k; }
    if (d * step * step > HOLE_MAX_R_M * HOLE_MAX_R_M) over++;
  }
  if (bk < 0) return { outlineArea: outline.area, r: 0, at: [0, 0], overCells: 0 };
  return { outlineArea: outline.area, r: Math.sqrt(best) * step, at: [g.x0 + ((bk % g.nx) + 0.5) * g.s, g.y0 + (Math.floor(bk / g.nx) + 0.5) * g.s], overCells: over };
}

export interface BurstReport { share: number; lotsM2: number; outlineM2: number; walled: boolean }

/**
 * §6.3 burst share, measured on a finished model as of before the planned layer: lower-layer lots (layers that are
 * not planned; lots the planned layer demolished still count; yard, landmark and plaza lots excluded from both
 * sides) inside the lower town outline (M2 §8.1, walls the planned layer demolished still stand) ÷ that outline
 * minus water, landmark lots and the plaza. Raster on `step` m.
 */
export function burstShare(m: ReadonlyModel, plannedId: string, step = 4): BurstReport | null {
  const o = townOutlineMask(m, "town", step, plannedId);
  if (o === null) return null;
  const { g, mask } = o;
  const excl = new Uint8Array(mask.length), lots = new Uint8Array(mask.length);
  const lmLots = new Set<string>();
  for (const id of Object.keys(m.landmarks).sort()) { const l = m.landmarks[id]!.lot; if (l !== null && l !== undefined) lmLots.add(l); }
  for (const id of Object.keys(m.lots).sort()) {
    const l = m.lots[id]!;
    if (l.layer === plannedId || (l.demolishedBy !== undefined && l.demolishedBy !== plannedId)) continue;
    if (lmLots.has(id) || l.use === "plaza" || l.tags?.["plaza"] === "1") fillPolys(excl, g, [l.area as Polygon]);
    else if (l.use !== "yard") fillPolys(lots, g, [l.area as Polygon]);
  }
  let num = 0, den = 0;
  for (let k = 0; k < mask.length; k++) {
    if (mask[k] !== 1 || excl[k] === 1) continue;
    den++;
    if (lots[k] === 1) num++;
  }
  return { share: den === 0 ? 0 : num / den, lotsM2: num * step * step, outlineM2: den * step * step, walled: o.walled };
}

export interface RimReport { keep: number; areaM2: number; lostM2: number }

/**
 * §6.2 rim measure on a finished model, with the planned layer's footprint standing in for E (E itself is not
 * stored): non-demolished planned blocks (disjoint; the raster fill is even-odd) and street corridors, closed by 12 m so streets do not split it.
 * Keep share = area of the opening by E_OPEN_RADIUS_M ÷ area, cells within 60 m of water or 100 m of the frame
 * excluded from both.
 */
export function eOpenKeep(m: ReadonlyModel, plannedId: string, step = 10): RimReport | null {
  const polys: Polygon[] = [];
  for (const id of Object.keys(m.blocks).sort()) { const b = m.blocks[id]!; if (b.layer === plannedId && b.demolishedBy === undefined) polys.push(b.area as Polygon); }
  if (polys.length === 0) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (const v of p.outer) { x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); }
  const pad = E_OPEN_RADIUS_M + 3 * step;
  const g: Grid = { x0: x0 - pad, y0: y0 - pad, nx: Math.ceil((x1 - x0 + 2 * pad) / step), ny: Math.ceil((y1 - y0 + 2 * pad) / step), s: step };
  const N = g.nx * g.ny;
  let e: Uint8Array = new Uint8Array(N);
  fillPolys(e, g, polys);
  for (const id of Object.keys(m.streetEdges).sort()) {
    const s = m.streetEdges[id]!;
    if (s.layer !== plannedId || s.demolishedBy !== undefined) continue;
    for (let i = 1; i < s.path.length; i++) {
      const a = s.path[i - 1]!, b = s.path[i]!, n = Math.max(1, Math.ceil(Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) / (step / 2)));
      for (let k = 0; k <= n; k++) {
        const px = a[0] + ((b[0] - a[0]) * k) / n, py = a[1] + ((b[1] - a[1]) * k) / n, r = s.widthM / 2;
        for (let j = Math.max(0, Math.floor((py - r - g.y0) / step)); j <= Math.min(g.ny - 1, Math.floor((py + r - g.y0) / step)); j++) for (let i2 = Math.max(0, Math.floor((px - r - g.x0) / step)); i2 <= Math.min(g.nx - 1, Math.floor((px + r - g.x0) / step)); i2++) e[j * g.nx + i2] = 1;
      }
    }
  }
  e = closeMask(e, g, 12);
  // opening = complement of the closing of the complement
  const notE = new Uint8Array(N);
  for (let k = 0; k < N; k++) notE[k] = e[k] === 1 ? 0 : 1;
  const opened = closeMask(notE, g, E_OPEN_RADIUS_M); // 1 where the complement (grown, then shrunk) remains: not in the opening
  // exemptions: water bank and frame
  const water = new Uint8Array(N);
  for (const id of Object.keys(m.water).sort()) fillPolys(water, g, m.water[id]!.area as Polygon[]);
  const f = new Float64Array(N);
  for (let k = 0; k < N; k++) f[k] = water[k] === 1 ? 0 : INF;
  edt2(f, g.nx, g.ny);
  const fr = m.frame;
  let area = 0, kept = 0;
  for (let k = 0; k < N; k++) {
    if (e[k] !== 1) continue;
    const cx = g.x0 + ((k % g.nx) + 0.5) * step, cy = g.y0 + (Math.floor(k / g.nx) + 0.5) * step;
    if (Math.sqrt(f[k]!) * step <= WATER_EXEMPT_M || cx < fr.minX + FRAME_EXEMPT_M || cx > fr.maxX - FRAME_EXEMPT_M || cy < fr.minY + FRAME_EXEMPT_M || cy > fr.maxY - FRAME_EXEMPT_M) continue;
    area++;
    if (opened[k] !== 1) kept++;
  }
  return { keep: area === 0 ? 1 : kept / area, areaM2: area * step * step, lostM2: (area - kept) * step * step };
}
