// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (spike M2/skeletons K1a). Fits a plan-type skeleton to a product site and emits StreetInput per era.
// Usage: node fit.ts [type=linear-market]   -> out/K1/<type>/inputs/<site>-<era>.json, out/K1/<type>/report.json
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gen } from "../../../packages/layers/test/sweep.ts";
import { ERAS, existsAt, load, planarIssues, inPoly, nearOnRing, dist, key, type V, type SEdge } from "./skeleton.ts";

const HERE = new URL("./", import.meta.url).pathname;
const TYPE = process.argv[2] ?? "linear-market";
const SITES: [string, string][] = [["town", "s0"], ["walled-town", "s0"], ["river-town", "s0"], ...(process.argv[3] === "5" ? [["town", "s1"], ["town", "s2"]] as [string, string][] : [])];
const R = (p: number[]): V => [Math.round(p[0]! * 10) / 10, Math.round(p[1]! * 10) / 10];
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };

interface Site { name: string; water: V[][]; church?: V; castle?: V; castlePoly?: V[]; churchFp?: V[]; keepout: V[][]; cand: { path: V[]; len: number; bearing: number }[]; yards: V[][]; marketLike: boolean }

function extract(preset: string, seed: string): Site {
  const m: any = gen(preset, seed);
  const lm = Object.values(m.landmarks) as any[];
  const mk = lm.find((l) => l.type === "market" && l.tags?.attractor === "market-main");
  const [cx, cy] = mk.at as V, sh = (p: number[]): V => R([p[0]! - cx, p[1]! - cy]);
  const water: V[][] = [];
  for (const w of Object.values(m.water) as any[]) for (const a of w.area) { const o: V[] = a.outer.map(sh); if (o.some((p) => Math.hypot(p[0], p[1]) < 900)) water.push(o); }
  const nearest = (t: string) => lm.filter((l) => l.type === t && l.footprint).sort((a, b) => Math.hypot(a.at[0] - cx, a.at[1] - cy) - Math.hypot(b.at[0] - cx, b.at[1] - cy))[0];
  const ch = nearest("church"), ca = nearest("castle");
  const keepout: V[][] = [];
  const fp = (l: any): V[] => l.footprint.outer.map(sh);
  if (ch) keepout.push(fp(ch)); if (ca) keepout.push(fp(ca));
  // street graph without lanes/plaza: Dijkstra from the node nearest the market to every leaf; route candidates
  const es = (Object.values(m.streetEdges) as any[]).filter((e) => e.class !== "lane");
  const nodes = new Map<string, V>(); const adj = new Map<string, { to: string; w: number; path: V[] }[]>();
  const nk = (p: number[]) => `${Math.round(p[0]!)},${Math.round(p[1]!)}`;
  for (const e of es) {
    const p: V[] = e.path.map(sh), a = nk(e.path[0]), b = nk(e.path[e.path.length - 1]);
    nodes.set(a, p[0]!); nodes.set(b, p[p.length - 1]!);
    let w = 0; for (let i = 1; i < p.length; i++) w += dist(p[i - 1]!, p[i]!);
    (adj.get(a) ?? adj.set(a, []).get(a)!).push({ to: b, w, path: p });
    (adj.get(b) ?? adj.set(b, []).get(b)!).push({ to: a, w, path: [...p].reverse() });
  }
  let src = ""; let bd = 1e18; for (const [k, p] of nodes) { const d = Math.hypot(p[0], p[1]); if (d < bd) { bd = d; src = k; } }
  const D = new Map<string, number>([[src, 0]]), prev = new Map<string, { from: string; path: V[] }>(), done = new Set<string>();
  for (;;) {
    let u = "", du = 1e18; for (const [k, d] of [...D].sort((x, y) => (x[0] < y[0] ? -1 : 1))) if (!done.has(k) && d < du) { du = d; u = k; }
    if (!u) break; done.add(u);
    for (const e of adj.get(u) ?? []) if (du + e.w < (D.get(e.to) ?? 1e18)) { D.set(e.to, du + e.w); prev.set(e.to, { from: u, path: e.path }); }
  }
  const cand: Site["cand"] = [];
  for (const [k, p] of [...nodes].sort((x, y) => (x[0] < y[0] ? -1 : 1))) {
    if ((adj.get(k)?.length ?? 0) !== 1 || !done.has(k) || k === src || Math.hypot(p[0], p[1]) < 110) continue;
    let pts: V[] = [], c = k; while (c !== src) { const pr = prev.get(c)!; pts = [...pr.path.slice(0, -1), ...pts]; c = pr.from; }
    pts = [[0, 0], ...pts, p];
    let len = 0; for (let i = 1; i < pts.length; i++) len += dist(pts[i - 1]!, pts[i]!);
    // bearing at ~150 m along
    let acc = 0, q = pts[pts.length - 1]!; for (let i = 1; i < pts.length; i++) { acc += dist(pts[i - 1]!, pts[i]!); if (acc > 150) { q = pts[i]!; break; } }
    cand.push({ path: pts, len, bearing: Math.atan2(q[1], q[0]) });
  }
  return { name: `${preset}-${seed}`, water, church: ch ? (ch.at.map((v: number, i: number) => v - [cx, cy][i]!) as V) : undefined, castle: ca ? (ca.at.map((v: number, i: number) => v - [cx, cy][i]!) as V) : undefined,
    castlePoly: ca ? fp(ca) : undefined, churchFp: ch ? fp(ch) : undefined, keepout, cand, yards: [], marketLike: true };
}

