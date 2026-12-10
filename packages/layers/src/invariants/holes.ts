// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// INV-T1 (no holes) and INV-T2 (castle reached by the town), M2 §7.4 / Amendment 19. Exported, not yet
// registered (Step 26g registers them). INV-T1 is measured on a grid of HOLE_GRID_M: a cell is covered by a
// non-demolished lot, a street carriageway, a water body plus 3 m of bank, land steeper than 12%, a landmark
// footprint, or a wall corridor; the empty-disk radius of a cell is the distance to the nearest covered cell
// (an exact Euclidean distance transform, no unordered iteration), capped by the distance to the outline's
// edge so the disk lies inside the town outline.
import type { Invariant, ReadonlyModel, Violation } from "@burgwright/core";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { areaCentroid, distPointSegment, pointInPolygon, polygonArea } from "@burgwright/core/geom";
import { slopeAt } from "../water/terrain.ts";
import { INF, coreLotPolygons, edt2, fillPolys, townOutlineMask } from "../shared/outline.ts";
import type { Grid } from "../shared/outline.ts";

export const HOLE_MAX_R_M = 25;
export const HOLE_GRID_M = 4;
export const BANK_CLEARANCE_M = 3;
export const MAX_SLOPE = 0.12;
/** Wall corridor: wall width (3 m) + 2 m, so half of it each side of the wall line. */
export const WALL_CORRIDOR_HALF_M = 2.5;
export const CASTLE_REACH_M = 20;

/** Marks cells whose centre is within r of segment a–b. */
function markSegment(mask: Uint8Array, g: Grid, a: Vec, b: Vec, r: number): void {
  const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - r - g.x0) / g.s)), i1 = Math.min(g.nx - 1, Math.ceil((Math.max(a[0], b[0]) + r - g.x0) / g.s));
  const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - r - g.y0) / g.s)), j1 = Math.min(g.ny - 1, Math.ceil((Math.max(a[1], b[1]) + r - g.y0) / g.s));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    if (distPointSegment([g.x0 + (i + 0.5) * g.s, g.y0 + (j + 0.5) * g.s], a, b) <= r) mask[j * g.nx + i] = 1;
  }
}

export interface HoleReport {
  /** Outline area (m², minus water). */
  outlineArea: number;
  walled: boolean;
  /** Largest empty disk fully inside the outline: radius (m) and centre; r = 0 if the outline is empty. */
  r: number;
  at: Vec;
  /** All local maxima above the limit are not listed; the cell count of the empty region (disk centres with r > limit). */
  overCells: number;
}

/** INV-T1's measure for one town layer. */
export function measureHoles(m: ReadonlyModel, layerId: string, step = HOLE_GRID_M): HoleReport {
  const f = holeField(m, layerId, step);
  if (f === null) return { outlineArea: 0, walled: false, r: 0, at: [0, 0], overCells: 0 };
  const { g, inside, d2f, area, walled } = f;
  let best = -1, bk = -1, over = 0;
  for (let k = 0; k < d2f.length; k++) {
    const d2 = d2f[k]!;
    if (d2 < 0) continue;
    if (d2 > best) { best = d2; bk = k; }
    if (d2 * step * step > HOLE_MAX_R_M * HOLE_MAX_R_M) over++;
  }
  void inside;
  if (bk < 0) return { outlineArea: area, walled, r: 0, at: [0, 0], overCells: 0 };
  return { outlineArea: area, walled, r: Math.sqrt(best) * step, at: [g.x0 + ((bk % g.nx) + 0.5) * g.s, g.y0 + (Math.floor(bk / g.nx) + 0.5) * g.s], overCells: over };
}

