// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (spike M2/oracle O2b). Places O2a fragments (real OSM street pieces) on a product town's routes,
// market, water and reserved land (scratch/oracle-in/S1-*.json, from s1_adapter.ts) and emits StreetInput (doc 6.5.9).
// Usage: node spikes/M2/oracle/o2_place.ts
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { type V, rnd, dist, inArea, clipBox, cutArea, projSeg, planarize } from "./o2_geom.ts";

const ROOT = new URL("../../../", import.meta.url).pathname, IN = `${ROOT}scratch/oracle-in/`, OUT = `${ROOT}spikes/M2/oracle/out/O2b/`;
const CELL = 125, H = CELL / 2, K = 3, SNAP = 15, WARP = 5;
const ENGLISH = ["Ludlow", "Salisbury", "Shrewsbury", "Stamford", "Totnes", "York"];
const CONT = ["CeskyKrumlov", "KutnaHora", "Prachatice", "SteinamRhein", "Tabor"];
const TOWNS: [string, string][] = [["town-s0", "O2src-town-s0"], ["town-s1", "O2src-town-s1"], ["town-s2", "O2src-town-s2"], ["walled-town-s0", "O2src-walled-town-s0"], ["river-town-s0", "O2src-river-town-s0"]];
const REGION: Record<string, string[]> = { "town-s0": ENGLISH, "town-s1": CONT, "town-s2": ENGLISH, "walled-town-s0": CONT, "river-town-s0": ENGLISH };
const W: Record<string, number> = { main: 3, street: 2, lane: 1, path: 0.2, market: 0 };

function rng(seed: string) { let h = parseInt(createHash("md5").update(seed).digest("hex").slice(0, 8), 16); return () => { h |= 0; h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const wrapHalf = (a: number) => ((((a + Math.PI / 2) % Math.PI) + Math.PI) % Math.PI) - Math.PI / 2;
function bearing(segs: { a: V; b: V; w: number }[]): number | null {
  let sx = 0, sy = 0, tw = 0;
  for (const s of segs) { const l = dist(s.a, s.b) * s.w, t = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]); sx += l * Math.cos(2 * t); sy += l * Math.sin(2 * t); tw += l; }
  return tw < 1e-6 ? null : Math.atan2(sy, sx) / 2;
}
function pca(pts: V[]): { c: V; ang: number } | null {
  if (pts.length < 3) return null;
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  let xx = 0, yy = 0, xy = 0; for (const p of pts) { xx += (p[0] - cx) ** 2; yy += (p[1] - cy) ** 2; xy += (p[0] - cx) * (p[1] - cy); }
  return { c: [cx, cy], ang: Math.atan2(2 * xy, xx - yy) / 2 };
}
const ccw = (r: V[]) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i]!, q = r[(i + 1) % r.length]!; a += p[0] * q[1] - q[0] * p[1]; } return a >= 0 ? r : [...r].reverse(); };
const cw = (r: V[]) => [...ccw(r)].reverse();

// ---- fragments
const FR: any[] = JSON.parse(readFileSync(`${IN}fragments.json`, "utf8"));
for (const f of FR) {
  const bc: V = [(f.box[0] + f.box[2]) / 2, (f.box[1] + f.box[3]) / 2]; f.c = [0, 0] as V; // verts are cell-local; reserved polys are town-frame
  f.segs = f.edges.map((e: any[]) => ({ a: f.verts[e[0]] as V, b: f.verts[e[1]] as V, cls: e[3] as string, w: W[e[3]]! }));
  const main = f.segs.filter((s: any) => s.cls === "main");
  f.mainLen = main.reduce((s: number, e: any) => s + dist(e.a, e.b), 0);
  f.mainB = bearing(main); f.anyB = bearing(f.segs);
  f.mainC = f.mainLen > 0 ? [main.reduce((s: number, e: any) => s + e.w * 0 + (e.a[0] + e.b[0]) / 2 * dist(e.a, e.b), 0) / f.mainLen, main.reduce((s: number, e: any) => s + (e.a[1] + e.b[1]) / 2 * dist(e.a, e.b), 0) / f.mainLen] : null;
  const wp: V[] = []; for (const r of f.reserved) if (r.kind === "water") for (const q of (r.poly ?? r.line ?? []) as V[]) { const p: V = [q[0] - bc[0], q[1] - bc[1]]; if (Math.abs(p[0]) < H + 30 && Math.abs(p[1]) < H + 30) wp.push(p); }
  f.water = pca(wp);
  f.laneShare = f.measures.lane_share; f.top = f.measures.top_len_m; f.streetLen = f.measures.street_len_m;
}

