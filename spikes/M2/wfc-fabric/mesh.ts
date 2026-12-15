// SPDX-License-Identifier: GPL-3.0-or-later
// Throwaway spike code (M2 wfc-fabric W1b). Idea source: docs/research/wfc-fabric.md §2.1 (Stalberg-style relaxed quad mesh).
// Rebuilt: chains first (resampled at s, shared vertices at junctions), conforming Delaunay triangulation of chain vertices + a
// polar lattice kept away from the chains, random pairing (never across a chain), subdivision with chain midpoints on the polyline,
// rotate-and-average relaxation, local untangle. Written fresh.
// Usage: node mesh.ts <preset> <seed> [outdir=out/W1b]   Env: LEVEL (1 chains, 2 +apex triangles, 3 +shore chain/sliver merge, 4 +untangle; default 4),
// SMIN/SMAX/SEXP (size field), ITERS, ALPHA, TAG.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
type V = [number, number];
const [preset = "town", seed = "s0", outArg = "out/W1b"] = process.argv.slice(2);
const HERE = new URL(".", import.meta.url).pathname;
const OUT = `${HERE}${outArg}/`; mkdirSync(OUT, { recursive: true });
const ARM = `${HERE}out/W1a/`;
const LEVEL = Number(process.env["LEVEL"] ?? 4), ITERS = Number(process.env["ITERS"] ?? 40), ALPHA = Number(process.env["ALPHA"] ?? 0.6);
const SMIN = Number(process.env["SMIN"] ?? 18.5), SMAX = Number(process.env["SMAX"] ?? 38), SEXP = Number(process.env["SEXP"] ?? 1.6);
const PROX = 0.34, CORNER = 30, JIT = Number(process.env["JIT"] ?? 0.3), PSKIP = Number(process.env["PSKIP"] ?? 0.8);
const arm = JSON.parse(readFileSync(`${ARM}arm-${preset}-${seed}.json`, "utf8")) as { M: V; R0: number; mRing: V[]; streets: { id: string; role: string; pl: V[] }[]; water: { outer: V[] }[] };
const t00 = performance.now();
let rs = 0; for (const c of `${preset}/${seed}/mesh`) rs = (Math.imul(rs, 31) + c.charCodeAt(0)) | 0;
const rnd = (): number => { rs = (rs + 0x6d2b79f5) | 0; let t = Math.imul(rs ^ (rs >>> 15), 1 | rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const dist = (a: V, b: V): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const M = arm.M, R0 = arm.R0, RM = Math.max(400, 1.25 * R0);
const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));
// size field: land-value proxy = distance to the market, strong ramp (14 m core -> ~36 m edge)
const sAt = (p: V): number => SMIN + (SMAX - SMIN) * Math.pow(clamp01((dist(p, M) / R0 - 0.1) / 0.8), SEXP);
function pip(p: V, r: V[]): boolean { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i]![1] > p[1]) !== (r[j]![1] > p[1]) && p[0] < ((r[j]![0] - r[i]![0]) * (p[1] - r[i]![1])) / (r[j]![1] - r[i]![1]) + r[i]![0]) c = !c; return c; }
function resample(pl: V[], step: number): V[] {
  const o: V[] = [pl[0]!];
  for (let i = 1; i < pl.length; i++) { const a = pl[i - 1]!, b = pl[i]!, n = Math.max(1, Math.round(dist(a, b) / step)); for (let k = 1; k <= n; k++) o.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
  return o;
}
class Poly {
  pts: V[]; cum: number[] = [0]; L = 0; grid = new Map<number, number[]>(); C = 30;
  constructor(pts: V[]) {
    this.pts = pts;
    for (let i = 1; i < pts.length; i++) this.cum.push((this.L += dist(pts[i - 1]!, pts[i]!)));
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!, b = pts[i]!;
      for (let x = Math.floor(Math.min(a[0], b[0]) / this.C); x <= Math.floor(Math.max(a[0], b[0]) / this.C); x++) for (let y = Math.floor(Math.min(a[1], b[1]) / this.C); y <= Math.floor(Math.max(a[1], b[1]) / this.C); y++) { const k = x * 100003 + y; (this.grid.get(k) ?? this.grid.set(k, []).get(k)!).push(i); }
    }
  }
  nearest(p: V, rad = 60): { d: number; t: number; pt: V } {
    let best = { d: Infinity, t: 0, pt: p };
    const seg = (i: number): void => {
      const a = this.pts[i - 1]!, b = this.pts[i]!, dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
      const q: V = [a[0] + dx * u, a[1] + dy * u], d = dist(p, q);
      if (d < best.d) best = { d, t: this.cum[i - 1]! + u * Math.sqrt(l2), pt: q };
    };
    const r = Math.ceil(rad / this.C);
    for (let x = Math.floor(p[0] / this.C) - r; x <= Math.floor(p[0] / this.C) + r; x++) for (let y = Math.floor(p[1] / this.C) - r; y <= Math.floor(p[1] / this.C) + r; y++) for (const i of this.grid.get(x * 100003 + y) ?? []) seg(i);
    if (best.d === Infinity) for (let i = 1; i < this.pts.length; i++) seg(i);
    return best;
  }
  at(t: number): V {
    t = Math.max(0, Math.min(this.L, t));
    let lo = 1, hi = this.pts.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (this.cum[m]! < t) lo = m + 1; else hi = m; }
    const a = this.pts[lo - 1]!, b = this.pts[lo]!, l = this.cum[lo]! - this.cum[lo - 1]!, u = l === 0 ? 0 : (t - this.cum[lo - 1]!) / l;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  }
}
const inWater = (p: V): boolean => arm.water.some((w) => pip(p, w.outer));
function segX(a: V, b: V, c: V, d: V): V | null {
  const d1x = b[0] - a[0], d1y = b[1] - a[1], d2x = d[0] - c[0], d2y = d[1] - c[1], den = d1x * d2y - d1y * d2x; if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * d2y - (c[1] - a[1]) * d2x) / den, u = ((c[0] - a[0]) * d1y - (c[1] - a[1]) * d1x) / den;
  return t > 0 && t < 1 && u > 0 && u < 1 ? [a[0] + d1x * t, a[1] + d1y * t] : null;
}
// ------------------------------------------------------------ step 1: raw runs -> chains
type Kind = "outer" | "shore" | "market-edge" | "route";
interface Raw { id: string; kind: Kind; pl: V[]; closed: boolean; P: Poly; forced: { t: number; j: number }[]; measure: V[] }
const raws: Raw[] = [];
const ringPoly = new Poly(resample([...arm.mRing, arm.mRing[0]!], 3));
const measureAll: { pt: V; ci: number }[] = [];
const addRaw = (id: string, kind: Kind, pl: V[], closed: boolean): Raw => { const r: Raw = { id, kind, pl, closed, P: new Poly(pl), forced: [], measure: [] }; raws.push(r); return r; };
const runsOf = (pl: V[], keep: (p: V, i: number) => boolean, minPts: number): V[][] => { const out: V[][] = []; let run: V[] = []; pl.forEach((p, i) => { if (keep(p, i)) run.push(p); else { if (run.length >= minPts) out.push(run); run = []; } }); if (run.length >= minPts) out.push(run); return out; };
// outer circle (domain boundary), dry arcs only
{
  const n = Math.ceil((2 * Math.PI * RM) / 3), pl: V[] = []; for (let i = 0; i <= n; i++) pl.push([M[0] + RM * Math.cos((2 * Math.PI * i) / n), M[1] + RM * Math.sin((2 * Math.PI * i) / n)]);
  if (!pl.some((p) => inWater(p))) addRaw("outer", "outer", pl, true); else { let k = 0; for (const r of runsOf(pl, (p) => !inWater(p), 6)) addRaw(`outer.${k++}`, "outer", r, false); }
}
// shore (L>=3): water outline inside the domain
if (LEVEL >= 3) arm.water.forEach((w, wi) => {
  const pl = resample([...w.outer, w.outer[0]!], 3); let k = 0;
  if (pl.every((p) => dist(p, M) <= RM)) addRaw(`shore${wi}`, "shore", pl, true);
  else for (const r of runsOf(pl, (p) => dist(p, M) <= RM + 2, 6)) addRaw(`shore${wi}.${k++}`, "shore", r, false);
});
addRaw("market", "market-edge", resample([...arm.mRing, arm.mRing[0]!], 3), true);
const juncs: { pt: V; shared: boolean }[] = [];
const addJ = (pt: V, shared: boolean): number => { for (let i = 0; i < juncs.length; i++) if (dist(juncs[i]!.pt, pt) < PROX * sAt(pt)) { juncs[i]!.shared ||= shared; return i; } juncs.push({ pt, shared }); return juncs.length - 1; };
const crossings = (pl: V[], onlyBefore: number): V[] => { const xs: V[] = []; for (let c = 0; c < onlyBefore; c++) { const B = raws[c]!.pl; for (let p = 1; p < pl.length; p++) for (let q = 1; q < B.length; q++) { if (Math.abs(pl[p]![0] - B[q]![0]) > 40) continue; const x = segX(pl[p - 1]!, pl[p]!, B[q - 1]!, B[q]!); if (x) xs.push(x); } } return xs; };
for (const s of [...arm.streets].sort((a, b) => (a.id < b.id ? -1 : 1))) {
  const pl = resample(s.pl, 3), before = raws.length; const xs = crossings(pl, before); let k = 0;
  const nearOther = (p: V): number => { let d = Infinity; for (let c = 0; c < before; c++) d = Math.min(d, raws[c]!.P.nearest(p, 40).d); return d; };
  const dry = (p: V): boolean => dist(p, M) <= RM + 4 && !pip(p, arm.mRing) && ringPoly.nearest(p).d >= 2 && !inWater(p);
  const prox = (p: V): boolean => nearOther(p) < PROX * sAt(p) && !xs.some((x) => dist(x, p) < 1.2 * sAt(p));
  const mpts: V[] = pl.filter((p) => dry(p));
  const runs = runsOf(pl, (p) => dry(p) && !prox(p), 5);
  for (const r of runs) { const R = addRaw(`${s.id}.${k++}`, "route", r, false); R.measure = mpts; }
  if (runs.length) for (const p of mpts) measureAll.push({ pt: p, ci: -1 });
}
// forced vertices: junctions (ends snapped onto other chains, crossings), corners, free ends
const regs = raws.length;
for (let i = 0; i < regs; i++) {
  const A = raws[i]!;
  if (!A.closed) for (const e of [0, A.pl.length - 1]) {
    let best: { d: number; pt: V; j: number; t: number } | null = null; const J = Math.max(16, 0.7 * sAt(A.pl[e]!));
    for (let j = 0; j < regs; j++) if (j !== i) { const n = raws[j]!.P.nearest(A.pl[e]!, 40); if (n.d < J && (!best || n.d < best.d)) best = { ...n, j }; }
    if (best) { const id = addJ(best.pt, true); A.pl[e] = juncs[id]!.pt; A.forced.push({ t: e === 0 ? 0 : A.P.L, j: id }); raws[best.j]!.forced.push({ t: raws[best.j]!.P.nearest(best.pt, 40).t, j: id }); }
    else A.forced.push({ t: e === 0 ? 0 : A.P.L, j: addJ(A.pl[e]!, false) });
  }
  for (let j = i + 1; j < regs; j++) { const B = raws[j]!; for (let p = 1; p < A.pl.length; p++) for (let q = 1; q < B.pl.length; q++) { if (Math.abs(A.pl[p]![0] - B.pl[q]![0]) > 10 || Math.abs(A.pl[p]![1] - B.pl[q]![1]) > 10) continue; const x = segX(A.pl[p - 1]!, A.pl[p]!, B.pl[q - 1]!, B.pl[q]!); if (x) { const id = addJ(x, true); A.forced.push({ t: A.P.nearest(x, 20).t, j: id }); B.forced.push({ t: B.P.nearest(x, 20).t, j: id }); } } }
  const pl = A.pl, n = pl.length;
  for (let q = 2; q < n - 2; q++) { const u: V = [pl[q]![0] - pl[q - 2]![0], pl[q]![1] - pl[q - 2]![1]], w: V = [pl[q + 2]![0] - pl[q]![0], pl[q + 2]![1] - pl[q]![1]]; const turn = (Math.abs(Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1])) * 180) / Math.PI; if (turn >= CORNER) { let ok = true; for (let d = -3; d <= 3 && ok; d++) if (d !== 0 && q + d >= 2 && q + d < n - 2) { const u2: V = [pl[q + d]![0] - pl[q + d - 2]![0], pl[q + d]![1] - pl[q + d - 2]![1]], w2: V = [pl[q + d + 2]![0] - pl[q + d]![0], pl[q + d + 2]![1] - pl[q + d]![1]]; if ((Math.abs(Math.atan2(u2[0] * w2[1] - u2[1] * w2[0], u2[0] * w2[0] + u2[1] * w2[1])) * 180) / Math.PI > turn) ok = false; } if (ok) A.forced.push({ t: A.P.cum[q]!, j: addJ(pl[q]!, A.kind === "market-edge") }); } }
}
// vertices: points, chain spans resampled at 2s (coarse), constraint edges
const PX: number[] = [], PY: number[] = []; const addP = (p: V): number => { PX.push(p[0]); PY.push(p[1]); return PX.length - 1; };
const juncV = new Map<number, number>(); const gj = (j: number): number => { let v = juncV.get(j); if (v === undefined) { v = addP(juncs[j]!.pt); juncV.set(j, v); } return v; };
interface Con { u: number; v: number; ci: number; t0: number; t1: number }
let cons: Con[] = []; const chainV: number[][] = raws.map(() => []);
const chainMember = new Map<number, number[]>(); const memb = (v: number, ci: number): void => { const a = chainMember.get(v) ?? chainMember.set(v, []).get(v)!; if (!a.includes(ci)) a.push(ci); };
const atC = (R: Raw, t: number): V => R.P.at(R.closed ? ((t % R.P.L) + R.P.L) % R.P.L : t);
raws.forEach((R, ci) => {
  let f = R.forced.slice().sort((a, b) => a.t - b.t || a.j - b.j).filter((q, i, a) => i === 0 || q.j !== a[i - 1]!.j);
  if (R.closed && f.length === 0) f = [{ t: 0, j: addJ(R.pl[0]!, false) }];
  const seq = f.map((q) => ({ t: q.t, v: gj(q.j) })); if (R.closed) seq.push({ t: seq[0]!.t + R.P.L, v: seq[0]!.v });
  chainV[ci]!.push(seq[0]!.v); memb(seq[0]!.v, ci);
  for (let k = 0; k + 1 < seq.length; k++) {
    const a = seq[k]!, b = seq[k + 1]!; let m = 0; const NS = Math.max(2, Math.ceil((b.t - a.t) / 3)); for (let i = 0; i < NS; i++) { const t = a.t + ((b.t - a.t) * (i + 0.5)) / NS; m += (b.t - a.t) / NS / (2 * sAt(atC(R, t))); }
    const kk = Math.max(R.closed && seq.length === 2 ? 3 : 1, Math.round(m)); let prev = a.v, pt = a.t;
    for (let i = 1; i <= kk; i++) { let t = a.t + ((b.t - a.t) * i) / kk, v: number; if (i === kk) { v = b.v; t = b.t; } else { // equal-measure placement
      let acc = 0, tt = a.t; const target = (m * i) / kk; while (acc < target && tt < b.t) { acc += 3 / (2 * sAt(atC(R, tt + 1.5))); tt += 3; } t = Math.min(b.t, tt) === b.t ? a.t + ((b.t - a.t) * i) / kk : tt; v = addP(atC(R, t)); }
      cons.push({ u: prev, v, ci, t0: pt, t1: t }); chainV[ci]!.push(v); memb(v, ci); prev = v; pt = t; }
  }
});
const nChainV = PX.length;
const chainPolys = chainV.map((vs) => new Poly(vs.map((v) => [PX[v]!, PY[v]!] as V)));
// ------------------------------------------------------------ interior points: polar lattice kept away from chains
{
  let r = 0, k = 0; const pts: V[] = [];
  const first = 1.7 * sAt(M); pts.push(M);
  for (r = first; r < RM + 10; k++) { const sc = 2 * sAt([M[0] + r, M[1]]); const n = Math.max(6, Math.round((2 * Math.PI * r) / sc)); const ph = rnd() * 6.2832; for (let i = 0; i < n; i++) { const a = ph + (2 * Math.PI * i) / n; pts.push([M[0] + r * Math.cos(a) + (rnd() - 0.5) * 2 * JIT * sc, M[1] + r * Math.sin(a) + (rnd() - 0.5) * 2 * JIT * sc]); } r += 0.8660254 * sc; }
  for (const p of pts) { if (dist(p, M) > RM - 0.5 * sAt(p)) continue; if (inWater(p)) continue; let ok = true; for (const P of chainPolys) { if (P.nearest(p, 60).d < 1.3 * sAt(p)) { ok = false; break; } } if (ok) addP(p); }
}
// ------------------------------------------------------------ conforming Delaunay (Bowyer-Watson, naive)
interface Tri { a: number; b: number; c: number; cx: number; cy: number; r2: number }
const mkTri = (a: number, b: number, c: number): Tri => {
  if ((PX[b]! - PX[a]!) * (PY[c]! - PY[a]!) - (PX[c]! - PX[a]!) * (PY[b]! - PY[a]!) < 0) [b, c] = [c, b];
  const ax = PX[a]!, ay = PY[a]!, bx = PX[b]! - ax, by = PY[b]! - ay, cx = PX[c]! - ax, cy = PY[c]! - ay, d = 2 * (bx * cy - by * cx);
  const ux = (cy * (bx * bx + by * by) - by * (cx * cx + cy * cy)) / d, uy = (bx * (cx * cx + cy * cy) - cx * (bx * bx + by * by)) / d;
  return { a, b, c, cx: ax + ux, cy: ay + uy, r2: ux * ux + uy * uy };
};
const BIG = 1e5; const S0v = addP([M[0] - BIG, M[1] - BIG]), S1v = addP([M[0] + BIG, M[1] - BIG]), S2v = addP([M[0], M[1] + BIG]);
let tris: Tri[] = [mkTri(S0v, S1v, S2v)];
const ek = (a: number, b: number): number => (a < b ? a * 1048576 + b : b * 1048576 + a);
const insert = (p: number): void => {
  const bad: Tri[] = [], keep: Tri[] = []; const x = PX[p]!, y = PY[p]!;
  for (const t of tris) ((x - t.cx) ** 2 + (y - t.cy) ** 2 < t.r2 * (1 - 1e-12) ? bad : keep).push(t);
  const cnt = new Map<number, number>(); for (const t of bad) for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]] as [number, number][]) cnt.set(ek(u, v), (cnt.get(ek(u, v)) ?? 0) + 1);
  for (const t of bad) for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]] as [number, number][]) if (cnt.get(ek(u, v)) === 1) keep.push(mkTri(u, v, p));
  tris = keep;
};
for (let p = 0; p < S0v; p++) insert(p);
let nSplit = 0;
for (let pass = 0; pass < 8; pass++) {
  const es = new Set<number>(); for (const t of tris) { es.add(ek(t.a, t.b)); es.add(ek(t.b, t.c)); es.add(ek(t.c, t.a)); }
  const missing = cons.filter((c) => !es.has(ek(c.u, c.v))); if (missing.length === 0) break;
  const next: Con[] = []; const set = new Set(missing);
  for (const c of cons) { if (!set.has(c)) { next.push(c); continue; } const tm = (c.t0 + c.t1) / 2, w = addP(atC(raws[c.ci]!, tm)); nSplit++; insert(w); memb(w, c.ci); chainV[c.ci]!.push(w); next.push({ u: c.u, v: w, ci: c.ci, t0: c.t0, t1: tm }, { u: w, v: c.v, ci: c.ci, t0: tm, t1: c.t1 }); }
  cons = next;
}
const conMap = new Map<number, Con>(); for (const c of cons) conMap.set(ek(c.u, c.v), c);
// ------------------------------------------------------------ pairing + subdivision
const X: number[] = PX.slice(0, S0v), Y: number[] = PY.slice(0, S0v);
const pin = new Set<number>(); for (let v = 0; v < nChainV; v++) pin.add(v); for (const c of cons) { pin.add(c.u); pin.add(c.v); }
const keepT = tris.filter((t) => t.a < S0v && t.b < S0v && t.c < S0v && (() => { const q: V = [(PX[t.a]! + PX[t.b]! + PX[t.c]!) / 3, (PY[t.a]! + PY[t.b]! + PY[t.c]!) / 3]; return dist(q, M) < RM - 2 && !inWater(q); })());
const cornerAng = (ids: number[], k: number): { cr: number; ang: number } => { const n = ids.length, p = ids[(k + n - 1) % n]!, q = ids[k]!, r = ids[(k + 1) % n]!; const ux = X[p]! - X[q]!, uy = Y[p]! - Y[q]!, wx = X[r]! - X[q]!, wy = Y[r]! - Y[q]!; const cr = wx * uy - wy * ux; return { cr, ang: (Math.atan2(cr, ux * wx + uy * wy) * 180) / Math.PI }; };
const coarse: number[][] = [];
{
  const ed = new Map<number, number[]>(); keepT.forEach((t, i) => { for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]] as [number, number][]) (ed.get(ek(u, v)) ?? ed.set(ek(u, v), []).get(ek(u, v))!).push(i); });
  const order = keepT.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!]; }
  const used = new Set<number>();
  for (const i of order) {
    if (used.has(i)) continue; const t = keepT[i]!; const cand: { j: number; q: number[] }[] = [];
    const tv = [t.a, t.b, t.c];
    for (let k = 0; k < 3; k++) { const x = tv[k]!, y = tv[(k + 1) % 3]!, z1 = tv[(k + 2) % 3]!; if (conMap.has(ek(x, y))) continue; for (const j of ed.get(ek(x, y)) ?? []) if (j !== i && !used.has(j)) { const T2 = keepT[j]!; const z2 = [T2.a, T2.b, T2.c].find((v) => v !== x && v !== y)!; const q = [x, z2, y, z1]; let ok = true; for (let c = 0; c < 4; c++) { const { cr, ang } = cornerAng(q, c); if (cr === 0 || Math.abs(ang) < 42 || Math.abs(ang) > 138) ok = false; } if (ok) cand.push({ j, q }); } }
    used.add(i); if (cand.length && rnd() >= PSKIP) { const c = cand[Math.floor(rnd() * cand.length)]!; used.add(c.j); coarse.push(c.q); } else coarse.push(tv);
  }
}
let cells: number[][] = [];
{
  const mid = new Map<number, number>();
  const m = (a: number, b: number): number => { const k = ek(a, b); let v = mid.get(k); if (v === undefined) { const c = conMap.get(k); if (c) { const p = atC(raws[c.ci]!, (c.t0 + c.t1) / 2); v = X.length; X.push(p[0]); Y.push(p[1]); pin.add(v); memb(v, c.ci); } else { v = X.length; X.push((X[a]! + X[b]!) / 2); Y.push((Y[a]! + Y[b]!) / 2); } mid.set(k, v); } return v; };
  for (const c of coarse) { const n = c.length, ctr = X.length; X.push(c.reduce((s, v) => s + X[v]!, 0) / n); Y.push(c.reduce((s, v) => s + Y[v]!, 0) / n); for (let k = 0; k < n; k++) cells.push([c[k]!, m(c[k]!, c[(k + 1) % n]!), ctr, m(c[(k + n - 1) % n]!, c[k]!)]); }
}
const ccwFix = (): void => { for (const c of cells) { let a = 0; for (let k = 0; k < c.length; k++) a += X[c[k]!]! * Y[c[(k + 1) % c.length]!]! - X[c[(k + 1) % c.length]!]! * Y[c[k]!]!; if (a < 0) c.reverse(); } };
ccwFix();
const area = (c: number[]): number => { let a = 0; for (let k = 0; k < c.length; k++) a += X[c[k]!]! * Y[c[(k + 1) % c.length]!]! - X[c[(k + 1) % c.length]!]! * Y[c[k]!]!; return a / 2; };
const centroid = (c: number[]): V => [c.reduce((s, v) => s + X[v]!, 0) / c.length, c.reduce((s, v) => s + Y[v]!, 0) / c.length];
// topology helpers
let edgeCells = new Map<number, number[]>(); let nbrs: number[][] = []; let boundary = new Set<number>();
const topo = (): void => {
  edgeCells = new Map(); cells.forEach((c, i) => { for (let k = 0; k < c.length; k++) { const e = ek(c[k]!, c[(k + 1) % c.length]!); (edgeCells.get(e) ?? edgeCells.set(e, []).get(e)!).push(i); } });
  nbrs = Array.from({ length: X.length }, () => []); boundary = new Set();
  for (const e of [...edgeCells.keys()].sort((a, b) => a - b)) { const a = Math.floor(e / 1048576), b = e % 1048576; nbrs[a]!.push(b); nbrs[b]!.push(a); if (edgeCells.get(e)!.length === 1) { boundary.add(a); boundary.add(b); } }
};
// merge cell i into neighbour across edge (u,v); returns false if impossible
const mergeCells = (i: number, j: number, u: number, v: number): number[] | null => {
  const A = cells[i]!, B = cells[j]!; const rot = (c: number[], a: number, b: number): number[] | null => { const n = c.length; for (let k = 0; k < n; k++) if (c[k] === a && c[(k + 1) % n] === b) return [...c.slice(k + 1), ...c.slice(0, k + 1)]; return null; };
  let p = u, q = v, A2 = rot(A, p, q); if (!A2) { p = v; q = u; A2 = rot(A, p, q); } if (!A2) return null; // A2 = [q ... p]
  const B2 = rot(B, q, p); if (!B2) return null; // B2 = [p ... q]
  return [...A2, ...B2.slice(1, -1)];
};
topo();
const bandOf = (c: number[]): { inv: boolean; lo: number; hi: number } => { let lo = 180, hi = -180, inv = false; for (let k = 0; k < c.length; k++) { const { cr, ang } = cornerAng(c, k); if (cr <= 0) inv = true; lo = Math.min(lo, ang); hi = Math.max(hi, ang); } return { inv, lo, hi }; };
const isBad = (c: number[]): boolean => { const b = bandOf(c); if (b.inv || area(c) <= 0) return true; return c.length === 3 ? b.lo < 30 || b.hi > 120 : b.lo < 35 || b.hi > 145; };
// ------------------------------------------------------------ relaxation
const free = (v: number): boolean => !pin.has(v) && !boundary.has(v);
const NV0 = X.length;
for (let it = 0; it < 20; it++) { const nx = X.slice(), ny = Y.slice(); for (let v = 0; v < NV0; v++) { if (!free(v) || nbrs[v]!.length === 0) continue; let sx = 0, sy = 0; for (const w of nbrs[v]!) { sx += X[w]!; sy += Y[w]!; } nx[v] = sx / nbrs[v]!.length; ny[v] = sy / nbrs[v]!.length; } for (let v = 0; v < NV0; v++) { X[v] = nx[v]!; Y[v] = ny[v]!; } }
for (let it = 0; it < ITERS; it++) {
  const sx = new Float64Array(NV0), sy = new Float64Array(NV0), cnt = new Float64Array(NV0);
  for (const c of cells) {
    const n = c.length, [cx, cy] = centroid(c); let ax = 0, ay = 0, rr = 0;
    for (let k = 0; k < n; k++) { const dx = X[c[k]!]! - cx, dy = Y[c[k]!]! - cy, a = (-2 * Math.PI * k) / n, ca = Math.cos(a), sa = Math.sin(a); rr += Math.hypot(dx, dy) / n; ax += (dx * ca - dy * sa) / n; ay += (dx * sa + dy * ca) / n; }
    const l = Math.hypot(ax, ay) || 1; ax *= rr / l; ay *= rr / l;
    for (let k = 0; k < n; k++) { const a = (2 * Math.PI * k) / n, ca = Math.cos(a), sa = Math.sin(a); sx[c[k]!] += cx + ax * ca - ay * sa; sy[c[k]!] += cy + ax * sa + ay * ca; cnt[c[k]!] += 1; }
  }
  for (let v = 0; v < NV0; v++) { if (!free(v) || cnt[v] === 0) continue; X[v] = X[v]! + ALPHA * (sx[v]! / cnt[v]! - X[v]!); Y[v] = Y[v]! + ALPHA * (sy[v]! / cnt[v]! - Y[v]!); }
}
// slivers (L>=3, after relaxation): merge into the neighbour with the longest shared edge
let nSliverMerged = 0;
if (LEVEL >= 3) {
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i]; if (!c) continue; const s = sAt(centroid(c)); if (area(c) >= (s * s) / 4) continue;
    let best: { j: number; u: number; v: number; l: number } | null = null;
    for (let k = 0; k < c.length; k++) { const u = c[k]!, v = c[(k + 1) % c.length]!; for (const j of edgeCells.get(ek(u, v)) ?? []) if (j !== i && cells[j]) { const l = Math.hypot(X[u]! - X[v]!, Y[u]! - Y[v]!); if (!best || l > best.l) best = { j, u, v, l }; } }
    if (best) { const m = mergeCells(i, best.j, best.u, best.v); if (m && m.length >= 3 && m.length <= 6 && !isBad(m)) { cells[best.j] = m; (cells as (number[] | undefined)[])[i] = undefined; nSliverMerged++; } }
  }
  cells = cells.filter((c) => c) as number[][]; topo();
}
// ------------------------------------------------------------ untangle
const laplace = (iters: number): void => {
  for (let it = 0; it < iters; it++) {
    const act = new Set<number>(); for (const c of cells) if (isBad(c)) for (const v of c) { act.add(v); for (const w of nbrs[v]!) act.add(w); }
    if (act.size === 0) break;
    for (const v of [...act].sort((a, b) => a - b)) { if (!free(v) || nbrs[v]!.length === 0) continue; let sx = 0, sy = 0; for (const w of nbrs[v]!) { sx += X[w]!; sy += Y[w]!; } X[v] = 0.5 * X[v]! + (0.5 * sx) / nbrs[v]!.length; Y[v] = 0.5 * Y[v]! + (0.5 * sy) / nbrs[v]!.length; }
  }
};
const pen = (c: number[]): number => { let p = 0; const tri = c.length === 3; for (let k = 0; k < c.length; k++) { const { cr, ang } = cornerAng(c, k); if (cr <= 0) p += 400 + Math.abs(ang); const lo = tri ? 30 : 35, hi = tri ? 120 : 145; if (ang < lo) p += (lo - ang) ** 2; if (ang > hi) p += (ang - hi) ** 2; } return p; };
const polish = (rounds: number): void => { // pattern search on free vertices of bad cells: minimise the angle-band penalty of the incident cells
  for (let r = 0; r < rounds; r++) {
    const inc = new Map<number, number[]>(); cells.forEach((c, i) => { for (const v of c) (inc.get(v) ?? inc.set(v, []).get(v)!).push(i); });
    const act = new Set<number>(); for (const c of cells) if (isBad(c)) for (const v of c) act.add(v);
    if (act.size === 0) return; let moved = 0;
    for (const v of [...act].sort((a, b) => a - b)) {
      if (!free(v)) continue; const cs2 = (inc.get(v) ?? []).map((i) => cells[i]!); const base = (): number => cs2.reduce((s, c) => s + pen(c), 0); let cur = base(); let h = 0.3 * sAt([X[v]!, Y[v]!]);
      for (let q = 0; q < 6 && cur > 0; q++, h *= 0.6) for (let a = 0; a < 8; a++) { const ox = X[v]!, oy = Y[v]!; X[v] = ox + h * Math.cos((a * Math.PI) / 4); Y[v] = oy + h * Math.sin((a * Math.PI) / 4); const n = base(); if (n < cur - 1e-9) { cur = n; moved++; } else { X[v] = ox; Y[v] = oy; } }
    }
    if (!moved) return;
  }
};
let nCollapse = 0, nMerge = 0;
const collapse = (u: number, v: number): boolean => { // merge d into k; refuse pinned-pinned; roll back if any affected cell inverts
  if (pin.has(u) && pin.has(v)) return false; const k = pin.has(u) || !pin.has(v) ? u : v, d = k === u ? v : u;
  const aff: number[] = []; cells.forEach((c, i) => { if (c.includes(d)) aff.push(i); });
  const old = aff.map((i) => cells[i]!), ox = X[k]!, oy = Y[k]!;
  const ob0 = old.filter((c) => isBad(c)).length;
  if (!pin.has(k) && !pin.has(d)) { X[k] = (X[k]! + X[d]!) / 2; Y[k] = (Y[k]! + Y[d]!) / 2; }
  const nw = aff.map((i) => cells[i]!.map((x) => (x === d ? k : x)).filter((x, q, arr) => x !== arr[(q + 1) % arr.length]));
  let ok = nw.every((c) => c.length >= 3 && !bandOf(c).inv && area(c) > 0);
  void 0;
  if (ok) { const nb = nw.filter((c) => isBad(c)).length, ob = ob0; if (nb >= ob) ok = false; }
  if (ok) for (const w of nbrs[k]!) { /* neighbours' cells not containing d are unaffected except through k's move */ }
  if (ok && !pin.has(k)) { cells.forEach((c, i) => { if (!aff.includes(i) && c.includes(k) && (bandOf(c).inv || area(c) <= 0)) ok = false; }); }
  if (!ok) { X[k] = ox; Y[k] = oy; return false; }
  aff.forEach((i, q) => { cells[i] = nw[q]!; }); void old; for (const ci of chainMember.get(d) ?? []) memb(k, ci); chainMember.delete(d); return true;
};
const untangleCollapse = (acuteOnly: boolean): number => {
  let n = 0; topo();
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i]!; if (!isBad(c)) continue; let wk = -1, ws = 0;
    for (let k = 0; k < c.length; k++) { const { cr, ang } = cornerAng(c, k); if (acuteOnly && (cr <= 0 || ang >= 35)) continue; const sc = cr <= 0 ? 1000 : Math.max(35 - ang, ang - 145, 0); if (sc > ws) { ws = sc; wk = k; } }
    if (wk < 0) continue; const q = c[wk]!, nx = c[(wk + 1) % c.length]!, pv = c[(wk + c.length - 1) % c.length]!;
    const opts = [nx, pv].sort((a, b) => Math.hypot(X[a]! - X[q]!, Y[a]! - Y[q]!) - Math.hypot(X[b]! - X[q]!, Y[b]! - Y[q]!));
    for (const o of opts) if (collapse(q, o)) { n++; break; }
    if (n && i % 1 === 0) { cells = cells.filter((cc) => cc.length >= 3); }
    topo();
  }
  return n;
};
laplace(80);
const tag0 = LEVEL;
if (LEVEL === 2 || LEVEL === 3) { nCollapse += untangleCollapse(true); }
if (LEVEL >= 4) {
  for (let pass = 0; pass < 3; pass++) {
    topo(); laplace(30); polish(10);
    const n = untangleCollapse(false); nCollapse += n; topo(); laplace(30); polish(10);
    // merge fallback
    let nm = 0;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i]; if (!c || !isBad(c)) continue; const cand: { j: number; u: number; v: number; l: number }[] = [];
      for (let k = 0; k < c.length; k++) { const u = c[k]!, v = c[(k + 1) % c.length]!; for (const j of edgeCells.get(ek(u, v)) ?? []) if (j !== i && cells[j]) cand.push({ j, u, v, l: Math.hypot(X[u]! - X[v]!, Y[u]! - Y[v]!) }); }
      cand.sort((a, b) => b.l - a.l);
      for (const b of cand) { if (conMap.has(ek(b.u, b.v)) || (pin.has(b.u) && pin.has(b.v) && (chainMember.get(b.u) ?? []).some((x) => (chainMember.get(b.v) ?? []).includes(x)))) continue; const m = mergeCells(i, b.j, b.u, b.v); if (m && m.length >= 3 && m.length <= 6 && !isBad(m)) { cells[b.j] = m; (cells as (number[] | undefined)[])[i] = undefined; nm++; break; } }
    }
    cells = cells.filter((c) => c) as number[][]; nMerge += nm; topo();
    if (!cells.some((c) => isBad(c))) break;
  }
}
void tag0;
const buildMs = Math.round(performance.now() - t00);
// ------------------------------------------------------------ labels + export + numbers
topo();
const used = new Set<number>(); for (const c of cells) for (const v of c) used.add(v);
const remap = new Map<number, number>(); const vx: number[] = [], vy: number[] = []; for (const v of [...used].sort((a, b) => a - b)) { remap.set(v, vx.length); vx.push(X[v]!); vy.push(Y[v]!); }
const rc = cells.map((c) => c.map((v) => remap.get(v)!));
const KC: Record<Kind, string> = { outer: "outer", shore: "waterfront", "market-edge": "market-edge", route: "route" };
const edges: { a: number; b: number; label: string }[] = [];
for (const e of [...edgeCells.keys()].sort((a, b) => a - b)) {
  const a = Math.floor(e / 1048576), b = e % 1048576; let label = "free"; const ma = chainMember.get(a) ?? [], mb = chainMember.get(b) ?? [];
  const common = ma.filter((x) => mb.includes(x)); if (common.length && (conMap.has(e) || (pin.has(a) && pin.has(b)))) { const kinds = common.map((x) => raws[x]!.kind); label = KC[kinds.includes("route") ? "route" : kinds.includes("market-edge") ? "market-edge" : kinds[0]!]; }
  edges.push({ a: remap.get(a)!, b: remap.get(b)!, label });
}
const cellLab = cells.map((c) => (pip(centroid(c), arm.mRing) ? "market" : "land"));
let good = 0, inv = 0, ntri = 0, npoly = 0, ntriGood = 0; const cs: number[] = [], cpos: V[] = [];
for (const c of cells) { const b = bandOf(c), a = area(c); const bad = b.inv || a <= 0; if (bad) inv++; if (!isBad(c)) good++; if (c.length === 3) { ntri++; if (!isBad(c)) ntriGood++; } if (c.length > 4) npoly++; cs.push(c.length === 3 ? Math.sqrt(Math.abs(a) / 0.4330127) : Math.sqrt(Math.abs(a))); cpos.push(centroid(c)); }
// anchor deviation: every on-land raw route point vs the nearest chain (all kinds) drawn in the mesh; the chains' own span-ends included
const chainsFinal = raws.map((_, ci) => new Poly(chainV[ci]!.length ? ((): V[] => { const vs = chainV[ci]!; return vs.map((v) => [PX[v]!, PY[v]!] as V); })() : [[0, 0], [0, 0]]));
void chainsFinal;
// chain polylines in the order of their constraint edges (after splits)
const conChains: V[][][] = raws.map(() => []); for (const c of cons) conChains[c.ci]!.push([[PX[c.u]!, PY[c.u]!], [PX[c.v]!, PY[c.v]!]]);
const allSegs: { a: V; b: V }[] = []; for (const cl of conChains) for (const s of cl) allSegs.push({ a: s[0]!, b: s[1]! });
const segGrid = new Map<number, number[]>(); allSegs.forEach((s, i) => { for (let x = Math.floor(Math.min(s.a[0], s.b[0]) / 30) - 1; x <= Math.floor(Math.max(s.a[0], s.b[0]) / 30) + 1; x++) for (let y = Math.floor(Math.min(s.a[1], s.b[1]) / 30) - 1; y <= Math.floor(Math.max(s.a[1], s.b[1]) / 30) + 1; y++) (segGrid.get(x * 100003 + y) ?? segGrid.set(x * 100003 + y, []).get(x * 100003 + y)!).push(i); });
const dSeg = (p: V): number => { let d = Infinity; for (const i of segGrid.get(Math.floor(p[0] / 30) * 100003 + Math.floor(p[1] / 30)) ?? []) { const { a, b } = allSegs[i]!; const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, u = l2 === 0 ? 0 : clamp01(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2); d = Math.min(d, Math.hypot(p[0] - a[0] - dx * u, p[1] - a[1] - dy * u)); } return d; };
let devMax = 0, devRel = 0, devWorstAt: V = M; const seenM = new Set<string>();
for (const R of raws) for (const p of R.measure) { const k = p.join(","); if (seenM.has(k)) continue; seenM.add(k); if (dist(p, M) > RM - 8) continue; const d = dSeg(p); if (d === Infinity) continue; if (d / sAt(p) > devRel) { devRel = d / sAt(p); } if (d > devMax) { devMax = d; devWorstAt = p; } }
// chain vertices closer than s/3 to a chain they are not joined to
let viol = 0; raws.forEach((R, ci) => { for (const v of chainV[ci]!) { const p: V = [PX[v]!, PY[v]!]; for (let cj = 0; cj < raws.length; cj++) { if (cj === ci || (chainMember.get(v) ?? []).includes(cj)) continue; if (chainPolys[cj]!.nearest(p, 40).d < sAt(p) / 3) { viol++; break; } } } });
const sorted = cs.slice().sort((a, b) => a - b);
const mean = (a: number[]): number => a.reduce((s, v) => s + v, 0) / (a.length || 1);
const core = cs.filter((_, i) => dist(cpos[i]!, M) < 0.3 * R0), edgeC = cs.filter((_, i) => dist(cpos[i]!, M) > 0.9 * R0);
const nums = { preset, seed, level: LEVEL, buildMs, cells: cells.length, verts: vx.length, angleBandShare: good / cells.length, inverted: inv, triangles: ntri, trianglesInBand: ntriGood, polygons5plus: npoly, collapses: nCollapse, merges: nMerge, slivers: nSliverMerged, splits: nSplit, devMaxM: +devMax.toFixed(2), devMaxOverS: +devRel.toFixed(3), devAt: devWorstAt.map((x) => Math.round(x)), chainViol: viol, cellSideCore: +mean(core).toFixed(1), cellSideMid: +sorted[sorted.length >> 1]!.toFixed(1), cellSideEdge: +mean(edgeC).toFixed(1), nWaterfront: edges.filter((e) => e.label === "waterfront").length, nMarketEdge: edges.filter((e) => e.label === "market-edge").length, nRoute: edges.filter((e) => e.label === "route").length, marketCells: cellLab.filter((l) => l === "market").length };
const tag = process.env["TAG"] ?? "";
writeFileSync(`${OUT}mesh-${preset}-${seed}${tag}.json`, JSON.stringify({ ...nums, M, R0, v: vx.map((x, i) => [+x.toFixed(2), +vy[i]!.toFixed(2)]), cells: rc, cellLab, edges }));
writeFileSync(`${OUT}graph-mesh-${preset}-${seed}${tag}.json`, JSON.stringify({ name: `mesh-${preset}-${seed}`, centre: M, streets: edges.map((e) => ({ cls: "street", role: e.label, pl: [[vx[e.a]!, vy[e.a]!], [vx[e.b]!, vy[e.b]!]] })), plots: [] }));
writeFileSync(`${OUT}arm-${preset}-${seed}${tag}.json`, readFileSync(`${ARM}arm-${preset}-${seed}.json`));
console.log(JSON.stringify(nums));
if (process.env["DIAG"]) for (const c of cells) if (isBad(c)) { const b = bandOf(c); console.error("bad", c.length, "inv", b.inv, "ang", b.lo.toFixed(0), b.hi.toFixed(0), "at", centroid(c).map(Math.round).join(","), "pin", c.map((v) => (pin.has(v) ? 1 : 0)).join(""), "chains", c.map((v) => (chainMember.get(v) ?? []).map((x) => raws[x]!.id).join("+") || "-").join(" "), "val", c.map((v) => nbrs[v]!.length).join(",")); }
