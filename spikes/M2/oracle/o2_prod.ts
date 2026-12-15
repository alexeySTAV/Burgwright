// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (spike M2/oracle O2b helper). Same product extraction as s1_adapter.ts, for any preset/seed:
// writes scratch/oracle-in/O2src-<preset>-<seed>.json. Usage: node spikes/M2/oracle/o2_prod.ts
import { writeFileSync } from "node:fs";
import { gen } from "../../../packages/layers/test/sweep.ts";
type V = [number, number];
const ROOT = new URL("../../../", import.meta.url).pathname, HALF = 450, CROP = 600;
// product street class -> B1 (cls for drawn width, osm class for the targets table)
const MAP: Record<string, { cls: string; osm: string }> = { highway: { cls: "main", osm: "secondary" }, street: { cls: "street", osm: "residential" }, lane: { cls: "lane", osm: "service" } };
const rnd2 = (p: number[]): V => [Math.round(p[0]! * 100) / 100, Math.round(p[1]! * 100) / 100];
const ring = (a: any): V[] => (a.outer ?? a).map((p: number[]) => rnd2(p));
const inb = (r: V[], h: number) => Math.min(...r.map((p) => p[0])) <= h && Math.max(...r.map((p) => p[0])) >= -h && Math.min(...r.map((p) => p[1])) <= h && Math.max(...r.map((p) => p[1])) >= -h;

function clipStreets(st: { osm: string | null; cls: string; pl: V[] }[]) {
  const out: typeof st = [];
  for (const s of st) {
    let run: V[] = [];
    for (const q of s.pl) {
      if (Math.abs(q[0]) <= HALF && Math.abs(q[1]) <= HALF) run.push(q);
      else { if (run.length > 1) out.push({ ...s, pl: run }); run = []; }
    }
    if (run.length > 1) out.push({ ...s, pl: run });
  }
  return out;
}

function product(preset: string, seed: string, name: string) {
  const m: any = gen(preset, seed);
  const lm = Object.values(m.landmarks) as any[];
  const mk = lm.find((l) => l.type === "market" && l.tags?.attractor === "market-main");
  const [cx, cy] = mk.at as V, sh = (p: number[]): V => rnd2([p[0]! - cx, p[1]! - cy]);
  const streets = (Object.values(m.streetEdges) as any[]).filter((e) => e.tags?.role !== "plaza").map((e) => ({ osm: MAP[e.class]!.osm, cls: MAP[e.class]!.cls, pl: (e.path as number[][]).map(sh) }));
  const reserved: any[] = [], landmarks: any[] = [];
  const add = (kind: string, a: any) => { const o = ring(a).map((p) => sh(p)); if (inb(o, HALF)) reserved.push({ kind, poly: o, holes: [] }); };
  for (const w of Object.values(m.water) as any[]) for (const a of w.area) { const o = a.outer.map(sh); if (inb(o, HALF)) reserved.push({ kind: "water", poly: o, holes: (a.holes ?? []).map((h: number[][]) => h.map(sh)) }); }
  for (const d of Object.values(m.districts) as any[]) if (d.use === "market") add("market", d.area);
  for (const l of Object.values(m.lots) as any[]) {
    if (l.use === "religious") add("yard", l.area); else if (l.use === "open") add("green", l.area); else if (l.use === "yard") add("yard", l.area);
  }
  for (const w of Object.values(m.walls) as any[]) { const o = (w.path as number[][]).map(sh); if (o.some((p) => Math.abs(p[0]!) < HALF && Math.abs(p[1]!) < HALF)) reserved.push({ kind: "castle", line: o, w: 3.5 }); }
  for (const l of lm) {
    if (!l.footprint) continue;
    const o = ring(l.footprint).map((p) => sh(p)); if (!inb(o, CROP / 2 + 30)) continue;
    if (l.type === "castle") reserved.push({ kind: "castle", poly: o, holes: [] });
    else landmarks.push({ kind: l.type, p: o });
  }
  return { streets: clipStreets(streets as any), buildings: [], reserved, landmarks, market: [0, 0], name, _centre: [cx, cy] };
}


for (const [p, sd] of [["town", "s0"], ["town", "s1"], ["town", "s2"], ["walled-town", "s0"], ["river-town", "s0"]] as const) {
  const o = product(p, sd, `O2src-${p}-${sd}`); writeFileSync(`${ROOT}scratch/oracle-in/${o.name}.json`, JSON.stringify(o)); console.log(o.name, o.streets.length, o.reserved.length, o.landmarks.length);
}