// ---- spine: two routes with the largest angular separation, extended straight to 450 m, Chaikin-smoothed, resampled
const norm = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
function legTo450(pts: V[]): { leg: V[]; real: number } {   // origin -> far, trimmed to 450 m or extended along the last direction
  const out: V[] = [pts[0]!]; let acc = 0, real = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = dist(pts[i - 1]!, pts[i]!);
    if (acc + d >= 450) { const t = (450 - acc) / d; out.push([pts[i - 1]![0] + t * (pts[i]![0] - pts[i - 1]![0]), pts[i - 1]![1] + t * (pts[i]![1] - pts[i - 1]![1])]); return { leg: out, real: 450 }; }
    acc += d; out.push(pts[i]!);
  }
  real = acc;
  // extend along the mean direction of the last ~60 m
  let j = out.length - 1; while (j > 0 && dist(out[j]!, out[out.length - 1]!) < 60) j--;
  const a = out[j]!, b = out[out.length - 1]!, L = dist(a, b) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  out.push([b[0] + ux * (450 - acc), b[1] + uy * (450 - acc)]);
  return { leg: out, real };
}
const chaikin = (p: V[], n: number): V[] => { for (let k = 0; k < n; k++) { const o: V[] = [p[0]!]; for (let i = 0; i + 1 < p.length; i++) { const a = p[i]!, b = p[i + 1]!; o.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]); } o.push(p[p.length - 1]!); p = o; } return p; };
function resample(p: V[], h: number): V[] {
  const o: V[] = [p[0]!]; let carry = 0;
  for (let i = 1; i < p.length; i++) { let a = o[o.length - 1]!; const b = p[i]!; let d = dist(a, b); while (d >= h) { const t = h / d; a = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; o.push(a); d = dist(a, b); } void carry; }
  return o;
}

