// Spike Y1 + Y2a (throwaway): co-growth harness on real armatures. Era loop: dated edges -> burgage() (building placement) + spike-side
// block-face partition (plots tile without overlap, seams, rear lines) -> state -> operator slots (empty in Y1).
// Usage: node y_grow.ts <outTag> town...   (writes scratch/y1/<town>-<year>.json and out/Y1/numbers-<tag>.json)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { streamFor } from "@burgwright/core";
import type { Rng } from "@burgwright/core";
import { buildPlot } from "./y_build.ts";
import { runOps, PARAMS, pvName } from "./y_ops.ts";
import { bufferPolyline, shrink } from "../../../packages/layers/src/geom2/buffer.ts";
import { difference, intersection, intersectionArea } from "../../../packages/layers/src/geom2/boolean.ts";
import { BURGAGE_WIDTH_M, BURGAGE_STRIP } from "../../../packages/layers/src/tuning.ts";
import { isSimplePolygon, polygonArea, segmentsCrossProperly, pointInPolygon } from "@burgwright/core/geom";
import type { Polygon } from "@burgwright/core/geom";

const ROOT = new URL("../../../", import.meta.url).pathname;
const HERE = `${ROOT}spikes/M2/cogrowth/`;
const SCRTAG = process.env.Y_SCR ?? "y2b";
const SCR = `${ROOT}scratch/${SCRTAG}/`; mkdirSync(SCR, { recursive: true });
const YEARS = [1250, 1600, 1850, 1930];
type P = [number, number];
type Edge = { id: string; cls: "market" | "main" | "street" | "lane" | "path"; path: P[]; since: number; bridge: boolean; osm?: string };
const r1 = (v: number) => Math.round(v * 10) / 10;
const q1 = (p: P): P => [r1(p[0]), r1(p[1])];
const bboxOf = (r: P[]) => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))] as const;

// ---- grid hash over polygons by bbox
class Hash<T extends { bb: readonly number[] }> {
  cells = new Map<string, T[]>(); c: number; constructor(c = 80) { this.c = c; }
  add(o: T) { const b = o.bb; for (let x = Math.floor(b[0] / this.c); x <= Math.floor(b[2] / this.c); x++) for (let y = Math.floor(b[1] / this.c); y <= Math.floor(b[3] / this.c); y++) { const k = `${x},${y}`; (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(o); } }
  near(b: readonly number[]): T[] { const s = new Set<T>(); for (let x = Math.floor(b[0] / this.c); x <= Math.floor(b[2] / this.c); x++) for (let y = Math.floor(b[1] / this.c); y <= Math.floor(b[3] / this.c); y++) for (const o of this.cells.get(`${x},${y}`) ?? []) if (!(o.bb[0]! > b[2]! || b[0]! > o.bb[2]! || o.bb[1]! > b[3]! || b[1]! > o.bb[3]!)) s.add(o); return [...s]; }
}
type Obs = { poly: Polygon; bb: readonly number[]; id: string };
const mkObs = (poly: Polygon, id: string): Obs => ({ poly, bb: bboxOf(poly.outer as P[]), id });

// ---- geometry helpers
function arc(pl: P[]) { const seg: { a: P; b: P; L: number; s0: number }[] = []; let t = 0; for (let k = 1; k < pl.length; k++) { const L = Math.hypot(pl[k]![0] - pl[k-1]![0], pl[k]![1] - pl[k-1]![1]); if (L > 0.01) { seg.push({ a: pl[k-1]!, b: pl[k]!, L, s0: t }); t += L; } } return { seg, tot: t }; }
function frameAt(A: ReturnType<typeof arc>, s: number): { p: P; n: P } {
  let g = A.seg[A.seg.length - 1]!; for (const q of A.seg) if (s <= q.s0 + q.L) { g = q; break; }
  const f = Math.max(0, Math.min(1, (s - g.s0) / g.L)); let tx = (g.b[0] - g.a[0]) / g.L, ty = (g.b[1] - g.a[1]) / g.L;
  if (f < 1e-6 || f > 1 - 1e-6) { // vertex: average the two tangents so neighbouring plots share the frame
    const i = A.seg.indexOf(g), o = f < 0.5 ? A.seg[i-1] : A.seg[i+1];
    if (o) { const ox = (o.b[0] - o.a[0]) / o.L, oy = (o.b[1] - o.a[1]) / o.L; tx += ox; ty += oy; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; }
  }
  return { p: [g.a[0] + (g.b[0] - g.a[0]) * f, g.a[1] + (g.b[1] - g.a[1]) * f], n: [-ty, tx] };
}
function distPl(pl: P[], p: P): number { let m = 1e9; for (let i = 0; i < pl.length - 1; i++) { const a = pl[i]!, b = pl[i+1]!, dx = b[0]-a[0], dy = b[1]-a[1], L = dx*dx+dy*dy; const t = L ? Math.max(0, Math.min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L)) : 0; m = Math.min(m, Math.hypot(a[0]+t*dx-p[0], a[1]+t*dy-p[1])); } return m; }
function overlapLen(a: P, b: P, c: P, d: P, tol: number): number {
  const L = Math.hypot(b[0]-a[0], b[1]-a[1]); if (L < 1e-6) return 0; const ux = (b[0]-a[0])/L, uy = (b[1]-a[1])/L;
  const dist = (p: P) => Math.abs((p[0]-a[0])*uy - (p[1]-a[1])*ux); if (dist(c) > tol || dist(d) > tol) return 0;
  const t1 = (c[0]-a[0])*ux+(c[1]-a[1])*uy, t2 = (d[0]-a[0])*ux+(d[1]-a[1])*uy; return Math.max(0, Math.min(L, Math.max(t1, t2)) - Math.max(0, Math.min(t1, t2)));
}
const lognorm = (rng: Rng, med: number, sg: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, med * Math.exp(sg * rng.normal(0, 1))));
const dedupe = (r: P[]): P[] => r.filter((p, i) => { const q = r[(i + 1) % r.length]!; return !(p[0] === q[0] && p[1] === q[1]); });
const ccw = (r: P[]): P[] => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i]!, q = r[(i+1)%r.length]!; a += p[0]*q[1]-q[0]*p[1]; } return a < 0 ? [...r].reverse() : r; };

