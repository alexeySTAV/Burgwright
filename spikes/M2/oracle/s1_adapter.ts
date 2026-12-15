// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (spike M2/oracle S1). Product Settlement (gen()) or a spike street graph -> B1's window input
// (scratch/oracle-in/S1-<name>.json: streets with OSM class, reserved land, landmarks, market). Usage: node spikes/M2/oracle/s1_adapter.ts
import { readFileSync, writeFileSync } from "node:fs";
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

// W2c / F3c have no landmarks or reserved land: copy the product town-s0 market, church and town hall (same frame, market at the origin).
function spikeGraph(name: string, tpl: any) {
  const W = JSON.parse(readFileSync(`${ROOT}scratch/oracle-in/${name}.json`, "utf8"));
  const streets = clipStreets(W.streets.map((s: any) => ({ osm: s.cls === "main" ? "secondary" : s.cls === "street" ? "residential" : "service", cls: s.cls, pl: s.pl })));
  const keep = (r: any) => r.kind === "market" || (r.kind === "yard" && tpl.landmarks.some((l: any) => l.kind === "church"));
  return { streets, buildings: [], reserved: tpl.reserved.filter((r: any) => r.kind === "market" || r.kind === "yard").slice(0, 2).filter(keep), landmarks: tpl.landmarks.filter((l: any) => l.kind === "church" || l.kind === "townhall"), market: [0, 0], name };
}

const panels: { id: string; source: string; note: string }[] = [];
const t0 = product("town", "s0", "S1-town"), t1 = product("walled-town", "s0", "S1-walled-town"), t2 = product("river-town", "s0", "S1-river-town");
const outs: any[] = [t0, t1, t2];
// W2c/F3c: the church lot's yard rings (the first two reserved items of town-s0 are the market district and the first yard/green); take the market + the church yard
const churchYard = t0.reserved.find((r: any) => r.kind === "yard" && t0.landmarks.some((l: any) => l.kind === "church" && Math.abs(l.p[0][0] - r.poly[0][0]) < 60 && Math.abs(l.p[0][1] - r.poly[0][1]) < 60));
const tpl = { reserved: [t0.reserved.find((r: any) => r.kind === "market"), churchYard].filter(Boolean), landmarks: t0.landmarks };
outs.push(spikeGraph("W2c", tpl), spikeGraph("F3c", tpl));
outs[3].name = "S1-W2c"; outs[4].name = "S1-F3c";
const src = ["product preset town s0", "product preset walled-town s0", "product preset river-town s0", "spike W2c town-s0 streets", "spike F3c town-s0 streets"];
outs.forEach((o, i) => { writeFileSync(`${ROOT}scratch/oracle-in/${o.name}.json`, JSON.stringify(o)); panels.push({ id: o.name, source: src[i]!, note: `${o.streets.length} street runs, ${o.reserved.length} reserved, ${o.landmarks.length} landmarks` }); });
writeFileSync(`${ROOT}scratch/S1-in/panels.json`, JSON.stringify(panels, null, 1));
console.log(panels.map((p) => `${p.id}: ${p.source}; ${p.note}`).join("\n"));
