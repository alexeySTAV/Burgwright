// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Map inspection (M2 Step 28a, dev only): a cropped debug render with diagnostic overlays plus a
// diagnostics table of one generated settlement. Reads only the model, so it works on any generator.
// Usage (from packages/layers):
//   node scripts/inspect.ts <preset> <seed> [--model file.burg.json] [--at x,y|market] [--r metres]
//        [--out file.png] [--layer town] [--json]
// The model is cached next to the PNG (<out>.burg.json, violations in <out>.violations.json); a second
// call on the same preset/seed does not regenerate. Without --out the files go to spikes/inspect/.
// Overlays: the 5 largest empty disks (INV-T1 measure, red), junctions of degree >= 5 (magenta) and with an
// angle under 60 degrees (orange), dead-end chains (blue), unserved street edges (purple), paths/tracks
// outside the town outline that end on nothing (cyan).
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRegistries, defaultRegistries, generate, parse, serialize } from "@burgwright/core";
import type { Settlement, ReadonlyModel } from "@burgwright/core";
import { dist, distPointSegment, pointInPolygon, polygonArea } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { registerLayers } from "@burgwright/layers";
import { measureHoleDisks } from "../src/invariants/holes.ts";
import { townOutlineMask } from "../src/shared/outline.ts";
import { frontageOf } from "../test/sweep.ts";
import { sizePlan } from "../src/size/model.ts";
import { LOT_DIMS } from "../src/tuning.ts";
import { debugSvg, writeAtomic } from "./debug-svg.ts";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k: string): string | undefined => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
const pos = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1]!.startsWith("--") && args[i - 1] !== "--json"));
const [preset, seed] = pos;
const modelArg = opt("model");
if ((preset === undefined || seed === undefined) && modelArg === undefined) {
  process.stderr.write("usage: node scripts/inspect.ts <preset> <seed> [--model file.burg.json] [--at x,y|market] [--r metres] [--out file.png] [--layer town] [--json]\n");
  process.exit(2);
}
const layerId = opt("layer") ?? "town";
const outPng = resolve(opt("out") ?? join(here, `../../../spikes/inspect/${preset ?? "model"}-${seed ?? "x"}.png`));
mkdirSync(dirname(outPng), { recursive: true });
const cacheFile = modelArg !== undefined ? resolve(modelArg) : outPng.replace(/\.png$/, "") + ".burg.json";
const violFile = cacheFile.replace(/\.burg\.json$/, "") + ".violations.json";

// ---- model: load or generate ------------------------------------------------------------------
let m: Settlement;
let violations: { invariant: string; message: string }[] | null = null;
if (existsSync(cacheFile)) {
  const p = parse(readFileSync(cacheFile, "utf8"));
  if (!p.ok) { process.stderr.write(`cannot parse ${cacheFile}: ${p.issues.map((i) => i.message).join("; ")}\n`); process.exit(1); }
  m = p.model;
  if (existsSync(violFile)) violations = JSON.parse(readFileSync(violFile, "utf8")) as { invariant: string; message: string }[];
} else {
  const reg = createRegistries();
  for (const [k, v] of defaultRegistries.strategies) reg.strategies.set(k, v);
  for (const [k, v] of defaultRegistries.invariants) reg.invariants.set(k, v);
  for (const [k, v] of defaultRegistries.operations) reg.operations.set(k, v);
  registerLayers(reg);
  const r = generate({ preset: preset!, seed: seed! }, { registries: reg });
  if (!r.ok) { process.stderr.write(`refused: ${r.refusals.map((x) => x.message).join("; ")}\n`); process.exit(1); }
  m = r.model;
  violations = r.violations.map((v) => ({ invariant: v.invariant, message: v.message }));
  writeAtomic(cacheFile, serialize(m));
  writeAtomic(violFile, JSON.stringify(violations));
}
const ro = m as unknown as ReadonlyModel;