// ---- state
interface Plot { id: string; edgeId: string; side: number; rank: number; ring: P[]; area: number; frontage: { a: P; b: P; len: number }; rear: { a: P; b: P; len: number; dist: number } | null; depth: number | null; neighbours: { id: string; len: number }[]; rearNeighbours: string[] }
interface Building { id: string; plotId: string; role: string; ring: P[] }
interface State { year: number; edges: Edge[]; plots: Plot[]; buildings: Building[]; opProbe: Record<string, number> }

// ---- operator slots (empty in Y1). Fixed order; each gets a stream keyed by (town, year, op, stable id), never by draw order.
type OpCtx = { town: string; year: number; state: State; rng: (stableId: string) => Rng };
type _Operator = { name: string; run(c: OpCtx): Omit<Edge, "since">[] };
const _OPS: _Operator[] = ["backland-access", "desire-path", "side-street", "promotion"].map((name) => ({ name, run: () => [] }));

const hwOf = (e: Edge) => (e.cls === "market" ? 0.6 : BURGAGE_WIDTH_M[e.cls as "main"] / 2);
type Run = { edgeId: string; rank: number; side: 1 | -1; s0: number; s1: number };
/** Graph-distance ranks from the market edges, length-weighted quartiles (own spike rule after §6.5.9). */
function rankEdges(edges: Edge[]): Map<string, number> {
  const key = (p: P) => `${p[0]},${p[1]}`, D = new Map<string, number>(), adj = new Map<string, { k: string; L: number }[]>();
  const len = (e: Edge) => arc(e.path).tot;
  for (const e of edges) { const a = key(e.path[0]!), b = key(e.path[e.path.length - 1]!), L = len(e); for (const [x, y] of [[a, b], [b, a]] as const) (adj.get(x) ?? adj.set(x, []).get(x)!).push({ k: y, L }); }
  const q: string[] = []; for (const e of edges) if (e.cls === "market") for (const p of [e.path[0]!, e.path[e.path.length - 1]!]) { D.set(key(p), 0); q.push(key(p)); }
  while (q.length) { q.sort((x, y) => D.get(x)! - D.get(y)! || (x < y ? -1 : 1)); const k = q.shift()!; for (const n of adj.get(k) ?? []) { const d = D.get(k)! + n.L; if (d < (D.get(n.k) ?? 1e18)) { D.set(n.k, d); q.push(n.k); } } }
  const ed = edges.filter((e) => e.cls !== "market").map((e) => ({ e, d: ((D.get(key(e.path[0]!)) ?? 3000) + (D.get(key(e.path[e.path.length - 1]!)) ?? 3000)) / 2, L: len(e) })).sort((x, y) => x.d - y.d || (x.e.id < y.e.id ? -1 : 1));
  const tot = ed.reduce((t, x) => t + x.L, 0); let acc = 0; const out = new Map<string, number>();
  for (const x of ed) { out.set(x.e.id, Math.min(4, 1 + Math.floor((4 * (acc + x.L / 2)) / tot))); acc += x.L; }
  for (const e of edges) if (e.cls === "market") out.set(e.id, 0);
  return out;
}

