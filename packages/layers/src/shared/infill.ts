// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Infill lots (M2 §6.5.1 step 9, amendment 10): a non-approach street edge that stays house-less after the
// stub pass (kept only by the connectivity guard) gets lots cut along it, both sides, at the zone's lot
// dimensions. Strips that overlap water (with the bank clearance), the plaza, walls, a special site, another
// street's carriageway or an existing lot are skipped.
import { areaCentroid, distPolylineRing, polygonsOverlap, polylineIntersectsPolygonInterior } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import type { Rng } from "@burgwright/core";
import { contained, intersectionArea } from "../geom2/boolean.ts";
import { add, arcLengths, ccw, dot, norm, perp, pointAt, sub } from "../geom2/util.ts";
import type { GEdge, StreetGraph } from "./graph.ts";
import { seriesPlan, subPolyline } from "./landfirst/plots.ts";
import { touches } from "./lots.ts";
import type { LotDims, LotOut } from "./lots.ts";

export interface InfillCtx {
  g: StreetGraph;
  /** Edges to infill, in a stable order. */
  edges: readonly GEdge[];
  /** Zone dims at a point (core or suburb). */
  dimsAt(p: Vec): LotDims;
  wealthAt(p: Vec, e: GEdge, cell: number): number;
  /** Rank (§6.5.1 step 8) of a frontage point on edge e. */
  rankAt(p: Vec, e: GEdge): number;
  seed: string;
  layer: string;
  gates?: readonly Vec[];
  /** Polygons no lot may overlap: water grown by the bank clearance, the plaza, special sites, reserved areas. */
  blockers: readonly Polygon[];
  /** Wall centrelines (lots keep 3.5 m off). */
  walls: readonly (readonly Vec[])[];
  /** Existing lots of the town (any kind). */
  existing: readonly Polygon[];
  /** Every block (lots must lie inside one; an infill strip outside all of them becomes a block of its own). */
  blocks: readonly Polygon[];
  rngFor(edge: number): Rng;
  /** Stops once this many lots exist in total (the ±10% band). */
  budget: number;
}

function bbOf(poly: Polygon): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const v of poly.outer) { x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); }
  return [x0, y0, x1, y1];
}

/** Arc length of the point on the polyline closest to p (for the wealth noise cell). */
function closestS(path: readonly Vec[], cum: readonly number[], p: Vec): number {
  let best = Infinity, bs = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i]!, b = path[i + 1]!, dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
    const d = Math.sqrt((p[0] - a[0] - t * dx) ** 2 + (p[1] - a[1] - t * dy) ** 2);
    if (d < best) { best = d; bs = cum[i]! + t * Math.sqrt(l2); }
  }
  return bs;
}

const GAP = 0.1;
const CORNER = 1.5;
/** Narrowest lot cut to fill the last gap of an edge (m). */
const MIN_FILL = 4;
/** Shallowest infill lot (m). */
const MIN_DEPTH = 10;

/** Test tap: the lots of every infill call since the process started. */
export const infillTap: { lots: LotOut[]; calls: number } = { lots: [], calls: 0 };

