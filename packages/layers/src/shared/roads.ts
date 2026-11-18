// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Caller-given approach roads (M2 FR-85, §6.3, amendment 1): { dir, class?, name? }[] fixes the
// entries — where a ray from the frame centre in direction dir meets the frame edge, jittered by ≤ 2%
// of the side, moved along the edge to the nearest land within 15% of the side if it falls in water —
// and the class and name of each road's approach edges.
import type { Json, Rng } from "@burgwright/core";
import { lineRectParams } from "@burgwright/core/geom";
import type { Vec } from "@burgwright/core/geom";
import { add, dirOf } from "../geom2/util.ts";
import type { Site } from "./site.ts";

export interface RoadSpec {
  dir: number;
  class: "highway" | "road" | "track";
  name?: string;
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const angleDiffPi = (a: number, b: number): number => {
  const d = Math.abs(((a - b) % 2) + 2) % 2;
  return Math.min(d, 2 - d);
};

/** Validates the `roads` param: ≤ 8 roads, finite dir, ≥ 10° apart, class enum, name ≤ 120. */
export function parseRoads(raw: Json | undefined): { ok: true; roads: RoadSpec[] | null } | { ok: false; errors: { path: string; message: string }[] } {
  if (raw === undefined || raw === null) return { ok: true, roads: null };
  const errors: { path: string; message: string }[] = [];
  if (!Array.isArray(raw)) return { ok: false, errors: [{ path: "roads", message: "must be an array" }] };
  if (raw.length > 8) return { ok: false, errors: [{ path: "roads", message: "at most 8 roads" }] };
  const out: RoadSpec[] = [];
  raw.forEach((r, i) => {
    const p = `roads[${i}]`;
    if (!isObj(r)) return void errors.push({ path: p, message: "must be an object" });
    for (const k of Object.keys(r).sort()) if (!["dir", "class", "name"].includes(k)) errors.push({ path: `${p}.${k.slice(0, 40)}`, message: "unknown key" });
    const dir = r["dir"];
    if (typeof dir !== "number" || !Number.isFinite(dir)) errors.push({ path: `${p}.dir`, message: "must be a finite number (0 east, 0.5 north, 1 west, 1.5 south)" });
    const cls = r["class"] ?? "highway";
    if (cls !== "highway" && cls !== "road" && cls !== "track") errors.push({ path: `${p}.class`, message: 'must be "highway", "road" or "track"' });
    const name = r["name"];
    if (name !== undefined && (typeof name !== "string" || name.length < 1 || name.length > 120)) errors.push({ path: `${p}.name`, message: "must be 1..120 characters" });
    if (typeof dir === "number" && Number.isFinite(dir)) {
      const d = ((dir % 2) + 2) % 2;
      out.forEach((o, j) => {
        if (angleDiffPi(o.dir, d) < 10 / 180) errors.push({ path: `${p}.dir`, message: `within 10° of roads[${j}]` });
      });
      out.push({ dir: d, class: cls as RoadSpec["class"], ...(typeof name === "string" ? { name } : {}) });
    }
  });
  return errors.length > 0 ? { ok: false, errors } : { ok: true, roads: out };
}

/** Entry points for given roads, or the name of the first road with no land within 15% of the side. */
export function givenEntries(site: Site, roads: readonly RoadSpec[], rng: Rng): { ok: true; entries: Vec[] } | { ok: false; road: string } {
  const f = site.frame;
  const out: Vec[] = [];
  for (const [i, r] of roads.entries()) {
    const d = dirOf(r.dir * Math.PI);
    const t = lineRectParams(site.centre, d, f)!;
    const hit = add(site.centre, d, t[1]);
    const e = 1e-6;
    const onX = Math.abs(hit[0] - f.minX) < e || Math.abs(hit[0] - f.maxX) < e;
    // Slide along the edge: jitter ≤ 2% of the side, then search the nearest land within 15%.
    const along = (k: number): Vec => (onX
      ? [Math.abs(hit[0] - f.minX) < e ? f.minX : f.maxX, Math.min(f.maxY - 20, Math.max(f.minY + 20, hit[1] + k))]
      : [Math.min(f.maxX - 20, Math.max(f.minX + 20, hit[0] + k)), Math.abs(hit[1] - f.minY) < e ? f.minY : f.maxY]);
    const j = rng.float(-0.02, 0.02) * site.side;
    let found: Vec | null = null;
    for (let s = 0; s <= 0.15 * site.side && found === null; s += 5) {
      for (const k of s === 0 ? [j] : [j + s, j - s]) {
        const p = along(k);
        if (site.waterDist(p, 40) >= 40) { found = p; break; }
      }
    }
    if (found === null) return { ok: false, road: r.name ?? `roads[${i}]` };
    out.push(found);
  }
  return { ok: true, entries: out };
}

/** Applies given roads' class and name to their routes' approach edges (route index = road index). */
export function applyRoads(g: import("./graph.ts").StreetGraph, roads: readonly RoadSpec[], inside: (p: Vec) => boolean, routeOf: (routeIdx: number) => number = (r) => r): void {
  for (const e of g.live()) {
    if (e.route === undefined || (e.role !== "approach" && e.role !== "main" && e.role !== "crossing")) continue;
    const ri = routeOf(e.route);
    if (ri < 0 || ri >= roads.length) continue;
    const r = roads[ri]!;
    if (r.name !== undefined) e.name = r.name;
    if (r.class === "road") e.cls = "street";
    else if (r.class === "track") e.cls = inside(e.path[Math.floor(e.path.length / 2)]!) ? "lane" : "path";
    e.width = WIDTH[e.cls]!;
  }
}
const WIDTH: Record<string, number> = { path: 2.5, lane: 4, street: 6, avenue: 10, boulevard: 16, highway: 7, quay: 8 };