function partition(town: string, edges: Edge[], A: any, year: number): { plots: Plot[]; obs: Hash<Obs>; stats: any } {
  const streams = (...p: (string | number)[]) => streamFor("y2a", town, "plots", ...p);
  const rank = rankEdges(edges.filter((e) => !e.bridge));
  const runs: Run[] = [];
  const mk = A.marketPoly as { outer: P[] } | null;
  for (const e of edges) { if (e.bridge) continue; const Ar = arc(e.path); if (Ar.tot < 4) continue;
    for (const side of [1, -1] as const) {
      if (e.cls === "market" && mk) { const f = frameAt(Ar, Ar.tot / 2); if (pointInPolygon([f.p[0] + f.n[0] * side * 4, f.p[1] + f.n[1] * side * 4], { outer: mk.outer })) continue; }
      runs.push({ edgeId: e.id, rank: rank.get(e.id) ?? 4, side, s0: 0, s1: Ar.tot });
    } }
  const eById = new Map(edges.map((e) => [e.id, e]));
  const obs = new Hash<Obs>();
  for (const e of edges) if (!e.bridge) for (const [i, pg] of bufferPolyline(e.path, hwOf(e)).entries()) obs.add(mkObs(pg, `st:${e.id}:${i}`));
  for (const e of edges) if (e.bridge) for (const [i, pg] of bufferPolyline(e.path, 4).entries()) obs.add(mkObs(pg, `br:${e.id}:${i}`));
  for (const [i, r] of (A.reserved as any[]).entries()) {
    if (r.poly) obs.add(mkObs(r.poly, `res:${i}`));
    else for (const [j, pg] of bufferPolyline(r.line, (r.width ?? 2) / 2 + 0.3).entries()) obs.add(mkObs(pg, `res:${i}:${j}`));
  }
  for (const [i, l] of (A.landmarks as any[]).entries()) obs.add(mkObs(l.footprint ? { outer: bufferPolyline([...l.footprint, l.footprint[0]], 1.2)[0]?.outer ?? l.footprint } : l, `lm:${i}`)), obs.add(mkObs({ outer: ccw(l.footprint) }, `lmf:${i}`));
  const placed = new Hash<Obs>();
  const order = [...runs].sort((a, b) => a.rank - b.rank || (a.edgeId < b.edgeId ? -1 : a.edgeId > b.edgeId ? 1 : 0) || b.side - a.side || a.s0 - b.s0);
  const plots: Plot[] = [];
  let dropped = 0, quads = 0;
  const dist4 = (e: Edge, c: P[]) => Math.min(...c.map((v) => distPl(e.path, v)));
  for (const run of order) {
    const e = eById.get(run.edgeId)!; const Ar = arc(e.path);
    const off = hwOf(e) + 0.4, core = run.rank <= 2, end = run.s1;
    const rng = streams(run.edgeId, run.side > 0 ? "L" : "R");
    const us: number[] = [run.s0]; let u = run.s0;
    while (u < end - 3) { u += lognorm(rng, core ? 9 : 10, 0.3, 5, 18); us.push(Math.min(u, end)); }
    if (us.length > 1 && end - us[us.length - 2]! < 4) us.splice(us.length - 1, 1);
    for (let k = 0; k + 1 < us.length; k++) {
      const D = lognorm(rng, run.rank === 0 ? 30 : core ? 36 : 28, 0.28, 14, 62);
      const P0 = frameAt(Ar, us[k]!).p, P1 = frameAt(Ar, us[k + 1]!).p, sd = run.side;
      const w = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]); if (w < 3) { dropped++; continue; }
      const t: P = [(P1[0] - P0[0]) / w, (P1[1] - P0[1]) / w], nn: P = [-t[1] * sd, t[0] * sd], M: P = [(P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2];
      // square to the chord tangent; push out until the near corners clear the kerb
      let ring: P[] = [], ex = 0;
      for (; ex <= 8; ex += 0.4) {
        const b: P = [M[0] + nn[0] * (off + ex), M[1] + nn[1] * (off + ex)];
        const near: P[] = [[b[0] - t[0] * w / 2, b[1] - t[1] * w / 2], [b[0] + t[0] * w / 2, b[1] + t[1] * w / 2]];
        if (dist4(e, near) >= off - 0.15) { ring = ccw([q1(near[0]!), q1(near[1]!), q1([near[1]![0] + nn[0] * D, near[1]![1] + nn[1] * D]), q1([near[0]![0] + nn[0] * D, near[0]![1] + nn[1] * D])]); break; }
      }
      quads++;
      if (!ring.length || !isSimplePolygon({ outer: ring }) || polygonArea({ outer: ring }) < 40) { dropped++; continue; }
      const bb = bboxOf(ring); const near = [...obs.near(bb), ...placed.near(bb)].map((o) => o.poly);
      const id = `${run.edgeId}:${sd > 0 ? "L" : "R"}:${Math.round(us[k]! * 10)}`;
      let pieces: Polygon[] = near.length ? difference({ outer: ring }, ...near) : [{ outer: ring }];
      pieces = pieces.filter((p) => !p.holes?.length);
      if (!pieces.length) { dropped++; continue; }
      const cand = pieces.filter((p) => polygonArea(p) >= 25).sort((a, b) => Math.min(...(a.outer as P[]).map((v) => distPl(e.path, v))) - Math.min(...(b.outer as P[]).map((v) => distPl(e.path, v))) || polygonArea(b) - polygonArea(a));
      const keep = cand[0]; if (!keep || !isSimplePolygon(keep)) { dropped++; continue; }
      const o = mkObs(keep, id); placed.add(o);
      plots.push({ id, edgeId: run.edgeId, side: sd, rank: run.rank, ring: keep.outer as P[], area: r1(polygonArea(keep)), frontage: { a: [0, 0], b: [0, 0], len: 0 }, rear: null, depth: null, neighbours: [], rearNeighbours: [] });
    }
  }
  // cadastre derivation (frontage edge, rear line, depth, neighbours/seams) from the partition polygons
  const ph = new Hash<Plot & { bb: readonly number[] }>();
  const pb = plots.map((p) => Object.assign(p, { bb: bboxOf(p.ring) }));
  for (const p of pb) ph.add(p);
  type E = { a: P; b: P; len: number; dm: number };
  const edgesOf = (p: Plot): E[] => { const e = eById.get(p.edgeId)!, r = p.ring, o: E[] = []; for (let k = 0; k < r.length; k++) { const a = r[k]!, b = r[(k+1)%r.length]!, len = Math.hypot(b[0]-a[0], b[1]-a[1]); if (len < 0.05) continue; o.push({ a, b, len, dm: distPl(e.path, [(a[0]+b[0])/2, (a[1]+b[1])/2]) }); } return o; };
  const pe = new Map(pb.map((p) => [p.id, edgesOf(p)]));
  for (const p of pb) {
    const es = pe.get(p.id)!, dmin = Math.min(...es.map((x) => x.dm));
    const fr = es.filter((x) => x.dm < dmin + 1.5).sort((a, b) => b.len - a.len)[0]!;
    p.frontage = { a: fr.a, b: fr.b, len: r1(fr.len) };
    const fu: P = [(fr.b[0]-fr.a[0])/fr.len, (fr.b[1]-fr.a[1])/fr.len];
    const par = es.filter((x) => x !== fr && Math.abs(((x.b[0]-x.a[0])*fu[0]+(x.b[1]-x.a[1])*fu[1])/x.len) > 0.85).sort((a, b) => b.dm - a.dm)[0];
    if (par) { p.rear = { a: par.a, b: par.b, len: r1(par.len), dist: r1(par.dm) }; p.depth = r1(par.dm - fr.dm); }
    const nb = new Map<string, number>();
    for (const q of ph.near([p.bb[0]-1, p.bb[1]-1, p.bb[2]+1, p.bb[3]+1])) { if (q.id === p.id) continue; let t = 0; for (const x of es) for (const y of pe.get(q.id)!) t += overlapLen(x.a, x.b, y.a, y.b, 0.3); if (t > 0.5) nb.set(q.id, r1(t)); }
    p.neighbours = [...nb.entries()].sort().map(([id, len]) => ({ id, len }));
    if (p.rear) p.rearNeighbours = p.neighbours.filter((n) => pe.get(n.id)!.some((y) => overlapLen(p.rear!.a, p.rear!.b, y.a, y.b, 0.3) > 0.5)).map((n) => n.id);
  }
  return { plots: pb.map(({ bb, ...p }) => p as Plot), obs, stats: { quads, dropped } };
}

