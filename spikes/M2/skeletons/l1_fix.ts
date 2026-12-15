// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (spike M2/skeletons L1). Post-process the 5 S1 product street graphs: (1) irregular path/lane cut-throughs,
// (2) bend free vertices around reserved land / landmarks / water, (3) market-place boundary as `market` edges. Runs burgage() before/after.
// Usage: node spikes/M2/skeletons/l1_fix.ts   (reads scratch/oracle-in/S1-*.json, writes out/L1/)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { streamFor } from "@burgwright/core";
import { burgage } from "../../../packages/layers/src/shared/burgage/index.ts";
import type { StreetInput } from "../../../packages/layers/src/shared/burgage/index.ts";
type V = [number, number];
type E = { id: string; cls: "market" | "main" | "street" | "lane" | "path"; path: V[] };
const ROOT = new URL("../../../", import.meta.url).pathname, OUT = `${ROOT}spikes/M2/skeletons/out/L1/`;
const NAMES = ["S1-town", "S1-walled-town", "S1-river-town", "S1-W2c", "S1-F3c"];
const GAP: [number, number] = [Number(process.env.L1_G0 ?? 20), Number(process.env.L1_G1 ?? 60)], ACCEPT = Number(process.env.L1_ACC ?? 1), MAXRAY = Number(process.env.L1_MAX ?? 220), MINRAY = 14;
const r2 = (x: number) => Math.round(x * 100) / 100, P = (p: number[]): V => [r2(p[0]!), r2(p[1]!)];
const key = (p: V) => `${p[0]},${p[1]}`, dist = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function rng(s: string) { let h = 1779033703; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 3432918353), h = (h << 13) | (h >>> 19); let a = h >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function inPoly(p: V, r: V[]) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i]!, b = r[j]!; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function nearOnSeg(p: V, a: V, b: V): { q: V; t: number } { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy; let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t)); return { q: [a[0] + t * dx, a[1] + t * dy], t }; }
function nearOnRing(p: V, r: V[], closed = true) { let best = { d: Infinity, q: r[0]!, i: 0, t: 0 }; const n = closed ? r.length : r.length - 1; for (let i = 0; i < n; i++) { const { q, t } = nearOnSeg(p, r[i]!, r[(i + 1) % r.length]!); const d = dist(p, q); if (d < best.d) best = { d, q, i, t }; } return best; }
function segHit(o: V, d: V, a: V, b: V): number | null { // ray o + s*d (|d|=1) vs segment ab -> s
  const ex = b[0] - a[0], ey = b[1] - a[1], den = d[0] * ey - d[1] * ex; if (Math.abs(den) < 1e-9) return null;
  const s = ((a[0] - o[0]) * ey - (a[1] - o[1]) * ex) / den, u = ((a[0] - o[0]) * d[1] - (a[1] - o[1]) * d[0]) / den; return s > 1e-6 && u >= 0 && u <= 1 ? s : null; }
function segSeg(a: V, b: V, c: V, d: V) { const o = (p: V, q: V, r: V) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; }