/** Cuts infill lots along the given edges; returns the lots and the edges that received at least one. */
export function infill(c: InfillCtx): { lots: LotOut[]; edges: number[]; newBlocks: Polygon[] } {
  const newBlocks: Polygon[] = [];
  const bboxes = c.blocks.map(bbOf);
  const lots: LotOut[] = [];
  const done: number[] = [];
  const placed: { poly: Polygon; c: Vec }[] = c.existing.map((p) => ({ poly: p, c: areaCentroid(p) }));
  const live = c.g.live();
  const bb = (poly: Polygon): [number, number, number, number] => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const v of poly.outer) { x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); }
    return [x0, y0, x1, y1];
  };
  const ebox = new Map<number, [number, number, number, number]>();
  for (const e of live) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const v of e.path) { x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); }
    const m = e.width / 2 + 1;
    ebox.set(e.id, [x0 - m, y0 - m, x1 + m, y1 + m]);
  }
  const hit = (a: [number, number, number, number], b: [number, number, number, number]): boolean => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
  const fits = (poly: Polygon, e: GEdge): boolean => {
    const box = bb(poly);
    for (const b of c.blockers) if (polygonsOverlap(b, poly) && intersectionArea(b, poly) > 0.05) return false;
    for (const w of c.walls) if (polylineIntersectsPolygonInterior(w, poly) || distPolylineRing(w, poly.outer) < 3.5) return false;
    for (const o of live) {
      if (o.id === e.id) continue;
      if (!hit(ebox.get(o.id)!, box)) continue;
      if (polylineIntersectsPolygonInterior(o.path, poly) || distPolylineRing(o.path, poly.outer) < o.width / 2 - 0.05) return false;
    }
    for (const p of placed) {
      if (p.c[0] < box[0] - 80 || p.c[0] > box[2] + 80 || p.c[1] < box[1] - 80 || p.c[1] > box[3] + 80) continue;
      if (polygonsOverlap(p.poly, poly) && intersectionArea(p.poly, poly) > 0.05) return false;
    }
    return true;
  };
  /** Block index for a lot: the block that contains it, a new one when no block touches it, else -1 (rejected). */
  const blockFor = (poly: Polygon): number => {
    const box = bb(poly);
    let touched = false;
    for (let i = 0; i < c.blocks.length; i++) {
      if (!hit(bboxes[i]!, box)) continue;
      if (contained(poly, c.blocks[i]!)) return i;
      if (intersectionArea(poly, c.blocks[i]!) > 0.01) touched = true;
    }
    if (touched) return -1;
    for (const nb of newBlocks) if (polygonsOverlap(nb, poly) && intersectionArea(nb, poly) > 0.01) return -1;
    newBlocks.push(poly);
    return c.blocks.length + newBlocks.length - 1;
  };
  for (const e of c.edges) {
    if (lots.length >= c.budget) break;
    const rng = c.rngFor(e.id);
    const cum = arcLengths(e.path), total = cum[cum.length - 1]!;
    let got = 0;
    for (const side of [1, -1]) {
      const d = c.dimsAt(pointAt(e.path, total / 2, cum).pt);
      const corner = total < 10 ? 0.3 : CORNER;
      // One series per side (§6.5.1 step 8): module widths, wealth, rank and household per slot.
      if (total - 2 * corner < 6) continue;
      const sp = seriesPlan(subPolyline(e.path, cum, corner, total - corner), {
        seed: c.seed, layer: c.layer, key: ["infill", `${e.id}${side > 0 ? "a" : "b"}`], quay: e.role === "quay", ...(c.gates !== undefined ? { gates: c.gates } : {}),
        slot: (p) => ({ rank: e.role === "quay" ? 2 : c.rankAt(p, e), W: c.wealthAt(p, e, Math.floor(closestS(e.path, cum, p) / 20)) }),
      });
      let s = corner;
      let prev: { s: number; f: Vec; k: Vec } | null = null;
      for (let q = 0; q < sp.w.length && lots.length < c.budget; q++) {
        const w = sp.w[q]!, sl = sp.slots[q]!;
        const a = pointAt(e.path, s, cum).pt, b = pointAt(e.path, s + w, cum).pt;
        const u = norm(sub(b, a));
        const n = perp(u);
        const nn: Vec = [n[0] * side, n[1] * side];
        const depth0 = rng.float(d.depth[0], d.depth[1]);
        const off = e.width / 2 + GAP;
        // Consecutive lots of an edge share their side corners (FR-32: blocks stay covered).
        const a0 = a, b0 = b;
        // The chord must lie on the carriageway side: a curved edge can pull the front away from the quad.
        let poly: Polygon | null = null;
        let bi = -1;
        let far: Vec = a0;
        if (dot(sub(pointAt(e.path, s + w / 2, cum).pt, a), nn) <= w * 0.35) {
          // A strip that runs into another street or a block edge is retried shallower, down to MIN_DEPTH.
          for (const depth of [depth0, depth0 * 0.65, depth0 * 0.4, MIN_DEPTH]) {
            if (depth < MIN_DEPTH) continue;
            const share = prev !== null && prev.s === s;
            const af = share ? prev!.f : add(a0, nn, off), ak = share ? prev!.k : add(a0, nn, off + depth);
            const q: Polygon = { outer: ccw([af, add(b0, nn, off), add(b0, nn, off + depth), ak]) };
            if (!touches(e, q) || !fits(q, e)) continue;
            bi = blockFor(q);
            if (bi >= 0) { poly = q; far = add(b0, nn, off + depth); break; }
          }
        }
        if (poly === null) { s += w; continue; }
        prev = { s: s + w, f: add(b0, nn, off), k: far };
        const mid = areaCentroid(poly);
        lots.push({ poly, block: bi, edge: e.id, kind: "strip", frontM: w, at: a0, ...(sl.wealth !== undefined ? { wealth: sl.wealth } : {}), household: sl.household, rank: sl.rank });
        placed.push({ poly, c: mid });
        got++;
        s += w;
      }
    }
    if (got > 0) done.push(e.id);
  }
  infillTap.calls++;
  infillTap.lots.push(...lots);
  return { lots, edges: done, newBlocks };
}