function placeBuildings(town: string, plots: Plot[], year: number) {
  const out: Building[] = []; let noBld = 0;
  for (const p of plots) {
    const bs = buildPlot(p, year, streamFor("y2a", town, "bld", p.id));
    if (!bs.length) noBld++;
    for (const b of bs) out.push({ id: b.id, plotId: b.plotId, role: b.role, ring: b.ring });
  }
  return { buildings: out, stats: { plotsWithoutBuilding: noBld } };
}

const shr = (r: P[], d: number): Polygon | null => shrink({ outer: r }, d)[0] ?? null;
function validate(town: string, st: State, A: any, obs: Hash<Obs>) {
  const v: Record<string, number> = { edgeSelfCross: 0, edgeCross: 0, edgeBadGeom: 0, plotBad: 0, plotOverlap: 0, plotOnObstacle: 0, bldBad: 0, bldOverlap: 0, bldOutsidePlot: 0 };
  const segs: { a: P; b: P; e: Edge; bb: readonly number[] }[] = [];
  const sh = new Hash<(typeof segs)[number]>(60);
  for (const e of st.edges) {
    if (e.path.length < 2) v.edgeBadGeom!++;
    for (let k = 0; k + 1 < e.path.length; k++) { const a = e.path[k]!, b = e.path[k+1]!; if (a[0] === b[0] && a[1] === b[1]) v.edgeBadGeom!++; const s = { a, b, e, bb: bboxOf([a, b]) }; segs.push(s); sh.add(s); }
  }
  for (const s of segs) for (const t of sh.near(s.bb)) { if (t === s || t.e.id < s.e.id || (t.e === s.e)) continue; if ((s.e.bridge || t.e.bridge)) continue; if (segmentsCrossProperly(s.a, s.b, t.a, t.b)) { v.edgeCross!++; if (process.env.DBG) console.log('XING', s.e.id, s.e.cls, t.e.id, t.e.cls, JSON.stringify([s.a, s.b, t.a, t.b])); } }
  for (const e of st.edges) { const ss = segs.filter((s) => s.e === e); for (let i = 0; i < ss.length; i++) for (let j = i + 2; j < ss.length; j++) if (segmentsCrossProperly(ss[i]!.a, ss[i]!.b, ss[j]!.a, ss[j]!.b)) v.edgeSelfCross!++; }
  const ph = new Hash<Plot & { bb: readonly number[] }>(); const pb = st.plots.map((p) => Object.assign({}, p, { bb: bboxOf(p.ring) })); for (const p of pb) ph.add(p);
  for (const p of pb) {
    if (!isSimplePolygon({ outer: p.ring }) || p.area < 20) v.plotBad!++;
    for (const q of ph.near(p.bb)) if (q.id > p.id) { const ia = shr(p.ring, 0.2) ? intersectionArea(shr(p.ring, 0.2)!, { outer: q.ring }) : 0; if (ia > 0.05) { v.plotOverlap!++; if (process.env.DBG) console.log('OVL', p.id, q.id, ia.toFixed(2), p.area, q.area, JSON.stringify(p.ring), JSON.stringify(q.ring)); } }
    for (const o of obs.near(p.bb)) { const ia = shr(p.ring, 0.2) ? intersectionArea(shr(p.ring, 0.2)!, o.poly) : 0; if (ia > 0.05) { v.plotOnObstacle!++; if (process.env.DBG) console.log('OBS', p.id, o.id, ia.toFixed(2)); } }
  }
  const bh = new Hash<Building & { bb: readonly number[] }>(); const plotById = new Map(st.plots.map((p) => [p.id, p]));
  for (const b of st.buildings) {
    const bb = bboxOf(b.ring); if (!isSimplePolygon({ outer: b.ring }) || polygonArea({ outer: b.ring }) < 2) { v.bldBad!++; if (process.env.DBG) console.log('BAD', b.id, b.plotId, polygonArea({ outer: b.ring }), JSON.stringify(b.ring)); }
    const pl = plotById.get(b.plotId); if (!pl || intersectionArea({ outer: b.ring }, { outer: pl.ring }) < 0.999 * polygonArea({ outer: b.ring })) v.bldOutsidePlot!++;
    for (const o of obs.near(bb)) { const sb = shr(b.ring, 0.2); if (sb && intersectionArea(sb, o.poly) > 0.05) v.bldBad!++; }
    for (const q of bh.near(bb)) { const sb = shr(b.ring, 0.2); if (sb && intersectionArea(sb, { outer: q.ring }) > 0.05) v.bldOverlap!++; }
    bh.add(Object.assign({}, b, { bb }));
  }
  return v;
}