// ---- graph ------------------------------------------------------------------------------------
const gone = (o: { demolishedBy?: string }): boolean => o.demolishedBy !== undefined;
const edges = Object.values(m.streetEdges).filter((e) => !gone(e) && e.layer === layerId).sort((a, b) => (a.id < b.id ? -1 : 1));
const lots = Object.values(m.lots).filter((l) => !gone(l));
const incident = new Map<string, typeof edges>();
for (const e of edges) for (const n of [e.from, e.to]) (incident.get(n) ?? incident.set(n, []).get(n)!).push(e);
const nodeAt = (id: string): Vec | undefined => m.streetNodes[id]?.at as Vec | undefined;
const len = (p: readonly Vec[]): number => { let s = 0; for (let i = 1; i < p.length; i++) s += dist(p[i - 1]!, p[i]!); return s; };
/** Direction (radians) leaving node `n` along edge `e`, from the point ~12 m along the path. */
function dirAway(e: (typeof edges)[number], n: string): number {
  const p = e.from === n ? e.path : [...e.path].reverse();
  const o = p[0]!;
  let q = p[p.length - 1]!, acc = 0;
  for (let i = 1; i < p.length; i++) { acc += dist(p[i - 1]!, p[i]!); if (acc >= 12) { q = p[i]!; break; } }
  return Math.atan2(q[1] - o[1], q[0] - o[0]);
}
const degHist: Record<number, number> = {};
const hiDeg: Vec[] = [], sharp: Vec[] = [];
let junctions = 0;
for (const [n, es] of [...incident].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
  const at = nodeAt(n);
  if (at === undefined) continue;
  degHist[es.length] = (degHist[es.length] ?? 0) + 1;
  if (es.length < 3) continue;
  junctions++;
  if (es.length >= 5) hiDeg.push(at);
  const ds = es.map((e) => dirAway(e, n)).sort((a, b) => a - b);
  let minA = Infinity;
  for (let i = 0; i < ds.length; i++) {
    let d = (i + 1 < ds.length ? ds[i + 1]! : ds[0]! + 2 * Math.PI) - ds[i]!;
    d = Math.abs(d);
    minA = Math.min(minA, d);
  }
  if (minA < Math.PI / 3) sharp.push(at);
}

// ---- town outline ------------------------------------------------------------------------------
const OUT_STEP = 8;
const outline = townOutlineMask(ro, layerId, OUT_STEP);
const insideOutline = (p: Vec): boolean => {
  if (outline === null) return false;
  const { g, mask } = outline;
  const i = Math.floor((p[0] - g.x0) / g.s), j = Math.floor((p[1] - g.y0) / g.s);
  return i >= 0 && j >= 0 && i < g.nx && j < g.ny && mask[j * g.nx + i] === 1;
};

// ---- lot proximity ------------------------------------------------------------------------------
const lotBoxes = lots.map((l) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of l.area.outer) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1] as const; });
function lotNear(p: Vec, r: number, pred: (l: (typeof lots)[number]) => boolean = () => true): boolean {
  for (let k = 0; k < lots.length; k++) {
    const b = lotBoxes[k]!;
    if (p[0] < b[0] - r || p[0] > b[2] + r || p[1] < b[1] - r || p[1] > b[3] + r) continue;
    if (!pred(lots[k]!)) continue;
    const ring = lots[k]!.area.outer;
    if (pointInPolygon(p, lots[k]!.area as Polygon)) return true;
    for (let i = 0; i < ring.length; i++) if (distPointSegment(p, ring[i]!, ring[(i + 1) % ring.length]!) <= r) return true;
  }
  return false;
}

// ---- chains: dead ends, unserved edges, tracks into nothing ---------------------------------------
const NONDEAD = new Set(["gate", "frameEdge", "landing", "bridgeHead"]);
const deadChains: (typeof edges)[] = [];
for (const [n, es] of [...incident].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
  if (es.length !== 1 || NONDEAD.has(m.streetNodes[n]?.type ?? "")) continue;
  const chain = [es[0]!];
  let cur = n, e = es[0]!;
  for (;;) {
    const next = e.from === cur ? e.to : e.from;
    const ne = incident.get(next)!;
    if (ne.length !== 2) break;
    e = ne[0] === e ? ne[1]! : ne[0]!;
    if (chain.includes(e)) break;
    chain.push(e);
    cur = next;
  }
  deadChains.push(chain);
}
const frontIds = new Set(lots.map((l) => l.frontage));
const unserved = edges.filter((e) => {
  if (e.crossing !== undefined || e.class === "highway") return false;
  if (frontIds.has(e.id)) return false;
  const mid = e.path[Math.floor(e.path.length / 2)]!;
  return !lotNear(mid, e.widthM / 2 + 2) && !e.path.some((p) => lotNear(p, e.widthM / 2 + 1.5));
});
const isTrack = (c: string): boolean => c === "path" || c === "track";
const nowhere: (typeof edges)[number][] = [];
for (const chain of deadChains) {
  if (!chain.every((e) => isTrack(e.class))) continue;
  const endNode = [chain[chain.length - 1]!.from, chain[chain.length - 1]!.to].find((n) => (incident.get(n)?.length ?? 0) === 1);
  const at = endNode === undefined ? undefined : nodeAt(endNode);
  if (at === undefined || insideOutline(at)) continue;
  if (lotNear(at, 30)) continue;
  nowhere.push(...chain);
}