// ---- product town
interface Slot { cx: number; cy: number; role: string; hwLen: number; prodLen: number; anyB: number | null; hwB: number | null; routeC: V | null; waterC: V | null; waterB: number | null; cover: number; waterCover: number; d: number }
function loadProduct(name: string) {
  const P = JSON.parse(readFileSync(`${IN}${name}.json`, "utf8"));
  const trim: { cause: string; o: V[]; holes: V[][] }[] = [];
  for (const r of P.reserved) if (r.poly) trim.push({ cause: r.kind === "water" ? "water" : r.kind === "market" ? "market" : r.kind === "castle" ? "castle" : "reserved", o: r.poly, holes: r.holes ?? [] });
  for (const l of P.landmarks) trim.push({ cause: "landmark", o: l.p, holes: [] });
  const rank: Record<string, number> = { water: 0, market: 1, castle: 2, reserved: 3, landmark: 4 };
  trim.sort((a, b) => rank[a.cause]! - rank[b.cause]!);
  const segs: { a: V; b: V; cls: string; w: number }[] = [];
  for (const s of P.streets) for (let i = 0; i + 1 < s.pl.length; i++) segs.push({ a: s.pl[i], b: s.pl[i + 1], cls: s.cls, w: W[s.cls]! });
  return { P, trim, segs };
}
function slotsOf(prod: ReturnType<typeof loadProduct>): Slot[] {
  const { P, trim, segs } = prod, out: Slot[] = [];
  const waters = trim.filter((t) => t.cause === "water");
  for (let i = -K; i <= K; i++) for (let j = -K; j <= K; j++) {
    const cx = i * CELL, cy = j * CELL; let cover = 0, wc = 0;
    for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) { const p: V = [cx - H + (a + 0.5) * CELL / 10, cy - H + (b + 0.5) * CELL / 10]; if (trim.some((t) => inArea(p, t.o, t.holes))) cover++; if (waters.some((t) => inArea(p, t.o, t.holes))) wc++; }
    cover /= 100; wc /= 100;
    const inC: typeof segs = [], hw: typeof segs = []; let prodLen = 0;
    for (const s of segs) { const c = clipBox(s.a, s.b, cx - H - 15, cy - H - 15, cx + H + 15, cy + H + 15); if (!c) continue; const e = { a: c[0], b: c[1], cls: s.cls, w: s.w }; inC.push(e); prodLen += dist(c[0], c[1]); if (s.cls === "main") hw.push(e); }
    const hwLen = hw.reduce((s, e) => s + dist(e.a, e.b), 0);
    const routeC: V | null = hwLen > 0 ? [hw.reduce((s, e) => s + (e.a[0] + e.b[0]) / 2 * dist(e.a, e.b), 0) / hwLen, hw.reduce((s, e) => s + (e.a[1] + e.b[1]) / 2 * dist(e.a, e.b), 0) / hwLen] : null;
    const wpts: V[] = []; for (const t of waters) for (const p of t.o) if (Math.abs(p[0] - cx) < H + 30 && Math.abs(p[1] - cy) < H + 30) wpts.push(p);
    const wp = pca(wpts);
    const dx = Math.max(Math.abs(cx) - H, 0), dy = Math.max(Math.abs(cy) - H, 0), d = Math.hypot(dx, dy);
    out.push({ cx, cy, role: "", hwLen, prodLen, anyB: bearing(inC), hwB: bearing(hw), routeC, waterC: wp?.c ?? null, waterB: wp?.ang ?? null, cover, waterCover: wc, d });
  }
  return out.filter((s) => s.cover < 0.7 && s.prodLen >= 30);
}