// ---- market: a widening of the through route nearest the market point (lens of two side edges, class "market")
function subPath(path: P[], A: ReturnType<typeof arc>, sa: number, sb: number): P[] {
  const out: P[] = [q1(frameAt(A, sa).p)]; let t = 0;
  for (let k = 1; k < path.length; k++) { const L = Math.hypot(path[k]![0] - path[k-1]![0], path[k]![1] - path[k-1]![1]); t += L; if (t > sa + 0.5 && t < sb - 0.5) out.push(path[k]!); }
  out.push(q1(frameAt(A, sb).p)); return out;
}
function makeMarket(town: string, edges: Edge[], mkPt: P) {
  let best: { e: Edge; s: number; d: number } | null = null;
  for (const e of edges) { if (e.bridge || e.cls === "path") continue; const Ar = arc(e.path); for (let s = 0; s <= Ar.tot; s += 2) { const p = frameAt(Ar, s).p; const d = Math.hypot(p[0] - mkPt[0], p[1] - mkPt[1]); if (!best || d < best.d - 1e-9) best = { e, s, d }; } }
  const { e, s: sc, d } = best!; const Ar = arc(e.path);
  const H = 50; let s0 = Math.max(0, sc - H), s1 = Math.min(Ar.tot, sc + H);
  if (s0 === 0 && s1 - s0 < 2 * H) s1 = Math.min(Ar.tot, s0 + 2 * H); if (s1 === Ar.tot && s1 - s0 < 2 * H) s0 = Math.max(0, s1 - 2 * H);
  const n = Math.max(6, Math.round((s1 - s0) / 8)); let Lp: P[] = [], Rp: P[] = [];
  const others = edges.filter((x) => x !== e);
  const hits = (pl: P[]) => others.some((o) => { for (let i = 0; i + 1 < pl.length; i++) for (let j = 0; j + 1 < o.path.length; j++) if (segmentsCrossProperly(pl[i]!, pl[i + 1]!, o.path[j]!, o.path[j + 1]!)) return true; return false; }) || others.some((o) => pl.slice(1, -1).some((p) => distPl(o.path, p) < 5));
  for (const W of [14, 11, 8, 5, 3]) {
    Lp = []; Rp = [];
    for (let i = 0; i <= n; i++) { const t = i / n, f = frameAt(Ar, s0 + (s1 - s0) * t), w = W * Math.pow(Math.sin(Math.PI * t), 0.7); Lp.push(i === 0 || i === n ? q1(f.p) : q1([f.p[0] + f.n[0] * w, f.p[1] + f.n[1] * w])); Rp.push(i === 0 || i === n ? q1(f.p) : q1([f.p[0] - f.n[0] * w, f.p[1] - f.n[1] * w])); }
    if (!hits(Lp) && !hits(Rp)) break;
  }
  const mk = (id: string, path: P[], cls: Edge["cls"]): Edge => ({ id, cls, path, since: e.since, bridge: false, osm: e.osm });
  const out: Edge[] = edges.filter((x) => x !== e);
  if (s0 > 0.5) out.push(mk(`${e.id}a`, [...e.path.slice(0, 1), ...subPath(e.path, Ar, 0, s0).slice(1)].map((p, i) => (i === 0 ? e.path[0]! : p)), e.cls));
  if (s1 < Ar.tot - 0.5) out.push(mk(`${e.id}b`, subPath(e.path, Ar, s1, Ar.tot).map((p, i, a2) => (i === a2.length - 1 ? e.path[e.path.length - 1]! : p)), e.cls));
  out.push(mk(`${e.id}mL`, Lp, "market"), mk(`${e.id}mR`, Rp, "market"));
  // keep end vertices of the split pieces exactly the lens tips
  const ring = ccw([...Lp, ...[...Rp].reverse().slice(1, -1)]);
  return { edges: out, poly: { outer: ring } as Polygon, info: { edge: e.id, offsetM: Math.round(d), lenM: Math.round(s1 - s0) } };
}

