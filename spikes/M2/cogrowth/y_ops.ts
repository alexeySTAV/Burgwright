// Spike Y2b (throwaway): take-up operators. Each step, from the previous step's plots/buildings:
// (b) backland access along a plot seam, (c) desire paths where network/straight-line distance is high,
// (d) side streets from plot seams, (e) promotion path -> lane -> street. Thresholds drawn per place (lognormal tails).
import type { Rng } from "@burgwright/core";
import { segmentsCrossProperly, pointInPolygon } from "@burgwright/core/geom";
type P = [number, number];
export type Cls = "market" | "main" | "street" | "lane" | "path";
export type Edge = { id: string; cls: Cls; path: P[]; since: number; bridge: boolean; osm?: string };
export interface PlotL { id: string; edgeId: string; side: number; rank: number; ring: P[]; area: number; frontage: { a: P; b: P; len: number }; depth: number | null }
export interface BldL { id: string; plotId: string; role: string; ring: P[] }
export interface OpCtx { town: string; year: number; edges: Edge[]; plots: PlotL[]; buildings: BldL[]; reserved: any[]; landmarks: any[]; market: Polygonish; rng: (id: string) => Rng }
type Polygonish = { outer: P[] };

// ---- parameters. V1 = first render; V2 = after the one tuning round (frozen). Per place the draw is lognormal(median, sg).
export const PV = {
  "1": { pitchSide: [150, 0.5], backDepth: [30, 0.12], pBack: [0.22, 0.5], nDesire: [26, 0.6], detour: [2.2, 0.25], desireD: [80, 0.45], sepMin: 6, lineSd: 0.7, closeLen: [70, 0.5], promFront: [260, 0.5], pGap: 0.45 },
  "2": { pitchSide: [48, 0.6], backDepth: [24, 0.12], pBack: [0.65, 0.4], nDesire: [160, 0.6], detour: [1.35, 0.15], desireD: [90, 0.5], sepMin: 6, lineSd: 1.1, closeLen: [60, 0.5], promFront: [200, 0.5], pGap: 0.85 },
} as const;
export type Params = { [K in keyof (typeof PV)["1"]]: (typeof PV)["1"][K] extends readonly number[] ? [number, number] : number };
export const pvName = process.env.Y_PV ?? "2";
export const PARAMS = PV[pvName as "1" | "2"] as unknown as Params;

const dd = (r: P[]): P[] => r.filter((p, i) => i === 0 || p[0] !== r[i - 1]![0] || p[1] !== r[i - 1]![1]);
const r1 = (v: number) => Math.round(v * 10) / 10;
const q1 = (p: P): P => [r1(p[0]), r1(p[1])];
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const logn = (rng: Rng, [m, sg]: readonly [number, number] | number[], lo = 0, hi = 1e9) => clamp(m! * Math.exp(sg! * rng.normal(0, 1)), lo, hi);
const HW: Record<Cls, number> = { market: 3, main: 4.25, street: 3.25, lane: 1.75, path: 1 };
function pathLen(pl: P[]) { let t = 0; for (let k = 1; k < pl.length; k++) t += Math.hypot(pl[k]![0] - pl[k - 1]![0], pl[k]![1] - pl[k - 1]![1]); return t; }
function nearestOn(path: P[], p: P) {
  let best = { d: 1e18, i: 0, pt: path[0]!, s: 0 }; let s0 = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i]!, b = path[i + 1]!, dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, L = Math.sqrt(L2);
    const t = L2 ? clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2, 0, 1) : 0, pt: P = [a[0] + t * dx, a[1] + t * dy], d = Math.hypot(pt[0] - p[0], pt[1] - p[1]);
    if (d < best.d) best = { d, i, pt, s: s0 + t * L }; s0 += L;
  }
  return best;
}
function distRing(r: P[], p: P) { return nearestOn([...r, r[0]!], p).d; }
const bb = (pts: P[], m = 0) => [Math.min(...pts.map((p) => p[0])) - m, Math.min(...pts.map((p) => p[1])) - m, Math.max(...pts.map((p) => p[0])) + m, Math.max(...pts.map((p) => p[1])) + m];

