// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (spike M2/skeletons K1a). Skeleton format: types, normalisation, era filter, geometry helpers.
export type V = [number, number];
export type Cls = "market" | "main" | "street" | "lane" | "path";
export interface SEdge { id: string; cls: Cls; path: V[]; pins: (string | null)[]; since: number; until?: number; widenedAt?: number; bridge?: boolean }
export interface Skeleton {
  id: string; anchors: Record<string, { at: V; optional?: boolean }>;
  edges: SEdge[]; optional: { name: string; needs?: string; since?: number; edges: string[] }[];
}
export const ERAS = [1250, 1600, 1850, 1930];
export const key = (p: V) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
export const dist = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const existsAt = (e: { since?: number; until?: number }, y: number) => (e.since ?? -1e9) <= y && y < (e.until ?? 1e9);

/** Parse the JSON type: vertices [x,y] or [x,y,"anchor"]; split every edge at vertices that are ends of other edges. */
export function load(raw: any, off: Set<string>): Skeleton {
  const dropped = new Set<string>();
  for (const g of raw.optional) if (off.has(g.name)) for (const id of g.edges) dropped.add(id);
  let edges: SEdge[] = raw.edges.filter((e: any) => !dropped.has(e.id)).map((e: any) => ({
    id: e.id, cls: e.cls, since: e.since, until: e.until, widenedAt: e.widenedAt, bridge: e.bridge,
    path: e.path.map((p: any) => [p[0], p[1]] as V), pins: e.path.map((p: any) => (p[2] as string | undefined) ?? null),
  }));
  const ends = new Set<string>();
  for (const e of edges) { ends.add(key(e.path[0]!)); ends.add(key(e.path[e.path.length - 1]!)); }
  const out: SEdge[] = [];
  for (const e of edges) {
    let start = 0, k = 0; const cuts: number[] = [];
    for (let i = 1; i < e.path.length - 1; i++) if (ends.has(key(e.path[i]!))) cuts.push(i);
    if (!cuts.length) { out.push(e); continue; }
    cuts.push(e.path.length - 1);
    for (const c of cuts) {
      out.push({ ...e, id: `${e.id}.${String.fromCharCode(97 + k++)}`, path: e.path.slice(start, c + 1), pins: e.pins.slice(start, c + 1) }); start = c;
    }
  }
  return { id: raw.id, anchors: raw.anchors, edges: out, optional: raw.optional };
}

export function segX(a: V, b: V, c: V, d: V): "none" | "touch" | "cross" {
  const o = (p: V, q: V, r: V) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const o1 = o(a, b, c), o2 = o(a, b, d), o3 = o(c, d, a), o4 = o(c, d, b), E = 1e-9;
  if (((o1 > E && o2 < -E) || (o1 < -E && o2 > E)) && ((o3 > E && o4 < -E) || (o3 < -E && o4 > E))) return "cross";
  const on = (p: V, q: V, r: V, oo: number) => Math.abs(oo) < 1e-6 && Math.min(p[0], q[0]) - 1e-6 <= r[0] && r[0] <= Math.max(p[0], q[0]) + 1e-6 && Math.min(p[1], q[1]) - 1e-6 <= r[1] && r[1] <= Math.max(p[1], q[1]) + 1e-6;
  if (on(a, b, c, o1) || on(a, b, d, o2) || on(c, d, a, o3) || on(c, d, b, o4)) return "touch";
  return "none";
}
export function inPoly(p: V, r: V[]): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i]!, b = r[j]!;
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
export function nearOnRing(p: V, r: V[]): { q: V; d: number } {
  let best = { q: r[0]!, d: 1e18 };
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!, b = r[(i + 1) % r.length]!, dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
    const q: V = [a[0] + t * dx, a[1] + t * dy], d = dist(p, q);
    if (d < best.d) best = { q, d };
  }
  return best;
}
/** Hard validity of a set of edges: planar (touch only at shared end vertices), ends not on other edges' interiors. */
export function planarIssues(edges: { id: string; path: V[] }[]): string[] {
  const bad: string[] = [];
  const segs: { id: string; a: V; b: V; i: number; n: number }[] = [];
  for (const e of edges) for (let i = 0; i + 1 < e.path.length; i++) segs.push({ id: e.id, a: e.path[i]!, b: e.path[i + 1]!, i, n: e.path.length - 1 });
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const s = segs[i]!, t = segs[j]!;
    if (Math.min(s.a[0], s.b[0]) > Math.max(t.a[0], t.b[0]) + 1e-6 || Math.max(s.a[0], s.b[0]) < Math.min(t.a[0], t.b[0]) - 1e-6 ||
        Math.min(s.a[1], s.b[1]) > Math.max(t.a[1], t.b[1]) + 1e-6 || Math.max(s.a[1], s.b[1]) < Math.min(t.a[1], t.b[1]) - 1e-6) continue;
    const r = segX(s.a, s.b, t.a, t.b);
    if (r === "none") continue;
    if (s.id === t.id) { if (Math.abs(s.i - t.i) > 1) bad.push(`${s.id} self`); continue; }
    if (r === "cross") { bad.push(`${s.id}x${t.id}`); continue; }
    // touch: allowed only when it is a shared end vertex of both
    const ea = (p: V, x: typeof s) => (x.i === 0 && dist(p, x.a) < 1e-6) || (x.i === x.n - 1 && dist(p, x.b) < 1e-6);
    const shared = [s.a, s.b].filter((p) => (dist(p, t.a) < 1e-6 || dist(p, t.b) < 1e-6) && ea(p, s) && ea(p, t));
    const touching = [s.a, s.b, t.a, t.b].some((p) => segX(s.a, s.b, p, p) !== "none" && segX(t.a, t.b, p, p) !== "none");
    const collinearOverlap = Math.abs((s.b[0] - s.a[0]) * (t.b[1] - t.a[1]) - (s.b[1] - s.a[1]) * (t.b[0] - t.a[0])) < 1e-9 && !shared.length;
    if (!shared.length || collinearOverlap) bad.push(`${s.id}~${t.id}`); else if (!touching) bad.push(`${s.id}?${t.id}`);
  }
  return bad;
}