interface Spine { P: V[]; N: V[]; s0: number; h: number; real: [number, number] }
function buildSpine(site: Site): Spine {
  const c = [...site.cand]; if (c.length < 2) throw new Error(`${site.name}: ${c.length} route candidates`);
  let best: [number, number] | null = null, bs = -1e9;
  for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) {
    const sep = Math.abs(norm(c[i]!.bearing - c[j]!.bearing)) * 180 / Math.PI, sc = sep + Math.min(c[i]!.len, 450) / 30 + Math.min(c[j]!.len, 450) / 30;
    if (sc > bs) { bs = sc; best = [i, j]; }
  }
  const A = legTo450(c[best![0]]!.path), B = legTo450(c[best![1]]!.path);
  // gate:W = leg A end (x = -450), gate:E = leg B end
  const line = [...A.leg.slice().reverse(), ...B.leg.slice(1)];
  let sm = resample(chaikin(line, 3), 4);
  for (let pass = 0; pass < 6; pass++) sm = sm.map((_, i) => { if (i === 0 || i === sm.length - 1) return sm[i]!; let x = 0, y = 0, n = 0; for (let k = -15; k <= 15; k++) { const j = i + k; if (j < 0 || j >= sm.length) continue; x += sm[j]![0]; y += sm[j]![1]; n++; } return [x / n, y / n] as V; });
  // s=0 at the point nearest the origin
  let i0 = 0, bd = 1e18; sm.forEach((p, i) => { const d = Math.hypot(p[0], p[1]); if (d < bd) { bd = d; i0 = i; } });
  const h = 4, N: V[] = sm.map((_, i) => { const a = sm[Math.max(0, i - 4)]!, b = sm[Math.min(sm.length - 1, i + 4)]!, L = dist(a, b) || 1; return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L] as V; });
  // smooth normals (+-40 m)
  const Ns: V[] = N.map((_, i) => { let x = 0, y = 0, n = 0; for (let k = -10; k <= 10; k++) { const q = N[Math.max(0, Math.min(N.length - 1, i + k))]!; x += q[0]; y += q[1]; n++; } const L = Math.hypot(x, y) || 1; return [x / L, y / L] as V; });
  return { P: sm, N: Ns, s0: i0, h, real: [A.real, B.real] };
}
function spineAt(sp: Spine, s: number): { p: V; n: V } {
  const f = sp.s0 + s / sp.h, i = Math.max(0, Math.min(sp.P.length - 2, Math.floor(f))), t = Math.max(0, Math.min(1, f - i));
  const a = sp.P[i]!, b = sp.P[i + 1]!, na = sp.N[i]!, nb = sp.N[i + 1]!;
  let nx = na[0] + t * (nb[0] - na[0]), ny = na[1] + t * (nb[1] - na[1]); const L = Math.hypot(nx, ny) || 1;
  let p: V = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
  if (f < 0 || f > sp.P.length - 1) { const e = f < 0 ? 0 : sp.P.length - 1, o = (f < 0 ? f : f - (sp.P.length - 1)) * sp.h, tn: V = [-sp.N[e]![1], sp.N[e]![0]]; p = [sp.P[e]![0] + o * tn[0], sp.P[e]![1] + o * tn[1]]; nx = sp.N[e]![0]; ny = sp.N[e]![1]; }
  return { p, n: [nx / L, ny / L] };
}

// ---- fit
interface Fit { map: (q: V, pin?: string | null) => V; report: Record<string, any> }
function makeFit(site: Site, sp: Spine, anchors: Record<string, { at: V }>, bw?: { x0: number; x1: number; a: number; b: number; fx: number }): Fit {
  let best: { fx: number; fy: number; err: number } | null = null;
  const wx = (x: number) => { if (!bw) return x; const u = x; if (u <= 0) return x; return u <= bw.x0 ? u * bw.a / bw.x0 : u <= bw.x1 ? bw.a + (u - bw.x0) * (bw.b - bw.a) / (bw.x1 - bw.x0) : bw.b + (u - bw.x1); };
  const base = (fx: number, fy: number) => (q: V): V => { const s = fx * wx(q[0]), n = fy * q[1], r = spineAt(sp, s); return [r.p[0] + n * r.n[0], r.p[1] + n * r.n[1]]; };
  for (const fx of bw ? [bw.fx] : [1, -1]) for (const fy of [1, -1]) {
    const m0 = base(fx, fy); let err = 0;
    if (site.church) err += dist(m0(anchors["church"]!.at), site.church);
    if (site.castle) err += 0.5 * dist(m0(anchors["castle"]!.at), site.castle);
    if (!best || err < best.err - 1e-9) best = { fx, fy, err };
  }
  const m0 = base(best!.fx, best!.fy);
  const A: { name: string; at: V; R: V; sig: number }[] = [];
  const rep: Record<string, any> = { flipX: best!.fx < 0, flipY: best!.fy < 0, "gate:W": { realRouteM: Math.round(sp.real[best!.fx > 0 ? 0 : 1]), extrapolatedM: Math.round(450 - sp.real[best!.fx > 0 ? 0 : 1]) },
    "gate:E": { realRouteM: Math.round(sp.real[best!.fx > 0 ? 1 : 0]), extrapolatedM: Math.round(450 - sp.real[best!.fx > 0 ? 1 : 0]) }, market: { residualM: 0 } };
  for (const [nm, pos, sig] of [["church", site.church, 90], ["castle", site.castle, 110]] as const) {
    if (!pos) { rep[nm] = "no such feature on the site"; continue; }
    const mp = m0(anchors[nm]!.at), R: V = [pos[0] - mp[0], pos[1] - mp[1]];
    A.push({ name: nm, at: anchors[nm]!.at, R, sig }); rep[nm] = { residualM: Math.round(Math.hypot(R[0], R[1])) };
  }
  const obst = site.keepout.length || site.water.length;
  const map = (q: V, pin?: string | null): V => {
    let p = m0(q), dx = 0, dy = 0, wsum = 0;
    for (const a of A) {
      let w = pin === a.name ? (Math.hypot(a.R[0], a.R[1]) > 100 ? 0.5 : 1) : Math.exp(-0.5 * ((q[0] - a.at[0]) ** 2 + (q[1] - a.at[1]) ** 2) / (a.sig * a.sig)) * Math.min(1, Math.abs(q[1]) / 50);
      w = Math.min(w, 1 - wsum); wsum += w; dx += w * a.R[0]; dy += w * a.R[1];
    }
    p = [p[0] + dx, p[1] + dy];
    return p;
  };
  void obst;
  return { map, report: rep };
}