// ---- placing
function pieces(f: any, s: Slot, theta: number, shift: V, phi: V) {
  const cs = Math.cos(theta), sn = Math.sin(theta), tf = (p: V): V => { const x = p[0] - f.c[0], y = p[1] - f.c[1]; return [s.cx + cs * x - sn * y + shift[0], s.cy + sn * x + cs * y + shift[1]]; };
  const out: { a: V; b: V; cls: string; fa: string; fb: string }[] = [];
  for (const e of f.segs) {
    if (e.a[0] === e.b[0] && e.a[1] === e.b[1]) continue;
    const c = clipBox(tf(e.a), tf(e.b), s.cx - H, s.cy - H, s.cx + H, s.cy + H); if (!c) continue;
    const onB = (p: V) => Math.abs(Math.abs(p[0] - s.cx) - H) < 0.02 || Math.abs(Math.abs(p[1] - s.cy) - H) < 0.02;
    const wp = (p: V): V => [rnd(p[0] + WARP * Math.sin(2 * Math.PI * p[1] / 230 + phi[0])), rnd(p[1] + WARP * Math.sin(2 * Math.PI * p[0] / 190 + phi[1]))];
    out.push({ a: wp(c[0]), b: wp(c[1]), cls: e.cls, fa: onB(c[0]) ? "seam" : "", fb: onB(c[1]) ? "seam" : "" });
  }
  return out;
}
function trimPieces(ps: ReturnType<typeof pieces>, trim: ReturnType<typeof loadProduct>["trim"]) {
  let cur = ps; const by: Record<string, number> = {}; let base = 0;
  for (const p of ps) base += dist(p.a, p.b);
  for (const t of trim) {
    const nxt: typeof cur = [];
    for (const p of cur) {
      const r = cutArea(p.a, p.b, t.o, t.holes);
      if (r.inside > 0) by[t.cause] = (by[t.cause] ?? 0) + r.inside;
      const fl = t.cause === "market" ? "market" : "trim";
      for (const q of r.out) nxt.push({ a: q.a, b: q.b, cls: p.cls, fa: q.fa ? fl : p.fa, fb: q.fb ? fl : p.fb });
    }
    cur = nxt;
  }
  const keep: typeof cur = []; let sliver = 0;
  for (const p of cur) { const l = dist(p.a, p.b); if (l < 2) sliver += l; else keep.push(p); }
  if (sliver) by["sliver"] = sliver;
  const kept = keep.reduce((s, p) => s + dist(p.a, p.b), 0);
  return { keep, by, base, kept };
}