// ---- table --------------------------------------------------------------------------------------
const holes = measureHoleDisks(ro, layerId, 5);
const nTarget = (() => {
  const layer = m.layers[m.layers.length - 1]!;
  const p = layer.params as { population?: number; shanty?: boolean };
  if (typeof p.population !== "number") return null;
  const form = preset === "hamlet" || preset === "village" || preset === "river-village" ? "village" : "town";
  try {
    const target = sizePlan(p.population, form, { shanty: p.shanty === true }).target;
    let actual = 0;
    if (form === "village") actual = lots.filter((l) => l.use === "residential" || l.use === "agricultural").length;
    else {
      const fr = { core: 0, suburb: 0, shanty: 0 };
      for (const l of lots) {
        if (l.use !== "residential") continue;
        const zone = l.tags?.["informal"] !== undefined ? "shanty" : m.districts[m.blocks[l.block]?.district ?? ""]?.use === "suburb" ? "suburb" : "core";
        fr[zone] += frontageOf(m, l);
      }
      const mean = (w: readonly number[]): number => (w[0]! + w[1]!) / 2;
      actual = Math.round(fr.core / mean(LOT_DIMS.core.width) + fr.suburb / mean(LOT_DIMS.suburb.width) + fr.shanty / mean(LOT_DIMS.shanty.width));
    }
    return { target, actual, pct: Math.round(((actual - target) / target) * 1000) / 10 };
  } catch { return null; }
})();
const kmByClass: Record<string, number> = {};
for (const e of edges) kmByClass[e.class] = (kmByClass[e.class] ?? 0) + len(e.path) / 1000;
let greenArea = 0;
for (const l of lots) {
  if (l.tags?.["garden"] !== "1" && l.use !== "open") continue;
  const ring = l.area.outer;
  const c: Vec = [ring.reduce((s, v) => s + v[0], 0) / ring.length, ring.reduce((s, v) => s + v[1], 0) / ring.length];
  if (insideOutline(c)) greenArea += polygonArea(l.area as Polygon);
}
const market = Object.values(m.landmarks).filter((l) => !gone(l) && l.type === "market").sort((a, b) => (a.id < b.id ? -1 : 1))[0];
let plaza = 0;
if (market !== undefined) {
  // The model has no plaza entity: the plaza is the ring of streets within PLAZA_R_M of the market point (an approximation).
  // A main "ends on the plaza" when exactly one end of a street-or-wider edge lies inside that radius.
  const PLAZA_R_M = 60;
  const near = (p: Vec): boolean => dist(p, market.at as Vec) <= PLAZA_R_M;
  for (const e of edges) if (["street", "avenue", "boulevard", "highway"].includes(e.class) && near(e.path[0]!) !== near(e.path[e.path.length - 1]!)) plaza++;
}
function distPolylineToRingMin(p: Vec, poly: Polygon): number {
  const r = poly.outer;
  let d = Infinity;
  for (let i = 0; i < r.length; i++) d = Math.min(d, distPointSegment(p, r[i]!, r[(i + 1) % r.length]!));
  return d;
}
const byInv: Record<string, number> = {};
for (const v of violations ?? []) byInv[v.invariant] = (byInv[v.invariant] ?? 0) + 1;
const r1 = (x: number): number => Math.round(x * 10) / 10;
const table = {
  preset: m.preset, seed: m.seed, layer: layerId,
  lots: nTarget === null ? null : { actual: nTarget.actual, target: nTarget.target, percent: nTarget.pct },
  market: market === undefined ? null : [Math.round(market.at[0]), Math.round(market.at[1])],
  outlineKm2: outline === null ? 0 : Math.round(outline.area / 1e4) / 100,
  holes: holes.map((h) => ({ r: r1(h.r), at: [Math.round(h.at[0]), Math.round(h.at[1])] })),
  junctionDegree: degHist,
  junctions,
  shareUnder60: junctions === 0 ? 0 : Math.round((sharp.length / junctions) * 1000) / 1000,
  degree5plus: hiDeg.length,
  kmByClass: Object.fromEntries(Object.entries(kmByClass).sort().map(([k, v]) => [k, Math.round(v * 100) / 100])),
  greenShareOfOutline: outline === null || outline.area <= 0 ? 0 : Math.round((greenArea / outline.area) * 1000) / 1000,
  mainsOnPlaza: plaza,
  deadEndChains: deadChains.length,
  unservedEdges: unserved.length,
  tracksIntoNothing: nowhere.length,
  violations: violations === null ? "unknown (no sidecar)" : byInv,
};

