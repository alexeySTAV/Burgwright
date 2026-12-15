// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — docs/research/generation-approach.md §4.2 (frontage-first growth loop; Conzen burgage series). Spike M2/frontage-first F3c.
// G-AP1: copy of f3c-export.ts (itself F3c) + curved multi-route armature, fossil arc, side-street marching off in crossAt.
// Throwaway code, written fresh. Usage: node spikes/M2/frontage-first/f3.ts <preset> <seed> [outdir]
// F2's market unit rebuilt as faces + a growth loop (ribbons, back-lane promotion, cross lanes, precinct) to the lot target.
import { createRegistries, generate } from "@burgwright/core";
import type { LayerContext, LayerOutput, StreetEdge, StreetNode, Rng } from "@burgwright/core";
import { registerLayers } from "@burgwright/layers";
import { registerBuiltins } from "../../../packages/core/src/builtin.ts";
import { writeFileSync } from "node:fs";
import { debugSvg } from "../../../packages/layers/scripts/debug-svg.ts";
import { makeSite } from "../../../packages/layers/src/shared/site.ts";
import { chooseEntries, defaultApproaches, routeApproaches } from "../../../packages/layers/src/shared/approach.ts";
import { StreetGraph } from "../../../packages/layers/src/shared/graph.ts";
import { Obstacles } from "../../../packages/layers/src/shared/obstacles.ts";
import { chooseMarket } from "../../../packages/layers/src/strategies/organic-streets.ts";
import { routePolylines } from "../../../packages/layers/src/shared/landfirst/wire.ts";
import { sizePlan } from "../../../packages/layers/src/size/model.ts";
import { LF_WIDTH, SERIES_FRACTIONS, SERIES_W_M, PLOT_W_CLAMP_M } from "../../../packages/layers/src/tuning.ts";

import { difference } from "../../../packages/layers/src/geom2/boolean.ts";
import type { Vec } from "@burgwright/core/geom";
// ---------------------------------------------------------------- geometry ---------------------------------------
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
const mul = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k];
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1];
const cross = (a: Vec, b: Vec): number => a[0] * b[1] - a[1] * b[0];
const len = (a: Vec): number => Math.hypot(a[0], a[1]);
const dist = (a: Vec, b: Vec): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const nrm = (a: Vec): Vec => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const left = (d: Vec): Vec => [-d[1], d[0]];
const angDeg = (a: Vec, b: Vec): number => (Math.acos(Math.max(-1, Math.min(1, dot(nrm(a), nrm(b))))) * 180) / Math.PI;
function resample(pl: readonly Vec[], step = 2): Vec[] {
  const out: Vec[] = [pl[0]!];
  let carry = 0;
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1]!, b = pl[i]!, L = dist(a, b);
    let t = step - carry;
    while (t <= L + 1e-9) { out.push(add(a, mul(sub(b, a), t / L))); t += step; }
    carry = L - (t - step);
  }
  if (dist(out.at(-1)!, pl.at(-1)!) > 0.3) out.push(pl.at(-1)!);
  return out;
}
function smooth(pl: readonly Vec[], win: number, passes: number, fixStart = true): Vec[] {
  let p = [...pl];
  for (let k = 0; k < passes; k++) {
    const q: Vec[] = p.map((v, i) => {
      if ((i === 0 && fixStart) || i === p.length - 1) return v;
      const w = Math.min(win, i, p.length - 1 - i);
      let x = 0, y = 0;
      for (let j = i - w; j <= i + w; j++) { x += p[j]![0]; y += p[j]![1]; }
      return [x / (2 * w + 1), y / (2 * w + 1)];
    });
    p = q;
  }
  return p;
}
/** Tangent at index i over ±w points. */
const tan = (pl: readonly Vec[], i: number, w = 5): Vec => nrm(sub(pl[Math.min(pl.length - 1, i + w)]!, pl[Math.max(0, i - w)]!));
const plLen = (pl: readonly Vec[]): number => pl.reduce((s, v, i) => (i === 0 ? 0 : s + dist(pl[i - 1]!, v)), 0);
function segSegDist(a: Vec, b: Vec, c: Vec, d: Vec): number {
  if (segX(a, b, c, d) !== null) return 0;
  return Math.min(ptSeg(a, c, d), ptSeg(b, c, d), ptSeg(c, a, b), ptSeg(d, a, b));
}
function ptSeg(p: Vec, a: Vec, b: Vec): number {
  const ab = sub(b, a), L2 = dot(ab, ab);
  const t = L2 < 1e-12 ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), ab) / L2));
  return dist(p, add(a, mul(ab, t)));
}
function closestOn(p: Vec, pl: readonly Vec[]): { pt: Vec; d: number; i: number } {
  let best = { pt: pl[0]!, d: Infinity, i: 0 };
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1]!, b = pl[i]!, ab = sub(b, a), L2 = dot(ab, ab);
    const t = L2 < 1e-12 ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), ab) / L2));
    const q = add(a, mul(ab, t)), d = dist(p, q);
    if (d < best.d) best = { pt: q, d, i };
  }
  return best;
}
function segX(a: Vec, b: Vec, c: Vec, d: Vec): Vec | null {
  const r = sub(b, a), s = sub(d, c), den = cross(r, s);
  if (Math.abs(den) < 1e-12) return null;
  const t = cross(sub(c, a), s) / den, u = cross(sub(c, a), r) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? add(a, mul(r, t)) : null;
}
function pip(p: Vec, ring: readonly Vec[]): boolean {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!, b = ring[j]!;
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
const area = (r: readonly Vec[]): number => Math.abs(r.reduce((s, v, i) => s + cross(v, r[(i + 1) % r.length]!), 0) / 2);
const centroid = (r: readonly Vec[]): Vec => mul(r.reduce((s, v) => add(s, v), [0, 0] as Vec), 1 / r.length);
const shrink = (r: readonly Vec[], m: number): Vec[] => { const c = centroid(r); return r.map((v) => add(v, mul(nrm(sub(c, v)), m))); };
function ringsOverlap(P: readonly Vec[], Q: readonly Vec[]): boolean {
  for (let i = 0; i < P.length; i++) for (let j = 0; j < Q.length; j++) if (segX(P[i]!, P[(i + 1) % P.length]!, Q[j]!, Q[(j + 1) % Q.length]!) !== null) return true;
  return P.some((v) => pip(v, Q)) || Q.some((v) => pip(v, P));
}
interface Box { x0: number; y0: number; x1: number; y1: number }
const boxOf = (pts: readonly Vec[], m = 0): Box => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  return { x0: x0 - m, y0: y0 - m, x1: x1 + m, y1: y1 + m };
};
const boxHit = (a: Box, b: Box): boolean => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;

/** Cut the loops an inward offset makes at concave bends (first crossing of non-adjacent segments). */
function removeLoops(pl: Vec[]): Vec[] {
  const p = [...pl];
  for (let i = 0; i + 1 < p.length; i++) {
    for (let j = p.length - 2; j > i + 1; j--) {
      const x = segX(p[i]!, p[i + 1]!, p[j]!, p[j + 1]!);
      if (x !== null) { p.splice(i + 1, j - i, x); break; }
    }
  }
  return p;
}

/** Uniform grid index over boxed items (spike spatial index). */
class Grid<T extends { box: Box }> {
  items: T[] = [];
  cells = new Map<number, number[]>();
  stamp: number[] = [];
  tick = 0;
  cell: number;
  constructor(cell = 32) { this.cell = cell; }
  key(i: number, j: number): number { return (i + 5000) * 10007 + (j + 5000); }
  add(it: T): void {
    const id = this.items.length; this.items.push(it); this.stamp.push(0);
    const b = it.box;
    for (let i = Math.floor(b.x0 / this.cell); i <= Math.floor(b.x1 / this.cell); i++) for (let j = Math.floor(b.y0 / this.cell); j <= Math.floor(b.y1 / this.cell); j++) {
      const k = this.key(i, j); const a = this.cells.get(k); if (a) a.push(id); else this.cells.set(k, [id]);
    }
  }
  query(b: Box): T[] {
    const out: T[] = []; this.tick++;
    for (let i = Math.floor(b.x0 / this.cell); i <= Math.floor(b.x1 / this.cell); i++) for (let j = Math.floor(b.y0 / this.cell); j <= Math.floor(b.y1 / this.cell); j++) {
      const a = this.cells.get(this.key(i, j)); if (!a) continue;
      for (const id of a) if (this.stamp[id] !== this.tick) { this.stamp[id] = this.tick; if (boxHit(b, this.items[id]!.box)) out.push(this.items[id]!); }
    }
    return out;
  }
}
// ---------------------------------------------------------------- data model ---------------------------------------
interface Street { id: string; pl: Vec[]; w: number; cls: "highway" | "avenue" | "street" | "lane"; role: string }
interface Plot { id: string; series: string; rank: number; quad: Vec[]; front: [Vec, Vec]; sides: [Vec, Vec]; depth: number; unit: string; kind: "plot" | "precinct"; box: Box; corner: boolean }
/** One frontage line (plots to its left) with a per-point rank, parent street and a cursor for growth. */
interface Face {
  id: string; unit: string; kind: "market" | "ribbon" | "backstreet"; pts: Vec[]; cum: number[]; rank: number[]; ref: string[];
  dir: 1 | -1; cursor: number; ch: number; bends: number[]; done: boolean; built: number; precinctOK: boolean; gen: number; depthF: Record<number, number>;
  noLane?: boolean; sgen?: number; laneId?: string; pend?: { S: Street; conn: Street[]; outer: Vec[] };
}
const MARKET_FORM: Record<string, { spindleMinDeg: number }> = { "western-european": { spindleMinDeg: 115 }, "central-european": { spindleMinDeg: 95 } };
const [preset = "town", seed = "s0", outDir = new URL("out/G-AP1/", import.meta.url).pathname] = process.argv.slice(2);
const T: Record<string, number> = {};
let report: Record<string, unknown> = {};
let VIEW: Vec = [0, 0];
let VIEWR = 300;
const DEPTH: Record<number, [number, number]> = { 1: [30, 45], 2: [26, 36], 3: [18, 28] };
const LANE_W = LF_WIDTH.lane;
const MAXGEN = Number(process.env["MAXGEN"] ?? 1), RC0 = Number(process.env["RC0"] ?? 0.9), SCALE = Number(process.env["SCALE"] ?? 0.4), BONUS = Number(process.env["BONUS"] ?? 0);
const CH = 110, GAPH = LANE_W / 2 + 0.4, M2_PER_INH = 0.5;
const turnOver = (pl: readonly Vec[], within: number, minDeg: number): boolean => {
  // hook: direction (over +-2 pts) changes > minDeg between two points less than `within` m of path apart
  const c = [0]; for (let i = 1; i < pl.length; i++) c.push(c[i - 1]! + dist(pl[i - 1]!, pl[i]!));
  const d = pl.map((_, i) => nrm(sub(pl[Math.min(pl.length - 1, i + 2)]!, pl[Math.max(0, i - 2)]!)));
  for (let i = 0; i < pl.length; i++) for (let j = i + 1; j < pl.length && c[j]! - c[i]! < within; j++) if (angDeg(d[i]!, d[j]!) > minDeg) return true;
  return false;
};