// ---- unbuilt street length with reasons
const distRing = (r: P[], p: P) => distPl([...r, r[0]!], p);
function analyse(st: State, A: any, mk: Polygon, plotsH: Hash<Plot & { bb: readonly number[] }>, bldPlots: Set<string>) {
  const reasons: Record<string, number> = {}; let total = 0, noPlot = 0, plotNoBld = 0;
  const add = (k: string, L: number) => { reasons[k] = (reasons[k] ?? 0) + L; };
  const classify = (p: P, e: Edge): string => {
    if (Math.abs(p[0]) > 690 || Math.abs(p[1]) > 690) return "window edge";
    if (pointInPolygon(p, mk)) return "market place";
    for (const r of A.reserved as any[]) {
      const near = r.poly ? (pointInPolygon(p, r.poly) ? 0 : distRing(r.poly.outer, p)) : distPl(r.line, p) - (r.width ?? 2) / 2;
      const lim = r.kind === "water" ? 12 : 14; if (near < lim) return r.kind === "worship" ? "church yard" : r.kind;
    }
    for (const l of A.landmarks as any[]) if (pointInPolygon(p, { outer: l.footprint }) || distRing(l.footprint, p) < 14) return l.kind === "castle" ? "castle" : "church yard";
    for (const o of st.edges) if (o !== e && distPl(o.path, p) < hwOf(o) + 14 && !(o.bridge)) return "other street (junction)";
    for (const o of st.edges) if (o.bridge && distPl(o.path, p) < 14) return "bridge";
    return "unexplained";
  };
  for (const e of st.edges) {
    if (e.bridge) continue; const Ar = arc(e.path); if (Ar.tot < 1) continue;
    for (const side of [1, -1]) {
      if (e.cls === "market") { const f = frameAt(Ar, Ar.tot / 2); if (pointInPolygon([f.p[0] + f.n[0] * side * 4, f.p[1] + f.n[1] * side * 4], mk)) continue; }
      for (let s = 2; s < Ar.tot; s += 4) {
        const L = Math.min(4, Ar.tot - s + 2), f = frameAt(Ar, s), q: P = [f.p[0] + f.n[0] * side * (hwOf(e) + 2.5), f.p[1] + f.n[1] * side * (hwOf(e) + 2.5)];
        total += L;
        const pl = plotsH.near([q[0], q[1], q[0], q[1]]).find((p) => pointInPolygon(q, { outer: p.ring }));
        if (!pl) { noPlot += L; add(classify(q, e), L); }
        else if (!bldPlots.has(pl.id)) plotNoBld += L;
      }
    }
  }
  return { total, noPlot, plotNoBld, reasons };
}
function marketFront(st: State, mk: Polygon, plotsH: Hash<Plot & { bb: readonly number[] }>, bldPlots: Set<string>) {
  let tot = 0, withPlot = 0, withBld = 0;
  const ring = mk.outer as P[];
  for (let i = 0; i < ring.length; i++) { const a = ring[i]!, b = ring[(i + 1) % ring.length]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    for (let s = 1; s < L; s += 3) { const q: P = [a[0] + ux * s + uy * 2.5, a[1] + uy * s - ux * 2.5]; // ring is CCW: outward = right of travel
      tot += 3; const pl = plotsH.near([q[0], q[1], q[0], q[1]]).find((p) => pointInPolygon(q, { outer: p.ring }));
      if (pl) { withPlot += 3; if (pl.rank === 0 && bldPlots.has(pl.id)) withBld += 3; } } }
  return { perimeter: Math.round(tot), plotShare: +(withPlot / tot).toFixed(3), buildingShare: +(withBld / tot).toFixed(3) };
}
function deadEnds(st: State, A: any, plotsH: Hash<Plot & { bb: readonly number[] }>) {
  const cnt = new Map<string, { p: P; n: number }>(); const key = (p: P) => `${p[0]},${p[1]}`;
  for (const e of st.edges) { if (e.bridge) continue; for (const p of [e.path[0]!, e.path[e.path.length - 1]!]) { const c = cnt.get(key(p)) ?? { p, n: 0 }; c.n++; cnt.set(key(p), c); } }
  let ends = 0, served = 0; const rs: Record<string, number> = {};
  for (const { p, n } of cnt.values()) { if (n !== 1) continue; ends++;
    if (Math.abs(p[0]) > 690 || Math.abs(p[1]) > 690) { rs["window edge"] = (rs["window edge"] ?? 0) + 1; continue; }
    const hit = plotsH.near([p[0] - 25, p[1] - 25, p[0] + 25, p[1] + 25]).some((q) => distRing(q.ring, p) < 25);
    if (hit) { served++; continue; }
    let why = "unexplained";
    for (const r of A.reserved as any[]) { const d = r.poly ? (pointInPolygon(p, r.poly) ? 0 : distRing(r.poly.outer, p)) : distPl(r.line, p) - (r.width ?? 2) / 2; if (d < 40) { why = r.kind === "worship" ? "church yard" : r.kind; break; } }
    rs[why] = (rs[why] ?? 0) + 1; }
  return { ends, served, reasons: rs };
}

