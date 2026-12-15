// SPDX-License-Identifier: GPL-3.0-or-later
// Throwaway spike code (M2 wfc-fabric W2c), the `--field` mode of mesh.ts kept in its own file (mesh.ts is a monolithic script).
// Idea source: docs/research/wfc-fabric.md §2.1 (cross-field / streamline quad meshing, Jobard-Lefer even streamlines). Written fresh.
// Order: pinned lines (routes, market ring, shore, outer circle) -> cross field (4-fold angle, fixed on pinned lines, Shepard init + Gauss-Seidel)
// -> even streamlines of the field (separation s from the size field, stop at s/2 of a parallel neighbour) -> planar arrangement of all lines
// -> prune spurs -> merge faces under s^2/4 -> contract straight degree-2 vertices -> faces = cells. JSON as W1b.
// Usage: node mesh_field.ts <preset> <seed> [outdir=out/W2c]   Env: SMIN SMAX SEXP DSEP (seed spacing factor)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
type V = [number, number];
const [preset = "town", seed = "s0", outArg = "out/W2c"] = process.argv.slice(2);
const HERE = new URL(".", import.meta.url).pathname;
const OUT = `${HERE}${outArg}/`; mkdirSync(OUT, { recursive: true });
const ARM = `${HERE}out/W1a/`;
const SMIN = Number(process.env["SMIN"] ?? 14), SMAX = Number(process.env["SMAX"] ?? 36), SEXP = Number(process.env["SEXP"] ?? 1.6), DSEP = Number(process.env["DSEP"] ?? 0.85);
const arm = JSON.parse(readFileSync(`${ARM}arm-${preset}-${seed}.json`, "utf8")) as { M: V; R0: number; mRing: V[]; streets: { id: string; role: string; pl: V[] }[]; water: { outer: V[] }[] };
const t00 = performance.now();
const dist = (a: V, b: V): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const M = arm.M, R0 = arm.R0, RM = Math.max(400, 1.25 * R0);
const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));
const sAt = (p: V): number => SMIN + (SMAX - SMIN) * Math.pow(clamp01((dist(p, M) / R0 - 0.1) / 0.8), SEXP);
function pip(p: V, r: V[]): boolean { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i]![1] > p[1]) !== (r[j]![1] > p[1]) && p[0] < ((r[j]![0] - r[i]![0]) * (p[1] - r[i]![1])) / (r[j]![1] - r[i]![1]) + r[i]![0]) c = !c; return c; }
const inWater = (p: V): boolean => arm.water.some((w) => pip(p, w.outer));
const inRing = (p: V): boolean => pip(p, arm.mRing);
function resample(pl: V[], step: number): V[] {
  const o: V[] = [pl[0]!];
  for (let i = 1; i < pl.length; i++) { const a = pl[i - 1]!, b = pl[i]!, n = Math.max(1, Math.round(dist(a, b) / step)); for (let k = 1; k <= n; k++) o.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
  return o;
}
// ---------------------------------------------------------------- pinned lines
type Kind = "outer" | "shore" | "market-edge" | "route" | "free";
const RANK: Record<Kind, number> = { free: 0, outer: 1, shore: 2, "market-edge": 3, route: 4 };
interface Pin { kind: Kind; pl: V[] }
const pins: Pin[] = [];
{
  const n = Math.ceil((2 * Math.PI * RM) / 3), pl: V[] = []; for (let i = 0; i <= n; i++) pl.push([M[0] + RM * Math.cos((2 * Math.PI * i) / n), M[1] + RM * Math.sin((2 * Math.PI * i) / n)]);
  pins.push({ kind: "outer", pl });
}
arm.water.forEach((w) => pins.push({ kind: "shore", pl: resample([...w.outer, w.outer[0]!], 3) }));
pins.push({ kind: "market-edge", pl: resample([...arm.mRing, arm.mRing[0]!], 3) });
const routeRaw: V[][] = [];
for (const s of [...arm.streets].sort((a, b) => (a.id < b.id ? -1 : 1))) {
  const pl = resample(s.pl, 3); const keep = (p: V): boolean => dist(p, M) <= RM + 8 && !inRing(p) && !inWater(p);
  let run: V[] = [];
  const flush = (): void => { if (run.length >= 3) { pins.push({ kind: "route", pl: run }); routeRaw.push(...run.filter((p) => dist(p, M) <= RM - 8)); } run = []; };
  for (let i = 0; i < pl.length; i++) { if (keep(pl[i]!)) { if (run.length === 0 && i > 0) run.push(pl[i - 1]!); run.push(pl[i]!); } else { if (run.length) run.push(pl[i]!); flush(); } }
  flush();
}
// snap route ends onto another pinned line
function nearestOn(pl: V[], p: V): { d: number; pt: V } {
  let best = { d: Infinity, pt: p };
  for (let i = 1; i < pl.length; i++) { const a = pl[i - 1]!, b = pl[i]!, dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy; const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)); const q: V = [a[0] + dx * u, a[1] + dy * u]; const d = dist(p, q); if (d < best.d) best = { d, pt: q }; }
  return best;
}
pins.forEach((P, i) => { if (P.kind !== "route") return; for (const e of [0, P.pl.length - 1]) { const end = P.pl[e]!; if (dist(end, M) > RM - 6) continue; let b: { d: number; pt: V } | null = null; const J = Math.max(16, 0.7 * sAt(end)); pins.forEach((Q, j) => { if (j === i) return; const n = nearestOn(Q.pl, end); if (n.d < J && n.d > 0.5 && (!b || n.d < b.d)) b = n; }); if (b) { if (e === 0) P.pl.unshift((b as { pt: V }).pt); else P.pl.push((b as { pt: V }).pt); } } });
// ---------------------------------------------------------------- cross field
const G = 6, GN = Math.ceil((2 * RM + 20) / G), GX = M[0] - RM - 10, GY = M[1] - RM - 10;
const FC = new Float64Array(GN * GN), FS = new Float64Array(GN * GN), fixed = new Uint8Array(GN * GN);
{
  const samples: { p: V; c: number; s: number }[] = [];
  for (const P of pins) { const pl = resample(P.pl, 5); for (let i = 1; i < pl.length; i++) { const a = pl[i - 1]!, b = pl[i]!; const th = Math.atan2(b[1] - a[1], b[0] - a[0]); samples.push({ p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c: Math.cos(4 * th), s: Math.sin(4 * th) }); } }
  const sg = new Map<number, number[]>(); samples.forEach((q, i) => { const k = Math.floor((q.p[0] - GX) / 20) * 4096 + Math.floor((q.p[1] - GY) / 20); (sg.get(k) ?? sg.set(k, []).get(k)!).push(i); });
  for (let gy = 0; gy < GN; gy++) for (let gx = 0; gx < GN; gx++) {
    const p: V = [GX + gx * G, GY + gy * G]; let wc = 0, ws = 0, wt = 0, dmin = Infinity;
    for (const q of samples) { const d = dist(p, q.p); if (d < dmin) dmin = d; const w = 1 / (d * d * d + 1); wc += w * q.c; ws += w * q.s; wt += w; }
    const i = gy * GN + gx; FC[i] = wc / wt; FS[i] = ws / wt; if (dmin < 5) fixed[i] = 1;
  }
  void sg;
  for (let it = 0; it < 150; it++) for (let gy = 1; gy < GN - 1; gy++) for (let gx = 1; gx < GN - 1; gx++) { const i = gy * GN + gx; if (fixed[i]) continue; FC[i] = (FC[i - 1]! + FC[i + 1]! + FC[i - GN]! + FC[i + GN]!) / 4; FS[i] = (FS[i - 1]! + FS[i + 1]! + FS[i - GN]! + FS[i + GN]!) / 4; }
}
function fieldTheta(p: V): number { // base angle in [-pi/4, pi/4]-ish (4-fold), bilinear on the vector
  const fx = (p[0] - GX) / G, fy = (p[1] - GY) / G; const x0 = Math.max(0, Math.min(GN - 2, Math.floor(fx))), y0 = Math.max(0, Math.min(GN - 2, Math.floor(fy))); const u = fx - x0, w = fy - y0;
  const f = (A: Float64Array): number => A[y0 * GN + x0]! * (1 - u) * (1 - w) + A[y0 * GN + x0 + 1]! * u * (1 - w) + A[(y0 + 1) * GN + x0]! * (1 - u) * w + A[(y0 + 1) * GN + x0 + 1]! * u * w;
  return Math.atan2(f(FS), f(FC)) / 4;
}
const pickDir = (p: V, h: number): number => { const th = fieldTheta(p); let best = th, bd = Infinity; for (let k = 0; k < 4; k++) { const a = th + (k * Math.PI) / 2; const d = Math.abs(Math.atan2(Math.sin(a - h), Math.cos(a - h))); if (d < bd) { bd = d; best = a; } } return best; };
// ---------------------------------------------------------------- streamlines
interface Seg { a: V; b: V; ang: number; id: number; arc: number }
const CS = 12; const segIdx = new Map<number, Seg[]>(); const ck = (x: number, y: number): number => x * 100003 + y;
function addSeg(s: Seg): void { for (let x = Math.floor(Math.min(s.a[0], s.b[0]) / CS); x <= Math.floor(Math.max(s.a[0], s.b[0]) / CS); x++) for (let y = Math.floor(Math.min(s.a[1], s.b[1]) / CS); y <= Math.floor(Math.max(s.a[1], s.b[1]) / CS); y++) (segIdx.get(ck(x, y)) ?? segIdx.set(ck(x, y), []).get(ck(x, y))!).push(s); }
function dSeg(p: V, s: Seg): number { const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], l2 = dx * dx + dy * dy; const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - s.a[0]) * dx + (p[1] - s.a[1]) * dy) / l2)); return Math.hypot(p[0] - s.a[0] - dx * u, p[1] - s.a[1] - dy * u); }
const angDiff = (a: number, b: number): number => { let d = Math.abs(a - b) % Math.PI; if (d > Math.PI / 2) d = Math.PI - d; return d; };
function nearParallel(p: V, h: number, r: number, id: number, arc: number): boolean {
  const k = Math.ceil(r / CS); const cx = Math.floor(p[0] / CS), cy = Math.floor(p[1] / CS);
  for (let x = cx - k; x <= cx + k; x++) for (let y = cy - k; y <= cy + k; y++) for (const s of segIdx.get(ck(x, y)) ?? []) { if (s.id === id && Math.abs(s.arc - arc) < 7 * Math.max(8, r)) continue; if (angDiff(s.ang, h) > 0.5) continue; if (dSeg(p, s) < r) return true; }
  return false;
}
pins.forEach((P, i) => { for (let j = 1; j < P.pl.length; j++) { const a = P.pl[j - 1]!, b = P.pl[j]!; addSeg({ a, b, ang: Math.atan2(b[1] - a[1], b[0] - a[0]), id: -1 - i, arc: 0 }); } });
const forbidden = (p: V): boolean => dist(p, M) > RM + 8 || inWater(p) || inRing(p);
const STEP = 3;
function trace(p0: V, h0: number, sign: number, id: number): V[] {
  const pts: V[] = []; let p = p0, h = h0 + (sign < 0 ? Math.PI : 0), arc = 0, extra = -1;
  for (let it = 0; it < 1800; it++) {
    const h1 = pickDir(p, h); const pm: V = [p[0] + Math.cos(h1) * STEP * 0.5, p[1] + Math.sin(h1) * STEP * 0.5]; const h2 = pickDir(pm, h1);
    const q: V = [p[0] + Math.cos(h2) * STEP, p[1] + Math.sin(h2) * STEP]; h = h2; arc += STEP;
    addSeg({ a: p, b: q, ang: Math.atan2(q[1] - p[1], q[0] - p[0]), id, arc: sign * arc }); pts.push(q); p = q;
    if (extra >= 0) { if (++extra >= 2) break; continue; }
    if (forbidden(q)) { extra = 0; continue; }
    if (nearParallel(q, h, 0.5 * sAt(q), id, sign * arc)) break;
  }
  return pts;
}
interface Line { pts: V[] }
const lines: Line[] = [];
let queue: { p: V; h: number }[] = [];
for (const P of pins) { const pl = resample(P.pl, 4); let acc = 0; for (let i = 1; i < pl.length; i++) { acc += dist(pl[i - 1]!, pl[i]!); if (acc >= 0.9 * sAt(pl[i]!)) { acc = 0; const th = fieldTheta(pl[i]!); for (let k = 0; k < 4; k++) queue.push({ p: pl[i]!, h: th + (k * Math.PI) / 2 }); } } }
let lineId = 0;
for (let round = 0; round < 60 && queue.length && lines.length < 6000; round++) {
  queue.sort((a, b) => dist(a.p, M) - dist(b.p, M) || a.p[0] - b.p[0] || a.h - b.h); const next: typeof queue = [];
  for (const sd of queue) {
    if (forbidden(sd.p) || dist(sd.p, M) > RM - 2) continue; const s = sAt(sd.p); const h = pickDir(sd.p, sd.h);
    if (nearParallel(sd.p, h, DSEP * s, -999, 0)) continue;
    const id = lineId++; const f = trace(sd.p, h, 1, id), b = trace(sd.p, h, -1, id); const pts = [...b.reverse(), sd.p, ...f];
    if (pts.length < 4) continue; lines.push({ pts });
    let acc = 0; for (let i = 1; i < pts.length - 1; i++) { acc += STEP; const q = pts[i]!; if (acc >= Math.max(8, 0.9 * sAt(q))) { acc = 0; if (forbidden(q)) continue; const a = pts[i - 1]!, c = pts[i + 1]!; const hh = Math.atan2(c[1] - a[1], c[0] - a[0]); for (const sg of [1, -1]) { const r = sAt(q); next.push({ p: [q[0] - Math.sin(hh) * sg * r, q[1] + Math.cos(hh) * sg * r], h: hh }); } } }
  }
  queue = next;
}
// ---------------------------------------------------------------- arrangement
interface PSeg { a: V; b: V; kind: Kind }
const psegs: PSeg[] = [];
for (const P of pins) for (let j = 1; j < P.pl.length; j++) psegs.push({ a: P.pl[j - 1]!, b: P.pl[j]!, kind: P.kind });
for (const L of lines) for (let j = 1; j < L.pts.length; j++) psegs.push({ a: L.pts[j - 1]!, b: L.pts[j]!, kind: "free" });
const SNAP = 1.2, MERGE = 1.5;
const sGrid = new Map<number, number[]>();
psegs.forEach((s, i) => { for (let x = Math.floor(Math.min(s.a[0], s.b[0]) / 15); x <= Math.floor(Math.max(s.a[0], s.b[0]) / 15); x++) for (let y = Math.floor(Math.min(s.a[1], s.b[1]) / 15); y <= Math.floor(Math.max(s.a[1], s.b[1]) / 15); y++) (sGrid.get(ck(x, y)) ?? sGrid.set(ck(x, y), []).get(ck(x, y))!).push(i); });
const splits: { t: number; p: V }[][] = psegs.map((s) => [{ t: 0, p: s.a }, { t: 1, p: s.b }]);
const tOn = (s: PSeg, p: V): number => { const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], l2 = dx * dx + dy * dy; return l2 === 0 ? 0 : ((p[0] - s.a[0]) * dx + (p[1] - s.a[1]) * dy) / l2; };
const dPt = (s: PSeg, p: V): { d: number; u: number } => { const u = Math.max(0, Math.min(1, tOn(s, p))); return { d: dist(p, [s.a[0] + (s.b[0] - s.a[0]) * u, s.a[1] + (s.b[1] - s.a[1]) * u]), u }; };
const seen = new Set<number>();
for (const idxs of sGrid.values()) for (let x = 0; x < idxs.length; x++) for (let y = x + 1; y < idxs.length; y++) {
  const i = Math.min(idxs[x]!, idxs[y]!), j = Math.max(idxs[x]!, idxs[y]!); const key = i * 4000003 + j; if (seen.has(key)) continue; seen.add(key);
  const A = psegs[i]!, B = psegs[j]!; if (A.a === B.b || A.b === B.a || A.a === B.a || A.b === B.b) continue;
  const d1x = A.b[0] - A.a[0], d1y = A.b[1] - A.a[1], d2x = B.b[0] - B.a[0], d2y = B.b[1] - B.a[1], den = d1x * d2y - d1y * d2x;
  let pt: V | null = null;
  if (Math.abs(den) > 1e-9) { const t = ((B.a[0] - A.a[0]) * d2y - (B.a[1] - A.a[1]) * d2x) / den, u = ((B.a[0] - A.a[0]) * d1y - (B.a[1] - A.a[1]) * d1x) / den; if (t > 0 && t < 1 && u > 0 && u < 1) pt = [A.a[0] + d1x * t, A.a[1] + d1y * t]; }
  if (pt) { splits[i]!.push({ t: tOn(A, pt), p: pt }); splits[j]!.push({ t: tOn(B, pt), p: pt }); continue; }
  for (const [S, k, T, o] of [[A, i, B, j], [B, j, A, i]] as [PSeg, number, PSeg, number][]) for (const e of [S.a, S.b]) { const r = dPt(T, e); if (r.d < SNAP && r.u > 0 && r.u < 1) { const q: V = [T.a[0] + (T.b[0] - T.a[0]) * r.u, T.a[1] + (T.b[1] - T.a[1]) * r.u]; splits[o]!.push({ t: r.u, p: q }); splits[k]!.push({ t: S.a === e ? 0 : 1, p: q }); } }
}
// vertices
const VX: number[] = [], VY: number[] = []; const vh = new Map<number, number[]>();
function vid(p: V): number { const cx = Math.floor(p[0] / MERGE), cy = Math.floor(p[1] / MERGE); for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (const v of vh.get(ck(x, y)) ?? []) if (Math.hypot(VX[v]! - p[0], VY[v]! - p[1]) < MERGE) return v; VX.push(p[0]); VY.push(p[1]); (vh.get(ck(cx, cy)) ?? vh.set(ck(cx, cy), []).get(ck(cx, cy))!).push(VX.length - 1); return VX.length - 1; }
const ek = (a: number, b: number): number => (a < b ? a * 1048576 + b : b * 1048576 + a);
const EK = new Map<number, Kind>();
psegs.forEach((s, i) => { const sp = splits[i]!.slice().sort((a, b) => a.t - b.t); let prev = -1; for (const q of sp) { const v = vid(q.p); if (prev >= 0 && v !== prev) { const k = ek(prev, v); if ((RANK[EK.get(k) ?? "free"] ?? 0) < RANK[s.kind] || !EK.has(k)) EK.set(k, s.kind); } prev = v; } });
// graph with removals
const adj = new Map<number, Set<number>>(); const link = (a: number, b: number): void => { (adj.get(a) ?? adj.set(a, new Set()).get(a)!).add(b); (adj.get(b) ?? adj.set(b, new Set()).get(b)!).add(a); };
const unlink = (a: number, b: number): void => { adj.get(a)?.delete(b); adj.get(b)?.delete(a); EK.delete(ek(a, b)); };
const P = (v: number): V => [VX[v]!, VY[v]!];
for (const [k] of EK) link(Math.floor(k / 1048576), k % 1048576);
for (const [k, kd] of [...EK]) { const a = Math.floor(k / 1048576), b = k % 1048576; const m: V = [(VX[a]! + VX[b]!) / 2, (VY[a]! + VY[b]!) / 2]; if (dist(m, M) > RM + 0.6 || (inWater(m) && kd !== "shore") || (inRing(m) && kd !== "market-edge") || (kd === "outer" && inWater(m))) unlink(a, b); }
let spurs = 0;
function prune(): void { for (let ch = true; ch;) { ch = false; for (const [v, s] of [...adj]) if (s.size === 1) { const b = [...s][0]!; unlink(v, b); spurs++; ch = true; } else if (s.size === 0) adj.delete(v); } }
prune();
// faces
interface Face { vs: number[]; area: number; es: number[] }
function faces(): Face[] {
  const nb = new Map<number, number[]>(); for (const [v, s] of adj) { if (!s.size) continue; nb.set(v, [...s].sort((a, b) => Math.atan2(VY[a]! - VY[v]!, VX[a]! - VX[v]!) - Math.atan2(VY[b]! - VY[v]!, VX[b]! - VX[v]!))); }
  const used = new Set<number>(); const out: Face[] = [];
  for (const [u0, ns] of nb) for (const v0 of ns) {
    const dk = u0 * 1048576 + v0; if (used.has(dk)) continue; const vs: number[] = []; let u = u0, v = v0, ok = true;
    for (let g = 0; g < 5000; g++) { const k = u * 1048576 + v; if (used.has(k)) { ok = k === dk && vs.length > 0; break; } used.add(k); vs.push(u); const l = nb.get(v)!, i = l.indexOf(u); const w = l[(i - 1 + l.length) % l.length]!; u = v; v = w; if (u === u0 && v === v0) break; }
    if (!ok || vs.length < 3) continue; let a = 0; for (let i = 0; i < vs.length; i++) { const p = vs[i]!, q = vs[(i + 1) % vs.length]!; a += VX[p]! * VY[q]! - VX[q]! * VY[p]!; } a /= 2;
    if (a <= 0) continue; out.push({ vs, area: a, es: vs.map((p, i) => ek(p, vs[(i + 1) % vs.length]!)) });
  }
  return out;
}
const cen = (f: Face): V => { let x = 0, y = 0; for (const v of f.vs) { x += VX[v]!; y += VY[v]!; } return [x / f.vs.length, y / f.vs.length]; };
const keepFace = (f: Face): boolean => !inWater(cen(f));
// merge tiny faces
let merged = 0;
for (let pass = 0; pass < 4; pass++) {
  const fs = faces().filter(keepFace); const ef = new Map<number, number[]>(); fs.forEach((f, i) => f.es.forEach((e) => (ef.get(e) ?? ef.set(e, []).get(e)!).push(i)));
  const touched = new Set<number>(); let n = 0;
  for (let i = 0; i < fs.length; i++) { const f = fs[i]!; const c = cen(f), s = sAt(c); if (f.area >= (s * s) / 4 || touched.has(i) || inRing(c)) continue;
    let be = -1, bl = 0; for (const e of f.es) { if ((EK.get(e) ?? "free") !== "free") continue; const o = (ef.get(e) ?? []).filter((x) => x !== i); if (o.length !== 1 || touched.has(o[0]!) || inRing(cen(fs[o[0]!]!))) continue; const a = Math.floor(e / 1048576), b = e % 1048576; const l = dist(P(a), P(b)); if (l > bl) { bl = l; be = e; } }
    if (be < 0) continue; touched.add(i); for (const o of ef.get(be)!) touched.add(o); unlink(Math.floor(be / 1048576), be % 1048576); n++; merged++; }
  prune(); if (!n) break;
}
// contract degree-2 vertices
let contracted = 0;
for (let ch = true; ch;) { ch = false; for (const [v, s] of [...adj]) { if (s.size !== 2) continue; const [a, b] = [...s] as [number, number]; const k1 = EK.get(ek(v, a)) ?? "free", k2 = EK.get(ek(v, b)) ?? "free"; if (k1 !== k2) continue; const d = dPt({ a: P(a), b: P(b), kind: "free" }, P(v)).d; const lab = RANK[k1] > 0; if (d > (lab ? 1.2 : 1.8) || dist(P(a), P(b)) > 1.8 * sAt(P(v))) continue; unlink(v, a); unlink(v, b); adj.delete(v); if (!adj.get(a)?.has(b)) { link(a, b); EK.set(ek(a, b), k1); } contracted++; ch = true; } }
prune();
// ---------------------------------------------------------------- export
const fin = faces().filter(keepFace).filter((f) => f.area > 4);
const used = new Set<number>(); for (const f of fin) for (const v of f.vs) used.add(v);
const remap = new Map<number, number>(); const vx: number[] = [], vy: number[] = []; for (const v of [...used].sort((a, b) => a - b)) { remap.set(v, vx.length); vx.push(VX[v]!); vy.push(VY[v]!); }
const cells = fin.map((f) => f.vs.map((v) => remap.get(v)!));
const cellLab = fin.map((f) => (inRing(cen(f)) ? "market" : "land"));
const KC: Record<Kind, string> = { outer: "outer", shore: "waterfront", "market-edge": "market-edge", route: "route", free: "free" };
const eset = new Set<number>(); for (const f of fin) for (const e of f.es) eset.add(e);
const edges = [...eset].sort((a, b) => a - b).map((e) => ({ a: remap.get(Math.floor(e / 1048576))!, b: remap.get(e % 1048576)!, label: KC[EK.get(e) ?? "free"] }));
// gates
const bandOf = (c: number[]): { inv: boolean; oob: boolean } => { const n = c.length; const lo = n === 3 ? 30 : 35, hi = n === 3 ? 120 : 145; let inv = false, oob = false;
  for (let q = 0; q < n; q++) { const pa: V = [vx[c[(q + n - 1) % n]!]!, vy[c[(q + n - 1) % n]!]!], b: V = [vx[c[q]!]!, vy[c[q]!]!], d: V = [vx[c[(q + 1) % n]!]!, vy[c[(q + 1) % n]!]!]; const ux = pa[0] - b[0], uy = pa[1] - b[1], wx = d[0] - b[0], wy = d[1] - b[1]; const ang = (Math.atan2(wx * uy - wy * ux, ux * wx + uy * wy) * 180) / Math.PI;
    if (ang < 165 && ang > 195 - 360 && Math.abs(ang) > 0) { /* corner */ } if (Math.abs(ang) >= 165) continue; if (ang <= 0) inv = true; else if (ang < lo || ang > hi) oob = true; } return { inv, oob }; };
