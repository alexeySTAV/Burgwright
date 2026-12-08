// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (spike M2/buildings; idea sources: RESEARCH.md in this folder)
//
// Plots-first derivation. Plot ownership = nearest frontage piece (a Voronoi of the street-side
// segments) rasterised per block; buildings are placed in each plot's own frame (frontage x depth).
import { difference, intersection, union } from "../../../packages/layers/src/geom2/boolean.ts";
type V = [number, number];
type Poly = { outer: V[]; holes?: V[][] };
export interface Opts { res: number; window?: [number, number, number, number] }

// ---- seeded PRNG (xmur3 + mulberry32), keyed by strings, never by draw order across entities
function hash(s: string): number { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^ (h >>> 16)) >>> 0; }
export function rng(key: string): () => number { let a = hash(key); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (((t ^ (t >>> 14)) >>> 0) / 4294967296); }; }
function pickW<T extends string>(tab: [T, number][], r: number): T { const s = tab.reduce((a, [, w]) => a + w, 0); let x = r * s; for (const [k, w] of tab) { x -= w; if (x < 0) return k; } return tab[tab.length - 1]![0]; }

const area2 = (r: V[]): number => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i]!, b = r[(i + 1) % r.length]!; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
function pip(p: V, r: readonly (readonly number[])[]): boolean { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i]!, b = r[j]!; if ((a[1]! > p[1]) !== (b[1]! > p[1]) && p[0] < ((b[0]! - a[0]!) * (p[1] - a[1]!)) / (b[1]! - a[1]!) + a[0]!) c = !c; } return c; }
function d2seg(px: number, py: number, ax: number, ay: number, bx: number, by: number): number { const dx = bx - ax, dy = by - ay; const L = dx * dx + dy * dy; let t = L > 0 ? ((px - ax) * dx + (py - ay) * dy) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = ax + t * dx - px, qy = ay + t * dy - py; return qx * qx + qy * qy; }
const plen = (p: V[]): number => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]); return L; };
/** sub-polyline between arc positions s0..s1 */
function cut(p: V[], s0: number, s1: number): V[] {
  const out: V[] = []; let acc = 0;
  const at = (i: number, t: number): V => [p[i]![0] + (p[i + 1]![0] - p[i]![0]) * t, p[i]![1] + (p[i + 1]![1] - p[i]![1]) * t];
  for (let i = 0; i + 1 < p.length; i++) {
    const L = Math.hypot(p[i + 1]![0] - p[i]![0], p[i + 1]![1] - p[i]![1]);
    if (acc + L > s0 && acc < s1 && L > 0) {
      const ta = Math.max(0, (s0 - acc) / L), tb = Math.min(1, (s1 - acc) / L);
      if (out.length === 0) out.push(at(i, ta)); out.push(at(i, tb));
    }
    acc += L;
  }
  return out.length >= 2 ? out : [p[0]!, p[p.length - 1]!];
}

// ---- type catalogue (RESEARCH §3, medieval to 17th c.)
interface Spec { sd: [number, number]; pass: number; passMinF: number; wing?: { w: [number, number]; len: [number, number] }; shed: boolean; comm: boolean; needF?: [number, number] }
export const SPEC: Record<string, Spec> = {
  cottage_hovel: { sd: [4, 6], pass: 0, passMinF: 99, shed: true, comm: false },
  row_house_small: { sd: [6, 8], pass: 1.5, passMinF: 7, wing: { w: [3, 4.5], len: [3.5, 5.5] }, shed: true, comm: false },
  shop_house: { sd: [6, 9], pass: 2.2, passMinF: 8, wing: { w: [4, 5], len: [5, 10] }, shed: true, comm: true },
  hall_house: { sd: [4.5, 5.5], pass: 2.2, passMinF: 8, wing: { w: [6, 7.5], len: [10, 12] }, shed: true, comm: true },
  merchant_house: { sd: [8, 10], pass: 3, passMinF: 0, wing: { w: [6, 7], len: [10, 13] }, shed: true, comm: true, needF: [10, 16] },
  tradesman_workshop: { sd: [5, 7], pass: 2, passMinF: 7, wing: { w: [4, 5], len: [7, 9] }, shed: true, comm: false },
  smithy: { sd: [6, 8], pass: 2, passMinF: 7, wing: { w: [3.5, 4.5], len: [4, 6] }, shed: true, comm: true },
  inn: { sd: [9, 9], pass: 0, passMinF: 99, shed: false, comm: true, needF: [12, 22] },
};
const WEIGHTS: Record<number, [string, number][]> = {
  1: [["shop_house", 50], ["hall_house", 5], ["tradesman_workshop", 8], ["row_house_small", 12], ["inn", 4], ["merchant_house", 12], ["cottage_hovel", 2]],
  2: [["shop_house", 30], ["tradesman_workshop", 20], ["row_house_small", 28], ["inn", 4], ["smithy", 4], ["merchant_house", 4], ["cottage_hovel", 8]],
  3: [["row_house_small", 40], ["cottage_hovel", 25], ["tradesman_workshop", 15], ["shop_house", 12], ["smithy", 2]],
  4: [["cottage_hovel", 70], ["row_house_small", 15], ["tradesman_workshop", 10]],
};

const PICK: [string, number][] = [["0.75", 10], ["1", 38], ["1.25", 15], ["1.5", 13]];
/** frontage widths for a series of length L, each 6-10 m (relaxed only when impossible) */
function plan(L: number, rank: number, r: () => number): { w: number[]; relaxed: boolean } {
  if (L < 6) return { w: [], relaxed: false };
  const m = rank <= 2 ? 7.5 + 2.5 * r() : 6 + 1.5 * r();
  const lo = 6, hi = 10;
  const nmin = Math.ceil(L / hi - 1e-9), nmax = Math.floor(L / lo + 1e-9);
  let relaxed = false, n: number;
  if (nmin > nmax) { n = nmin; relaxed = true; } else n = Math.max(nmin, Math.min(nmax, Math.round(L / (m * 1.03))));
  let w: number[] = [];
  for (let i = 0; i < n; i++) w.push(Math.min(hi, Math.max(lo, m * +pickW(PICK, r()))));
  for (let it = 0; it < 8; it++) {
    const s = w.reduce((a, b) => a + b, 0), k = L / s; w = w.map((x) => x * k);
    if (relaxed) break;
    w = w.map((x) => Math.min(hi, Math.max(lo, x)));
  }
  const s = w.reduce((a, b) => a + b, 0); w[w.length - 1]! += L - s;
  if (!relaxed && w.some((x) => x < lo - 0.01 || x > hi + 0.01)) relaxed = true;
  return { w, relaxed };
}

