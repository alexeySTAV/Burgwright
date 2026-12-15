// Spike Y0 (throwaway): derive a cadastre (frontage edge, rear line, depth, neighbours/seams) from burgage() plot polygons.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { streamFor } from "@burgwright/core";
import { burgage } from "../../../packages/layers/src/shared/burgage/index.ts";
import type { StreetInput } from "../../../packages/layers/src/shared/burgage/index.ts";
const ROOT = new URL("../../../", import.meta.url).pathname;
const OUT = `${ROOT}spikes/M2/cogrowth/out/Y0/`; mkdirSync(OUT, { recursive: true });
type P = [number, number];
const HW: Record<string, number> = { market: 0, main: 0, street: 0, lane: 0, path: 0 };
const r1 = (v: number) => Math.round(v * 10) / 10;
function segPt(a: P, b: P, p: P): number { const dx = b[0]-a[0], dy = b[1]-a[1], L = dx*dx+dy*dy; let t = L ? ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(a[0]+t*dx-p[0], a[1]+t*dy-p[1]); }
const dPoly = (pl: P[], p: P) => { let m = 1e9; for (let i = 0; i < pl.length-1; i++) m = Math.min(m, segPt(pl[i]!, pl[i+1]!, p)); return m; };
/** overlap length of collinear-ish segments within tol */
function overlap(a: P, b: P, c: P, d: P, tol: number): number {
  const L = Math.hypot(b[0]-a[0], b[1]-a[1]); if (L < 1e-6) return 0;
  const ux = (b[0]-a[0])/L, uy = (b[1]-a[1])/L;
  const dist = (p: P) => Math.abs((p[0]-a[0])*uy - (p[1]-a[1])*ux);
  if (dist(c) > tol || dist(d) > tol) return 0;
  const t1 = (c[0]-a[0])*ux+(c[1]-a[1])*uy, t2 = (d[0]-a[0])*ux+(d[1]-a[1])*uy;
  return Math.max(0, Math.min(L, Math.max(t1, t2)) - Math.max(0, Math.min(t1, t2)));
}
const out: any = {}; const summary: any[] = [];
for (const town of ["Ludlow", "Alnwick"]) {
  const S = JSON.parse(readFileSync(`${ROOT}scratch/oracle-in/${town}.json`, "utf8"));
  const cm: Record<string, any> = { main: "main", street: "street", lane: "lane" };
  const edges = S.streets.map((s: any, i: number) => ({ id: `${town}-${String(i).padStart(4, "0")}`, cls: cm[s.cls] ?? "path", path: s.pl.map((p: number[]) => [p[0], p[1]] as P) }));
  const input: StreetInput = { edges, market: [0, 0], reserved: [], landmarks: [], era: { from: 1100, to: 1850 } };
  const res = burgage(input, (...path) => streamFor("y0", "town", "burgage", ...path));
  const eById = new Map<string, any>(edges.map((e: any) => [e.id, e]));
  const plots = res.plots;
  const rings = plots.map((p) => p.area.outer as P[]);
  // seams: polygon edges of plot i overlapping edges of plot j
  const seams: Map<number, Map<number, number>> = new Map();
  const bb = rings.map((r) => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))]);
  const cad: any[] = [];
  const edgeInfo: any[][] = [];
  for (let i = 0; i < plots.length; i++) {
    const r = rings[i]!, e = eById.get(plots[i]!.edgeId), n = r.length;
    const es: any[] = [];
    for (let k = 0; k < n; k++) {
      const a = r[k]!, b = r[(k+1)%n]!; if (a[0] === b[0] && a[1] === b[1]) continue;
      const m: P = [(a[0]+b[0])/2, (a[1]+b[1])/2];
      es.push({ k, a, b, len: Math.hypot(b[0]-a[0], b[1]-a[1]), dm: dPoly(e.path, m) });
    }
    edgeInfo.push(es);
  }
  for (let i = 0; i < plots.length; i++) for (let j = i+1; j < plots.length; j++) {
    if (bb[i]![0]! > bb[j]![2]!+1 || bb[j]![0]! > bb[i]![2]!+1 || bb[i]![1]! > bb[j]![3]!+1 || bb[j]![1]! > bb[i]![3]!+1) continue;
    let tot = 0;
    for (const x of edgeInfo[i]!) for (const y of edgeInfo[j]!) tot += overlap(x.a, x.b, y.a, y.b, 0.3);
    if (tot > 0.5) { (seams.get(i) ?? seams.set(i, new Map()).get(i)!).set(j, r1(tot)); (seams.get(j) ?? seams.set(j, new Map()).get(j)!).set(i, r1(tot)); }
  }
  for (let i = 0; i < plots.length; i++) {
    const es = edgeInfo[i]!, pl = plots[i]!, e = eById.get(pl.edgeId);
    // frontage = edge nearest the street centreline (longest among those within 1 m of the min distance)
    const dmin = Math.min(...es.map((x) => x.dm));
    const fr = es.filter((x) => x.dm < dmin + 1.0).sort((a, b) => b.len - a.len)[0]!;
    // rear = edge most parallel to the frontage with greatest distance from the street
    const fu: P = [(fr.b[0]-fr.a[0])/fr.len, (fr.b[1]-fr.a[1])/fr.len];
    const par = es.filter((x) => x !== fr && Math.abs(((x.b[0]-x.a[0])*fu[0] + (x.b[1]-x.a[1])*fu[1]) / x.len) > 0.9);
    const rear = par.sort((a, b) => b.dm - a.dm)[0];
    const depth = rear ? r1(rear.dm - fr.dm) : null;
    const sm = seams.get(i) ?? new Map<number, number>();
    const area = Math.abs(rings[i]!.reduce((s, p, k, f) => s + p[0]*f[(k+1)%f.length]![1] - f[(k+1)%f.length]![0]*p[1], 0)) / 2;
    const sideSeams = [...sm.entries()].map(([j, l]) => ({ plot: plots[j]!.id, len: l }));
    const rearNb = rear ? [...sm.entries()].filter(([j]) => edgeInfo[j]!.some((y) => overlap(rear.a, rear.b, y.a, y.b, 0.3) > 0.5)).map(([j]) => plots[j]!.id) : [];
    const bl = res.buildings.some((b) => b.plotId === pl.id && b.role === "backland");
    cad.push({ id: pl.id, edgeId: pl.edgeId, cls: e.cls, rank: pl.rank, nVerts: rings[i]!.length, holes: pl.area.holes.length, area: r1(area),
      frontage: { a: fr.a, b: fr.b, len: r1(fr.len), dKerb: r1(fr.dm) },
      rear: rear ? { a: rear.a, b: rear.b, len: r1(rear.len), dist: r1(rear.dm) } : null, depth,
      neighbours: sideSeams, rearNeighbours: rearNb, hasBackland: bl });
  }
  out[town] = cad;
  const dep = cad.map((c) => c.depth).filter((d) => d !== null).sort((a, b) => a - b);
  const q = (f: number) => dep[Math.floor(f * (dep.length-1))];
  const usable = cad.filter((c) => c.rear && c.rear.len >= 0.5 * c.frontage.len && c.depth! >= 5);
  const bld = res.buildings.filter((b) => b.role === "backland");
  summary.push({ town, edges: edges.length, plots: cad.length, withRear: dep.length, usableRear: usable.length, usableShare: +(usable.length/cad.length).toFixed(3),
    withNeighbour: cad.filter((c) => c.neighbours.length).length, withRearNeighbour: cad.filter((c) => c.rearNeighbours.length).length,
    depthP50: q(0.5), depthP90: q(0.9), withBackland: cad.filter((c) => c.hasBackland).length, ringVerts: [...new Set(cad.map((c) => c.nVerts))].sort(), holes: cad.reduce((s, c) => s + c.holes, 0) });

  // --- real-cadastre tests: overlap with other plots, rear line clear of streets / other plots
  const segX = (a: P, b: P, c: P, d: P) => { const o = (p: P, q: P, r: P) => (q[0]-p[0])*(r[1]-p[1]) - (q[1]-p[1])*(r[0]-p[0]); return o(a,b,c)*o(a,b,d) < 0 && o(c,d,a)*o(c,d,b) < 0; };
  const inside = (r: P[], p: P) => { let c = false; for (let i = 0, j = r.length-1; i < r.length; j = i++) if ((r[i]![1] > p[1]) !== (r[j]![1] > p[1]) && p[0] < (r[j]![0]-r[i]![0])*(p[1]-r[i]![1])/(r[j]![1]-r[i]![1])+r[i]![0]) c = !c; return c; };
  const shrink = (r: P[]): P[] => { const cx = r.reduce((s, p) => s+p[0], 0)/r.length, cy = r.reduce((s, p) => s+p[1], 0)/r.length; return r.map((p): P => [cx+(p[0]-cx)*0.8, cy+(p[1]-cy)*0.8]); };
  const ov = new Set<number>(), rearBad = new Set<number>();
  const streetSegs: [P, P][] = []; for (const e of edges) for (let k = 0; k < e.path.length-1; k++) streetSegs.push([e.path[k], e.path[k+1]]);
  for (let i = 0; i < plots.length; i++) {
    const sh = shrink(rings[i]!);
    for (let j = 0; j < plots.length; j++) {
      if (i === j || bb[i]![0]! > bb[j]![2]! || bb[j]![0]! > bb[i]![2]! || bb[i]![1]! > bb[j]![3]! || bb[j]![1]! > bb[i]![3]!) continue;
      const rj = rings[j]!;
      if (sh.some((p) => inside(rj, p)) || rj.some((p) => inside(sh, p)) || sh.some((a, k) => rj.some((c, m) => segX(a, sh[(k+1)%4]!, c, rj[(m+1)%4]!)))) { ov.add(i); break; }
    }
    const rr = cad[i].rear; if (!rr) { rearBad.add(i); continue; }
    const mid: P = [(rr.a[0]+rr.b[0])/2, (rr.a[1]+rr.b[1])/2];
    let bad = streetSegs.some(([c, d]) => segX(rr.a, rr.b, c, d)) || dPoly(edges.flatMap((e: any) => e.path).length ? [] as P[] : [], mid) < 0;
    if (!bad) for (let j = 0; j < plots.length && !bad; j++) if (j !== i && edges.length && cad[j].edgeId !== cad[i].edgeId && inside(rings[j]!, mid)) bad = true;
    if (bad) rearBad.add(i);
  }
  summary[summary.length-1].plotsOverlappingAnother = ov.size; summary[summary.length-1].rearCrossesStreetOrOtherEdgePlot = rearBad.size;
  summary[summary.length-1].cleanRearShare = +(1 - rearBad.size/cad.length).toFixed(3);
  // svg window 300x300 around market
  const W = 150, sc = 3;
  const tx = (p: P) => `${((p[0]+W)*sc).toFixed(1)},${((W-p[1])*sc).toFixed(1)}`;
  const inW = (r: P[]) => r.some((p) => Math.abs(p[0]) < W && Math.abs(p[1]) < W);
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${2*W*sc}" height="${2*W*sc}" style="background:#fff"><rect width="100%" height="100%" fill="#fff"/>`;
  for (const e of edges) svg += `<polyline points="${e.path.map(tx).join(" ")}" fill="none" stroke="#999" stroke-width="${e.cls === "path" ? 1 : 3}"/>`;
  plots.forEach((p, i) => { if (inW(rings[i]!)) svg += `<polygon points="${rings[i]!.map(tx).join(" ")}" fill="rgba(80,140,220,0.18)" stroke="#36c" stroke-width="0.7"/>`; });
  cad.forEach((c, i) => { if (inW(rings[i]!)) { svg += `<line x1="${tx(c.frontage.a).split(",")[0]}" y1="${tx(c.frontage.a).split(",")[1]}" x2="${tx(c.frontage.b).split(",")[0]}" y2="${tx(c.frontage.b).split(",")[1]}" stroke="#d22" stroke-width="2"/>`; if (c.rear) svg += `<line x1="${tx(c.rear.a).split(",")[0]}" y1="${tx(c.rear.a).split(",")[1]}" x2="${tx(c.rear.b).split(",")[0]}" y2="${tx(c.rear.b).split(",")[1]}" stroke="#1a1" stroke-width="2"/>`; } });
  for (const b of res.buildings) if (inW(b.footprint as P[])) svg += `<polygon points="${(b.footprint as P[]).map(tx).join(" ")}" fill="${b.role === "backland" ? "#e80" : "#444"}" fill-opacity="0.5"/>`;
  svg += `</svg>`;
  writeFileSync(`${OUT}${town}.svg`, svg);
}
writeFileSync(`${OUT}cadastre.json`, JSON.stringify({ summary, plots: out }));
console.log(JSON.stringify(summary, null, 1));
