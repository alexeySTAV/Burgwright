// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (idea: Karlsruhe / Mannheim-style baroque new towns; M3a §6.10)
//
// Baroque new town (Neustadt), geometry only: which gate road it attaches to, the line E grows from,
// the wall-enclosed area E must keep out of, and the palace with its fan of avenues. The strategy
// (strategy.ts) calls these and does the street, lot and landmark bookkeeping.
import type { Settlement } from "@burgwright/core";
import { pointInPolygon, polygonArea } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { grow } from "../geom2/buffer.ts";
import { closestOnPolyline } from "../geom2/util.ts";
import { slopeAt } from "../water/terrain.ts";
import { AREA_FRAME_MARGIN_M, AREA_SLOPE_MAX } from "./tuning.ts";

type Wall = Settlement["walls"][string];
type Edge = Settlement["streetEdges"][string];

const d2 = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
const unit = (a: Vec, b: Vec): Vec | null => { const l = d2(a, b); return l > 1e-9 ? [(b[0] - a[0]) / l, (b[1] - a[1]) / l] : null; };

/** Point-in-any with bounding boxes (outer rings only; holes of E are rare and handled by the caller). */
export class PolyTest {
  private readonly b: { poly: Polygon; minX: number; minY: number; maxX: number; maxY: number }[];
  constructor(polys: readonly Polygon[]) {
    this.b = polys.map((poly) => {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const [x, y] of poly.outer) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
      return { poly, minX, minY, maxX, maxY };
    });
  }
  has(p: Vec): boolean {
    for (const o of this.b) if (p[0] >= o.minX && p[0] <= o.maxX && p[1] >= o.minY && p[1] <= o.maxY && pointInPolygon(p, o.poly)) return true;
    return false;
  }
}

/** Where the Neustadt attaches: a gate (or a synthetic exit of O) and the outward direction of its road. */
export interface BaroqueSite {
  /** Gate id, or null for a synthetic site on an unwalled town. */
  gate: string | null;
  at: Vec;
  /** Unit outward direction of the gate road (also the grid axis). */
  dir: Vec;
}

const COMPASS: Vec[] = [[1, 0], [0.70711, 0.70711], [0, 1], [-0.70711, 0.70711], [-1, 0], [-0.70711, -0.70711], [0, -1], [0.70711, -0.70711]];

/** Polygons the Neustadt must stay out of: the town walls' interiors, grown by the wall clearance. */
export function wallEnclosed(walls: readonly Wall[], old: readonly Polygon[]): Polygon[] {
  const out: Polygon[] = [];
  for (const w of walls) if (w.closed && w.path.length >= 3) out.push(...grow([{ outer: w.path.map((p) => [p[0], p[1]] as Vec) }], 12));
  return out.length > 0 ? out : grow([...old], 12);
}

/**
 * §6.10: the sides ranked by flat dry land within 1.5 × R_core of the market (ties by gate id), each with
 * its gate road. Land is sampled on a 50 m grid and counted for the gate whose bearing from
 * the market is closest to the sample's.
 */
