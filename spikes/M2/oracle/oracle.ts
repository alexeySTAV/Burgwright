// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (spike M2/oracle O1; v2 = reserved land, landmarks, OSM classes for B0). Usage: node spikes/M2/oracle/oracle.ts
// Street graph (scratch/oracle-in/<name>.json) -> noded planar graph -> blocks -> the spike-side strip-plot
// and building pass of spikes/M2/buildings (runSpike) -> scratch/oracle-in/<name>.out.json
import { readFileSync, writeFileSync } from "node:fs";
import { planarFaces } from "../../../packages/layers/src/geom2/faces.ts";
import { capsules } from "../../../packages/layers/src/geom2/buffer.ts";
import { difference } from "../../../packages/layers/src/geom2/boolean.ts";
import { runSpike } from "../buildings/spike.ts";

const DIR = new URL("../../../scratch/oracle-in/", import.meta.url).pathname;
type V = [number, number];
const WID: Record<string, number> = { main: 8.5, street: 6.5, lane: 3.5, path: 2 };
const PRI: Record<string, number> = { main: 4, street: 3, lane: 2, path: 1 };
const q = (a: number[], p: number): number => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(p * (s.length - 1))]! : NaN; };

function node(streets: { cls: string; pl: V[] }[]) {
  // 1. round, collect segments
  type S = { a: V; b: V; cls: string; cuts: { t: number; p: V }[] };
  const segs: S[] = [];
  for (const s of streets) for (let i = 1; i < s.pl.length; i++) {
    const a: V = [Math.round(s.pl[i - 1]![0] * 10) / 10, Math.round(s.pl[i - 1]![1] * 10) / 10], b: V = [Math.round(s.pl[i]![0] * 10) / 10, Math.round(s.pl[i]![1] * 10) / 10];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.3) continue;
    segs.push({ a, b, cls: s.cls, cuts: [] });
  }
  const CS = 40, grid = new Map<string, number[]>();
  segs.forEach((s, i) => { for (let x = Math.floor(Math.min(s.a[0], s.b[0]) / CS); x <= Math.floor(Math.max(s.a[0], s.b[0]) / CS); x++) for (let y = Math.floor(Math.min(s.a[1], s.b[1]) / CS); y <= Math.floor(Math.max(s.a[1], s.b[1]) / CS); y++) { const k = x + "," + y; (grid.get(k) ?? grid.set(k, []).get(k)!).push(i); } });
  const tol = 0.2;
  const tOn = (s: S, p: V): number | null => { const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], L2 = dx * dx + dy * dy; const t = ((p[0] - s.a[0]) * dx + (p[1] - s.a[1]) * dy) / L2; if (t <= 0 || t >= 1) return null; const qx = s.a[0] + t * dx - p[0], qy = s.a[1] + t * dy - p[1]; return Math.hypot(qx, qy) < tol ? t : null; };
  const seen = new Set<string>();
  segs.forEach((s, i) => {
    const cand = new Set<number>();
    for (let x = Math.floor(Math.min(s.a[0], s.b[0]) / CS); x <= Math.floor(Math.max(s.a[0], s.b[0]) / CS); x++) for (let y = Math.floor(Math.min(s.a[1], s.b[1]) / CS); y <= Math.floor(Math.max(s.a[1], s.b[1]) / CS); y++) for (const j of grid.get(x + "," + y) ?? []) if (j > i) cand.add(j);
    for (const j of [...cand].sort((x, y) => x - y)) {
      const o = segs[j]!;
      // endpoint of one on the interior of the other
      for (const [p, host] of [[s.a, o], [s.b, o], [o.a, s], [o.b, s]] as [V, S][]) { const t = tOn(host, p); if (t !== null) host.cuts.push({ t, p }); }
      // proper crossing
      const d1x = s.b[0] - s.a[0], d1y = s.b[1] - s.a[1], d2x = o.b[0] - o.a[0], d2y = o.b[1] - o.a[1];
      const den = d1x * d2y - d1y * d2x; if (Math.abs(den) < 1e-9) continue;
      const t = ((o.a[0] - s.a[0]) * d2y - (o.a[1] - s.a[1]) * d2x) / den, u = ((o.a[0] - s.a[0]) * d1y - (o.a[1] - s.a[1]) * d1x) / den;
      if (t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6) { const p: V = [Math.round((s.a[0] + t * d1x) * 10) / 10, Math.round((s.a[1] + t * d1y) * 10) / 10]; s.cuts.push({ t, p }); o.cuts.push({ t: u, p }); }
    }
  });
  const pts: V[] = [], idx = new Map<string, number>();
  const vid = (p: V): number => { const k = p[0].toFixed(1) + "," + p[1].toFixed(1); let i = idx.get(k); if (i === undefined) { i = pts.length; pts.push(p); idx.set(k, i); } return i; };
  const edges = new Map<string, { a: number; b: number; cls: string }>();
  for (const s of segs) {
    const chain: V[] = [s.a, ...s.cuts.sort((x, y) => x.t - y.t).map((c) => c.p), s.b];
    for (let i = 1; i < chain.length; i++) {
      const a = vid(chain[i - 1]!), b = vid(chain[i]!); if (a === b) continue;
      const k = a < b ? `${a},${b}` : `${b},${a}`; const e = edges.get(k);
      if (!e || PRI[s.cls]! > PRI[e.cls]!) edges.set(k, { a, b, cls: s.cls });
    }
  }
  return { pts, edges: [...edges.values()] };
}