type Obst = { kind: string; outer: V[]; holes: V[][] };
function load(name: string) {
  const W = JSON.parse(readFileSync(`${ROOT}scratch/oracle-in/${name}.json`, "utf8"));
  const edges: E[] = W.streets.map((s: any, i: number) => ({ id: `${name}-e${i}`, cls: s.cls, path: s.pl.map(P) }));
  const obst: Obst[] = [];
  for (const r of W.reserved) {
    if (r.poly) obst.push({ kind: r.kind, outer: r.poly.map(P), holes: (r.holes ?? []).map((h: any) => h.map(P)) });
    else obst.push({ kind: "wall", outer: [], holes: [], ...{ line: r.line.map(P) } } as any);
  }
  const lms = W.landmarks.map((l: any) => ({ kind: l.kind, footprint: l.p.map(P) as V[] }));
  return { edges, obst, lms };
}
const polyArea = (r: V[]) => r.reduce((s, p, i) => s + (p[0] * r[(i + 1) % r.length]![1] - r[(i + 1) % r.length]![0] * p[1]), 0) / 2;
const ccw = (r: V[]) => (polyArea(r) < 0 ? [...r].reverse() : r);
function toInput(edges: E[], obst: Obst[], lms: { kind: string; footprint: V[] }[]): StreetInput {
  const reserved: StreetInput["reserved"] = [];
  for (const o of obst) {
    if ((o as any).line) reserved.push({ kind: "wall", line: (o as any).line, width: 3.5 });
    else reserved.push({ kind: o.kind as any, poly: { outer: ccw(o.outer), holes: o.holes } });
  }
  return { edges: edges.map((e) => ({ id: e.id, cls: e.cls, path: e.path })), market: [0, 0], reserved, landmarks: lms.map((l) => ({ kind: l.kind, footprint: ccw(l.footprint) })), era: { from: 1100 } };
}
const solid = (obst: Obst[], lms: { footprint: V[] }[]) => [...obst.filter((o) => o.outer.length).map((o) => ({ kind: o.kind, ring: o.outer })), ...lms.map((l) => ({ kind: "lm", ring: l.footprint }))];

// ---- (2) bend ----
function densify(edges: E[]) { for (const e of edges) { const out: V[] = [e.path[0]!]; for (let i = 1; i < e.path.length; i++) { const a = e.path[i - 1]!, b = e.path[i]!, n = Math.ceil(dist(a, b) / 22); for (let k = 1; k <= n; k++) out.push(k === n ? b : P([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n])); } e.path = out; } }
function bend(edges: E[], obst: Obst[], lms: { footprint: V[] }[], R: () => number) {
  const cnt = new Map<string, number>();
  for (const e of edges) { const ks = new Set(e.path.map(key)); for (const k of ks) cnt.set(k, (cnt.get(k) ?? 0) + 1); cnt.set(key(e.path[0]!), (cnt.get(key(e.path[0]!)) ?? 0) + 5); cnt.set(key(e.path[e.path.length - 1]!), (cnt.get(key(e.path[e.path.length - 1]!)) ?? 0) + 5); }
  const water = obst.filter((o) => o.kind === "water" && o.outer.length);
  const sol = solid(obst, lms);
  let moved = 0, pushed = 0, frozen = 0;
  for (const e of edges) {
    const mids = e.path.slice(1).map((q, i) => [(q[0] + e.path[i]![0]) / 2, (q[1] + e.path[i]![1]) / 2] as V);
    if (mids.some((m) => water.some((w) => inPoly(m, w.outer)))) { frozen++; continue; } // bridge: keep as given
    const A = 3 + R() * 4, l1 = 70 + R() * 50, l2 = 35 + R() * 20, f1 = R() * 6.28, f2 = R() * 6.28;
    let s = 0; const cum = [0]; for (let i = 1; i < e.path.length; i++) cum.push((s += dist(e.path[i - 1]!, e.path[i]!)));
    const tot = s, np = e.path.map((p) => [...p] as V);
    for (let i = 1; i < e.path.length - 1; i++) {
      if ((cnt.get(key(e.path[i]!)) ?? 0) > 1) continue;
      const a = e.path[i - 1]!, b = e.path[i + 1]!, tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / tl, ny = (b[0] - a[0]) / tl;
      const taper = Math.min(1, cum[i]! / 20, (tot - cum[i]!) / 20), d = A * taper * (0.6 * Math.sin((2 * Math.PI * cum[i]!) / l1 + f1) + 0.4 * Math.sin((2 * Math.PI * cum[i]!) / l2 + f2));
      np[i] = [e.path[i]![0] + nx * d, e.path[i]![1] + ny * d]; moved++;
    }
    for (let it = 0; it < 3; it++) {
      for (let i = 1; i < np.length - 1; i++) {
        if ((cnt.get(key(e.path[i]!)) ?? 0) > 1) continue;
        let p = np[i]!;
        for (const o of sol) {
          const inside = inPoly(p, o.ring), nr = nearOnRing(p, o.ring), c = o.kind === "water" ? 4 : 6;
          if (inside && nr.d > 12 && o.kind === "water") continue;
          if ((inside && nr.d <= 12) || (!inside && nr.d < c)) { const dx = (inside ? -1 : 1) * (p[0] - nr.q[0]), dy = (inside ? -1 : 1) * (p[1] - nr.q[1]), l = Math.hypot(dx, dy) || 1; p = [nr.q[0] + (dx / l) * c, nr.q[1] + (dy / l) * c]; pushed++; }
        }
        np[i] = p;
      }
      for (let i = 1; i < np.length - 1; i++) if ((cnt.get(key(e.path[i]!)) ?? 0) <= 1) np[i] = [(np[i]![0] * 2 + np[i - 1]![0] + np[i + 1]![0]) / 4, (np[i]![1] * 2 + np[i - 1]![1] + np[i + 1]![1]) / 4];
    }
    e.path = np.map(P);
  }
  return { moved, pushed, frozen };
}

