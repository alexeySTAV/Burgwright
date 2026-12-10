// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Building derivation (M2 FR-40, §6.6; replaces the M1 placeholder). A lot is read in its own frame:
// the front edge is the lot edge nearest the frontage street, u runs along it and n points into the
// lot. Narrow town lots get a full-width front building (terraces form along the street) with an
// optional rear wing; wide lots a detached house set back from the street with an optional
// outbuilding; agricultural lots a farmstead (house at the frontage, a barn in an L, U, parallel or
// courtyard layout, 0–2 sheds). Open and yard lots, and lots under a landmark footprint, get none.
// Every footprint lies inside its lot (touching allowed), footprints do not overlap, each is ≥ 12 m²,
// and all coordinates are on the 0.1 m grid.
import { pow } from "../math/det.ts";
import { dist, isCCW, polygonArea } from "../geom/basic.ts";
import { distPointSegment, isSimpleRing, pointInPolygon, pointOnRingBoundary, polygonEdges, polygonsOverlap, segmentsCrossProperly } from "../geom/predicates.ts";
import { qVec } from "../geom/quantize.ts";
import type { Polygon, Vec } from "../geom/types.ts";
import type { Rng } from "../rng/rng.ts";

export interface DeriveInput {
  area: Polygon;
  use: string;
  density: number;
  storeys?: number;
  /** Lot tag `wealth` (0–1), when present; ≥ WEALTH_MERCHANT selects merchant and courtyard houses (§6.6). */
  wealth?: number;
  /** The frontage street edge's polyline. */
  frontage: readonly Vec[];
  /** Lot tag `form` (M3a §6.6): "perimeter" or "villa" select the planned-extension cases. */
  form?: string;
  /** Calendar year of the lot's layer (perimeter lots, §6.6): ≥ 1850 builds wings and rear ranges. */
  year?: number;
  /** For a corner lot: the polyline of the second street running along one of its side edges. */
  sideFrontage?: readonly Vec[];
  /** Lot tags `household`, `rank` (1–4) and `shop` (§6.6 Households): select the household derivation. */
  household?: string;
  rank?: number;
  /** Through plot (tag `back`, §6.6 Waterfront): runs to a quay, gets a warehouse range at its quay end. */
  through?: boolean;
  /** The lot fronts a quay: a merchant house has a warehouse wing. */
  wharf?: boolean;
  /** Lot tag `backcourt=1` (§6.5.5, §6.6 Back court): a back range behind an open court. */
  backcourt?: boolean;
  /** The lot's block lies in a district of use "core" (§6.6: terraces, rear wings, Hinterhäuser). */
  core?: boolean;
}

export interface Footprint {
  footprint: Polygon;
  storeys: number;
  use: string;
  /** `pend=1` on a street range with a passage through its ground floor (§6.6 Households). */
  tags?: Record<string, string>;
}

/** Minimum footprint area (m², §6.6). */
export const MIN_FOOTPRINT_M2 = 12;
/** Lots narrower than this get a terraced front building (§6.6). */
export const NARROW_LOT_M = 14;

/** Mirror of WEALTH_MERCHANT in packages/layers/src/tuning.ts (core must not import layers); keep in sync. */
export const WEALTH_MERCHANT = 0.7;
/** Merchant houses need a lot at least this wide (m); courtyard houses also this much area (m², §6.6). */
export const WEALTH_GARDEN_COURT = 0.7;
/** Courts between perimeter ranges are at least this wide in both directions (m, §6.6). */
export const COURT_MIN_M = 5.3;
export const MERCHANT_MIN_W = 12;
export const COURTYARD_MIN_AREA = 600;
/** The court is at least this share of the enclosed area (§6.6). */
export const COURT_MIN_SHARE = 0.25;

/** §6.6 [Amendment 12], tuned to the built-cover ranges (core 50–70%, suburb 25–45% of block area;
 *  Step 23a). Probability of a narrow lot's rear wing, in a core district and elsewhere. */
export const REAR_WING_P = { core: 0.9, other: 0.4 } as const;
/** Rear wing depth range (m) when there is no Hinterhaus. */
export const REAR_WING_DEPTH_M = [10, 15] as const;
/** A core lot deeper than this (m) may get a rear building (Hinterhaus) with probability BACKHOUSE_P. */
export const BACKHOUSE_MIN_DEPTH_M = 30;
export const BACKHOUSE_P = 0.85;
/** The court between the front building and the Hinterhaus is at least this deep (m). */
export const BACKHOUSE_COURT_M = 4;

/** §6.6 Shape [Amendment 22] [VERIFY]: no interior angle under this (degrees) or over 300. */
export const BUILDING_MIN_ANGLE_DEG = 60;
export const BUILDING_MAX_ANGLE_DEG = 300;
/** §6.6 Shape [VERIFY]: area ÷ area of the minimum bounding rectangle at least this. */
export const BUILDING_MIN_RECT = 0.75;

