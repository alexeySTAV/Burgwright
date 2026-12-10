// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:land-value
//
// The land-value field (M2 §6.5.8, Amendment 24): commercial value C (probabilistic OR of the commercial
// terms) and residential amenity A (clamped sum), the street factor and the wealth hump. Pure and
// deterministic: sources are evaluated in (type, id) order, powers come from math/det.ts.
import type { Polygon, Polyline, Vec } from "@burgwright/core/geom";
import { distPointSegment, pointInPolygon, polygonEdges } from "@burgwright/core/geom";
import type { StreetEdge, Terrain, WaterBody } from "@burgwright/core";
import { hypot, pow } from "@burgwright/core/math";
import { heightAt } from "../../water/terrain.ts";
import { attractorSpec, type Falloff } from "./registry.ts";
import {
  LV_DEFAULT_YEAR, LV_DROP0, LV_DROP1, LV_DROP_YEAR0, LV_DROP_YEAR1, LV_FLOOD_A, LV_FLOOD_H_M, LV_FLOOD_R_M,
  LV_PERIPHERY_A, LV_PERIPHERY_M, LV_RING_V, LV_S_LANE, LV_S_MAIN, LV_S_PATH, LV_S_QUAY, LV_S_STREET, LV_W0, LV_WA, LV_WC,
} from "./constants.ts";

export interface AttractorSource {
  type: string;
  /** Entity id; sources are evaluated in (type, id) order. */
  id?: string;
  at?: Vec;
  line?: Polyline;
  area?: Polygon;
  weight?: number;
  goods?: string;
}

export interface FieldContext {
  sources: AttractorSource[];
  /** The town outline (§8.1). Empty: every point counts as outside it. */
  outline: Polygon[];
  /** Overrides the polygon outline: distance inside the outline in m (negative outside). */
  outlineDepth?: (p: Vec) => number;
  terrain?: Terrain;
  rivers: WaterBody[];
  year: number;
  /** Stub: the wind source (resolved by M3b). Supplying one fails loudly. */
  wind?: unknown;
}

export interface LandValueField {
  at(p: Vec): { C: number; A: number };
  frontage(p: Vec, edge: StreetEdge): { C: number; A: number; V: number; W: number };
}

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

export function falloff(f: Falloff, d: number): number {
  switch (f.kind) {
    case "power": return pow(1 + d / f.d0, -f.k);
    case "half": return pow(2, -d / f.halfM);
    case "band": return d <= f.fullM ? 1 : d >= f.zeroM ? 0 : (f.zeroM - d) / (f.zeroM - f.fullM);
  }
}

function distPolyline(p: Vec, pl: readonly Vec[]): number {
  if (pl.length === 1) return hypot(p[0] - pl[0]![0], p[1] - pl[0]![1]);
  let best = Infinity;
  for (let i = 1; i < pl.length; i++) best = Math.min(best, distPointSegment(p, pl[i - 1]!, pl[i]!));
  return best;
}

function distPolygonEdge(p: Vec, poly: Polygon): number {
  let best = Infinity;
  for (const r of [poly.outer, ...(poly.holes ?? [])]) for (let i = 0; i < r.length; i++) best = Math.min(best, distPointSegment(p, r[i]!, r[(i + 1) % r.length]!));
  return best;
}

function sourceDist(p: Vec, s: AttractorSource): number {
  let d = Infinity;
  if (s.at !== undefined) d = Math.min(d, hypot(p[0] - s.at[0], p[1] - s.at[1]));
  if (s.line !== undefined && s.line.length > 0) d = Math.min(d, distPolyline(p, s.line));
  if (s.area !== undefined) d = Math.min(d, pointInPolygon(p, s.area) ? 0 : distPolygonEdge(p, s.area));
  return d;
}

/** Nearest point of a river (centreline, else area edges) to p. */
function nearestRiverPoint(p: Vec, r: WaterBody): { d: number; q: Vec } | null {
  let best: { d: number; q: Vec } | null = null;
  const tryseg = (a: Vec, b: Vec): void => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2, 0, 1);
    const q: Vec = [a[0] + t * dx, a[1] + t * dy];
    const d = hypot(p[0] - q[0], p[1] - q[1]);
    if (best === null || d < best.d) best = { d, q };
  };
  if (r.centreline !== undefined && r.centreline.length >= 2) for (let i = 1; i < r.centreline.length; i++) tryseg(r.centreline[i - 1]!, r.centreline[i]!);
  else for (const poly of r.area) for (const [a, b] of polygonEdges(poly)) tryseg(a, b);
  return best;
}

