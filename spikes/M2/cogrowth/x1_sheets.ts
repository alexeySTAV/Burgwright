// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (spike M2/cogrowth X1). Product Settlement -> lineup window (same extraction as oracle/s1_adapter.ts).
// Usage: node spikes/M2/cogrowth/x1_sheets.ts size <preset> <seed> <P> <id>   -> scratch/X1-in/<id>.json + .out.json (product burgage, era.to 1930)
//        node spikes/M2/cogrowth/x1_sheets.ts win  <preset> <seed> <id>        -> scratch/oracle-in/<id>.json (for oracle/b1.ts)
import { writeFileSync } from "node:fs";
import { streamFor } from "@burgwright/core";
import { gen } from "../../../packages/layers/test/sweep.ts";
import { burgage } from "../../../packages/layers/src/shared/burgage/index.ts";
import type { StreetInput } from "../../../packages/layers/src/shared/burgage/index.ts";
type V = [number, number];
const ROOT = new URL("../../../", import.meta.url).pathname, HALF = 450, CROP = 600;
const MAP: Record<string, { cls: string; osm: string }> = { highway: { cls: "main", osm: "secondary" }, street: { cls: "street", osm: "residential" }, lane: { cls: "lane", osm: "service" } };
const rd = (p: number[]): V => [Math.round(p[0]! * 100) / 100, Math.round(p[1]! * 100) / 100];
const ring = (a: any): V[] => (a.outer ?? a).map((p: number[]) => rd(p));
const inb = (r: V[], h: number) => Math.min(...r.map((p) => p[0])) <= h && Math.max(...r.map((p) => p[0])) >= -h && Math.min(...r.map((p) => p[1])) <= h && Math.max(...r.map((p) => p[1])) >= -h;
function clip(st: any[]) {
  const out: any[] = [];
  for (const s of st) { let run: V[] = []; for (const q of s.pl) { if (Math.abs(q[0]) <= HALF && Math.abs(q[1]) <= HALF) run.push(q); else { if (run.length > 1) out.push({ ...s, pl: run }); run = []; } } if (run.length > 1) out.push({ ...s, pl: run }); }
  return out;
}
const [mode, preset, seed, a4, a5] = process.argv.slice(2);
const P = mode === "size" ? Number(a4) : 0, id = mode === "size" ? a5! : a4!;
const m: any = mode === "size" ? gen(preset!, seed!, { town: { population: P } }) : gen(preset!, seed!);
const lm = Object.values(m.landmarks) as any[];
const mk = lm.find((l) => l.type === "market" && l.tags?.attractor === "market-main");
const [cx, cy] = mk.at as V, sh = (p: number[]): V => rd([p[0]! - cx, p[1]! - cy]);
const edgesAll = (Object.values(m.streetEdges) as any[]).sort((a, b) => (a.id < b.id ? -1 : 1));
// market as a widening: plaza ring edges are not drawn (the market polygon is drawn as street area by lineup.py)
const streets = clip(edgesAll.filter((e) => e.tags?.role !== "plaza").map((e) => ({ osm: MAP[e.class]!.osm, cls: MAP[e.class]!.cls, pl: (e.path as number[][]).map(sh) })));
const reserved: any[] = [], landmarks: any[] = [];
const add = (kind: string, a: any) => { const o = ring(a).map(sh); if (inb(o, HALF)) reserved.push({ kind, poly: o, holes: [] }); };
for (const w of Object.values(m.water) as any[]) for (const a of w.area) { const o = a.outer.map(sh); if (inb(o, HALF)) reserved.push({ kind: "water", poly: o, holes: (a.holes ?? []).map((h: number[][]) => h.map(sh)) }); }
for (const d of Object.values(m.districts) as any[]) if (d.use === "market") add("market", d.area);
for (const l of Object.values(m.lots) as any[]) { if (l.use === "religious") add("yard", l.area); else if (l.use === "open") add("green", l.area); else if (l.use === "yard") add("yard", l.area); }
for (const w of Object.values(m.walls) as any[]) { const o = (w.path as number[][]).map(sh); if (o.some((p) => Math.abs(p[0]!) < HALF && Math.abs(p[1]!) < HALF)) reserved.push({ kind: "castle", line: o, w: 3.5 }); }
for (const l of lm) {
  if (!l.footprint) continue;
  const o = ring(l.footprint).map(sh); if (!inb(o, CROP / 2 + 30)) continue;
  if (l.type === "castle") reserved.push({ kind: "castle", poly: o, holes: [] }); else landmarks.push({ kind: l.type, p: o });
}
const W = { streets, buildings: [], reserved, landmarks, market: [0, 0], name: id };
if (mode === "win") { writeFileSync(`${ROOT}scratch/oracle-in/${id}.json`, JSON.stringify(W)); console.log(id, streets.length, "street runs"); process.exit(0); }
// size: product burgage on the whole town, era.to 1930 (as oracle/era_sheet.ts)
const CLS = { highway: "main", street: "street", lane: "lane" } as const;
const edges = edgesAll.map((e) => ({ id: e.id, cls: e.tags?.role === "plaza" ? ("market" as const) : e.class in CLS ? CLS[e.class as keyof typeof CLS] : ("path" as const), path: (e.path as number[][]).map(sh) }));
const rsv = reserved.map((r: any) => r.poly ? { kind: r.kind, poly: { outer: r.poly, holes: r.holes ?? [] } } : { kind: r.kind, line: r.line, width: r.w });
const input: StreetInput = { edges, market: [0, 0], reserved: rsv, landmarks: landmarks.map((l: any) => ({ kind: l.kind, footprint: l.p })), era: { from: 1100, to: 1930 } } as any;
const res = burgage(input, (...path) => streamFor(seed!, "town", "burgage", ...path));
const blds = res.buildings.map((b) => b.footprint.map(rd));
writeFileSync(`${ROOT}scratch/X1-in/${id}.json`, JSON.stringify({ ...W, P, preset, seed }));
writeFileSync(`${ROOT}scratch/X1-in/${id}.out.json`, JSON.stringify({ buildings: blds }));
console.log(id, "P", P, "street runs", streets.length, "buildings", blds.length);
