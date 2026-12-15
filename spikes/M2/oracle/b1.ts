// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (spike M2/oracle B1). Rule-based frontage demand -> burgage strips -> one footprint per plot (main + rear range).
// Usage: node spikes/M2/oracle/b1.ts   (reads scratch/oracle-in/<gen window>.json, writes scratch/B1-in/<window>.out.json)
import { readFileSync, writeFileSync } from "node:fs";
type V = [number, number];
const ROOT = new URL("../../../", import.meta.url).pathname;
const WID: Record<string, number> = { main: 8.5, street: 6.5, lane: 3.5, path: 2 };
const GENS = process.argv.slice(2).length ? process.argv.slice(2) : ["Alnwick-2", "Ludlow-1", "Salisbury-2", "Shrewsbury-2", "Stamford-1"]; // S1: ids on argv, constants unchanged
const T = JSON.parse(readFileSync(ROOT + "spikes/M2/oracle/out/B0/targets.json", "utf8")).exemplar_pooled.by_class_rank;
const BRK = [351, 542, 721]; // mean of Alnwick and Ludlow quartile breaks (targets.json)
// ---- fitted constants (Alnwick + Ludlow only)
const K_FRONT = 1.2;          // run activity scale on per-side frontage share (collisions and gaps eat some)
const RUN = 80;                // mean fronted run length, m
const AMALG = 0.2, HUGE = 0.022; // wide-plot rate and institutional-size rate
const BACKLAND = [0.85, 0.7, 0.4, 0.12]; // rank 1-4: share of plots attracting a detached backland building
const rng = (s: number) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

function tcls(osm: string): string {
  if (["primary", "secondary", "trunk"].includes(osm)) return "secondary";
  if (osm === "tertiary") return "tertiary";
  if (["residential", "unclassified", "living_street", "road"].includes(osm)) return "residential";
  if (["service", "track"].includes(osm)) return "service";
  if (osm === "pedestrian") return "pedestrian";
  if (osm === "path") return "path";
  return "footway";
}
function share(cls: string, rank: number): number {
  const d = T[cls]; for (let r = rank; r >= 1; r--) if (d[`rank${r}`]) return d[`rank${r}`].frontage_per_side_share;
  for (let r = rank; r <= 4; r++) if (d[`rank${r}`]) return d[`rank${r}`].frontage_per_side_share;
  return 0.1;
}
function stat(cls: string, rank: number, k: string): number {
  const d = T[cls]; for (let r = rank; r >= 1; r--) if (d[`rank${r}`]) return d[`rank${r}`][k];
  for (let r = rank; r <= 4; r++) if (d[`rank${r}`]) return d[`rank${r}`][k];
  return 0.2;
}

// ---- raster masks (0.5 m cells, +-460 m)
const R = 0.5, B = 460, N = Math.round((2 * B) / R);
const mk = () => new Uint8Array(N * N);
const ix = (x: number) => Math.floor((x + B) / R), iy = (y: number) => Math.floor((B - y) / R);
const MS = 1, MR = 2, MB = 4;
function stampDisc(m: Uint8Array, x: number, y: number, r: number, bit: number) {
  const c0 = ix(x - r), c1 = ix(x + r), r0 = iy(y + r), r1 = iy(y - r);
  for (let j = Math.max(0, r0); j <= Math.min(N - 1, r1); j++) for (let i = Math.max(0, c0); i <= Math.min(N - 1, c1); i++) {
    const cx = -B + (i + 0.5) * R - x, cy = B - (j + 0.5) * R - y; if (cx * cx + cy * cy <= r * r) m[j * N + i]! |= bit;
  }
}
function stampLine(m: Uint8Array, pl: V[], r: number, bit: number) {
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1]!, b = pl[i]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / (R * 1.5)));
    for (let k = 0; k <= n; k++) stampDisc(m, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, r, bit);
  }
}
function fillPoly(m: Uint8Array, rings: V[][], bit: number) {
  const edges: [number, number, number, number][] = [];
  for (const rg of rings) for (let i = 0; i < rg.length; i++) { const a = rg[i]!, b = rg[(i + 1) % rg.length]!; if (a[1] !== b[1]) edges.push(a[1] < b[1] ? [a[0], a[1], b[0], b[1]] : [b[0], b[1], a[0], a[1]]); }
  for (let j = 0; j < N; j++) {
    const y = B - (j + 0.5) * R, xs: number[] = [];
    for (const e of edges) if (y >= e[1] && y < e[3]) xs.push(e[0] + ((y - e[1]) / (e[3] - e[1])) * (e[2] - e[0]));
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) { const i0 = Math.max(0, ix(xs[k]!)), i1 = Math.min(N - 1, ix(xs[k + 1]!)); for (let i = i0; i <= i1; i++) m[j * N + i]! |= bit; }
  }
}