/** Rectangularity: area ÷ area of the smallest bounding rectangle aligned with one of the ring's edges. */
export function rectangularity(ring: readonly Vec[]): number {
  const area = Math.abs(polygonArea({ outer: [...ring] }));
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
    const L = dist(a, b);
    if (L < 1e-9) continue;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
    for (const v of ring) {
      const s = (v[0] - a[0]) * ux + (v[1] - a[1]) * uy, t = -(v[0] - a[0]) * uy + (v[1] - a[1]) * ux;
      s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t);
    }
    best = Math.min(best, (s1 - s0) * (t1 - t0));
  }
  return best > 0 && Number.isFinite(best) ? area / best : 0;
}

/** §6.6 Shape: at least 4 vertices, interior angles in [60°, 300°], rectangularity ≥ BUILDING_MIN_RECT. */
export function footprintSound(ring0: readonly Vec[]): boolean {
  const ring = isCCW([...ring0]) ? ring0 : [...ring0].reverse();
  // Collinear and repeated vertices do not count as corners.
  const cs = ring.filter((v, i) => {
    const p = ring[(i + ring.length - 1) % ring.length]!, q = ring[(i + 1) % ring.length]!;
    return Math.abs((v[0] - p[0]) * (q[1] - v[1]) - (v[1] - p[1]) * (q[0] - v[0])) > 1e-6;
  });
  if (cs.length < 4) return false;
  for (let i = 0; i < cs.length; i++) {
    const p = cs[(i + cs.length - 1) % cs.length]!, v = cs[i]!, q = cs[(i + 1) % cs.length]!;
    // Interior angle θ from (v→q) counter-clockwise to (v→p): under 60° or over 300° exactly when cos θ > cos 60° (0.5° slack).
    const e1x = q[0] - v[0], e1y = q[1] - v[1], e2x = p[0] - v[0], e2y = p[1] - v[1];
    const cosT = (e1x * e2x + e1y * e2y) / Math.sqrt((e1x * e1x + e1y * e1y) * (e2x * e2x + e2y * e2y));
    if (cosT > COS_MIN_ANGLE) return false;
  }
  return rectangularity(cs) >= BUILDING_MIN_RECT;
}

const COS_MIN_ANGLE = 0.5075; // cos(59.5°) = cos(BUILDING_MIN_ANGLE_DEG − 0.5°); BUILDING_MAX_ANGLE_DEG (300) is the same bound from the reflex side
const WIDTH_FRACS = [1, 0.95, 0.9, 0.85, 0.8, 0.7, 0.6, 0.5];
const DEPTH_FRACS = [1, 0.9, 0.8, 0.7, 0.6];
const NO_BUILDINGS = new Set(["open", "yard"]);

export interface Frame {
  o: Vec; // front edge start
  u: Vec; // along the frontage
  n: Vec; // into the lot
  width: number; // front edge length
  depth: number; // max extent along n
}

export const at = (f: Frame, s: number, t: number): Vec => [f.o[0] + f.u[0] * s + f.n[0] * t, f.o[1] + f.u[1] * s + f.n[1] * t];

export function frameOf(lot: Polygon, frontage: readonly Vec[]): Frame | null {
  const ring = lot.outer;
  const n = ring.length;
  if (n < 3) return null;
  // The frontage edge: among the edges lying along the street (midpoint within 0.5 m of the
  // nearest), the longest, so a short corner chamfer is never taken for the frontage.
  const cand: { i: number; d: number; len: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = ring[i]!, b = ring[(i + 1) % n]!;
    const len = dist(a, b);
    if (len < 2) continue;
    const m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let d = Infinity;
    for (let k = 1; k < frontage.length; k++) d = Math.min(d, distPointSegment(m, frontage[k - 1]!, frontage[k]!));
    if (frontage.length < 2) d = -len; // no street: use the longest edge
    cand.push({ i, d, len });
  }
  const minD = Math.min(...cand.map((c) => c.d));
  const tol = frontage.length < 2 ? 1e-9 : 0.5;
  let best = 0;
  let bestLen = -1;
  for (const c of cand) if (c.d <= minD + tol && c.len > bestLen + 1e-9) { best = c.i; bestLen = c.len; }
  const a = ring[best]!, b = ring[(best + 1) % n]!;
  const L = dist(a, b);
  if (L < 2) return null;
  const u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const sg = isCCW(ring) ? 1 : -1;
  const nIn: Vec = [-u[1] * sg, u[0] * sg];
  let depth = 0;
  let s0 = 0;
  let s1 = L;
  for (const v of ring) {
    depth = Math.max(depth, (v[0] - a[0]) * nIn[0] + (v[1] - a[1]) * nIn[1]);
    const sv = (v[0] - a[0]) * u[0] + (v[1] - a[1]) * u[1];
    s0 = Math.min(s0, sv);
    s1 = Math.max(s1, sv);
  }
  // Width is the lot's extent along the frontage direction: a lot whose street side bends over
  // several edges is as wide as its frontage chord, not as its first edge.
  return { o: [a[0] + u[0] * s0, a[1] + u[1] * s0], u, n: nIn, width: s1 - s0, depth };
}