/** The n largest empty disks (greedy; each pick suppresses centres within its radius), largest first. Same measure as INV-T1. */
export function measureHoleDisks(m: ReadonlyModel, layerId: string, n: number, step = HOLE_GRID_M): { r: number; at: Vec }[] {
  const f = holeField(m, layerId, step);
  if (f === null) return [];
  const { g, d2f } = f;
  const d2 = Float64Array.from(d2f);
  const out: { r: number; at: Vec }[] = [];
  for (let it = 0; it < n; it++) {
    let best = -1, bk = -1;
    for (let k = 0; k < d2.length; k++) if (d2[k]! > best) { best = d2[k]!; bk = k; }
    if (bk < 0 || best <= 0) break;
    const r = Math.sqrt(best) * step, ci = bk % g.nx, cj = Math.floor(bk / g.nx);
    out.push({ r, at: [g.x0 + (ci + 0.5) * g.s, g.y0 + (cj + 0.5) * g.s] });
    const rc = Math.ceil(r / step);
    for (let j = Math.max(0, cj - rc); j <= Math.min(g.ny - 1, cj + rc); j++) for (let i = Math.max(0, ci - rc); i <= Math.min(g.nx - 1, ci + rc); i++) {
      if ((i - ci) ** 2 + (j - cj) ** 2 <= (r / step) ** 2) d2[j * g.nx + i] = -1;
    }
  }
  return out;
}

/** Squared distance (in cells) from each empty in-outline cell to the nearest covered or outside cell; -1 elsewhere. */
export interface HoleScope { outline: { mask: Uint8Array; g: Grid; walled: boolean; area: number }; /** Lots of every layer count (INV-P8). */ allLayers: boolean }
export function holeField(m: ReadonlyModel, layerId: string, step: number, scope?: HoleScope): { g: Grid; inside: Uint8Array; d2f: Float64Array; area: number; walled: boolean } | null {
  const o = scope !== undefined ? scope.outline : townOutlineMask(m, layerId, step);
  if (o === null) return null;
  const { g, walled } = o;
  const area = o.area, inside = o.mask, N = g.nx * g.ny;
  const cov = new Uint8Array(N);
  const live = <T extends { layer: string; demolishedBy?: string }>(e: T): boolean => (scope?.allLayers === true || e.layer === layerId) && e.demolishedBy === undefined;
  for (const id of Object.keys(m.lots).sort()) { const l = m.lots[id]!; if (live(l)) fillPolys(cov, g, [l.area as Polygon]); }
  for (const id of Object.keys(m.streetEdges).sort()) {
    const e = m.streetEdges[id]!;
    if (!live(e)) continue;
    for (let i = 1; i < e.path.length; i++) markSegment(cov, g, e.path[i - 1] as Vec, e.path[i] as Vec, e.widthM / 2);
  }
  for (const id of Object.keys(m.landmarks).sort()) { const l = m.landmarks[id]!; if (live(l) && l.footprint !== undefined) fillPolys(cov, g, [l.footprint as Polygon]); }
  for (const id of Object.keys(m.walls).sort()) {
    const w = m.walls[id]!;
    if (!live(w)) continue;
    const n = w.closed ? w.path.length : w.path.length - 1;
    for (let i = 0; i < n; i++) markSegment(cov, g, w.path[i] as Vec, w.path[(i + 1) % w.path.length] as Vec, WALL_CORRIDOR_HALF_M);
  }
  for (const id of Object.keys(m.water).sort()) {
    for (const a of m.water[id]!.area) {
      fillPolys(cov, g, [a as Polygon]);
      for (const ring of [a.outer, ...(a.holes ?? [])]) for (let i = 0; i < ring.length; i++) {
        const p = ring[i] as Vec, q = ring[(i + 1) % ring.length] as Vec;
        if (Math.max(p[0], q[0]) < g.x0 - BANK_CLEARANCE_M || Math.min(p[0], q[0]) > g.x0 + g.nx * g.s + BANK_CLEARANCE_M || Math.max(p[1], q[1]) < g.y0 - BANK_CLEARANCE_M || Math.min(p[1], q[1]) > g.y0 + g.ny * g.s + BANK_CLEARANCE_M) continue;
        markSegment(cov, g, p, q, BANK_CLEARANCE_M);
      }
    }
  }
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    if (m.terrain !== null && inside[j * g.nx + i] === 1 && slopeAt(m.terrain, [g.x0 + (i + 0.5) * g.s, g.y0 + (j + 0.5) * g.s]) > MAX_SLOPE) cov[j * g.nx + i] = 1;
  }
  const dc = new Float64Array(N), dout = new Float64Array(N);
  for (let k = 0; k < N; k++) { dc[k] = cov[k] === 1 ? 0 : INF; dout[k] = inside[k] === 1 ? INF : 0; }
  edt2(dc, g.nx, g.ny);
  edt2(dout, g.nx, g.ny);
  const d2f = new Float64Array(N);
  for (let k = 0; k < N; k++) d2f[k] = inside[k] !== 1 || cov[k] === 1 ? -1 : Math.min(dc[k]!, dout[k]!);
  return { g, inside, d2f, area, walled };
}