// ---- (3) market edges ----
function marketEdges(edges: E[], obst: Obst[], lms: { footprint: V[] }[]) {
  const mk = obst.find((o) => o.kind === "market" && o.outer.length)!; const ring = ccw(mk.outer);
  const marks: { i: number; t: number; pt: V }[] = [];
  const snapped = new Map<string, V>();
  const ends = new Set<string>(); for (const e of edges) { ends.add(key(e.path[0]!)); ends.add(key(e.path[e.path.length - 1]!)); }
  const ekeys = [...ends].sort();
  for (const k of ekeys) { const [x, y] = k.split(",").map(Number) as V; const nr = nearOnRing([x, y], ring); if (nr.d < 14) { const pt = P(nr.q); snapped.set(k, pt); marks.push({ i: nr.i, t: nr.t, pt }); } }
  for (const e of edges) { const a = snapped.get(key(e.path[0]!)); if (a) e.path[0] = a; const b = snapped.get(key(e.path[e.path.length - 1]!)); if (b) e.path[e.path.length - 1] = b; }
  marks.sort((a, b) => a.i + a.t - (b.i + b.t));
  const pts: V[] = []; for (let i = 0; i < ring.length; i++) { pts.push(P(ring[i]!)); for (const m of marks) if (m.i === i && m.t > 0 && m.t < 1) pts.push(m.pt); }
  const sol = [...obst.filter((o) => o !== mk && o.outer.length).map((o) => o.outer), ...lms.map((l) => l.footprint)];
  const out: E[] = []; let faceLen = 0, total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!, b = pts[(i + 1) % pts.length]!, L = dist(a, b); if (L < 1) continue; total += L;
    const m: V = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L; // CCW ring: outward = right of travel
    const tp: V = [m[0] + nx * 8, m[1] + ny * 8];
    if (inPoly(tp, ring) || sol.some((r) => inPoly(tp, r))) continue;
    out.push({ id: `market-${out.length}`, cls: "market", path: [a, b] }); faceLen += L;
  }
  return { edges: out, faceLen, total };
}

