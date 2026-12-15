// SPDX-License-Identifier: GPL-3.0-or-later
// Throwaway spike code (M2 wfc-fabric W2a). Idea source: docs/research/wfc-fabric.md §2.2, §2.5, §4 (edge CSP, WFC-style loop,
// Merrell growth order, Stalberg snapshot restart). Written fresh.
// Variables: free mesh edges, domain {none=1, lane=2, street=4} (bitmask). Fixed: route/market-edge = street, waterfront = bounded (2, flagged),
// outer = none. Table constraints per vertex and per cell by propagation; growth-ordered weighted collapse; ladder on contradiction.
// Usage: node solve.ts <preset> <seed> [outdir=out/W2a]    Env: TARGET (m/ha), LAM (fixed lambda, skips bisection), MU, ABL (1 = ablation not here)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
type V = [number, number];
const [preset = "town", seed = "s0", outArg = "out/W2a"] = process.argv.slice(2);
const RELAX = Number(process.env['RELAX'] ?? 0); const NOL = Number(process.env['NOL'] ?? 0); const FC = { t: 0, l: 0 }; let LF = '';
const CONT = Number(process.env["CONT"] ?? 0); // W2c line-continuation rules (1 = on)
const HERE = new URL(".", import.meta.url).pathname;
const OUT = `${HERE}${outArg}/`; mkdirSync(OUT, { recursive: true });
const MESHDIR = process.env["MESHDIR"] ?? "out/W1b";
const mesh = JSON.parse(readFileSync(`${HERE}${MESHDIR}/mesh-${preset}-${seed}.json`, "utf8")) as { M: V; R0: number; v: V[]; cells: number[][]; cellLab: string[]; edges: { a: number; b: number; label: string }[] };
const T0 = performance.now();
const TARGET = Number(process.env["TARGET"] ?? 206), DD = 2, MU = Number(process.env["MU"] ?? 1.5);
const NONE = 1, LANE = 2, STREET = 4, FULL = 7;
const { v: PV, cells, edges: ME, M, R0 } = mesh;
const NV = PV.length, E = ME.length, C = cells.length;
const OPEN_R = 1.3 * R0;
const dist = (a: V, b: V): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
// ---------------------------------------------------------------- topology
const ek = (a: number, b: number): number => (a < b ? a * 1048576 + b : b * 1048576 + a);
const eIdx = new Map<number, number>(); ME.forEach((e, i) => eIdx.set(ek(e.a, e.b), i));
const EA = ME.map((e) => e.a), EB = ME.map((e) => e.b), ELEN = ME.map((e) => dist(PV[e.a]!, PV[e.b]!));
const EMID: V[] = ME.map((e) => [(PV[e.a]![0] + PV[e.b]![0]) / 2, (PV[e.a]![1] + PV[e.b]![1]) / 2]);
const cellEdges: number[][] = cells.map((c) => c.map((_, k) => eIdx.get(ek(c[k]!, c[(k + 1) % c.length]!))!));
const edgeCells: number[][] = ME.map(() => []); cellEdges.forEach((es, c) => es.forEach((e) => edgeCells[e]!.push(c)));
const vEdges: number[][] = PV.map(() => []); ME.forEach((e, i) => { vEdges[e.a]!.push(i); vEdges[e.b]!.push(i); });
const other = (e: number, v: number): number => (EA[e] === v ? EB[e]! : EA[e]!);
const cellCen: V[] = cells.map((c) => [c.reduce((s, v) => s + PV[v]![0], 0) / c.length, c.reduce((s, v) => s + PV[v]![1], 0) / c.length]);
const cellOpen = cellCen.map((p) => dist(p, M) > OPEN_R);
const cellNb: number[][] = cellEdges.map((es, c) => { const o: number[] = []; for (const e of es) for (const d of edgeCells[e]!) if (d !== c && !o.includes(d)) o.push(d); return o; });
// inverted cells (renderer's convention)
const inverted = cells.map((c) => { const n = c.length; for (let q = 0; q < n; q++) { const pa = PV[c[(q + n - 1) % n]!]!, b = PV[c[q]!]!, d = PV[c[(q + 1) % n]!]!; const ux = pa[0] - b[0], uy = pa[1] - b[1], wx = d[0] - b[0], wy = d[1] - b[1]; { const an = Math.atan2(wx * uy - wy * ux, ux * wx + uy * wy); if (Math.abs(an) >= 2.88) continue; if (an <= 0) return true; } } return false; });
// ---------------------------------------------------------------- fixed inputs
const kind = new Uint8Array(E); // 0 free 1 route/market (street) 2 waterfront 3 outer
const FIX = new Uint8Array(E).fill(FULL);
ME.forEach((e, i) => { if (e.label === "route" || e.label === "market-edge") { kind[i] = 1; FIX[i] = STREET; } else if (e.label === "waterfront") { kind[i] = 2; FIX[i] = LANE; } else if (e.label === "outer") { kind[i] = 3; FIX[i] = NONE; } });
let nInvCells = 0;
for (let c = 0; c < C; c++) if (inverted[c]) { nInvCells++; for (const e of cellEdges[c]!) if (kind[e] === 0) FIX[e] = NONE; }
for (let e = 0; e < E; e++) if (kind[e] === 0) {
  const cs = edgeCells[e]!; if (cs.every((c) => mesh.cellLab[c] === "market")) FIX[e] = NONE; // inside the market
  else if (cs.every((c) => cellOpen[c])) FIX[e] = NONE;
}
const isW = (e: number): boolean => kind[e] === 2;
const exV = new Uint8Array(NV); // exempt from the dead-end rule
for (let v = 0; v < NV; v++) {
  const es = vEdges[v]!; let fs = 0; let allNone = true;
  for (const e of es) { if (kind[e] >= 2) exV[v] = 1; if (FIX[e] === STREET) fs++; if (FIX[e] !== NONE) allNone = false; }
  if (fs === 1 || allNone) exV[v] = 1;
}
const fixJ = new Uint8Array(NV); for (let v = 0; v < NV; v++) { let n = 0; for (const e of vEdges[v]!) if (FIX[e] === STREET) n++; if (n >= 3) fixJ[v] = 1; }
const cellExempt = new Uint8Array(C);
for (let c = 0; c < C; c++) if (mesh.cellLab[c] === "market" || cellEdges[c]!.every((e) => (FIX[e]! & NONE) === 0)) cellExempt[c] = 1;
const nInputOneCell = cellEdges.reduce((s, es, c) => s + (mesh.cellLab[c] !== "market" && es.every((e) => (FIX[e]! & NONE) === 0) ? 1 : 0), 0);
// land value proxy: distance to the market (W1's proxy)
const rho = (p: V): number => Math.max(0, Math.min(1, 1 - dist(p, M) / (1.3 * R0)));
// ---------------------------------------------------------------- solver state
let dom = new Uint8Array(E);
const chosen = new Int8Array(E).fill(-1); // bit chosen by collapse (0 = none forced by step 4)
const salt = new Uint32Array(E);
let changed: number[] = [];
const vq: number[] = [], cq: number[] = []; const inV = new Uint8Array(NV), inC = new Uint8Array(C);
function hash01(a: number, b: number, c: number): number { let h = (Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b) ^ Math.imul(c + 13, 0xc2b2ae35)) | 0; h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); h ^= h >>> 15; return (h >>> 0) / 4294967296; }
function push(e: number): void { for (const v of [EA[e]!, EB[e]!]) if (!inV[v]) { inV[v] = 1; vq.push(v); } for (const c of edgeCells[e]!) if (!inC[c]) { inC[c] = 1; cq.push(c); } }
function restrict(e: number, mask: number): boolean { const nd = dom[e]! & mask; if (nd === dom[e]) return true; if (nd === 0) return false; dom[e] = nd; push(e); if ((nd & (nd - 1)) === 0) changed.push(e); return true; }
function run(): boolean {
  let ok = true;
  while ((vq.length || cq.length) && ok) {
    while (vq.length && ok) {
      const v = vq.pop()!; inV[v] = 0;
      if (CONT) {
        let n = 0, sN = 0; const Us: number[] = []; const used: number[] = []; let canS = false;
        for (const e of vEdges[v]!) { if (isW(e)) continue; const d = dom[e]!; if (d === STREET || d === LANE) { n++; used.push(e); if (d === STREET) sN++; } else if (d & (STREET | LANE)) { Us.push(e); if (d & STREET) canS = true; } }
        if (n === 2 && !(kind[used[0]!] === 1 && kind[used[1]!] === 1)) {
          const a = other(used[0]!, v), b = other(used[1]!, v);
          if (turnDeg(a, v, b) > 30) { if (Us.length === 0 && !RELAX) { ok = false; FC.t++; LF = 't' + v; break; } if (Us.length === 1) { ok = restrict(Us[0]!, STREET | LANE); if (!ok) break; } }
        }
        if (!NOL && n >= 2 && sN === 0 && !canS) { if (n >= 3) { ok = false; FC.l++; LF = 'l' + v; break; } for (const e of Us) { ok = restrict(e, NONE); if (!ok) break; } if (!ok) break; }
      }
      if (exV[v]) continue;
      let c = 0; const U: number[] = [];
      for (const e of vEdges[v]!) { const d = dom[e]!; if (d === STREET) c++; else if (d & STREET) U.push(e); }
      if (c === 1) { if (U.length === 0) { ok = false; LF = 'dead' + v; } else if (U.length === 1) ok = restrict(U[0]!, STREET); }
      else if (c === 0 && U.length === 1) ok = restrict(U[0]!, NONE | LANE);
    }
    while (cq.length && ok) {
      const c = cq.pop()!; inC[c] = 0; if (cellExempt[c]) continue;
      const es = cellEdges[c]!; let nb = 0, un = -1;
      for (const e of es) if ((dom[e]! & NONE) === 0) nb++; else un = e;
      if (nb === es.length) ok = false; else if (nb === es.length - 1) ok = restrict(un, NONE);
    }
  }
  if (!ok) { while (vq.length) inV[vq.pop()!] = 0; while (cq.length) inC[cq.pop()!] = 0; }
  return ok;
}
const decNon = (e: number): boolean => dom[e] === LANE || dom[e] === STREET;
const junc = (v: number): boolean => { let n = 0; for (const e of vEdges[v]!) if (decNon(e) && !isW(e)) n++; return n >= 3; };
function checkJ(v: number): boolean { // min straight run: no two junctions within 2 edges (fixed pairs exempt)
  if (!junc(v)) return true;
  const seen = [v];
  let frontier = [v];
  for (let depth = 1; depth <= 2; depth++) {
    const nx: number[] = [];
    for (const a of frontier) for (const e of vEdges[a]!) if (decNon(e) && !isW(e)) { const b = other(e, a); if (seen.includes(b)) continue; seen.push(b); nx.push(b); if (junc(b) && !(fixJ[b] && fixJ[v])) return false; }
    frontier = nx;
  }
  return true;
}
function vetoes(): boolean { for (const e of changed) if (dom[e] !== NONE && !isW(e)) { if (!checkJ(EA[e]!) || !checkJ(EB[e]!)) return false; } return true; }
function tryAssign(e: number, bit: number): boolean {
  const save = dom.slice(); changed = [];
  if (restrict(e, bit) && run() && vetoes()) { chosen[e] = bit; return true; }
  while (vq.length) inV[vq.pop()!] = 0; while (cq.length) inC[cq.pop()!] = 0;
  dom.set(save); return false;
}
function ban(e: number, bit: number): boolean { const save = dom.slice(); changed = []; if (restrict(e, FULL & ~bit) && run() && vetoes()) return true; dom.set(save); return false; }
function repropagate(): boolean { // dom := fixed AND chosen, then run every constraint
  for (let e = 0; e < E; e++) dom[e] = chosen[e]! >= 0 ? (chosen[e] === 0 ? NONE : chosen[e]!) : FIX[e]!;
  changed = []; for (let v = 0; v < NV; v++) if (!inV[v]) { inV[v] = 1; vq.push(v); } for (let c = 0; c < C; c++) if (!inC[c]) { inC[c] = 1; cq.push(c); }
  return run();
}
// ---------------------------------------------------------------- derived fields (levels, depth, blocks)
const INF = 1e9;
const lvl = new Int32Array(NV), dC = new Int32Array(C), comp = new Int32Array(C); let bmax: number[] = [];
function derive(): void {
  lvl.fill(INF); const q: number[] = [];
  for (let e = 0; e < E; e++) if (kind[e] === 1) for (const v of [EA[e]!, EB[e]!]) if (lvl[v] === INF) { lvl[v] = 0; q.push(v); }
  for (let h = 0; h < q.length; h++) { const a = q[h]!; for (const e of vEdges[a]!) if (decNon(e) && !isW(e)) { const b = other(e, a); if (lvl[b] === INF) { lvl[b] = lvl[a]! + 1; q.push(b); } } }
  dC.fill(INF); const cqu: number[] = [];
  for (let c = 0; c < C; c++) if (cellEdges[c]!.some((e) => (dom[e]! & NONE) === 0)) { dC[c] = 0; cqu.push(c); }
  for (let h = 0; h < cqu.length; h++) { const c = cqu[h]!; for (const d of cellNb[c]!) if (dC[d] === INF) { dC[d] = dC[c]! + 1; cqu.push(d); } }
  comp.fill(-1); bmax = [];
  for (let c = 0; c < C; c++) if (comp[c] === -1) {
    const id = bmax.length; let mx = 0; const st = [c]; comp[c] = id;
    while (st.length) { const a = st.pop()!; if (!cellOpen[a] && mesh.cellLab[a] !== "market") mx = Math.max(mx, dC[a]!); for (const e of cellEdges[a]!) if (dom[e]! & NONE) for (const b of edgeCells[e]!) if (comp[b] === -1) { comp[b] = id; st.push(b); } }
    bmax.push(mx);
  }
}
const scount = (v: number): number => { let n = 0; for (const e of vEdges[v]!) if (dom[e] === STREET) n++; return n; };
const lcount = (v: number): number => { let n = 0; for (const e of vEdges[v]!) if (dom[e] === LANE) n++; return n; };
function runLen(v: number): number { // metres along street edges from v to the nearest junction/end (cap 200)
  let best = INF;
  for (const e0 of vEdges[v]!) if (dom[e0] === STREET) {
    let a = v, e = e0, L = 0;
    while (L < 200) { L += ELEN[e]!; const b = other(e, a); if (scount(b) !== 2 || junc(b)) break; let nx = -1; for (const f of vEdges[b]!) if (f !== e && dom[f] === STREET) nx = f; if (nx < 0) break; a = b; e = nx; }
    best = Math.min(best, L);
  }
  return best;
}
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
function turnDeg(p: number, a: number, b: number): number { const ux = PV[a]![0] - PV[p]![0], uy = PV[a]![1] - PV[p]![1], wx = PV[b]![0] - PV[a]![0], wy = PV[b]![1] - PV[a]![1]; return (Math.acos(Math.max(-1, Math.min(1, (ux * wx + uy * wy) / (Math.hypot(ux, uy) * Math.hypot(wx, wy) || 1)))) * 180) / Math.PI; }
const straightW = (turn: number): number => Math.exp(-0.5 * (turn / 32) ** 2) + 0.02;
function repropPrune(): boolean { for (let k = 0; k < 20; k++) { if (!repropagate()) return false; derive(); let any = false; for (let e = 0; e < E; e++) if (chosen[e]! >= 2 && lvl[EA[e]!] === INF && lvl[EB[e]!] === INF) { chosen[e] = -1; any = true; } if (!any) return true; } return false; }
// ---------------------------------------------------------------- the collapse
interface Stats { lookRej: number; cont1: number; cont2: number; cont3: number; cont4: number; invalid: number; forcedLanes: number; depthFail: number; steps: number; retreats?: number }
function solveOnce(lambda: number, salt0 = 0): { dom: Uint8Array; st: Stats; ms: number } {
  const tS = performance.now();
  const st: Stats = { lookRej: 0, cont1: 0, cont2: 0, cont3: 0, cont4: 0, invalid: 0, forcedLanes: 0, depthFail: 0, steps: 0 };
  chosen.fill(-1); salt.fill(0);
  // initial propagation (fixed inputs first), snapshot S0
  { const r0 = repropagate(); if (process.env['DBG']) console.error('initial repropagate', r0); }
  const S0 = dom.slice(); let attempt = salt0, restarts = 0; const failCnt = new Int32Array(C); const forcedNone = new Uint8Array(E);
  const hops = (c0: number, h: number): number[] => { const seen = [c0]; let fr = [c0]; for (let k = 0; k < h; k++) { const nx: number[] = []; for (const c of fr) for (const d of cellNb[c]!) if (!seen.includes(d)) { seen.push(d); nx.push(d); } fr = nx; } return seen; };
  function recover(e: number): void {
    if (process.env['DBG'] && st.cont4 + st.cont1 < 6) console.error('recover edge', e, EMID[e]!.map(Math.round).join(','), 'dom', [...vEdges[EA[e]!]!, ...vEdges[EB[e]!]!].map((f) => dom[f]).join(''));
    const c0 = edgeCells[e]![0]!; const n = ++failCnt[c0]!;
    const reset = (cs: number[]): void => { for (const c of cs) for (const f of cellEdges[c]!) { if (kind[f] === 0 && FIX[f] === FULL) { chosen[f] = -1; salt[f]!++; } } };
    if (n <= 2) { st.cont1++; reset(hops(c0, 2)); if (repropPrune()) return; }
    if (n <= 4) { st.cont2++; reset(hops(c0, 4)); if (repropPrune()) return; }
    if (restarts < 2 && n <= 6) { st.cont3++; restarts++; attempt++; chosen.fill(-1); for (let f = 0; f < E; f++) salt[f] = 0; if (repropPrune()) return; }
    st.cont4++; if (process.env['DBG'] && st.cont4 < 8) console.error('cont4', e, 'LF', LF, EMID[e]!.map(Math.round).join(',')); chosen[e] = 0; forcedNone[e] = 1; if (!repropPrune()) { st.invalid++; chosen[e] = -1; for (let f = 0; f < E; f++) dom[f] = chosen[f]! >= 0 ? (chosen[f] === 0 ? NONE : chosen[f]!) : FIX[f]!; dom[e] = NONE; }
  }
  const rank = (e: number): number => hash01(e, 91 + salt[e]!, attempt);
  let guard = 0;
  while (guard++ < 20000) {
    st.steps++; derive();
    // pending street ends first
    let pv = -1;
    for (let v = 0; v < NV; v++) if (!exV[v] && lvl[v]! < INF && scount(v) === 1 && (pv < 0 || lvl[v]! < lvl[pv]!)) pv = v;
    if (pv >= 0) {
      const U = vEdges[pv]!.filter((e) => dom[e]! & STREET && dom[e] !== STREET);
      if (U.length === 0 && CONT) { let inc0 = -1; for (const e of vEdges[pv]!) if (dom[e] === STREET) inc0 = e; if (inc0 >= 0 && kind[inc0] === 0) { chosen[inc0] = 0; forcedNone[inc0] = 1; st.retreats = (st.retreats ?? 0) + 1; if (repropPrune()) continue; chosen[inc0] = -1; repropPrune(); } }
      if (U.length === 0) { recover(vEdges[pv]![0]!); continue; }
      let inc = -1; for (const e of vEdges[pv]!) if (dom[e] === STREET) inc = e;
      const p = other(inc, pv);
      const w = U.map((e) => { const b = other(e, pv); let x = straightW(turnDeg(p, pv, b)); if (CONT && turnDeg(p, pv, b) > 30) x *= 0.1; if (scount(b) >= 2) x *= 12; else if (vEdges[b]!.some((f) => dom[f] === STREET)) x *= 2.5; if (cellNb[0] && vEdges[b]!.every((g) => edgeCells[g]!.every((c) => cellOpen[c]))) x *= 0.1; return x; });
      let tot = w.reduce((s, x) => s + x, 0), r = hash01(inc, 5 + salt[inc]!, st.steps) * tot, k = 0; while (k < w.length - 1 && r > w[k]!) { r -= w[k]!; k++; }
      const e = U[k]!;
      if (!tryAssign(e, STREET)) { st.lookRej++; if (!ban(e, STREET)) recover(e); }
      continue;
    }
    // frontier edge: undecided, touching an active vertex, min (level, rank)
    let be = -1, bk = INF * 2;
    for (let e = 0; e < E; e++) { const d = dom[e]!; if ((d & (d - 1)) === 0) continue; const l = Math.min(lvl[EA[e]!]!, lvl[EB[e]!]!); if (l >= INF) continue; const k = l * 2 + rank(e); if (k < bk) { bk = k; be = e; } }
    if (be < 0) break;
    const e = be, a0 = lvl[EA[e]!]! <= lvl[EB[e]!]! ? EA[e]! : EB[e]!, b0 = other(e, a0);
    const d = dom[e]!; const rr = rho(EMID[e]!);
    // street weight
    let ws = 0;
    if (d & STREET) {
      const spacing = 100 - 35 * rr; const f = (v: number): number => { if (scount(v) === 0) return 1; if (junc(v)) return 0.1; return clamp01((runLen(v) - 30) / (spacing - 30)); };
      const sa = scount(a0) >= 1, sb = scount(b0) >= 1;
      let cm = 1; if (CONT) for (const [v, o] of [[a0, b0], [b0, a0]] as [number, number][]) { const sc = scount(v); if (sc === 0) continue; if (sc === 1) { let inc = -1; for (const f of vEdges[v]!) if (dom[f] === STREET) inc = f; cm *= turnDeg(other(inc, v), v, o) <= 30 ? 3 : 0.3; } else cm *= 0.7; }
      ws = !sa && !sb ? 0 : cm * lambda * (0.3 + 0.7 * rr) * (sa ? f(a0) : 1) * (sb ? (scount(b0) >= 1 ? f(b0) * 4 : 1) : 1);
    }
    let wl = 0;
    if (d & LANE) {
      const cs = edgeCells[e]!; const bm = Math.max(...cs.map((c) => bmax[comp[c]!]!)); const dm = Math.max(...cs.map((c) => (dC[c]! >= INF ? 0 : dC[c]!)));
      if (bm >= DD) { wl = MU * (1 + dm); if (scount(a0) === 0 && lcount(a0) === 1) { let inc = -1; for (const f of vEdges[a0]!) if (dom[f] === LANE) inc = f; wl *= 2 * straightW(turnDeg(other(inc, a0), a0, b0)); } if (scount(b0) + lcount(b0) >= 1) wl *= 2;  if (CONT && ((scount(a0) === 0 && lcount(a0) >= 2) || (scount(b0) === 0 && lcount(b0) >= 2))) wl *= 0.05; }
    }
    const opt: [number, number][] = []; if (d & NONE) opt.push([NONE, 1]); if (d & LANE) opt.push([LANE, wl]); if (d & STREET) opt.push([STREET, ws]);
    let ok = false;
    for (let retry = 0; retry < 4 && !ok; retry++) {
      const cur = dom[e]!; if ((cur & (cur - 1)) === 0) { ok = true; break; }
      const o = opt.filter(([b]) => cur & b); const tot = o.reduce((s, [, w]) => s + w, 0); let r = hash01(e, 17 + salt[e]!, retry * 31 + attempt) * tot, k = 0; while (k < o.length - 1 && r > o[k]![1]) { r -= o[k]![1]; k++; }
      const bit = o[k]![0];
      if (tryAssign(e, bit)) { ok = true; break; }
      st.lookRej++; if (!ban(e, bit)) { recover(e); ok = true; break; }
    }
    if (!ok) { chosen[e] = 0; recover(e); }
  }
  // remaining undecided edges: none
  for (let e = 0; e < E; e++) if (dom[e] !== NONE && dom[e] !== LANE && dom[e] !== STREET) { dom[e] = NONE; }
  // depth backstop: lane through the deepest cell to the network (only needed when weights left a deep block)
  const tries = new Int32Array(C);
  for (let it = 0; it < 600; it++) {
    derive(); let bc = -1; for (let c = 0; c < C; c++) if (!cellOpen[c] && mesh.cellLab[c] !== "market" && dC[c]! > DD && dC[c]! < INF && !(failCnt[c]! < -5) && (bc < 0 || dC[c]! > dC[bc]!)) bc = c;
    if (bc < 0) break;
    // dijkstra from the cell's vertices to an active vertex over edges that are not decided
    const dist2 = new Float64Array(NV).fill(INF), prevE = new Int32Array(NV).fill(-1), done = new Uint8Array(NV);
    for (const v of cells[bc]!) dist2[v] = 0; let tgt = -1;
    for (;;) { let u = -1; for (let v = 0; v < NV; v++) if (!done[v] && dist2[v]! < INF && (u < 0 || dist2[v]! < dist2[u]!)) u = v; if (u < 0) break; done[u] = 1; if (lvl[u]! < INF) { tgt = u; break; }
      for (const e of vEdges[u]!) { if (isW(e)) continue; const b = other(e, u); let w: number; if (decNon(e)) w = 0; else if (kind[e] === 0 && (FIX[e]! & LANE) && !forcedNone[e]) w = ELEN[e]!; else continue; if (dist2[u]! + w < dist2[b]!) { dist2[b] = dist2[u]! + w; prevE[b] = e; } } }
    if (tgt < 0) { dC[bc] = INF; st.depthFail++; markUnfix(bc); continue; }
    const path: number[] = []; for (let v = tgt; prevE[v]! >= 0; v = other(prevE[v]!, v)) path.push(prevE[v]!);
    const svD = dom.slice(), svC = chosen.slice(); let all = true, bad = -1; for (const e of path.reverse()) { if (decNon(e)) continue; const sv = dom.slice(); if (dom[e] === NONE) { dom[e] = NONE | LANE; push(e); } if (!tryAssign(e, LANE)) { dom.set(sv); all = false; bad = e; break; } st.forcedLanes++; }
    if (!all) { dom.set(svD); chosen.set(svC); if (bad >= 0) forcedNone[bad] = 1; if (++tries[bc]! > 8) { st.depthFail++; markUnfix(bc); } }
  }
  function markUnfix(c: number): void { failCnt[c] = -100; for (const e of cellEdges[c]!) if (dom[e] === NONE) { /* leave */ } }
  return { dom: dom.slice(), st, ms: performance.now() - tS };
}
// ---------------------------------------------------------------- measures / validator
function streetDensity(d: Uint8Array): number { let L = 0; for (let e = 0; e < E; e++) if (d[e] === STREET && dist(EMID[e]!, M) <= 200) L += ELEN[e]!; return L / ((Math.PI * 200 * 200) / 1e4); }
function validate(d: Uint8Array): Record<string, number> {
  const save = dom; dom = d;
  const out: Record<string, number> = {};
  // street graph components; orphan = component with no fixed route edge
  const par = Array.from({ length: NV }, (_, i) => i); const find = (x: number): number => { while (par[x] !== x) { par[x] = par[par[x]!]!; x = par[x]!; } return x; };
  for (let e = 0; e < E; e++) if ((d[e] === STREET || d[e] === LANE) && !isW(e)) par[find(EA[e]!)] = find(EB[e]!);
  const hasFixed = new Set<number>(); for (let e = 0; e < E; e++) if (kind[e] === 1) hasFixed.add(find(EA[e]!));
  const comps = new Set<number>(); let orphanEdges = 0; for (let e = 0; e < E; e++) if ((d[e] === STREET || d[e] === LANE) && !isW(e)) { comps.add(find(EA[e]!)); if (!hasFixed.has(find(EA[e]!))) orphanEdges++; }
  out["components"] = comps.size; out["fixedComponents"] = hasFixed.size; out["orphanEdges"] = orphanEdges;
  // street-only components (streets + routes) and how many contain solved street edges but no route
  const p2 = Array.from({ length: NV }, (_, i) => i); const f2 = (x: number): number => { while (p2[x] !== x) { p2[x] = p2[p2[x]!]!; x = p2[x]!; } return x; };
  for (let e = 0; e < E; e++) if (d[e] === STREET) p2[f2(EA[e]!)] = f2(EB[e]!);
  const fx2 = new Set<number>(); for (let e = 0; e < E; e++) if (kind[e] === 1) fx2.add(f2(EA[e]!));
  let orphanStreet = 0; for (let e = 0; e < E; e++) if (d[e] === STREET && kind[e] === 0 && !fx2.has(f2(EA[e]!))) orphanStreet++;
  out["orphanStreetEdges"] = orphanStreet;
  // dead ends (street), lane ends
  let dead = 0, laneEnd = 0, fourSt = 0; for (let v = 0; v < NV; v++) { let s = 0, l = 0; for (const e of vEdges[v]!) { if (d[e] === STREET) s++; else if (d[e] === LANE && !isW(e)) l++; } if (!exV[v] && s === 1) dead++; if (s === 0 && l === 1) laneEnd++; }
  out["deadEnds"] = dead; out["laneEnds"] = laneEnd;
  // one-cell blocks (excluding market, input-forced), 4-bounded cells, depth
  let one = 0, oneIn = 0; for (let c = 0; c < C; c++) if (mesh.cellLab[c] !== "market" && cellEdges[c]!.every((e) => d[e] !== NONE)) { if (cellExempt[c]) oneIn++; else one++; }
  out["oneCellBlocks"] = one; out["oneCellBlocksInput"] = oneIn;
  derive(); let depthBad = 0, openC = 0; for (let c = 0; c < C; c++) { if (cellOpen[c]) { openC++; continue; } if (mesh.cellLab[c] !== "market" && dC[c]! > DD) depthBad++; }
  out["depthViolations"] = depthBad;
  // blocks (components via none edges) sizes: count blocks of size 1
  let minRun = 0; for (let v = 0; v < NV; v++) if (junc(v) && !checkJ(v)) { minRun++; if (process.env['DBG']) console.error('minrun', v, PV[v]!.map(Math.round).join(','), 'fixJ', fixJ[v], 'edges', vEdges[v]!.map((e) => `${dom[e]}${kind[e] ? 'k' + kind[e] : ''}`).join(' ')); }
  out["minRunViolations"] = minRun;
  { let sharp = 0, lb = 0; for (let v = 0; v < NV; v++) { const us: number[] = []; let sN = 0; for (const e of vEdges[v]!) if ((d[e] === STREET || d[e] === LANE) && !isW(e)) { us.push(e); if (d[e] === STREET) sN++; } if (us.length === 2 && !(kind[us[0]!] === 1 && kind[us[1]!] === 1) && turnDeg(other(us[0]!, v), v, other(us[1]!, v)) > 30) sharp++; if (us.length >= 3 && sN === 0) lb++; } out["sharpTurnVerts"] = sharp; out["laneBranchOffLane"] = lb; }
  let ns = 0, nl = 0, ls = 0, ll = 0; for (let e = 0; e < E; e++) { if (d[e] === STREET && kind[e] === 0) { ns++; ls += ELEN[e]!; } else if (d[e] === LANE && !isW(e)) { nl++; ll += ELEN[e]!; } }
  out["solvedStreetEdges"] = ns; out["laneEdges"] = nl; out["streetLenM"] = Math.round(ls); out["laneLenM"] = Math.round(ll);
  dom = save; return out;
}
// ---------------------------------------------------------------- bisection on lambda
const trials: { lam: number; dens: number; r: ReturnType<typeof solveOnce> }[] = [];
let lo = Math.log(0.02), hi = Math.log(60);
if (process.env["LAM"]) { const lam = Number(process.env["LAM"]); const r = solveOnce(lam); trials.push({ lam, dens: streetDensity(r.dom), r }); }
else {
  for (let i = 0; i < 12; i++) {
    // trials 0-5: plain bisection on lambda; 6-11: same bracket midpoint, next PRNG attempt (density is not monotone in lambda: one long street flips it)
    const lam = Math.exp((lo + hi) / 2), sl = i < 6 ? 0 : i - 5; const r = solveOnce(lam, sl); const dens = streetDensity(r.dom); trials.push({ lam, dens, r });
    if (i < 6) { if (dens < TARGET) lo = Math.log(lam); else hi = Math.log(lam); }
    if (Math.abs(Math.log(dens / TARGET)) < 0.1) break;
  }
}
const best = trials.reduce((b, t) => (Math.abs(Math.log(t.dens / TARGET)) < Math.abs(Math.log(b.dens / TARGET)) ? t : b));
const totalMs = performance.now() - T0;
const fin = best.r.dom; const val = validate(fin);
const unresolvedCells = new Set<number>(); // cells touched by an edge forced none by step 4 / invalid state
const nums = { preset, seed, lambda: +best.lam.toFixed(3), density: +best.dens.toFixed(1), trials: trials.map((t) => [+t.lam.toFixed(3), +t.dens.toFixed(0)]), cells: C, edges: E, invCellsFixed: nInvCells, inputOneCell: nInputOneCell, ...best.r.st, unresolvedCellsShare: +((best.r.st.cont4 * 2 + best.r.st.depthFail) / C).toFixed(4), solveMs: Math.round(best.r.ms), totalMs: Math.round(totalMs), ...val };
void unresolvedCells;
// ---------------------------------------------------------------- export (metrics.py format) + solution json
const label = (e: number): string => (kind[e] === 1 ? ME[e]!.label : fin[e] === STREET ? "street" : "lane");
const streets: unknown[] = [];
for (let e = 0; e < E; e++) { if (isW(e)) continue; if (fin[e] === STREET || fin[e] === LANE) streets.push({ cls: fin[e] === STREET ? "street" : "lane", role: label(e), pl: [PV[EA[e]!], PV[EB[e]!]] }); }
writeFileSync(`${OUT}graph-${preset}-${seed}.json`, JSON.stringify({ name: `w2a-${preset}-${seed}`, centre: M, streets, plots: [] }));
writeFileSync(`${OUT}sol-${preset}-${seed}.json`, JSON.stringify({ dom: Array.from(fin), M, R0 }));
writeFileSync(`${OUT}nums-${preset}-${seed}.json`, JSON.stringify(nums));
if (process.env['DBG']) console.error(JSON.stringify(FC));
console.log(JSON.stringify(nums));