// ---- crop and overlays --------------------------------------------------------------------------
const atArg = opt("at");
let at: Vec | undefined;
if (atArg === "market") at = market?.at as Vec | undefined;
else if (atArg !== undefined) { const [x, y] = atArg.split(",").map(Number); if (Number.isFinite(x) && Number.isFinite(y)) at = [x!, y!]; }
const R = Number(opt("r") ?? 400);
const view = at === undefined ? undefined : { minX: at[0] - R, maxX: at[0] + R, minY: at[1] - R, maxY: at[1] + R };
const PX = 1000;
let svg = debugSvg(m, { title: `${m.preset} / ${m.seed}${at === undefined ? "" : ` at ${Math.round(at[0])},${Math.round(at[1])} r ${R}`}`, px: PX, buildings: false, ...(view !== undefined ? { view } : {}) });
const wView = view === undefined ? m.frame.maxX - m.frame.minX : 2 * R;
const k = wView / PX;
const f1 = (x: number): string => (Math.round(x * 10) / 10).toString();
const path = (pl: readonly Vec[]): string => pl.map((v, i) => `${i === 0 ? "M" : "L"}${f1(v[0])} ${f1(v[1])}`).join("");
const ov: string[] = [];
for (const h of holes) ov.push(`<circle cx="${f1(h.at[0])}" cy="${f1(h.at[1])}" r="${f1(h.r)}" fill="#ff0000" fill-opacity="0.12" stroke="#d00000" stroke-width="${f1(2 * k)}" stroke-dasharray="${f1(8 * k)} ${f1(4 * k)}"/>`);
for (const e of unserved) ov.push(`<path d="${path(e.path)}" fill="none" stroke="#8e24aa" stroke-width="${f1(Math.max(e.widthM, 3 * k))}" stroke-opacity="0.7"/>`);
for (const c of deadChains) for (const e of c) ov.push(`<path d="${path(e.path)}" fill="none" stroke="#1565c0" stroke-width="${f1(Math.max(e.widthM * 0.6, 2 * k))}" stroke-dasharray="${f1(6 * k)} ${f1(4 * k)}"/>`);
for (const e of nowhere) ov.push(`<path d="${path(e.path)}" fill="none" stroke="#00bcd4" stroke-width="${f1(Math.max(e.widthM, 3 * k))}"/>`);
for (const p of sharp) ov.push(`<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(6 * k)}" fill="none" stroke="#ff6d00" stroke-width="${f1(2 * k)}"/>`);
for (const p of hiDeg) ov.push(`<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(9 * k)}" fill="none" stroke="#d500f9" stroke-width="${f1(2.5 * k)}"/>`);
svg = svg.replace("</g></g>", `</g><g transform="scale(1,-1)">${ov.join("")}</g></g>`);
const svgFile = outPng.replace(/\.png$/, ".svg");
writeAtomic(svgFile, svg);
const rs = spawnSync("rsvg-convert", ["-o", outPng, svgFile], { encoding: "utf8" });
const pngOk = rs.status === 0;

if (args.includes("--json")) console.log(JSON.stringify({ ...table, png: pngOk ? outPng : null }, null, 1));
else {
  const L: string[] = [];
  L.push(`${table.preset} ${table.seed} (layer ${layerId}) — ${pngOk ? outPng : `PNG failed (${rs.error?.message ?? rs.stderr}); SVG at ${svgFile}`}`);
  L.push(`lots vs target   ${table.lots === null ? "n/a" : `${table.lots.actual} vs ${table.lots.target} (${table.lots.percent >= 0 ? "+" : ""}${table.lots.percent}%)`}`);
  L.push(`market           ${table.market === null ? "none" : table.market.join(",")}`);
  L.push(`outline          ${table.outlineKm2} km2, green share ${table.greenShareOfOutline}`);
  L.push(`holes (top 5)    ${table.holes.map((h) => `r ${h.r} @ ${h.at.join(",")}`).join(" | ") || "none"}`);
  L.push(`degree hist      ${Object.entries(degHist).map(([d, n]) => `${d}:${n}`).join(" ")}  (junctions ${junctions}, degree>=5: ${hiDeg.length})`);
  L.push(`under 60 deg     ${(table.shareUnder60 * 100).toFixed(1)}% of junctions (${sharp.length})`);
  L.push(`km by class      ${Object.entries(table.kmByClass).map(([c, v]) => `${c} ${v}`).join(", ")}`);
  L.push(`mains on plaza   ${plaza}`);
  L.push(`dead-end chains  ${deadChains.length}; unserved edges ${unserved.length}; tracks into nothing ${nowhere.length} edges`);
  L.push(`violations       ${typeof table.violations === "string" ? table.violations : Object.keys(byInv).length === 0 ? "none" : Object.entries(byInv).map(([i, n]) => `${i} x${n}`).join(", ")}`);
  console.log(L.join("\n"));
}
