// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// STUB — design doc M1 §4 Uncertainty Map, row "Building derivation".
// The real building-footprint algorithm (street-front rows, courtyards, density by era and wealth)
// is unknown until M2. This placeholder derives ONE rectangle per lot, inset 2 m from the lot's
// frontage side and sized by `density`. It is deterministic and stays inside the lot.
// It logs one WARNING per process (PLACEHOLDER_WARNING). Resolves: M2 agent, before CP2.
// Replace `placeholderBuildings` (same signature) and delete the warning.
import { dist } from "../geom/basic.ts";
import { distPointSegment, isSimpleRing, pointStrictlyInPolygon, segmentsCrossProperly, polygonEdges } from "../geom/predicates.ts";
import { qRing } from "../geom/quantize.ts";
import { isCCW } from "../geom/basic.ts";
import type { Polygon, Vec } from "../geom/types.ts";
import type { Rng } from "../rng/rng.ts";
import type { Logger } from "../log.ts";
import { noopLogger } from "../log.ts";

/** The exact once-per-process warning text required by §4. */
export const PLACEHOLDER_WARNING =
  'deriveBuildings: placeholder derivation (M1 stub, see Uncertainty Map "Building derivation")';

let warned = false;

/**
 * Emits PLACEHOLDER_WARNING once per process through the caller's logger (amendment 1 C5); the
 * default is the library's no-op logger, so a library caller who passes none sees nothing; the first
 * caller that passes a logger gets the warning.
 */
export function warnPlaceholderOnce(log: Logger): void {
  // ASSUMPTION: calls with the no-op logger do not use up the once-per-process warning.
  if (warned || log === noopLogger) return;
  warned = true;
  log.warn(PLACEHOLDER_WARNING, { stub: "derive/placeholder.ts" });
}

export interface PlaceholderInput {
  area: Polygon;
  density: number;
  /** The frontage street edge's polyline. */
  frontage: readonly Vec[];
}

/** One rectangle per lot: front side = the lot edge nearest the frontage street, inset 2 m. */
export function placeholderBuildings(lot: PlaceholderInput, rng: Rng, log: Logger = noopLogger): Polygon[] {
  warnPlaceholderOnce(log);
  const ring = lot.area.outer;
  const n = ring.length;
  if (n < 3 || lot.frontage.length < 2) return [];
  // Front side: the lot edge whose midpoint is nearest the frontage polyline.
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < n; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % n]!;
    const m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let d = Infinity;
    for (let k = 1; k < lot.frontage.length; k++) d = Math.min(d, distPointSegment(m, lot.frontage[k - 1]!, lot.frontage[k]!));
    if (d < bestD - 1e-9) {
      bestD = d;
      best = i;
    }
  }
  const a = ring[best]!;
  const b = ring[(best + 1) % n]!;
  const len = dist(a, b);
  if (len < 4) return [];
  const u: Vec = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  // Inward normal: left of a→b for a CCW ring.
  const sgn = isCCW(ring) ? 1 : -1;
  const nIn: Vec = [-u[1] * sgn, u[0] * sgn];
  let depthMax = 0;
  for (const v of ring) depthMax = Math.max(depthMax, (v[0] - a[0]) * nIn[0] + (v[1] - a[1]) * nIn[1]);
  const density = Math.max(0, Math.min(1, lot.density));
  const jitter = rng.float(0.95, 1.05);
  let width = (len - 4) * Math.min(1, (0.45 + 0.5 * density) * jitter);
  let depth = Math.max(0, depthMax - 4) * Math.min(1, (0.3 + 0.5 * density) * jitter);
  for (let attempt = 0; attempt < 6; attempt++) {
    if (width < 2 || depth < 2) return [];
    const s0 = (len - width) / 2;
    const p0: Vec = [a[0] + u[0] * s0 + nIn[0] * 2, a[1] + u[1] * s0 + nIn[1] * 2];
    const p1: Vec = [p0[0] + u[0] * width, p0[1] + u[1] * width];
    const p2: Vec = [p1[0] + nIn[0] * depth, p1[1] + nIn[1] * depth];
    const p3: Vec = [p0[0] + nIn[0] * depth, p0[1] + nIn[1] * depth];
    let rect = qRing([p0, p1, p2, p3]);
    if (!isCCW(rect)) rect = rect.reverse();
    if (isSimpleRing(rect) && insideLot(rect, lot.area)) return [{ outer: rect }];
    width *= 0.8;
    depth *= 0.8;
  }
  return [];
}

function insideLot(rect: Vec[], area: Polygon): boolean {
  if (!rect.every((v) => pointStrictlyInPolygon(v, area))) return false;
  for (let i = 0; i < rect.length; i++) {
    const a = rect[i]!;
    const b = rect[(i + 1) % rect.length]!;
    for (const [c, d] of polygonEdges(area)) if (segmentsCrossProperly(a, b, c, d)) return false;
  }
  return true;
}