function spikeGenerate(ctx: LayerContext): LayerOutput {
  const p = ctx.layer.params as { population: number; port?: boolean; culture?: string };
  const P = p.population;
  const culture = p.culture ?? "western-european";
  const rng = (...path: (string | number)[]): Rng => ctx.rng("town", 0, ...path);
  let t0 = performance.now();
  const site = makeSite(ctx);
  const size = sizePlan(P, "town", {});
  const target = size.target, R0 = size.builtDiameterM / 2;
  const rivers = site.water.bodies.filter((w) => w.type === "river").length;
  const entries: Vec[] = chooseEntries(site, defaultApproaches(rivers), rng("entries"));
  const plazaR = Math.sqrt(Math.min(12000, Math.max(1500, 0.9 * P)) / Math.PI) * 1.3;
  const M = chooseMarket(site, entries, p.port === true, plazaR + 20, rng("market"), R0);
  if (M === null) throw new Error("no market");
  const g = new StreetGraph();
  const mk = g.node(M, "junction");
  const reserved = new Obstacles();
  entries.forEach((e, k) => { routeApproaches(g, site, [e], { count: 1, population: P, target: mk, reserved, builtRadius: R0, rng: rng("approach", k), route: k }); });
  const routes = routePolylines(g, mk);
  T["routes"] = Math.round(performance.now() - t0); t0 = performance.now();

  const R = routes.slice().sort((a, b) => a.frameNode - b.frameNode).map((r) => smooth(resample([...r.pl].reverse(), 2), 4, 3));
  if (R.length < 2) throw new Error("need 2 routes");
  const [Ra, Rb] = [R[0]!, R[1]!];
  let k = 0;
  while (k < Math.min(Ra.length, Rb.length) - 1 && closestOn(Ra[k]!, Rb).d < 1.5) k++;
  const prefixM = 2 * k;
  const dirAt = (pl: Vec[], i0: number): Vec => nrm(sub(pl[Math.min(pl.length - 1, i0 + 30)]!, pl[i0]!));
  const meetDeg = angDeg(dirAt(Ra, k), dirAt(Rb, k));
  const thr = (MARKET_FORM[culture] ?? MARKET_FORM["western-european"]!).spindleMinDeg;
  const form = prefixM < 20 && meetDeg >= thr ? "market-street" : "funnel-market";
  const hw = LF_WIDTH.main[0] / 2;
  const EXT = 110;
  const offsetPl = (pl: Vec[], i0: number, i1: number, h: number): Vec[] => {
    const out: Vec[] = [];
    const a = Math.max(0, Math.min(i0, i1)), b = Math.min(pl.length - 1, Math.max(i0, i1));
    for (let i = a; i <= b; i++) out.push(add(pl[i]!, mul(left(tan(pl, i, 3)), h)));
    return i0 <= i1 ? out : out.reverse();
  };
  // ---------------- state ----------------
  const streets: Street[] = [];
  const segs: { a: Vec; b: Vec; r: number; box: Box; street: string }[] = [];
  const byId = new Map<string, Street>();
  const addStreet = (s: Street): void => { streets.push(s); byId.set(s.id, s); for (let i = 1; i < s.pl.length; i++) { const sg: Seg = { a: s.pl[i - 1]!, b: s.pl[i]!, r: s.w / 2, box: boxOf([s.pl[i - 1]!, s.pl[i]!], s.w), street: s.id }; segs.push(sg); sgrid.add(sg); } };
  const plots: Plot[] = [];
  type Seg = { a: Vec; b: Vec; r: number; box: Box; street: string };
  const sgrid = new Grid<Seg>(32), pgrid = new Grid<Plot>(32);
  let lotCount = 0;
  let mRing: Vec[] = [];
  const faces: Face[] = [];
  const pieces: { street: Street; ref: string; pts: Vec[]; from: number; sideOnly?: 1 | -1 }[] = [];
  let discRing: Vec[] = []; // outward ribbon pieces, set below
  let skipped = 0, clippedPlots = 0;

  // ---------------- market (area scaled to ~0.55 m2/inh: funnel cap 0.3-0.7) ----------------
  type PartDef = { pts: Vec[]; rank: 1 | 2 | 3; ref: string };
  let marketParts: { id: string; parts: PartDef[] }[] = [];
  let mouths: [Vec, Vec][] = [];
  const marketStreets: Street[] = [];
  const mkSpindle = (Wm: number): void => {
    const axis = smooth(resample([...Ra].reverse().concat(Rb.slice(1)), 2), 8, 4);
    let iM = 0; { let bd = Infinity; axis.forEach((v, i) => { const d = dist(v, M); if (d < bd) { bd = d; iM = i; } }); }
    const Lm = Math.min(260, 80 + 40 * Math.sqrt(P / 1000));
    const half = Math.round(Lm / 4);
    const a1 = Math.max(1, iM - half), a2 = Math.min(axis.length - 2, iM + half);
    const h = axis.map((_, i) => { const t = (i - iM) / (2 * half); return Math.abs(t) > 0.5 ? hw : hw + (Wm / 2 - hw) * Math.cos(Math.PI * t) ** 2; });
    const off = (i0: number, i1: number, s: number): Vec[] => { const o: Vec[] = []; for (let i = i0; i <= i1; i++) o.push(add(axis[i]!, mul(left(tan(axis, i, 4)), s * h[i]!))); return o; };
    const L = off(a1, a2, 1), Rr = off(a1, a2, -1);
    mRing = [...L, ...Rr.slice().reverse()];
    mouths = [[L[0]!, Rr[0]!], [L.at(-1)!, Rr.at(-1)!]];
    const e0 = Math.max(0, a1 - EXT / 2), e1 = Math.min(axis.length - 1, a2 + EXT / 2);
    marketStreets.length = 0;
    marketStreets.push({ id: "main", pl: axis, w: 2 * hw, cls: "avenue", role: "route" });
    marketParts = [1, -1].map((s, j) => ({ id: `m${j}`, parts: [{ pts: off(e0, a1, s), rank: 2, ref: "main" }, { pts: off(a1, a2, s), rank: 1, ref: "market" }, { pts: off(a2, e1, s), rank: 2, ref: "main" }] }));
    pieces.length = 0;
    pieces.push({ street: marketStreets[0]!, ref: "main", pts: axis.slice(e1), from: e1 }, { street: marketStreets[0]!, ref: "main", pts: axis.slice(0, e0 + 1).reverse(), from: e0 });
  };
  const mkFunnel = (Lr: number): void => {
    const J = Ra[k]!;
    const armA = Ra.slice(k), armB = Rb.slice(k);
    let trunk: Vec[];
    if (k > 0) {
      const back = Ra.slice(0, k + 1).reverse();
      const d = nrm(sub(back.at(-1)!, back[Math.max(0, back.length - 6)]!));
      const need = Math.max(0, 170 - prefixM);
      trunk = [...back, ...(need > 0 ? [add(back.at(-1)!, mul(d, need))] : [])];
    } else { const u = nrm(add(dirAt(armA, 0), dirAt(armB, 0))); trunk = [J, add(J, mul(u, -170))]; }
    trunk = smooth(resample(trunk, 2), 4, 2);
    const u = mul(dirAt(trunk, 0), -1);
    const [aL, aR] = cross(u, dirAt(armA, 0)) > 0 ? [armA, armB] : [armB, armA];
    const sgn = (pl: Vec[], i: number, away: Vec): number => (dot(left(tan(pl, i, 3)), away) > 0 ? 1 : -1);
    const iT = Math.min(trunk.length - 1, Math.round(Lr / 2)), iL = Math.min(aL.length - 1, Math.round(Lr / 2)), iR = Math.min(aR.length - 1, Math.round(Lr / 2));
    const LR = sub(aL[iL]!, aR[iR]!);
    const sT = sgn(trunk, iT, LR), sL = sgn(aL, iL, LR), sR = sgn(aR, iR, mul(LR, -1));
    const at = (pl: Vec[], i: number, s: number): Vec => add(pl[i]!, mul(left(tan(pl, i, 3)), s * hw));
    const TL = at(trunk, iT, sT), TR = at(trunk, iT, -sT), Lo = at(aL, iL, sL), Li = at(aL, iL, -sL), Ro = at(aR, iR, sR), Ri = at(aR, iR, -sR);
    mRing = [TL, Lo, Li, Ri, Ro, TR];
    mouths = [[TL, TR], [Lo, Li], [Ri, Ro]];
    marketStreets.length = 0;
    marketStreets.push({ id: "trunk", pl: trunk, w: 2 * hw, cls: "avenue", role: "trunk" }, { id: "armL", pl: aL, w: 2 * hw, cls: "avenue", role: "route" }, { id: "armR", pl: aR, w: 2 * hw, cls: "avenue", role: "route" });
    const ext = Math.round(EXT / 2);
    marketParts = [
      { id: "N", parts: [{ pts: offsetPl(trunk, iT + ext, iT, sT * hw), rank: 2, ref: "trunk" }, { pts: resample([TL, Lo], 2), rank: 1, ref: "market" }, { pts: offsetPl(aL, iL, iL + ext, sL * hw), rank: 2, ref: "armL" }] },
      { id: "H", parts: [{ pts: offsetPl(aL, iL + ext, iL, -sL * hw), rank: 2, ref: "armL" }, { pts: resample([Li, Ri], 2), rank: 1, ref: "market" }, { pts: offsetPl(aR, iR, iR + ext, -sR * hw), rank: 2, ref: "armR" }] },
      { id: "S", parts: [{ pts: offsetPl(aR, iR + ext, iR, sR * hw), rank: 2, ref: "armR" }, { pts: resample([Ro, TR], 2), rank: 1, ref: "market" }, { pts: offsetPl(trunk, iT, iT + ext, -sT * hw), rank: 2, ref: "trunk" }] },
    ];
    pieces.length = 0;
    pieces.push({ street: marketStreets[0]!, ref: "trunk", pts: trunk.slice(iT + ext), from: iT + ext }, { street: marketStreets[1]!, ref: "armL", pts: aL.slice(iL + ext), from: iL + ext }, { street: marketStreets[2]!, ref: "armR", pts: aR.slice(iR + ext), from: iR + ext });
  };
  const aim = M2_PER_INH * P;
  let sizeParam = form === "market-street" ? Math.min(60, 14 + 8 * Math.sqrt(P / 1000)) : Math.min(140, 30 + 12 * Math.sqrt(P / 1000));
  for (let it = 0; it < 7; it++) {
    if (form === "market-street") mkSpindle(sizeParam); else mkFunnel(sizeParam);
    const a = area(mRing);
    if (Math.abs(a - aim) / aim < 0.08) break;
    sizeParam = form === "market-street" ? Math.max(12, sizeParam * (aim / a) ** 0.8) : Math.max(16, sizeParam * Math.sqrt(aim / a));
  }
  report = { ...report, sizeParam: Math.round(sizeParam) };
  for (const s of marketStreets) addStreet(s);
  const marketIds = new Set(marketStreets.map((s) => s.id));
  R.slice(2).forEach((r, j) => {
    const s: Street = { id: `route${j + 2}`, pl: r, w: 2 * hw, cls: "avenue", role: "route" };
    addStreet(s); marketIds.add(s.id);
    let i0 = 0; while (i0 < r.length - 1 && (pip(r[i0]!, mRing) || closestOn(r[i0]!, mRing.concat([mRing[0]!])).d < 6)) i0++;
    pieces.push({ street: s, ref: s.id, pts: r.slice(i0), from: i0 });
  });
  const realSeg0 = segs.length; void realSeg0;
  // ---------------- G-AP1 armature: fossil arc + invented local roads (cost-grid Dijkstra, cost halved on reuse) ----------------
  const inventedInfo: { id: string; kind: string; dest: Vec; mergedAt: string | null; lenM: number }[] = [];
  let arcInfo: { c: Vec; r: number; invented: boolean } | null = null;
  {
    const CELL = 10, ext = 1.25 * R0, n = Math.ceil((2 * ext) / CELL);
    const cost = new Float32Array(n * n);
    const lat: number[] = []; const nr = rng("gap1", "noise"); for (let i = 0; i < 40 * 40; i++) lat.push(nr.next());
    const noise = (x: number, y: number): number => { const u = (x + 5000) / 70, v = (y + 5000) / 70; const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j; const g = (a: number, b: number): number => lat[(((a % 40) + 40) % 40) * 40 + (((b % 40) + 40) % 40)]!; const s = (t: number): number => t * t * (3 - 2 * t); return (g(i, j) * (1 - s(fu)) + g(i + 1, j) * s(fu)) * (1 - s(fv)) + (g(i, j + 1) * (1 - s(fu)) + g(i + 1, j + 1) * s(fu)) * s(fv); };
    const cxy = (ix: number, iy: number): Vec => [M[0] - ext + (ix + 0.5) * CELL, M[1] - ext + (iy + 0.5) * CELL];
    // ---- fossil arc (church close): centre off the market, clear of site routes and water, tangent-ish to a route
    {
      const routePts = streets.filter((x) => x.role === "route" || x.role === "trunk").flatMap((x) => resample(x.pl, 8));
      const mR = Math.max(...mRing.map((v) => dist(v, M)));
      let bestC: { c: Vec; r: number; sc: number } | null = null;
      for (const r of [90, 75, 105, 60, 120]) for (let a = 0; a < 360; a += 15) for (let d = Math.max(mR + r + 30, 130); d <= 0.75 * R0 + r; d += 25) {
        const c: Vec = [M[0] + d * Math.cos((a * Math.PI) / 180), M[1] + d * Math.sin((a * Math.PI) / 180)];
        let ok = site.slope(c) < 0.1 && site.waterDist(c, 30) > 4;
        for (let k2 = 0; k2 < 24 && ok; k2++) { const q: Vec = [c[0] + r * Math.cos(k2 * Math.PI / 12), c[1] + r * Math.sin(k2 * Math.PI / 12)]; if (site.waterDist(q, 30) < 4 || pip(q, mRing)) ok = false; }
        if (!ok) continue;
        const gap = Math.min(...routePts.map((q) => dist(q, c))) - r;
        if (gap < 16) continue;
        const sc = -Math.abs(gap - 30) - 0.02 * d - (r === 90 ? 0 : 3);
        if (bestC === null || sc > bestC.sc + 1e-9) bestC = { c, r, sc };
      }
      if (process.env["DBG"]) console.error("arc", bestC, "mR", mR, "R0", R0, "routePts", routePts.length);
      if (bestC !== null) {
        const { c, r } = bestC; arcInfo = { c, r, invented: true };
        const aM = Math.atan2(M[1] - c[1], M[0] - c[0]);
        const pl: Vec[] = []; // clockwise (angle decreasing) so left = outward; opening (60 deg) faces the market
        for (let t = 0; t <= 300; t += 2) { const th = aM - (30 * Math.PI) / 180 - (t * Math.PI) / 180; pl.push([c[0] + r * Math.cos(th), c[1] + r * Math.sin(th)]); }
        discRing = []; for (let k2 = 0; k2 < 48; k2++) discRing.push([c[0] + (r - 1) * Math.cos(k2 * Math.PI / 24), c[1] + (r - 1) * Math.sin(k2 * Math.PI / 24)]);
        const arc: Street = { id: "arc", pl, w: 3, cls: "lane", role: "precinct-arc" };
        addStreet(arc); pieces.push({ street: arc, ref: "arc", pts: pl, from: 0, sideOnly: 1 });
      }
    }
    for (let iy = 0; iy < n; iy++) for (let ix = 0; ix < n; ix++) {
      const q = cxy(ix, iy);
      let c = 1 + 7 * Math.max(0, site.slope(q) - 0.03) + 0.5 * noise(q[0], q[1]);
      const wdq = site.waterDist(q, 40);
      if (wdq < 4) c = 1e6; else if (wdq < 22) c *= 0.75; // follow the bank
      if (pip(q, mRing) || closestOn(q, mRing.concat([mRing[0]!])).d < 30) c *= 5;
      if (arcInfo !== null) { const dc = dist(q, arcInfo.c); if (dc < arcInfo.r + 6) c *= 40; else if (dc < arcInfo.r + 16) c *= 0.8; }
      cost[iy * n + ix] = c;
    }
    const cellOf = (p: Vec): number => { const ix = Math.min(n - 1, Math.max(0, Math.floor((p[0] - M[0] + ext) / CELL))), iy = Math.min(n - 1, Math.max(0, Math.floor((p[1] - M[1] + ext) / CELL))); return iy * n + ix; };
    const halve = (pl: readonly Vec[]): void => { const seen = new Set<number>(); for (const v of resample(pl, 5)) { const c = cellOf(v); if (!seen.has(c)) { seen.add(c); cost[c] = cost[c]! * 0.5; } } };
    for (const s of streets) if (s.role === "route" || s.role === "trunk") halve(s.pl.filter((v) => dist(v, M) < ext));
    const dijkstra = (a: Vec, b: Vec): Vec[] | null => {
      const A = cellOf(a), B = cellOf(b), D = new Float32Array(n * n).fill(Infinity), prev = new Int32Array(n * n).fill(-1);
      const heap: [number, number][] = [[0, A]]; D[A] = 0;
      const push = (it: [number, number]): void => { heap.push(it); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p]![0] <= heap[i]![0]) break; [heap[p], heap[i]] = [heap[i]!, heap[p]!]; i = p; } };
      const pop = (): [number, number] => { const top = heap[0]!; const last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l]![0] < heap[m]![0]) m = l; if (r < heap.length && heap[r]![0] < heap[m]![0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i]!, heap[m]!]; i = m; } } return top; };
      while (heap.length) {
        const [d, u] = pop(); if (d > D[u]!) continue; if (u === B) break;
        const ux = u % n, uy = (u - ux) / n;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue; const vx = ux + dx, vy = uy + dy; if (vx < 0 || vy < 0 || vx >= n || vy >= n) continue;
          const v = vy * n + vx, nd = d + ((cost[u]! + cost[v]!) / 2) * (dx && dy ? 1.414 : 1);
          if (nd < D[v]!) { D[v] = nd; prev[v] = u; push([nd, v]); }
        }
      }
      if (!isFinite(D[B]!) || D[B]! > 1e5) return null;
      const out: Vec[] = []; for (let u = B; u !== -1; u = prev[u]!) out.push(cxy(u % n, (u - (u % n)) / n));
      return out.reverse();
    };
    // destinations: first the church close (its gate), then fields / mill / ford in the widest angular gaps between routes
    const angOf = (q: Vec): number => Math.atan2(q[1] - M[1], q[0] - M[0]);
    const angs: number[] = [];
    for (const st of streets.filter((x) => x.role === "route" || x.role === "trunk")) for (const v of [st.pl[0]!, st.pl.at(-1)!]) if (dist(v, M) > 0.7 * R0) angs.push(angOf(v));
    const want = Math.max(1, Math.min(3, Number(process.env["NROUTES"] ?? 5) - R.length));
    const dests: { q: Vec; kind: string }[] = [];
    if (arcInfo !== null) {
      const ac = arcInfo, ta = Math.atan2(M[1] - ac.c[1], M[0] - ac.c[0]);
      const q: Vec = [ac.c[0] + (ac.r + 8) * Math.cos(ta), ac.c[1] + (ac.r + 8) * Math.sin(ta)];
      dests.push({ q, kind: "church" }); angs.push(angOf(q));
    }
    for (let j = dests.length; j < want; j++) {
      let best: { q: Vec; sc: number } | null = null;
      for (let a = 0; a < 360; a += 10) for (const rho of [0.85, 1.0, 1.1]) {
        const th = (a * Math.PI) / 180, q: Vec = [M[0] + rho * R0 * Math.cos(th), M[1] + rho * R0 * Math.sin(th)];
        if (site.waterDist(q, 30) < 10 || site.slope(q) > 0.15 || (arcInfo !== null && dist(q, arcInfo.c) < arcInfo.r + 30)) continue;
        const sep = Math.min(...angs.map((x) => { const d = Math.abs(((th - x) * 180) / Math.PI) % 360; return Math.min(d, 360 - d); }), 180);
        const sc = Math.min(sep, 110) - 20 * site.slope(q) - (rho === 1.0 ? 0 : 3);
        if (best === null || sc > best.sc + 1e-9) best = { q, sc };
      }
      if (best === null) break;
      angs.push(angOf(best.q));
      const wnear = site.waterDist(best.q, 80) < 70;
      dests.push({ q: best.q, kind: wnear ? (j % 2 ? "ford" : "mill") : "field" });
    }
    if (process.env["DBG"]) console.error("dests", JSON.stringify(dests), "want", want);
    let nInv = 0;
    for (const dst of dests) {
      let S: Vec = mRing[0]!; { let bd = Infinity; for (const v of mRing) { const d = dist(v, dst.q); if (d < bd) { bd = d; S = v; } } }
      const path = dijkstra(dst.q, S); if (process.env["DBG"]) console.error("path", dst.kind, path?.length); if (!path) continue;
      let pl = smooth(resample([dst.q, ...path.slice(1, -1), S], 4), 3, 4, true); pl[0] = dst.q; pl[pl.length - 1] = S;
      // walk from the destination toward the market; stop where it meets an existing road (fork) or the market ring
      const out: Vec[] = []; let merged: string | null = null;
      for (let i = 0; i < pl.length; i++) {
        const v = pl[i]!;
        if (i > 3 && (pip(v, mRing) || closestOn(v, mRing.concat([mRing[0]!])).d < 5)) { out.push(v); break; }
        if (i > 3) { let hit: { st: Street; c: { pt: Vec; d: number } } | null = null; for (const st of streets) { if (st.role === "precinct-arc" || st.role === "quay") continue; const c = closestOn(v, st.pl); if (c.d < 11 && (hit === null || c.d < hit.c.d)) hit = { st, c }; } if (hit !== null) { out.push(hit.c.pt); merged = hit.st.id; break; } }
        out.push(v);
      }
      pl = removeLoops(resample(out, 2));
      let bad = pl.length < 20;
      for (const v of pl) if (site.waterDist(v, 30) < 2) bad = true;
      if (process.env["DBG"]) console.error("inv", dst.kind, pl.length, bad, merged);
      if (bad) continue;
      const id = `inv${nInv++}`;
      const S2: Street = { id, pl, w: 6, cls: "street", role: "local-road" };
      addStreet(S2); halve(pl);
      inventedInfo.push({ id, kind: dst.kind, dest: dst.q, mergedAt: merged, lenM: Math.round(plLen(pl)) });
      // ribbon from the junction outward (pl runs destination -> junction)
      const rv = pl.slice().reverse();
      let i0 = 0; while (i0 < rv.length - 1 && (pip(rv[i0]!, mRing) || closestOn(rv[i0]!, mRing.concat([mRing[0]!])).d < 6)) i0++;
      pieces.push({ street: S2, ref: id, pts: rv.slice(i0), from: i0 });
    }
  }

  // ---------------- predicates ----------------
  const inRing = (q: Vec, ring: readonly Vec[]): boolean => pip(q, ring);
  const waterBad = (ring: readonly Vec[]): boolean => {
    const c = centroid(ring);
    if (site.waterDist(c, 3) < 1.5) return true;
    for (let i = 0; i < ring.length; i++) { const a = ring[i]!, b = ring[(i + 1) % ring.length]!; if (site.waterDist(a, 3) < 1.5 || site.waterDist(mul(add(a, b), 0.5), 3) < 1.5) return true; }
    return false;
  };
  const blocked = (ring: Vec[]): boolean => {
    const bx = boxOf(ring);
    const sr = shrink(ring, 0.35);
    for (const s of sgrid.query(bx)) {
      for (let i = 0; i < sr.length; i++) if (segSegDist(sr[i]!, sr[(i + 1) % sr.length]!, s.a, s.b) < s.r - 0.4) return true;
    }
    if (ringsOverlap(sr, mRing)) return true;
    if (discRing.length > 0 && ringsOverlap(sr, discRing)) return true;
    for (const q of pgrid.query(bx)) if (ringsOverlap(sr, q.quad)) return true;
    return waterBad(ring);
  };
  /** Distance along n from p to the first obstacle (street, plot, market, water), capped at cap. */
  const rayFree = (pt: Vec, n: Vec, cap: number): number => {
    for (let t = 2.5; t <= cap; t += 2.5) {
      const q = add(pt, mul(n, t));
      if (inRing(q, mRing) || (discRing.length > 0 && inRing(q, discRing)) || site.waterDist(q, 3) < 1.5) return t - 2.5;
      for (const s of sgrid.query({ x0: q[0], y0: q[1], x1: q[0], y1: q[1] })) { if (ptSeg(q, s.a, s.b) < s.r + 1.2) return t - 2.5; }
      for (const pl of pgrid.query({ x0: q[0], y0: q[1], x1: q[0], y1: q[1] })) if (inRing(q, pl.quad)) return t - 2.5;
    }
    return cap;
  };
  const clipPlot = (quad: Vec[], front: [Vec, Vec]): Vec[] | null => {
    const bx = boxOf(quad, 8);
    const obst: { outer: Vec[] }[] = [{ outer: mRing }];
    for (const s of sgrid.query(bx)) { const d = nrm(sub(s.b, s.a)), nn = mul(left(d), s.r - 0.3); obst.push({ outer: [add(s.a, nn), add(s.b, nn), sub(s.b, nn), sub(s.a, nn)] }); }
    for (const q of pgrid.query(bx)) obst.push({ outer: q.quad });
    let pcs; try { pcs = difference({ outer: quad }, ...obst.map((o) => ({ outer: o.outer }))); } catch { return null; }
    let best: Vec[] | null = null, ba = 0;
    for (const pc of pcs) { const a = area(pc.outer); if (a > ba) { ba = a; best = pc.outer; } }
    if (best === null || ba < 0.55 * area(quad)) return null;
    const mid = mul(add(front[0], front[1]), 0.5), nn = nrm(left(sub(front[1], front[0])));
    if (!pip(add(mid, mul(nn, 0.6)), best)) return null;
    return waterBad(best) ? null : best;
  };

  // ---------------- faces ----------------
  const rankOf = (f: Face, u: number): number => { let i = 1; while (i < f.cum.length - 1 && f.cum[i]! < u) i++; return f.rank[i]!; };
  const mkFace = (id: string, unit: string, kind: Face["kind"], pts0: Vec[], rank: number[], ref: string[], dir: 1 | -1, ch: number): Face => {
    const cum = [0]; for (let i = 1; i < pts0.length; i++) cum.push(cum[i - 1]! + dist(pts0[i - 1]!, pts0[i]!));
    const bends: number[] = [];
    for (let i = 6; i + 6 < pts0.length; i++) {
      if (angDeg(sub(pts0[i]!, pts0[i - 6]!), sub(pts0[i + 6]!, pts0[i]!)) > 25 && (bends.length === 0 || cum[i]! - bends.at(-1)! > 20)) bends.push(cum[i]!);
    }
    const f: Face = { id, unit, kind, pts: pts0, cum, rank, ref, dir, cursor: dir > 0 ? 0 : cum.at(-1)!, ch, bends, done: false, built: 0, precinctOK: true, gen: 0, depthF: {} };
    faces.push(f); return f;
  };
  const posAt = (f: Face, u: number): { p: Vec; i: number } => {
    let i = 1; while (i < f.pts.length - 1 && f.cum[i]! < u) i++;
    const t = Math.max(0, Math.min(1, (u - f.cum[i - 1]!) / Math.max(1e-9, f.cum[i]! - f.cum[i - 1]!)));
    return { p: add(f.pts[i - 1]!, mul(sub(f.pts[i]!, f.pts[i - 1]!), t)), i };
  };
  const segOf = (f: Face, u: number): [number, number] => { let lo = 0, hi = f.cum.at(-1)!; for (const b of f.bends) { if (b <= u) lo = b; else { hi = b; break; } } return [lo, hi]; };
  const normalAt = (f: Face, u: number, lo: number, hi: number): Vec => {
    const a = posAt(f, Math.max(lo, u - 10)).p, b = posAt(f, Math.min(hi, u + 10)).p;
    return left(nrm(sub(b, a)));
  };
  const depthAt = (f: Face, u: number): number => {
    const rk = rankOf(f, u), [d0, d1] = DEPTH[rk]!;
    const kk = Math.floor(u / 40), fr = (u - kk * 40) / 40;
    const fa = (n: number): number => (f.depthF[n] ??= rng("depth", f.id, n).float(0, 1));
    const fx = fa(kk) * (1 - fr) + fa(kk + 1) * fr;
    const pt = posAt(f, u).p;
    const sl = site.slope(pt);
    return (d0 + fx * (d1 - d0)) * Math.max(0.7, 1 - 1.5 * sl);
  };
  /** Try a back lane along face f over [a,b]: smooth centreline at depth + half a street, validated. */
  const tryLane = (f: Face, a: number, b: number): Vec[] | null => {
    if (f.noLane === true) return null;
    if (b - a < 35) return null;
    const [aa, bb] = [a, b];
    const raw: Vec[] = [];
    for (let u = aa; u <= bb + 1e-6; u += 2) {
      const [lo, hi] = segOf(f, Math.min(u, bb - 1e-3)); const n = normalAt(f, u, lo, hi), d = depthAt(f, u), pt = posAt(f, u).p;
      if (rayFree(pt, n, d + 3.5 + 2.5 + 12) < d + 3.5 + 2.5 + 8 && (u > aa + 8 && u < bb - 8)) return null;
      raw.push(add(pt, mul(n, d + 3.5)));
    }
    const lane0 = removeLoops(raw);
    for (const win of [8, 5, 3]) {
      const lane = smooth(resample(lane0, 2), win, 3, true);
      if (lane.length < 12 || turnOver(lane, 15, 60)) continue;
      let ok = true;
      for (let i = 0; i < lane.length && ok; i++) {
        const q = lane[i]!, c = closestOn(q, f.pts);
        if (c.d < depthAt(f, f.cum[c.i]!) + 2.7) ok = false;
        if (ok && i > 2 && i < lane.length - 3) { for (const pl of pgrid.query({ x0: q[0] - 2, y0: q[1] - 2, x1: q[0] + 2, y1: q[1] + 2 })) if ((inRing(q, pl.quad) || closestOn(q, pl.quad.concat([pl.quad[0]!])).d < 2.2)) { ok = false; break; } }
        if (ok && i > 4 && i < lane.length - 4) for (const s of sgrid.query({ x0: q[0] - 2, y0: q[1] - 2, x1: q[0] + 2, y1: q[1] + 2 })) { if (ptSeg(q, s.a, s.b) < s.r + 2.0) { ok = false; break; } }
        if (ok && (inRing(q, mRing) || (discRing.length > 0 && inRing(q, discRing)) || site.waterDist(q, 3) < 2)) ok = false;
      }
      if (ok) return lane;
    }
    return null;
  };
  /** A candidate street line is clear: no water, market, plot or street within its half width (ends excepted). */
  const clearLine = (pl: readonly Vec[], w: number, skip = 3): boolean => {
    const q0 = resample(pl, 2);
    for (let i = 0; i < q0.length; i++) {
      const q = q0[i]!, bb2 = { x0: q[0] - 8, y0: q[1] - 8, x1: q[0] + 8, y1: q[1] + 8 };
      if (pip(q, mRing) || (discRing.length > 0 && pip(q, discRing)) || site.waterDist(q, 3) < 2) return false;
      if (i < skip || i > q0.length - 1 - skip) continue;
      for (const pl2 of pgrid.query(bb2)) if (pip(q, pl2.quad) || closestOn(q, pl2.quad.concat([pl2.quad[0]!])).d < w / 2 + 1) return false;
      for (const sg of sgrid.query(bb2)) if (ptSeg(q, sg.a, sg.b) < sg.r + w / 2 + 1.5) return false;
    }
    return true;
  };
  type Piece = { a: number; b: number; lane: Vec[] | null };
  const planRange = (f: Face, a: number, b: number, depth = 0): Piece[] => {
    const lane = tryLane(f, a, b);
    if (lane !== null) return [{ a, b, lane }];
    const bs = f.bends.filter((x) => x > a + 20 && x < b - 20);
    let m: number | null = null;
    if (bs.length) m = bs.reduce((best, x) => (Math.abs(x - (a + b) / 2) < Math.abs(best - (a + b) / 2) ? x : best));
    else if (b - a > 80) m = (a + b) / 2;
    if (m === null || depth >= 3) return [{ a, b, lane: null }];
    return [...planRange(f, a, m, depth + 1), ...planRange(f, m, b, depth + 1)];
  };
  const lanes: { cross: { F: Vec; B: Vec; id: string; side: boolean }[] } = { cross: [] };
  let nLane = 0, nCross = 0, nSide = 0, sideDead = 0, sideJoined = 0, promoRefused = 0;
  const sideList: { id: string; F: Vec; joined: boolean; sgen: number }[] = [];
  const sideMeta = new Map<string, { F: Vec; B: Vec; tB: number }>();
  const fr = SERIES_FRACTIONS.reduce((s, [, w]) => s + w, 0);
  const SIDE_W = 7, SIDE_MARGIN = SIDE_W / 2 + 0.4, SIDE_SPACING = Number(process.env["SIDE_SP"] ?? 40), SIDE_MAX = Number(process.env["SIDE_MAX"] ?? 250), SIDE_MIN = 40;
  /** Side-street unit: a street leaving at F (on frontage line) along n, passing the lane end B, running into the land
   *  as far as it is clear (<= SIDE_MAX beyond B); a street it meets ends it (joined). Returns the polyline (from..end) or null. */
  const marchSide = (from: Vec, F: Vec, B: Vec, sgen: number): { pl: Vec[]; joined: boolean; tB: number } | null => {
    const tB = dist(F, B);
    if (tB < 10) return null;
    const n = nrm(sub(B, F));
    const mid: Vec[] = [];
    let joined = false, hit: Vec | null = null;
    for (let t = 2; t <= tB + SIDE_MAX; t += 2) {
      const q = add(F, mul(n, t));
      let stop = false;
      if (pip(q, mRing) || (discRing.length > 0 && pip(q, discRing)) || site.waterDist(q, 3) < 3 || site.slope(q) > 0.28) stop = true;
      if (!stop && t > 6) for (const pl2 of pgrid.query({ x0: q[0] - 6, y0: q[1] - 6, x1: q[0] + 6, y1: q[1] + 6 })) if (pip(q, pl2.quad) || closestOn(q, pl2.quad.concat([pl2.quad[0]!])).d < SIDE_MARGIN + 1.5) { stop = true; break; }
      if (!stop && t > tB + 6) for (const sg of sgrid.query({ x0: q[0] - 10, y0: q[1] - 10, x1: q[0] + 10, y1: q[1] + 10 })) {
        if (ptSeg(q, sg.a, sg.b) < sg.r + SIDE_MARGIN + 1.0) { hit = closestOn(q, [sg.a, sg.b]).pt; joined = true; stop = true; break; }
      }
      if (stop) break;
      mid.push(q);
    }
    if (!joined) mid.length = Math.max(0, mid.length - 3);
    const pts: Vec[] = [from, F, ...mid];
    if (hit !== null) { const dl = mid.length ? dist(mid.at(-1)!, hit) : 99; if (dl < 12) pts.push(hit); else pts.push(add(mid.at(-1)!, mul(n, Math.min(dl, 6)))); }
    if (hit !== null && turnOver(resample(pts, 2), 15, 60)) pts.pop();
    void sgen;
    const ext = (mid.length * 2) - tB;
    if (ext < (joined ? 20 : SIDE_MIN)) return null;
    return { pl: pts, joined, tB };
  };
  const mkSideFaces = (S: Street, tB: number, F: Vec, sgen: number): void => {
    const pts = resample(S.pl, 2);
    const iF = Math.max(0, pts.findIndex((v) => dist(v, F) > tB + LANE_W / 2 + 1.5) - 1);
    const line0 = pts.slice(iF);
    if (line0.length < 8) return;
    const rkAt = line0.map((q) => (dist(q, M) < 220 ? 2 : 3));
    for (const side of [1, -1] as const) {
      const off = line0.map((v, i) => add(v, mul(left(tan(line0, i, 3)), side * (SIDE_W / 2))));
      const line = side > 0 ? off : off.slice().reverse();
      const rk = side > 0 ? rkAt : rkAt.slice().reverse();
      const ff = mkFace(`${S.id}${side > 0 ? "L" : "R"}`, `u:${S.id}`, "ribbon", line, rk, line.map(() => S.id), side > 0 ? 1 : -1, CH);
      ff.sgen = sgen; ff.precinctOK = false;
    }
  };
  /** Cross lane at face position u joining the front street (or market) to the lane end B. Reuses one within 3.5 m. Returns the lane end to use.
   *  Where the land beyond is free and no side street is within SIDE_SPACING, the cross lane becomes a side street with series on both sides. */
  const crossAt = (f: Face, u: number, B: Vec): Vec => {
    const F = posAt(f, u).p;
    for (const c of lanes.cross) if (dist(c.F, F) < 3.5) return dist(c.B, B) < 14 ? c.B : B;
    const ref = f.ref[posAt(f, u).i]!;
    const st = byId.get(ref);
    const from = st ? closestOn(F, st.pl).pt : F;
    const id = `x${nCross++}`;
    const sg = (f.sgen ?? 0) + 1;
    let side: { pl: Vec[]; joined: boolean; tB: number } | null = null;
    if (process.env["SIDE_ON"] !== undefined && f.kind === "ribbon" && sg <= 2 && f.noLane !== true && !sideList.some((s) => dist(s.F, F) < SIDE_SPACING)) side = marchSide(from, F, B, sg);
    if (side !== null) {
      const S: Street = { id: `S${nSide++}`, pl: side.pl, w: SIDE_W, cls: "street", role: "side-street" };
      lanes.cross.push({ F, B, id, side: true }); addStreet(S); sideMeta.set(S.id, { F, B, tB: side.tB }); sideList.push({ id: S.id, F, joined: side.joined, sgen: sg });
      if (side.joined) sideJoined++; else sideDead++;
      mkSideFaces(S, side.tB, F, sg);
      return B;
    }
    lanes.cross.push({ F, B, id, side: false });
    addStreet({ id, pl: [from, F, B], w: LANE_W, cls: "lane", role: "cross-lane" });
    return B;
  };
  /** Build plots of face f in [lo,hi] (lo<hi); margins [mLo,mHi] kept free; returns plots added (<= budget). */
  const placeRange = (f: Face, lo: number, hi: number, budget: number, seriesTag: string): number => {
    let added = 0;
    const order = f.dir > 0 ? [lo, hi] : [hi, lo];
    const sgnD = f.dir;
    const r = rng("w", f.id, Math.round(lo), seriesTag);
    const rank0 = rankOf(f, (lo + hi) / 2);
    const [m0, m1] = SERIES_W_M[rank0 - 1]!;
    const module = rng("module", f.id, Math.round(lo / 60)).float(m0, m1);
    let s = order[0]!;
    const end = order[1]!;
    let n = 0;
    while ((end - s) * sgnD > 3.5 && added < budget) {
      let x = r.next() * fr, fx = 1;
      for (const [fq, w] of SERIES_FRACTIONS) { x -= w; if (x < 0) { fx = fq; break; } }
      let w = Math.max(4, Math.min(PLOT_W_CLAMP_M[1], module * fx));
      if ((end - (s + sgnD * w)) * sgnD < 4) w = Math.abs(end - s);
      if (w > PLOT_W_CLAMP_M[1] + 1e-9) w = Math.abs(end - s) / 2;
      const uA = s, uB = s + sgnD * w;
      const [lo2, hi2] = segOf(f, (uA + uB) / 2);
      const clampU = (u: number): number => Math.max(lo2 > 0 ? lo2 : 0, Math.min(hi2, u));
      const A = posAt(f, clampU(uA)).p, B = posAt(f, clampU(uB)).p;
      if (dist(A, B) < 3) { s += sgnD * 1; continue; }
      const nA = normalAt(f, clampU(uA), lo2, hi2), nB = normalAt(f, clampU(uB), lo2, hi2);
      const d = Math.min(depthAt(f, clampU(uA)), depthAt(f, clampU(uB)));
      const av = Math.min(rayFree(A, nA, d + 1), rayFree(B, nB, d + 1));
      const dmax = Math.min(d, av - 0.5);
      let placedHere = false;
      const rk = rankOf(f, (uA + uB) / 2);
      for (let dd = dmax; dd >= Math.max(8, 0.4 * d) && !placedHere; dd -= 2) {
        const quad: Vec[] = [A, B, add(B, mul(nB, dd)), add(A, mul(nA, dd))];
        let ring: Vec[] | null = quad, corner = false;
        if (blocked(quad)) { if (dd < dmax - 0.1) continue; ring = clipPlot(quad, [A, B]); corner = true; if (ring === null) continue; clippedPlots++; }
        const key = `${f.id}.${n++}`;
        const pl: Plot = { id: key, series: `${f.id}`, rank: rk, quad: ring, front: [A, B], sides: [nA, nB], depth: dd, unit: f.unit, kind: "plot", box: boxOf(ring), corner };
        plots.push(pl); pgrid.add(pl); lotCount++; added++; placedHere = true;
      }
      if (placedHere) s = uB; else { skipped++; s += sgnD * 0.5; }
    }
    return added;
  };
  /** Build one chunk of face f (u range [lo,hi], lo<hi). interiorLo/Hi: margin (cross-lane gap) at that end. */
  const buildChunk = (f: Face, lo: number, hi: number, budget: number, marginLo: boolean, marginHi: boolean): number => {
    const ps = planRange(f, lo, hi);
    let added = 0;
    const L = f.cum.at(-1)!;
    // create lanes + cross lanes (before plots, so plots respect them)
    const made: { piece: Piece; lane: Street }[] = [];
    for (const pc of ps) {
      if (pc.lane === null) continue;
      const lane = pc.lane.slice();
      let ok = true;
      for (const [u, e] of [[pc.a, 0], [pc.b, lane.length - 1]] as const) {
        const F = posAt(f, u).p, ex = lanes.cross.find((c) => dist(c.F, F) < 3.5);
        if (ex !== undefined) { if (dist(ex.B, lane[e]!) < 14) lane[e] = ex.B; else ok = false; }
      }
      if (ok && turnOver(resample(lane, 2), 15, 60)) ok = false;
      if (!ok) { pc.lane = null; continue; }
      crossAt(f, pc.a, lane[0]!); crossAt(f, pc.b, lane.at(-1)!);
      const st: Street = { id: `l${nLane++}`, pl: lane, w: LANE_W, cls: "lane", role: "back-lane" };
      addStreet(st); made.push({ piece: pc, lane: st });
    }
    for (const pc of ps) {
      void marginLo; void marginHi;
      const sideAt = (u: number): boolean => { const F = posAt(f, u).p; return lanes.cross.some((c) => c.side && dist(c.F, F) < 3.5); };
      const mLo = pc.lane !== null ? (sideAt(pc.a) ? SIDE_MARGIN : GAPH) : 0, mHi = pc.lane !== null ? (sideAt(pc.b) ? SIDE_MARGIN : GAPH) : 0;
      const a = pc.a + mLo, b = pc.b - mHi;
      if (b - a > 4) added += placeRange(f, a, b, budget - added, `${Math.round(pc.a)}`);
      if (added >= budget) break;
    }
    void L;
    for (const m of made) {
      // promotion candidate: a mirror series on the far side. Plots face a NEW street S placed one rank-2 depth beyond the lane
      // (back to back with the ribbon plots, lane between); S's own far side is a series (outer face) queued after it is built.
      if (m.piece.lane === null || f.gen >= MAXGEN || f.noLane === true) continue;
      const lp = m.lane.pl, DS = LANE_W + DEPTH[2]![1] + 1;
      const offL = (h: number): Vec[] => lp.map((v, i) => add(v, mul(left(tan(lp, i, 3)), h)));
      const Sl = removeLoops(offL(DS)), fl = removeLoops(offL(DS - 3.5)), outer = removeLoops(offL(DS + 3.5));
      if (Sl.length < 12 || fl.length < 12 || turnOver(Sl, 15, 60) || turnOver(fl, 15, 60)) continue;
      // rare promotion: only a through-block street, i.e. both ends meet a route / street (not a lane); ends are snapped onto it
      const joinEnd = (v: Vec): Vec | null => { let best: Vec | null = null, bd = 6; for (const st of streets) { if (st.cls === "lane") continue; const c = closestOn(v, st.pl); if (c.d < bd) { bd = c.d; best = c.pt; } } return best; };
      const j0 = joinEnd(Sl[0]!), j1 = joinEnd(Sl.at(-1)!);
      if (j0 === null || j1 === null) { promoRefused++; continue; }
      Sl[0] = j0; Sl[Sl.length - 1] = j1;
      const S: Street = { id: `s${m.lane.id}`, pl: Sl, w: 7, cls: "street", role: "promoted-lane" };
      const conn: Street[] = [];
      const rv = fl.slice().reverse();
      const ff = mkFace(`b${m.lane.id}`, `u:${m.lane.id}`, "backstreet", rv, rv.map(() => 2), rv.map(() => S.id), 1, Infinity);
      ff.precinctOK = false; ff.gen = f.gen + 1; ff.noLane = true; ff.laneId = m.lane.id; ff.pend = { S, conn, outer };
    }
    return added;
  };

  // ---------------- unit 1: market series ----------------
  for (const ln of marketParts) {
    let pts: Vec[] = [], rank: number[] = [], ref: string[] = [];
    for (const pt of ln.parts) { const q = resample(pt.pts, 2); q.forEach((v, i) => { if (i === 0 && pts.length > 0 && dist(v, pts.at(-1)!) < 1) return; pts.push(v); rank.push(pt.rank); ref.push(pt.ref); }); }
    const im = rank.indexOf(1) + ((rank.lastIndexOf(1) - rank.indexOf(1)) >> 1);
    if (pip(add(pts[im]!, mul(left(tan(pts, im, 3)), 2)), mRing)) { pts = pts.reverse(); rank = rank.reverse(); ref = ref.reverse(); }
    mkFace(ln.id, "u0", "market", smooth(pts, 1, 1, true), rank, ref, 1, Infinity);
  }
  // rank order: market first, then rank 2 lines (same face here: whole line in one chunk)
  const marketFaces = faces.slice();
  for (const f of marketFaces) { buildChunk(f, 0, f.cum.at(-1)!, 1e9, false, false); f.done = true; f.cursor = f.cum.at(-1)!; }
  // lanes of the market faces were queued as backstreet faces already (promotion candidates)
  const marketPlots = plots.length;
  // ribbon faces
  pieces.forEach((pc, pi) => {
    const pts = resample(pc.pts, 2);
    if (pts.length < 8) return;
    const rkAt = pts.map((q) => (dist(q, M) < 220 ? 2 : 3));
    for (const side of (pc.sideOnly !== undefined ? [pc.sideOnly] : [1, -1]) as (1 | -1)[]) {
      const off = pts.map((v, i) => add(v, mul(left(tan(pts, i, 3)), side * (pc.street.w / 2))));
      const line = side > 0 ? off : off.slice().reverse();
      const rk = side > 0 ? rkAt : rkAt.slice().reverse();
      mkFace(`r${pi}${side > 0 ? "L" : "R"}`, `u:r${pi}`, "ribbon", line, rk, line.map(() => pc.ref), side > 0 ? 1 : -1, CH);
    }
  });
  T["market"] = Math.round(performance.now() - t0); t0 = performance.now();

  // ---------------- growth loop ----------------
  const chunkOf = (f: Face): { lo: number; hi: number } => {
    const L = f.cum.at(-1)!;
    if (f.ch === Infinity) return { lo: 0, hi: L };
    return f.dir > 0 ? { lo: f.cursor, hi: Math.min(L, f.cursor + f.ch) } : { lo: Math.max(0, f.cursor - f.ch), hi: f.cursor };
  };
  let RC = RC0;
  const TIERB = Number(process.env['TIERB'] ?? 10);
  const score = (f: Face): number => {
    const { lo, hi } = chunkOf(f);
    const mid = posAt(f, (lo + hi) / 2).p;
    const dM = dist(mid, M);
    let sc = Math.exp(-dM / (SCALE * R0)) - 0.8 * site.slope(mid) - (site.waterDist(mid, 20) < 12 ? 0.15 : 0);
    if (f.kind === "backstreet") sc += BONUS - TIERB - 0.03 * f.gen; // promotion only when the ribbons inside the radius are used up
    if (dM > RC * R0) sc -= 50;
    return sc;
  };
  // ---------------- quay row: a street along the bank (d = 12 m from water) inside the built radius, plots on the landward side ----------------
  const wd = (q: Vec): number => site.waterDist(q, 90);
  const grad = (q: Vec): Vec => nrm([wd([q[0] + 2, q[1]]) - wd([q[0] - 2, q[1]]), wd([q[0], q[1] + 2]) - wd([q[0], q[1] - 2])]);
  const QD = 12;
  let quay: { len: number; plots: number; joined: number } | null = null;
  {
    let seedP: Vec | null = null, bd = Infinity;
    for (let r = 40; r <= 1.0 * R0; r += 20) for (let a = 0; a < 36; a++) {
      const q: Vec = [M[0] + r * Math.cos((a * Math.PI) / 18), M[1] + r * Math.sin((a * Math.PI) / 18)];
      const d = wd(q);
      if (d < 70 && d > 3 && r < bd && !pip(q, mRing)) { bd = r; seedP = q; }
    }
    if (seedP !== null) {
      let p: Vec = seedP;
      for (let i = 0; i < 6; i++) { const g = grad(p); p = add(p, mul(g, QD - wd(p))); }
      const walk = (sgn: number): { pts: Vec[]; joined: boolean } => {
        const pts: Vec[] = []; let q: Vec = p, joined = false;
        for (let i = 0; i < 70; i++) {
          const g = grad(q), t = mul(left(g), sgn);
          let nq = add(q, mul(t, 3));
          for (let k = 0; k < 2; k++) nq = add(nq, mul(grad(nq), QD - wd(nq)));
          if (wd(nq) > 40 || dist(nq, M) > 1.15 * R0 || pip(nq, mRing) || site.slope(nq) > 0.25) break;
          let hit: Vec | null = null;
          for (const sg of sgrid.query({ x0: nq[0] - 6, y0: nq[1] - 6, x1: nq[0] + 6, y1: nq[1] + 6 })) if (ptSeg(nq, sg.a, sg.b) < sg.r + 4) { hit = closestOn(nq, [sg.a, sg.b]).pt; break; }
          if (hit !== null) { pts.push(hit); joined = true; break; }
          pts.push(nq); q = nq;
        }
        return { pts, joined };
      };
      const A = walk(-1), B = walk(1);
      const pl0 = [...A.pts.slice().reverse(), p, ...B.pts];
      if (plLen(pl0) > 60) {
        let pl = smooth(resample(pl0, 2), 3, 2, false);
        if (turnOver(pl, 15, 60)) pl = smooth(pl, 6, 3, false);
        const Q: Street = { id: "quay", pl, w: 8, cls: "street", role: "quay" };
        const mid = pl[pl.length >> 1]!, g = grad(mid), tt = tan(pl, pl.length >> 1, 3);
        const lan = left(tt), landward = dot(lan, g) > 0;
        const fl0 = pl.map((v, i) => add(v, mul(grad(v), 4.2)));
        const fl = landward ? fl0 : fl0.slice().reverse();
        addStreet(Q);
        const ff = mkFace("quayF", "u:quay", "ribbon", fl, fl.map(() => 1), fl.map(() => "quay"), 1, Infinity);
        const before = lotCount;
        buildChunk(ff, 0, ff.cum.at(-1)!, target - lotCount, false, false);
        ff.done = true; ff.built = lotCount - before;
        quay = { len: Math.round(plLen(pl)), plots: lotCount - before, joined: +A.joined + +B.joined };
      }
    }
  }
  report = { ...report, quay };
  // ---------------- gap filling: the widest unbuilt gap inside the built envelope gets a side street leaving an existing street ----------------
  const failedGaps: Vec[] = [];
  let gapPasses = 0, gapMade = 0, gapFail = 0;
  const GAP_D = Number(process.env["GAP_D"] ?? 21);
  const hullOf = (pts0: Vec[]): Vec[] => {
    const P = pts0.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const H: Vec[] = [];
    for (const half of [0, 1]) { const st = H.length; for (const v of half === 0 ? P : P.slice().reverse()) { while (H.length >= st + 2 && cross(sub(H.at(-1)!, H.at(-2)!), sub(v, H.at(-1)!)) <= 0) H.pop(); H.push(v); } H.pop(); }
    return H;
  };
  const GC = 6, GR = 900, gx = Math.ceil((2 * GR) / GC), gy = gx;
  const bbx = { x0: M[0] - GR, y0: M[1] - GR, x1: M[0] + GR, y1: M[1] + GR };
  const oc = new Uint8Array(gx * gy);
  const cc = (i: number, j: number): Vec => [bbx.x0 + (i + 0.5) * GC, bbx.y0 + (j + 0.5) * GC];
  const rng2 = (b: Box): [number, number, number, number] => [Math.max(0, Math.floor((b.x0 - bbx.x0) / GC)), Math.min(gx - 1, Math.floor((b.x1 - bbx.x0) / GC)), Math.max(0, Math.floor((b.y0 - bbx.y0) / GC)), Math.min(gy - 1, Math.floor((b.y1 - bbx.y0) / GC))];
  let paintedP = 0, paintedS = 0, gridInit = false;
  let tRaster = 0, tCand = 0;
  const gapFill = (): void => {
    const tg0 = performance.now();
    const lotsNow = plots.filter((q) => q.kind === "plot");
    if (lotsNow.length < 100) return;
    gapPasses++;
    if (!gridInit) { gridInit = true; { const [i0, i1, j0, j1] = rng2(boxOf(mRing)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (pip(cc(i, j), mRing)) oc[j * gx + i] = 1; } for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) if (dist(cc(i, j), M) < 700 && site.waterDist(cc(i, j), 3) < 1.5) oc[j * gx + i] = 1; if (discRing.length) { const [i0, i1, j0, j1] = rng2(boxOf(discRing)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (pip(cc(i, j), discRing)) oc[j * gx + i] = 1; } }
    const dd = new Float32Array(gx * gy);
    for (; paintedP < plots.length; paintedP++) { const q = plots[paintedP]!; const [i0, i1, j0, j1] = rng2(q.box); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (pip(cc(i, j), q.quad)) oc[j * gx + i] = 1; }
    for (; paintedS < segs.length; paintedS++) { const sg = segs[paintedS]!; const [i0, i1, j0, j1] = rng2(sg.box); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (ptSeg(cc(i, j), sg.a, sg.b) < sg.r + 1.5) oc[j * gx + i] = 1; }
    for (let c = 0; c < gx * gy; c++) dd[c] = oc[c] ? 0 : 1e9;
    for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { const c = j * gx + i; let v = dd[c]!; if (i > 0) v = Math.min(v, dd[c - 1]! + 1); if (j > 0) v = Math.min(v, dd[c - gx]! + 1); if (i > 0 && j > 0) v = Math.min(v, dd[c - gx - 1]! + 1.414); if (i + 1 < gx && j > 0) v = Math.min(v, dd[c - gx + 1]! + 1.414); dd[c] = v; }
    for (let j = gy - 1; j >= 0; j--) for (let i = gx - 1; i >= 0; i--) { const c = j * gx + i; let v = dd[c]!; if (i + 1 < gx) v = Math.min(v, dd[c + 1]! + 1); if (j + 1 < gy) v = Math.min(v, dd[c + gx]! + 1); if (i + 1 < gx && j + 1 < gy) v = Math.min(v, dd[c + gx + 1]! + 1.414); if (i > 0 && j + 1 < gy) v = Math.min(v, dd[c + gx - 1]! + 1.414); dd[c] = v; }
    const H = hullOf(lotsNow.map((q) => centroid(q.quad)));
    tRaster += performance.now() - tg0;
    const tg1 = performance.now();
    for (let attempt = 0; attempt < 5; attempt++) {
      let best = 0, G: Vec | null = null;
      for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { const d = dd[j * gx + i]! * GC; if (d <= best || d < GAP_D) continue; const p = cc(i, j); if (failedGaps.some((f) => dist(f, p) < 50) || !pip(p, H)) continue; best = d; G = p; }
      if (G === null) return;
      // launch candidates: points on non-lane streets within 170 m of G (lanes as a fallback), a street leaves along the normal that points at G
      let bestC: { pts: Vec[]; joined: boolean; score: number; P: Vec } | null = null;
      for (const pass of [0, 1]) {
        for (const st of streets) {
          if (st.role === "dropped" || st.role === "cross-lane" || (pass === 0 && st.cls === "lane") || (pass === 1 && st.cls !== "lane")) continue;
          const q = resample(st.pl, 12);
          for (let i = 1; i + 1 < q.length; i++) {
            const P = q[i]!; if (dist(P, G) > 130 || pip(P, mRing)) continue;
            const tg = nrm(sub(q[i + 1]!, q[i - 1]!)); let n = left(tg); if (dot(n, sub(G, P)) < 0) n = mul(n, -1);
            const toG = nrm(sub(G, P)); if (dot(n, toG) < 0.65) continue;
            const F0 = add(P, mul(n, st.w / 2 + 0.3));
            const r = marchSide(P, F0, add(F0, mul(n, 12)), 1);
            if (r === null) continue;
            const end = r.pl.at(-1)!, sc = Math.min(dist(F0, end), 120) - 0.5 * dist(end, G) + (r.joined ? 10 : 0);
            if (bestC === null || sc > bestC.score) bestC = { pts: r.pl, joined: r.joined, score: sc, P };
          }
        }
        if (bestC !== null) break;
      }
      tCand += performance.now() - tg1;
      if (bestC === null) { failedGaps.push(G); gapFail++; continue; }
      const S: Street = { id: `S${nSide++}`, pl: bestC.pts, w: SIDE_W, cls: "street", role: "side-street" };
      addStreet(S); sideList.push({ id: S.id, F: bestC.P, joined: bestC.joined, sgen: 1 }); gapMade++;
      if (bestC.joined) sideJoined++; else sideDead++;
      mkSideFaces(S, 0, bestC.pts[1]!, 1);
      return;
    }
  };
  let precinct: Plot | null = null;
  let iters = 0;
  for (const f of faces) {
    if (precinct !== null || f.kind !== "ribbon") continue;
    const L = f.cum.at(-1)!;
    for (const off of [0, 30, 60]) {
      const u0 = f.dir > 0 ? off : L - off - 54;
      if (u0 < 0 || u0 + 54 > L) continue;
      const mid = posAt(f, u0 + 27).p;
      if (dist(mid, M) < 90 || dist(mid, M) > 260) continue;
      const [sl, sh] = segOf(f, u0 + 27);
      const A = posAt(f, u0).p, B = posAt(f, u0 + 54).p, nn = normalAt(f, u0 + 27, sl, sh);
      for (const dd of [46, 38, 30]) {
        const qd: Vec[] = [A, B, add(B, mul(nn, dd)), add(A, mul(nn, dd))];
        if (blocked(qd)) continue;
        precinct = { id: "precinct0", series: f.id, rank: 2, quad: qd, front: [A, B], sides: [nn, nn], depth: dd, unit: "u:precinct", kind: "precinct", box: boxOf(qd), corner: false };
        plots.push(precinct); pgrid.add(precinct);
        f.cursor = f.dir > 0 ? u0 + 54 + GAPH : u0 - GAPH;
        break;
      }
      if (precinct !== null) break;
    }
  }
  while (plots.length < target && iters++ < 600) {
    if (iters % Number(process.env['GAP_EVERY'] ?? Math.round(target / 100)) === 0 && gapPasses < 60 && process.env["NOGAP"] === undefined) gapFill();
    let best: Face | null = null, bs = -Infinity;
    for (const f of faces) {
      if (f.done) continue;
      const sc = score(f);
      if (sc > bs + 1e-9 || (Math.abs(sc - bs) <= 1e-9 && best !== null && f.id < best.id)) { best = f; bs = sc; }
    }
    if (best !== null && bs < -30 && RC < 3) { RC += 0.05; iters--; if (process.env['DBG']) console.error('RC', RC.toFixed(1), 'lots', lotCount); continue; }
    if (best === null || bs < -30) break;
    const f = best;
    const { lo, hi } = chunkOf(f);
    const L = f.cum.at(-1)!;
    // precinct: once a quarter of the target is built, the next rank-2 ribbon chunk near the market gets a churchyard
    const lo2 = lo, hi2 = hi;
    const before = plots.length;
    const budget = target - lotCount;
    let okPend = true;
    if (f.pend) {
      const cS = clearLine(f.pend.S.pl, 7), cC = f.pend.conn.map((c) => clearLine(c.pl, LANE_W, 7));
      okPend = cS && cC.every(Boolean); if (process.env['DBG']) console.error('pend', f.id, cS, cC.join());
      if (okPend) { addStreet(f.pend.S); for (const c of f.pend.conn) addStreet(c); }
    }
    if (hi2 - lo2 > 8 && okPend) buildChunk(f, lo2, hi2, budget, f.dir > 0 ? lo > 0 : hi < L, f.dir > 0 ? hi < L : lo > 0);
    if (f.pend && okPend && plots.length > before) {
      const og = mkFace(`g${f.laneId}`, `u:${f.laneId}`, "backstreet", f.pend.outer, f.pend.outer.map(() => 2), f.pend.outer.map(() => f.pend!.S.id), 1, Infinity);
      og.precinctOK = false; og.gen = f.gen;
    }
    if (f.pend && (!okPend || plots.length === before)) { f.pend.S.role = "dropped"; }
    f.built += plots.length - before;
    if (process.env['DBG']) console.error(f.id, f.kind, f.gen, Math.round(lo), Math.round(hi), 'L', Math.round(L), 'added', plots.length - before, 'sc', bs.toFixed(2), 'dM', Math.round(dist(posAt(f, (lo + hi) / 2).p, M)));
    if (f.ch === Infinity) f.done = true; else { f.cursor = f.dir > 0 ? hi : lo; if ((f.dir > 0 && hi >= L - 1) || (f.dir < 0 && lo <= 1)) f.done = true; }
    if (plots.length === before && f.ch !== Infinity) { /* nothing fit: this chunk is blocked, stop the face */ f.done = true; }
    // plots counted as lots: kind plot only
    if (lotCount >= target) break;
  }
  T["growth"] = Math.round(performance.now() - t0); t0 = performance.now();
  // prune side streets the lot target left without plots; trim an unused tail (unless another street meets it)
  let sideDropped = 0, sideTrimmed = 0;
  for (const S of streets.slice()) {
    if (S.role !== "side-street") continue;
    const mine = plots.filter((q) => q.series === `${S.id}L` || q.series === `${S.id}R`);
    if (mine.length === 0) {
      const meta = sideMeta.get(S.id);
      if (meta !== undefined) { S.pl = [...S.pl.filter((v, i) => i <= 1 || dist(v, meta.F) <= meta.tB - 1), meta.B]; S.cls = "lane"; S.w = LANE_W; S.role = "cross-lane"; } else { S.role = "dropped"; streets.splice(streets.indexOf(S), 1); }
      sideDropped++; continue;
    }
    let far = 0;
    for (const q of mine) for (const v of q.quad) { const c = closestOn(v, S.pl); let u = 0; for (let i = 1; i <= c.i; i++) u += dist(S.pl[i - 1]!, S.pl[i]!); u += dist(S.pl[c.i]!, c.pt); far = Math.max(far, u); }
    const total = plLen(S.pl);
    if (total - far < 14) continue;
    const cut = resample(S.pl, 2); const keep = cut.filter((_, i) => i * 2 <= far + 8);
    const tail = cut.slice(keep.length);
    if (streets.some((o) => o !== S && tail.some((v) => dist(v, o.pl[0]!) < 6 || dist(v, o.pl.at(-1)!) < 6))) continue;
    if (keep.length > 4) { S.pl = keep; sideTrimmed++; }
  }
  segs.length = 0;
  for (const s of streets) for (let i = 1; i < s.pl.length; i++) segs.push({ a: s.pl[i - 1]!, b: s.pl[i]!, r: s.w / 2, box: boxOf([s.pl[i - 1]!, s.pl[i]!], s.w), street: s.id });
  const lots = plots.filter((q) => q.kind === "plot");
  // promote lanes whose far side got plots to streets
  const promoted = new Set<string>();
  for (const f of faces) if (f.laneId !== undefined && f.built > 0) promoted.add(f.laneId);

  const bySeriesAll = (L: Plot[]): Map<string, Plot[]> => { const m = new Map<string, Plot[]>(); for (const q of L) (m.get(q.series) ?? m.set(q.series, []).get(q.series)!).push(q); return m; };
  // ---------------- backland raster ----------------
  const CELL = 4;
  const all = plots.flatMap((q) => q.quad);
  const bb = boxOf(all, 40);
  const nx = Math.ceil((bb.x1 - bb.x0) / CELL), ny = Math.ceil((bb.y1 - bb.y0) / CELL);
  const occ = new Uint8Array(nx * ny); // 1 plot, 2 street, 3 market/water, 4 precinct
  const cellC = (i: number, j: number): Vec => [bb.x0 + (i + 0.5) * CELL, bb.y0 + (j + 0.5) * CELL];
  const cellRange = (b: Box): [number, number, number, number] => [Math.max(0, Math.floor((b.x0 - bb.x0) / CELL)), Math.min(nx - 1, Math.floor((b.x1 - bb.x0) / CELL)), Math.max(0, Math.floor((b.y0 - bb.y0) / CELL)), Math.min(ny - 1, Math.floor((b.y1 - bb.y0) / CELL))];
  for (const q of plots) { const [i0, i1, j0, j1] = cellRange(q.box); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (pip(cellC(i, j), q.quad)) occ[j * nx + i] = q.kind === "precinct" ? 4 : 1; }
  for (const s of segs) { const [i0, i1, j0, j1] = cellRange({ x0: s.box.x0, y0: s.box.y0, x1: s.box.x1, y1: s.box.y1 }); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (!occ[j * nx + i] && ptSeg(cellC(i, j), s.a, s.b) < s.r + 1.5) occ[j * nx + i] = 2; }
  { const [i0, i1, j0, j1] = cellRange(boxOf(mRing)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (pip(cellC(i, j), mRing)) occ[j * nx + i] = 3; }
  if (discRing.length) { const [i0, i1, j0, j1] = cellRange(boxOf(discRing)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (pip(cellC(i, j), discRing)) occ[j * nx + i] = 3; }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (!occ[j * nx + i] && site.waterDist(cellC(i, j), 3) < 1.5) occ[j * nx + i] = 3;
  // near-plot mask (within 28 m of a plot cell): the backland we label; further out is open country
  const near = new Uint8Array(nx * ny);
  const RN = 7;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (occ[j * nx + i] === 1 || occ[j * nx + i] === 4) { for (let b = Math.max(0, j - RN); b <= Math.min(ny - 1, j + RN); b++) for (let a = Math.max(0, i - RN); a <= Math.min(nx - 1, i + RN); a++) if ((a - i) ** 2 + (b - j) ** 2 <= RN * RN) near[b * nx + a] = 1; }
  const comp = new Int32Array(nx * ny).fill(-1);
  interface Back { cells: number[]; edge: boolean; prec: boolean }
  const backs: Back[] = [];
  for (let c0 = 0; c0 < nx * ny; c0++) {
    if (occ[c0] || !near[c0] || comp[c0] >= 0) continue;
    const id = backs.length, B: Back = { cells: [], edge: false, prec: false };
    const st = [c0]; comp[c0] = id;
    while (st.length) {
      const c = st.pop()!; B.cells.push(c);
      const i = c % nx, j = (c - i) / nx;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= nx || b >= ny) { B.edge = true; continue; }
        const cc = b * nx + a;
        if (occ[cc] === 4) B.prec = true;
        if (!occ[cc] && !near[cc]) B.edge = true;
        if (!occ[cc] && near[cc] && comp[cc] < 0) { comp[cc] = id; st.push(cc); }
      }
    }
    backs.push(B);
  }
  const backTypes: Record<string, number> = {};
  const backLots: { ring: Vec[]; type: string }[] = [];
  for (const B of backs) {
    const A = B.cells.length * CELL * CELL;
    if (A < 30) continue;
    const type = B.prec ? "precinct" : A < 500 ? "yard" : B.edge ? "orchard" : A < 2500 ? "garden" : "close";
    backTypes[type] = (backTypes[type] ?? 0) + A;
    if (type === "orchard" && A > 4000) continue; // open country round the town: counted, not drawn
    const set = new Set(B.cells);
    for (const c of B.cells) { const i = c % nx, j = (c - i) / nx; if (set.has(c - 1) && i > 0) continue; let e = i; while (e + 1 < nx && set.has(j * nx + e + 1)) e++; backLots.push({ type, ring: [[bb.x0 + i * CELL, bb.y0 + j * CELL], [bb.x0 + (e + 1) * CELL, bb.y0 + j * CELL], [bb.x0 + (e + 1) * CELL, bb.y0 + (j + 1) * CELL], [bb.x0 + i * CELL, bb.y0 + (j + 1) * CELL]] }); }
  }
  T["backland"] = Math.round(performance.now() - t0); t0 = performance.now();

  // ---------------- F3c metrics: widest gap inside the built envelope, strips, parallel runs ----------------
  const hull = ((pts0: Vec[]): Vec[] => {
    const P = pts0.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const H: Vec[] = [];
    for (const half of [0, 1]) { const st = H.length; for (const v of half === 0 ? P : P.slice().reverse()) { while (H.length >= st + 2 && cross(sub(H.at(-1)!, H.at(-2)!), sub(v, H.at(-1)!)) <= 0) H.pop(); H.push(v); } H.pop(); }
    return H;
  })(lots.map((q) => centroid(q.quad)));
  const dt = new Float32Array(nx * ny).fill(1e9);
  for (let c = 0; c < nx * ny; c++) if (occ[c]) dt[c] = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = j * nx + i; let v = dt[c]!; if (i > 0) v = Math.min(v, dt[c - 1]! + 1); if (j > 0) v = Math.min(v, dt[c - nx]! + 1); if (i > 0 && j > 0) v = Math.min(v, dt[c - nx - 1]! + 1.414); if (i + 1 < nx && j > 0) v = Math.min(v, dt[c - nx + 1]! + 1.414); dt[c] = v; }
  for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const c = j * nx + i; let v = dt[c]!; if (i + 1 < nx) v = Math.min(v, dt[c + 1]! + 1); if (j + 1 < ny) v = Math.min(v, dt[c + nx]! + 1); if (i + 1 < nx && j + 1 < ny) v = Math.min(v, dt[c + nx + 1]! + 1.414); if (i > 0 && j + 1 < ny) v = Math.min(v, dt[c + nx - 1]! + 1.414); dt[c] = v; }
  let gapMax = 0, gapAt: Vec = M;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const d = dt[j * nx + i]! * CELL; if (d > gapMax && pip(cellC(i, j), hull)) { gapMax = d; gapAt = cellC(i, j); } }
  const nearDepths = lots.filter((q) => dist(centroid(q.quad), gapAt) < 80).map((q) => q.depth).sort((a, b) => a - b);
  const gapDepth = nearDepths[nearDepths.length >> 1] ?? 30;
  // strips: consecutive plots of one series with a 1-15 m hole between their fronts and no street there
  let stripN = 0, stripLen = 0;
  for (const Sx of bySeriesAll(lots).values()) for (let i = 1; i < Sx.length; i++) {
    const a = Sx[i - 1]!, b = Sx[i]!; const g = Math.min(dist(a.front[1], b.front[0]), dist(a.front[0], b.front[1]));
    if (g < 1 || g > 15) continue;
    const mid = dist(a.front[1], b.front[0]) < dist(a.front[0], b.front[1]) ? mul(add(a.front[1], b.front[0]), 0.5) : mul(add(a.front[0], b.front[1]), 0.5);
    let st = false; for (const sg of sgrid.query({ x0: mid[0] - 12, y0: mid[1] - 12, x1: mid[0] + 12, y1: mid[1] + 12 })) if (ptSeg(mid, sg.a, sg.b) < 12) { st = true; break; }
    if (!st) { stripN++; stripLen += g; if (process.env['DBG']) console.error('strip', a.id, b.id, g.toFixed(1), Math.round(mid[0]), Math.round(mid[1])); }
  }
  // longest run of parallel streets along a transect from the market without a cross street (rays every 5 deg)
  let maxRun = 0;
  const bigStreets = streets.filter((s) => s.cls !== "lane" && s.role !== "dropped");
  for (let a = 0; a < 72; a++) {
    const dir: Vec = [Math.cos((a * Math.PI) / 36), Math.sin((a * Math.PI) / 36)];
    const hits: { t: number; tg: Vec }[] = [];
    for (const s of bigStreets) for (let i = 1; i < s.pl.length; i++) { const x = segX(M, add(M, mul(dir, 900)), s.pl[i - 1]!, s.pl[i]!); if (x !== null) hits.push({ t: dist(x, M), tg: sub(s.pl[i]!, s.pl[i - 1]!) }); }
    hits.sort((p, q) => p.t - q.t);
    let run = 0, ref: Vec | null = null;
    for (const h of hits) { if (ref !== null && Math.min(angDeg(ref, h.tg), 180 - angDeg(ref, h.tg)) < 30) run++; else { run = 1; ref = h.tg; } maxRun = Math.max(maxRun, run); }
  }
  // ---------------- metrics ----------------
  const mA = area(mRing);
  let pairs = 0, par = 0;
  const bySeries = new Map<string, Plot[]>();
  for (const q of lots) (bySeries.get(q.series) ?? bySeries.set(q.series, []).get(q.series)!).push(q);
  for (const S of bySeries.values()) for (let i = 1; i < S.length; i++) { const a = S[i - 1]!, b = S[i]!; if (dist(a.front[1], b.front[0]) > 0.5 && dist(a.front[0], b.front[1]) > 0.5) continue; pairs++; if (angDeg(a.sides[1], b.sides[1]) <= 5 && angDeg(a.sides[0], a.sides[1]) <= 5) par++; }
  // street length per ha in the core: disc r=200 and 300 round the market, streets = routes + promoted lanes + cross lanes through them; +alleys = all
  const lenIn = (r: number, pred: (s: Street) => boolean): number => { let t = 0; for (const s of streets) { if (!pred(s)) continue; const q = resample(s.pl, 1); for (let i = 1; i < q.length; i++) if (dist(q[i]!, M) < r) t += dist(q[i - 1]!, q[i]!); } return t; };
  const isStreet = (s: Street): boolean => s.role === "route" || s.role === "trunk" || s.role === "promoted-lane" || s.role === "side-street" || s.role === "quay";
  const dens = (r: number): { streets: number; withAlleys: number } => { const ha = (Math.PI * r * r) / 1e4; return { streets: Math.round(lenIn(r, isStreet) / ha), withAlleys: Math.round(lenIn(r, () => true) / ha) }; };
  // hooks and dead-end stubs on lanes / cross lanes
  let hooks = 0, stubs = 0;
  const touches = (v: Vec, self: Street): boolean => {
    if (closestOn(v, mRing.concat([mRing[0]!])).d < 1.5) return true;
    for (const s of streets) { if (s === self) continue; if (closestOn(v, s.pl).d < 1.2) return true; }
    return false;
  };
  const stubList: string[] = [];
  for (const s of streets) {
    if (s.role !== "back-lane" && s.role !== "cross-lane" && s.role !== "promoted-lane" && s.role !== "side-street") continue;
    if (turnOver(resample(s.pl, 2), 15, 60)) { hooks++; stubList.push(`HOOK ${s.id}/${s.role}/n${s.pl.length}@${Math.round(s.pl[0]![0])},${Math.round(s.pl[0]![1])}`); }
    for (const v of [s.pl[0]!, s.pl.at(-1)!]) if (!touches(v, s) && s.role !== "side-street") { stubs++; stubList.push(`${s.id}@${Math.round(v[0])},${Math.round(v[1])}`); }
  }
  const d1 = lots.filter((q) => q.rank === 1).map((q) => q.depth).sort((a, b) => a - b);
  const ws = lots.flatMap((q) => dist(q.front[0], q.front[1])).sort((a, b) => a - b);
  report = {
    ...report, nSiteRoutes: R.length, invented: inventedInfo, arc: arcInfo, form, meetDeg: Math.round(meetDeg), culture, target, lots: lots.length, lotsPct: +((100 * lots.length) / target).toFixed(1), iters,
    marketPlots, marketM2: Math.round(mA), m2PerInh: +(mA / P).toFixed(2), widthMed: +(ws[ws.length >> 1] ?? 0).toFixed(1),
    clipped: clippedPlots, skipped, faces: faces.length, lanes: nLane, promoted: promoted.size, cross: nCross,
    precinct: precinct !== null, rank1DepthMed: +(d1[d1.length >> 1] ?? 0).toFixed(1), rank1N: d1.length, promShare: +(promoted.size / Math.max(1, nLane)).toFixed(2), RCfinal: +RC.toFixed(1), dens200: dens(200), dens300: dens(300), hooks, stubs, stubList: stubList.slice(0, 8), parallelPct: +((100 * par) / Math.max(1, pairs)).toFixed(1),
    tGap: [Math.round(tRaster), Math.round(tCand)], sideStreets: nSide - sideDropped, sideDropped, sideTrimmed, gapMade, gapFail, gapPasses, sideJoined, sideDead, promoRefused, gapMaxM: Math.round(gapMax), gapBlockDepth: +gapDepth.toFixed(1), gapOK: gapMax <= 2 * gapDepth, stripN, stripLen: Math.round(stripLen), maxParallelRun: maxRun, r90R0: +(lots.map((q) => dist(centroid(q.quad), M)).sort((a, b) => a - b)[Math.floor(lots.length * 0.9)]! / R0).toFixed(2),
    backM2: Object.fromEntries(Object.entries(backTypes).map(([k2, v]) => [k2, Math.round(v)])),
    extentM: Math.round(2 * Math.max(...lots.map((q) => dist(centroid(q.quad), M)))), r90: Math.round(lots.map((q) => dist(centroid(q.quad), M)).sort((a, b) => a - b)[Math.floor(lots.length * 0.9)]!), R0: Math.round(R0),
  };
  const bx = boxOf(all, 30);
  VIEW = [(bx.x0 + bx.x1) / 2, (bx.y0 + bx.y1) / 2]; VIEWR = Math.max(bx.x1 - bx.x0, bx.y1 - bx.y0) / 2;

  // ---------------- emit ----------------
  const nodes: StreetNode[] = [], edges: StreetEdge[] = [];
  const nodeAt = new Map<string, string>();
  const nodeFor = (v: Vec): string => {
    const key = `${Math.round(v[0] * 10)},${Math.round(v[1] * 10)}`;
    let id = nodeAt.get(key);
    if (id === undefined) { id = ctx.ids.next("streetNodes"); nodeAt.set(key, id); nodes.push({ id, layer: ctx.layer.id, origin: "generated", at: v }); }
    return id;
  };
  for (const s of streets) edges.push({ id: ctx.ids.next("streetEdges"), layer: ctx.layer.id, origin: "generated", from: nodeFor(s.pl[0]!), to: nodeFor(s.pl.at(-1)!), class: s.cls, path: s.pl, widthM: s.w, tags: { role: s.role } } as StreetEdge);
  const lotsOut: unknown[] = [];
  const blk = ctx.ids.next("blocks"), fe = edges[0]!.id;
  const lot = (ring: Vec[], use: string, tags: Record<string, string>): void => { lotsOut.push({ id: ctx.ids.next("lots"), layer: ctx.layer.id, origin: "generated", area: { outer: ring }, block: blk, frontage: fe, use, buildings: "derived", density: 0, tags }); };
  lot(mRing, "open", { role: "market" });
  for (const b of backLots) lot(b.ring, b.type === "yard" || b.type === "garden" ? "yard" : "open", b.type === "yard" || b.type === "garden" ? { garden: "1", backland: b.type } : { backland: b.type });
  for (const q of plots) lot(q.quad, q.kind === "precinct" ? "religious" : q.rank === 1 ? "commercial" : "residential", { series: q.series });
  return { entities: { streetNodes: nodes, streetEdges: edges, lots: lotsOut, blocks: [{ id: blk, layer: ctx.layer.id, origin: "generated", area: { outer: [[-9e3, -9e3], [-8999, -9e3], [-8999, -8999]] } }] } as never, demolish: [] };
}