export function runSpike(m: any, o: Opts) {
  const res = o.res;
  const du: Record<string, string> = Object.fromEntries(Object.values<any>(m.districts).map((d) => [d.id, d.use]));
  const markets: V[] = Object.values<any>(m.landmarks).filter((l) => l.type === "market").map((l) => l.at as V);
  const blocksAll: any[] = Object.keys(m.blocks).sort().map((k) => m.blocks[k]);
  const totalA = blocksAll.reduce((a, b) => a + Math.abs(area2(b.area.outer)), 0);
  const R1 = Math.max(80, 0.22 * Math.sqrt(totalA));
  const dMarket = (x: number, y: number): number => markets.reduce((a, p) => Math.min(a, Math.hypot(p[0] - x, p[1] - y)), 1e9);
  // street segments with rank
  type Seg = { ax: number; ay: number; bx: number; by: number; id: string; rank: number; w: number };
  const segs: Seg[] = [];
  for (const id of Object.keys(m.streetEdges).sort()) {
    const e = m.streetEdges[id]; if (e.demolishedBy !== undefined) continue;
    for (let i = 1; i < e.path.length; i++) {
      const a = e.path[i - 1], b = e.path[i]; const d = dMarket((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      const rank = e.class === "lane" ? (d < 2 * R1 ? 3 : 4) : (d < R1 || e.tags?.main === "1" ? 1 : 2);
      segs.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], id, rank, w: e.widthM ?? 6 });
    }
  }
  const CS = 30; const sgrid = new Map<string, number[]>();
  segs.forEach((s, i) => { for (let x = Math.floor(Math.min(s.ax, s.bx) / CS); x <= Math.floor(Math.max(s.ax, s.bx) / CS); x++) for (let y = Math.floor(Math.min(s.ay, s.by) / CS); y <= Math.floor(Math.max(s.ay, s.by) / CS); y++) { const k = x + "," + y; (sgrid.get(k) ?? sgrid.set(k, []).get(k)!).push(i); } });
  const nearSeg = (px: number, py: number, dx: number, dy: number): Seg | undefined => {
    let best: Seg | undefined, bd = Infinity; const L = Math.hypot(dx, dy);
    for (let x = Math.floor((px - 8) / CS); x <= Math.floor((px + 8) / CS); x++) for (let y = Math.floor((py - 8) / CS); y <= Math.floor((py + 8) / CS); y++) for (const i of sgrid.get(x + "," + y) ?? []) {
      const s = segs[i]!; const d = Math.sqrt(d2seg(px, py, s.ax, s.ay, s.bx, s.by)); if (d > s.w / 2 + 3.5 || d >= bd) continue;
      const sx = s.bx - s.ax, sy = s.by - s.ay, sl = Math.hypot(sx, sy); if (sl < 1e-6) continue;
      if (Math.abs((sx * dx + sy * dy) / (sl * L)) < 0.9) continue;
      bd = d; best = s;
    }
    return best;
  };
  const landmarkLots = new Set<string>(Object.values<any>(m.landmarks).filter((l) => l.lot).map((l) => l.lot));
  const sitesByBlock = new Map<string, any[]>();
  for (const k of Object.keys(m.lots).sort()) { const l = m.lots[k]; if (["religious", "open"].includes(l.use) || landmarkLots.has(l.id)) (sitesByBlock.get(l.block) ?? sitesByBlock.set(l.block, []).get(l.block)!).push(l); }

  const plots: any[] = [], buildings: any[] = [], sites: any[] = [], grids: { block: string; polys: Poly[][]; rem: Poly[] }[] = [];
  const st = { blocks: 0, skippedGreen: 0, skippedGreenM2: 0, holeM2: 0, noFrontBlocks: 0, mergedShallow: 0, noStreetBlocks: 0, noFrontM2: 0, orphanM2: 0, orphanBlocks: [] as string[], relaxedSeries: 0, droppedFrontM: 0, frontM: 0, unfrontedM: 0, unbuiltPlots: 0, unbuiltReasons: {} as Record<string, number>, siteCount: 0, siteM2: 0, cellsOwned: 0, remainderM2: 0, wingFails: {} as Record<string, number>, overlapM2: 0, maxFanDeg: 0 };

  for (const b of blocksAll) {
    const outer: V[] = b.area.outer; const bb = [Math.min(...outer.map((p) => p[0])), Math.min(...outer.map((p) => p[1])), Math.max(...outer.map((p) => p[0])), Math.max(...outer.map((p) => p[1]))];
    if (o.window && (bb[2]! < o.window[0] || bb[0]! > o.window[2] || bb[3]! < o.window[1] || bb[1]! > o.window[3])) continue;
    const dist = du[b.district] ?? "core";
    const holes: V[][] = b.area.holes ?? [];
    const blockA = Math.abs(area2(outer));
    for (const h of holes) st.holeM2 += Math.abs(area2(h));
    const mySites = sitesByBlock.get(b.id) ?? [];
    for (const l of mySites) { sites.push({ lot: l.id, use: l.use, poly: l.area.outer }); st.siteCount++; st.siteM2 += Math.abs(area2(l.area.outer)); }
    if (dist === "green") { st.skippedGreen++; st.skippedGreenM2 += blockA; continue; }
    st.blocks++;
    const sgn = area2(outer) > 0 ? 1 : -1;
    // 1. classify ring edges
    const n = outer.length;
    const E = outer.map((a, i) => { const bq = outer[(i + 1) % n]!; const dx = bq[0] - a[0], dy = bq[1] - a[1]; const s = nearSeg((a[0] + bq[0]) / 2, (a[1] + bq[1]) / 2, dx, dy); let rank = s?.rank ?? 0; if (s) { if (dist === "shanty") rank = 4; else if (dist === "suburb") rank = Math.max(rank, 3); } return { i, len: Math.hypot(dx, dy), front: !!s, rank, sid: s?.id ?? "" }; });
    for (const e of E) if (!e.front) st.unfrontedM += e.len;
    // 2. series: break at non-front, rank change, turn > 28 deg
    const turnBreak = (i: number): boolean => { const a = outer[i]!, bq = outer[(i + 1) % n]!, c = outer[(i + 2) % n]!; const ux = bq[0] - a[0], uy = bq[1] - a[1], vx = c[0] - bq[0], vy = c[1] - bq[1]; const l = Math.hypot(ux, uy) * Math.hypot(vx, vy); return l > 0 && (ux * vx + uy * vy) / l < 0.883; };
    let start = 0; for (let i = 0; i < n; i++) { const p = E[(i + n - 1) % n]!, c = E[i]!; if (c.front && (!p.front || p.rank !== c.rank || turnBreak((i + n - 1) % n))) { start = i; break; } }
    type Ser = { pts: V[]; rank: number; startCorner: boolean; endCorner: boolean; i0: number; i1: number };
    const series: Ser[] = [];
    let cur: Ser | undefined;
    for (let k = 0; k < n; k++) {
      const i = (start + k) % n, e = E[i]!, prev = E[(i + n - 1) % n]!;
      if (!e.front) { if (cur) { cur.endCorner = false; series.push(cur); cur = undefined; } continue; }
      if (cur && (prev.rank !== e.rank || turnBreak((i + n - 1) % n))) { cur.endCorner = true; series.push(cur); cur = undefined; }
      if (!cur) cur = { pts: [outer[i]!], rank: e.rank, startCorner: prev.front, endCorner: false, i0: i, i1: i };
      cur.pts.push(outer[(i + 1) % n]!); cur.i1 = i;
    }
    if (cur) { cur.endCorner = E[(start + n) % n]!.front; series.push(cur); }
    // 3. plots per series
    type P = { nA: V; nB: V; footpath?: boolean; idx: number; series: number; pts: V[]; F: number; rank: number; corner: boolean; type: string; relaxed: boolean };
    const bp: P[] = [];
    series.forEach((s, si) => {
      const L = plen(s.pts); st.frontM += L;
      const r = rng(`${b.id}:s${si}`);
      const pl = plan(L, s.rank, r); if (pl.w.length === 0) { st.droppedFrontM += L; return; }
      if (pl.relaxed) st.relaxedSeries++;
      const w = pl.w; const types: string[] = []; const merged: number[][] = [];
      const bn = boundaryNormals(s.pts, w, sgn);
      let j = 0;
      while (j < w.length) {
        const rr = rng(`${b.id}:s${si}:p${j}`); const cornerJ = (j === 0 && s.startCorner) || (j === w.length - 1 && s.endCorner);
        const d = dMarket(s.pts[0]![0], s.pts[0]![1]);
        let tw: [string, number][] = (dist === "shanty" ? [["cottage_hovel", 1]] : WEIGHTS[s.rank]!).map(([k, x]) => [k, k === "merchant_house" && d > 2.5 * R1 ? 0 : cornerJ && (k === "inn" || k === "shop_house") ? x * 2 : x] as [string, number]);
        let t = pickW(tw, rr());
        const idxs = [j]; let F = w[j]!;
        const need = SPEC[t]!.needF;
        if (need) { while (F < need[0] && idxs[idxs.length - 1]! + 1 < w.length && F + w[idxs[idxs.length - 1]! + 1]! <= need[1]) { idxs.push(idxs[idxs.length - 1]! + 1); F += w[idxs[idxs.length - 1]!]!; } if (F < need[0]) { t = "shop_house"; } }
        if (t === "shop_house" && F < 5) t = "row_house_small";
        merged.push(idxs); types.push(t); j = idxs[idxs.length - 1]! + 1;
      }
      let acc = 0; const ws = w.map((x) => { const s0 = acc; acc += x; return [s0, acc]; });
      merged.forEach((idxs, k) => {
        const s0 = ws[idxs[0]!]![0]!, s1 = ws[idxs[idxs.length - 1]!]![1]!;
        bp.push({ idx: bp.length, series: si, pts: cut(s.pts, s0, s1), F: s1 - s0, rank: s.rank, corner: (idxs[0] === 0 && s.startCorner) || (idxs[idxs.length - 1] === w.length - 1 && s.endCorner), type: types[k]!, relaxed: pl.relaxed, nA: bn[idxs[0]!]!, nB: bn[idxs[idxs.length - 1]! + 1]! });
      });
    });
    if (bp.length === 0) { // no street frontage at all (informal hut blocks): the longest ring edge becomes a footpath frontage, rank 4
      let bi = 0; for (let i = 1; i < n; i++) if (E[i]!.len > E[bi]!.len) bi = i;
      const pts: V[] = [outer[bi]!, outer[(bi + 1) % n]!]; const L = E[bi]!.len; const pw = L < 12 ? { w: [L] } : plan(L, 4, rng(`${b.id}:fp`)); const ww = pw.w.length ? pw.w : [L];
      let acc = 0; ww.forEach((x, k) => { bp.push({ idx: k, series: 0, pts: cut(pts, acc, acc + x), F: x, rank: 4, corner: false, type: "cottage_hovel", relaxed: true, footpath: true, nA: unitN(pts[0]!, pts[1]!, sgn), nB: unitN(pts[0]!, pts[1]!, sgn) } as P); acc += x; });
      st.noStreetBlocks = (st.noStreetBlocks ?? 0) + 1;
    }
    // 4. exact strip partition (iteration 3): perpendicular strips, overlaps split by nearest street line, remainders to neighbours
    const CAP = 60, EXT = 2.5;
    const Rl: Poly[] = (mySites.length ? difference({ outer, holes } as any, ...mySites.map((l) => ({ outer: l.area.outer })) as any) : [{ outer, holes }]) as Poly[];
    const RA = Rl.reduce((a, r) => a + pArea(r), 0);
    type SP = P & { S?: V[]; poly?: Poly; extra: Poly[]; area: number; ln?: { c: number; n: V }; pts2?: V[]; F2?: number; shallowMerged?: boolean; bb?: number[] };
    const bq = bp as SP[];
    for (const p of bq) {
      const a = p.pts[0]!, e = p.pts[p.pts.length - 1]!; p.extra = []; p.area = 0;
      let dcap = CAP; const dx = e[0] - a[0], dy = e[1] - a[1];
      for (let t = 0; t <= CAP; t += 1) { const wx = dx + t * (p.nB[0] - p.nA[0]), wy = dy + t * (p.nB[1] - p.nA[1]); if (Math.hypot(wx, wy) < Math.max(1.5, 0.6 * Math.hypot(dx, dy))) { dcap = Math.max(0, t - 1); break; } }
      p.S = [[a[0] - p.nA[0] * EXT, a[1] - p.nA[1] * EXT], [e[0] - p.nB[0] * EXT, e[1] - p.nB[1] * EXT], [e[0] + p.nB[0] * dcap, e[1] + p.nB[1] * dcap], [a[0] + p.nA[0] * dcap, a[1] + p.nA[1] * dcap]];
      const cn = unitN(a, e, sgn); p.ln = { c: -(a[0] * cn[0] + a[1] * cn[1]), n: cn };
      p.bb = [Math.min(...p.S.map((q) => q[0])), Math.min(...p.S.map((q) => q[1])), Math.max(...p.S.map((q) => q[0])), Math.max(...p.S.map((q) => q[1]))];
    }
    for (const p of bq) {
      const pieces: Poly[] = Rl.flatMap((r) => intersection({ outer: p.S! }, r) as Poly[]);
      const cut: V[][] = [];
      for (const q of bq) {
        if (q === p || q.series === p.series || q.bb![0]! > p.bb![2]! || q.bb![2]! < p.bb![0]! || q.bb![1]! > p.bb![3]! || q.bb![3]! < p.bb![1]! || !satOverlap(p.S!, q.S!, 0.05)) continue;
        const f0 = p.ln!.c - q.ln!.c, fx = p.ln!.n[0] - q.ln!.n[0], fy = p.ln!.n[1] - q.ln!.n[1];
        const X = halfClip(q.S!, f0, fx, fy); if (X.length >= 3) cut.push(X);
      }
      let res2: Poly[] = pieces; if (cut.length) res2 = pieces.flatMap((pc) => difference(pc as any, ...cut.map((c) => ({ outer: c }))) as Poly[]);
      res2 = res2.filter((r) => pArea(r) > 0.5);
      if (res2.length === 0) continue;
      const mp = pointAt(p.pts, plen(p.pts) / 2, 0.4, sgn); let best = res2.find((r) => pip(mp, r.outer) && !(r.holes ?? []).some((h) => pip(mp, h)));
      if (!best) best = res2.reduce((a, r) => (pArea(r) > pArea(a) ? r : a));
      p.poly = best;
    }
    // corner plots: a pair of shallow plots of different series that touch become one plot with both frontages (4.1)
    const meanD = (p: SP): number => (p.poly ? pArea(p.poly) / Math.max(1, plen(p.pts)) : 99);
    for (const p of bq) {
      if (!p.poly || p.shallowMerged || meanD(p) >= 6.5) continue;
      let bestQ: SP | undefined, bl = 1.5, bestShallow = false;
      for (const q of bq) { if (q === p || !q.poly || q.shallowMerged || q.series === p.series || q.poly === p.poly) continue; const L = sharedLen(p.poly.outer, q.poly); const sh = meanD(q) < 6.5; if (L > 1.5 && (!bestQ || (sh && !bestShallow) || (sh === bestShallow && L > bl))) { bl = L; bestQ = q; bestShallow = sh; } }
      if (!bestQ) continue;
      const own = bestShallow ? ((p.rank < bestQ.rank || (p.rank === bestQ.rank && (plen(p.pts) > plen(bestQ.pts) || (plen(p.pts) === plen(bestQ.pts) && p.idx < bestQ.idx)))) ? p : bestQ) : bestQ; const oth = own === p ? bestQ : p;
      const u = union(own.poly as any, oth.poly as any) as Poly[]; if (u.length === 0) continue;
      own.poly = u.reduce((a, r) => (pArea(r) > pArea(a) ? r : a)); own.extra.push(...u.filter((r) => r !== own.poly));
      own.pts2 = oth.pts; own.F2 = plen(oth.pts); own.shallowMerged = true; oth.poly = undefined; oth.shallowMerged = true;
    }
    const owned = bq.filter((p) => p.poly);
    // remainders (corner gaps behind obtuse corners, beyond the 60 m cap, irregular middles): to the plot sharing the longest boundary
    let remArea = 0; const remOf = new Map<SP, Poly[]>();
    if (owned.length) {
      const rem: Poly[] = Rl.flatMap((r) => difference(r as any, ...owned.flatMap((p) => [p.poly!, ...p.extra]) as any) as Poly[]).filter((r) => pArea(r) > 0.05);
      for (const r of rem) {
        const rb = bboxOf(r.outer); let bestP: SP | undefined, bl = 0.01;
        for (const p of owned) { const pb = bboxOf(p.poly!.outer); if (pb[0]! > rb[2]! + 0.4 || pb[2]! < rb[0]! - 0.4 || pb[1]! > rb[3]! + 0.4 || pb[3]! < rb[1]! - 0.4) continue; const L = sharedLen(r.outer, p.poly!); if (L > bl) { bl = L; bestP = p; } }
        if (!bestP) { const c = r.outer.reduce((a, q) => [a[0] + q[0] / r.outer.length, a[1] + q[1] / r.outer.length] as V, [0, 0] as V); let bd = Infinity; for (const p of owned) { const d = Math.min(...p.poly!.outer.map((q) => Math.hypot(q[0] - c[0], q[1] - c[1]))); if (d < bd) { bd = d; bestP = p; } } }
        if (bestP) { (remOf.get(bestP) ?? remOf.set(bestP, []).get(bestP)!).push(r); remArea += pArea(r); }
      }
      for (const [p, rs] of remOf) { const u = union(p.poly as any, ...(rs as any[])) as Poly[]; if (u.length === 0) continue; p.poly = u.reduce((a, r) => (pArea(r) > pArea(a) ? r : a)); p.extra.push(...u.filter((r) => r !== p.poly)); }
    } else { remArea = 0; }
    for (const p of owned) p.area = pArea(p.poly!) + p.extra.reduce((a, r) => a + pArea(r), 0);
    const covered = owned.reduce((a, p) => a + p.area, 0);
    if (owned.length === 0) st.orphanM2 += RA; else st.orphanM2 += Math.abs(RA - covered);
    if (owned.length === 0) st.orphanBlocks.push(b.id); else if (Math.abs(RA - covered) > 1) st.orphanBlocks.push(b.id);
    if (process.env.DBG && Math.abs(RA - covered) > 0.5) console.error('orph', b.id, dist, RA.toFixed(1), covered.toFixed(1), owned.length, bq.length, mySites.length);
    st.remainderM2 += remArea; st.cellsOwned += covered;
    for (let i = 0; i < owned.length; i++) for (let j = i + 1; j < owned.length; j++) { const A = owned[i]!, B2 = owned[j]!; const ab = bboxOf(A.poly!.outer), bb2 = bboxOf(B2.poly!.outer); if (ab[0]! > bb2[2]! || ab[2]! < bb2[0]! || ab[1]! > bb2[3]! || ab[3]! < bb2[1]!) continue; const ia = intersection(A.poly as any, B2.poly as any) as Poly[]; st.overlapM2 += ia.reduce((a, r) => a + pArea(r), 0); }
    for (const p of owned) { const ang = Math.acos(Math.max(-1, Math.min(1, p.nA[0] * p.nB[0] + p.nA[1] * p.nB[1]))) * 180 / Math.PI; st.maxFanDeg = Math.max(st.maxFanDeg, ang); }
    grids.push({ block: b.id, polys: owned.map((p) => [p.poly!, ...p.extra]), rem: [...remOf.values()].flat() });
    const labAtPlot = (p: SP) => (x: number, y: number): boolean => pip([x, y], p.poly!.outer) && !(p.poly!.holes ?? []).some((h) => pip([x, y], h));
    // 5. households and footprints in the plot frame (iteration 2: street range follows the frontage polyline, attached wings)
    for (const p of bq) {
      if (!p.poly) continue; // frontage onto a site (market, church), or merged into a corner plot: no plot
      const a = p.pts[0]!, e = p.pts[p.pts.length - 1]!; const cl = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1;
      const t: V = [(e[0] - a[0]) / cl, (e[1] - a[1]) / cl]; const nv: V = sgn > 0 ? [-t[1], t[0]] : [t[1], -t[0]];
      const Lp = plen(p.pts); const mid = cut(p.pts, Lp / 2, Lp / 2 + 0.01)[0]!;
      const D = rayDepth(p.poly, mid, nv);
      const inP = labAtPlot(p);
      const ext = extendPts(p.pts, 4);
      const B = (ua: number, ub: number, d0: number, d1: number, pts = p.pts, ex = ext, L0 = Lp): V[] => subOff(ex, ua <= 1e-6 ? 0 : ua + 4, ub >= L0 - 1e-6 ? L0 + 8 : ub + 4, d0, d1, sgn);
      const testBox = (ua: number, ub: number, d0: number, d1: number): boolean => { // exact: the band is clipped to the plot polygon; it must keep >= 82% of its nominal area
        const ix = intersection({ outer: B(ua, ub, d0, d1) } as any, p.poly as any) as Poly[]; const A = ix.reduce((x, r) => x + pArea(r), 0);
        return A >= 0.82 * (ub - ua) * (d1 - d0);
      };
      const pid = `${b.id}.p${p.idx}`;
      const rec: any = { frontage2: p.pts2 ?? null, wingEligible: false, wing: false, F2: p.F2 ?? 0, id: pid, block: b.id, series: p.series, rank: p.rank, type: p.type, corner: p.corner, relaxed: p.relaxed, F: +Lp.toFixed(2), D, area: +p.area.toFixed(1), frontage: p.pts, tags: {}, built: 0, builtFront: 0, dist, footpath: p.footpath === true, pass: 0 };
      plots.push(rec);
      const r = rng(`${pid}:fp`);
      const unbuilt = (why: string): void => { rec.type = "unbuilt"; rec.reason = why; st.unbuiltPlots++; st.unbuiltReasons[why] = (st.unbuiltReasons[why] ?? 0) + 1; };
      if (D < (p.footpath ? 4.6 : 4.6)) { unbuilt("shallow"); continue; }
      // shallow plots take a shallower type (cottage, row house) instead of staying empty
      if (D < 7.5 && SPEC[rec.type]!.sd[0] > 0.62 * D) { rec.type = D >= 6.5 && !p.footpath ? "row_house_small" : "cottage_hovel"; rec.retyped = true; }
      if (SPEC[rec.type]!.sd[0] > 0.7 * D && D < 11) { rec.type = "cottage_hovel"; rec.retyped = true; }
      const type = rec.type as string; const spec = SPEC[type]!;
      const mine: V[][] = [];
      const prep = (kind: string, poly: V[]): V[] | null => {
        let q = poly; { const ix = intersection({ outer: poly } as any, p.poly as any) as Poly[]; if (ix.length === 0) return null; q = ix.reduce((a, r) => (pArea(r) > pArea(a) ? r : a)).outer; }
        for (const bd of mine) { const df = difference({ outer: q } as any, { outer: bd } as any) as Poly[]; if (df.length === 0) return null; q = df.reduce((a, r) => (pArea(r) > pArea(a) ? r : a)).outer; }
        const A = Math.abs(area2(q)); if (q.length < 3 || A < 3) return null;
        { const [ms, ma] = mbrShort(q); if ((ma >= 17 && ms < 3.05) || (kind === "S2" && ms < 3.05)) return null; } // clipped sliver: leave the ground open
        return q;
      };
      const put = (kind: string, ty: string, q: V[], front: number): void => { buildings.push({ plot: pid, kind, type: ty, rect: q }); mine.push(q); const A = Math.abs(area2(q)); rec.built += A; rec.builtFront += front; };
      const emit = (kind: string, ty: string, poly: V[], front = 0): void => { const q = prep(kind, poly); if (q) put(kind, ty, q, front); };
      // passage: a pend through the ground floor (no gap) in rank 1-2; a real side passage only on rank 3-4 (and rarely in 1-2)
      let pw = 0; const ps = r() < 0.5 ? 0 : 1; const rp = r();
      if (spec.pass > 0 && Lp >= spec.passMinF) { const gapP = p.rank <= 2 ? (Lp >= 8.5 ? 0.06 : 0) : 0.5; if (rp < gapP) pw = spec.pass >= 2 ? 2.6 + 1.2 * r() : 1.5; else if (p.rank <= 2) rec.pend = true; }
      rec.pass = +pw.toFixed(1);
      let su0 = ps === 0 ? pw : 0, su1 = ps === 0 ? Lp : Lp - pw;
      const sdT = spec.sd[0] + (spec.sd[1] - spec.sd[0]) * r();
      let sd = Math.min(sdT, 0.62 * D); if (sd < 4) sd = Math.min(4.6, D - 0.5);
      let placed = false;
      for (; sd >= 4 - 1e-9 && !placed; sd -= 0.7) if (testBox(su0, su1, 0, sd)) placed = true;
      sd += 0.7;
      if (!placed) { const sd0 = Math.min(sdT, 0.62 * D, D - 0.5); for (sd = Math.max(4, sd0); sd >= 4 - 1e-9 && !placed; sd -= 0.7) { const ix = intersection({ outer: B(su0, su1, 0, sd) } as any, p.poly as any) as Poly[]; if (ix.reduce((x, r2) => x + pArea(r2), 0) >= 0.6 * (su1 - su0) * sd) placed = true; } sd += 0.7; }
      if (!placed) { unbuilt("no-fit"); continue; }
      const sw = su1 - su0;
      emit("S", type, B(su0, su1, 0, sd), sw);
      if (p.pts2 && p.F2! >= 3) { // the corner plot's second frontage: a side-street house, trying the full length, then the part clear of the main range
        const a2 = p.pts2[0]!, e2 = p.pts2[p.pts2.length - 1]!; const n2 = unitN(a2, e2, sgn); const m2 = cut(p.pts2, p.F2! / 2, p.F2! / 2 + 0.01)[0]!; const rd2 = rayDepth(p.poly, m2, n2); const d2 = rd2 >= 3 ? Math.min(5.5, Math.max(4.2, rd2 - 0.3)) : 0;
        if (d2 >= 4) { const F2 = p.F2!, e2x = extendPts(p.pts2, 4); let bestQ: V[] | null = null, bestF = 0;
          for (const [ua, ub] of [[0, F2], [Math.min(sd, F2 - 3.5), F2], [0, Math.max(3.5, F2 - sd)]] as [number, number][]) { if (ub - ua < 3) continue; const q = prep("S2", B(ua, ub, 0, d2, p.pts2, e2x, F2)); if (q && (!bestQ || Math.abs(area2(q)) > Math.abs(area2(bestQ)))) { bestQ = q; bestF = ub - ua; } }
          if (bestQ) { put("S2", "row_house_small", bestQ, bestF); rec.corner2 = true; } }
      }
      rec.tags.commercial = spec.comm ? "1" : "0"; rec.sd = +sd.toFixed(1);
      // wing side: opposite the passage if any; else away from a corner end; else seeded
      const cornerS = false, cornerE = false;
      let wside = pw > 0 ? (ps === 0 ? 1 : 0) : cornerS && !cornerE ? 1 : cornerE && !cornerS ? 0 : (r() < 0.5 ? 0 : 1);
      const tc = p.rank <= 2 ? 0.40 + 0.12 * r() : p.rank === 3 ? 0.33 + 0.09 * r() : 0.17 + 0.11 * r();
      const rangeA = (su1 - su0) * sd;
      let wingA = 0, wu0 = 0, wu1 = 0, wd = 0, wingL = 0;
      const wfail = (why: string): void => { rec.wingFail = why; st.wingFails[why] = (st.wingFails[why] ?? 0) + 1; };
      if (type === "inn") {
        const ww = 5.5, maxLen = Math.min(20 - sd, 0.7 * D - sd);
        if (maxLen >= 6) { rec.wingEligible = true;
          for (const [ua, ub] of [[0, ww], [Lp - ww, Lp]] as [number, number][]) { for (let L = Math.min(maxLen, 12 + 8 * r()); L >= 6 && !rec.wing; L -= 1.5) if (testBox(ua, ub, sd, sd + L)) { rec.wing = true; emit("wing", "inn_wing", B(ua, ub, sd, sd + L)); } if (rec.wing) break; }
          if (!rec.wing) wfail("inn-fit"); }
        for (let L = 5; L >= 4; L -= 1) { const d1 = 0.92 * D; if (d1 - L > sd + 7 && testBox(Lp * 0.2, Lp * 0.8, d1 - L, d1)) { emit("barn", "inn_barn", B(Lp * 0.2, Lp * 0.8, d1 - L, d1)); break; } }
        continue;
      }
      const capL = Math.min(20 - sd, 0.66 * D - sd);
      if (spec.wing && sw >= 5.5 && capL >= 3.4) { rec.wingEligible = true;
        const wspec = spec.wing; wd = Math.min(wspec.w[0] + (wspec.w[1] - wspec.w[0]) * r(), sw - 0.2, sw * 0.75);
        if (sw < 7) wd = Math.min(wd, sw - 0.3);
        wd = Math.max(wd, Math.min(3.3, sw - 0.3));
        let L0 = Math.max(wspec.len[0] * 0.6, (tc * p.area - rangeA) / wd); L0 = Math.min(L0, capL);
        if (wd < 3.2) wfail("narrow");
        else {
          for (const side of pw > 0 ? [wside] : [wside, 1 - wside]) {
            wu0 = side === 0 ? su0 : su1 - wd; wu1 = wu0 + wd;
            for (let L = Math.max(L0, Math.min(3.5, capL)); L >= 3.4 && !rec.wing; L -= 1) { if (testBox(wu0, wu1, sd, sd + L)) { rec.wing = true; emit("wing", type + "_wing", B(wu0, wu1, sd, sd + L)); wingA = wd * L; wingL = L; } }
            if (rec.wing) break;
          }
          if (!rec.wing) wfail("fit");
        }
      }
      // outbuilding attached to the rear of the wing (or of the street range when there is no wing), against the side boundary; the tail stays open
      const plotA = p.area;
      if (spec.shed && (rec.built / plotA) < tc + 0.03 && r() < (p.rank <= 2 ? 0.75 : 0.6)) {
        const shd = 3.2 + 1.3 * r();
        const dStart = wingA > 0 ? sd + wingL : sd; const shw = wingA > 0 ? wd : Math.min(sw - 0.2, 3.4 + 1.2 * r()); const sa = wingA > 0 ? wu0 : (wside === 0 ? su0 : su1 - shw);
        if (dStart + shd <= Math.min(20, 0.7 * D) && shw >= 3) { if (testBox(sa, sa + shw, dStart, dStart + shd)) emit("shed", "shed", B(sa, sa + shw, dStart, dStart + shd)); }
      }
    }
  }
  // built frontage, measured: the share of each plot's frontage line(s) lying within 0.8 m of one of its own buildings
  const byPlot = new Map<string, any[]>(); for (const bd of buildings) (byPlot.get(bd.plot) ?? byPlot.set(bd.plot, []).get(bd.plot)!).push(bd);
  for (const rec of plots) {
    const bl = byPlot.get(rec.id) ?? []; let built = 0;
    for (const line of [rec.frontage, rec.frontage2].filter(Boolean) as V[][]) {
      const Lr = plen(line); const k = Math.max(1, Math.ceil(Lr / 0.5));
      for (let j = 0; j < k; j++) { const q = cut(line, (j + 0.5) * Lr / k, (j + 0.5) * Lr / k + 0.001)[0]!; let hit = false; for (const bd of bl) { if (pip(q, bd.rect)) { hit = true; break; } for (let i = 0; i < bd.rect.length && !hit; i++) { const a = bd.rect[i], c = bd.rect[(i + 1) % bd.rect.length]; if (d2seg(q[0], q[1], a[0], a[1], c[0], c[1]) < 0.64) hit = true; } if (hit) break; } if (hit) built += Lr / k; }
    }
    rec.builtFront = built;
  }
  return { plots, buildings, sites, stats: st, grids, R1 };
}