const onOrIn = (v: Vec, lot: Polygon): boolean => pointInPolygon(v, lot) || [lot.outer, ...(lot.holes ?? [])].some((r) => pointOnRingBoundary(v, r));

/** The ring lies inside the lot (touching allowed). */
export function insideLot(ring: readonly Vec[], lot: Polygon): boolean {
  const lotRings = [lot.outer, ...(lot.holes ?? [])];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
    if (!onOrIn(a, lot) || !onOrIn([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], lot)) return false;
    // Plain loops with a box reject: segments with disjoint boxes cannot cross (Step 31b2h).
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    for (const lr of lotRings) for (let k = 0; k < lr.length; k++) {
      const c = lr[k]!, d = lr[(k + 1) % lr.length]!;
      if ((c[0] < x0 && d[0] < x0) || (c[0] > x1 && d[0] > x1) || (c[1] < y0 && d[1] < y0) || (c[1] > y1 && d[1] > y1)) continue;
      if (segmentsCrossProperly(a, b, c, d)) return false;
    }
  }
  return true;
}

/** A quantized CCW rectangle [s0, s1] × [t0, t1] in the lot frame, or null if degenerate. */
export function rect(f: Frame, s0: number, s1: number, t0: number, t1: number): Vec[] | null {
  const r = [at(f, s0, t0), at(f, s1, t0), at(f, s1, t1), at(f, s0, t1)].map(qVec);
  const ring = isCCW(r) ? r : r.reverse();
  return isSimpleRing(ring) ? ring : null;
}

/** A half-plane in the lot frame: coordinate `ax` (s along the frontage, t into the lot) ≤ v, or ≥ v if `ge`. */
interface Half { ax: "s" | "t"; v: number; ge?: boolean }

const coord = (f: Frame, p: Vec, ax: "s" | "t"): number => {
  const d = ax === "s" ? f.u : f.n;
  return (p[0] - f.o[0]) * d[0] + (p[1] - f.o[1]) * d[1];
};

/** The lot's outer ring clipped to half-planes (Sutherland–Hodgman), unquantized. */
function clipRing(ring: readonly Vec[], f: Frame, halves: readonly Half[]): Vec[] {
  let pts: Vec[] = [...ring];
  for (const h of halves) {
    const g = (p: Vec): number => (h.ge === true ? h.v - coord(f, p, h.ax) : coord(f, p, h.ax) - h.v);
    const next: Vec[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!, q = pts[(i + 1) % pts.length]!;
      const gp = g(p), gq = g(q);
      if (gp <= 0) next.push(p);
      if ((gp <= 0) !== (gq <= 0)) {
        const k = gp / (gp - gq);
        next.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]);
      }
    }
    pts = next;
    if (pts.length < 3) return [];
  }
  return pts;
}

/** The lot clipped to half-planes (e.g. the strip 0 ≤ t ≤ d), quantized, or null. */
function clipPart(lot: Polygon, f: Frame, halves: readonly Half[]): Vec[] | null {
  if ((lot.holes ?? []).length > 0) return null;
  const pts = clipRing(lot.outer, f, halves);
  // Quantize; a vertex rounded out of the lot moves to the nearest grid point inside it.
  const out: Vec[] = [];
  for (const p of pts) {
    let v = qVec(p);
    if (!onOrIn(v, lot)) {
      let best: Vec | null = null;
      for (const dx of [-0.1, 0, 0.1]) for (const dy of [-0.1, 0, 0.1]) {
        const w = qVec([v[0] + dx, v[1] + dy]);
        if (onOrIn(w, lot) && (best === null || dist(w, p) < dist(best, p))) best = w;
      }
      if (best === null) return null;
      v = best;
    }
    const l = out[out.length - 1];
    if (l === undefined || l[0] !== v[0] || l[1] !== v[1]) out.push(v);
  }
  while (out.length > 1 && out[0]![0] === out[out.length - 1]![0] && out[0]![1] === out[out.length - 1]![1]) out.pop();
  if (out.length < 3) return null;
  const ring = isCCW(out) ? out : out.reverse();
  return isSimpleRing(ring) ? ring : null;
}