type Rect = { o: V; t: V; n: V; u0: number; u1: number; v0: number; v1: number };
const pt = (r: Rect, u: number, v: number): V => [r.o[0] + r.t[0] * u + r.n[0] * v, r.o[1] + r.t[1] * u + r.n[1] * v];
function rectFree(m: Uint8Array, r: Rect, mask: number, inset = 0.15): boolean {
  const u0 = r.u0 + inset, u1 = r.u1 - inset, v0 = r.v0 + inset, v1 = r.v1 - inset;
  const nu = Math.max(1, Math.ceil((u1 - u0) / 0.6)), nv = Math.max(1, Math.ceil((v1 - v0) / 0.6));
  for (let a = 0; a <= nu; a++) for (let b = 0; b <= nv; b++) {
    const p = pt(r, u0 + ((u1 - u0) * a) / nu, v0 + ((v1 - v0) * b) / nv), i = ix(p[0]), j = iy(p[1]);
    if (i < 0 || j < 0 || i >= N || j >= N || (m[j * N + i]! & mask)) return false;
  }
  return true;
}
function stampRect(m: Uint8Array, r: Rect, grow: number) {
  const g: Rect = { ...r, u0: r.u0 - grow, u1: r.u1 + grow, v0: r.v0 - grow, v1: r.v1 + grow };
  const nu = Math.ceil((g.u1 - g.u0) / 0.3), nv = Math.ceil((g.v1 - g.v0) / 0.3);
  for (let a = 0; a <= nu; a++) for (let b = 0; b <= nv; b++) { const p = pt(g, g.u0 + ((g.u1 - g.u0) * a) / nu, g.v0 + ((g.v1 - g.v0) * b) / nv), i = ix(p[0]), j = iy(p[1]); if (i >= 0 && j >= 0 && i < N && j < N) m[j * N + i]! |= MB; }
}

