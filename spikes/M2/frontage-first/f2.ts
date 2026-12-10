// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — docs/research/generation-approach.md §4 (frontage-first; Conzen 1960 burgage series, street-market
// spindle and funnel forms). Spike M2/frontage-first F2. Throwaway code, written fresh.
// Usage: node spikes/M2/frontage-first/f2.ts <preset> <seed> [outdir]
// Harness prefix copied from run.ts (F1) WITHOUT plaza, footprint raster and mains: routes + crossings only. The market
// unit, its frontage lines, plot series and back lanes are built here; mains are dropped (they doubled the routes).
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
import type { Vec } from "@burgwright/core/geom";

// ---------------------------------------------------------------- data model (review §4.1) ----------------------
/** A street of the spike's route graph: centreline + width. */
interface Street { id: string; pl: Vec[]; w: number; cls: "highway" | "avenue" | "street" | "lane"; role: "route" | "trunk" | "back-lane" | "cross-lane" }
/** One side of a street (or of an open space) between junctions; plots lie to its LEFT (walking direction). */
interface FrontageLine { id: string; pts: Vec[]; rank: 1 | 2 | 3; faces: "market" | "street"; street: string; unit: string }
/** Plots on one frontage line: widths, a depth by rank and the back line through the plot ends. */
interface PlotSeries { id: string; frontage: string; unit: string; rank: number; depth: number; widths: number[]; plots: Plot[]; backLine: Vec[]; stage: 1 }
interface Plot { id: string; series: string; rank: number; quad: Vec[]; front: [Vec, Vec]; sides: [Vec, Vec]; depth: number }
/** Template + parameters owning frontage lines, series and streets. */
interface PlanUnit { id: string; kind: "market-street" | "funnel-market"; market: Vec[]; frontages: FrontageLine[]; series: PlotSeries[]; streets: Street[] }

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

// ---------------------------------------------------------------- culture (spike-local) --------------------------
/** Market form preference: a through route whose two arms meet at >= spindleMinDeg makes a street market (spindle);
 *  sharper meetings or a shared approach (fork) make a funnel. No culture field exists in the product yet. */
const MARKET_FORM: Record<string, { spindleMinDeg: number }> = { "western-european": { spindleMinDeg: 115 }, "central-european": { spindleMinDeg: 95 } };

// ---------------------------------------------------------------- spike generator --------------------------------
const [preset = "town", seed = "s0", outDir = new URL("out/F2/", import.meta.url).pathname] = process.argv.slice(2);
const T: Record<string, number> = {};
let report: Record<string, unknown> = {};
let VIEW: Vec = [0, 0];
const DEPTH: Record<number, [number, number]> = { 1: [30, 45], 2: [26, 36], 3: [18, 28] };
const LANE_W = LF_WIDTH.lane;

