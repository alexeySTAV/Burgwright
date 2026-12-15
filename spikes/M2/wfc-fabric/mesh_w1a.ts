// SPDX-License-Identifier: GPL-3.0-or-later
// Throwaway spike code (M2 wfc-fabric W1). Idea source: docs/research/wfc-fabric.md §2.1 (Stalberg-style relaxed quad mesh:
// hex triangle lattice -> random pairing -> subdivision -> rotate-and-average relaxation with route/shore chains pinned).
// Written fresh. Usage: node mesh.ts <preset> <seed>   (needs out/W1a/arm-<preset>-<seed>.json from armature.ts)
// Env: ITERS (relax iterations, 40), ALPHA (step, 0.6), FORKTRI (0|1 leave triangle cells at route forks), SMIN/SMAX/S0.
import { readFileSync, writeFileSync } from "node:fs";
type V = [number, number];
const [preset = "town", seed = "s0"] = process.argv.slice(2);
const OUT = new URL("out/W1a/", import.meta.url).pathname;
const ITERS = Number(process.env["ITERS"] ?? 40), ALPHA = Number(process.env["ALPHA"] ?? 0.6), FORKTRI = Number(process.env["FORKTRI"] ?? 0);
const ROUT = Number(process.env["ROUT"] ?? 60);
const MIXW = Number(process.env["MIXW"] ?? 0.3);
const SMIN = Number(process.env["SMIN"] ?? 14), SMAX = Number(process.env["SMAX"] ?? 36), S0 = 24;
const arm = JSON.parse(readFileSync(`${OUT}arm-${preset}-${seed}.json`, "utf8")) as { M: V; R0: number; mRing: V[]; streets: { id: string; role: string; pl: V[] }[]; water: { outer: V[] }[] };
const t00 = performance.now();
// ------------------------------------------------------------ helpers
let rs = 0; for (const c of `${preset}/${seed}/mesh`) rs = (Math.imul(rs, 31) + c.charCodeAt(0)) | 0;
const rnd = (): number => { rs = (rs + 0x6d2b79f5) | 0; let t = Math.imul(rs ^ (rs >>> 15), 1 | rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const dist = (a: V, b: V): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const M = arm.M, R0 = arm.R0, RM = Math.max(400, 1.25 * R0);
const smooth01 = (t: number): number => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
// cell size from distance to the market (proxy for the land-value field: 14 m core -> 36 m edge, ~24 m at 0.45 R0)
const sAt = (p: V): number => SMIN + (SMAX - SMIN) * smooth01((dist(p, M) / R0 - 0.1) / 1.1);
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
  /** nearest point: distance, arclength, point. rad limits the bucket search (falls back to brute force if nothing found). */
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
// ------------------------------------------------------------ inputs: chains (market ring, routes clipped to dry land outside the market)
interface Chain { id: string; kind: "market-edge" | "route"; pts: V[]; closed: boolean }
const ring = resample([...arm.mRing, arm.mRing[0]!], 3);
const chains: Chain[] = [{ id: "market", kind: "market-edge", pts: ring, closed: true }];
const ringPoly = new Poly(ring);
for (const s of [...arm.streets].sort((a, b) => (a.id < b.id ? -1 : 1))) {
  const pl = resample(s.pl, 3); let run: V[] = []; let k = 0;
  const flush = (): void => { if (run.length > 8) chains.push({ id: `${s.id}.${k++}`, kind: "route", pts: run, closed: false }); run = []; };
  for (const p of pl) { if (dist(p, M) > RM - ROUT || pip(p, arm.mRing) || ringPoly.nearest(p).d < 2 || inWater(p)) flush(); else run.push(p); }
  flush();
}
const polys = chains.map((c) => new Poly(c.pts));
const shore = arm.water.map((w) => new Poly(resample([...w.outer, w.outer[0]!], 8)));
// anchors: free endpoints stay; endpoints within 14 m of another chain become T anchors on it; crossings are anchors on both
interface Anchor { pt: V; chains: Set<number>; v: number }
const anchors: Anchor[] = [];
const addAnchor = (pt: V, ci: number): void => { let a = anchors.find((q) => dist(q.pt, pt) < 7); if (!a) anchors.push((a = { pt, chains: new Set(), v: -1 })); a.chains.add(ci); };
chains.forEach((c, i) => {
  if (c.closed) return;
  for (const e of [0, c.pts.length - 1]) {
    let best: { d: number; pt: V; j: number } | null = null;
    polys.forEach((P, j) => { if (j === i) return; const n = P.nearest(c.pts[e]!, 20); if (n.d < 14 && (!best || n.d < best.d)) best = { d: n.d, pt: n.pt, j }; });
    if (best) { const b = best as { pt: V; j: number }; c.pts[e] = b.pt; addAnchor(b.pt, i); addAnchor(b.pt, b.j); } else addAnchor(c.pts[e]!, i);
  }
});
function segX(a: V, b: V, c: V, d: V): V | null {
  const d1x = b[0] - a[0], d1y = b[1] - a[1], d2x = d[0] - c[0], d2y = d[1] - c[1], den = d1x * d2y - d1y * d2x; if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * d2y - (c[1] - a[1]) * d2x) / den, u = ((c[0] - a[0]) * d1y - (c[1] - a[1]) * d1x) / den;
  return t > 0 && t < 1 && u > 0 && u < 1 ? [a[0] + d1x * t, a[1] + d1y * t] : null;
}
for (let i = 0; i < chains.length; i++) for (let j = i + 1; j < chains.length; j++) {
  const A = chains[i]!.pts, B = chains[j]!.pts;
  for (let p = 1; p < A.length; p++) for (let q = 1; q < B.length; q++) { if (Math.abs(A[p]![0] - B[q]![0]) > 200) continue; const x = segX(A[p - 1]!, A[p]!, B[q - 1]!, B[q]!); if (x) { addAnchor(x, i); addAnchor(x, j); } }
}
for (const c of chains) if (c.closed && ![...anchors].some((a) => a.chains.has(chains.indexOf(c)))) addAnchor(c.pts[0]!, chains.indexOf(c));
// ------------------------------------------------------------ lattice -> pairing -> subdivision
// radial warp: lattice radius rho -> real radius r with dr/drho = s(r)/S0
const warpR: number[] = [0]; { let r = 0; for (let k = 0; r < RM + 80; k++) { r += sAt([M[0] + r, M[1]]) / S0; warpR.push(r); } }
const warp = (q: V): V => { const rho = Math.hypot(q[0], q[1]); if (rho < 1e-9) return [M[0], M[1]]; const k = Math.min(warpR.length - 2, Math.floor(rho)), r = warpR[k]! + (warpR[k + 1]! - warpR[k]!) * (rho - k); return [M[0] + (q[0] / rho) * r, M[1] + (q[1] / rho) * r]; };
const X: number[] = [], Y: number[] = [];
const addV = (p: V): number => { X.push(p[0]); Y.push(p[1]); return X.length - 1; };
const A = 2 * S0, H = A * 0.8660254037844386, NI = Math.ceil(RM / A / 0.6) + 6, NJ = Math.ceil(RM / H / 0.6) + 6;
const lat = new Map<number, number>(); const latK = (i: number, j: number): number => (i + 1000) * 4096 + (j + 1000);
const spacingAt = (p: V): number => 2 * sAt(p);
for (let j = -NJ; j <= NJ; j++) for (let i = -NI; i <= NI; i++) { const q: V = [A * (i + 0.5 * (j & 1)), H * j]; if (Math.hypot(q[0], q[1]) > (RM + 150) / 0.9 && Math.hypot(q[0], q[1]) > RM * 1.5) continue; lat.set(latK(i, j), addV(warp(q))); }
// snap lattice vertices near routes / shoreline / ring onto them (closest first, refuse if a snapped vertex of the same line is within 0.6 spacing)
{
  const snapped: V[][] = [...polys, ...shore].map(() => []);
  const cand: { v: number; li: number; d: number; pt: V }[] = [];
  [...polys, ...shore].forEach((P, li) => { for (let v = 0; v < X.length; v++) { const p: V = [X[v]!, Y[v]!]; if (dist(p, M) > RM + 100) continue; const n = P.nearest(p, 40); if (n.d < 0.3 * spacingAt(p)) cand.push({ v, li, d: n.d, pt: n.pt }); } });
  cand.sort((a, b) => a.d - b.d || a.v - b.v); const done = new Set<number>();
  for (const c of cand) { if (done.has(c.v)) continue; if (snapped[c.li]!.some((q) => dist(q, c.pt) < 0.6 * spacingAt(c.pt))) continue; done.add(c.v); snapped[c.li]!.push(c.pt); X[c.v] = c.pt[0]; Y[c.v] = c.pt[1]; }
}
type Cell = number[];
let coarse: Cell[] = [];
for (let j = -NJ; j < NJ; j++) for (let i = -NI; i < NI; i++) {
  const g = (a: number, b: number): number | undefined => lat.get(latK(a, b));
  const tris = (j & 1) === 0 ? [[g(i, j), g(i + 1, j), g(i, j + 1)], [g(i, j), g(i, j + 1), g(i - 1, j + 1)]] : [[g(i, j), g(i + 1, j), g(i + 1, j + 1)], [g(i, j), g(i + 1, j + 1), g(i, j + 1)]];
  for (const t of tris) if (t.every((v) => v !== undefined)) { const c = t as number[]; const cx = (X[c[0]!]! + X[c[1]!]! + X[c[2]!]!) / 3, cy = (Y[c[0]!]! + Y[c[1]!]! + Y[c[2]!]!) / 3; if (dist([cx, cy], M) < RM + 20) coarse.push(c); }
}
// random pairing of triangles into quads
{
  const ek = (a: number, b: number): string => (a < b ? `${a},${b}` : `${b},${a}`);
  const ed = new Map<string, number[]>(); coarse.forEach((t, i) => { for (let k = 0; k < 3; k++) { const key = ek(t[k]!, t[(k + 1) % 3]!); (ed.get(key) ?? ed.set(key, []).get(key)!).push(i); } });
  const order = coarse.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!]; }
  const used = new Set<number>(); const out: Cell[] = [];
  for (const i of order) {
    if (used.has(i)) continue; const t = coarse[i]!; const nb: { j: number; k: number }[] = [];
    for (let k = 0; k < 3; k++) for (const j of ed.get(ek(t[k]!, t[(k + 1) % 3]!)) ?? []) if (j !== i && !used.has(j)) nb.push({ j, k });
    if (nb.length === 0) continue;
    const { j, k } = nb[Math.floor(rnd() * nb.length)]!; used.add(i); used.add(j);
    const x = t[k]!, y = t[(k + 1) % 3]!, z1 = t[(k + 2) % 3]!, T2 = coarse[j]!; const z2 = T2.find((v) => v !== x && v !== y)!;
    out.push([x, z2, y, z1]);
  }
  coarse.forEach((t, i) => { if (!used.has(i)) out.push(t); });
  coarse = out;
}
// subdivide once: quad -> 4 quads, triangle -> 3 quads
let cells: Cell[] = [];
{
  const mid = new Map<string, number>();
  const m = (a: number, b: number): number => { const k = a < b ? `${a},${b}` : `${b},${a}`; let v = mid.get(k); if (v === undefined) { v = addV([(X[a]! + X[b]!) / 2, (Y[a]! + Y[b]!) / 2]); mid.set(k, v); } return v; };
  for (const c of coarse) {
    const n = c.length, ctr = addV([c.reduce((s, v) => s + X[v]!, 0) / n, c.reduce((s, v) => s + Y[v]!, 0) / n]);
    for (let k = 0; k < n; k++) cells.push([c[k]!, m(c[k]!, c[(k + 1) % n]!), ctr, m(c[(k + n - 1) % n]!, c[k]!)]);
  }
}
// ------------------------------------------------------------ land: drop water cells, compact
{
  const keep = cells.filter((c) => { const p: V = [c.reduce((s, v) => s + X[v]!, 0) / 4, c.reduce((s, v) => s + Y[v]!, 0) / 4]; return !inWater(p); });
  const map = new Map<number, number>(); const nx: number[] = [], ny: number[] = [];
  cells = keep.map((c) => c.map((v) => { let w = map.get(v); if (w === undefined) { w = nx.length; map.set(v, w); nx.push(X[v]!); ny.push(Y[v]!); } return w; }));
  X.length = 0; Y.length = 0; X.push(...nx); Y.push(...ny);
}
const NV = X.length;
const ekey = (a: number, b: number): number => (a < b ? a * 1048576 + b : b * 1048576 + a);
const edgeCells = new Map<number, number[]>(); cells.forEach((c, i) => { for (let k = 0; k < c.length; k++) { const e = ekey(c[k]!, c[(k + 1) % c.length]!); (edgeCells.get(e) ?? edgeCells.set(e, []).get(e)!).push(i); } });
const nbrs: number[][] = Array.from({ length: NV }, () => []);
for (const e of [...edgeCells.keys()].sort((a, b) => a - b)) { const a = Math.floor(e / 1048576), b = e % 1048576; nbrs[a]!.push(b); nbrs[b]!.push(a); }
const boundary = new Uint8Array(NV); for (const [e, cs] of edgeCells) if (cs.length === 1) { boundary[Math.floor(e / 1048576)] = 1; boundary[e % 1048576] = 1; }
// ------------------------------------------------------------ route chains: shortest path between anchor vertices, pinned by fraction of chain length
const pin = new Map<number, V>(); const chainV: number[][] = chains.map(() => []);
{
  const taken = new Set<number>();
  for (const a of anchors) { let best = -1, bd = Infinity; for (let v = 0; v < NV; v++) if (!taken.has(v)) { const d = Math.hypot(X[v]! - a.pt[0], Y[v]! - a.pt[1]); if (d < bd) { bd = d; best = v; } } a.v = best; taken.add(best); if (bd < 60) pin.set(best, a.pt); }
  const FORBID = process.env["FORBID"] !== "0";
  const TURNK = Number(process.env["TURNK"] ?? 1.5);
  // Dijkstra over directed edges (state = u->w) so a turn penalty can discourage staircase chains
  const sharp = new Set<number>(); // (u,w,x) consecutive corners of one cell: a chain turning there would pinch the cell
  for (const c of cells) for (let k = 0; k < 4; k++) { const p = c[(k + 3) % 4]!, q = c[k]!, r = c[(k + 1) % 4]!; sharp.add((p * NV + q) * NV + r); sharp.add((r * NV + q) * NV + p); }
  const dijkstra = (a: number, b: number, P: Poly, strict = true): number[] | null => {
    const D = new Map<number, number>(), prev = new Map<number, number>(); const heap: [number, number][] = [];
    const push = (it: [number, number]): void => { heap.push(it); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p]![0] <= heap[i]![0]) break; [heap[p], heap[i]] = [heap[i]!, heap[p]!]; i = p; } };
    const pop = (): [number, number] => { const top = heap[0]!, last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l]![0] < heap[m]![0]) m = l; if (r < heap.length && heap[r]![0] < heap[m]![0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i]!, heap[m]!]; i = m; } } return top; };
    const ecost = (u: number, w: number): number => { const mx = (X[u]! + X[w]!) / 2, my = (Y[u]! + Y[w]!) / 2, s = sAt([mx, my]), dd = P.nearest([mx, my], 60).d; if (dd > 2.2 * s && w !== b) return Infinity; return Math.hypot(X[u]! - X[w]!, Y[u]! - Y[w]!) * (1 + 6 * (dd / s) ** 2) * (pin.has(w) && w !== b ? 5 : 1); };
    for (const w of nbrs[a]!) { const c = ecost(a, w); if (c < Infinity) { D.set(a * NV + w, c); push([c, a * NV + w]); } }
    let endKey = -1;
    while (heap.length) {
      const [d, st] = pop(); if (d > D.get(st)!) continue; const u = Math.floor(st / NV), w = st % NV; if (w === b) { endKey = st; break; }
      const dx = X[w]! - X[u]!, dy = Y[w]! - Y[u]!, dl = Math.hypot(dx, dy) || 1;
      for (const x of nbrs[w]!) {
        if (x === u || (strict && FORBID && sharp.has((u * NV + w) * NV + x))) continue; const c = ecost(w, x); if (c === Infinity) continue;
        const ex = X[x]! - X[w]!, ey = Y[x]! - Y[w]!, el = Math.hypot(ex, ey) || 1, cosT = (dx * ex + dy * ey) / (dl * el), turn = TURNK * sAt([X[w]!, Y[w]!]) * (1 - cosT);
        const nk = w * NV + x, nd = d + c + turn; if (nd < (D.get(nk) ?? Infinity)) { D.set(nk, nd); prev.set(nk, st); push([nd, nk]); }
      }
    }
    if (endKey < 0) return null; const out = [b]; let k = endKey; for (;;) { const u = Math.floor(k / NV); out.unshift(u); const p = prev.get(k); if (p === undefined) break; k = p; } return out;
  };
  chains.forEach((c, ci) => {
    const P = polys[ci]!; const my = anchors.filter((a) => a.chains.has(ci)).map((a) => ({ a, t: P.nearest(a.pt, 40).t })).sort((p, q) => p.t - q.t || p.a.v - q.a.v);
    if (my.length === 0) return;
    const seq = c.closed ? [...my, { a: my[0]!.a, t: P.L }] : my; const ts = c.closed ? [...my.map((q) => q.t - my[0]!.t), P.L - my[0]!.t] : my.map((q) => q.t);
    for (let k = 0; k + 1 < seq.length; k++) {
      const path = dijkstra(seq[k]!.a.v, seq[k + 1]!.a.v, P) ?? dijkstra(seq[k]!.a.v, seq[k + 1]!.a.v, P, false); if (!path) { console.error("no chain path", c.id, k); continue; }
      let L = 0; const cum = [0]; for (let i = 1; i < path.length; i++) cum.push((L += Math.hypot(X[path[i]!]! - X[path[i - 1]!]!, Y[path[i]!]! - Y[path[i - 1]!]!)));
      const t0 = ts[k]! + (c.closed ? my[0]!.t : 0), t1 = ts[k + 1]! + (c.closed ? my[0]!.t : 0);
      // arclength parameters: mix of projection (natural place) and fraction-of-chain (even spacing), made monotone with a minimum gap
      const tp = path.map((v, i) => { const fr = t0 + (L > 0 ? (cum[i]! / L) * (t1 - t0) : 0); const pr = P.nearest([X[v]!, Y[v]!], 60).t; return i === 0 ? t0 : i === path.length - 1 ? t1 : MIXW * fr + (1 - MIXW) * (c.closed && pr < t0 - 1 ? fr : Math.max(t0, Math.min(t1, pr))); });
      const gap = Math.max(1, 0.35 * ((t1 - t0) / Math.max(1, path.length - 1)));
      for (let i = 1; i < tp.length - 1; i++) tp[i] = Math.max(tp[i]!, tp[i - 1]! + gap);
      for (let i = tp.length - 2; i > 0; i--) tp[i] = Math.min(tp[i]!, tp[i + 1]! - gap);
      // sharp polyline corners get a chain vertex of their own
      for (let q = 1; q < P.pts.length - 1; q++) {
        const a = P.pts[q - 1]!, b = P.pts[q]!, d = P.pts[q + 1]!; const u: V = [b[0] - a[0], b[1] - a[1]], w: V = [d[0] - b[0], d[1] - b[1]];
        const turn = (Math.abs(Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1])) * 180) / Math.PI; const tc = P.cum[q]!;
        if (turn < 25 || tc <= t0 + gap || tc >= t1 - gap) continue;
        let bi = -1, bd = Infinity; for (let i = 1; i < tp.length - 1; i++) if (Math.abs(tp[i]! - tc) < bd) { bd = Math.abs(tp[i]! - tc); bi = i; }
        if (bi > 0 && tc > tp[bi - 1]! + 0.5 * gap && tc < tp[bi + 1]! - 0.5 * gap) tp[bi] = tc;
      }
      path.forEach((v, i) => { if (!pin.has(v)) pin.set(v, P.at(tp[i]!)); });
      if (c.closed && k + 1 === seq.length - 1) { /* wrap */ }
      chainV[ci]!.push(...(k === 0 ? path : path.slice(1)));
    }
  });
}
const pinnedBy = new Map<number, number>(); chainV.forEach((vs, ci) => vs.forEach((v) => { if (!pinnedBy.has(v)) pinnedBy.set(v, ci); }));
for (const [v, p] of pin) { X[v] = p[0]; Y[v] = p[1]; }
// ------------------------------------------------------------ relaxation: rotate-and-average; chain vertices pinned, shore boundary vertices re-projected onto the shore
const shoreProj = (v: number): void => { if (!boundary[v] || pin.has(v)) return; const p: V = [X[v]!, Y[v]!]; let best: { d: number; pt: V } | null = null; for (const S of shore) { const n = S.nearest(p, 60); if (!best || n.d < best.d) best = n; } if (best && best.d < 0.9 * sAt(p)) { X[v] = best.pt[0]; Y[v] = best.pt[1]; } };
for (let v = 0; v < NV; v++) shoreProj(v);
const ccwFix = (): void => { for (const c of cells) { let a = 0; for (let k = 0; k < 4; k++) a += X[c[k]!]! * Y[c[(k + 1) % 4]!]! - X[c[(k + 1) % 4]!]! * Y[c[k]!]!; if (a < 0) c.reverse(); } };
ccwFix();
const LAPIT = Number(process.env["LAPIT"] ?? 20);
for (let it = 0; it < LAPIT; it++) { // unfold: plain Laplacian on free interior vertices
  const nx = new Float64Array(NV), ny = new Float64Array(NV);
  for (let v = 0; v < NV; v++) { if (pin.has(v) || boundary[v]) { nx[v] = X[v]!; ny[v] = Y[v]!; continue; } let sx = 0, sy = 0; for (const w of nbrs[v]!) { sx += X[w]!; sy += Y[w]!; } nx[v] = sx / nbrs[v]!.length; ny[v] = sy / nbrs[v]!.length; }
  for (let v = 0; v < NV; v++) { X[v] = nx[v]!; Y[v] = ny[v]!; }
}
for (let it = 0; it < ITERS; it++) {
  const sx = new Float64Array(NV), sy = new Float64Array(NV), cnt = new Float64Array(NV);
  for (const c of cells) {
    const cx = (X[c[0]!]! + X[c[1]!]! + X[c[2]!]! + X[c[3]!]!) / 4, cy = (Y[c[0]!]! + Y[c[1]!]! + Y[c[2]!]!+ Y[c[3]!]!) / 4;
    let ax = 0, ay = 0, rr = 0;
    for (let k = 0; k < 4; k++) { let dx = X[c[k]!]! - cx, dy = Y[c[k]!]! - cy; rr += Math.hypot(dx, dy) / 4; for (let q = 0; q < k; q++) [dx, dy] = [dy, -dx]; ax += dx / 4; ay += dy / 4; }
    const l = Math.hypot(ax, ay) || 1; ax *= rr / l; ay *= rr / l;
    for (let k = 0; k < 4; k++) { let dx = ax, dy = ay; for (let q = 0; q < k; q++) [dx, dy] = [-dy, dx]; sx[c[k]!] += cx + dx; sy[c[k]!] += cy + dy; cnt[c[k]!] += 1; }
  }
  for (let v = 0; v < NV; v++) { if (pin.has(v) || cnt[v] === 0) continue; X[v] = X[v]! + ALPHA * (sx[v]! / cnt[v]! - X[v]!); Y[v] = Y[v]! + ALPHA * (sy[v]! / cnt[v]! - Y[v]!); shoreProj(v); }
}
// untangle: Laplacian on free vertices of inverted / out-of-band cells (and their neighbours) until none is inverted
const cellBad = (c: number[]): boolean => { for (let k = 0; k < 4; k++) { const p = c[(k + 3) % 4]!, q = c[k]!, r = c[(k + 1) % 4]!; const ux = X[p]! - X[q]!, uy = Y[p]! - Y[q]!, wx = X[r]! - X[q]!, wy = Y[r]! - Y[q]!; const cr = wx * uy - wy * ux; const ang = (Math.abs(Math.atan2(cr, ux * wx + uy * wy)) * 180) / Math.PI; if (cr <= 0 || ang < 30 || ang > 150) return true; } return false; };
for (let it = 0; it < Number(process.env["UNT"] ?? 80); it++) {
  const act = new Set<number>(); for (const c of cells) if (cellBad(c)) for (const v of c) { act.add(v); for (const w of nbrs[v]!) act.add(w); }
  if (act.size === 0) break;
  for (const v of [...act].sort((a, b) => a - b)) { if (pin.has(v)) continue; let sx = 0, sy = 0; for (const w of nbrs[v]!) { sx += X[w]!; sy += Y[w]!; } X[v] = 0.5 * X[v]! + 0.5 * sx / nbrs[v]!.length; Y[v] = 0.5 * Y[v]! + 0.5 * sy / nbrs[v]!.length; shoreProj(v); }
}
const buildMs = Math.round(performance.now() - t00);
// ------------------------------------------------------------ labels + export + gate numbers
const edges: { a: number; b: number; label: string }[] = [];
const chainEdge = new Map<number, string>(); chainV.forEach((vs, ci) => { for (let i = 1; i < vs.length; i++) if (vs[i] !== vs[i - 1]) chainEdge.set(ekey(vs[i - 1]!, vs[i]!), chains[ci]!.kind); });
let nWater = 0, nOuter = 0;
for (const e of [...edgeCells.keys()].sort((a, b) => a - b)) {
  const a = Math.floor(e / 1048576), b = e % 1048576; let label = chainEdge.get(e) ?? "free";
  if (label === "free" && edgeCells.get(e)!.length === 1) { const mp: V = [(X[a]! + X[b]!) / 2, (Y[a]! + Y[b]!) / 2]; const d = Math.min(...shore.map((S) => S.nearest(mp, 60).d)); if (d < 0.35 * sAt(mp)) { label = "waterfront"; nWater++; } else { label = "outer"; nOuter++; } }
  edges.push({ a, b, label });
}
const cellLab = cells.map((c) => (pip([(X[c[0]!]! + X[c[1]!]! + X[c[2]!]! + X[c[3]!]!) / 4, (Y[c[0]!]! + Y[c[1]!]! + Y[c[2]!]! + Y[c[3]!]!) / 4], arm.mRing) ? "market" : "land"));
let good = 0, inv = 0; const cs: number[] = [];
for (const c of cells) {
  let ok = true, bad = false, A2 = 0;
  for (let k = 0; k < 4; k++) {
    const p = c[(k + 3) % 4]!, q = c[k]!, r = c[(k + 1) % 4]!; const ux = X[p]! - X[q]!, uy = Y[p]! - Y[q]!, wx = X[r]! - X[q]!, wy = Y[r]! - Y[q]!;
    const cr = wx * uy - wy * ux; // ccw polygon: interior on the left, so (next - q) x (prev - q) should be > 0
    if (cr <= 0) bad = true; const ang = (Math.abs(Math.atan2(cr, ux * wx + uy * wy)) * 180) / Math.PI; if (ang < 35 || ang > 145) ok = false;
    A2 += X[q]! * Y[r]! - X[r]! * Y[q]!;
  }
  if (bad || A2 <= 0) inv++; if (ok && !bad) good++; cs.push(Math.sqrt(Math.abs(A2) / 2));
}
// route-chain deviation: Hausdorff of the chain edges against the polyline (both directions), per chain, in metres and relative to local s
let devMax = 0, devRel = 0;
chains.forEach((c, ci) => {
  const vs = chainV[ci]!; if (vs.length < 2) return; const cp = new Poly(resample(vs.map((v) => [X[v]!, Y[v]!] as V), 2)); const P = polys[ci]!;
  for (const q of cp.pts) { const n = P.nearest(q, 60); devMax = Math.max(devMax, n.d); devRel = Math.max(devRel, n.d / sAt(q)); }
  for (const q of resample(P.pts.filter((_, i) => i % 1 === 0), 2)) { if (P.nearest(q, 5).t < P.nearest(P.pts[0]!, 5).t - 1) continue; const n = cp.nearest(q, 60); if (n.d < 90) { devMax = Math.max(devMax, n.d); devRel = Math.max(devRel, n.d / sAt(q)); } }
});
const sorted = cs.slice().sort((a, b) => a - b);
const core = cs.filter((_, i) => dist([cells[i]!.reduce((s, v) => s + X[v]!, 0) / 4, cells[i]!.reduce((s, v) => s + Y[v]!, 0) / 4], M) < 0.3 * R0), edgeC = cs.filter((_, i) => dist([cells[i]!.reduce((s, v) => s + X[v]!, 0) / 4, cells[i]!.reduce((s, v) => s + Y[v]!, 0) / 4], M) > 0.9 * R0);
const mean = (a: number[]): number => a.reduce((s, v) => s + v, 0) / (a.length || 1);
const nums = { preset, seed, buildMs, cells: cells.length, verts: NV, angleBandShare: good / cells.length, inverted: inv, devMaxM: +devMax.toFixed(2), devMaxOverS: +devRel.toFixed(3), cellSideCore: +mean(core).toFixed(1), cellSideMid: +sorted[sorted.length >> 1]!.toFixed(1), cellSideEdge: +mean(edgeC).toFixed(1), chains: chains.map((c, i) => `${c.id}:${chainV[i]!.length}`), nWaterfront: nWater, nMarketEdge: edges.filter((e) => e.label === "market-edge").length, nRoute: edges.filter((e) => e.label === "route").length, marketCells: cellLab.filter((l) => l === "market").length };
const tag = process.env["TAG"] ?? "";
writeFileSync(`${OUT}mesh-${preset}-${seed}${tag}.json`, JSON.stringify({ ...nums, M, R0, v: X.map((x, i) => [+x.toFixed(2), +Y[i]!.toFixed(2)]), cells, cellLab, edges }));
writeFileSync(`${OUT}graph-mesh-${preset}-${seed}${tag}.json`, JSON.stringify({ name: `mesh-${preset}-${seed}`, centre: M, streets: edges.map((e) => ({ cls: "street", role: e.label, pl: [[X[e.a]!, Y[e.a]!], [X[e.b]!, Y[e.b]!]] })), plots: [] }));
console.log(JSON.stringify(nums));
if (process.env["DIAG"]) for (const c of cells) if (cellBad(c) ) { let a = 0; for (let k = 0; k < 4; k++) a += X[c[k]!]! * Y[c[(k + 1) % 4]!]! - X[c[(k + 1) % 4]!]! * Y[c[k]!]!; if (a > 0 && c.every((v, k) => true)) { const inv2 = (() => { for (let k = 0; k < 4; k++) { const p = c[(k + 3) % 4]!, q = c[k]!, r = c[(k + 1) % 4]!; if ((X[r]! - X[q]!) * (Y[p]! - Y[q]!) - (Y[r]! - Y[q]!) * (X[p]! - X[q]!) <= 0) return true; } return false; })(); if (!inv2) continue; } console.error("bad cell pinned", c.map((v) => (pin.has(v) ? 1 : 0)).join(""), "bnd", c.map((v) => boundary[v]).join(""), "chainIdx", c.map((v) => pinnedBy.get(v) ?? -1).join(","), "val", c.map((v) => nbrs[v]!.length).join(",")); }