const reg = registerBuiltins(createRegistries());
registerLayers(reg);
reg.invariants.clear?.();
const orig = reg.strategies.get("organic.streets")!;
reg.strategies.set("organic.streets", { ...orig, generate: (ctx: LayerContext) => spikeGenerate(ctx) } as never);
const t0 = performance.now();
const res = generate({ preset, seed }, { registries: reg });
const total = Math.round(performance.now() - t0);
if (!res.ok) { console.log(`${preset} ${seed} REFUSED`, JSON.stringify(res).slice(0, 600)); process.exit(1); }
const H = Math.min(900, VIEWR + 10);
const svg = debugSvg(res.model as never, { px: 1600, buildings: false, title: `${preset} ${seed} F3c: whole town, ${String(report["lots"])} lots (target ${String(report["target"])})`, view: { minX: VIEW[0] - H, maxX: VIEW[0] + H, minY: VIEW[1] - H, maxY: VIEW[1] + H } } as never);
writeFileSync(`${outDir}${preset}-${seed}.svg`, svg);
{ const m = res.model as any; const lots = (Object.values(m.lots) as any[]).filter((l) => l.area !== undefined && l.tags?.role !== "market" && l.area.outer[0][0] > -8000 && l.use !== "open" && l.use !== "yard");
  const mk = (Object.values(m.lots) as any[]).find((l) => l.tags?.role === "market"); const c = mk ? mk.area.outer.reduce((a: number[], v: number[]) => [a[0] + v[0] / mk.area.outer.length, a[1] + v[1] / mk.area.outer.length], [0, 0]) : VIEW;
  writeFileSync(`${outDir}graph-${preset}-${seed}.json`, JSON.stringify({ name: `F3c-${preset}-${seed}`, centre: c, streets: (Object.values(m.streetEdges) as any[]).filter((e) => e.path.length > 1).map((e) => ({ cls: e.class, role: e.tags?.role, pl: e.path })), plots: lots.map((l) => l.area.outer) })); }
console.log(JSON.stringify({ preset, seed, totalMs: total, T, ...report }));