// ---- bending away from water / keep-out (free vertices only, position-only so shared vertices stay shared)
function bend(p: V, site: Site, mw = 10, mk = 5, flex = 45): V {
  let q = p;
  for (const [rings, m] of [[site.water, mw], [site.keepout, mk]] as [V[][], number][]) for (const r of rings) {
    const near = nearOnRing(q, r), inside = inPoly(q, r);
    if (!inside && near.d >= m) continue;
    const dir: V = inside ? [near.q[0] - q[0], near.q[1] - q[1]] : [q[0] - near.q[0], q[1] - near.q[1]];
    const L = Math.hypot(dir[0], dir[1]) || 1; const u: V = [dir[0] / L, dir[1] / L];
    const t = inside ? near.d + m : m - near.d, cand: V = [q[0] + u[0] * t, q[1] + u[1] * t];
    if (dist(cand, p) <= flex) q = cand;
  }
  return [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10];
}
const badAt = (p: V, site: Site, m = 6) => site.water.some((r) => inPoly(p, r) || nearOnRing(p, r).d < m);

function run() {
  const raw = JSON.parse(readFileSync(`${HERE}types/${TYPE}.json`, "utf8"));
  const outDir = `${HERE}out/K1/${TYPE}/`; mkdirSync(`${outDir}inputs`, { recursive: true });
  const report: any = {};
  for (const [preset, seed] of SITES) {
    const site = extract(preset, seed), name = site.name;
    const off = new Set<string>(); const fired: Record<string, boolean> = {};
    for (const g of raw.optional) {
      const on = g.needs === "castle" ? !!site.castle : hash(`${name}/${g.name}`) < 0.75;
      fired[g.name] = on; if (!on) off.add(g.name);
    }
    const sk = load(raw, off), sp = buildSpine(site);
    let bw: { x0: number; x1: number; a: number; b: number; fx: number } | undefined;
    if (raw.fit?.bridge) {
      // find the first water run along the spine on either side, 50..420 m from the market
      const found: { fx: number; a: number; b: number }[] = [];
      for (const fx of [1, -1]) {
        let a = -1, b = -1;
        for (let s = 40; s <= 440; s += 2) { const p = spineAt(sp, fx * s).p; if (badAt(p, site, 0)) { if (a < 0) a = s; b = s; } else if (a >= 0 && s - b > 30) break; }
        if (a >= 50) found.push({ fx, a: a - 40, b: b + 40 });
      }
      found.sort((x, y) => x.a - y.a);
      if (!found.length || found[0]!.b > 440) { report[name] = { notApplicable: "no river crossing on the spine within 50-440 m" }; console.log(name, "bridge: not applicable"); continue; }
      bw = { x0: raw.fit.bridge[0], x1: raw.fit.bridge[1], ...found[0]! };
    }
    const fit = makeFit(site, sp, sk.anchors, bw);
    if (bw) for (const e of sk.edges) if (e.cls === "main") { // subdivide long main/bridge segments so the warp follows the curved spine (bridge types only)
      const np: V[] = [], nn: (string | null)[] = [];
      for (let i = 0; i < e.path.length; i++) { if (i) { const a = e.path[i - 1]!, b = e.path[i]!, n = Math.ceil(dist(a, b) / 12); for (let k = 1; k < n; k++) { np.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); nn.push(null); } } np.push(e.path[i]!); nn.push(e.pins[i]!); }
      e.path = np; e.pins = nn;
    }
    const spineKeys = new Set<string>(); for (const e of sk.edges) if (e.cls === "main" || e.cls === "market") for (const p of e.path) spineKeys.add(key(p));
    const issues: string[] = [];
    // warp + bend
    let warped = sk.edges.map((e) => ({ ...e, path: e.path.map((q, i) => { const w = fit.map(q, e.pins[i]); return spineKeys.has(key(q)) ? [Math.round(w[0] * 10) / 10, Math.round(w[1] * 10) / 10] as V : bend(w, site); }) }));
    // clip by water: keep runs of good samples; the piece ids get a suffix
    const pieces: SEdge[] = [];
    for (const e of warped) {
      let runs: V[][] = [], cur: V[] = [];
      for (let i = 0; i + 1 < e.path.length; i++) {
        const a = e.path[i]!, b = e.path[i + 1]!, n = Math.max(1, Math.ceil(dist(a, b) / 3));
        for (let k = 0; k <= n; k++) {
          const t = k / n, p: V = k === 0 ? a : k === n ? b : [Math.round((a[0] + t * (b[0] - a[0])) * 10) / 10, Math.round((a[1] + t * (b[1] - a[1])) * 10) / 10];
          if (!badAt(p, site)) { if (k === 0 || k === n || !cur.length) { if (!cur.length || dist(cur[cur.length - 1]!, p) > 1e-9) cur.push(p); } }
          else { if (cur.length) runs.push(cur); cur = []; }
        }
      }
      if (cur.length) runs.push(cur);
      runs = runs.filter((r) => r.length > 1 && r.reduce((s, p, i) => s + (i ? dist(r[i - 1]!, p) : 0), 0) > 10);
      if (e.bridge) { pieces.push(e); continue; }
      if (runs.length === 1 && runs[0]!.length === e.path.length) { pieces.push({ ...e, path: runs[0]! }); continue; }
      if (runs.length) issues.push(`${e.id}: water cut into ${runs.length} piece(s)`); else issues.push(`${e.id}: dropped (on water)`);
      runs.forEach((r, k) => pieces.push({ ...e, id: `${e.id}~${k}`, path: r, pins: r.map(() => null) }));
    }
    // planarity: drop later/lower-priority edge of each crossing until clean
    const pri = (e: SEdge) => ({ main: 0, market: 0, street: 1, lane: 2, path: 3 }[e.cls] * 10000 + e.since);
    let cur = pieces;
    for (let it = 0; it < 60; it++) {
      const bad = planarIssues(cur); if (!bad.length) break;
      let rest = bad[0]!; const ids: string[] = []; for (const id of cur.map((e) => e.id).sort((a, b) => b.length - a.length)) if (rest.includes(id)) { ids.push(id); rest = rest.replace(id, "#"); }
      const cands = cur.filter((e) => ids.includes(e.id)).sort((a, b) => pri(b) - pri(a));
      if (!cands.length) { console.log("UNPARSED", bad[0]); break; }
      const drop = cands[0]!; issues.push(`${drop.id}: dropped (crosses ${ids.filter((i) => i !== drop.id).join(",")})`); cur = cur.filter((e) => e !== drop);
    }
    // keep the component connected to the market
    const vm = new Map<string, string[]>(); for (const e of cur) for (const p of [e.path[0]!, e.path[e.path.length - 1]!]) (vm.get(key(p)) ?? vm.set(key(p), []).get(key(p))!).push(e.id);
    const seen = new Set<string>(), q = cur.filter((e) => e.cls === "market").map((e) => e.id);
    while (q.length) { const id = q.pop()!; if (seen.has(id)) continue; seen.add(id); const e = cur.find((x) => x.id === id)!; for (const p of [e.path[0]!, e.path[e.path.length - 1]!]) for (const o of vm.get(key(p)) ?? []) if (!seen.has(o)) q.push(o); }
    for (const e of cur) if (!seen.has(e.id)) issues.push(`${e.id}: dropped (disconnected from market)`);
    cur = cur.filter((e) => seen.has(e.id));
    // reserved land and landmarks for the output
    const chain = (pre: string): V[] | null => { const ps = cur.filter((e) => e.id === pre || e.id.startsWith(pre + ".")).sort((a, b) => (a.id < b.id ? -1 : 1)); if (!ps.length) return null; let o: V[] = [...ps[0]!.path]; for (const e of ps.slice(1)) { if (dist(o[o.length - 1]!, e.path[0]!) > 1e-6) return null; o = [...o, ...e.path.slice(1)]; } return o; };
    const mn = chain("mktN"), ms = chain("mktS");
    const reserved: any[] = site.water.map((o) => ({ kind: "water", poly: { outer: o, holes: [] } }));
    if (mn && ms && dist(mn[0]!, ms[0]!) < 1e-6 && dist(mn[mn.length - 1]!, ms[ms.length - 1]!) < 1e-6) {
      const ring = [...mn, ...[...ms].reverse().slice(1, -1)];
      reserved.push({ kind: "market", poly: { outer: ring, holes: [] } });
    } else issues.push("market ring incomplete: no reserved market polygon");
    if (site.castlePoly) reserved.push({ kind: "castle", poly: { outer: site.castlePoly, holes: [] } });
    const landmarks = site.churchFp ? [{ kind: "church", footprint: site.churchFp }] : [];
    // edges crossing landmarks (report only)
    let overLm = 0; for (const e of cur) for (const r of [...site.keepout]) if (e.path.some((p) => inPoly(p, r))) overLm++;
    const perEra: any = {}, files: string[] = [];
    for (const y of ERAS) {
      const edges = cur.filter((e) => existsAt(e, y)).map((e) => ({ id: e.id, cls: e.cls, path: e.path, since: e.since, ...(e.until !== undefined ? { until: e.until } : {}), ...(e.widenedAt !== undefined ? { widenedAt: e.widenedAt } : {}), ...(e.bridge ? { bridge: true } : {}) }));
      // StreetInput at era y holds the edges existing then (34e filter done here)
      const input = { edges, market: [0, 0] as V, reserved, landmarks, era: { from: 1000, to: y } };
      const f = `${outDir}inputs/${name}-${y}.json`; writeFileSync(f, JSON.stringify(input)); files.push(f);
      const L = edges.reduce((s, e) => s + e.path.reduce((t, p, i) => t + (i ? dist(e.path[i - 1]!, p) : 0), 0), 0);
      perEra[y] = { edges: edges.length, lengthM: Math.round(L) };
      // hard validity
      const pl = planarIssues(edges); const onWater = edges.filter((e) => !(e as any).bridge && e.path.some((p) => badAt(p, site, 0))).map((e) => e.id);
      perEra[y].planarIssues = pl.length; perEra[y].onWater = onWater.length;
    }
    // era nesting
    let nest = 0;
    for (let i = 0; i + 1 < ERAS.length; i++) {
      const a = JSON.parse(readFileSync(`${outDir}inputs/${name}-${ERAS[i]}.json`, "utf8")), b = JSON.parse(readFileSync(`${outDir}inputs/${name}-${ERAS[i + 1]}.json`, "utf8"));
      const bi = new Set<string>(b.edges.map((e: any) => e.id));
      for (const e of a.edges) if (!bi.has(e.id) && !(e.until !== undefined && e.until <= ERAS[i + 1]!)) nest++;
    }
    report[name] = { bridgeWarp: bw, fit: fit.report, optionalFired: fired, perEra, nestingViolations: nest, edgesOverLandmark: overLm, issues };
    writeFileSync(`${outDir}${name}-cur.json`, JSON.stringify(cur.map((e) => ({ id: e.id, cls: e.cls, since: e.since, until: e.until, path: e.path }))));
    writeFileSync(`${outDir}${name}-site.json`, JSON.stringify({ water: site.water, church: site.church, castle: site.castle, spine: sp.P.filter((_, i) => i % 5 === 0) }));
  }
  writeFileSync(`${outDir}report.json`, JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report, null, 1));
}
run();