export function chooseSites(m: Settlement, o: {
  old: readonly Polygon[]; enclosed: readonly Polygon[]; market: Vec; walls: readonly Wall[]; edges: readonly Edge[];
}): BaroqueSite[] {
  const oldT = new PolyTest(o.old), encT = new PolyTest(o.enclosed);
  const wetT = new PolyTest(grow(Object.values(m.water).flatMap((w) => w.area), 3));
  const area = o.old.reduce((s, p) => s + polygonArea(p), 0);
  const R = Math.sqrt(Math.max(1, area) / Math.PI);
  const sites: BaroqueSite[] = [];
  const nodeAt = (id: string): Vec | undefined => m.streetNodes[id]?.at as Vec | undefined;
  const approach = o.edges.filter((e) => e.tags?.["role"] === "approach" && e.crossing === undefined);
  const wallIds = new Set(o.walls.map((w) => w.id));
  for (const g of Object.values(m.gates).filter((x) => x.demolishedBy === undefined && wallIds.has(x.wall)).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const at = g.at as Vec;
    const out = unit(o.market, at);
    if (out === null) continue;
    let dir = out;
    for (const e of approach) {
      const a = nodeAt(e.from), b = nodeAt(e.to);
      if (a === undefined || b === undefined) continue;
      let path = e.path as Vec[];
      if (d2(a, at) < 3) { /* forward */ } else if (d2(b, at) < 3) path = [...path].reverse(); else continue;
      let s = 0, p = path[path.length - 1]!;
      for (let i = 1; i < path.length; i++) { s += d2(path[i - 1]!, path[i]!); if (s >= 80) { p = path[i]!; break; } }
      const u = unit(path[0]!, p);
      if (u !== null && u[0] * out[0] + u[1] * out[1] > 0.3) dir = u;
      break;
    }
    sites.push({ gate: g.id, at, dir });
  }
  if (sites.length === 0) {
    for (const dir of COMPASS) {
      let p: Vec = o.market, n = 0;
      while (oldT.has(p) && n++ < 600) p = [p[0] + dir[0] * 10, p[1] + dir[1] * 10];
      sites.push({ gate: null, at: p, dir });
    }
  }
  const f = m.frame, mg = AREA_FRAME_MARGIN_M;
  const score = sites.map(() => 0);
  const dirs = sites.map((s) => unit(o.market, s.at) ?? s.dir);
  const reach = 1.5 * R;
  for (let x = o.market[0] - reach; x <= o.market[0] + reach; x += 50) for (let y = o.market[1] - reach; y <= o.market[1] + reach; y += 50) {
    if (x < f.minX + mg || x > f.maxX - mg || y < f.minY + mg || y > f.maxY - mg) continue;
    const p: Vec = [x, y];
    const r = d2(p, o.market);
    if (r > reach || r < 1 || oldT.has(p) || encT.has(p) || wetT.has(p)) continue;
    if (m.terrain !== null && slopeAt(m.terrain, p) > AREA_SLOPE_MAX) continue;
    let best = -1, bd = -Infinity;
    for (let i = 0; i < sites.length; i++) {
      const dot = ((x - o.market[0]) * dirs[i]![0] + (y - o.market[1]) * dirs[i]![1]) / r;
      if (dot > bd + 1e-12) { bd = dot; best = i; }
    }
    score[best]!++;
  }
  // Best side first (ties: gate order); the strategy falls through the list when a side has no room.
  return sites.map((st, i) => ({ st, i })).sort((x, y) => score[y.i]! - score[x.i]! || x.i - y.i).map((x) => x.st);
}

/** The line E grows from (§6.10: the gate road replaces the ring): a straight axis out of the gate. */
export function axisLine(site: BaroqueSite, targetAreaM2: number): Vec[] {
  const L = 0.5 * Math.sqrt(targetAreaM2);
  return [site.at, [site.at[0] + site.dir[0] * L, site.at[1] + site.dir[1] * L]];
}

export interface Fan {
  palace: Polygon;
  /** Fan centre (forecourt). */
  apex: Vec;
  /** Middle of the palace's front edge. */
  front: Vec;
  /** Straight rays from the apex, 3 or 5. */
  rays: Vec[][];
}

export const PALACE_W_M = 180;
export const PALACE_D_M = 120;
export const FORECOURT_M = 30;
/** Half-angle sin/cos pairs of the fan (rays at ±S/2 and, for five, ±S/4). */
const FAN_SPREADS: { half: [number, number]; quarter: [number, number] }[] = [
  { half: [0.70711, 0.70711], quarter: [0.38268, 0.92388] }, // 90°
  { half: [0.86603, 0.5], quarter: [0.5, 0.86603] }, // 120°
  { half: [0.5, 0.86603], quarter: [0.25882, 0.96593] }, // 60°
];
const RAY_MIN_M = 100, RAY_MAX_M = 700, ROAD_CLEAR_M = 30, PALACE_ROAD_CLEAR_M = 45;

/**
 * §6.10 fan: a palace lot (180 × 120 m = 2.16 ha) at the far end of the Neustadt beside the gate road,
 * a forecourt 30 m in front of it and 5 (else 3) avenues radiating from the forecourt back toward the gate
 * over 90° (else 120°, 60°). The farthest feasible position along the axis wins; rays stop 30 m short of
 * existing avenues and at the edge of E.
 */