export interface CastleReport { id: string; reachedShare: number; samples: number }

/** INV-T2's measure: per castle of the layer, the share of its off-water, off-wall perimeter with a core lot or street within CASTLE_REACH_M. */
export function measureCastles(m: ReadonlyModel, layerId: string): CastleReport[] {
  const out: CastleReport[] = [];
  const lots = coreLotPolygons(m, layerId);
  const segs: [Vec, Vec][] = [];
  for (const p of lots) for (const ring of [p.outer, ...(p.holes ?? [])]) for (let i = 0; i < ring.length; i++) segs.push([ring[i] as Vec, ring[(i + 1) % ring.length] as Vec]);
  for (const id of Object.keys(m.streetEdges).sort()) {
    const e = m.streetEdges[id]!;
    if (e.layer !== layerId || e.demolishedBy !== undefined) continue;
    for (let i = 1; i < e.path.length; i++) segs.push([e.path[i - 1] as Vec, e.path[i] as Vec]);
  }
  const water = Object.keys(m.water).sort().flatMap((id) => m.water[id]!.area as Polygon[]);
  const townWalls = Object.keys(m.walls).sort().map((id) => m.walls[id]!).filter((w) => w.layer === layerId && w.tags?.role === "town");
  const near = (pt: Vec, r: number): boolean => {
    for (const [a, b] of segs) {
      if (pt[0] < Math.min(a[0], b[0]) - r || pt[0] > Math.max(a[0], b[0]) + r || pt[1] < Math.min(a[1], b[1]) - r || pt[1] > Math.max(a[1], b[1]) + r) continue;
      if (distPointSegment(pt, a, b) <= r) return true;
    }
    return false;
  };
  const onWall = (pt: Vec): boolean => {
    for (const w of townWalls) for (let q = 0; q + 1 < w.path.length + (w.closed ? 1 : 0); q++) if (distPointSegment(pt, w.path[q] as Vec, w.path[(q + 1) % w.path.length] as Vec) <= WALL_CORRIDOR_HALF_M) return true;
    return false;
  };
  for (const id of Object.keys(m.landmarks).sort()) {
    const c = m.landmarks[id]!;
    if (c.type !== "castle" || c.layer !== layerId || c.demolishedBy !== undefined || c.footprint === undefined) continue;
    // The perimeter is the outline of the castle together with its esplanade lots (Amendment 28): the footprint ring and
    // the rings of the layer's esplanade=1 lots, minus the stretches where two of them meet (33g: the esplanade's edge on the footprint is interior).
    const esp: Polygon[] = [];
    for (const lid of Object.keys(m.lots).sort()) {
      const l = m.lots[lid]!;
      if (l.layer === layerId && l.demolishedBy === undefined && l.tags?.esplanade === "1") esp.push(l.area as Polygon);
    }
    // The outline of the union: the esplanade rings and the footprint ring, minus every stretch where two of those shapes
    // meet (an esplanade edge on the footprint, an esplanade edge on another piece) since that stretch is interior.
    const fpRing = c.footprint.outer as Vec[];
    const shapes: Vec[][][] = [[fpRing], ...esp.map((p) => [p.outer as Vec[], ...((p.holes ?? []) as Vec[][])])];
    const meets = (pt: Vec, self: number): boolean => shapes.some((rs, si) => si !== self && rs.some((r) => r.some((_, k) => distPointSegment(pt, r[k] as Vec, r[(k + 1) % r.length] as Vec) <= 0.3)));
    let n = 0, ok = 0;
    for (let si = 0; si < shapes.length; si++) for (const ring of shapes[si]!) for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
      const L = hyp(b[0] - a[0], b[1] - a[1]);
      const k = Math.max(1, Math.ceil(L / 2));
      for (let t = 0; t < k; t++) {
        const pt: Vec = [a[0] + ((b[0] - a[0]) * (t + 0.5)) / k, a[1] + ((b[1] - a[1]) * (t + 0.5)) / k];
        if (water.some((w) => pointInPolygon(pt, w)) || onWall(pt) || meets(pt, si)) continue;
        n++;
        if (near(pt, CASTLE_REACH_M)) ok++;
      }
    }
    out.push({ id, reachedShare: n === 0 ? 1 : ok / n, samples: n });
  }
  return out;
}