const out: Record<string, unknown> = {};
for (const name of process.argv.slice(2).length ? process.argv.slice(2) : ["o1-Alnwick", "o1-Ludlow", "o1-Salisbury", "W2c", "F3c"]) {
  const t0 = Date.now();
  const inp = JSON.parse(readFileSync(DIR + name + ".json", "utf8"));
  const { pts, edges } = node(inp.streets.filter((s: any) => s.cls !== "path")); // v2: footways/paths carry no frontage (candidate rule), drawn only
  const faces = planarFaces(pts, edges.map((e) => [e.a, e.b] as [number, number]));
  const ek = new Map(edges.map((e) => [e.a < e.b ? `${e.a},${e.b}` : `${e.b},${e.a}`, e]));
  const streetEdges: Record<string, any> = {};
  edges.forEach((e, i) => { streetEdges["e" + String(i).padStart(5, "0")] = { id: "e" + i, path: [pts[e.a], pts[e.b]], class: e.cls === "main" || e.cls === "street" ? "street" : "lane", tags: e.cls === "main" ? { main: "1" } : {}, widthM: WID[e.cls] }; });
  const blocks: Record<string, any> = {}; let nb = 0, bigFaces = 0, tinyFaces = 0, clipFail = 0;
  // v2: reserved land (castle, worship, yard, green, water, market) and landmark footprints are inputs; blocks exclude them
  const rclips: { bb: number[]; g: any[] }[] = [];
  const bbox = (o: V[]) => [Math.min(...o.map((p) => p[0])), Math.min(...o.map((p) => p[1])), Math.max(...o.map((p) => p[0])), Math.max(...o.map((p) => p[1]))];
  for (const r of inp.reserved ?? []) { const g: any[] = r.poly ? [{ outer: r.poly, holes: r.holes }] : capsules(r.line, r.w / 2, 0.1); rclips.push({ bb: bbox(r.poly ?? r.line), g }); }
  for (const l of inp.landmarks ?? []) rclips.push({ bb: bbox(l.p), g: [{ outer: l.p, holes: [] }] });
  for (const f of faces) {
    const ring = f.map((i) => pts[i]!);
    let A = 0; for (let i = 0; i < ring.length; i++) { const a = ring[i]!, b = ring[(i + 1) % ring.length]!; A += a[0] * b[1] - b[0] * a[1]; } A = Math.abs(A) / 2;
    if (A > 60000) { bigFaces++; continue; } if (A < 150) { tinyFaces++; continue; }
    const bufs = []; for (let i = 0; i < f.length; i++) { const a = f[i]!, b = f[(i + 1) % f.length]!; const e = ek.get(a < b ? `${a},${b}` : `${b},${a}`); if (e) bufs.push(...capsules([pts[a]!, pts[b]!], WID[e.cls]! / 2, 0.1)); }
    const fb = bbox(ring as V[]);
    const rc = rclips.filter((c) => c.bb[0] <= fb[2]! && c.bb[2]! >= fb[0]! && c.bb[1]! <= fb[3]! && c.bb[3]! >= fb[1]!).flatMap((c) => c.g);
    let pieces: any[];
    try { pieces = difference({ outer: ring } as any, ...(bufs as any[]), ...rc); } catch { clipFail++; pieces = difference({ outer: ring } as any, ...(bufs as any[])); }
    for (const p of pieces) {
      let a = 0; const o = p.outer; for (let i = 0; i < o.length; i++) { const u = o[i]!, v = o[(i + 1) % o.length]!; a += u[0] * v[1] - v[0] * u[1]; } if (Math.abs(a) / 2 < 100) continue;
      const id = "b" + String(nb++).padStart(4, "0"); blocks[id] = { id, district: "d0", area: { outer: p.outer, holes: p.holes ?? [] } };
    }
  }
  const model = { blocks, streetEdges, districts: {}, landmarks: { m0: { type: "market", at: inp.market ?? [0, 0] } }, lots: {}, water: {} };
  const r = runSpike(model, { res: 0.5, window: [-330, -330, 330, 330] });
  const inCrop = (p: number[][]): boolean => { let x = 0, y = 0; for (const v of p) { x += v[0]!; y += v[1]!; } x /= p.length; y /= p.length; return Math.abs(x) <= 300 && Math.abs(y) <= 300; };
  const pl = r.plots.filter((p: any) => p.type !== undefined && p.polygon ? inCrop(p.polygon) : true);
  let blockA = 0; for (const b of Object.values<any>(blocks)) { const o = b.area.outer; let cx = 0, cy = 0; for (const v of o) { cx += v[0]; cy += v[1]; } cx /= o.length; cy /= o.length; if (Math.abs(cx) <= 300 && Math.abs(cy) <= 300) { let a = 0; for (let i = 0; i < o.length; i++) { const u = o[i], v = o[(i + 1) % o.length]; a += u[0] * v[1] - v[0] * u[1]; } blockA += Math.abs(a) / 2; } }
  // v2 guard: generated houses never fall on reserved land or landmarks (corner/vertex containment tests on the clip polygons)
  const inRing = (pt: number[], ring: number[][]): boolean => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i]!, b = ring[j]!; if ((a[1]! > pt[1]!) !== (b[1]! > pt[1]!) && pt[0]! < ((b[0]! - a[0]!) * (pt[1]! - a[1]!)) / (b[1]! - a[1]!) + a[0]!) c = !c; } return c; };
  const inPoly = (pt: number[], g: any): boolean => inRing(pt, g.outer) && !(g.holes ?? []).some((h: number[][]) => inRing(pt, h));
  const cross = (a: number[], b: number[], c: number[], d: number[]): boolean => { const o = (p: number[], q: number[], z: number[]) => (q[0]! - p[0]!) * (z[1]! - p[1]!) - (q[1]! - p[1]!) * (z[0]! - p[0]!); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
  const ringsCross = (R: number[][], g: any): boolean => [g.outer, ...(g.holes ?? [])].some((rg: number[][]) => rg.some((p, i) => R.some((q, k) => cross(p, rg[(i + 1) % rg.length]!, q, R[(k + 1) % R.length]!))));
  let dropped = 0;
  r.buildings = r.buildings.filter((b: any) => {
    const R: number[][] = b.rect, bb = bbox(R as any), c = [R.reduce((a, p) => a + p[0]!, 0) / R.length, R.reduce((a, p) => a + p[1]!, 0) / R.length];
    for (const cl of rclips) { if (cl.bb[0]! > bb[2]! || cl.bb[2]! < bb[0]! || cl.bb[1]! > bb[3]! || cl.bb[3]! < bb[1]!) continue;
      for (const g of cl.g) if ([...R, c].some((p) => inPoly(p, g)) || g.outer.some((p: number[]) => inRing(p, R)) || ringsCross(R, g)) { dropped++; return false; } }
    return true;
  });
  const bl = r.buildings.map((b: any) => b.rect.map((p: number[]) => [Math.round(p[0]! * 100) / 100, Math.round(p[1]! * 100) / 100]));
  const res = {
    name, streets: inp.streets, buildings: bl, clipFail, droppedOnReserved: dropped, blockAreaCrop: Math.round(blockA),
    plots: r.plots.length, plotF: q(r.plots.map((p: any) => p.F), 0.5), plotD: q(r.plots.map((p: any) => p.D), 0.5),
    nodes: pts.length, edges: edges.length, faces: faces.length, blocks: nb, bigFaces, tinyFaces, secs: (Date.now() - t0) / 1000,
  };
  writeFileSync(DIR + name + ".out.json", JSON.stringify(res));
  console.log(name, JSON.stringify({ ...res, streets: undefined, buildings: bl.length }));
}