let inv = 0, oob = 0; for (const c of cells) { const b = bandOf(c); if (b.inv) inv++; else if (b.oob) oob++; }
const land = cells.filter((_, i) => cellLab[i] === "land");
let landInv = 0, landOob = 0; cells.forEach((c, i) => { if (cellLab[i] !== "land") return; const b = bandOf(c); if (b.inv) landInv++; else if (b.oob) landOob++; });
const routeEdges = edges.filter((e) => e.label === "route"); let devMax = 0; const devs: number[] = [];
for (const p of routeRaw) { let d = Infinity; for (const e of routeEdges) d = Math.min(d, dPt({ a: [vx[e.a]!, vy[e.a]!], b: [vx[e.b]!, vy[e.b]!], kind: "route" }, p).d); if (d !== Infinity) { devs.push(d); devMax = Math.max(devMax, d); } }
devs.sort((a, b) => a - b);
const buildMs = Math.round(performance.now() - t00);
const nums = { preset, seed, mode: "field", buildMs, cells: cells.length, landCells: land.length, verts: vx.length, angleBandShare: (land.length - landInv - landOob) / land.length, inverted: landInv, lines: lines.length, spursPruned: spurs, merged, contracted, devMaxM: +devMax.toFixed(2), devP95M: +(devs[Math.floor(devs.length * 0.95)] ?? 0).toFixed(2), devMaxOverS: +(devMax / SMIN).toFixed(2), routeRawPts: devs.length, marketCells: cellLab.filter((l) => l === "market").length, triangles: cells.filter((c) => c.length === 3).length, polygons5plus: cells.filter((c) => c.length > 4).length, chainViol: 0, cellSideCore: 0, cellSideMid: 0, cellSideEdge: 0 };
void inv; void oob;
writeFileSync(`${OUT}mesh-${preset}-${seed}.json`, JSON.stringify({ ...nums, M, R0, v: vx.map((x, i) => [+x.toFixed(2), +vy[i]!.toFixed(2)]), cells, cellLab, edges }));
writeFileSync(`${OUT}graph-mesh-${preset}-${seed}.json`, JSON.stringify({ name: `field-${preset}-${seed}`, centre: M, streets: edges.map((e) => ({ cls: "street", role: e.label, pl: [[vx[e.a]!, vy[e.a]!], [vx[e.b]!, vy[e.b]!]] })), plots: [] }));
writeFileSync(`${OUT}arm-${preset}-${seed}.json`, readFileSync(`${ARM}arm-${preset}-${seed}.json`));
console.log(JSON.stringify(nums));