function gen(id: string) {
  const t0 = Date.now();
  const W = JSON.parse(readFileSync(`${ROOT}scratch/oracle-in/${id}.json`, "utf8"));
  const rnd = rng(hash("B1" + id));
  const ln = (med: number, sg: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, med * Math.exp(sg * gauss())));
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const M = mk();
  // reserved land, landmarks (given inputs), streets
  for (const r of W.reserved) { if (r.poly) fillPoly(M, [r.poly, ...(r.holes ?? [])], MR); else stampLine(M, r.line, r.w / 2 + 0.3, MR); }
  for (const l of W.landmarks) { fillPoly(M, [l.p], MR); stampLine(M, [...l.p, l.p[0]], 1.2, MR); }
  const streets: { pl: V[]; cls: string; tc: string; w: number }[] = W.streets.map((s: any) => ({ pl: s.pl, cls: s.cls, tc: tcls(s.osm), w: WID[s.cls] }));
  for (const s of streets) stampLine(M, s.pl, s.w / 2, MS);
  // demand: graph distance to the market over shared vertices
  const key = (p: V) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  const adj = new Map<string, [string, number][]>(), xy = new Map<string, V>();
  for (const s of streets) for (let i = 1; i < s.pl.length; i++) {
    const a = key(s.pl[i - 1]!), b = key(s.pl[i]!); xy.set(a, s.pl[i - 1]!); xy.set(b, s.pl[i]!);
    const d = Math.hypot(s.pl[i]![0] - s.pl[i - 1]![0], s.pl[i]![1] - s.pl[i - 1]![1]);
    (adj.get(a) ?? adj.set(a, []).get(a)!).push([b, d]); (adj.get(b) ?? adj.set(b, []).get(b)!).push([a, d]);
  }
  const mkt: V = W.market; let src = "", bd = 1e9;
  for (const [k, p] of xy) { const d = Math.hypot(p[0] - mkt[0], p[1] - mkt[1]); if (d < bd) { bd = d; src = k; } }
  const dist = new Map<string, number>([[src, bd]]); const todo: string[] = [src], done = new Set<string>();
  while (todo.length) {
    todo.sort((a, b) => dist.get(b)! - dist.get(a)!); const u = todo.pop()!; if (done.has(u)) continue; done.add(u);
    for (const [v, d] of adj.get(u) ?? []) { const nd = dist.get(u)! + d; if (nd < (dist.get(v) ?? 1e9)) { dist.set(v, nd); todo.push(v); } }
  }
  const dAt = (p: V) => { const k = key(p); return dist.get(k) ?? Math.hypot(p[0] - mkt[0], p[1] - mkt[1]) * 1.3; };
  const rankOf = (d: number) => (d < BRK[0]! ? 1 : d < BRK[1]! ? 2 : d < BRK[2]! ? 3 : 4);
  // street order: demand first (mean rank distance), longer first
  const items = streets.map((s, i) => { let L = 0; for (let k = 1; k < s.pl.length; k++) L += Math.hypot(s.pl[k]![0] - s.pl[k - 1]![0], s.pl[k]![1] - s.pl[k - 1]![1]); return { s, i, L, d: (dAt(s.pl[0]!) + dAt(s.pl.at(-1)!)) / 2 }; });
  items.sort((a, b) => a.d - b.d || b.L - a.L || a.i - b.i);
  const out: V[][] = [], info: { rank: number; tc: string; area: number; rear: boolean; kind: string }[] = [];
  const placed: { c: V; t: V; n: V; w: number; d: number; rank: number }[] = [];
  const LIM = 345;
  for (const it of items) {
    const s = it.s, pl = s.pl;
    for (const side of [1, -1]) {
      // walk arc length with a fronted/unfronted run state
      const seg: { a: V; b: V; L: number; s0: number }[] = []; let tot = 0;
      for (let k = 1; k < pl.length; k++) { const L = Math.hypot(pl[k]![0] - pl[k - 1]![0], pl[k]![1] - pl[k - 1]![1]); if (L > 0.01) { seg.push({ a: pl[k - 1]!, b: pl[k]!, L, s0: tot }); tot += L; } }
      if (tot < 6) continue;
      const at = (sv: number) => { let g = seg[seg.length - 1]!; for (const q of seg) if (sv <= q.s0 + q.L) { g = q; break; } const f = Math.min(1, Math.max(0, (sv - g.s0) / g.L)); const tx = (g.b[0] - g.a[0]) / g.L, ty = (g.b[1] - g.a[1]) / g.L; return { p: [g.a[0] + (g.b[0] - g.a[0]) * f, g.a[1] + (g.b[1] - g.a[1]) * f] as V, t: [tx, ty] as V }; };
      let cur = 0, active = false, runEnd = 0;
      const hw = s.w / 2;
      while (cur < tot - 3) {
        const here = at(cur); const dd = dAt(here.p), rank = rankOf(dd);
        const pAct = Math.min(0.97, share(s.tc, rank) * K_FRONT);
        if (cur >= runEnd) {
          // new run: stationary share pAct with mean fronted run RUN
          active = rnd() < pAct; const mean = active ? RUN : (RUN * (1 - pAct)) / Math.max(pAct, 0.02);
          runEnd = cur + Math.max(12, -Math.log(rnd() + 1e-9) * Math.min(mean, 400));
        }
        if (!active) { cur = runEnd; continue; }
        if (Math.abs(here.p[0]) > LIM || Math.abs(here.p[1]) > LIM) { cur += 10; continue; }
        // plot width: burgage strip, amalgamated or institutional at the exemplar rate
        const core = rank <= 2;
        let w = ln(core ? 7.6 : 7.8, 0.28, 4.6, 14);
        const ra = rnd();
        if (ra < HUGE) w = 22 + rnd() * 26; else if (ra < HUGE + AMALG * (core ? 1.3 : 0.7)) w = w * (2 + Math.floor(rnd() * 3 * (core ? 1.4 : 1)));
        const big = w > 20;
        let dep = ln(core ? 12 : 9.5, 0.24, 6, 16) + (big ? 6 + rnd() * 12 : 0);
        const gapAfter = core ? (rnd() < 0.18 ? 1 + rnd() * 3 : 0.15) : rnd() < 0.55 ? 2 + rnd() * 9 : 0.4;
        const setback = core ? (rnd() < 0.1 ? 1 + rnd() * 2 : 0.25) : rnd() < 0.5 ? 1.5 + rnd() * 5 : 0.4;
        const rearP = stat(s.tc, rank, "rear_range_share_of_frontage_rays") * 2.2;
        let ok = false, tries = 0, uCur = cur;
        // slide along the street until a footprint fits (wraps corners: starts clear of the cross street)
        while (!ok && tries < 8) {
          const m0 = at(uCur + w / 2), tN = m0.t, nrm: V = [-tN[1] * side, tN[0] * side];
          const st = at(uCur); const tt = Math.hypot(m0.p[0] - st.p[0], m0.p[1] - st.p[1]) > 1 ? [(m0.p[0] - st.p[0]) / Math.hypot(m0.p[0] - st.p[0], m0.p[1] - st.p[1]), (m0.p[1] - st.p[1]) / Math.hypot(m0.p[0] - st.p[0], m0.p[1] - st.p[1])] as V : tN;
          const off = hw + setback;
          const o: V = [st.p[0] + nrm[0] * off, st.p[1] + nrm[1] * off];
          const tv: V = [tt[0], tt[1]], nv: V = [-tv[1] * side, tv[0] * side];
          // depth: back off until free; reserve a 1.6 m back clearance so rows do not fuse into slabs
          for (let d = dep; d >= 6.5; d -= 1) {
            const r: Rect = { o, t: tv, n: nv, u0: 0, u1: w, v0: 0, v1: d };
            const rc: Rect = { ...r, v1: d + 1.4, u0: 0.4, u1: w - 0.4 };
            if (w * d < 36) break;
            if (!rectFree(M, r, MS | MR | MB) || !rectFree(M, rc, MS | MR | MB)) continue;
            // rear range: narrower block behind the main range
            let poly: V[]; let rear = false; let areaV = w * d;
            const wr = w * (0.45 + rnd() * 0.45), dr = 4.5 + rnd() * 5, ou = rnd() < 0.5 ? 0 : (w - wr) * rnd();
            if (w >= 5.5 && rnd() < rearP) {
              const rr: Rect = { o, t: tv, n: nv, u0: ou, u1: ou + wr, v0: d - 0.2, v1: d + dr };
              if (wr * dr >= 24 && rectFree(M, rr, MS | MR | MB) && rectFree(M, { ...rr, v1: d + dr + 1.4, u0: ou + 0.4, u1: ou + wr - 0.4 }, MS | MR | MB)) {
                rear = true; areaV = w * d + wr * dr;
                poly = [pt(r, 0, 0), pt(r, w, 0), pt(r, w, d), pt(r, ou + wr, d), pt(r, ou + wr, d + dr), pt(r, ou, d + dr), pt(r, ou, d), pt(r, 0, d)];
                stampRect(M, rr, 0.3);
              } else poly = [pt(r, 0, 0), pt(r, w, 0), pt(r, w, d), pt(r, 0, d)];
            } else poly = [pt(r, 0, 0), pt(r, w, 0), pt(r, w, d), pt(r, 0, d)];
            stampRect(M, r, 0.3);
            out.push(poly.map((p) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100] as V));
            info.push({ rank, tc: s.tc, area: areaV, rear, kind: big ? "wide" : "strip" });
            placed.push({ c: pt(r, w / 2, d / 2), t: tv, n: nv, w, d, rank });
            ok = true; break;
          }
          if (!ok) { uCur += 1.8; tries++; if (uCur > tot - 3) break; }
        }
        cur = ok ? uCur + w + gapAfter : cur + 4 + rnd() * 4;
      }
    }
  }
  // backland: detached buildings behind plots in the core (yards, workshops), never below the exemplar p10 area
  const base = out.length;
  for (let k = 0; k < base * 6; k++) {
    const pl = placed[Math.floor(rnd() * placed.length)]!; if (!pl) break;
    if (rnd() > BACKLAND[pl.rank - 1]!) continue;
    const side = rnd() < 0.5 ? 1 : -1, w = ln(7.5, 0.3, 5.5, 14), d = ln(8, 0.3, 6, 15);
    // behind the plot, offset sideways, aligned to the frontage
    const bu = pl.n, tu = pl.t, c: V = [pl.c[0] + bu[0] * (pl.d / 2 + 2.2 + rnd() * 3), pl.c[1] + bu[1] * (pl.d / 2 + 2.2 + rnd() * 3)];
    const o: V = [c[0] + tu[0] * side * (rnd() * pl.w * 0.5) - tu[0] * w / 2, c[1] + tu[1] * side * (rnd() * pl.w * 0.5) - tu[1] * w / 2];
    const r: Rect = { o, t: tu, n: bu, u0: 0, u1: w, v0: 0, v1: d };
    if (Math.abs(o[0]) > LIM || Math.abs(o[1]) > LIM) continue;
    if (!rectFree(M, { ...r, u0: -1.2, u1: w + 1.2, v0: -1.2, v1: d + 1.2 }, MS | MR | MB, 0)) continue;
    stampRect(M, r, 0.3);
    out.push([pt(r, 0, 0), pt(r, w, 0), pt(r, w, d), pt(r, 0, d)].map((p) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100] as V));
    info.push({ rank: pl.rank, tc: "backland", area: w * d, rear: false, kind: "backland" });
  }
  writeFileSync(`${ROOT}scratch/B1-in/${id}.out.json`, JSON.stringify({ buildings: out, info }));
  console.log(id, out.length, "buildings", base, "plots", ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
for (const g of GENS) gen(g);