// ---- (1) cut-throughs ----
function cutThroughs(edges: E[], obst: Obst[], lms: { footprint: V[] }[], R: () => number) {
  type Mark = { edge: string; pos: number; pt: V };
  const marks: Mark[] = [], chords: { a: Mark; b: Mark; cls: "path" | "lane" }[] = [], ends: V[] = [];
  const sol = solid(obst, lms).filter((s) => s.kind !== "market" || true).map((s) => s.ring);
  const segs: { e: E; i: number; a: V; b: V }[] = []; for (const e of edges) for (let i = 0; i + 1 < e.path.length; i++) segs.push({ e, i, a: e.path[i]!, b: e.path[i + 1]! });
  const turn = (e: E, i: number): V => { const a = e.path[Math.max(0, i - 1)]!, b = e.path[Math.min(e.path.length - 1, i + 1)]!, l = dist(a, b) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  for (const e of edges) {
    if (e.cls === "market") continue;
    let s = 5 + R() * GAP[1]; const cum = [0]; for (let i = 1; i < e.path.length; i++) cum.push(cum[i - 1]! + dist(e.path[i - 1]!, e.path[i]!));
    const L = cum[cum.length - 1]!;
    while (s < L - 10) {
      const stop = s; s += GAP[0] + R() * (GAP[1] - GAP[0]);
      if (R() > ACCEPT) continue;
      let vi = 1; while (vi < e.path.length - 1 && cum[vi]! < stop) vi++;
      if (vi >= e.path.length - 1 || vi < 1) continue;
      const o = e.path[vi]!, nrm = turn(e, vi), side = R() < 0.5 ? 1 : -1, d: V = [nrm[0] * side, nrm[1] * side];
      if (ends.some((q) => dist(q, o) < 14)) continue;
      let best = Infinity, bs: (typeof segs)[0] | null = null;
      for (const g of segs) { if (g.e === e) continue; const h = segHit(o, d, g.a, g.b); if (h !== null && h < best) { best = h; bs = g; } }
      if (!bs || best < MINRAY || best > MAXRAY) continue;
      const hit: V = P([o[0] + d[0] * best, o[1] + d[1] * best]);
      if (ends.some((q) => dist(q, hit) < 14)) continue;
      // hit must be a clear angle (>= 40 deg from the hit segment)
      const sx = bs.b[0] - bs.a[0], sy = bs.b[1] - bs.a[1], sl = Math.hypot(sx, sy) || 1; if (Math.abs((sx * d[0] + sy * d[1]) / sl) > 0.77) continue;
      if (sol.some((r) => inPoly(o, r) || inPoly(hit, r) || inPoly([(o[0] + hit[0]) / 2, (o[1] + hit[1]) / 2], r))) continue;
      if (sol.some((r) => r.some((p, i) => segSeg(o, hit, p, r[(i + 1) % r.length]!)))) continue;
      if (chords.some((c) => segSeg(o, hit, c.a.pt, c.b.pt))) continue;
      const ta = nearOnSeg(hit, bs.a, bs.b).t, pos = bs.i + ta;
      const mA: Mark = { edge: e.id, pos: vi, pt: o }, mB: Mark = { edge: bs.e.id, pos: ta * dist(bs.a, bs.b) < 6 ? bs.i : (1 - ta) * dist(bs.a, bs.b) < 6 ? bs.i + 1 : pos, pt: hit };
      if (mB.pos === bs.i) mB.pt = bs.a; else if (mB.pos === bs.i + 1) mB.pt = bs.b;
      marks.push(mA, mB); ends.push(o, mB.pt);
      chords.push({ a: mA, b: mB, cls: R() < 0.25 ? "lane" : "path" });
    }
  }
  const byEdge = new Map<string, Mark[]>(); for (const m of marks) { if (!byEdge.has(m.edge)) byEdge.set(m.edge, []); byEdge.get(m.edge)!.push(m); }
  const out: E[] = [];
  for (const e of edges) {
    const ms = (byEdge.get(e.id) ?? []).sort((a, b) => a.pos - b.pos);
    if (!ms.length) { out.push(e); continue; }
    const pts: { p: V; mark: boolean }[] = e.path.map((p) => ({ p, mark: false }));
    const ins: { pos: number; p: V }[] = [];
    for (const m of ms) { if (Number.isInteger(m.pos)) pts[m.pos]!.mark = true; else ins.push({ pos: m.pos, p: m.pt }); }
    ins.sort((a, b) => b.pos - a.pos);
    for (const x of ins) { const i = Math.floor(x.pos); if (key(pts[i]!.p) === key(x.p) || key(pts[i + 1]!.p) === key(x.p)) { (key(pts[i]!.p) === key(x.p) ? pts[i]! : pts[i + 1]!).mark = true; continue; } pts.splice(i + 1, 0, { p: x.p, mark: true }); }
    let cur: V[] = [], k = 0;
    pts.forEach((q, i) => { cur.push(q.p); if (q.mark && i > 0 && i < pts.length - 1) { out.push({ id: `${e.id}.${k++}`, cls: e.cls, path: cur }); cur = [q.p]; } });
    out.push({ id: k ? `${e.id}.${k}` : e.id, cls: e.cls, path: cur });
  }
  chords.forEach((c, i) => out.push({ id: `cut-${i}`, cls: c.cls, path: [c.a.pt, c.b.pt] }));
  return { edges: out, n: chords.length };
}

// ---- run + validity + metrics ----
const area = (r: V[]) => Math.abs(polyArea(r));
function validity(res: ReturnType<typeof burgage>, inp: StreetInput) {
  const rings = [...inp.reserved.filter((r) => r.poly).map((r) => r.poly!.outer as V[]), ...inp.landmarks.map((l) => l.footprint as V[])];
  let onRes = 0, overlap = 0; const bb = res.buildings.map((b) => ({ b, x0: Math.min(...b.footprint.map((p) => p[0])), x1: Math.max(...b.footprint.map((p) => p[0])), y0: Math.min(...b.footprint.map((p) => p[1])), y1: Math.max(...b.footprint.map((p) => p[1])) }));
  for (const { b } of bb) if (rings.some((r) => b.footprint.some((p) => inPoly(p as V, r) && nearOnRing(p as V, r).d > 0.3))) onRes++;
  for (let i = 0; i < bb.length; i++) for (let j = i + 1; j < bb.length; j++) { const a = bb[i]!, c = bb[j]!; if (a.x1 < c.x0 || c.x1 < a.x0 || a.y1 < c.y0 || c.y1 < a.y0) continue; if (a.b.footprint.some((p) => inPoly(p as V, c.b.footprint as V[]) && nearOnRing(p as V, c.b.footprint as V[]).d > 0.3)) overlap++; }
  return { onReserved: onRes, overlaps: overlap, nonFinite: res.buildings.some((b) => b.footprint.some((p) => !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) ? 1 : 0 };
}
const streamsOf = (seed: string) => (...path: (string | number)[]) => streamFor(seed, "town", "burgage", ...path);
const stat = (res: ReturnType<typeof burgage>) => {
  const win = (r: V[]) => r.every((p) => Math.abs(p[0]) <= 300 && Math.abs(p[1]) <= 300);
  const plotA = res.plots.filter((p) => win(p.area.outer as V[])).reduce((s, p) => s + area(p.area.outer as V[]), 0), bA = res.buildings.filter((b) => win(b.footprint as V[])).reduce((s, b) => s + area(b.footprint as V[]), 0);
  return { plots: res.plots.length, buildings: res.buildings.length, cover: plotA ? bA / plotA : 0, builtM2perHa: bA / 36, plotHa: plotA / 1e4, ...res.counts };
};
const byCls = (es: E[]) => { const o: Record<string, { n: number; m: number }> = {}; for (const e of es) { const c = (o[e.cls] ??= { n: 0, m: 0 }); c.n++; for (let i = 1; i < e.path.length; i++) c.m += dist(e.path[i - 1]!, e.path[i]!); } return o; };

mkdirSync(`${OUT}inputs`, { recursive: true });
const summary: any = {}, panels: any[] = [];
for (const name of NAMES) {
  const { edges, obst, lms } = load(name);
  const R = rng(name + "-L1");
  const before = toInput(edges.map((e) => ({ ...e, path: e.path.map((p) => [...p] as V) })), obst, lms);
  const rb = burgage(before, streamsOf("s0"));
  const A = edges.map((e) => ({ ...e, path: e.path.map((p) => [...p] as V) }));
  densify(A);
  const bd = bend(A, obst, lms, R);
  const me = marketEdges(A, obst, lms);
  const withMk = [...A, ...me.edges];
  const ct = cutThroughs(withMk, obst, lms, R);
  const after = toInput(ct.edges, obst, lms);
  const ra = burgage(after, streamsOf("s0"));
  writeFileSync(`${OUT}inputs/${name}.before.json`, JSON.stringify(before)); writeFileSync(`${OUT}inputs/${name}.after.json`, JSON.stringify(after));
  const resB = { ...stat(rb), valid: validity(rb, before) }, resA = { ...stat(ra), valid: validity(ra, after) };
  summary[name] = { bend: bd, market: { frontOfRing: me.faceLen, ring: me.total, edges: me.edges.length }, cuts: ct.n, classesBefore: byCls(before.edges as E[]), classesAfter: byCls(after.edges as E[]), before: resB, after: resA };
  panels.push({ name, before: { inp: before, res: rb }, after: { inp: after, res: ra } });
}
writeFileSync(`${OUT}summary.json`, JSON.stringify(summary, null, 1));

// ---- render ----
const S = 0.6, H = 300, PW = 2 * H * S;
const COL: Record<string, string> = { water: "#bcd8ee", market: "#efe2b0", yard: "#cfe3c0", green: "#cfe3c0", castle: "#d8c8c0", wall: "#a89080" };
const poly = (r: number[][]) => r.map((p) => `${((p[0]! + H) * S).toFixed(1)},${((H - p[1]!) * S).toFixed(1)}`).join(" ");
function panel(x0: number, y0: number, inp: StreetInput, res: ReturnType<typeof burgage>, label: string) {
  let s = `<g transform="translate(${x0},${y0})"><clipPath id="c${x0}_${y0}"><rect width="${PW}" height="${PW}"/></clipPath><g clip-path="url(#c${x0}_${y0})"><rect width="${PW}" height="${PW}" fill="#fbf8ef"/>`;
  for (const r of inp.reserved) { if (r.poly) s += `<polygon points="${poly(r.poly.outer)}" fill="${COL[r.kind]}" stroke="none"/>`; else if (r.line) s += `<polyline points="${poly(r.line)}" fill="none" stroke="${COL.wall}" stroke-width="2"/>`; }
  for (const p of res.plots) s += `<polygon points="${poly(p.area.outer)}" fill="none" stroke="#d9cfae" stroke-width="0.4"/>`;
  for (const b of res.buildings) s += `<polygon points="${poly(b.footprint)}" fill="#6b5b4e"/>`;
  for (const l of inp.landmarks) s += `<polygon points="${poly(l.footprint)}" fill="#8a2f2f" opacity="0.8"/>`;
  const W: Record<string, [string, number]> = { main: ["#444", 2.2], street: ["#666", 1.5], lane: ["#8a8a8a", 1], market: ["#b0832a", 1.6], path: ["#c0187a", 0.9] };
  for (const e of inp.edges) { const [c, w] = W[e.cls]!; s += `<polyline points="${poly(e.path)}" fill="none" stroke="${c}" stroke-width="${w}"${e.cls === "path" ? ' stroke-dasharray="3,1.5"' : ""}/>`; }
  s += `</g><text x="4" y="12" font-size="11" font-family="sans-serif" fill="#000">${label}</text></g>`;
  return s;
}
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${2 * PW + 10}" height="${panels.length * (PW + 5)}">`;
panels.forEach((p, i) => { const sm = summary[p.name]; svg += panel(0, i * (PW + 5), p.before.inp, p.before.res, `${p.name} before (${sm.before.buildings} bldg)`) + panel(PW + 10, i * (PW + 5), p.after.inp, p.after.res, `after (${sm.after.buildings} bldg, ${sm.cuts} cuts)`); });
writeFileSync(`${OUT}before-after.svg`, svg + "</svg>");
console.log(JSON.stringify(Object.fromEntries(Object.entries(summary).map(([k, v]: any) => [k, { cuts: v.cuts, mkt: v.market, cB: v.before.cover.toFixed(3), cA: v.after.cover.toFixed(3), validA: v.after.valid, mfB: v.before.marketFrontM, mfA: v.after.marketFrontM }]))));