function spikeGenerate(ctx: LayerContext): LayerOutput {
  const p = ctx.layer.params as { population: number; port?: boolean; culture?: string };
  const P = p.population;
  const culture = p.culture ?? "western-european";
  const rng = (...path: (string | number)[]): Rng => ctx.rng("town", 0, ...path);
  let t0 = performance.now();
  const site = makeSite(ctx);
  const size = sizePlan(P, "town", {});
  const rivers = site.water.bodies.filter((w) => w.type === "river").length;
  const entries: Vec[] = chooseEntries(site, defaultApproaches(rivers), rng("entries"));
  const plazaR = Math.sqrt(Math.min(12000, Math.max(1500, 0.9 * P)) / Math.PI) * 1.3;
  const M = chooseMarket(site, entries, p.port === true, plazaR + 20, rng("market"), size.builtDiameterM / 2);
  if (M === null) throw new Error("no market");
  const g = new StreetGraph();
  const mk = g.node(M, "junction");
  const reserved = new Obstacles();
  entries.forEach((e, k) => { routeApproaches(g, site, [e], { count: 1, population: P, target: mk, reserved, builtRadius: size.builtDiameterM / 2, rng: rng("approach", k), route: k }); });
  const routes = routePolylines(g, mk);
  T["routes"] = Math.round(performance.now() - t0); t0 = performance.now();

  // Routes from the market outward, resampled and smoothed (2 m step). Order by frame node id (stable).
  const R = routes.slice().sort((a, b) => a.frameNode - b.frameNode).map((r) => smooth(resample([...r.pl].reverse(), 2), 4, 3));
  if (R.length < 2) throw new Error("need 2 routes");
  // The two longest routes carry the market (a 3rd+ route joins later in F3).
  const [Ra, Rb] = [R[0]!, R[1]!];
  let k = 0;
  while (k < Math.min(Ra.length, Rb.length) - 1 && closestOn(Ra[k]!, Rb).d < 1.5) k++;
  const prefixM = 2 * k;
  const dirAt = (pl: Vec[], i0: number): Vec => nrm(sub(pl[Math.min(pl.length - 1, i0 + 30)]!, pl[i0]!));
  const meetDeg = angDeg(dirAt(Ra, k), dirAt(Rb, k));
  const thr = (MARKET_FORM[culture] ?? MARKET_FORM["western-european"]!).spindleMinDeg;
  const form: PlanUnit["kind"] = prefixM < 20 && meetDeg >= thr ? "market-street" : "funnel-market";
  const hw = LF_WIDTH.main[0] / 2; // main street half width (carriageway + footway to the building line)
  const streets: Street[] = [];
  const unit: PlanUnit = { id: "u0", kind: form, market: [], frontages: [], series: [], streets };
  // A frontage line is built from parts (each one street side or one market side); per point: rank and front street.
  interface Part { pts: Vec[]; rank: 1 | 2 | 3; ref: string }
  const lines: { id: string; parts: Part[] }[] = [];
  const mouths: [Vec, Vec][] = [];
  const EXT = 110; // main street frontage beyond the market (m)
  const offsetPl = (pl: Vec[], i0: number, i1: number, h: number): Vec[] => {
    const out: Vec[] = [];
    const a = Math.max(0, Math.min(i0, i1)), b = Math.min(pl.length - 1, Math.max(i0, i1));
    for (let i = a; i <= b; i++) out.push(add(pl[i]!, mul(left(tan(pl, i, 3)), h)));
    return i0 <= i1 ? out : out.reverse();
  };

  if (form === "market-street") {
    // Spindle: the main route's two frontage lines diverge and rejoin. Length and width from P.
    const axis = smooth(resample([...Ra].reverse().concat(Rb.slice(1)), 2), 8, 4);
    let iM = 0; { let bd = Infinity; axis.forEach((v, i) => { const d = dist(v, M); if (d < bd) { bd = d; iM = i; } }); }
    const Lm = Math.min(260, 80 + 40 * Math.sqrt(P / 1000)), Wm = Math.min(60, 14 + 8 * Math.sqrt(P / 1000));
    const half = Math.round(Lm / 4);
    const a1 = Math.max(1, iM - half), a2 = Math.min(axis.length - 2, iM + half);
    const h = axis.map((_, i) => { const t = (i - iM) / (2 * half); return Math.abs(t) > 0.5 ? hw : hw + (Wm / 2 - hw) * Math.cos(Math.PI * t) ** 2; });
    const off = (i0: number, i1: number, s: number): Vec[] => { const o: Vec[] = []; for (let i = i0; i <= i1; i++) o.push(add(axis[i]!, mul(left(tan(axis, i, 4)), s * h[i]!))); return o; };
    const L = off(a1, a2, 1), Rr = off(a1, a2, -1);
    unit.market = [...L, ...Rr.slice().reverse()];
    mouths.push([L[0]!, Rr[0]!], [L.at(-1)!, Rr.at(-1)!]);
    const e0 = Math.max(0, a1 - EXT / 2), e1 = Math.min(axis.length - 1, a2 + EXT / 2);
    streets.push({ id: "main", pl: axis, w: 2 * hw, cls: "avenue", role: "route" });
    for (const s of [1, -1]) lines.push({ id: `L${lines.length}`, parts: [{ pts: off(e0, a1, s), rank: 2, ref: "main" }, { pts: off(a1, a2, s), rank: 1, ref: "market" }, { pts: off(a2, e1, s), rank: 2, ref: "main" }] });
    R.slice(2).forEach((r, j) => streets.push({ id: `route${j + 2}`, pl: r, w: 2 * hw, cls: "avenue", role: "route" }));
    report = { ...report, Lm: Math.round(Lm), Wm: Math.round(Wm) };
  } else {
    // Funnel at the fork J: the trunk's frontage lines widen toward the junction, the arms leave from its corners.
    const J = Ra[k]!;
    const armA = Ra.slice(k), armB = Rb.slice(k);
    let trunk: Vec[];
    if (k > 0) {
      const back = Ra.slice(0, k + 1).reverse(); // J -> M
      const d = nrm(sub(back.at(-1)!, back[Math.max(0, back.length - 6)]!));
      const need = Math.max(0, 170 - prefixM);
      trunk = [...back, ...(need > 0 ? [add(back.at(-1)!, mul(d, need))] : [])];
    } else {
      const u = nrm(add(dirAt(armA, 0), dirAt(armB, 0)));
      trunk = [J, add(J, mul(u, -170))];
    }
    trunk = smooth(resample(trunk, 2), 4, 2);
    const u = mul(dirAt(trunk, 0), -1); // into the market from the trunk
    const [aL, aR] = cross(u, dirAt(armA, 0)) > 0 ? [armA, armB] : [armB, armA];
    const sgn = (pl: Vec[], i: number, away: Vec): number => (dot(left(tan(pl, i, 3)), away) > 0 ? 1 : -1);
    // Size from P: funnel reach Lr grows with sqrt(P); area is reported as a check only.
    const Lr = Math.min(140, 30 + 12 * Math.sqrt(P / 1000));
    const iT = Math.min(trunk.length - 1, Math.round(Lr / 2)), iL = Math.min(aL.length - 1, Math.round(Lr / 2)), iR = Math.min(aR.length - 1, Math.round(Lr / 2));
    const LR = sub(aL[iL]!, aR[iR]!);
    const sT = sgn(trunk, iT, LR), sL = sgn(aL, iL, LR), sR = sgn(aR, iR, mul(LR, -1));
    const at = (pl: Vec[], i: number, s: number): Vec => add(pl[i]!, mul(left(tan(pl, i, 3)), s * hw));
    const TL = at(trunk, iT, sT), TR = at(trunk, iT, -sT), Lo = at(aL, iL, sL), Li = at(aL, iL, -sL), Ro = at(aR, iR, sR), Ri = at(aR, iR, -sR);
    unit.market = [TL, Lo, Li, Ri, Ro, TR];
    mouths.push([TL, TR], [Lo, Li], [Ri, Ro]);
    streets.push({ id: "trunk", pl: trunk, w: 2 * hw, cls: "avenue", role: "trunk" });
    streets.push({ id: "armL", pl: aL, w: 2 * hw, cls: "avenue", role: "route" });
    streets.push({ id: "armR", pl: aR, w: 2 * hw, cls: "avenue", role: "route" });
    R.slice(2).forEach((r, j) => streets.push({ id: `route${j + 2}`, pl: r, w: 2 * hw, cls: "avenue", role: "route" }));
    const ext = Math.round(EXT / 2);
    lines.push({ id: "N", parts: [{ pts: offsetPl(trunk, iT + ext, iT, sT * hw), rank: 2, ref: "trunk" }, { pts: resample([TL, Lo], 2), rank: 1, ref: "market" }, { pts: offsetPl(aL, iL, iL + ext, sL * hw), rank: 2, ref: "armL" }] });
    lines.push({ id: "H", parts: [{ pts: offsetPl(aL, iL + ext, iL, -sL * hw), rank: 2, ref: "armL" }, { pts: resample([Li, Ri], 2), rank: 1, ref: "market" }, { pts: offsetPl(aR, iR, iR + ext, -sR * hw), rank: 2, ref: "armR" }] });
    lines.push({ id: "S", parts: [{ pts: offsetPl(aR, iR + ext, iR, sR * hw), rank: 2, ref: "armR" }, { pts: resample([Ro, TR], 2), rank: 1, ref: "market" }, { pts: offsetPl(trunk, iT, iT + ext, -sT * hw), rank: 2, ref: "trunk" }] });
    report = { ...report, funnelReachM: Math.round(Lr) };
  }
  const mRing = unit.market;
  const byId = new Map(streets.map((s) => [s.id, s]));
  const real = streets.slice(); // route graph streets (before lanes)
  const realSegs: { a: Vec; b: Vec; box: Box }[] = [];
  for (const s of real) for (let i = 1; i < s.pl.length; i++) realSegs.push({ a: s.pl[i - 1]!, b: s.pl[i]!, box: boxOf([s.pl[i - 1]!, s.pl[i]!]) });

  // ---- Phase A: frontage lines (per point rank/ref/normal/depth), back lanes and their junctions ----
  interface Line { f: FrontageLine; pts: Vec[]; rank: number[]; ref: string[]; n: Vec[]; depth: number[]; laneOK: boolean[] }
  const L: Line[] = [];
  for (const ln of lines) {
    let pts: Vec[] = [], rank: number[] = [], ref: string[] = [];
    const depth0: number[] = [];
    ln.parts.forEach((pt, j) => {
      const q = resample(pt.pts, 2);
      const dr = rng("depth", unit.id, ln.id, j).float(...DEPTH[pt.rank]!);
      q.forEach((v, i) => { if (i === 0 && pts.length > 0 && dist(v, pts.at(-1)!) < 1) return; pts.push(v); rank.push(pt.rank); ref.push(pt.ref); depth0.push(dr); });
    });
    // orient: plots on the left, i.e. outside the market
    const im = rank.indexOf(1) + ((rank.lastIndexOf(1) - rank.indexOf(1)) >> 1);
    if (pip(add(pts[im]!, mul(left(tan(pts, im, 3)), 2)), mRing)) { pts = pts.reverse(); rank = rank.reverse(); ref = ref.reverse(); depth0.reverse(); }
    const n = pts.map((_, i) => left(tan(pts, i, 5)));
    const dsm = depth0.map((_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - 10); j <= Math.min(depth0.length - 1, i + 10); j++) { s += depth0[j]!; c++; } return s / c; });
    // land available along the normal before the next route-graph street
    const avail = pts.map((p, i) => {
      const e = add(p, mul(n[i]!, 90)), bx = boxOf([p, e]);
      let best = 90;
      for (const s of realSegs) { if (!boxHit(bx, s.box)) continue; const x = segX(p, e, s.a, s.b); if (x !== null) { const d = dist(p, x) - hw; if (d > 0.5 && d < best) best = d; } }
      return best;
    });
    const depth = dsm.map((d, i) => Math.min(d, avail[i]! - 1));
    const laneOK = dsm.map((d, i) => avail[i]! >= d + LANE_W + 15);
    L.push({ f: { id: ln.id, pts, rank: 1, faces: "market", street: ref[0]!, unit: unit.id }, pts, rank, ref, n, depth, laneOK });
  }
  const crossLanes: Street[] = [];
  const laneJoins: { lane: string; ends: [boolean, boolean] }[] = [];
  for (const ln of L) {
    // runs of lane-capable points
    const runs: [number, number][] = [];
    for (let i = 0; i < ln.pts.length; i++) {
      if (!ln.laneOK[i]) continue;
      let j = i; while (j + 1 < ln.pts.length && ln.laneOK[j + 1]) j++;
      if (j - i >= 15) runs.push([i, j]);
      i = j;
    }
    runs.forEach(([i0, i1], ri) => {
      const lane = removeLoops(ln.pts.slice(i0, i1 + 1).map((v, t) => add(v, mul(ln.n[i0 + t]!, ln.depth[i0 + t]! + LANE_W / 2))));
      const ends: [boolean, boolean] = [false, false];
      for (const e of [0, 1] as const) {
        const iF = e === 0 ? i0 : i1, F = ln.pts[iF]!, B = e === 0 ? lane[0]! : lane.at(-1)!;
        const own = ln.ref[iF]!;
        // 1) the end tangent extended <= 25 m meets another street or lane: join there
        const t = e === 0 ? mul(tan(lane, 0, 3), -1) : tan(lane, lane.length - 1, 3);
        let hit: Vec | null = null, hd = 25;
        for (const s of [...streets, ...crossLanes]) {
          if (s.id === own) continue;
          for (let i = 1; i < s.pl.length; i++) { const x = segX(B, add(B, mul(t, 25)), s.pl[i - 1]!, s.pl[i]!); if (x !== null && dist(B, x) < hd && dist(B, x) > 0.01) { hd = dist(B, x); hit = x; } }
        }
        if (hit !== null) { if (e === 0) lane.unshift(hit); else lane.push(hit); ends[e] = true; continue; }
        // 2) a cross lane from the front street through the frontage point to the lane end
        const front = byId.get(own) ?? real.reduce((b, s) => (closestOn(F, s.pl).d < closestOn(F, b.pl).d ? s : b), real[0]!);
        const c = closestOn(F, front.pl);
        crossLanes.push({ id: `x${crossLanes.length}`, pl: [c.pt, F, B], w: LANE_W, cls: "lane", role: "cross-lane" });
        ends[e] = c.d < hw + 3;
      }
      const st: Street = { id: `b${ln.f.id}${ri}`, pl: lane, w: LANE_W, cls: "lane", role: "back-lane" };
      streets.push(st);
      laneJoins.push({ lane: st.id, ends });
    });
  }
  streets.push(...crossLanes);
  T["lanes"] = Math.round(performance.now() - t0); t0 = performance.now();

  // ---- Phase B: plot series (rank order); corners by construction: earlier (higher-rank) plots win ----
  const segs: { a: Vec; b: Vec; r: number; box: Box; street: string }[] = [];
  for (const s of streets) for (let i = 1; i < s.pl.length; i++) segs.push({ a: s.pl[i - 1]!, b: s.pl[i]!, r: s.w / 2, box: boxOf([s.pl[i - 1]!, s.pl[i]!], s.w), street: s.id });
  const placed: { ring: Vec[]; box: Box }[] = [];
  const blocked = (ring: Vec[]): boolean => {
    const bx = boxOf(ring);
    const sr = shrink(ring, 0.35);
    for (const s of segs) {
      if (!boxHit(bx, s.box)) continue;
      for (let i = 0; i < sr.length; i++) if (segSegDist(sr[i]!, sr[(i + 1) % sr.length]!, s.a, s.b) < s.r - 0.4) return true;
    }
    if (ringsOverlap(sr, mRing)) return true;
    for (const q of placed) if (boxHit(bx, q.box) && ringsOverlap(sr, q.ring)) return true;
    return false;
  };
  // series = runs of one rank between bends (> 25 deg over 12 m)
  const seriesDefs: { ln: Line; i0: number; i1: number; rank: number; key: string; lo: number; hi: number }[] = [];
  for (const ln of L) {
    let i0 = 0, lo = 0;
    for (let i = 1; i < ln.pts.length; i++) {
      const bend = i >= 6 && i + 6 < ln.pts.length && i - i0 > 8 && angDeg(sub(ln.pts[i]!, ln.pts[i - 6]!), sub(ln.pts[i + 6]!, ln.pts[i]!)) > 25;
      if (ln.rank[i] !== ln.rank[i0] || bend || i === ln.pts.length - 1) {
        // chord window: across a rank change the line continues; at a bend the series' own range
        seriesDefs.push({ ln, i0, i1: i, rank: ln.rank[i0]!, key: `${ln.f.id}.${seriesDefs.length}`, lo, hi: bend ? i : ln.pts.length - 1 });
        if (bend) lo = i;
        i0 = i;
      }
    }
  }
  seriesDefs.sort((a, b) => a.rank - b.rank || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const lineCum = new Map(L.map((ln) => { const c = [0]; for (let i = 1; i < ln.pts.length; i++) c.push(c[i - 1]! + dist(ln.pts[i - 1]!, ln.pts[i]!)); return [ln, c] as const; }));
  const fr = SERIES_FRACTIONS.reduce((s, [, w]) => s + w, 0);
  let skipped = 0, shortened = 0;
  for (const sd of seriesDefs) {
    const { ln } = sd;
    const pts = ln.pts.slice(sd.i0, sd.i1 + 1);
    const r = rng("series", unit.id, sd.key);
    const [m0, m1] = SERIES_W_M[sd.rank - 1]!;
    const module = r.float(m0, m1);
    const S: PlotSeries = { id: sd.key, frontage: ln.f.id, unit: unit.id, rank: sd.rank, depth: 0, widths: [], plots: [], backLine: [], stage: 1 };
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + dist(pts[i - 1]!, pts[i]!));
    // side boundaries are square to the frontage: normal of the 20 m chord round s on the WHOLE line, so two series
    // meeting at a rank change share their boundary direction (no gap, no overlap)
    const lc = lineCum.get(ln)!, base = lc[sd.i0]!;
    const at = (s: number): { p: Vec; n: Vec; d: number; rk: number } => {
      const u = base + s;
      let i = 1; while (i < ln.pts.length - 1 && lc[i]! < u) i++;
      const t = Math.max(0, Math.min(1, (u - lc[i - 1]!) / Math.max(1e-9, lc[i]! - lc[i - 1]!)));
      const p = add(ln.pts[i - 1]!, mul(sub(ln.pts[i]!, ln.pts[i - 1]!), t));
      let ja = sd.lo; while (ja < sd.hi && lc[ja]! < u - 10) ja++;
      let jb = sd.hi; while (jb > sd.lo && lc[jb]! > u + 10) jb--;
      const ii = Math.min(sd.i1, Math.max(sd.i0, i));
      return { p, n: left(nrm(sub(ln.pts[jb]!, ln.pts[ja]!))), d: ln.depth[ii]!, rk: ln.rank[ii]! };
    };
    const total = cum.at(-1)!;
    let s = 0;
    while (s < total - 3.5) {
      let x = r.next() * fr, fx = 1;
      for (const [fq, w] of SERIES_FRACTIONS) { x -= w; if (x < 0) { fx = fq; break; } }
      let w = Math.max(4, Math.min(PLOT_W_CLAMP_M[1], module * fx));
      if (total - (s + w) < 4) w = total - s;
      if (w > PLOT_W_CLAMP_M[1] + 1e-9) w = (total - s) / 2;
      const A = at(s), B = at(s + w);
      const d = Math.min(A.d, B.d);
      let ok = false;
      for (let dd = d; dd >= 0.4 * d && dd >= 10; dd -= 2) {
        const quad: Vec[] = [A.p, B.p, add(B.p, mul(B.n, dd)), add(A.p, mul(A.n, dd))];
        if (blocked(quad)) continue;
        const pl: Plot = { id: `${S.id}.${S.plots.length}`, series: S.id, rank: A.rk, quad, front: [A.p, B.p], sides: [A.n, B.n], depth: dd };
        S.plots.push(pl); S.widths.push(w); placed.push({ ring: quad, box: boxOf(quad) });
        if (dd < d - 2) shortened++;
        ok = true; break;
      }
      if (!ok) skipped++;
      s += ok ? w : 1; // a blocked slot: step 1 m and retry (the corner plot's wedge stays its yard)
    }
    S.depth = S.plots.reduce((t, q) => t + q.depth, 0) / Math.max(1, S.plots.length);
    S.backLine = S.plots.map((q) => q.quad[3]!).concat(S.plots.length ? [S.plots.at(-1)!.quad[2]!] : []);
    if (S.plots.length > 0) unit.series.push(S);
  }
  unit.frontages.push(...L.map((l) => l.f));
  T["series"] = Math.round(performance.now() - t0);

  // ---- metrics ----
  const plots = unit.series.flatMap((s) => s.plots);
  // market edges faced: sample the market ring every 1 m except the street mouths; faced if a plot front lies within 1 m
  let mTot = 0, mFaced = 0;
  const isMouth = (q: Vec): boolean => mouths.some(([a, b]) => ptSeg(q, a, b) < 0.6);
  for (let i = 0; i < mRing.length; i++) {
    const a = mRing[i]!, b = mRing[(i + 1) % mRing.length]!, L = dist(a, b);
    for (let t = 0.5; t < L; t += 1) {
      const q = add(a, mul(sub(b, a), t / L));
      if (isMouth(q)) continue;
      mTot++;
      if (plots.some((pl) => ptSeg(q, pl.front[0], pl.front[1]) < 1)) mFaced++;
    }
  }
  let pairs = 0, par = 0;
  for (const S of unit.series) for (let i = 1; i < S.plots.length; i++) {
    const a = S.plots[i - 1]!, b = S.plots[i]!;
    if (dist(a.front[1], b.front[0]) > 0.5) continue; // not adjacent (skipped slot between)
    pairs++; if (angDeg(a.sides[1], b.sides[1]) <= 5 && angDeg(a.sides[0], a.sides[1]) <= 5) par++;
  }
  const realStreets = streets.filter((s) => s.role !== "back-lane");
  let noFront = 0;
  for (const pl of plots) {
    const mid = mul(add(pl.front[0], pl.front[1]), 0.5);
    const onStreet = realStreets.some((s) => Math.abs(closestOn(mid, s.pl).d - s.w / 2) < 1.2 && closestOn(mid, s.pl).d < s.w / 2 + 1.2);
    const onMarket = mRing.some((v, i) => ptSeg(mid, v, mRing[(i + 1) % mRing.length]!) < 1);
    if (!onStreet && !onMarket) noFront++;
  }
  const r1 = plots.filter((q) => q.rank === 1).map((q) => q.depth).sort((a, b) => a - b);
  const ws = unit.series.flatMap((s) => s.widths).sort((a, b) => a - b);
  const mA = area(mRing);
  report = {
    ...report, form, meetDeg: Math.round(meetDeg), prefixM, culture, marketM2: Math.round(mA), m2PerInh: +(mA / P).toFixed(2),
    plots: plots.length, series: unit.series.length, rank1: r1.length, r1DepthMed: r1.length ? Math.round(r1[r1.length >> 1]!) : 0,
    widthMed: +(ws[ws.length >> 1] ?? 0).toFixed(1), shortened, skippedSlots: skipped,
    marketFacedPct: +((100 * mFaced) / Math.max(1, mTot)).toFixed(1), parallelPct: +((100 * par) / Math.max(1, pairs)).toFixed(1), pairs, noFront,
    backLanes: laneJoins.length, backLanesJoinedBoth: laneJoins.filter((l) => l.ends[0] && l.ends[1]).length, crossLanes: crossLanes.length,
  };
  VIEW = centroid(mRing);

  // ---- emit M1-shaped entities for debug-svg ----
  const nodes: StreetNode[] = [], edges: StreetEdge[] = [];
  const nodeAt = new Map<string, string>();
  const nodeFor = (v: Vec): string => {
    const key = `${Math.round(v[0] * 10)},${Math.round(v[1] * 10)}`;
    let id = nodeAt.get(key);
    if (id === undefined) { id = ctx.ids.next("streetNodes"); nodeAt.set(key, id); nodes.push({ id, layer: ctx.layer.id, origin: "generated", at: v }); }
    return id;
  };
  for (const s of streets) edges.push({ id: ctx.ids.next("streetEdges"), layer: ctx.layer.id, origin: "generated", from: nodeFor(s.pl[0]!), to: nodeFor(s.pl.at(-1)!), class: s.cls, path: s.pl, widthM: s.w, tags: { role: s.role } } as StreetEdge);
  const lots: unknown[] = [];
  const blk = ctx.ids.next("blocks"), fe = edges[0]!.id;
  const lot = (ring: Vec[], use: string, tags: Record<string, string>): void => { lots.push({ id: ctx.ids.next("lots"), layer: ctx.layer.id, origin: "generated", area: { outer: ring }, block: blk, frontage: fe, use, buildings: "derived", density: 0, tags }); };
  lot(mRing, "open", { role: "market" });
  for (const S of unit.series) for (const pl of S.plots) lot(pl.quad, pl.rank === 1 ? "commercial" : "residential", { series: S.id });
  return { entities: { streetNodes: nodes, streetEdges: edges, lots, blocks: [{ id: blk, layer: ctx.layer.id, origin: "generated", area: { outer: [[-9e3, -9e3], [-8999, -9e3], [-8999, -8999]] } }] } as never, demolish: [] };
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
const H = 150;
const svg = debugSvg(res.model as never, { px: 1600, buildings: false, title: `${preset} ${seed} F2: ${String(report["form"])} market, series, back lanes (300 m)`, view: { minX: VIEW[0] - H, maxX: VIEW[0] + H, minY: VIEW[1] - H, maxY: VIEW[1] + H } } as never);
writeFileSync(`${outDir}${preset}-${seed}.svg`, svg);
const svgW = debugSvg(res.model as never, { px: 1600, buildings: false, title: `${preset} ${seed} F2 overview (800 m)`, view: { minX: VIEW[0] - 400, maxX: VIEW[0] + 400, minY: VIEW[1] - 400, maxY: VIEW[1] + 400 } } as never);
writeFileSync(`${outDir}${preset}-${seed}-wide.svg`, svgW);
console.log(JSON.stringify({ preset, seed, totalMs: total, T, ...report }));
