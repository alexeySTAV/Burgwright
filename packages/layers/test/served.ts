// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Helper for the served-streets assertions inside the town, city and wards sweeps (M2 §13, amendment 7).
import assert from "node:assert/strict";
import type { Settlement } from "@burgwright/core";
import { distPolylineRing } from "@burgwright/core/geom";

const BRIDGE_REACH = 120;
const d = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);

function centroid(poly: readonly (readonly number[])[]): readonly number[] {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!, q = poly[(i + 1) % poly.length]!;
    const c = p[0]! * q[1]! - q[0]! * p[1]!;
    a += c; cx += (p[0]! + q[0]!) * c; cy += (p[1]! + q[1]!) * c;
  }
  return a === 0 ? poly[0]! : [cx / (3 * a), cy / (3 * a)];
}

/** Edges and bridges checked, and the failing ones, for one settlement. */
export function served(m: Settlement): { edges: number; badEdges: string[]; bridges: number; badBridges: string[] } {
  // Bridges: same population as the generator, the lots of the town layer except yards (their centroids).
  const pts = Object.values(m.lots).filter((l) => l.use !== "yard").map((l) => centroid(l.area.outer));
  const near = (p: readonly number[], reach = BRIDGE_REACH): boolean => pts.some((q) => d(p, q) <= reach);
  // Streets: served by frontage, a lot with derived buildings or a landmark.
  const withLandmark = new Set(Object.values(m.landmarks).map((k) => k.lot));
  const builtLots = Object.values(m.lots).filter((l) => (l.buildings === "derived" && l.use !== "open" && l.use !== "yard" && l.density > 0) || withLandmark.has(l.id));
  // A lot serves the street it fronts and any street its outline touches (corner lots at a junction).
  const isFronted = (e: { id: string; path: readonly (readonly number[])[]; widthM: number }): boolean =>
    builtLots.some((l) => l.frontage === e.id || distPolylineRing(e.path as never, l.area.outer as never) <= e.widthM / 2 + 0.9);
  const out = { edges: 0, badEdges: [] as string[], bridges: 0, badBridges: [] as string[] };
  for (const e of Object.values(m.streetEdges)) {
    if (e.tags?.["role"] === "approach") continue;
    if (e.crossing !== undefined) {
      out.bridges++;
      if (!near(m.streetNodes[e.from]!.at) || !near(m.streetNodes[e.to]!.at)) out.badBridges.push(e.id);
      continue;
    }
    out.edges++;
    if (!isFronted(e)) out.badEdges.push(e.id);
  }
  return out;
}


export interface ServedTally { edges: number; bad: number; bridges: number }
export const newTally = (): ServedTally => ({ edges: 0, bad: 0, bridges: 0 });

/** Per-seed assertion: no non-approach bridge without houses at a bridgehead; unserved edges are summed (exceptions < 1% at the end, see assertTally). */
export function assertServed(m: Settlement, label: string, t: ServedTally): void {
  const r = served(m);
  t.edges += r.edges; t.bad += r.badEdges.length; t.bridges += r.bridges;
  assert.deepEqual(r.badBridges, [], `${label}: bridges without houses at a bridgehead`);
}

/** End-of-file assertion: the checks were exercised (edges and, over all seeds, bridges) and unserved edges are under 1%. */
export function assertTally(t: ServedTally, label: string, needBridges = true): void {
  assert.ok(t.edges > 0 && (!needBridges || t.bridges > 0), `${label}: served checks exercised ${t.edges} edges, ${t.bridges} bridges`);
  assert.ok(t.bad < 0.01 * t.edges, `${label}: ${t.bad} of ${t.edges} edges unserved (limit 1%)`);
}