const tag = process.argv[2]!, towns = process.argv.slice(3);
mkdirSync(`${process.env.Y_OUT ?? HERE + "out/Y2b"}`, { recursive: true });
const numbers: any[] = []; let bad = 0;
for (const town of towns) {
  const A = JSON.parse(readFileSync(`${process.env.Y_ARM ?? HERE + "out/Y1/armatures/"}${town}.json`, "utf8"));
  A.reserved = (A.reserved as any[]).filter((r) => r.kind !== "market");
  let edges: Edge[] = (A.edges as any[]).map((e) => ({ id: e.id, cls: e.cls, path: e.path, since: e.since, bridge: e.bridge, osm: e.osm }));
  const M = makeMarket(town, edges, A.market); edges = M.edges.sort((a, b) => (a.id < b.id ? -1 : 1)); A.marketPoly = M.poly;
  const mkRes = { kind: "market", poly: M.poly }; A.reserved = [...A.reserved, mkRes];
  let prev: State | null = null;
  for (const year of YEARS) {
    let opInfo: any = null;
    if (prev && process.env.Y_OPS !== "0") opInfo = runOps({ town, year, edges, plots: prev.plots, buildings: prev.buildings, reserved: A.reserved, landmarks: A.landmarks, market: M.poly, rng: (id) => streamFor("y2b", town, "op", year, id) });
    const live = edges.filter((e) => e.since <= year);
    const pt = partition(town, live, A, year);
    const bd = placeBuildings(town, pt.plots, year);
    const st: State = { year, edges: live, plots: pt.plots, buildings: bd.buildings, opProbe: { ...(prev?.opProbe ?? {}) } };
    const val = validate(town, st, A, pt.obs);
    const nBad = Object.values(val).reduce((s, x) => s + x, 0); bad += nBad;
    const bA = st.buildings.reduce((s, b) => s + polygonArea({ outer: b.ring }), 0), pA = st.plots.reduce((s, p) => s + p.area, 0);
    const m = A.market as P, inW = (r: P[]) => { const c = r[0]!; return Math.abs(c[0] - m[0]) <= 300 && Math.abs(c[1] - m[1]) <= 300; };
    const bW = st.buildings.filter((b) => inW(b.ring)).reduce((s, b) => s + polygonArea({ outer: b.ring }), 0);
    const plotsH = new Hash<Plot & { bb: readonly number[] }>(); for (const p of st.plots) plotsH.add(Object.assign({}, p, { bb: bboxOf(p.ring) }));
    const bldPlots = new Set(st.buildings.filter((b) => b.role === "front").map((b) => b.plotId));
    const an = analyse(st, A, M.poly, plotsH, bldPlots), mf = marketFront(st, M.poly, plotsH, bldPlots), de = deadEnds(st, A, plotsH);
    const sh = (x: number) => +(x / an.total).toFixed(3);
    const n = { town, year, edges: live.length, plots: st.plots.length, buildings: st.buildings.length, plotsWithoutBuilding: bd.stats.plotsWithoutBuilding, buildingLoss: +(bd.stats.plotsWithoutBuilding / st.plots.length).toFixed(3),
      streetLenM: Math.round(an.total), noPlotShare: sh(an.noPlot), noPlotReasons: Object.fromEntries(Object.entries(an.reasons).sort().map(([k, v]) => [k, sh(v)])), plotNoBuildingShare: sh(an.plotNoBld),
      market: { ...M.info, ...mf }, deadEnds: de, coverWindow600: +(bW / 360000).toFixed(3), coverOfPlots: +(bA / pA).toFixed(3), roles: { front: st.buildings.filter((b) => b.role === "front").length, rear: st.buildings.filter((b) => b.role === "rear").length, backland: st.buildings.filter((b) => b.role === "backland").length }, ...pt.stats, violations: val, ops: opInfo, edgeClass: Object.fromEntries(["main","street","lane","path","market"].map((k) => [k, Math.round(st.edges.filter((e) => e.cls === k).reduce((t, e) => t + arc(e.path).tot, 0))])) };
    numbers.push(n); console.log(JSON.stringify(n));
    writeFileSync(`${SCR}${town}-${year}.json`, JSON.stringify({ edges: live, plots: st.plots, buildings: st.buildings, opProbe: st.opProbe, market: M.poly }));
    prev = st;
  }
}
writeFileSync(`${SCR}numbers-${tag}.json`, JSON.stringify(numbers, null, 1));
console.log("TOTAL violations", bad);