// ---- geometry for iteration 2: offsets of the frontage polyline, corner clips
function unitN(a: V, b: V, sgn: number): V { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return sgn > 0 ? [-dy / L, dx / L] : [dy / L, -dx / L]; }
/** point at arc position u on polyline, offset d along the local inward normal */
function pointAt(pts: V[], u: number, d: number, sgn: number): V {
  let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) { const L = Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]); if (u <= acc + L || i + 2 === pts.length) { const f = L > 0 ? Math.max(0, Math.min(1, (u - acc) / L)) : 0; const n = unitN(pts[i]!, pts[i + 1]!, sgn); return [pts[i]![0] + (pts[i + 1]![0] - pts[i]![0]) * f + n[0] * d, pts[i]![1] + (pts[i + 1]![1] - pts[i]![1]) * f + n[1] * d]; } acc += L; }
  return pts[0]!;
}
/** polyline offset by d inward; mitred at interior vertices (capped) */
function offs(pts: V[], d: number, sgn: number): V[] {
  return pts.map((p, k) => {
    if (k === 0) { const n = unitN(pts[0]!, pts[1]!, sgn); return [p[0] + n[0] * d, p[1] + n[1] * d] as V; }
    if (k === pts.length - 1) { const n = unitN(pts[k - 1]!, pts[k]!, sgn); return [p[0] + n[0] * d, p[1] + n[1] * d] as V; }
    const n1 = unitN(pts[k - 1]!, p, sgn), n2 = unitN(p, pts[k + 1]!, sgn); let mx = n1[0] + n2[0], my = n1[1] + n2[1]; const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
    const k2 = Math.min(2, 1 / Math.max(0.5, mx * n1[0] + my * n1[1])); return [p[0] + mx * d * k2, p[1] + my * d * k2] as V;
  });
}
/** the band between offsets d0 and d1 of the frontage between arc positions ua and ub, as a polygon */
function subOff(pts: V[], ua: number, ub: number, d0: number, d1: number, sgn: number): V[] {
  const L = plen(pts); const sub = ua <= 1e-6 && ub >= L - 1e-6 ? pts : cut(pts, ua, ub);
  return [...offs(sub, d0, sgn), ...offs(sub, d1, sgn).reverse()];
}
interface Clip { vx: number; vy: number; bx: number; by: number; s: number; end: 0 | 1 }
/** half-plane through the corner vertex v along the bisector; the side holding the plot's own edge is kept */
function mkClip(v: V, own: V, other: V, end: 0 | 1): Clip | undefined {
  const u1: V = [own[0] - v[0], own[1] - v[1]], u2: V = [other[0] - v[0], other[1] - v[1]]; const l1 = Math.hypot(...u1), l2 = Math.hypot(...u2); if (l1 < 1e-6 || l2 < 1e-6) return undefined;
  const bx = u1[0] / l1 + u2[0] / l2, by = u1[1] / l1 + u2[1] / l2; if (Math.hypot(bx, by) < 1e-3) return undefined;
  const cr = bx * u1[1] - by * u1[0]; return { vx: v[0], vy: v[1], bx, by, s: cr >= 0 ? 1 : -1, end };
}
function clipHalf(poly: V[], c: Clip): V[] {
  const f = (q: V): number => c.s * (c.bx * (q[1] - c.vy) - c.by * (q[0] - c.vx)); const out: V[] = [];
  for (let i = 0; i < poly.length; i++) { const a = poly[i]!, b = poly[(i + 1) % poly.length]!; const fa = f(a), fb = f(b); if (fa >= 0) out.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
  return out;
}

function mbrShort(rr: V[]): [number, number] {
  let best = Infinity, ba = Infinity;
  for (let i = 0; i < rr.length; i++) { const a = rr[i]!, b = rr[(i + 1) % rr.length]!; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-9) continue; const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity; for (const p of rr) { const s = p[0] * ux + p[1] * uy, t = -p[0] * uy + p[1] * ux; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); } if ((s1 - s0) * (t1 - t0) < ba) { ba = (s1 - s0) * (t1 - t0); best = Math.min(s1 - s0, t1 - t0); } }
  return [best, ba];
}

