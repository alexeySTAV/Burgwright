// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (spike M2/oracle O2b helper). Plane geometry: clip, polygon cut, planarize.
export type V = [number, number];
export const rnd = (x: number) => Math.round(x * 100) / 100;
export const dist = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function inPoly(p: V, r: V[]): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i]!, b = r[j]!;
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
export const inArea = (p: V, o: V[], holes: V[][]) => inPoly(p, o) && !holes.some((h) => inPoly(p, h));

/** Liang-Barsky against axis box [x0,x1]x[y0,y1]; returns clipped segment or null. */
export function clipBox(a: V, b: V, x0: number, y0: number, x1: number, y1: number): [V, V] | null {
  let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]] as [number, number][]) {
    if (p === 0) { if (q < 0) return null; } else { const r = q / p; if (p < 0) { if (r > t1) return null; t0 = Math.max(t0, r); } else { if (r < t0) return null; t1 = Math.min(t1, r); } }
  }
  if (t1 <= t0) return null;
  return [[rnd(a[0] + t0 * dx), rnd(a[1] + t0 * dy)], [rnd(a[0] + t1 * dx), rnd(a[1] + t1 * dy)]];
}

/** parameters t in (0,1) where segment ab crosses ring edges */
function ringCuts(a: V, b: V, ring: V[]): number[] {
  const ts: number[] = [];
  for (let i = 0; i < ring.length; i++) {
    const c = ring[i]!, d = ring[(i + 1) % ring.length]!;
    const t = segT(a, b, c, d); if (t !== null) ts.push(t);
  }
  return ts;
}
function segT(a: V, b: V, c: V, d: V): number | null {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
  return t > 1e-9 && t < 1 - 1e-9 && u >= 0 && u <= 1 ? t : null;
}
/** split ab by an area (outer, holes); returns pieces outside and the length inside, with flags marking cut ends */
export function cutArea(a: V, b: V, o: V[], holes: V[][]): { out: { a: V; b: V; fa: boolean; fb: boolean }[]; inside: number } {
  const ts = [0, ...[o, ...holes].flatMap((r) => ringCuts(a, b, r)).sort((x, y) => x - y), 1];
  const out: { a: V; b: V; fa: boolean; fb: boolean }[] = []; let inside = 0;
  const P = (t: number): V => [rnd(a[0] + t * (b[0] - a[0])), rnd(a[1] + t * (b[1] - a[1]))];
  for (let i = 0; i + 1 < ts.length; i++) {
    const t0 = ts[i]!, t1 = ts[i + 1]!; if (t1 - t0 < 1e-9) continue;
    const m = P((t0 + t1) / 2), p = P(t0), q = P(t1);
    if (inArea(m, o, holes)) inside += dist(p, q);
    else {
      const last = out[out.length - 1];
      if (last && dist(last.b, p) < 0.02) { last.b = q; last.fb = t1 < 1; } else out.push({ a: p, b: q, fa: t0 > 0, fb: t1 < 1 });
    }
  }
  return { out, inside };
}

export function projSeg(p: V, a: V, b: V): { q: V; d: number; t: number } {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  const q: V = [a[0] + t * dx, a[1] + t * dy];
  return { q, d: dist(p, q), t };
}

export interface E { a: V; b: V; cls: string; id?: number }
/** Planarize: split at proper crossings and T-touches, merge vertices by 0.01 m key, drop zero/duplicate edges. */
export function planarize(es: E[]): { verts: V[]; edges: { a: number; b: number; cls: string }[]; splits: number } {
  const n = es.length, cuts: V[][] = es.map(() => []); let splits = 0;
  const bb = es.map((e) => [Math.min(e.a[0], e.b[0]) - 0.05, Math.min(e.a[1], e.b[1]) - 0.05, Math.max(e.a[0], e.b[0]) + 0.05, Math.max(e.a[1], e.b[1]) + 0.05]);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const A = bb[i]!, B = bb[j]!; if (A[2]! < B[0]! || B[2]! < A[0]! || A[3]! < B[1]! || B[3]! < A[1]!) continue;
    const e = es[i]!, f = es[j]!, t = segT(e.a, e.b, f.a, f.b), u = segT(f.a, f.b, e.a, e.b);
    if (t !== null && u !== null) { const p: V = [rnd(e.a[0] + t * (e.b[0] - e.a[0])), rnd(e.a[1] + t * (e.b[1] - e.a[1]))]; cuts[i]!.push(p); cuts[j]!.push(p); splits++; continue; }
    for (const [k, g, o] of [[i, e, f], [j, f, e]] as [number, E, E][]) for (const p of [o.a, o.b]) {
      if (dist(p, g.a) < 0.02 || dist(p, g.b) < 0.02) continue;
      if (projSeg(p, g.a, g.b).d < 0.03) { cuts[k]!.push(p); splits++; }
    }
  }
  const idx = new Map<string, number>(), verts: V[] = [], edges = new Map<string, { a: number; b: number; cls: string }>();
  const id = (p: V) => { const k = `${p[0].toFixed(2)},${p[1].toFixed(2)}`; let v = idx.get(k); if (v === undefined) { v = verts.length; verts.push([rnd(p[0]), rnd(p[1])]); idx.set(k, v); } return v; };
  es.forEach((e, i) => {
    const pts = [...new Set(cuts[i]!.map((p) => p.join()))].map((s) => s.split(",").map(Number) as V).sort((p, q) => dist(e.a, p) - dist(e.a, q));
    const ch = [e.a, ...pts, e.b];
    for (let k = 0; k + 1 < ch.length; k++) { const a = id(ch[k]!), b = id(ch[k + 1]!); if (a === b) continue; const key = a < b ? `${a}-${b}` : `${b}-${a}`; if (!edges.has(key)) edges.set(key, { a, b, cls: e.cls }); else if (e.cls === "market") edges.get(key)!.cls = "market"; }
  });
  return { verts, edges: [...edges.values()], splits };
}
