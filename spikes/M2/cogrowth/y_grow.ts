// Spike Y1 (throwaway): co-growth harness on real armatures. Era loop: dated edges -> burgage() (building placement) + spike-side
// block-face partition (plots tile without overlap, seams, rear lines) -> state -> operator slots (empty in Y1).
// Usage: node y_grow.ts <outTag> town...   (writes scratch/y1/<town>-<year>.json and out/Y1/numbers-<tag>.json)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { streamFor } from "@burgwright/core";
import type { Rng } from "@burgwright/core";
import { burgage, frontageRuns, liveInput } from "../../../packages/layers/src/shared/burgage/index.ts";
import type { StreetInput, FrontRun } from "../../../packages/layers/src/shared/burgage/index.ts";
import { bufferPolyline, shrink } from "../../../packages/layers/src/geom2/buffer.ts";
import { difference, intersection, intersectionArea } from "../../../packages/layers/src/geom2/boolean.ts";
import { BURGAGE_WIDTH_M, BURGAGE_STRIP } from "../../../packages/layers/src/tuning.ts";
import { isSimplePolygon, polygonArea, segmentsCrossProperly, pointInPolygon } from "@burgwright/core/geom";
import type { Polygon } from "@burgwright/core/geom";

const ROOT = new URL("../../../", import.meta.url).pathname;
const HERE = `${ROOT}spikes/M2/cogrowth/`;
const SCR = `${ROOT}scratch/y1/`; mkdirSync(SCR, { recursive: true });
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
type Operator = { name: string; run(c: OpCtx): Omit<Edge, "since">[] };
const OPS: Operator[] = ["backland-access", "desire-path", "side-street", "promotion"].map((name) => ({ name, run: () => [] }));