export function streetFactor(edge: StreetEdge): number {
  const role = edge.tags?.role;
  if (role === "main" || role === "spine" || role === "plaza" || edge.tags?.plaza === "1") return LV_S_MAIN;
  switch (edge.class) {
    case "quay": return LV_S_QUAY;
    case "lane": return LV_S_LANE;
    case "path": return LV_S_PATH;
    default: return LV_S_STREET; // street, avenue, boulevard, highway
  }
}

/** The wealth hump h(V) (§6.5.8): V up to LV_RING_V, then falling to LV_RING_V × (1 − drop) at V = 1. */
export function hump(V: number, year: number): number {
  if (V <= LV_RING_V) return V;
  const t = clamp((year - LV_DROP_YEAR0) / (LV_DROP_YEAR1 - LV_DROP_YEAR0), 0, 1);
  const drop = LV_DROP0 + (LV_DROP1 - LV_DROP0) * t;
  const h1 = LV_RING_V * (1 - drop);
  return LV_RING_V + ((Math.min(V, 1) - LV_RING_V) / (1 - LV_RING_V)) * (h1 - LV_RING_V);
}

export function buildLandValueField(ctx: FieldContext): LandValueField {
  if (ctx.wind !== undefined) throw new Error("landvalue: stub `landvalue-wind` called (the wind term is resolved by M3b, coal smoke); M2 never supplies a wind source");
  const year = Number.isFinite(ctx.year) ? ctx.year : LV_DEFAULT_YEAR;
  const active: { s: AttractorSource; spec: NonNullable<ReturnType<typeof attractorSpec>> }[] = [];
  for (const s of ctx.sources) {
    const spec = attractorSpec(s.type);
    if (spec === undefined) throw new Error(`landvalue: unregistered attractor type "${s.type}"`);
    if (spec.minYear !== undefined && year < spec.minYear) continue;
    active.push({ s, spec });
  }
  active.sort((a, b) => (a.s.type < b.s.type ? -1 : a.s.type > b.s.type ? 1 : (a.s.id ?? "") < (b.s.id ?? "") ? -1 : (a.s.id ?? "") > (b.s.id ?? "") ? 1 : 0));
  const rivers = [...ctx.rivers].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const depthIn = (p: Vec): number => {
    if (ctx.outlineDepth !== undefined) return ctx.outlineDepth(p);
    let best = -1;
    for (const poly of ctx.outline) if (pointInPolygon(p, poly)) best = Math.max(best, distPolygonEdge(p, poly));
    return best;
  };
  const floodplain = (p: Vec): number => {
    if (ctx.terrain === undefined) return 0;
    let hit = false;
    for (const r of rivers) {
      const n = nearestRiverPoint(p, r);
      if (n === null || n.d > LV_FLOOD_R_M) continue;
      if (heightAt(ctx.terrain, p) - heightAt(ctx.terrain, n.q) < LV_FLOOD_H_M) hit = true;
    }
    return hit ? LV_FLOOD_A : 0;
  };

  const at = (p: Vec): { C: number; A: number } => {
    let keep = 1, A = 0;
    for (const { s, spec } of active) {
      const d = sourceDist(p, s);
      const w = s.weight ?? 1;
      if (spec.c !== undefined) keep *= 1 - clamp(spec.c.w * w * falloff(spec.c.falloff, d), 0, 1);
      if (spec.a !== undefined && (spec.onlyIfGoods === undefined || (s.goods !== undefined && spec.onlyIfGoods.includes(s.goods)))) {
        A += spec.a.w * w * falloff(spec.a.falloff, d);
      }
    }
    const din = depthIn(p);
    A += LV_PERIPHERY_A * (1 - Math.min(1, Math.max(0, din) / LV_PERIPHERY_M));
    A += floodplain(p);
    return { C: 1 - keep, A: clamp(A, -1, 1) };
  };

  return {
    at,
    frontage(p, edge) {
      const { C, A } = at(p);
      const V = C * streetFactor(edge);
      const W = clamp(LV_W0 + LV_WA * A + LV_WC * hump(V, year), 0, 1);
      return { C, A, V, W };
    },
  };
}
