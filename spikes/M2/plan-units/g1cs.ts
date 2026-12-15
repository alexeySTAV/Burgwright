// SPDX-License-Identifier: GPL-3.0-or-later
// Spike M2/plan-units G1c-split (copy of g1bd.ts plus noseed sub-reasons and a face-division post-pass). Throwaway. Prologue (lines to the market + routes) copied from ../frontage-first/f3c.ts (our own code); the rest is new.
// Idea sources: docs/research/organic-town-methods.md section 9 (Courtat 2011, Barthelemy and Flammini 2008, Bulbul 2023, Weber 2009).
// Usage: node g1.ts <preset> <seed> [outdir]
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
const rot0 = (v: Vec, deg: number): Vec => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; };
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
const [preset = "town", seed = "s0", outDir = new URL("out/G1c-split/", import.meta.url).pathname] = process.argv.slice(2);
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
  const pieces: { street: Street; ref: string; pts: Vec[]; from: number }[] = []; // outward ribbon pieces, set below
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

  // =====================================================================================================
  // G1 body: armature (desire paths), then dated phases of plan units (seed, connector, atomic accept)
  // =====================================================================================================
  const tG = performance.now();
  { const tr = streets.find((x) => x.id === "trunk"); // the generated straight trunk stub: carry it out to the town edge as a wandering gate road
    if (tr) { let q = tr.pl.at(-1)!; let h = tan(tr.pl, tr.pl.length - 1, 6); const wr = rng("g1", "gate"); const ext: Vec[] = [];
      for (let i = 0; i < 80 && dist(q, M) < 1.35 * R0; i++) { h = nrm(rot0(h, wr.float(-5, 5) + (site.slope(add(q, mul(rot0(h, 30), 12))) < site.slope(add(q, mul(rot0(h, -30), 12))) ? 2 : -2))); q = add(q, mul(h, 6)); ext.push(q); }
      tr.pl.push(...ext); } }
  const BAND: Record<number, number> = { 1: 26, 2: 16, 3: 12 }; // provisional frontage band depth by rank (m)
  interface Meta { phase: number; unit: string; parent: string; rank: 1 | 2 | 3; targetable: boolean }
  const meta = new Map<string, Meta>();
  for (const s of streets) meta.set(s.id, { phase: 0, unit: "U0", parent: "-", rank: 2, targetable: true });
  meta.set("market", { phase: 0, unit: "U0", parent: "-", rank: 1, targetable: false });
  const bandOf = (sid: string): number => BAND[meta.get(sid)?.rank ?? 2]!;
  let G = new Grid<Seg>(32);
  const rebuild = (): void => {
    G = new Grid<Seg>(32);
    const put = (a: Vec, b: Vec, sid: string, w: number): void => G.add({ a, b, r: w / 2, box: boxOf([a, b], 1), street: sid });
    for (const s of streets) for (let i = 1; i < s.pl.length; i++) put(s.pl[i - 1]!, s.pl[i]!, s.id, s.w);
    for (let i = 0; i < mRing.length; i++) put(mRing[i]!, mRing[(i + 1) % mRing.length]!, "market", 0);
  };
  rebuild();
  const juncs: Vec[] = [];
  const qb = (p: Vec, r: number): Box => ({ x0: p[0] - r, y0: p[1] - r, x1: p[0] + r, y1: p[1] + r });
  const lenIn = (r: number): number => { let t = 0; for (const s of streets) { const q = resample(s.pl, 3); for (let i = 1; i < q.length; i++) if (dist(q[i]!, M) < r) t += dist(q[i - 1]!, q[i]!); } return t; };
  const dens = (r: number): number => lenIn(r) / ((Math.PI * r * r) / 1e4);
  const insertPt = (s: Street, p: Vec): void => {
    const c = closestOn(p, s.pl);
    if (dist(p, s.pl[c.i - 1]!) < 0.3 || dist(p, s.pl[c.i]!) < 0.3) return;
    s.pl.splice(c.i, 0, p);
  };
  const walk = (pl: readonly Vec[], i: number, pt: Vec, delta: number): Vec => { // move along pl from pt (segment ending at i) by delta metres
    let cur = pt, rem = Math.abs(delta);
    const step = delta >= 0 ? 1 : -1;
    let tgt = step > 0 ? i : i - 1;
    while (tgt >= 0 && tgt < pl.length) {
      const d = dist(cur, pl[tgt]!);
      if (d >= rem) return add(cur, mul(nrm(sub(pl[tgt]!, cur)), rem));
      rem -= d; cur = pl[tgt]!; tgt += step;
    }
    return cur;
  };
  const alongEnd = (s: Street, p: Vec): number => { const c = closestOn(p, s.pl); let a = 0; for (let i = 1; i < c.i; i++) a += dist(s.pl[i - 1]!, s.pl[i]!); a += dist(s.pl[c.i - 1]!, c.pt); return Math.min(a, plLen(s.pl) - a); };
  const juncOK = (p: Vec): boolean => !juncs.some((j) => dist(j, p) < 16);
  const inExtent = (q: Vec): boolean => dist(q, M) < 1.3 * R0;
  const tooSteep = 0.2;
  let nUnit = 0, nAcc = 0, nRef = 0;
  const refReasons: Record<string, number> = {};
  let lastWhy = ""; const why = (k: string): null => { lastWhy = k; refReasons[k] = (refReasons[k] ?? 0) + 1; return null; };
  const unitLog: { id: string; phase: number; ok: boolean; streets: string[] }[] = [];

  // ---------------- armature: desire paths over a cost grid; cost halves where a path has been used ----------------
  {
    const CELL = 10, ext = 1.25 * R0, n = Math.ceil((2 * ext) / CELL);
    const cost = new Float32Array(n * n);
    const lat: number[] = []; const nr = rng("g1", "noise"); for (let i = 0; i < 40 * 40; i++) lat.push(nr.next());
    const noise = (x: number, y: number): number => { const u = (x + 5000) / 70, v = (y + 5000) / 70; const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j; const g = (a: number, b: number): number => lat[(((a % 40) + 40) % 40) * 40 + (((b % 40) + 40) % 40)]!; const s = (t: number): number => t * t * (3 - 2 * t); return (g(i, j) * (1 - s(fu)) + g(i + 1, j) * s(fu)) * (1 - s(fv)) + (g(i, j + 1) * (1 - s(fu)) + g(i + 1, j + 1) * s(fu)) * s(fv); };
    const cxy = (ix: number, iy: number): Vec => [M[0] - ext + (ix + 0.5) * CELL, M[1] - ext + (iy + 0.5) * CELL];
    for (let iy = 0; iy < n; iy++) for (let ix = 0; ix < n; ix++) {
      const q = cxy(ix, iy);
      let c = 1 + 7 * Math.max(0, site.slope(q) - 0.03) + Number(process.env["NZ"] ?? 0.5) * noise(q[0], q[1]);
      if (site.waterDist(q, 6) < 4) c = 1e6;
      if (pip(q, mRing) || closestOn(q, mRing.concat([mRing[0]!])).d < 30) c *= 5;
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
    // arms: each route or trunk street split at its vertex nearest the market; an arm must reach the town edge
    type Arm = { s: Street; v: Vec[]; ang: number };
    const arms: Arm[] = [];
    for (const st of streets.filter((x) => x.role === "route" || x.role === "trunk")) {
      let iM = 0, bd = Infinity; st.pl.forEach((v, i) => { const d = dist(v, M); if (d < bd) { bd = d; iM = i; } });
      for (const v of [st.pl.slice(iM), st.pl.slice(0, iM + 1).reverse()]) {
        const far = v.find((q) => dist(q, M) >= 0.98 * R0); if (!far) continue;
        arms.push({ s: st, v, ang: Math.atan2(far[1] - M[1], far[0] - M[0]) });
      }
    }
    arms.sort((x, y) => x.ang - y.ang);
    const ptAtR = (v: Vec[], r: number): Vec | null => { for (const q of v) if (dist(q, M) >= r) return q; return null; };
    let nArm = 0;
    for (const frac of [0.5, 0.95]) for (let i = 0; i < arms.length; i++) {
      const a = arms[i]!, b = arms[(i + 1) % arms.length]!; if (a === b) continue;
      let gap = b.ang - a.ang; if (gap <= 0) gap += 2 * Math.PI;
      if (gap > Math.PI * 1.35 && arms.length > 2) continue;
      const A = ptAtR(a.v, frac * R0), B = ptAtR(b.v, frac * R0); if (!A || !B) continue;
      const path = dijkstra(A, B); if (!path) continue;
      const pl = smooth(resample([A, ...path.slice(1, -1), B], 4), 3, 4, true);
      pl[0] = A; pl[pl.length - 1] = B;
      let bad = false;
      for (let q = 1; q < pl.length && !bad; q++) { if (site.waterDist(pl[q]!, 3) < 1.5 || pip(pl[q]!, mRing)) bad = true; for (const sg of G.query(boxOf([pl[q - 1]!, pl[q]!], 1))) if (((sg.street !== a.s.id && sg.street !== b.s.id) || (dist(pl[q]!, A) > 12 && dist(pl[q]!, B) > 12)) && segX(pl[q - 1]!, pl[q]!, sg.a, sg.b) !== null) bad = true; }
      const reuse = pl.filter((v) => streets.some((s) => closestOn(v, s.pl).d < 6)).length / pl.length;
      if (bad || reuse > 0.5 || plLen(pl) < 60) { const k = "arm-" + (bad ? "cross" : "reuse"); refReasons[k] = (refReasons[k] ?? 0) + 1; continue; }
      const id = `arm${nArm++}`; const st: Street = { id, pl, w: 6, cls: "avenue", role: "armature" };
      meta.set(id, { phase: 0, unit: "U0", parent: a.s.id, rank: 2, targetable: true });
      insertPt(a.s, A); insertPt(b.s, B); streets.push(st); halve(pl); juncs.push(A, B); rebuild();
    }
    report = { ...report, armature: nArm };
  }
  const tArm = Math.round(performance.now() - tG);

  // ---------------- plan units (G1b): inside-out seeding, short units, Barthelemy connector (CONN=bez) or streamline (CONN=stream) ----------------
  interface Phase { ph: number; name: string; rmin: number; rmax: number; dens: number; maxUnits: number; rank: 2 | 3; omega: number; pPerp: number; mix: { lane: number; link: number; join: number }; cap: number; tube: [number, number]; lane: [number, number] }
  const KO = Number(process.env["KO"] ?? 0.4); const CLR = Number(process.env["CLR"] ?? 0.8 * KO);
  const LAM0 = Number(process.env["LAM0"] ?? 40); // burgage depth
  const PP = Number(process.env["PP"] ?? 0.9);
  const CONN = process.env["CONN"] ?? "bez";
  const PH: Phase[] = [
    { ph: 1, name: "early", rmin: 0.1, rmax: 0.55, dens: 220, maxUnits: 70, rank: 2, omega: 0.6, pPerp: PP, mix: { lane: 0.6, link: 0.3, join: 0.1 }, cap: 2.4 * LAM0, tube: [0.0, 0.3], lane: [25, 75] },
    { ph: 2, name: "middle", rmin: 0.1, rmax: 0.9, dens: 300, maxUnits: 120, rank: 3, omega: 0.6, pPerp: PP, mix: { lane: 0.3, link: 0.4, join: 0.3 }, cap: 2.2 * LAM0, tube: [0.0, 0.3], lane: [25, 60] },
    { ph: 3, name: "late", rmin: 0.6, rmax: 1.15, dens: 250, maxUnits: 40, rank: 3, omega: 0.5, pPerp: PP, mix: { lane: 0.3, link: 0.5, join: 0.2 }, cap: 2.4 * LAM0, tube: [0.3, 0.9], lane: [30, 80] },
    { ph: 4, name: "infill", rmin: 0.1, rmax: 0.95, dens: 340, maxUnits: 200, rank: 3, omega: 0.5, pPerp: PP, mix: { lane: 0.1, link: 0.3, join: 0.6 }, cap: 2.0 * LAM0, tube: [0.0, 0.2], lane: [20, 45] },
  ];
  const bez = (p0: Vec, p1: Vec, p2: Vec, p3: Vec, n: number): Vec[] => { const o: Vec[] = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; o.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]); } return o; };
  const excess = (p: Vec, bandNew: number): number => { let m = Infinity; for (const sg of G.query(qb(p, 100))) m = Math.min(m, ptSeg(p, sg.a, sg.b) - bandOf(sg.street)); return m - bandNew; };
  const dead: Vec[] = [];
  const potential = (p: Vec): number => {
    let mass = 0; for (const sg of G.query(qb(p, 90))) mass += dist(sg.a, sg.b);
    return 2.2 * (dist(p, M) / R0) - 1.0 * Math.min(1, mass / 700) + 3 * site.slope(p) + (site.waterDist(p, 30) < 25 ? 0.35 : 0);
  };
  const byId2 = (id: string): Street | undefined => byId.get(id) ?? streets.find((x) => x.id === id);
  const tmap = new Map<string, Street>(); for (const s of streets) tmap.set(s.id, s);
  const getSt = (id: string): Street | undefined => streets.find((x) => x.id === id);
  const edgeOK = (pl: Vec[], ends: string[], bandNew: number): boolean => {
    const L = plLen(pl); let a0 = 0;
    for (let i = 0; i < pl.length; i++) {
      const q = pl[i]!; if (i) a0 += dist(pl[i - 1]!, q); const rem = L - a0;
      if (!inExtent(q) || site.waterDist(q, 3) < 2.5 || site.slope(q) > tooSteep) { why("terrain"); return false; }
      if (i > 0 && pip(q, mRing)) { why("market"); return false; }
      for (const sg of G.query(qb(q, 50))) {
        if (ends.includes(sg.street)) { if (a0 > 24 && rem > 24 && ptSeg(q, sg.a, sg.b) < CLR * (bandOf(sg.street) + bandNew)) { why("hug"); return false; } continue; }
        if (ptSeg(q, sg.a, sg.b) < CLR * (bandOf(sg.street) + bandNew)) { why("clear"); return false; }
      }
      if (i > 0) for (const sg of G.query(boxOf([pl[i - 1]!, q], 1))) if (!ends.includes(sg.street) && segX(pl[i - 1]!, q, sg.a, sg.b) !== null) { why("cross"); return false; }
    }
    return true;
  };
  const visible = (a: Vec, b: Vec, okIds: string[]): boolean => { for (const sg of G.query(boxOf([a, b], 1))) if (!okIds.includes(sg.street) && segX(a, b, sg.a, sg.b) !== null) return false; return !pip(b, mRing); };
  const arrOK = (st: Street, P: Vec, dir: Vec): boolean => { const c = closestOn(P, st.pl); const tg = nrm(sub(st.pl[c.i]!, st.pl[c.i - 1]!)); const ang = angDeg(dir, tg), arr = Math.min(ang, 180 - ang); return arr >= 32 && alongEnd(st, P) >= 14 && juncOK(P) && closestOn(P, mRing.concat([mRing[0]!])).d >= 14; };
  const unitStreet = (uid: string, k: number, pl: Vec[], par: Street, ph: Phase, lane: boolean): Street => {
    const id = `${uid}.${k}`; const st: Street = { id, pl, w: lane ? 3.5 : 5, cls: lane ? "lane" : "street", role: "unit" };
    meta.set(id, { phase: ph.ph, unit: uid, parent: meta.get(par.id)!.unit, rank: ph.rank, targetable: true }); streets.push(st); return st;
  };
  // plain streamline tracer (CONN=stream): straight toward the goal, no jitter
  const traceTo = (S: Vec, goal: Vec, ph: Phase, bandNew: number): { pl: Vec[]; s: Street; P: Vec } | null => {
    let q = S, h = nrm(sub(goal, S)); const pl: Vec[] = [S];
    for (let step = 0; step < ph.cap / 4 + 4; step++) {
      let tx = 0, ty = 0, wsum = 0;
      for (const sg of G.query(qb(q, 70))) { const d = ptSeg(q, sg.a, sg.b); const t = nrm(sub(sg.b, sg.a)), nn = left(t); const best = Math.abs(dot(nn, h)) > Math.abs(dot(t, h)) ? nn : t; const w = 1 / (1 + (d / 28) ** 2); const sgn = dot(best, h) >= 0 ? 1 : -1; tx += sgn * best[0] * w; ty += sgn * best[1] * w; wsum += w; }
      const tg: Vec = wsum > 0 ? nrm([tx, ty]) : h, gd = nrm(sub(goal, q));
      h = nrm([h[0] + 0.1 * tg[0] + 0.22 * gd[0], h[1] + 0.1 * tg[1] + 0.22 * gd[1]]);
      const q2 = add(q, mul(h, 4));
      let hit: { x: Vec; sg: Seg } | null = null, hd = Infinity;
      for (const sg of G.query(boxOf([q, q2], 1))) { const x = segX(q, q2, sg.a, sg.b); if (x !== null && dist(x, q) < hd) { hd = dist(x, q); hit = { x, sg }; } }
      if (hit !== null) { if (hit.sg.street === "market" || !meta.get(hit.sg.street)!.targetable) return null; const st = getSt(hit.sg.street)!; if (!arrOK(st, hit.x, h)) { why("arr"); return null; } pl.push(hit.x); return { pl: pl.slice().reverse(), s: st, P: hit.x }; }
      pl.push(q2); q = q2;
    }
    return null;
  };
  let admWhy = "adm", curKind = "";
  const seedDraw: Record<string, number> = {}, seedDom: Record<string, number> = {};
  const trySeed = (ph: Phase, uid: string, bandNew: number, sampler: (r: Rng) => Vec | null, adm: (p: Vec, tube: number) => boolean): Vec | null => {
    let best: { p: Vec; U: number } | null = null; const loc: Record<string, number> = {};
    const bump = (k: string): void => { const kk = curKind + ":" + k; loc[kk] = (loc[kk] ?? 0) + 1; seedDraw[kk] = (seedDraw[kk] ?? 0) + 1; };
    for (let d = 0; d < 48; d++) {
      const r = rng("g1b", `p${ph.ph}`, uid, d); const p = sampler(r); if (p === null) { bump("nosample"); continue; }
      const tube = r.float(ph.tube[0], ph.tube[1]) * LAM0 * KO;
      if (site.waterDist(p, 20) < 14) { bump("water"); continue; }
      if (site.slope(p) > 0.16) { bump("slope"); continue; }
      if (pip(p, mRing)) { bump("marketring"); continue; }
      if (!inExtent(p)) { bump("extent"); continue; }
      if (dead.some((q) => dist(q, p) < 16)) { bump("blacklist"); continue; }
      admWhy = "adm"; if (!adm(p, tube)) { bump(admWhy); continue; }
      const U = potential(p) + 0.05 * r.next(); if (best === null || U < best.U) best = { p, U };
    }
    if (best === null) { why("noseed"); let bk = "", bv = -1; for (const [k, v] of Object.entries(loc)) if (v > bv) { bv = v; bk = k; } seedDom[bk] = (seedDom[bk] ?? 0) + 1; }
    return best === null ? null : best.p;
  };
  const radSampler = (ph: Phase) => (r: Rng): Vec => { const rad = R0 * (ph.rmin + r.next() * (ph.rmax - ph.rmin)), th = r.next() * 2 * Math.PI; return [M[0] + rad * Math.cos(th), M[1] + rad * Math.sin(th)]; };
  const laneSet = new Set<string>();
  const streetSampler = (ph: Phase) => (r: Rng): Vec | null => {
    const cand = streets.filter((s) => meta.get(s.id)!.targetable);
    for (let t = 0; t < 8; t++) { const s = cand[Math.floor(r.next() * cand.length)]!; const pts = resample(s.pl, 3).filter((q) => { const dm = dist(q, M) / R0; return dm >= ph.rmin && dm <= ph.rmax; }); if (pts.length) return pts[Math.floor(r.next() * pts.length)]!; }
    return null;
  };
  const accept = (uid: string, ph: Phase, out: { pl: Vec[]; par: Street; ends: { s: Street; P: Vec }[] }[], lane: boolean, extraJunc: Vec[] = []): void => {
    out.forEach((o, k) => unitStreet(uid, k, o.pl, o.par, ph, lane));
    for (const o of out) for (const e of o.ends) { insertPt(e.s, e.P); juncs.push(e.P); }
    juncs.push(...extraJunc); rebuild(); nAcc++; unitLog.push({ id: uid, phase: ph.ph, ok: true, streets: out.map((_, k) => `${uid}.${k}`) });
  };
  const unitLen: number[] = [];
  const unitKinds: Record<string, number> = {};
  // ---- link: seed in a gap, Barthelemy connector (visible feet, relative neighbourhood filter, shortest two + binomial extras) ----
  const reach = (p: Vec, cap: number): number => { let n = 0; for (const st of streets) { if (!meta.get(st.id)!.targetable) continue; const c = closestOn(p, st.pl); if (c.d <= cap && c.d >= 18 && alongEnd(st, c.pt) >= 18 && visible(p, c.pt, [st.id])) n++; } return n; };
  const tryLink = (ph: Phase, uid: string, rs: Rng): boolean => {
    const bandNew = BAND[ph.rank]!;
    const S = trySeed(ph, uid, bandNew, radSampler(ph), (p, tube) => { if (excess(p, bandNew) < tube) { admWhy = "tube"; return false; } if (reach(p, ph.cap) < 2) { admWhy = "reach>=2 streets within cap"; return false; } return true; });
    if (S === null) return false;
    // candidates: orthogonal projection (foot) on each street in reach, visible
    let cands = streets.filter((st) => meta.get(st.id)!.targetable).map((st) => { const c = closestOn(S, st.pl); return { s: st, P: c.pt, d: c.d, i: c.i }; })
      .filter((c) => c.d <= ph.cap && alongEnd(c.s, c.P) >= 18 && closestOn(c.P, mRing.concat([mRing[0]!])).d >= 14 && visible(S, c.P, [c.s.id]));
    // relative neighbourhood filter
    cands = cands.filter((c) => !cands.some((o) => o !== c && Math.max(dist(S, o.P), dist(c.P, o.P)) < dist(S, c.P) * 0.98));
    cands.sort((x, y) => x.d - y.d);
    if (cands.length < 2) { why("rng<2"); dead.push(S); return false; }
    const pick = (): { s: Street; P: Vec; d: number; i: number }[] => {
      const out = [cands[0]!];
      for (const c of cands.slice(1)) if (angDeg(sub(c.P, S), sub(out[0]!.P, S)) >= 55 && dist(c.P, out[0]!.P) >= 30) { out.push(c); break; }
      return out;
    };
    const sel = pick(); if (sel.length < 2) { why("no-second"); dead.push(S); return false; }
    for (const c of cands) if (!sel.includes(c) && sel.length < 3 && angDeg(sub(c.P, S), sub(sel[0]!.P, S)) >= 55 && angDeg(sub(c.P, S), sub(sel[1]!.P, S)) >= 55 && rs.chance(ph.omega * 0.5)) sel.push(c);
    // goals: shifted along the street for oblique arrival
    const goals = sel.map((c) => { if (rs.chance(ph.pPerp)) return c.P; const sgn = rs.chance(0.5) ? 1 : -1; const g = walk(c.s.pl, c.i, c.P, sgn * rs.float(0.35, 0.9) * c.d); return g; });
    const uA = nrm(sub(goals[0]!, S)), uB = nrm(sub(goals[1]!, S)); const T = nrm(sub(uA, uB));
    const edges: { pl: Vec[]; par: Street; ends: { s: Street; P: Vec }[] }[] = [];
    for (let k = 0; k < sel.length; k++) {
      const c = sel[k]!, g = goals[k]!; const dd = dist(S, g);
      let pl: Vec[]; let P = g;
      const perp = dist(g, c.P) < 0.5;
      if (CONN === "stream") { const e = traceTo(S, g, ph, bandNew); if (!e) { why("trace"); dead.push(S); return false; } pl = e.pl.slice().reverse(); P = e.P; if (e.s !== c.s) { sel[k] = { ...c, s: e.s }; } }
      else {
        const tdir = k === 0 ? T : k === 1 ? mul(T, -1) : nrm(sub(g, S));
        const tc = closestOn(g, c.s.pl); const tg = nrm(sub(c.s.pl[tc.i]!, c.s.pl[tc.i - 1]!)); let nn = left(tg); if (dot(nn, sub(g, S)) < 0) nn = mul(nn, -1);
        const arrd = perp ? nn : nrm(sub(g, S));
        pl = bez(S, add(S, mul(tdir, 0.4 * dd)), sub(g, mul(arrd, 0.4 * dd)), g, Math.max(6, Math.round(dd / 3)));
        if (angDeg(arrd, tg) < 32 || angDeg(arrd, tg) > 148) { why("arr"); dead.push(S); return false; }
      }
      const tgt = sel[k]!.s;
      if (!arrOK(tgt, P, sub(pl.at(-1)!, pl.at(-2)!)) || !edgeOK(pl, [tgt.id], bandNew)) { dead.push(S); return false; }
      edges.push({ pl, par: tgt, ends: [{ s: tgt, P }] });
    }
    if (dist(edges[0]!.ends[0]!.P, edges[1]!.ends[0]!.P) < 30) { why("close"); dead.push(S); return false; }
    // through street = edges 0 and 1 joined at the seed; others are branches
    const thr = [...edges[0]!.pl.slice().reverse(), ...edges[1]!.pl.slice(1)];
    const total = plLen(thr) + edges.slice(2).reduce((a, e) => a + plLen(e.pl), 0);
    if (total > 1.3 * ph.cap + 2 * 0 + 40) { why("long"); dead.push(S); return false; }
    // the second edge must not hug the first near the seed
    const out = [{ pl: thr, par: edges[0]!.par, ends: [edges[0]!.ends[0]!, edges[1]!.ends[0]!] }, ...edges.slice(2).map((e) => ({ pl: e.pl, par: e.par, ends: e.ends }))];
    accept(uid, ph, out, ph.ph === 4, edges.length >= 3 ? [S] : []); unitLen.push(total); unitKinds["link"] = (unitKinds["link"] ?? 0) + 1; return true;
  };
  // ---- join: seed on a street, one connector edge to the nearest visible street on one side (short fine link) ----
  const tryJoin = (ph: Phase, uid: string, rs: Rng): boolean => {
    const bandNew = BAND[ph.rank]!;
    const S = trySeed(ph, uid, bandNew, streetSampler(ph), (p, tube) => { if (!juncs.every((j) => dist(j, p) >= Math.max(16, tube))) { admWhy = "near-junction"; return false; } const c = streets.some((s) => meta.get(s.id)!.targetable && closestOn(p, s.pl).d < 1 && alongEnd(s, p) >= 20); if (!c) { admWhy = "not-on-street/ends"; return false; } let n = 0; for (const st of streets) { if (!meta.get(st.id)!.targetable) continue; const cc = closestOn(p, st.pl); if (cc.d >= 22 && cc.d <= ph.cap && alongEnd(st, cc.pt) >= 18 && visible(p, cc.pt, [st.id])) n++; } if (n < 1) admWhy = "no-foot-in-cap"; return n >= 1; });
    if (S === null) return false;
    const A = streets.filter((st) => meta.get(st.id)!.targetable).map((st) => ({ st, c: closestOn(S, st.pl) })).sort((x, y) => x.c.d - y.c.d)[0]!;
    const tg = nrm(sub(A.st.pl[A.c.i]!, A.st.pl[A.c.i - 1]!));
    let cands = streets.filter((st) => st !== A.st && meta.get(st.id)!.targetable).map((st) => { const c = closestOn(S, st.pl); return { s: st, P: c.pt, d: c.d, i: c.i }; })
      .filter((c) => c.d <= ph.cap && c.d >= 22 && alongEnd(c.s, c.P) >= 18 && closestOn(c.P, mRing.concat([mRing[0]!])).d >= 14 && visible(S, c.P, [c.s.id, A.st.id]) && Math.abs(dot(nrm(sub(c.P, S)), tg)) < 0.8);
    cands = cands.filter((c) => !cands.some((o) => o !== c && Math.max(dist(S, o.P), dist(c.P, o.P)) < dist(S, c.P) * 0.98));
    if (cands.length === 0) { why("join-none"); dead.push(S); return false; }
    cands.sort((x, y) => x.d - y.d);
    const c = cands[0]!, perp = rs.chance(ph.pPerp);
    const g = perp ? c.P : walk(c.s.pl, c.i, c.P, (rs.chance(0.5) ? 1 : -1) * rs.float(0.35, 0.9) * c.d);
    const dd = dist(S, g);
    let pl: Vec[];
    if (CONN === "stream") { const e = traceTo(S, g, ph, bandNew); if (!e) { why("trace"); dead.push(S); return false; } pl = e.pl.slice().reverse(); }
    else {
      let nA = left(tg); if (dot(nA, sub(g, S)) < 0) nA = mul(nA, -1);
      const tc = closestOn(g, c.s.pl); const tt = nrm(sub(c.s.pl[tc.i]!, c.s.pl[tc.i - 1]!)); let nn = left(tt); if (dot(nn, sub(g, S)) < 0) nn = mul(nn, -1);
      const leave = perp ? nA : nrm(sub(g, S)), arrd = perp ? nn : nrm(sub(g, S));
      if (angDeg(arrd, tt) < 32 || angDeg(arrd, tt) > 148) { why("arr"); dead.push(S); return false; }
      pl = bez(S, add(S, mul(leave, 0.4 * dd)), sub(g, mul(arrd, 0.4 * dd)), g, Math.max(5, Math.round(dd / 3)));
    }
    const P = pl.at(-1)!;
    if (!arrOK(c.s, P, sub(P, pl.at(-2)!)) || !edgeOK(pl, [A.st.id, c.s.id], bandNew)) { dead.push(S); return false; }
    const L = plLen(pl); if (L > 1.15 * ph.cap) { why("long"); dead.push(S); return false; }
    accept(uid, ph, [{ pl, par: A.st, ends: [{ s: A.st, P: S }, { s: c.s, P }] }], ph.ph === 4); unitLen.push(L); unitKinds["join"] = (unitKinds["join"] ?? 0) + 1; return true;
  };
  // ---- lane: back lane parallel to a street at burgage depth; each end meets a cross street or doglegs back to the parent ----
  const tryLane = (ph: Phase, uid: string, rs: Rng): boolean => {
    const bandNew = BAND[ph.rank]!;
    const par = (p: Vec): { st: Street; d: number } => { let bs: Street | null = null, bd = Infinity; for (const st of streets) { if (!meta.get(st.id)!.targetable || laneSet.has(st.id)) continue; const d = closestOn(p, st.pl).d; if (d < bd) { bd = d; bs = st; } } return { st: bs!, d: bd }; };
    const S = trySeed(ph, uid, bandNew, radSampler(ph), (p, tube) => { const q = par(p); if (q.d < 24 || q.d > 120) { admWhy = "lane-parent-dist"; return false; } let m = Infinity; for (const sg of G.query(qb(p, 100))) if (sg.street !== q.st.id) m = Math.min(m, ptSeg(p, sg.a, sg.b) - bandOf(sg.street)); if (m - bandNew < tube - 6) admWhy = "lane-tube"; return m - bandNew >= tube - 6; });
    if (S === null) return false;
    const pp = par(S); const A = { st: pp.st, c: closestOn(S, pp.st.pl) };
    const ap = resample(A.st.pl, 3);
    const ci = closestOn(S, ap).i;
    const tg = (i: number): Vec => tan(ap, i, 3);
    const sgn = dot(left(tg(ci)), sub(S, ap[ci]!)) >= 0 ? 1 : -1;
    const h = Math.max(28, Math.min(42, A.c.d)) * (1 + 0) ;
    const off = (i: number): Vec => add(ap[i]!, mul(left(tg(i)), sgn * h));
    const Lmax = (A.st.role === "route" || A.st.role === "trunk" || A.st.role === "armature") ? ph.lane[1] * 1.5 : ph.lane[1];
    const want = (): number => rs.float(ph.lane[0], Lmax);
    const ends: { s: Street; P: Vec }[] = [];
    const side = (dir: 1 | -1): Vec[] | null => {
      const pts: Vec[] = [off(ci)]; let acc = 0; const tgt = want();
      for (let i = ci + dir; i >= 0 && i < ap.length; i += dir) {
        const q = off(i), pr = pts.at(-1)!;
        let hit: { x: Vec; sg: Seg } | null = null, hd = Infinity;
        for (const sg of G.query(boxOf([pr, q], 1))) { if (sg.street === A.st.id) continue; const x = segX(pr, q, sg.a, sg.b); if (x !== null && dist(x, pr) < hd) { hd = dist(x, pr); hit = { x, sg }; } }
        if (hit !== null) { if (hit.sg.street === "market" || !meta.get(hit.sg.street)!.targetable) { why("lane-market"); return null; } const st = getSt(hit.sg.street)!; if (!arrOK(st, hit.x, sub(q, pr))) { why("lane-arr"); return null; } pts.push(hit.x); ends.push({ s: st, P: hit.x }); return pts; }
        pts.push(q); acc += dist(pr, q);
        if (acc >= tgt) { // dogleg back to the parent street when the foot is a valid junction spot; else keep walking (up to 40 m more)
          const O = pts.at(-1)!; const c = closestOn(O, A.st.pl);
          if (alongEnd(A.st, c.pt) >= 8 && !juncs.some((j) => dist(j, c.pt) < 10)) {
            const pO = pts.at(-4) ?? pts[0]!; const dd = dist(O, c.pt); const dirL = nrm(sub(O, pO)); const arrd = nrm(sub(c.pt, O));
            pts.push(...bez(O, add(O, mul(dirL, 0.5 * dd)), sub(c.pt, mul(arrd, 0.4 * dd)), c.pt, 6).slice(1)); ends.push({ s: A.st, P: c.pt }); return pts;
          }
          if (acc > tgt + 40) break;
        }
      }
      why("dog-spot"); return null;
    };
    const f = side(1); if (!f) { dead.push(S); return false; }
    const b = side(-1); if (!b) { dead.push(S); return false; }
    const pl = [...b.slice().reverse(), ...f.slice(1)];
    // ends[0] is the forward end, ends[1] the backward end
    const ids = [...new Set(ends.map((e) => e.s.id))]; ids.push(A.st.id);
    const mid = pl.slice(Math.floor(pl.length * 0.2), Math.ceil(pl.length * 0.8)); // the parallel run: clearance to the parent is h by construction
    if (!edgeOK(removeLoops(pl), ids.filter((i) => i !== A.st.id || true), bandNew)) { dead.push(S); return false; }
    const L = plLen(pl); if (L < 40) { why("lane-short"); dead.push(S); return false; }
    accept(uid, ph, [{ pl: removeLoops(pl), par: A.st, ends }], true); laneSet.add(`${uid}.0`); unitLen.push(L); unitKinds["lane"] = (unitKinds["lane"] ?? 0) + 1; return true;
  };
  const denU = (r: number): number => { let t = 0; for (const s of streets) { if (s.role !== "unit" && s.role !== "armature") continue; const q = resample(s.pl, 3); for (let i = 1; i < q.length; i++) if (dist(q[i]!, M) < r) t += dist(q[i - 1]!, q[i]!); } return t / ((Math.PI * r * r) / 1e4); };
  const runPhase = (ph: Phase): { acc: number; ref: number } => {
    let acc = 0, ref = 0, fails = 0, unitNo = 0; let cur = denU(ph.rmax * R0);
    while (fails < Number(process.env["FAILS"] ?? 60) && unitNo < ph.maxUnits * 3 && acc < ph.maxUnits && cur < ph.dens) {
      const uid = `U${ph.ph}.${unitNo++}`; nUnit++;
      const rs = rng("g1b", `p${ph.ph}`, uid, "conn"); const u = rs.next();
      const kind = u < ph.mix.lane ? "lane" : u < ph.mix.lane + ph.mix.link ? "link" : "join";
      curKind = kind; const ok = kind === "lane" ? tryLane(ph, uid, rs) : kind === "link" ? tryLink(ph, uid, rs) : tryJoin(ph, uid, rs);
      if (process.env["DBG"]) console.error(uid, kind, ok, lastWhy);
      if (ok) { cur = denU(ph.rmax * R0); acc++; fails = 0; } else { ref++; nRef++; fails++; unitLog.push({ id: uid, phase: ph.ph, ok: false, streets: [] }); }
    }
    return { acc, ref };
  };
  const phaseRes: Record<string, unknown> = {};
  for (const ph of PH) { const t = performance.now(); phaseRes[ph.name] = { ...runPhase(ph), ms: Math.round(performance.now() - t), densAfter: Math.round(denU(ph.rmax * R0)) }; }
  const tGen = Math.round(performance.now() - tG);
  const rIn = lenIn(200), rAn = lenIn(300) - lenIn(200);
  report = { ...report, unitKinds, meanUnitLen: Math.round(unitLen.reduce((a, b) => a + b, 0) / Math.max(1, unitLen.length)), maxUnitLen: Math.round(Math.max(0, ...unitLen)), len200: Math.round(rIn), len200_300: Math.round(rAn), conn: CONN, pp: PP };

  const byPhase: Record<string, number> = {};
  for (const s of streets) { const k = `ph${meta.get(s.id)?.phase ?? 0}`; byPhase[k] = (byPhase[k] ?? 0) + 1; }
  let freeEnds = 0; const freeList: string[] = [];
  for (const s of streets) {
    if (meta.get(s.id)!.phase === 0 && s.role !== "armature") continue;
    for (const v of [s.pl[0]!, s.pl.at(-1)!]) {
      let tch = false;
      for (const o of streets) { if (o === s) continue; if (closestOn(v, o.pl).d < 1.0) { tch = true; break; } }
      if (!tch) { freeEnds++; freeList.push(s.id); }
    }
  }
  report = { ...report, R0: Math.round(R0), units: nUnit, accepted: nAcc, refused: nRef, seedDraw, seedDom, acceptRatio: +(nAcc / Math.max(1, nAcc + nRef)).toFixed(2), byPhase, freeEnds, freeList: freeList.slice(0, 6), refReasons, phaseRes, tArm, tGen, form, dens200: Math.round(dens(200)), dens300: Math.round(dens(300)), densR0: Math.round(dens(R0)) };
  // =====================================================================================================
  // G1c-split post-pass: keep armature + phase-1 streets, drop every other unit, divide the faces of the street graph.
  // Steps 3-5 of docs/research/through-streets-and-blocks.md (Recommendation). Step 2 (phase footprints) and 7 (heterogeneity) NOT done,
  // except a distance taper of A_target / R_stop (fringe blocks larger). Idea sources: Yang et al. 2013 (split + continuation term), Courtat 2011.
  // =====================================================================================================
  const tD0 = performance.now();
  const RING = 400, RDIV = 330, MINA = 350, A_T0 = Number(process.env["AT"] ?? 2800), R_T0 = Number(process.env["RT"] ?? 30), DEADLINE = Number(process.env["DDL"] ?? 40000);
  const nDroppedUnits = streets.filter((s) => meta.get(s.id)!.phase > 1).length;
  { const keepS = streets.filter((s) => meta.get(s.id)!.phase <= 1); streets.length = 0; streets.push(...keepS); }
  const ringEnds: Vec[] = [];
  for (const s of streets) {
    const o: Vec[] = []; const cr = (a: Vec, q: Vec): Vec => { let lo = 0, hi = 1; const inA = dist(a, M) <= RING; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; const inM = dist(add(a, mul(sub(q, a), m)), M) <= RING; if (inM === inA) lo = m; else hi = m; } return add(a, mul(sub(q, a), (lo + hi) / 2)); };
    for (let i = 0; i < s.pl.length; i++) {
      const q = s.pl[i]!;
      if (dist(q, M) <= RING) { if (o.length === 0 && i > 0) { const e = cr(s.pl[i - 1]!, q); o.push(e); ringEnds.push(e); } o.push(q); continue; }
      if (o.length) { const e = cr(s.pl[i - 1]!, q); o.push(e); ringEnds.push(e); break; }
    }
    s.pl = o;
  }
  for (let i = streets.length - 1; i >= 0; i--) if (streets[i]!.pl.length < 2) { meta.delete(streets[i]!.id); streets.splice(i, 1); }
  { const pts: { a: number; p: Vec }[] = []; for (let k = 0; k < 96; k++) { const a = (k / 96) * 2 * Math.PI - Math.PI; pts.push({ a, p: [M[0] + RING * Math.cos(a), M[1] + RING * Math.sin(a)] }); }
    for (const e of ringEnds) pts.push({ a: Math.atan2(e[1] - M[1], e[0] - M[0]), p: e });
    pts.sort((x, y) => x.a - y.a); const rp = pts.map((x) => x.p); rp.push(rp[0]!);
    streets.push({ id: "ring", pl: rp, w: 1, cls: "lane", role: "boundary" }); meta.set("ring", { phase: 0, unit: "U0", parent: "-", rank: 3, targetable: false }); }
  // ---- planar graph
  interface PSeg { a: Vec; b: Vec; box: Box; sid: string; i: number }
  let PGg = new Grid<PSeg>(32);
  let nodePos: Vec[] = []; let edgesP: { u: number; v: number; pts: Vec[]; sid: string }[] = []; let outs: number[][] = [];
  const keyOf = (p: Vec): string => `${Math.round(p[0] * 20)},${Math.round(p[1] * 20)}`;
  const mkSegs = (withMarket: boolean): { g: Grid<PSeg>; all: PSeg[] } => {
    const g = new Grid<PSeg>(32), all: PSeg[] = [];
    for (const s of streets) for (let i = 1; i < s.pl.length; i++) { const sg = { a: s.pl[i - 1]!, b: s.pl[i]!, box: boxOf([s.pl[i - 1]!, s.pl[i]!], 1), sid: s.id, i }; all.push(sg); g.add(sg); }
    if (withMarket) for (let i = 0; i < mRing.length; i++) { const a = mRing[i]!, b = mRing[(i + 1) % mRing.length]!; const sg = { a, b, box: boxOf([a, b], 1), sid: "market", i }; all.push(sg); g.add(sg); }
    return { g, all };
  };
  const buildPG = (): void => {
    { // stage A: node crossings that have no shared vertex
      const { g, all } = mkSegs(false); const cuts = new Map<PSeg, { t: number; p: Vec }[]>();
      const addCut = (sg: PSeg, p: Vec): void => { if (dist(p, sg.a) < 0.06 || dist(p, sg.b) < 0.06) return; const l = cuts.get(sg) ?? []; l.push({ t: dist(sg.a, p), p }); cuts.set(sg, l); };
      for (const sg of all) for (const o of g.query(sg.box)) {
        if (o.sid <= sg.sid) continue; const h = segX(sg.a, sg.b, o.a, o.b); if (h === null) continue;
        let p = h; for (const e of [sg.a, sg.b, o.a, o.b]) if (dist(h, e) < 0.06) { p = e; break; }
        addCut(sg, p); addCut(o, p);
      }
      if (cuts.size) for (const s of streets) { const np: Vec[] = [s.pl[0]!]; for (let i = 1; i < s.pl.length; i++) { const sg = all.find((x) => x.sid === s.id && x.i === i)!; const c = cuts.get(sg); if (c) for (const x of c.sort((u, v) => u.t - v.t)) np.push(x.p); np.push(s.pl[i]!); } s.pl = np; }
    }
    PGg = mkSegs(true).g;
    const cnt = new Map<string, number>(); for (const s of streets) for (const p of s.pl) cnt.set(keyOf(p), (cnt.get(keyOf(p)) ?? 0) + 1);
    const nid = new Map<string, number>(); nodePos = []; edgesP = [];
    const nodeAt = (p: Vec): number => { const k = keyOf(p); let i = nid.get(k); if (i === undefined) { i = nodePos.length; nid.set(k, i); nodePos.push(p); } return i; };
    for (const s of streets) { let cur: Vec[] = [s.pl[0]!]; for (let i = 1; i < s.pl.length; i++) { const p = s.pl[i]!; cur.push(p); if (i === s.pl.length - 1 || (cnt.get(keyOf(p)) ?? 0) >= 2) { const u = nodeAt(cur[0]!), v = nodeAt(p); if (u !== v || cur.length > 2) edgesP.push({ u, v, pts: cur, sid: s.id }); cur = [p]; } } }
    outs = nodePos.map(() => []);
    edgesP.forEach((e, k) => { outs[e.u]!.push(2 * k); outs[e.v]!.push(2 * k + 1); });
    const ang = (h: number): number => { const e = edgesP[h >> 1]!; const pts = (h & 1) === 0 ? e.pts : e.pts.slice().reverse(); let q = pts[1]!; for (let i = 1; i < pts.length; i++) { q = pts[i]!; if (dist(pts[0]!, q) >= 6) break; } return Math.atan2(q[1] - pts[0]![1], q[0] - pts[0]![0]); };
    for (const l of outs) l.sort((x, y) => ang(x) - ang(y));
  };
  interface PFace { hs: number[]; ring: Vec[]; A: number; c: Vec; id: string; edgesTwice: Set<string> }
  const getFaces = (): PFace[] => {
    const seen = new Uint8Array(2 * edgesP.length); const res: PFace[] = [];
    for (let h0 = 0; h0 < 2 * edgesP.length; h0++) {
      if (seen[h0]) continue; const hs: number[] = []; let h = h0;
      while (!seen[h]) { seen[h] = 1; hs.push(h); const e = edgesP[h >> 1]!; const w = (h & 1) === 0 ? e.v : e.u; const L = outs[w]!; const i = L.indexOf(h ^ 1); h = L[(i - 1 + L.length) % L.length]!; }
      const ring: Vec[] = []; const es = new Map<number, number>();
      for (const hh of hs) { es.set(hh >> 1, (es.get(hh >> 1) ?? 0) + 1); const e = edgesP[hh >> 1]!; const pts = (hh & 1) === 0 ? e.pts : e.pts.slice().reverse(); for (let i = 0; i < pts.length - 1; i++) ring.push(pts[i]!); }
      if (ring.length < 3) continue;
      let A = 0; for (let i = 0; i < ring.length; i++) A += cross(ring[i]!, ring[(i + 1) % ring.length]!); A /= 2;
      const c = mul(ring.reduce((s, v) => add(s, v), [0, 0] as Vec), 1 / ring.length);
      let mk = ring[0]!; for (const p of ring) if (p[0] < mk[0] || (p[0] === mk[0] && p[1] < mk[1])) mk = p;
      const tw = new Set<string>(); for (const [e, n] of es) if (n > 1) tw.add(String(e));
      res.push({ hs, ring, A, c, id: `${keyOf(mk)}/${ring.length}`, edgesTwice: tw });
    }
    return res;
  };
  const inscribed = (ring: Vec[]): number => {
    const b = boxOf(ring); let best = 0;
    for (let x = b.x0 + 4; x < b.x1; x += 8) for (let y = b.y0 + 4; y < b.y1; y += 8) {
      const p: Vec = [x, y]; if (!pip(p, ring)) continue; if (site.waterDist(p, 3) < 2.5) continue;
      let d = Infinity; for (let i = 0; i < ring.length; i++) { const dd = ptSeg(p, ring[i]!, ring[(i + 1) % ring.length]!); if (dd < d) d = dd; if (d <= best) break; }
      if (d > best) best = d;
    }
    return best;
  };
  const taper = (c: Vec): number => { const t = Math.max(0, Math.min(1, (dist(c, M) / R0 - 0.9) / 0.8)); return 1 + 2 * t; };
  const emptyDisc = (r: number): { d: number; at: Vec } => {
    let best = 0, at: Vec = M;
    for (let x = -r; x <= r; x += 10) for (let y = -r; y <= r; y += 10) {
      const p: Vec = [M[0] + x, M[1] + y]; if (Math.hypot(x, y) > r || site.waterDist(p, 3) < 2.5 || pip(p, mRing)) continue;
      let d = 60; for (const sg of PGg.query(qb(p, 60))) { const dd = ptSeg(p, sg.a, sg.b); if (dd < d) d = dd; }
      if (d > best) { best = d; at = p; }
    }
    return { d: best, at };
  };
  const rejects: Record<string, number> = {}; const rj = (k: string): null => { rejects[k] = (rejects[k] ?? 0) + 1; return null; };
  const rayHit = (p: Vec, d: Vec, maxL: number): { pt: Vec; sg: PSeg; t: number } | null => {
    const p0 = add(p, mul(d, 0.4)), p1 = add(p, mul(d, maxL)); let best: { pt: Vec; sg: PSeg; t: number } | null = null;
    for (const sg of PGg.query(boxOf([p0, p1], 1))) { const x = segX(p0, p1, sg.a, sg.b); if (x === null) continue; const t = dist(p, x); if (best === null || t < best.t) best = { pt: x, sg, t }; }
    return best;
  };
  const segDir = (sg: PSeg): Vec => nrm(sub(sg.b, sg.a));
  const minNode = (p: Vec): number => { let m = Infinity; for (const q of nodePos) { const d = dist(p, q); if (d < m) m = d; } return m; };
  const endAngle = (dir: Vec, sg: PSeg): number => { const a = angDeg(dir, segDir(sg)); return Math.min(a, 180 - a); };
  const gauss = (r: Rng): number => (r.next() + r.next() + r.next() + r.next() - 2) * 1.732;
  interface Cand { pts: Vec[]; kind: string; score: number; hostA: string | null; hostB: string; pA: Vec | null; pB: Vec }
  const chordCheck = (pts: Vec[], startNode: boolean, aSg: PSeg | null, bSg: PSeg, ring: Vec[], ringSegIdx: (p: Vec) => number): boolean => {
    const L = plLen(pts); if (L < (startNode ? 25 : 32)) { rj("short"); return false; }
    for (const q of resample(pts, 6)) { if (site.waterDist(q, 3) < 2.5 || site.slope(q) > tooSteep) { rj("terrain"); return false; } if (pip(q, mRing)) { rj("market"); return false; } }
    for (let i = 1; i < pts.length; i++) for (const o of PGg.query(boxOf([pts[i - 1]!, pts[i]!], 1))) {
      const x = segX(pts[i - 1]!, pts[i]!, o.a, o.b); if (x === null) continue;
      if (dist(x, pts[0]!) < 1.0 || dist(x, pts.at(-1)!) < 1.0) continue; rj("cross"); return false;
    }
    if (bSg.sid === "market" || aSg?.sid === "market") { rj("market-end"); return false; }
    if (minNode(pts.at(-1)!) < 18) { rj("near-junction"); return false; }
    if (!startNode && minNode(pts[0]!) < 18) { rj("near-junction"); return false; }
    if (endAngle(nrm(sub(pts.at(-1)!, pts.at(-2)!)), bSg) < 25) { rj("angle"); return false; }
    if (aSg && endAngle(nrm(sub(pts[1]!, pts[0]!)), aSg) < 25) { rj("angle"); return false; }
    const ia = startNode ? -1 : ringSegIdx(pts[0]!), ib = ringSegIdx(pts.at(-1)!);
    if (!startNode && ia >= 0 && ib >= 0 && ia !== ib) {
      const [i0, i1, P0, P1] = ia < ib ? [ia, ib, pts[0]!, pts.at(-1)!] : [ib, ia, pts.at(-1)!, pts[0]!];
      const r1 = [P0, ...ring.slice(i0 + 1, i1 + 1), P1], r2 = [P1, ...ring.slice(i1 + 1), ...ring.slice(0, i0 + 1), P0];
      if (Math.min(area(r1), area(r2)) < MINA) { rj("small-face"); return false; }
    }
    return true;
  };
  const newIds: string[] = []; let nChord = 0; const kinds: Record<string, number> = {};
  const insertChord = (c: Cand, start: Vec | null): void => {
    const id = `D${nChord++}`;
    const hb = streets.find((s) => s.id === c.hostB)!; insertPt(hb, c.pB);
    let parentUnit = meta.get(c.hostB)!.unit;
    if (c.hostA) { const ha = streets.find((s) => s.id === c.hostA)!; insertPt(ha, c.pA!); parentUnit = meta.get(c.hostA)!.unit; }
    streets.push({ id, pl: c.pts, w: 5, cls: "street", role: "unit" }); meta.set(id, { phase: 5, unit: id, parent: parentUnit, rank: 3, targetable: true });
    kinds[c.kind] = (kinds[c.kind] ?? 0) + 1; newIds.push(id); void start;
  };
  const bendPts = (a: Vec, b: Vec, bend: number): Vec[] => {
    const L = dist(a, b); const n = nrm(left(sub(b, a))); const ctrl = add(mul(add(a, b), 0.5), mul(n, 2 * bend * L));
    const k = Math.max(2, Math.round(L / 14)); const o: Vec[] = [];
    for (let i = 0; i <= k; i++) { const t = i / k, u = 1 - t; o.push([u * u * a[0] + 2 * u * t * ctrl[0] + t * t * b[0], u * u * a[1] + 2 * u * t * ctrl[1] + t * t * b[1]]); }
    o[0] = a; o[k] = b; return o;
  };
  const obbOf = (ring: Vec[]): { u: Vec; n: Vec; o: Vec; W: number; H: number } => {
    let best = { u: [1, 0] as Vec, n: [0, 1] as Vec, o: ring[0]!, W: 1, H: 1, A: Infinity };
    for (let deg = 0; deg < 180; deg += 3) { const u = rot0([1, 0], deg), n = left(u); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of ring) { const x = dot(p, u), y = dot(p, n); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if ((x1 - x0) * (y1 - y0) < best.A) best = { u, n, o: add(mul(u, x0), mul(n, y0)), W: x1 - x0, H: y1 - y0, A: (x1 - x0) * (y1 - y0) }; }
    return best.W >= best.H ? { u: best.u, n: best.n, o: best.o, W: best.W, H: best.H } : { u: best.n, n: mul(best.u, -1), o: add(best.o, mul(best.u, 0)), W: best.H, H: best.W };
  };
  const tryDivide = (F: PFace, attempt: number): Cand | null => {
    const ring = F.ring; const ob = obbOf(ring);
    // frame origin: recompute min corner in (u,n)
    let x0 = Infinity, y0 = Infinity; for (const p of ring) { x0 = Math.min(x0, dot(p, ob.u)); y0 = Math.min(y0, dot(p, ob.n)); }
    const at = (x: number, y: number): Vec => add(mul(ob.u, x0 + x), mul(ob.n, y0 + y));
    const ringSegIdx = (p: Vec): number => { let bi = -1, bd = 0.2; for (let i = 0; i < ring.length; i++) { const d = ptSeg(p, ring[i]!, ring[(i + 1) % ring.length]!); if (d < bd) { bd = d; bi = i; } } return bi; };
    const cands: Cand[] = [];
    const finish = (pA: Vec, dA: Vec, kind: string, startNode: Vec | null, dirPrimary: Vec, extra: { cont: number; fit: number; bend: number }): void => {
      void dA;
      let hA: { pt: Vec; sg: PSeg } | null = null, a: Vec;
      if (startNode) a = startNode; else { hA = rayHit(pA, mul(dirPrimary, -1), 600); if (hA === null) { rj("noray"); return; } a = hA.pt; }
      const hB = rayHit(startNode ?? pA, dirPrimary, 600); if (hB === null) { rj("noray"); return; }
      if (hB.sg.sid === "ring" || hA?.sg.sid === "ring") { /* allowed, penalised below */ }
      const L0 = dist(a, hB.pt); if (L0 < 20) { rj("short"); return; }
      const pts = extra.bend !== 0 ? bendPts(a, hB.pt, extra.bend) : [a, hB.pt];
      if (!chordCheck(pts, startNode !== null, hA?.sg ?? null, hB.sg, ring, ringSegIdx)) return;
      const L = plLen(pts); const ends = (hB.sg.sid === "ring" ? 1 : 0) + (hA?.sg.sid === "ring" ? 1 : 0);
      const sn = Math.sin((endAngle(nrm(sub(pts.at(-1)!, pts.at(-2)!)), hB.sg) * Math.PI) / 180) + (hA ? Math.sin((endAngle(nrm(sub(pts[1]!, pts[0]!)), hA.sg) * Math.PI) / 180) : 1);
      const score = Math.min(1.2, (L / Math.max(ob.W, 1)) ** 0.9) + 0.9 * extra.cont + 0.8 * extra.fit + 0.2 * sn - 2 * Math.abs(extra.bend) - 0.6 * ends;
      cands.push({ pts, kind, score, hostA: hA?.sg.sid ?? null, hostB: hB.sg.sid, pA: hA?.pt ?? null, pB: hB.pt });
    };
    // (a) stem continuations (exact collinear; at T junctions the stem is the third edge, at free ends the street's own tangent)
    const nodeIdx = new Map<string, number>(); nodePos.forEach((p, i) => nodeIdx.set(keyOf(p), i));
    for (const hh of F.hs) {
      const e = edgesP[hh >> 1]!; const w = (hh & 1) === 0 ? e.v : e.u; const wp = nodePos[w]!; const L = outs[w]!;
      const inPts = (hh & 1) === 0 ? e.pts : e.pts.slice().reverse(); const prev = inPts.at(-2)!;
      if (L.length === 1) { // free end: continue along the street's tangent
        let q = inPts.at(-2)!; for (let i = inPts.length - 2; i >= 0; i--) { q = inPts[i]!; if (dist(q, wp) >= 8) break; }
        finish(wp, [0, 0], "cont-end", wp, nrm(sub(wp, q)), { cont: 1, fit: 0.5, bend: 0 });
      } else if (L.length === 3) {
        const ring2 = new Set(F.hs.map((x) => x ^ 0)); void ring2;
        // the stem: outgoing half-edge at w that is neither the incoming reverse nor the walk's next half-edge
        const nextH = F.hs[(F.hs.indexOf(hh) + 1) % F.hs.length]!; const stem = L.find((x) => x !== (hh ^ 1) && x !== nextH); if (stem === undefined) continue;
        const se = edgesP[stem >> 1]!; const sp = (stem & 1) === 0 ? se.pts : se.pts.slice().reverse(); let q = sp[1]!; for (let i = 1; i < sp.length; i++) { q = sp[i]!; if (dist(q, wp) >= 8) break; }
        const d = nrm(sub(wp, q)); if (!pip(add(wp, mul(d, 3)), ring)) continue;
        void prev; finish(wp, [0, 0], "cont-T", wp, d, { cont: 1, fit: 0.5, bend: 0 });
      }
    }
    // (b) long-axis cut, then cross-cut
    const r = rng("g1cs", "div", F.id, attempt);
    const longCut = ob.H >= 110, crossCut = ob.W >= 120;
    for (let k = 0; k < 14 && (longCut || crossCut); k++) {
      if (longCut) { // along the long axis at depth 60-90 from one long side
        const dep = Math.min(Math.max(60, Math.exp(Math.log(75) + 0.2 * gauss(r))), Math.min(90, ob.H - 55)); const side = r.chance(0.5) ? dep : ob.H - dep;
        const jit = Math.max(-15, Math.min(15, gauss(r) * 7)); const d = rot0(ob.u, jit); const pv = at(ob.W * r.float(0.25, 0.75), side);
        if (!pip(pv, ring)) { rj("pivot"); continue; }
        finish(pv, [0, 0], "long-cut", null, d, { cont: 0, fit: Math.exp(-0.5 * (Math.log(dep / 75) / 0.25) ** 2), bend: r.float(-0.1, 0.1) });
      } else {
        const t = Math.min(Math.max(60, Math.exp(Math.log(90) + 0.3 * gauss(r))), Math.min(150, ob.W - 50)); const pos = r.chance(0.5) ? t : ob.W - t;
        const jit = Math.max(-20, Math.min(20, gauss(r) * 9)); const d = rot0(ob.n, jit); const pv = at(pos, ob.H * r.float(0.3, 0.7));
        if (!pip(pv, ring)) { rj("pivot"); continue; }
        finish(pv, [0, 0], "cross-cut", null, d, { cont: 0, fit: Math.exp(-0.5 * (Math.log(t / 90) / 0.35) ** 2), bend: r.float(-0.1, 0.1) });
      }
    }
    cands.sort((x, y) => y.score - x.score);
    return cands[0] ?? null;
  };
  // ---- the loop
  buildPG();
  const finalFaces = new Set<string>(); const attempts = new Map<string, number>(); const cache = new Map<string, number>();
  let rounds = 0, stop = "deadline"; let faceCount0 = 0;
  const bandHi = 2600;
  while (performance.now() - tD0 < DEADLINE && rounds < 900) {
    rounds++; const faces = getFaces().filter((f) => f.A > 40 && f.A < 520000);
    if (rounds === 1) faceCount0 = faces.length;
    let best: PFace | null = null, bs = 1;
    for (const f of faces) {
      if (dist(f.c, M) > RDIV || finalFaces.has(f.id)) continue;
      let ri = cache.get(f.id); if (ri === undefined) { ri = inscribed(f.ring); cache.set(f.id, ri); }
      const tp = taper(f.c); const sc = Math.max(f.A / (A_T0 * tp), ri / (R_T0 * tp)); if (sc > bs) { bs = sc; best = f; }
    }
    if (best === null) { stop = "no-divisible-face"; break; }
    if (rounds % 8 === 0) { const ed = emptyDisc(200).d; const inr = faces.filter((f) => dist(f.c, M) <= 300 && f.A > 40 && f.A < 40000).map((f) => f.A).sort((a, b) => a - b); const med = inr[Math.floor(inr.length / 2)] ?? 0; if (ed <= R_T0 && med <= bandHi) { stop = "metric"; break; } }
    const att = attempts.get(best.id) ?? 0; attempts.set(best.id, att + 1);
    const c = tryDivide(best, att);
    if (c === null) { if (att >= 3) finalFaces.add(best.id); continue; }
    insertChord(c, null); buildPG();
  }
  const facesEnd = getFaces().filter((f) => f.A > 40 && f.A < 40000 && dist(f.c, M) <= 300).map((f) => f.A).sort((a, b) => a - b);
  const ed2 = emptyDisc(200);
  let freeEndsDiv = 0; outs.forEach((l, i) => { if (l.length === 1 && dist(nodePos[i]!, M) < RING - 5) freeEndsDiv++; });
  report = { ...report, div: { droppedUnits: nDroppedUnits, kept: streets.length - 1 - newIds.length, chords: newIds.length, kinds, rounds, stop, tDivMs: Math.round(performance.now() - tD0), facesBefore: faceCount0, medAreaR300: Math.round(facesEnd[Math.floor(facesEnd.length / 2)] ?? 0), maxDiscR200: Math.round(ed2.d), finalFaces: finalFaces.size, freeEndsDiv, rejects } };
  const bandQuads: Vec[][] = [];
  for (const s of streets) { if (s.role === "boundary") continue; const b = BAND[meta.get(s.id)!.rank]!; const q = resample(s.pl, 24); for (let i = 1; i < q.length; i++) { const t = nrm(sub(q[i]!, q[i - 1]!)), n = left(t); for (const sgn of [1, -1]) bandQuads.push([add(q[i - 1]!, mul(n, sgn * 4)), add(q[i]!, mul(n, sgn * 4)), add(q[i]!, mul(n, sgn * b)), add(q[i - 1]!, mul(n, sgn * b))]); } }
  writeFileSync(`${outDir}graph-${preset}-${seed}.json`, JSON.stringify({ name: `G1-${preset}-${seed}`, centre: M, ring: mRing, R0, streets: streets.filter((s) => s.pl.length > 1 && s.role !== "boundary").map((s) => ({ id: s.id, cls: s.cls === "street" || s.cls === "avenue" ? s.cls : "lane", role: s.role, ...meta.get(s.id), pl: s.pl })), plots: bandQuads }));
  const nodes: StreetNode[] = [], edges2: StreetEdge[] = [];
  const nodeAt = new Map<string, string>();
  const nodeFor = (v: Vec): string => { const key = `${Math.round(v[0] * 10)},${Math.round(v[1] * 10)}`; let id = nodeAt.get(key); if (id === undefined) { id = ctx.ids.next("streetNodes"); nodeAt.set(key, id); nodes.push({ id, layer: ctx.layer.id, origin: "generated", at: v }); } return id; };
  for (const s of streets) edges2.push({ id: ctx.ids.next("streetEdges"), layer: ctx.layer.id, origin: "generated", from: nodeFor(s.pl[0]!), to: nodeFor(s.pl.at(-1)!), class: s.cls, path: s.pl, widthM: s.w, tags: { role: s.role } } as StreetEdge);
  const blk = ctx.ids.next("blocks");
  const lotsOut = [{ id: ctx.ids.next("lots"), layer: ctx.layer.id, origin: "generated", area: { outer: mRing }, block: blk, frontage: edges2[0]!.id, use: "open", buildings: "derived", density: 0, tags: { role: "market" } }];
  return { entities: { streetNodes: nodes, streetEdges: edges2, lots: lotsOut, blocks: [{ id: blk, layer: ctx.layer.id, origin: "generated", area: { outer: [[-9e3, -9e3], [-8999, -9e3], [-8999, -8999]] } }] } as never, demolish: [] };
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
console.log(JSON.stringify({ preset, seed, totalMs: total, ...report }));