function build(tname: string, name: string, variant: "mixed" | "regional") {
  const t0 = Date.now(), prod = loadProduct(name), slots = slotsOf(prod), R = rng(`${tname}-${variant}`);
  const phi: V = [R() * 6.28, R() * 6.28];
  const maxd = Math.max(...slots.map((s) => Math.hypot(s.cx, s.cy)));
  for (const s of slots) s.role = s.d <= 150 ? "ribbon" : s.waterCover >= 0.05 ? "river" : s.hwLen >= 40 ? "main" : s.waterC ? "river" : Math.hypot(s.cx, s.cy) > 0.75 * maxd ? "edge" : "back";
  const order: Record<string, number> = { ribbon: 0, main: 1, river: 2, back: 3, edge: 4 };
  slots.sort((a, b) => order[a.role]! - order[b.role]! || Math.hypot(a.cx, a.cy) - Math.hypot(b.cx, b.cy) || a.cx - b.cx || a.cy - b.cy);
  const allowed = variant === "mixed" ? null : new Set(REGION[tname]);
  const medStreet = FR.map((f) => f.streetLen).sort((a, b) => a - b)[FR.length >> 1];
  const tiers: Record<string, ((f: any) => boolean)[]> = {
    ribbon: [(f) => f.roles.includes("market-side ribbon"), (f) => f.top >= 30 && f.measures.dist_market_box_m <= 250, (f) => f.top >= 30, () => true],
    main: [(f) => f.mainLen >= 40, (f) => f.mainLen >= 15, () => true],
    river: [(f) => f.roles.includes("riverside") && f.mainLen >= 20, (f) => f.roles.includes("riverside"), (f) => f.measures.water_cover > 0, () => true],
    back: [(f) => f.roles.includes("back-lane block"), (f) => f.laneShare >= 0.2 && f.top === 0, (f) => f.top === 0 && f.streetLen >= 150, () => true],
    edge: [(f) => f.roles.includes("edge"), (f) => f.streetLen < medStreet, () => true],
  };
  const used = new Map<string, number>(), share = new Map<string, number>(), placedLog: any[] = [];
  const all: { a: V; b: V; cls: string; fa: string; fb: string; frag: number }[] = [];
  const by: Record<string, number> = {}; let base = 0, kept = 0; const tierCount: Record<string, number[]> = {};
  const srcLen = new Map<string, number>();
  slots.forEach((s, si) => {
    const pool = FR.filter((f) => !allowed || allowed.has(f.town)).filter((f) => ((share.get(f.town) ?? 0) + 1) / slots.length <= 0.4 && f.edges.length > 0);
    const fitted = (f: any) => {
      let tgt: number | null = null, fb: number | null = null;
      if (s.role === "river" && s.waterB !== null && f.water) { tgt = s.waterB; fb = f.water.ang; } else if (s.hwB !== null && f.mainB !== null) { tgt = s.hwB; fb = f.mainB; } else if (s.anyB !== null && f.anyB !== null) { tgt = s.anyB; fb = f.anyB; }
      let th = tgt === null ? 0 : wrapHalf(tgt - fb!); const flip = R() < 0.5;
      if (s.role === "river" && f.water && s.waterC) {
        const side = (t: number) => { const cs = Math.cos(t), sn = Math.sin(t), x = f.water.c[0] - f.c[0], y = f.water.c[1] - f.c[1]; return (cs * x - sn * y) * (s.waterC![0] - s.cx) + (sn * x + cs * y) * (s.waterC![1] - s.cy); };
        if (side(th + Math.PI) > side(th)) th += Math.PI;
      } else if (flip) th += Math.PI;
      const cs = Math.cos(th), sn = Math.sin(th); let shift: V = [0, 0];
      const anchor = (src: V | null, dst: V | null) => { if (!src || !dst) return; const x = src[0] - f.c[0], y = src[1] - f.c[1]; const rx = s.cx + cs * x - sn * y, ry = s.cy + sn * x + cs * y; let dx = dst[0] - rx, dy = dst[1] - ry; const l = Math.hypot(dx, dy); if (l > 35) { dx *= 35 / l; dy *= 35 / l; } shift = [dx, dy]; };
      if (s.role === "river" && f.water) anchor(f.water.c, s.waterC); else if (s.hwLen > 0 && f.mainC) anchor(f.mainC, s.routeC);
      return { th, shift, pen: (Math.abs(wrapHalf(th)) / (Math.PI / 2)) * (s.role === "main" || s.role === "river" ? 1.5 : 0.5) };
    };
    // candidate set: lowest tiers until >= 5 unused-ish candidates
    let cand: any[] = [], tier = 0;
    const tl = tiers[s.role]!;
    for (tier = 0; tier < tl.length; tier++) { cand = pool.filter(tl[tier]!); if (cand.filter((f) => !used.has(f.id)).length >= 5) break; }
    if (tier === tl.length) { tier = tl.length - 1; cand = pool.filter(tl[tier]!); }
    const scored = cand.map((f) => { const ft = fitted(f); return { f, ft, sc: ft.pen + 2 * (used.get(f.id) ?? 0) + 5 * ((share.get(f.town) ?? 0) / slots.length) + R() * 0.8 }; }).sort((a, b) => a.sc - b.sc).slice(0, 6);
    let best: any = null;
    const extra = pool.filter((f) => !cand.includes(f)).map((f) => { const ft = fitted(f); return { f, ft, sc: ft.pen + 2 * (used.get(f.id) ?? 0) + 5 * ((share.get(f.town) ?? 0) / slots.length) + R() * 0.8 + 3 }; }).sort((a, b) => a.sc - b.sc).slice(0, 8);
    for (const c of [...scored, ...extra]) {
      if (best && best.tr.kept >= 60 && c.sc > best.score) continue;
      const ps = pieces(c.f, s, c.ft.th, c.ft.shift, phi), tr = trimPieces(ps, prod.trim);
      const ratio = tr.base > 0 ? 1 - tr.kept / tr.base : 1, score = c.sc + 6 * ratio + (tr.kept < 40 ? 5 : 0);
      if (!best || score < best.score) best = { ...c, tr, score };
    }
    if (!best || best.tr.kept < 20) { if (process.env.DBG) console.log("skip", tname, s.role, s.cx, s.cy, "cand", cand.length, "pool", pool.length, best?.tr.kept, best?.tr.base, s.cover.toFixed(2), s.prodLen.toFixed(0)); return; }
    let tierOf = 0; for (let t = 0; t < tl.length; t++) if (tl[t]!(best.f)) { tierOf = t; break; }
    (tierCount[s.role] ??= [0, 0, 0, 0])[tierOf]!++;
    used.set(best.f.id, (used.get(best.f.id) ?? 0) + 1); share.set(best.f.town, (share.get(best.f.town) ?? 0) + 1);
    srcLen.set(best.f.town, (srcLen.get(best.f.town) ?? 0) + best.tr.kept);
    base += best.tr.base; kept += best.tr.kept; for (const [k, v] of Object.entries(best.tr.by)) by[k] = (by[k] ?? 0) + (v as number);
    for (const p of best.tr.keep) all.push({ ...p, frag: si });
    placedLog.push({ role: s.role, tier: tierOf, frag: best.f.id, town: best.f.town, reuse: (used.get(best.f.id) ?? 1) > 1, fragRoles: best.f.roles });
  });

  // ---- graph assembly and seam snapping
  const vx: V[] = [], vf: Set<number>[] = [], vflag: string[] = [], key = new Map<string, number>();
  const vid = (p: V, f: number, fl: string) => { const k = `${p[0]},${p[1]}`; let v = key.get(k); if (v === undefined) { v = vx.length; vx.push([p[0], p[1]]); vf.push(new Set()); vflag.push(""); key.set(k, v); } vf[v]!.add(f); if (fl && !vflag[v]) vflag[v] = fl; return v; };
  let eds: { a: number; b: number; cls: string; frag: number }[] = [];
  for (const p of all) { const a = vid(p.a, p.frag, p.fa), b = vid(p.b, p.frag, p.fb); if (a !== b) eds.push({ a, b, cls: p.cls, frag: p.frag }); }
  const mk = prod.P.reserved.find((r: any) => r.kind === "market");
  if (mk) { const o: V[] = mk.poly; for (let i = 0; i < o.length; i++) { const a = vid(o[i]!, -1, ""), b = vid(o[(i + 1) % o.length]!, -1, ""); if (a !== b) eds.push({ a, b, cls: "market", frag: -1 }); } }
  const deg = () => { const d = new Array(vx.length).fill(0); for (const e of eds) { d[e.a]++; d[e.b]++; } return d; };
  const d0 = deg(); const seamEnds = vx.map((_, i) => i).filter((v) => d0[v] === 1 && vflag[v] === "seam"), mkEnds = vx.map((_, i) => i).filter((v) => d0[v] === 1 && vflag[v] === "market");
  let snapV = 0, snapE = 0, snapMk = 0;
  const moveTo = (v: number, q: V) => { vx[v] = [rnd(q[0]), rnd(q[1])]; };
  const splitAt = (ei: number, v: number) => { const e = eds[ei]!; eds.push({ a: v, b: e.b, cls: e.cls, frag: e.frag }); e.b = v; };
  for (const v of mkEnds) {
    if (deg().at(v) !== 1) continue; let best: { ei: number; q: V; d: number } | null = null;
    eds.forEach((e, ei) => { if (e.frag !== -1) return; const r = projSeg(vx[v]!, vx[e.a]!, vx[e.b]!); if (!best || r.d < best.d) best = { ei, q: r.q, d: r.d }; });
    if (best && (best as any).d <= SNAP) { const b = best as { ei: number; q: V; d: number }; const e = eds[b.ei]!; const near = [e.a, e.b].find((u) => dist(vx[u]!, b.q) < 2); if (near !== undefined) { moveTo(v, vx[near]!); const k = eds.findIndex((x) => x.a === v || x.b === v); if (eds[k]!.a === v) eds[k]!.a = near; else eds[k]!.b = near; } else { moveTo(v, b.q); splitAt(b.ei, v); } snapMk++; }
  }
  for (const v of seamEnds) {
    if (deg().at(v) !== 1) continue; const mine = vf[v]!; let bu = -1, bd = SNAP + 1e-9;
    for (let u = 0; u < vx.length; u++) { if (u === v || vf[u]!.has(-1) || [...vf[u]!].some((f) => mine.has(f))) continue; const d = dist(vx[u]!, vx[v]!); if (d < bd) { bd = d; bu = u; } }
    if (bu >= 0) { const k = eds.findIndex((x) => x.a === v || x.b === v); if (eds[k]!.a === v) eds[k]!.a = bu; else eds[k]!.b = bu; moveTo(v, vx[bu]!); snapV++; continue; }
    let be = -1, bq: V = [0, 0]; bd = SNAP + 1e-9;
    eds.forEach((e, ei) => { if (e.frag === -1 || mine.has(e.frag) || e.a === v || e.b === v) return; const r = projSeg(vx[v]!, vx[e.a]!, vx[e.b]!); if (r.d < bd && r.t > 0.02 && r.t < 0.98) { bd = r.d; be = ei; bq = r.q; } });
    if (be >= 0) { moveTo(v, bq); splitAt(be, v); snapE++; }
  }
  const ends = vx.map((_, i) => i);
  let E = eds.filter((e) => e.a !== e.b).map((e) => ({ a: vx[e.a]!, b: vx[e.b]!, cls: e.cls }));
  let g = planarize(E), totalSplits = g.splits;
  for (let it = 0; it < 4 && g.splits > 0; it++) { g = planarize(g.edges.map((e) => ({ a: g.verts[e.a]!, b: g.verts[e.b]!, cls: e.cls }))); totalSplits += g.splits; }
  // sort for determinism
  const gv = g.verts, ge = g.edges.map((e) => (gv[e.a]![0] < gv[e.b]![0] || (gv[e.a]![0] === gv[e.b]![0] && gv[e.a]![1] <= gv[e.b]![1]) ? e : { ...e, a: e.b, b: e.a })).sort((p, q) => gv[p.a]![0] - gv[q.a]![0] || gv[p.a]![1] - gv[q.a]![1] || gv[p.b]![0] - gv[q.b]![0] || gv[p.b]![1] - gv[q.b]![1]);
  const P = prod.P, reserved: any[] = [];
  for (const r of P.reserved) {
    if (r.poly) reserved.push(r.kind === "castle" ? { kind: "castle", poly: { outer: ccw(r.poly), holes: [] } } : { kind: r.kind, poly: { outer: ccw(r.poly), holes: (r.holes ?? []).map(cw) } });
    else if (r.line) reserved.push({ kind: "wall", line: r.line, width: r.w });
  }
  const si = { edges: ge.map((e, i) => ({ id: `e${i}`, cls: e.cls, path: [gv[e.a]!, gv[e.b]!] })), market: [0, 0], reserved, landmarks: P.landmarks.map((l: any) => ({ kind: l.kind, footprint: ccw(l.p) })), era: { from: 1100 } };
  const json = JSON.stringify(si);
  writeFileSync(`${IN}O2-${tname}-${variant}.json`, json);
  const area = new Map<string, number>(); for (const [k, v] of share) area.set(k, v);
  const nfr = placedLog.length, shares = [...share].map(([k, v]) => [k, +(v / nfr).toFixed(2)]);
  const trimmed = base - kept;
  return { name: `${tname}-${variant}`, md5: createHash("md5").update(json).digest("hex"), ms: Date.now() - t0, slots: slots.length, placed: nfr, base: Math.round(base), kept: Math.round(kept), trimmedShare: +(trimmed / base).toFixed(3), trimmedExSliver: +((trimmed - (by["sliver"] ?? 0)) / base).toFixed(3), by: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, Math.round(v)])), seamEnds: seamEnds.length, snappedToVertex: snapV, snappedToEdge: snapE, stubs: seamEnds.length - snapV - snapE, marketEndsSnapped: snapMk, marketEnds: mkEnds.length, crossingsSplit: totalSplits, finalSplits: g.splits, edges: ge.length, bySource: shares, maxShare: Math.max(...shares.map((s) => s[1] as number)), nSources: share.size, tierCount, placedLog, ends: ends.length, si };
}