/** Frames to search: the frontage frame, then one per long lot edge (an oblique lot is square to its own sides). */
function* searchFrames(area: Polygon, frontage: readonly Vec[], firstOnly = false): Generator<Frame> {
  // Lazy: most lots fit in the first frame, so the oblique-edge frames are only built when the search gets that far (Step 31b2h).
  const fs: Frame[] = [];
  const f0 = frameOf(area, frontage);
  if (f0 !== null) { fs.push(f0); yield f0; }
  if (firstOnly && fs.length > 0) return;
  const r = area.outer;
  const edges = r.map((a, i) => ({ a, b: r[(i + 1) % r.length]!, len: dist(a, r[(i + 1) % r.length]!) })).filter((e) => e.len >= 3).sort((x, y) => y.len - x.len).slice(0, 4);
  for (const e of edges) {
    const g = frameOf(area, [e.a, e.b]);
    if (g !== null && !fs.some((h) => Math.abs(h.u[0] * g.u[1] - h.u[1] * g.u[0]) < 0.02 && h.u[0] * g.u[0] + h.u[1] * g.u[1] > 0 && dist(h.o, g.o) < 0.5)) { fs.push(g); yield g; if (firstOnly) return; }
  }
}

const SF_DENSE = [0.5, 0, 1, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.6, 0.7, 0.8, 0.85, 0.9, 0.95];
/** The largest sound rectangle (§6.6 Shape, ≥ 12 m²) that fits the lot whole, depth ≤ dMax, searched in every frame;
 *  null if none. `any` returns the first one found. */
function bestFit(area: Polygon, frontage: readonly Vec[], dMax = Infinity, any = false, minD = 3, aspect = Infinity, dense = false, accept?: (r: Vec[]) => boolean): Vec[] | null {
  let best: Vec[] | null = null, bestA = 0;
  // A household street range (minD > 3) is square to the frontage: the frontage frame only.
  for (const f of searchFrames(area, frontage, minD > 3)) {
    for (const df of [1, 0.75, 0.55, 0.4]) {
      const dd = Math.min(dMax, f.depth - 0.4) * df;
      if (dd < minD) continue;
      for (let k = 0; k < 16; k++) {
        const w = Math.min((f.width - 0.6) * pow(0.88, k), aspect * dd);
        if (w < 3.5 || w * dd <= bestA) break;
        let found = false;
        for (const t0 of dense ? [0.3, Math.max(0.3, (f.depth - dd) / 2), Math.max(0.3, f.depth - dd - 0.3), Math.max(0.3, (f.depth - dd) / 4), Math.max(0.3, (f.depth - dd) * 3 / 4)] : [0.3, Math.max(0.3, (f.depth - dd) / 2), Math.max(0.3, f.depth - dd - 0.3)]) {
          for (const sf of dense ? SF_DENSE : [0.5, 0, 1]) {
            const s0 = 0.3 + (f.width - 0.6 - w) * sf;
            const r = rect(f, s0, s0 + w, t0, t0 + dd);
            if (r === null) continue;
            const ar = polygonArea({ outer: r });
            if (ar > bestA && ar >= MIN_FOOTPRINT_M2 && footprintSound(r) && insideLot(r, area) && (accept === undefined || accept(r))) { best = r; bestA = ar; found = true; if (any) return best; break; }
          }
          if (found) break;
        }
        if (found) break;
      }
    }
  }
  return best;
}

/** The largest sound rectangle that fits the lot whole (depth <= 14 m), or null. For callers that must not clip a footprint to the lot's borders. */
export const fitRectangle = (area: Polygon, frontage: readonly Vec[], accept?: (r: Vec[]) => boolean): Vec[] | null => bestFit(area, frontage, 14, false, 3.1, Infinity, false, accept);

/** Last resort for a household lot (Step 30j3): the largest whole rectangle >= 3 m deep and of aspect <= 4.9 (rectLike's limit is 5), or null. */
export const fitLastResort = (area: Polygon, frontage: readonly Vec[], accept?: (r: Vec[]) => boolean): Vec[] | null => bestFit(area, frontage, 14, false, 3, 4.9, true, accept);

/** A footprint that reads as one building rectangle at gallery scale: at most 4 corners (turns over 10 degrees), rectangularity >= 0.9, short side >= 3 m, aspect <= 5 (Step 30j). */
export function rectLike(ring: readonly Vec[]): boolean {
  let corners = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[(i + ring.length - 1) % ring.length]!, v = ring[i]!, q = ring[(i + 1) % ring.length]!;
    const ax = v[0] - p[0], ay = v[1] - p[1], bx = q[0] - v[0], by = q[1] - v[1];
    const l = Math.sqrt((ax * ax + ay * ay) * (bx * bx + by * by));
    if (l < 1e-9) continue;
    if (Math.abs(ax * by - ay * bx) / l > 0.1736) corners++;
  }
  if (corners > 4 || rectangularity(ring) < 0.9) return false;
  // Short side >= 3 m (sheds under 20 m2 excepted) and aspect <= 5, as the household parts (§6.6 Shape).
  let sh = Infinity, lg = 0;
  for (let i = 0; i < ring.length; i++) { const a = ring[i]!, b = ring[(i + 1) % ring.length]!; const l = Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2); if (l > 0.3) { sh = Math.min(sh, l); lg = Math.max(lg, l); } }
  return polygonArea({ outer: [...ring] }) < 20 || (sh >= 3 && lg <= 5 * sh);
}

