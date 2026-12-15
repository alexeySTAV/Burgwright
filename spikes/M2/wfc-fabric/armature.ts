// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — docs/research/generation-approach.md §4.2 (frontage-first growth loop; Conzen burgage series). Spike M2/frontage-first F3c.
// G-AP1: copy of f3c-export.ts (itself F3c) + curved multi-route armature, fossil arc, side-street marching off in crossAt.
// W1 armature dump: gap1.ts lines 1-421 (fossil arc disabled), then writes arm-<preset>-<seed>.json and exits.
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
const [preset = "town", seed = "s0", outDir = new URL("out/W1a/", import.meta.url).pathname] = process.argv.slice(2);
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


const worstTurn = (p: readonly Vec[]): number => { let w = 0; for (let i = 0; i + 5 < p.length; i++) w = Math.max(w, angDeg(sub(p[i + 2]!, p[i]!), sub(p[i + 5]!, p[i + 3]!))); return w; };
/** W1a: heat-flow smoothing of a 10 m resample, ends and pinned points fixed, drift from the input capped (follows the terrain the input followed). */
function shapeRoute(pl: readonly Vec[], pin: (v: Vec) => boolean, minPasses: number, maxDisp: number, maxTurn = 45): Vec[] {
  const o = removeLoops(resample(pl, 10)); let p = o.map((v) => v);
  if (p.length < 4) return p;
  const fixed = p.map((v, i) => i === 0 || i === p.length - 1 || pin(v));
  for (let it = 0; it < 600; it++) {
    p = p.map((v, i) => { if (fixed[i]) return v; const t: Vec = [0.25 * p[i - 1]![0] + 0.5 * v[0] + 0.25 * p[i + 1]![0], 0.25 * p[i - 1]![1] + 0.5 * v[1] + 0.25 * p[i + 1]![1]]; return closestOn(t, o).d > maxDisp ? v : t; });
    if (it >= minPasses && worstTurn(p) <= maxTurn) break;
  }
  return p;
}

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

  const Rold = routes.slice().sort((a, b) => a.frameNode - b.frameNode).map((r) => smooth(resample([...r.pl].reverse(), 2), 4, 3));
  if (Rold.length < 2) throw new Error("need 2 routes");
  // W1a: shape the routes (pins: ends and points within 8 m of water so bridge crossings stay); routes 0 and 1 keep their shared trunk
  const pinW = (v: Vec): boolean => site.waterDist(v, 30) < 8;
  const shapeR = (pl: Vec[]): Vec[] => resample(shapeRoute(pl, pinW, 24, 60, 40), 2);
  const R: Vec[][] = [shapeR(Rold[0]!)];
  { // route 1: reuse route 0's shaped trunk up to 20 m before the split, shape only the tail
    let k0 = 0; while (k0 < Math.min(Rold[0]!.length, Rold[1]!.length) - 1 && closestOn(Rold[0]![k0]!, Rold[1]!).d < 1.5) k0++;
    const kk = Math.max(0, k0 - 15); const ci = closestOn(Rold[1]![kk]!, R[0]!);
    const tail = Rold[1]!.slice(kk); tail[0] = R[0]![ci.i]!;
    R.push(kk === 0 && k0 === 0 ? shapeR(Rold[1]!) : resample([...R[0]!.slice(0, ci.i), ...shapeRoute(tail, pinW, 24, 60, 40)], 2));
  }
  for (const r of Rold.slice(2)) R.push(shapeR(r));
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
      if (false as boolean && bestC !== null) {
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
    // ---------------- W1a: invented local roads only where they connect two things (market -> route, market -> quay), shaped like the routes ----------------
    const angGap = (a: number, b: number): number => { const d = Math.abs(a - b) % (2 * Math.PI); return Math.min(d, 2 * Math.PI - d); };
    const roadBearings = (): number[] => {
      const bs: number[] = [];
      for (const st of streets) {
        if (st.role !== "route" && st.role !== "trunk" && st.role !== "local-road") continue;
        for (let i = 1; i < st.pl.length; i++) {
          const d0 = dist(st.pl[i - 1]!, M) - 100, d1 = dist(st.pl[i]!, M) - 100; if (d0 * d1 > 0 || d0 === d1) continue;
          const q = st.pl[i]!; const b = Math.atan2(q[1] - M[1], q[0] - M[0]); if (!bs.some((x) => angGap(x, b) < 0.26)) bs.push(b);
        }
      }
      return bs;
    };
    const ringNearest = (q: Vec): Vec => { let S: Vec = mRing[0]!, bd = Infinity; for (const v of mRing) { const d = dist(v, q); if (d < bd) { bd = d; S = v; } } return S; };
    const routeStreets = streets.filter((x) => x.role === "route" || x.role === "trunk");
    const through = (wps: Vec[]): Vec[] | null => { let all: Vec[] = []; for (let i = 1; i < wps.length; i++) { const pth = dijkstra(wps[i - 1]!, wps[i]!); if (!pth) return null; all = all.concat(pth.slice(0, -1)); } all.push(wps.at(-1)!); return all; };
    const okLocal = (pl: Vec[]): boolean => pl.length >= 12 && !pl.some((v) => site.waterDist(v, 30) < 2) && worstTurn(pl) <= 45;
    let nInv = 0;
    const commit = (id: string, kind: string, pl: Vec[], merged: string | null): boolean => {
      if (!okLocal(pl)) return false;
      const S2: Street = { id, pl, w: 6, cls: "street", role: "local-road" };
      addStreet(S2); halve(pl);
      inventedInfo.push({ id, kind, dest: pl.at(-1)!, mergedAt: merged, lenM: Math.round(plLen(pl)) });
      return true;
    };
    const bezier = (p0: Vec, p1: Vec, p2: Vec, p3: Vec): Vec[] => { const o: Vec[] = []; for (let i = 0; i <= 60; i++) { const t = i / 60, u = 1 - t; o.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]); } return resample(o, 2); };
    // link: route A (~110 m out) -> route B (~270 m out) across a gap of 50-130 deg between neighbouring approach roads; bulges away from the market
    const cross = (a: Vec, b: Vec, skip: Set<string>): boolean => { for (const st of streets) { if (skip.has(st.id)) continue; for (let i = 1; i < st.pl.length; i++) if (segX(a, b, st.pl[i - 1]!, st.pl[i]!) !== null) return true; } return false; };
    const nLinks = roadBearings().length >= 4 ? 0 : roadBearings().length >= 3 ? 1 : 1;
    for (let j = 0; j < nLinks; j++) {
      const bs = roadBearings().sort((a, b) => a - b);
      const gaps: { i: number; w: number }[] = bs.map((b, i) => ({ i, w: (bs[(i + 1) % bs.length]! + (i + 1 === bs.length ? 2 * Math.PI : 0)) - b })).filter((g) => g.w >= (50 * Math.PI) / 180 && g.w <= (130 * Math.PI) / 180).sort((a, b) => b.w - a.w);
      let done = false;
      for (const g of gaps) for (const flip of [0, 1]) {
        if (done) break;
        const bA = flip ? bs[g.i]! + g.w : bs[g.i]!, bB = flip ? bs[g.i]! : bs[g.i]! + g.w;
        const pick = (bear: number, rd: number): { st: Street; q: Vec } | null => { let best: { st: Street; q: Vec; sc: number } | null = null; for (const st of routeStreets) for (const v of st.pl) { const d = dist(v, M); if (Math.abs(d - rd) > 12) continue; const sc = -angGap(Math.atan2(v[1] - M[1], v[0] - M[0]), bear) - Math.abs(d - rd) / 400; if (best === null || sc > best.sc) best = { st, q: v, sc }; } return best !== null && best.sc > -0.3 ? best : null; };
        const A = pick(bA, 110), B = pick(bB, Math.min(270, 0.85 * R0 + 30)); if (A === null || B === null || A.st.id === B.st.id) continue;
        const Ld = dist(A.q, B.q), mid = mul(add(A.q, B.q), 0.5);
        let nv = nrm(left(sub(B.q, A.q))); if (dot(nv, sub(mid, M)) < 0) nv = mul(nv, -1);
        const line = bezier(A.q, add(add(A.q, mul(sub(B.q, A.q), 0.33)), mul(nv, 0.1 * Ld)), add(add(A.q, mul(sub(B.q, A.q), 0.66)), mul(nv, 0.1 * Ld)), B.q);
        if (cross(line[3]!, line[line.length - 4]!, new Set([A.st.id, B.st.id])) || line.slice(3, -3).some((v, i, arr) => i > 0 && cross(arr[i - 1]!, v, new Set([A.st.id, B.st.id])))) continue;
        if (commit(`inv${nInv}`, "link", line, `${A.st.id}>${B.st.id}`)) { nInv++; done = true; }
      }
    }
    // quay road: market ring -> nearest bank point (only where water is near); straight if clear, else cost-grid path, shaped
    {
      let Q: Vec | null = null, bd = Infinity;
      for (let rho = 70; rho <= R0; rho += 10) for (let a = 0; a < 360; a += 5) { const q: Vec = [M[0] + rho * Math.cos((a * Math.PI) / 180), M[1] + rho * Math.sin((a * Math.PI) / 180)]; const w = site.waterDist(q, 30); if (w >= 6 && w <= 10 && rho < bd) { bd = rho; Q = q; } }
      if (Q !== null && bd < 0.9 * R0) {
        const S = ringNearest(Q); let pl = resample([S, Q], 2);
        if (!okLocal(pl)) { const pth = dijkstra(S, Q); if (pth) { pl = resample(shapeRoute(resample([S, ...pth.slice(1, -1), Q], 4), () => false, 30, 45), 2); pl[0] = S; pl[pl.length - 1] = Q; } }
        if (commit(`inv${nInv}`, "quay", pl, null)) nInv++;
      }
    }
  }
  const wp = (site.water as any).pieces.map((w: any) => w.poly as Vec[]);
  writeFileSync(`${outDir}arm-${preset}-${seed}.json`, JSON.stringify({ preset, seed, M, R0, P, frame: site.frame, mRing, form, streets: streets.map((x) => ({ id: x.id, role: x.role, w: x.w, pl: x.pl })), water: wp, invented: inventedInfo }));
  console.log(preset, seed, "armature ok", streets.length, "streets", wp.length, "water polys R0", Math.round(R0));
  process.exit(0);
}

const reg = registerBuiltins(createRegistries());
registerLayers(reg);
reg.invariants.clear?.();
const orig = reg.strategies.get("organic.streets")!;
reg.strategies.set("organic.streets", { ...orig, generate: (ctx: LayerContext) => spikeGenerate(ctx) } as never);
generate({ preset, seed }, { registries: reg });