export function planFan(o: { site: BaroqueSite; inE: (p: Vec) => boolean; extent: number; roads: readonly (readonly Vec[])[]; palaceOk?: (palace: Polygon) => boolean }): Fan | null {
  const u = o.site.dir, v: Vec = [-u[1], u[0]];
  const roadD = (p: Vec): number => { let d = Infinity; for (const r of o.roads) d = Math.min(d, closestOnPolyline(p, r as Vec[]).d); return d; };
  const at = (t: number, lat: number): Vec => [o.site.at[0] + u[0] * t + v[0] * lat, o.site.at[1] + u[1] * t + v[1] * lat];
  // Scaled to E: the full palace first, then the smallest allowed (1.5 ha), with shorter rays and a nearer site.
  const levels = [
    { pw: PALACE_W_M, pd: PALACE_D_M, rayMin: RAY_MIN_M, tMin: 300 },
    { pw: 160, pd: 104, rayMin: 70, tMin: 200 },
    { pw: 160, pd: 104, rayMin: 45, tMin: 100 },
  ];
  for (const lv of levels) {
    const f = tryFan(lv.pw, lv.pd, lv.rayMin, lv.tMin);
    if (f !== null) return f;
  }
  return null;
  function tryFan(pw: number, pd: number, rayMin: number, tMin: number): Fan | null {
  for (let t = Math.floor((o.extent - pd - FORECOURT_M - 20) / 20) * 20; t >= tMin; t -= 20) {
    for (const lat of [pw * 0.75, -pw * 0.75, pw, -pw, pw * 1.3, -pw * 1.3]) {
      const apex = at(t, lat);
      const c: Vec = [apex[0] + u[0] * (FORECOURT_M + pd / 2), apex[1] + u[1] * (FORECOURT_M + pd / 2)];
      const corner = (a: number, b: number): Vec => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b];
      const hw = pw / 2, hd = pd / 2, g = 8;
      const probes: Vec[] = [];
      for (const a of [-hd - g, 0, hd + g]) for (const b of [-hw - g, 0, hw + g]) probes.push(corner(a, b));
      probes.push(apex);
      if (!probes.every((p) => o.inE(p)) || probes.some((p) => roadD(p) < PALACE_ROAD_CLEAR_M)) continue;
      const palace: Polygon = { outer: [corner(-hd, -hw), corner(hd, -hw), corner(hd, hw), corner(-hd, hw)] };
      // E may reach into a kept lower block (cut out of the planned blocks later): the palace block may not (INV-L2, Step 21a).
      if (o.palaceOk !== undefined && !o.palaceOk(palace)) continue;
      for (const sp of FAN_SPREADS) for (const n of [5, 3]) {
        const angles: [number, number][] = n === 5 ? [[-sp.half[0], sp.half[1]], [-sp.quarter[0], sp.quarter[1]], [0, 1], [sp.quarter[0], sp.quarter[1]], [sp.half[0], sp.half[1]]] : [[-sp.half[0], sp.half[1]], [0, 1], [sp.half[0], sp.half[1]]];
        const rays: Vec[][] = [];
        for (const [s, cc] of angles) {
          // −u rotated by the angle: cos·(−u) + sin·v
          const r: Vec = [-u[0] * cc + v[0] * s, -u[1] * cc + v[1] * s];
          let len = 0;
          for (let l = 5; l <= RAY_MAX_M; l += 5) {
            const p: Vec = [apex[0] + r[0] * l, apex[1] + r[1] * l];
            // The avenue's corridor (26 m) must stay in E (E has holes round landmark lots).
            if (!o.inE(p) || !o.inE([p[0] - r[1] * 14, p[1] + r[0] * 14]) || !o.inE([p[0] + r[1] * 14, p[1] - r[0] * 14]) || roadD(p) < ROAD_CLEAR_M) break;
            len = l;
          }
          if (len < rayMin) break;
          rays.push([apex, [apex[0] + r[0] * len, apex[1] + r[1] * len]]);
        }
        if (rays.length !== n) continue;
        return { palace, apex, front: [apex[0] + u[0] * FORECOURT_M, apex[1] + u[1] * FORECOURT_M], rays };
      }
    }
  }
  return null;
  }
}