function partition(town: string, edges: Edge[], A: any, input: StreetInput, year: number): { plots: Plot[]; obs: Hash<Obs>; stats: any } {
  const streams = (...p: (string | number)[]) => streamFor("y1", town, "plots", String(year >= 0 ? 0 : 0), ...p); // seed independent of year: plots are keyed by edge id and arc position
  const live = liveInput(input);
  const { runs } = frontageRuns(live, (...p) => streamFor("y1", town, "bb", ...p));
  const eById = new Map(edges.map((e) => [e.id, e]));
  // obstacles: street buffers, reserved land, landmarks
  const obs = new Hash<Obs>();
  const streetObs: Obs[] = [];
  for (const e of edges) for (const [i, pg] of bufferPolyline(e.path, BURGAGE_WIDTH_M[e.cls] / 2).entries()) { const o = mkObs(pg, `st:${e.id}:${i}`); obs.add(o); streetObs.push(o); }
  for (const [i, r] of (A.reserved as any[]).entries()) {
    if (r.poly) obs.add(mkObs(r.poly, `res:${i}`));
    else for (const [j, pg] of bufferPolyline(r.line, (r.width ?? 2) / 2 + 0.3).entries()) obs.add(mkObs(pg, `res:${i}:${j}`));
  }
  for (const [i, l] of (A.landmarks as any[]).entries()) obs.add(mkObs({ outer: bufferPolyline([...l.footprint, l.footprint[0]], 1.2)[0]?.outer ?? l.footprint }, `lm:${i}`)), obs.add(mkObs({ outer: ccw(l.footprint) }, `lmf:${i}`));
  const placed = new Hash<Obs>();
  const order = [...runs].sort((a, b) => a.rank - b.rank || (a.edgeId < b.edgeId ? -1 : a.edgeId > b.edgeId ? 1 : 0) || b.side - a.side || a.s0 - b.s0);
  const plots: Plot[] = [];
  let dropped = 0, quads = 0;
  const S = BURGAGE_STRIP;
  for (const run of order) {
    const e = eById.get(run.edgeId)!; const Ar = arc(e.path); if (!Ar.seg.length) continue;
    const hw = BURGAGE_WIDTH_M[e.cls] / 2, off = hw + 0.4, core = run.rank <= 2, end = Math.min(run.s1, Ar.tot);
    const rng = streams(run.edgeId, run.side > 0 ? "L" : "R", Math.round(run.s0 * 10));
    // slice positions first, so every shared boundary has one frame
    const us: number[] = [run.s0]; let u = run.s0;
    while (u < end - 3) { u += lognorm(rng, core ? 9 : 10, 0.3, 5, 18); us.push(Math.min(u, end)); }
    if (us.length > 1 && end - us[us.length - 2]! < 4) us.splice(us.length - 1, 1);
    const fr = us.map((s) => frameAt(Ar, s));
    for (let k = 0; k + 1 < us.length; k++) {
      const D = lognorm(rng, core ? 36 : 28, 0.28, 14, 62);
      const f0 = fr[k]!, f1 = fr[k+1]!, sd = run.side;
      const pt = (f: { p: P; n: P }, d: number): P => q1([f.p[0] + f.n[0] * sd * (off + d), f.p[1] + f.n[1] * sd * (off + d)]);
      const ring = ccw([pt(f0, 0), pt(f1, 0), pt(f1, D), pt(f0, D)]);
      quads++;
      if (!isSimplePolygon({ outer: ring }) || polygonArea({ outer: ring }) < 40) { dropped++; continue; }
      const bb = bboxOf(ring); const near = [...obs.near(bb), ...placed.near(bb)].map((o) => o.poly);
      const id = `${run.edgeId}:${sd > 0 ? "L" : "R"}:${Math.round(us[k]! * 10)}`;
      let pieces: Polygon[] = near.length ? difference({ outer: ring }, ...near) : [{ outer: ring }];
      pieces = pieces.filter((p) => !p.holes?.length);
      if (!pieces.length) { dropped++; continue; }
      // keep the piece touching the kerb (nearest to own street), then the largest
      pieces.sort((a, b) => distPl(e.path, q1(a.outer[0] as P)) - distPl(e.path, q1(b.outer[0] as P)) || 0);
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

function placeBuildings(town: string, plots: Plot[], input: StreetInput, edges: Edge[], year: number) {
  const res = burgage(input, (...p) => streamFor("y1", town, "bb", ...p));
  const ph = new Hash<Plot & { bb: readonly number[] }>(); const pb = plots.map((p) => Object.assign({}, p, { bb: bboxOf(p.ring) })); for (const p of pb) ph.add(p);
  const out: Building[] = []; let raw = 0, whole = 0, clipped = 0, lost = 0, rawA = 0;
  for (const b of res.buildings) {
    raw++; const fp = dedupe(b.footprint as P[]); const fa = polygonArea({ outer: fp }); rawA += fa;
    const cx = fp.reduce((s, p) => s + p[0], 0) / fp.length, cy = fp.reduce((s, p) => s + p[1], 0) / fp.length;
    const c = ph.near([cx, cy, cx, cy]).find((p) => pointInPolygon([cx, cy], { outer: p.ring }));
    if (!c) { lost++; continue; }
    const ia = intersectionArea({ outer: ccw(fp) }, { outer: c.ring });
    if (ia >= 0.995 * fa) { out.push({ id: b.id, plotId: c.id, role: b.role, ring: ccw(fp) }); whole++; continue; }
    const pieces = intersection({ outer: ccw(fp) }, { outer: c.ring }).filter((p) => !p.holes?.length).sort((a, b2) => polygonArea(b2) - polygonArea(a));
    if (pieces[0] && polygonArea(pieces[0]) >= 0.6 * fa && isSimplePolygon(pieces[0])) { out.push({ id: b.id, plotId: c.id, role: b.role, ring: dedupe(pieces[0].outer as P[]) }); clipped++; } else lost++;
  }
  return { buildings: out, stats: { burgagePlots: res.plots.length, rawBuildings: raw, whole, clipped, lost, rawArea: Math.round(rawA) } };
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
  for (const s of segs) for (const t of sh.near(s.bb)) { if (t === s || t.e.id < s.e.id || (t.e === s.e)) continue; if ((s.e.bridge || t.e.bridge)) continue; if (segmentsCrossProperly(s.a, s.b, t.a, t.b)) v.edgeCross!++; }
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
    const pl = plotById.get(b.plotId); if (!pl || intersectionArea({ outer: b.ring }, { outer: pl.ring }) < 0.97 * polygonArea({ outer: b.ring })) v.bldOutsidePlot!++;
    for (const o of obs.near(bb)) { const sb = shr(b.ring, 0.2); if (sb && intersectionArea(sb, o.poly) > 0.05) v.bldBad!++; }
    for (const q of bh.near(bb)) { const sb = shr(b.ring, 0.2); if (sb && intersectionArea(sb, { outer: q.ring }) > 0.05) v.bldOverlap!++; }
    bh.add(Object.assign({}, b, { bb }));
  }
  return v;
}

const tag = process.argv[2]!, towns = process.argv.slice(3);
const numbers: any[] = []; let bad = 0;
for (const town of towns) {
  const A = JSON.parse(readFileSync(`${HERE}out/Y1/armatures/${town}.json`, "utf8"));
  let edges: Edge[] = (A.edges as any[]).map((e) => ({ id: e.id, cls: e.cls, path: e.path, since: e.since, bridge: e.bridge, osm: e.osm }));
  let prev: State | null = null;
  for (const year of YEARS) {
    // operator slots, fixed order, on last step's state; edges they create get this step's year
    if (prev) for (const op of OPS) {
      const rngs = (id: string) => streamFor("y1", town, "op", op.name, year, id);
      const probe = rngs("probe").next(); prev.opProbe[`${op.name}@${year}`] = Math.round(probe * 1e6) / 1e6;
      for (const ne of op.run({ town, year, state: prev, rng: rngs })) edges.push({ ...ne, since: year });
    }
    const live = edges.filter((e) => e.since <= year);
    const input: StreetInput = { edges: live.filter((e) => !e.bridge).map((e) => ({ id: e.id, cls: e.cls, path: e.path, since: e.since })), market: A.market, reserved: A.reserved, landmarks: A.landmarks, era: { from: 1100, to: year } };
    const pt = partition(town, live.filter((e) => true), A, input, year);
    const bd = placeBuildings(town, pt.plots, input, live, year);
    const st: State = { year, edges: live, plots: pt.plots, buildings: bd.buildings, opProbe: { ...(prev?.opProbe ?? {}) } };
    const val = validate(town, st, A, pt.obs);
    const nBad = Object.values(val).reduce((s, x) => s + x, 0); bad += nBad;
    const bA = st.buildings.reduce((s, b) => s + polygonArea({ outer: b.ring }), 0), pA = st.plots.reduce((s, p) => s + p.area, 0);
    // window cover: 600 m around the market (as X1), and plot fill
    const m = A.market as P, inW = (r: P[]) => { const c = r[0]!; return Math.abs(c[0] - m[0]) <= 300 && Math.abs(c[1] - m[1]) <= 300; };
    const bW = st.buildings.filter((b) => inW(b.ring)).reduce((s, b) => s + polygonArea({ outer: b.ring }), 0);
    const n = { town, year, edges: live.length, bridges: live.filter((e) => e.bridge).length, plots: st.plots.length, buildings: st.buildings.length, plotArea: Math.round(pA), builtArea: Math.round(bA),
      coverWindow600: +(bW / 360000).toFixed(3), coverOfPlots: +(bA / pA).toFixed(3), withRear: st.plots.filter((p) => p.rear).length, withNeighbour: st.plots.filter((p) => p.neighbours.length).length, ...pt.stats, ...bd.stats, violations: val };
    numbers.push(n); console.log(JSON.stringify(n));
    writeFileSync(`${SCR}${town}-${year}.json`, JSON.stringify({ edges: live, plots: st.plots, buildings: st.buildings, opProbe: st.opProbe }));
    prev = st;
  }
}
writeFileSync(`${SCR}numbers-${tag}.json`, JSON.stringify(numbers, null, 1));
console.log("TOTAL violations", bad);