// ---- grid hash
class Grid<T> {
  cells = new Map<string, T[]>(); c: number; constructor(c = 40) { this.c = c; }
  add(o: T, b: number[]) { for (let x = Math.floor(b[0]! / this.c); x <= Math.floor(b[2]! / this.c); x++) for (let y = Math.floor(b[1]! / this.c); y <= Math.floor(b[3]! / this.c); y++) { const k = `${x},${y}`; (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(o); } }
  near(b: number[]): T[] { const s = new Set<T>(); for (let x = Math.floor(b[0]! / this.c); x <= Math.floor(b[2]! / this.c); x++) for (let y = Math.floor(b[1]! / this.c); y <= Math.floor(b[3]! / this.c); y++) for (const o of this.cells.get(`${x},${y}`) ?? []) s.add(o); return [...s]; }
}
type Seg = { a: P; b: P; e: Edge };
const key = (p: P) => `${p[0]},${p[1]}`;

class Net {
  segs = new Grid<Seg>(); adj = new Map<string, { k: string; L: number }[]>(); nodeP = new Map<string, P>();
  live: Edge[]; constructor(live: Edge[]) { this.live = live; this.rebuild(); }
  rebuild() {
    this.segs = new Grid<Seg>(); this.adj = new Map(); this.nodeP = new Map();
    for (const e of this.live) {
      for (let k = 0; k + 1 < e.path.length; k++) this.segs.add({ a: e.path[k]!, b: e.path[k + 1]!, e }, bb([e.path[k]!, e.path[k + 1]!]));
      const a = e.path[0]!, b = e.path[e.path.length - 1]!, L = pathLen(e.path); this.nodeP.set(key(a), a); this.nodeP.set(key(b), b);
      for (const [x, y] of [[key(a), key(b)], [key(b), key(a)]] as const) (this.adj.get(x) ?? this.adj.set(x, []).get(x)!).push({ k: y, L });
    }
  }
  /** nearest live edge point within maxD (all edges, bridges excluded unless asked). */
  snap(p: P, maxD: number, skipBridge = true) {
    let best: { e: Edge; d: number; i: number; pt: P; s: number } | null = null;
    for (const sg of this.segs.near([p[0] - maxD, p[1] - maxD, p[0] + maxD, p[1] + maxD])) {
      if (skipBridge && sg.e.bridge) continue;
      const n = nearestOn([sg.a, sg.b], p); if (n.d <= maxD && (!best || n.d < best.d - 1e-9 || (Math.abs(n.d - best.d) < 1e-9 && sg.e.id < best.e.id))) best = { e: sg.e, d: n.d, i: -1, pt: n.pt, s: 0 };
    }
    if (best) { const n = nearestOn(best.e.path, best.pt); best.i = n.i; best.s = n.s; }
    return best;
  }
  minDist(p: P, r: number, skip?: (e: Edge) => boolean) { let m = 1e9; for (const sg of this.segs.near([p[0] - r, p[1] - r, p[0] + r, p[1] + r])) { if (skip?.(sg.e)) continue; m = Math.min(m, nearestOn([sg.a, sg.b], p).d); } return m; }
  crosses(a: P, b: P) { for (const sg of this.segs.near(bb([a, b], 1))) if (segmentsCrossProperly(a, b, sg.a, sg.b)) return sg; return null; }
  /** network distance between two edge snaps, with cutoff (returns Infinity beyond). */
  netDist(A: { e: Edge; s: number }, B: { e: Edge; s: number }, cutoff: number) {
    if (A.e === B.e) return Math.abs(A.s - B.s);
    const LA = pathLen(A.e.path), LB = pathLen(B.e.path), D = new Map<string, number>(), done = new Set<string>();
    const heap: [number, string][] = []; const push = (d: number, k: string) => { if (d < (D.get(k) ?? 1e18)) { D.set(k, d); heap.push([d, k]); heap.sort((x, y) => y[0] - x[0] || (x[1] < y[1] ? 1 : -1)); } };
    push(A.s, key(A.e.path[0]!)); push(LA - A.s, key(A.e.path[A.e.path.length - 1]!));
    const tb = [[key(B.e.path[0]!), B.s], [key(B.e.path[B.e.path.length - 1]!), LB - B.s]] as const; let best = 1e18;
    while (heap.length) { const [d, k] = heap.pop()!; if (done.has(k)) continue; done.add(k); if (d > Math.min(cutoff, best)) break; for (const [tk, ex] of tb) if (tk === k) best = Math.min(best, d + ex);
      for (const n of this.adj.get(k) ?? []) push(d + n.L, n.k); }
    return best < cutoff ? best : Infinity;
  }
}

function segX(a: P, b: P, c: P, d: P): P { const r: P = [b[0] - a[0], b[1] - a[1]], t: P = [d[0] - c[0], d[1] - c[1]], den = r[0] * t[1] - r[1] * t[0]; if (!den) return a; const u = ((c[0] - a[0]) * t[1] - (c[1] - a[1]) * t[0]) / den; return [a[0] + r[0] * u, a[1] + r[1] * u]; }
/** Line with noise: irregular vertex spacing, correlated lateral offsets with heavy-tail kicks. */
function noisyLine(rng: Rng, a: P, b: P, sd: number): P[] {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 7) return [a, b];
  const t: P = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: P = [-t[1], t[0]], out: P[] = [a]; let s = 0, off = 0;
  for (;;) { s += clamp(7 * Math.exp(0.55 * rng.normal(0, 1)), 3, 22); if (s >= L - 3) break; off = clamp(0.5 * off + sd * (rng.chance(0.18) ? 2.6 : 1) * rng.normal(0, 1), -6, 6); out.push(q1([a[0] + t[0] * s + n[0] * off, a[1] + t[1] * s + n[1] * off])); }
  out.push(b); return out;
}