// ---- iteration 3 helpers
function pArea(r: Poly): number { return Math.abs(area2(r.outer)) - (r.holes ?? []).reduce((a, h) => a + Math.abs(area2(h)), 0); }
function bboxOf(r: V[]): number[] { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of r) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a, b, c, d]; }
/** inward unit normal of the polyline at arc position u (average at an interior vertex) */
function normalAt(pts: V[], u: number, sgn: number): V {
  let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const L = Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]);
    if (u <= acc + L + 1e-9 || i + 2 === pts.length) {
      const n = unitN(pts[i]!, pts[i + 1]!, sgn);
      if (u - acc < 1e-4 && i > 0) { const m = unitN(pts[i - 1]!, pts[i]!, sgn); const x = n[0] + m[0], y = n[1] + m[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }
      if (acc + L - u < 1e-4 && i + 2 < pts.length) { const m = unitN(pts[i + 1]!, pts[i + 2]!, sgn); const x = n[0] + m[0], y = n[1] + m[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }
      return n;
    }
    acc += L;
  }
  return unitN(pts[0]!, pts[1]!, sgn);
}
/** side directions at the plot boundaries of a series (RESEARCH 4 rule 6): local normals, relaxed until neighbours differ by <= 14 degrees */
function boundaryNormals(pts: V[], w: number[], sgn: number): V[] {
  const pos: number[] = [0]; for (const x of w) pos.push(pos[pos.length - 1]! + x);
  const total = plen(pts); const n: V[] = pos.map((u) => normalAt(pts, Math.min(u, total), sgn));
  const ang = (a: V, b: V): number => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1])));
  for (let it = 0; it < 40; it++) {
    let worst = 0; for (let k = 0; k + 1 < n.length; k++) worst = Math.max(worst, ang(n[k]!, n[k + 1]!));
    if (worst <= (8 * Math.PI) / 180) break;
    const m = n.map((v) => [v[0], v[1]] as V);
    for (let k = 0; k < n.length; k++) { const a = n[Math.max(0, k - 1)]!, c = n[Math.min(n.length - 1, k + 1)]!; const x = a[0] + 2 * n[k]![0] + c[0], y = a[1] + 2 * n[k]![1] + c[1], l = Math.hypot(x, y) || 1; m[k] = [x / l, y / l]; }
    for (let k = 0; k < n.length; k++) n[k] = m[k]!;
  }
  return n;
}
/** separating-axis test for two convex polygons, with a margin (overlap must be deeper than margin) */
function satOverlap(A: V[], B: V[], margin: number): boolean {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const a = P[i]!, b = P[(i + 1) % P.length]!; const nx = b[1] - a[1], ny = a[0] - b[0], l = Math.hypot(nx, ny); if (l < 1e-9) continue;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const q of A) { const d = (q[0] * nx + q[1] * ny) / l; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    for (const q of B) { const d = (q[0] * nx + q[1] * ny) / l; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
    if (a1 < b0 + margin || b1 < a0 + margin) return false;
  }
  return true;
}
/** convex polygon clipped to f0 + fx*x + fy*y >= 0 */
function halfClip(poly: V[], f0: number, fx: number, fy: number): V[] {
  const f = (q: V): number => f0 + fx * q[0] + fy * q[1]; const out: V[] = [];
  for (let i = 0; i < poly.length; i++) { const a = poly[i]!, b = poly[(i + 1) % poly.length]!; const fa = f(a), fb = f(b); if (fa >= 0) out.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
  return out;
}
/** distance from p along unit n to the first boundary crossing beyond 0.3 m (the plot's depth there) */
function rayDepth(poly: Poly, p: V, n: V): number {
  let best = 200;
  for (const ring of [poly.outer, ...(poly.holes ?? [])]) for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!; const ex = b[0] - a[0], ey = b[1] - a[1]; const den = n[0] * ey - n[1] * ex; if (Math.abs(den) < 1e-9) continue;
    const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den, u = ((a[0] - p[0]) * n[1] - (a[1] - p[1]) * n[0]) / den;
    if (t > 0.3 && u >= -1e-9 && u <= 1 + 1e-9 && t < best) best = t;
  }
  return best;
}
/** length of the ring of `piece` lying within 0.15 m of a ring of `poly` (sampled every ~0.5 m) */
function sharedLen(piece: V[], poly: Poly): number {
  let tot = 0; const rings = [poly.outer, ...(poly.holes ?? [])];
  for (let i = 0; i < piece.length; i++) {
    const a = piece[i]!, b = piece[(i + 1) % piece.length]!; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const k = Math.max(1, Math.ceil(L / 0.5));
    for (let j = 0; j < k; j++) { const t = (j + 0.5) / k, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; let ok = false; for (const r of rings) { for (let m = 0; m < r.length && !ok; m++) { const c = r[m]!, d = r[(m + 1) % r.length]!; if (d2seg(x, y, c[0], c[1], d[0], d[1]) < 0.0225) ok = true; } if (ok) break; } if (ok) tot += L / k; }
  }
  return tot;
}
function extendPts(pts: V[], t: number): V[] {
  const a = pts[0]!, a1 = pts[1]!, e = pts[pts.length - 1]!, e0 = pts[pts.length - 2]!; const l1 = Math.hypot(a1[0] - a[0], a1[1] - a[1]) || 1, l2 = Math.hypot(e[0] - e0[0], e[1] - e0[1]) || 1;
  return [[a[0] - ((a1[0] - a[0]) / l1) * t, a[1] - ((a1[1] - a[1]) / l1) * t], ...pts, [e[0] + ((e[0] - e0[0]) / l2) * t, e[1] + ((e[1] - e0[1]) / l2) * t]];
}