mkdirSync(OUT, { recursive: true });
const stats: any[] = [];
for (const [tn, nm] of TOWNS) {
  for (const variant of ["mixed", "regional"] as const) stats.push({ town: tn, variant, ...build(tn, nm, variant) });
}
writeFileSync(`${OUT}stats.json`, JSON.stringify(stats.map(({ si, placedLog, ...r }) => r), null, 1));
writeFileSync(`${OUT}placed.json`, JSON.stringify(stats.map((s) => ({ n: s.name, log: s.placedLog })), null, 1));
for (const s of stats) console.log(s.name, `slots ${s.slots} placed ${s.placed} trimmed ${s.trimmedShare} (exSliver ${s.trimmedExSliver}) seam ${s.seamEnds} v${s.snappedToVertex} e${s.snappedToEdge} stubs ${s.stubs} mk ${s.marketEndsSnapped}/${s.marketEnds} cross ${s.crossingsSplit}/${s.finalSplits} src ${s.nSources} max ${s.maxShare} ${s.ms}ms ${s.md5.slice(0, 8)}`);
// ---- render (streets only) one SVG/PNG per town, mixed left, regional right
const COL: Record<string, string> = { market: "#c0392b", main: "#111", street: "#333", lane: "#777", path: "#bbb" }, WID: Record<string, number> = { market: 1.6, main: 2.4, street: 1.6, lane: 1, path: 0.5 };
for (const [tn] of TOWNS) {
  const panes = stats.filter((s) => s.town === tn); let body = "";
  panes.forEach((s, i) => {
    const ox = i * 960 + 480;
    body += `<g transform="translate(${ox},480) scale(1,-1)"><rect x="-480" y="-480" width="960" height="960" fill="#faf7f0"/>`;
    for (const r of s.si.reserved) if (r.poly) body += `<path d="M${r.poly.outer.map((p: V) => p.join(",")).join("L")}Z" fill="${r.kind === "water" ? "#bcd7e8" : r.kind === "market" ? "#ecd9b0" : "#d6e5c0"}" opacity="0.8"/>`;
    for (const l of s.si.landmarks) body += `<path d="M${l.footprint.map((p: V) => p.join(",")).join("L")}Z" fill="#999"/>`;
    for (const e of s.si.edges) body += `<line x1="${e.path[0][0]}" y1="${e.path[0][1]}" x2="${e.path[1][0]}" y2="${e.path[1][1]}" stroke="${COL[e.cls]}" stroke-width="${WID[e.cls]}"/>`;
    body += `</g><text x="${ox - 470}" y="20" font-size="18" font-family="sans-serif">${s.name} (${s.edges} edges, trimmed ${(s.trimmedShare * 100).toFixed(0)}%)</text>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="960" viewBox="0 0 1920 960">${body}</svg>`;
  writeFileSync(`${OUT}${tn}.svg`, svg);
  try { execFileSync("rsvg-convert", ["-w", "1400", "-o", `${OUT}${tn}.png`, `${OUT}${tn}.svg`]); } catch { /* svg only */ }
}