export function runOps(c: OpCtx) {
  const { year } = c, live = c.edges.filter((e) => e.since <= year), net = new Net(live);
  const pr = c.rng("params"), pp = PARAMS;
  const place = { pitchSide: logn(pr, pp.pitchSide, 40, 700), backDepth: logn(pr, pp.backDepth, 18, 60), pBack: logn(pr, pp.pBack, 0.04, 0.9), nDesire: Math.round(logn(pr, pp.nDesire, 3, 400)), detour: logn(pr, pp.detour, 1.3, 6), desireD: logn(pr, pp.desireD, 35, 220), closeLen: logn(pr, pp.closeLen, 30, 260), promFront: logn(pr, pp.promFront, 60, 900) };
  const log: Record<string, number> = { b: 0, bReuse: 0, c: 0, cTry: 0, d: 0, dLink: 0, dClose: 0, dTry: 0, pathToLane: 0, laneToStreet: 0, addedM: 0 };
  const add: Edge[] = []; let nid = 0, nsplit = 0;
  // prev-state spatial indexes
  const plotG = new Grid<PlotL>(40); for (const p of c.plots) plotG.add(p, bb(p.ring));
  const bldG = new Grid<BldL>(40); for (const b of c.buildings) bldG.add(b, bb(b.ring));
  const hasFront = new Set(c.buildings.filter((b) => b.role === "front").map((b) => b.plotId));
  const plotAt = (p: P) => plotG.near([p[0], p[1], p[0], p[1]]).filter((q) => pointInPolygon(p, { outer: q.ring })).sort((a, b) => (a.id < b.id ? -1 : 1))[0] ?? null;
  const nearBld = (p: P, r: number) => bldG.near([p[0] - r, p[1] - r, p[0] + r, p[1] + r]).some((b) => pointInPolygon(p, { outer: b.ring }) || distRing(b.ring, p) < r);
  const blocked = (p: P) => { // reserved land, landmarks, market place
    if (pointInPolygon(p, c.market)) return true;
    for (const r of c.reserved) { if (r.kind === "market") continue; if (r.poly ? (pointInPolygon(p, r.poly) || distRing(r.poly.outer, p) < 3) : nearestOn(r.line, p).d < (r.width ?? 2) / 2 + 3) return true; }
    for (const l of c.landmarks) if (pointInPolygon(p, { outer: l.footprint }) || distRing(l.footprint, p) < 5) return true;
    return false;
  };
  const sampleOf = (pl: P[]) => { const out: { p: P; sFromStart: number; sFromEnd: number }[] = []; const L = pathLen(pl); let s = 0; for (let k = 0; k + 1 < pl.length; k++) { const a = pl[k]!, b = pl[k + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let u = 0; u < l; u += 2.5) { out.push({ p: [a[0] + ((b[0] - a[0]) * u) / l, a[1] + ((b[1] - a[1]) * u) / l], sFromStart: s + u, sFromEnd: L - s - u }); } s += l; } out.push({ p: pl[pl.length - 1]!, sFromStart: L, sFromEnd: 0 }); return out; };
  /** hard validity of a candidate polyline: no crossings, nothing in obstacles, separation from other edges away from its ends. */
  let why = ''; const R = (w: string) => { why = w; log[w] = (log[w] ?? 0) + 1; return false; };
  const valid = (pl: P[], withBld: boolean) => {
    if (pl.length < 2 || pathLen(pl) < 8) return R('vShort');
    for (let k = 0; k + 1 < pl.length; k++) { if (pl[k]![0] === pl[k + 1]![0] && pl[k]![1] === pl[k + 1]![1]) return R('vDup'); if (net.crosses(pl[k]!, pl[k + 1]!)) return R('vCross'); for (let j = k + 2; j + 1 < pl.length; j++) if (segmentsCrossProperly(pl[k]!, pl[k + 1]!, pl[j]!, pl[j + 1]!)) return R('vSelf'); }
    for (const s of sampleOf(pl)) {
      if (blocked(s.p)) return R('vBlocked');
      if (Math.abs(s.p[0]) > 680 || Math.abs(s.p[1]) > 680) return R('vWin');
      if (s.sFromStart > 9 && s.sFromEnd > 9 && net.minDist(s.p, pp.sepMin + 2) < pp.sepMin) return R('vSep');
      if (withBld && s.sFromStart > 10 && s.sFromEnd > 10 && nearBld(s.p, 0.3)) return R('vBld');
    }
    return true;
  };
  /** insert the polyline's start/end as junction nodes on existing edges (splitting them), then add it. */
  const splitAt = (e0: Edge, pt: P): P => {
    const e = net.snap(pt, 3, true)?.e ?? e0; // the edge may already have been split by an earlier commit
    const n = nearestOn(e.path, pt); const a = e.path[0]!, b = e.path[e.path.length - 1]!;
    if (Math.hypot(n.pt[0] - a[0], n.pt[1] - a[1]) < 1.5) return a; if (Math.hypot(n.pt[0] - b[0], n.pt[1] - b[1]) < 1.5) return b;
    const v = q1(n.pt); const p1 = dd([...e.path.slice(0, n.i + 1), v]), p2 = dd([v, ...e.path.slice(n.i + 1)]);
    const ne: Edge = { ...e, id: `${e.id}~${year}.${nsplit++}`, path: p2 }; e.path = p1; c.edges.push(ne); live.push(ne); return v;
  };
  const commit = (op: string, cls: Cls, pl: P[], startOn: Edge | null, endOn: Edge | null) => {
    const pts = dd([...pl]); if (pts.length < 2) return;
    if (startOn) pts[0] = splitAt(startOn, pts[0]!); if (endOn) pts[pts.length - 1] = splitAt(endOn, pts[pts.length - 1]!); const pd = dd(pts); pts.length = 0; pts.push(...pd); if (pts.length < 2) return;
    const e: Edge = { id: `g${year}${op}${nid++}`, cls, path: pts, since: year, bridge: false }; c.edges.push(e); live.push(e); add.push(e); log.addedM += pathLen(pts); net.rebuild();
  };
  const frontCorner = (p: PlotL, which: 0 | 1) => (which === 0 ? p.frontage.a : p.frontage.b);
  const ringNeighbour = (p: PlotL, v: P): P | null => { const i = p.ring.findIndex((q) => q[0] === v[0] && q[1] === v[1]); if (i < 0) return null; const o: P[] = [p.ring[(i + 1) % p.ring.length]!, p.ring[(i + p.ring.length - 1) % p.ring.length]!]; const f = p.frontage.a === v ? p.frontage.b : p.frontage.a; return o.find((q) => !(q[0] === f[0] && q[1] === f[1]) && !(q[0] === v[0] && q[1] === v[1])) ?? null; };
  const lanePath = (e: Edge) => e.cls === "path" || e.cls === "lane";
  const streetNear = (p: P) => net.snap(p, hwSnap, true);
  const hwSnap = 9;

  // ---- (a) armature edges that come live this step may cross earlier grown edges: make each crossing a junction (same vertex in both)
  for (let guard = 0; guard < 80; guard++) {
    let hit: { g: Edge; n: Edge; i: number; j: number; x: P } | null = null;
    for (const n of live) { if (n.since !== year || n.id.startsWith("g") || n.bridge) continue;
      for (let j = 0; j + 1 < n.path.length && !hit; j++) for (const sg of net.segs.near(bb([n.path[j]!, n.path[j + 1]!], 1))) { if (!sg.e.id.startsWith("g") || sg.e.since >= year) continue; if (segmentsCrossProperly(n.path[j]!, n.path[j + 1]!, sg.a, sg.b)) { const i = sg.e.path.findIndex((q, k) => k + 1 < sg.e.path.length && q === sg.a); hit = { g: sg.e, n, i, j, x: q1(segX(n.path[j]!, n.path[j + 1]!, sg.a, sg.b)) }; break; } } if (hit) break; }
    if (!hit) break;
    const { g, n, i, j, x } = hit; for (const [e, k] of [[g, i], [n, j]] as const) { const ne: Edge = { ...e, id: `${e.id}~${year}.${nsplit++}`, path: dd([x, ...e.path.slice(k + 1)]) }; e.path = dd([...e.path.slice(0, k + 1), x]); c.edges.push(ne); live.push(ne); }
    net.rebuild(); log.xJunction = (log.xJunction ?? 0) + 1;
  }

  // ---- (b) backland access: deep plots with a rear building cut a passage along a plot seam to the street
  const withRear = new Set(c.buildings.filter((b) => b.role !== "front").map((b) => b.plotId));
  for (const p of [...c.plots].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (!withRear.has(p.id) || (p.depth ?? 0) < place.backDepth) continue;
    const rng = c.rng(`b:${p.id}`), e0 = live.find((e) => e.id === p.edgeId); if (e0 && e0.cls === "market") continue;
    // reusing an existing path costs half: if a path/lane runs behind the plot, acceptance doubles
    const mid = p.ring.reduce((s, q) => [s[0] + q[0] / p.ring.length, s[1] + q[1] / p.ring.length] as P, [0, 0] as P);
    const nr = net.snap(mid, 14, true); const reuse = !!nr && lanePath(nr.e) && nr.d > 3;
    if (!rng.chance(place.pBack * (reuse ? 2 : 1))) continue;
    const which: 0 | 1 = rng.chance(0.5) ? 0 : 1; const F = frontCorner(p, which), R = ringNeighbour(p, F); if (!R) continue;
    const sn = net.snap(F, 8, true); if (!sn) continue;
    const dm = Math.hypot(R[0] - F[0], R[1] - F[1]); const frac = rng.float(0.7, 0.95), end: P = q1([F[0] + (R[0] - F[0]) * frac, F[1] + (R[1] - F[1]) * frac]);
    const pl: P[] = [q1(sn.pt), ...noisyLine(rng, q1(F), end, place.backDepth > 0 ? pp.lineSd : 0.7).slice(0)]; if (dm < 12) continue;
    let endOn: Edge | null = null;
    if (reuse && nr && nr.d < 14) { const tgt = q1(nr.pt); const test = [...pl.slice(0, -1), end, tgt]; if (valid(test, false)) { commit("b", "path", test, sn.e, nr.e); log.b++; log.bReuse++; continue; } }
    if (valid(pl, false)) { commit("b", "path", pl, sn.e, endOn); log.b++; }
  }

  // ---- (c) desire paths between built points where network distance / straight distance is high
  { const built = c.plots.filter((p) => hasFront.has(p.id)).sort((a, b) => (a.id < b.id ? -1 : 1)); const mids = new Grid<PlotL>(60);
    for (const p of built) mids.add(p, [p.frontage.a[0], p.frontage.a[1], p.frontage.a[0], p.frontage.a[1]]);
    for (let i = 0; i < place.nDesire * 6 && log.c < place.nDesire && built.length > 4; i++) {
      const rng = c.rng(`c:${i}`); log.cTry++;
      const A = built[rng.int(0, built.length - 1)]!; const d = logn(rng, [place.desireD, 0.5], 25, 420), ang = rng.float(0, 2 * Math.PI);
      const tp: P = [A.frontage.a[0] + Math.cos(ang) * d, A.frontage.a[1] + Math.sin(ang) * d];
      log.cA = (log.cA ?? 0) + 1; const cand = mids.near([tp[0] - 25, tp[1] - 25, tp[0] + 25, tp[1] + 25]).filter((q) => q !== A); if (!cand.length) continue;
      const B = cand[rng.int(0, cand.length - 1)]!;
      const pa = q1(A.frontage.a), pb = q1(B.frontage.a), eu = Math.hypot(pa[0] - pb[0], pa[1] - pb[1]); if (eu < 25) continue; log.cB = (log.cB ?? 0) + 1;
      const sa = net.snap(pa, 9), sb = net.snap(pb, 9); if (!sa || !sb) continue;
      const nd = net.netDist(sa, sb, eu * place.detour); log.cC = (log.cC ?? 0) + 1; if (nd !== Infinity) continue; log.cD = (log.cD ?? 0) + 1; // network distance within threshold: no desire
      const A0 = q1(sa.pt), B0 = q1(sb.pt); let ok: P[] | null = null, xHalves: P[][] | null = null, xEdge: Edge | null = null;
      for (let t = 0; t < 4 && !ok; t++) {
        let pl: P[];
        if (t === 0) pl = noisyLine(rng, A0, B0, pp.lineSd); else { const n: P = [-(B0[1] - A0[1]) / eu, (B0[0] - A0[0]) / eu], o = (t % 2 ? 1 : -1) * rng.float(0.1, 0.3) * eu, m: P = q1([(A0[0] + B0[0]) / 2 + n[0] * o, (A0[1] + B0[1]) / 2 + n[1] * o]); pl = [...noisyLine(rng, A0, m, pp.lineSd).slice(0, -1), ...noisyLine(rng, m, B0, pp.lineSd)]; }
        if (valid(pl, true)) ok = pl; else if (pvName === "2" && t === 0) { // through-crossing: one crossed street becomes a junction
          let X: { e: Edge; pt: P; k: number } | null = null, n = 0;
          for (let k = 0; k + 1 < pl.length; k++) { const sg = net.crosses(pl[k]!, pl[k + 1]!); if (sg) { n++; if (!sg.e.bridge) { const nn = nearestOn(sg.e.path, [(pl[k]![0] + pl[k + 1]![0]) / 2, (pl[k]![1] + pl[k + 1]![1]) / 2]); void nn; X = { e: sg.e, pt: segX(pl[k]!, pl[k + 1]!, sg.a, sg.b), k }; } } }
          if (n === 1 && X) { const xp = q1(nearestOn(X.e.path, X.pt).pt); const h1: P[] = [...pl.slice(0, X.k + 1), xp], h2: P[] = [xp, ...pl.slice(X.k + 1)]; xHalves = [h1, h2]; xEdge = X.e; }
        } else log.cInvalid = (log.cInvalid ?? 0) + 1;
      }
      if (ok) { commit("c", "path", ok, sa.e, sb.e); log.c++; }
      else if (xHalves && xEdge && valid(xHalves[0]!, true) && valid(xHalves[1]!, true)) { const xe = xEdge; commit("c", "path", xHalves[0]!, sa.e, xe); const sb2 = net.snap(xHalves[1]![xHalves[1]!.length - 1]!, 3) ?? sb; commit("c", "path", xHalves[1]!, xe, sb2.e); log.c++; log.cThrough = (log.cThrough ?? 0) + 1; }
    } }

  // ---- (d) side streets from plot seams, ending on a street or in a close
  for (const e of [...live].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (e.since >= year && e.id.startsWith("g")) continue; if (e.bridge || e.cls === "market" || e.cls === "path") continue;
    const Lt = pathLen(e.path); if (Lt < 45) continue;
    for (const side of [1, -1] as const) {
      const rng = c.rng(`d:${e.id}:${side}`); let s = rng.float(0.2, 1) * logn(rng, [place.pitchSide, 0.6], 30, 800);
      while (s < Lt - 20) {
        const nx = s + logn(rng, [place.pitchSide, 0.6], 30, 800);
        // frame at s
        let acc = 0, fp: P = e.path[0]!, tx = 1, ty = 0; for (let k = 0; k + 1 < e.path.length; k++) { const a = e.path[k]!, b = e.path[k + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= acc + l) { const f = (s - acc) / l; fp = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; tx = (b[0] - a[0]) / l; ty = (b[1] - a[1]) / l; break; } acc += l; }
        s = nx; log.dTry++;
        const nrm: P = [-ty * side, tx * side], q: P = [fp[0] + nrm[0] * (HW[e.cls] + 3), fp[1] + nrm[1] * (HW[e.cls] + 3)];
        const pl0 = plotAt(q); if (!pl0) log.dNoPlot = (log.dNoPlot ?? 0) + 1;
        const gap = 0; if (pl0 && hasFront.has(pl0.id) && !rng.chance(pp.pGap)) { log.dNoGap = (log.dNoGap ?? 0) + 1; continue; } void gap; 
        const corner: P = !pl0 ? fp : Math.hypot(pl0.frontage.a[0] - fp[0], pl0.frontage.a[1] - fp[1]) < Math.hypot(pl0.frontage.b[0] - fp[0], pl0.frontage.b[1] - fp[1]) ? pl0.frontage.a : pl0.frontage.b;
        const sn = net.snap(corner, 9); if (!sn || sn.e.bridge) continue;
        let dir = Math.atan2(nrm[1], nrm[0]) + rng.normal(0, 0.12); const maxLen = logn(rng, [place.closeLen * 1.3, 0.55], 35, 280);
        const pts: P[] = [q1(sn.pt)]; let cur: P = q1(sn.pt), len = 0, end: "close" | "link" | "drop" = "close", target: Edge | null = null;
        while (len < maxLen) {
          const step = clamp(5 * Math.exp(0.5 * rng.normal(0, 1)), 3, 14); dir += rng.normal(0, 0.09) * (rng.chance(0.15) ? 3 : 1);
          const nxp = q1([cur[0] + Math.cos(dir) * step, cur[1] + Math.sin(dir) * step]);
          const cr = net.crosses(cur, nxp);
          if (len > 6 && cr) { // meet the street we hit
            const tgt = net.snap(q1(nxp), 40, true); const sg = cr; const nn = nearestOn(sg.e.path, cur); void tgt; pts.push(q1(nn.pt)); target = sg.e; end = "link"; break; }
          if (blocked(nxp) || Math.abs(nxp[0]) > 680 || Math.abs(nxp[1]) > 680) { end = len > 28 ? "close" : "drop"; break; }
          if (len > 20) { const nb = net.snap(nxp, 7.5, true); if (nb && nb.e !== sn.e || (nb && len > 40)) { const tp = q1(nb.pt); pts.push(tp); target = nb.e; end = "link"; break; } }
          pts.push(nxp); cur = nxp; len += step;
        }
        if (end === "drop" || pathLen(pts) < 28) { log.dShort = (log.dShort ?? 0) + 1; continue; }
        if (valid(pts, false)) { commit("d", "lane", pts, sn.e, target); log.d++; if (end === "link") log.dLink++; else log.dClose++; }
      }
    }
  }

  // ---- (e) promotion: path with fronting plots both sides -> lane; lane with enough frontage -> street
  const promote: { id: string; to: Cls }[] = [];
  for (const e of [...live].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (e.bridge || e.since >= year || (e.cls !== "path" && e.cls !== "lane")) continue;
    const rng = c.rng(`e:${e.id}`); let fronted = 0, tot = 0, frontage = 0; const L = pathLen(e.path);
    for (const s of sampleOf(e.path)) { const nn = nearestOn(e.path, s.p); void nn; }
    // sample both sides every 5 m of arc
    let acc = 0; for (let k = 0; k + 1 < e.path.length; k++) { const a = e.path[k]!, b = e.path[k + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let u = 2.5; u < l; u += 5) { const t: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; const m: P = [a[0] + t[0] * u, a[1] + t[1] * u]; for (const sd of [1, -1]) { tot += 5; const pl = plotAt([m[0] - t[1] * sd * (HW[e.cls] + 2.5), m[1] + t[0] * sd * (HW[e.cls] + 2.5)]); if (pl && hasFront.has(pl.id)) { fronted += 5; frontage += 5; } } } acc += l; }
    const both = tot ? fronted / tot : 0; void L; void acc;
    if (e.cls === "path" && both >= rng.float(0.45, 0.8)) { promote.push({ id: e.id, to: "lane" }); log.pathToLane++; }
    else if (e.cls === "lane" && frontage >= place.promFront * rng.float(0.6, 1.4) && both >= 0.6) { promote.push({ id: e.id, to: "street" }); log.laneToStreet++; }
  }
  for (const pm of promote) { const e = c.edges.find((x) => x.id === pm.id)!; e.cls = pm.to; }
  return { place, log };
}