const townLayerIds = (m: ReadonlyModel): string[] => m.layers.filter((l) => l.id === "town").map((l) => l.id);

export const INVT1: Invariant = {
  id: "INV-T1",
  summary: `No holes: inside the town outline no empty disk of radius > ${HOLE_MAX_R_M} m.`,
  kinds: ["lots", "streetEdges", "walls", "landmarks", "water"],
  check(m) {
    const out: Violation[] = [];
    for (const layer of townLayerIds(m)) {
      const r = measureHoles(m, layer);
      if (r.r > HOLE_MAX_R_M) out.push({ invariant: "INV-T1", message: `empty disk of radius ${r.r.toFixed(1)} m at (${r.at[0].toFixed(0)}, ${r.at[1].toFixed(0)}) in layer ${layer}`, entities: [] });
    }
    return out;
  },
};

export const INVT2: Invariant = {
  id: "INV-T2",
  summary: "Castle reached by the town: half of its dry, unwalled perimeter has a core lot or street within 20 m.",
  kinds: ["lots", "streetEdges", "landmarks"],
  check(m) {
    const out: Violation[] = [];
    for (const layer of townLayerIds(m)) for (const c of measureCastles(m, layer)) {
      if (c.reachedShare < 0.5) out.push({ invariant: "INV-T2", message: `castle ${c.id}: only ${(c.reachedShare * 100).toFixed(0)}% of its perimeter is within 20 m of the town`, entities: [{ kind: "landmarks", id: c.id }] });
    }
    return out;
  },
};

/** INV-T3's measure: live lots of the layer whose centroid lies inside the town outline and whose block has no district. */
export function undistrictedLots(m: ReadonlyModel, layerId: string, step = HOLE_GRID_M): { id: string; at: Vec; area: number }[] {
  const o = townOutlineMask(m, layerId, step);
  if (o === null) return [];
  const { g, mask } = o;
  const out: { id: string; at: Vec; area: number }[] = [];
  for (const id of Object.keys(m.lots).sort()) {
    const l = m.lots[id]!;
    if (l.layer !== layerId || l.demolishedBy !== undefined) continue;
    const b = m.blocks[l.block];
    if (b !== undefined && b.district !== undefined) continue;
    const c = areaCentroid(l.area as Polygon);
    const i = Math.floor((c[0] - g.x0) / g.s), j = Math.floor((c[1] - g.y0) / g.s);
    if (i < 0 || j < 0 || i >= g.nx || j >= g.ny || mask[j * g.nx + i] === 0) continue;
    out.push({ id, at: c, area: polygonArea(l.area as Polygon) });
  }
  return out;
}

export const INVT3: Invariant = {
  id: "INV-T3",
  summary: "Districted land: every live lot inside the town outline belongs to a district.",
  kinds: ["lots", "blocks", "districts", "streetEdges", "walls"],
  check(m) {
    const out: Violation[] = [];
    for (const layer of townLayerIds(m)) for (const u of undistrictedLots(m, layer)) {
      out.push({ invariant: "INV-T3", message: `lot ${u.id} (${u.area.toFixed(0)} m2 at ${u.at[0].toFixed(0)}, ${u.at[1].toFixed(0)}) is in no district`, entities: [{ kind: "lots", id: u.id }] });
    }
    return out;
  },
};

const hyp = (a: number, b: number): number => Math.sqrt(a * a + b * b);