const fitFallback = (area: Polygon, frontage: readonly Vec[]): Vec[] | null => bestFit(area, frontage, 14);

/** §6.6 Unbuildable lots: true when a footprint meeting the Shape rule and ≥ 12 m² fits the lot. */
export function canHostBuilding(area: Polygon, frontage: readonly Vec[] = [], household?: string): boolean {
  // A household lot (§6.6 Households) takes a street range at least 4 m deep (a cottage), whole inside the lot.
  return (area.holes ?? []).length === 0 && bestFit(area, frontage, 14, true, household === undefined ? 3 : 4) !== null;
}

/** Derives the footprints of one lot. Pure: same input and stream → same output. A lot that could host a building
 *  (canHostBuilding) but whose rules placed none gets the fallback rectangle (residential and commercial lots only). */
export function deriveFootprints(lot: DeriveInput, rng: Rng): Footprint[] {
  const out = deriveFootprintsRules(lot, rng);
  if (out.length === 0 && (lot.use === "residential" || lot.use === "commercial") && (lot.area.holes ?? []).length === 0) {
    const r = fitFallback(lot.area, lot.frontage);
    if (r !== null) out.push({ footprint: { outer: r }, storeys: lot.storeys ?? 2, use: lot.use });
  }
  return out;
}

function deriveFootprintsRules(lot: DeriveInput, rng: Rng): Footprint[] {
  if (NO_BUILDINGS.has(lot.use)) return [];
  const f = frameOf(lot.area, lot.frontage);
  if (f === null) return [];
  const farm = lot.use === "agricultural";
  const storeys = lot.storeys ?? (farm ? 1 : 2);
  const out: Footprint[] = [];
  const placed: Polygon[] = [];
  const accept = (ring: Vec[] | null, st: number, use: string): boolean => {
    if (ring === null) return false;
    const p: Polygon = { outer: ring };
    if (polygonArea(p) < MIN_FOOTPRINT_M2 || !footprintSound(ring) || !insideLot(ring, lot.area)) return false;
    if (placed.some((o) => polygonsOverlap(o, p))) return false;
    placed.push(p);
    out.push({ footprint: p, storeys: st, use });
    return true;
  };
  /** Tries a rectangle, then the largest smaller one that fits whole: widths 100–50% and depths 100–60% of the request,
   *  at the requested anchor (centred, or at s0) and at the other side, biggest area first (§6.6 Shape: never clip). */
  const tryRect = (s0: number, w: number, t0: number, d: number, st: number, use: string, centred = true): boolean => {
    if (accept(rect(f, s0, s0 + w, t0, t0 + d), st, use)) return true;
    const cands: { ww: number; dd: number; ss: number; a: number }[] = [];
    for (const wf of WIDTH_FRACS) for (const df of DEPTH_FRACS) {
      if (wf === 1 && df === 1) continue;
      const ww = w * wf, dd = d * df;
      const slack = w - ww;
      for (const ss of centred ? [s0 + slack / 2, s0, s0 + slack] : [s0, s0 + slack]) cands.push({ ww, dd, ss, a: ww * dd });
    }
    cands.sort((x, y) => y.a - x.a);
    for (const c of cands) if (accept(rect(f, c.ss, c.ss + c.ww, t0, t0 + c.dd), st, use)) return true;
    return false;
  };
  const W = f.width;
  const D = f.depth;
  /** Perimeter block lot (§6.6): front range on the full width, then wings, rear range or outbuilding by year and wealth. */
  const perimeter = (pst: number): Footprint[] => {
    const wealth = lot.wealth ?? 0.5, year = lot.year ?? 1900;
    const d = Math.min(0.8 * D, rng.float(12, 16));
    const ring = clipPart(lot.area, f, [{ ax: "t", v: d }]);
    if (!accept(ring, pst, lot.use)) tryRect(0.3, W - 0.6, 0.3, d - 0.3, pst, lot.use);
    if (out.length === 0) return out;
    const wst = Math.max(1, pst - 1);
    /** The lot's extent along s between t0 and t1. */
    const span = (t0: number, t1: number): [number, number] | null => {
      const pts = clipRing(lot.area.outer, f, [{ ax: "t", v: t0, ge: true }, { ax: "t", v: t1 }]);
      if (pts.length < 3) return null;
      const ss = pts.map((p) => coord(f, p, "s"));
      return [Math.min(...ss), Math.max(...ss)];
    };
    /** A range over t0..t1 and the s window [s0, s1] (null = open), clipped to the lot; falls back to an inset rectangle. */
    const range = (t0: number, t1: number, s0: number | null, s1: number | null, st: number, use: string): boolean => {
      const halves: Half[] = [{ ax: "t", v: t0, ge: true }, { ax: "t", v: t1 }];
      if (s0 !== null) halves.push({ ax: "s", v: s0, ge: true });
      if (s1 !== null) halves.push({ ax: "s", v: s1 });
      if (accept(clipPart(lot.area, f, halves), st, use)) return true;
      const sp = span(t0, t1);
      if (sp === null) return false;
      const a = (s0 ?? sp[0]) + 0.3, b = (s1 ?? sp[1]) - 0.3;
      return b - a > 3 && tryRect(a, b - a, t0 + 0.1, t1 - t0 - 0.2, st, use, false);
    };
    // Corner: a range along the side street (an L with the front range); the rear rules use the rest.
    let cornerSide: 0 | 1 | null = null;
    if (lot.sideFrontage !== undefined && lot.sideFrontage.length >= 2) {
      const r = lot.area.outer;
      for (let i = 0; i < r.length && cornerSide === null; i++) {
        const a = r[i]!, b = r[(i + 1) % r.length]!;
        if (dist(a, b) < 4) continue;
        const m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        let dm = Infinity;
        for (let k = 1; k < lot.sideFrontage.length; k++) dm = Math.min(dm, distPointSegment(m, lot.sideFrontage[k - 1]!, lot.sideFrontage[k]!));
        const sm = (m[0] - f.o[0]) * f.u[0] + (m[1] - f.o[1]) * f.u[1];
        const tm = (m[0] - f.o[0]) * f.n[0] + (m[1] - f.o[1]) * f.n[1];
        if (dm <= 0.5 && tm > 1) cornerSide = sm < W / 2 ? 0 : 1;
      }
    }
    const body = span(d, D) ?? span(d, D - 0.5);
    if (body === null) return out;
    let [lo, hi] = body;
    if (cornerSide !== null) {
      const sd = Math.min(rng.float(12, 16), 0.6 * (hi - lo));
      if (cornerSide === 0) { range(d, D, null, lo + sd, pst, lot.use); lo += sd; } else { range(d, D, hi - sd, null, pst, lot.use); hi -= sd; }
    }
    const free = hi - lo, rest = D - d;
    if (year >= 1850 && wealth < WEALTH_GARDEN_COURT) {
      let tEnd = D;
      if (D > 35 && free >= 2 * COURT_MIN_M) {
        const rd = rng.float(8, 12);
        if (rest - rd >= COURT_MIN_M && range(D - rd, D, cornerSide === 0 ? lo : null, cornerSide === 1 ? hi : null, wst, lot.use)) tEnd = D - rd;
      }
      const ww = Math.min(rng.float(6, 8), free - COURT_MIN_M);
      if (ww >= 4 && tEnd - d >= 4) {
        const left = cornerSide === null ? rng.chance(0.5) : cornerSide === 1;
        if (left) range(d, tEnd, null, lo + ww, wst, lot.use); else range(d, tEnd, hi - ww, null, wst, lot.use);
      }
    } else if (year >= 1850) {
      const ww = Math.min(rng.float(6, 8), free - COURT_MIN_M);
      if (ww >= 4) {
        const left = cornerSide === null ? rng.chance(0.5) : cornerSide === 1;
        const t1 = d + 0.7 * rest;
        if (t1 - d >= 4) { if (left) range(d, t1, null, lo + ww, wst, lot.use); else range(d, t1, hi - ww, null, wst, lot.use); }
      }
    } else if (rng.chance(0.5)) {
      const bd = rng.float(6, 10), share = rng.float(0.5, 1);
      const t0 = Math.max(D - bd, d + COURT_MIN_M);
      if (D - t0 >= 4 && free > 4) {
        const w = free * share, a = (lo + hi - w) / 2;
        range(t0, D, cornerSide === null && share >= 0.99 ? null : a, cornerSide === null && share >= 0.99 ? null : a + w, 1, "outbuilding");
      }
    }
    return out;
  };
  if (lot.form === "perimeter" || lot.form === "villa") {
    const st = lot.storeys;
    if (lot.form === "villa") {
      // Detached house of 120–300 m², set back 5–10 m, centred, 2–3 storeys, optional coach house.
      const area = rng.float(120, 300), asp = rng.float(1, 1.6), setback = rng.float(5, 10);
      const vst = st ?? rng.int(2, 3);
      let vw = Math.sqrt(area * asp);
      let vd = area / vw;
      if (vw > W - 4) { vw = Math.max(4, W - 4); vd = area / vw; }
      vd = Math.min(vd, D - setback - 2);
      if (vw > 3 && vd > 3) tryRect((W - vw) / 2, vw, setback, vd, vst, lot.use);
      if (rng.chance(0.5)) {
        const cw = rng.float(4, 6), cd = rng.float(5, 8);
        const t0 = setback + vd + rng.float(3, 6);
        if (t0 + cd < D - 1) tryRect((W - cw) / 2, cw, t0, cd, 1, "outbuilding");
      }
      return out;
    }
    return perimeter(st ?? 4);
  }
  if (farm) {
    // Farmstead: house at the frontage, barn by layout, 0–2 sheds.
    const layouts = polygonArea(lot.area) >= 1500 ? ["L", "U", "parallel", "courtyard"] : ["L", "U", "parallel"];
    const layout = rng.pick(layouts);
    const setback = rng.float(1, 3);
    const hw = Math.min(W - 4, rng.float(9, 14));
    const hd = Math.min(D * 0.3, rng.float(7, 10));
    const hs = rng.float(2, Math.max(2, W - hw - 2));
    if (hw > 3) tryRect(hs, hw, setback, hd, storeys, "residential");
    const back = setback + hd + rng.float(5, 10);
    const bw = rng.float(7, 10);
    const bl = Math.min(D - back - 2, rng.float(14, 22));
    const side = rng.chance(0.5);
    if (layout === "parallel" || layout === "courtyard") {
      const pw = Math.min(W - 4, rng.float(12, 20));
      const pd = Math.min(D - back - 2, rng.float(8, 12));
      if (pw > 4 && pd > 3) tryRect((W - pw) / 2, pw, back, pd, 1, "agricultural");
    }
    if (layout === "L" || layout === "U" || layout === "courtyard") {
      const s = side ? 2 : W - 2 - bw;
      if (bl > 4 && bw < W - 4) tryRect(s, bw, setback + hd + 2, bl, 1, "agricultural", false);
    }
    if (layout === "U") {
      const s = side ? W - 2 - bw : 2;
      if (bl > 4 && 2 * bw < W - 6) tryRect(s, bw, setback + hd + 2, bl, 1, "agricultural", false);
    }
    const sheds = rng.int(0, 2);
    for (let k = 0; k < sheds; k++) {
      const sw = rng.float(4, 6), sd = rng.float(4, 6);
      tryRect(rng.float(1, Math.max(1, W - sw - 1)), sw, rng.float(back, Math.max(back, D - sd - 2)), sd, 1, "agricultural", false);
    }
    return out;
  }
  const rich = lot.wealth !== undefined && lot.wealth >= WEALTH_MERCHANT && W >= MERCHANT_MIN_W && (lot.use === "residential" || lot.use === "commercial");
  if (rich) {
    const m = W - 1; // 0.5 m clear of the side boundaries
    if (polygonArea(lot.area) >= COURTYARD_MIN_AREA) {
      // Courtyard house: front range, rear range and two side ranges around an open court. Tries
      // narrower enclosures (centred) when the lot's sides are skewed.
      const df = rng.float(6.5, 9), dr = rng.float(5.5, 8), ts0 = rng.float(4.5, 6), extra = rng.float(0, 4);
      for (let k = 0; k < 5; k++) {
        const mk = m * pow(0.92, k), s0 = 0.5 + (m - mk) / 2, t0 = 0.5 + k;
        const ts = Math.min(ts0, Math.max(3.5, 0.3 * mk)); // side ranges thin enough to leave a court
        const cw = mk - 2 * ts;
        // Shortest court depth giving a court share ≥ COURT_MIN_SHARE (with 5% slack), then a little extra.
        const chMin = cw > COURT_MIN_SHARE * mk ? (COURT_MIN_SHARE * mk * (df + dr) * 1.05) / (cw - COURT_MIN_SHARE * mk) : Infinity;
        const ch = Math.max(6, chMin) + extra;
        const total = df + dr + ch;
              if (cw < 5 || t0 + total > D - 1) break;
        const mark = placed.length;
        const st = Math.max(1, storeys - 1);
        const JOINT = 0.2; // each rect is quantized alone; a gap > the 0.1 m grid error keeps side and front/rear ranges from overlapping
        const ok = [
          accept(rect(f, s0, s0 + mk, t0, t0 + df), storeys, lot.use),
          accept(rect(f, s0, s0 + mk, t0 + total - dr, t0 + total), st, lot.use),
          accept(rect(f, s0, s0 + ts, t0 + df + JOINT, t0 + total - dr - JOINT), st, lot.use),
          accept(rect(f, s0 + mk - ts, s0 + mk, t0 + df + JOINT, t0 + total - dr - JOINT), st, lot.use),
        ];
        if (ok.every(Boolean)) return out;
        placed.length = mark;
        out.length = mark;
      }
    }
    // Merchant house: front range across the full width, plus a rear warehouse or wing.
    const d = Math.min(0.6 * D, rng.float(12, 18));
    if (!tryRect(0.5, m, 0.5, d, storeys, lot.use)) tryRect(1, W - 2, 0.5, d * 0.6, storeys, lot.use);
    const ww = m * rng.float(0.4, 0.8);
    const wd = Math.min(D - d - 3, rng.float(8, 16));
    const warehouse = rng.chance(0.5);
    if (wd > 4) tryRect(rng.chance(0.5) ? 0.5 : W - ww - 0.5, ww, d + 1.5, wd, warehouse ? 1 : Math.max(1, storeys - 1), warehouse ? "warehouse" : lot.use, false);
    return out;
  }
  /** A footprint filling the lot between t0 and t1 (from its side boundaries), narrowed to `share` of
   *  that width: centred, or against one side ("l"/"r"). Falls back to a rectangle. */
  const band = (t0: number, t1: number, share: number, side: "c" | "l" | "r", st: number, use: string): boolean => {
    const pts = clipRing(lot.area.outer, f, [{ ax: "t", v: t0, ge: true }, { ax: "t", v: t1 }]);
    if (pts.length < 3) return false;
    const ss = pts.map((p) => coord(f, p, "s"));
    const lo = Math.min(...ss), hi = Math.max(...ss), w = (hi - lo) * share;
    const halves: Half[] = [{ ax: "t", v: t0, ge: true }, { ax: "t", v: t1 }];
    if (share < 1) {
      const a = side === "l" ? lo : side === "r" ? hi - w : (lo + hi - w) / 2;
      halves.push({ ax: "s", v: a, ge: true }, { ax: "s", v: a + w });
    }
    if (accept(clipPart(lot.area, f, halves), st, use)) return true;
    const a = side === "l" ? lo + 0.3 : side === "r" ? hi - w + 0.3 : (lo + hi - w) / 2 + 0.3;
    return tryRect(a, w - 0.6, t0, t1 - t0, st, use, side === "c");
  };
  /** Rear wing (narrow lots) and Hinterhaus (deep core lots) behind a front building of depth d. */
  const rear = (d: number, wingP: number): void => {
    let tBack = D - 1; // the wing stays clear of the Hinterhaus and the back boundary
    const st = Math.max(1, storeys - 1);
    if (lot.core === true && D > BACKHOUSE_MIN_DEPTH_M && rng.chance(BACKHOUSE_P)) {
      const share = rng.float(0.6, 1), bd = rng.float(6, 10);
      const t1 = D - 0.3, t0 = Math.max(d + BACKHOUSE_COURT_M, t1 - bd);
      if (t1 - t0 >= 4 && band(t0, t1, share, "c", st, lot.use)) tBack = t0 - 0.2;
    }
    if (rng.chance(wingP)) {
      const share = rng.float(0.4, 0.6);
      // Behind a Hinterhaus the wing runs back to it (side wing closing one side of the court).
      const wd = tBack < D - 1 ? tBack - d - 0.2 : Math.min(tBack - d - 0.2, rng.float(REAR_WING_DEPTH_M[0], REAR_WING_DEPTH_M[1]));
      const left = rng.chance(0.5);
      if (wd > 3) band(d + 0.2, d + 0.2 + wd, share, left ? "l" : "r", st, lot.use);
    }
  };
  /** A front range across the full lot width, depth d (party walls with the neighbours). */
  const frontRange = (d: number): void => {
    if (!accept(clipPart(lot.area, f, [{ ax: "t", v: d }]), storeys, lot.use) && !accept(bestFit(lot.area, lot.frontage, d), storeys, lot.use)) tryRect(0.5, W - 1, 0.5, d - 0.5, storeys, lot.use);
  };
  if (W < NARROW_LOT_M) {
    // Terraced front building across the full lot width, an optional rear wing and, deep in the core, a Hinterhaus.
    const d = Math.min(0.65 * D, rng.float(11, 16));
    frontRange(d);
    rear(d, lot.core === true ? REAR_WING_P.core : REAR_WING_P.other);
    return out;
  }
  if (lot.core === true) {
    // Wide core lot: a front range on the full width (closed street frontage), an optional rear outbuilding.
    const d = Math.min(0.65 * D, rng.float(11, 15));
    frontRange(d);
    rear(d, REAR_WING_P.core);
    return out;
  }
  // Detached house set back from the frontage, optional outbuilding behind it.
  const setback = rng.float(2, 6);
  const hw = Math.min(W - 4, rng.float(8, 14));
  const hd = Math.min(D - setback - 2, rng.float(8, 12));
  if (hw > 3 && hd > 3) tryRect(rng.float(2, Math.max(2, W - hw - 2)), hw, setback, hd, storeys, lot.use);
  if (rng.chance(0.5)) {
    const ow = rng.float(4, 6), od = rng.float(4, 8);
    const t0 = setback + hd + rng.float(3, 6);
    if (t0 + od < D - 1) tryRect(rng.float(1, Math.max(1, W - ow - 1)), ow, t0, od, 1, "outbuilding", false);
  }
  return out;
}
