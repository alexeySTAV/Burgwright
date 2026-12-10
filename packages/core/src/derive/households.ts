// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:vanegas2012; ref:conzen1960
// Street range across the frontage, pend or gap passage, rear wing solved from a cover target, abutting outbuildings, open tail,
// L corner house: from the repo's own spike spikes/M2/buildings (RESEARCH §1–§4, REPORT iterations 2–3); code written fresh.
//
// Household buildings (M2 §6.6 Households). A lot tagged `household=<type>` is read in its own frame (u along the frontage,
// v inward) and gets a street range over the whole frontage, a rear wing, an abutting outbuilding and, on a corner, an L with
// a return range. `deriveHousehold` returns null when no street range fits; the caller then uses the untagged rules.
import { dist, polygonArea, isCCW } from "../geom/basic.ts";
import { distPointSegment, isSimpleRing, polygonsOverlap } from "../geom/predicates.ts";
import { acos, tan } from "../math/det.ts";
import { qVec } from "../geom/quantize.ts";
import type { Polygon, Vec } from "../geom/types.ts";
import type { Rng } from "../rng/rng.ts";
import { at, footprintSound, frameOf, insideLot, MIN_FOOTPRINT_M2, rect, type DeriveInput, type Footprint, type Frame } from "./rules.ts";

interface Spec {
  sd: [number, number];
  wing?: { w: [number, number]; len: [number, number]; p?: number };
  /** Passage width (m) and the smallest frontage that takes one; 0 = none. */
  pass: number;
  passMinF: number;
  /** Merchant and inn: the passage is always a pend (carriage arch). */
  arch?: boolean;
  shed: boolean;
}

export const HOUSEHOLD_SPEC: Record<string, Spec> = {
  cottage: { sd: [4, 6], pass: 0, passMinF: 99, shed: true },
  "row-house": { sd: [6, 8], wing: { w: [3, 3], len: [3, 5], p: 0.9 }, pass: 1.5, passMinF: 7, shed: true },
  "shop-house": { sd: [6, 9], wing: { w: [4, 5], len: [5, 10] }, pass: 2.2, passMinF: 8, shed: true },
  "hall-house": { sd: [4.5, 5.5], wing: { w: [6, 7.5], len: [10, 12] }, pass: 2.2, passMinF: 8, shed: true },
  workshop: { sd: [5, 7], wing: { w: [4, 5], len: [7, 9] }, pass: 2, passMinF: 7, shed: true },
  smithy: { sd: [6, 8], wing: { w: [3.5, 4.5], len: [4, 6] }, pass: 2, passMinF: 7, shed: true },
  merchant: { sd: [8, 10], wing: { w: [6, 7], len: [10, 13] }, pass: 3, passMinF: 0, arch: true, shed: true },
  inn: { sd: [9, 9], pass: 3.2, passMinF: 0, arch: true, shed: false },
  /** Wharf mix (§6.6): a warehouse on quay frontage, cart passage 2.6 m. */
  warehouse: { sd: [6, 8], pass: 2.6, passMinF: 8, shed: false },
};

/** A corner's second frontage counts as square to the owner frontage within this many degrees (Amendment 28). */
export const CORNER_SQUARE_TOL_DEG = 10;

/** Total built depth cap (street range plus rear wing) in metres (BR §6); merchant and inn use their table dimensions (Amendment 25). */
export const BUILT_DEPTH_CAP_M = 15;
/** Built depth drawn per rank from r in [0,1): ranks 1-2 12-15 m, rank 3 9-11 m, rank 4 5-7 m (Amendment 25). */
const builtDepth = (rank: number, r: number): number => (rank <= 2 ? 12 + 3 * r : rank === 3 ? 9 + 2 * r : 5 + 2 * r);

/** Lowest t of the lot's ring on the line s = const (the frontage side), or null. */
function minT(f: Frame, ring: readonly Vec[], s: number): number | null {
  let best: number | null = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
    const sa = (a[0] - f.o[0]) * f.u[0] + (a[1] - f.o[1]) * f.u[1], sb = (b[0] - f.o[0]) * f.u[0] + (b[1] - f.o[1]) * f.u[1];
    if ((sa - s) * (sb - s) > 0 || sa === sb) continue;
    const ta = (a[0] - f.o[0]) * f.n[0] + (a[1] - f.o[1]) * f.n[1], tb = (b[0] - f.o[0]) * f.n[0] + (b[1] - f.o[1]) * f.n[1];
    const t = ta + ((tb - ta) * (s - sa)) / (sb - sa);
    if (best === null || t < best) best = t;
  }
  return best;
}

/** Highest t of the lot's ring on the line s = const (the far end from the frontage), or null. */
function maxT(f: Frame, ring: readonly Vec[], s: number): number | null {
  let best: number | null = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
    const sa = (a[0] - f.o[0]) * f.u[0] + (a[1] - f.o[1]) * f.u[1], sb = (b[0] - f.o[0]) * f.u[0] + (b[1] - f.o[1]) * f.u[1];
    if ((sa - s) * (sb - s) > 0 || sa === sb) continue;
    const ta = (a[0] - f.o[0]) * f.n[0] + (a[1] - f.o[1]) * f.n[1], tb = (b[0] - f.o[0]) * f.n[0] + (b[1] - f.o[1]) * f.n[1];
    const t = ta + ((tb - ta) * (s - sa)) / (sb - sa);
    if (best === null || t > best) best = t;
  }
  return best;
}

/** The frame of the frontage chord: on a curved frontage (several lot vertices along the street) u runs from the first to the last of them,
 *  so the street range is square to the chord rather than to its first segment. Straight frontages keep the frame. */
function chordFrame(ring: readonly Vec[], frontage: readonly Vec[], f: Frame): Frame {
  if (frontage.length < 2) return f;
  const near: { v: Vec; s: number }[] = [];
  for (const v of ring) {
    let d = Infinity;
    for (let k = 1; k < frontage.length; k++) d = Math.min(d, distPointSegment(v, frontage[k - 1]!, frontage[k]!));
    if (d <= 0.6) near.push({ v, s: (v[0] - f.o[0]) * f.u[0] + (v[1] - f.o[1]) * f.u[1] });
  }
  if (near.length < 3) return f;
  near.sort((x, y) => x.s - y.s);
  const a = near[0]!.v, b = near[near.length - 1]!.v, L = dist(a, b);
  if (L < 3) return f;
  const u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const sg = f.n[0] * -u[1] + f.n[1] * u[0] >= 0 ? 1 : -1;
  const n: Vec = [-u[1] * sg, u[0] * sg];
  let s0 = 0, s1 = L, depth = 0;
  for (const v of ring) {
    s0 = Math.min(s0, (v[0] - a[0]) * u[0] + (v[1] - a[1]) * u[1]);
    s1 = Math.max(s1, (v[0] - a[0]) * u[0] + (v[1] - a[1]) * u[1]);
    depth = Math.max(depth, (v[0] - a[0]) * n[0] + (v[1] - a[1]) * n[1]);
  }
  return { o: [a[0] + u[0] * s0, a[1] + u[1] * s0], u, n, width: s1 - s0, depth };
}

/** A quadrilateral from (s, t) corners, quantized and CCW, or null. */
function quad(f: Frame, pts: [number, number][]): Vec[] | null {
  const r = pts.map(([s, t]) => qVec(at(f, s, t)));
  const ring = isCCW(r) ? r : r.reverse();
  return isSimpleRing(ring) ? ring : null;
}

/** Household footprints of a lot, or null when no street range of at least 4 m depth fits (the untagged rules apply then). */
export function deriveHousehold(lot: DeriveInput, rng: Rng, side: readonly Vec[] | null | undefined, sideHalfW = 0, frontHalfW?: number): Footprint[] | null {
  const type0 = lot.household ?? "";
  if (!Object.hasOwn(HOUSEHOLD_SPEC, type0)) return null;
  const f0 = frameOf(lot.area, lot.frontage);
  if (f0 === null) return null;
  const f = chordFrame(lot.area.outer, lot.frontage, f0);
  // Fixed draw order, so a failed placement never shifts a later draw.
  const rs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(() => rng.float(0, 1));
  const rank = Math.min(4, Math.max(1, Math.round(lot.rank ?? 4)));
  const W = f.width, D = f.depth;
  const A = Math.abs(polygonArea(lot.area));
  const Dm = Math.min(D, A / Math.max(W, 1));
  // A plot too small for a street range still gets a corner house at its corner end when it is a corner plot (Step 33f).
  const tiny = Dm < 4.6 || W < 3.4;
  if (tiny && (side === null || side === undefined)) return null;
  let type = type0;
  if (HOUSEHOLD_SPEC[type]!.sd[0] > 0.62 * Dm) type = Dm >= 6.5 ? "row-house" : "cottage";
  const spec = HOUSEHOLD_SPEC[type]!;
  const st = lot.storeys ?? 2;
  const out: Footprint[] = [];
  const placed: Polygon[] = [];
  let built = 0;
  const accept = (ring: Vec[] | null, storeys: number, use: string, tags?: Record<string, string>): boolean => {
    if (ring === null) return false;
    const p: Polygon = { outer: ring };
    const a = polygonArea(p);
    if (a < MIN_FOOTPRINT_M2 || !footprintSound(ring) || !insideLot(ring, lot.area)) return false;
    // Short side >= 3 m (sheds under 20 m2 excepted), aspect <= 4 (the inn wing and warehouse ranges are named long types).
    let short = Infinity, long = 0;
    for (let k = 0; k < ring.length; k++) { const e = dist(ring[k]!, ring[(k + 1) % ring.length]!); short = Math.min(short, e); long = Math.max(long, e); }
    if (!(use === "outbuilding" && a < 20) && short < 3.05) return false;
    if (use !== "inn-wing" && use !== "warehouse" && long > 4 * short) return false;
    if (placed.some((o) => polygonsOverlap(o, p))) return false;
    placed.push(p);
    built += a;
    out.push({ footprint: p, storeys, use, ...(tags !== undefined ? { tags } : {}) });
    return true;
  };
  const frontDist = (p: Vec): number => { let d = Infinity; for (let k = 1; k < lot.frontage.length; k++) d = Math.min(d, distPointSegment(p, lot.frontage[k - 1]!, lot.frontage[k]!)); return d; };
  const sideDist = (p: Vec, sp: readonly Vec[]): number => { let d = Infinity; for (let k = 1; k < sp.length; k++) d = Math.min(d, distPointSegment(p, sp[k - 1]!, sp[k]!)); return d; };
  const tailT = rank <= 3 ? 0.7 * Dm : Dm;

  // Corner: the lot edge along the second street (not the frontage), left (0) or right (1) of the frontage.
  let cornerSide: 0 | 1 | null = null;
  let cornerEdge: [Vec, Vec] | null = null;
  /** Deviation (degrees) of the lot's side-street edge from square to the owner frontage; the L needs <= CORNER_SQUARE_TOL_DEG. */
  let cornerDev = 0;
  if (side !== null && side !== undefined && side.length >= 2) {
    const r = lot.area.outer;
    for (let i = 0; i < r.length && cornerSide === null; i++) {
      const a = r[i]!, b = r[(i + 1) % r.length]!;
      const m: Vec = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (dist(a, b) < 4) continue;
      let dm = Infinity;
      for (let k = 1; k < side.length; k++) {
        const p = side[k - 1]!, q = side[k]!, dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy;
        const tt = L2 > 0 ? Math.min(1, Math.max(0, ((m[0] - p[0]) * dx + (m[1] - p[1]) * dy) / L2)) : 0;
        dm = Math.min(dm, dist(m, [p[0] + tt * dx, p[1] + tt * dy]));
      }
      const sm = (m[0] - f.o[0]) * f.u[0] + (m[1] - f.o[1]) * f.u[1], tm = (m[0] - f.o[0]) * f.n[0] + (m[1] - f.o[1]) * f.n[1];
      if (dm <= 0.5 + sideHalfW && tm > 1) {
        cornerSide = sm < W / 2 ? 0 : 1;
        cornerEdge = [a, b];
        const ex = b[0] - a[0], ey = b[1] - a[1], el = dist(a, b);
        const cosN = Math.abs((ex * f.n[0] + ey * f.n[1]) / el);
        cornerDev = (acos(Math.min(1, cosN)) * 180) / Math.PI;
      }
    }
  }

  // Passage: a pend (ground-floor passage, no gap) in rank 1-2 and for arches; a real gap on rank 3-4 (50%) or on 6% of wide rank 1-2 plots.
  let pw = 0, pend = false;
  if (spec.pass > 0 && W >= spec.passMinF && cornerSide === null) {
    const gapP = spec.arch === true ? 0 : rank <= 2 ? (W >= 8.5 ? 0.06 : 0) : 0.5;
    if (rs[0]! < gapP) pw = spec.pass >= 2 ? 2.6 + 1.2 * rs[1]! : 1.5;
    else if (rank <= 2 || spec.arch === true) pend = true;
  }
  // Back court (Amendment 25): access through the street range, a pend on ranks 1-2 or a 1.2-1.5 m foot gap on rank 3. A plot that
  // cannot carry the passage keeps its open tail (the tag stays on the lot, so the test counts it as a fallback).
  let bc = lot.backcourt === true && rank <= 3 && lot.through !== true && type !== "merchant" && type !== "inn" && type !== "warehouse";
  if (bc && pw === 0 && !pend) {
    if (rank <= 2) pend = true;
    else if (cornerSide === null && W >= 6.2) pw = 1.2 + 0.3 * rs[1]!;
    else bc = false;
  }
  const wside: 0 | 1 = cornerSide !== null ? ((1 - cornerSide) as 0 | 1) : rs[2]! < 0.5 ? 0 : 1;
  const ps = 1 - wside;
  const su0 = pw > 0 && ps === 0 ? pw : 0, su1 = pw > 0 && ps === 1 ? W - pw : W;

  /** The lot's extent along s on the line t = const, or null. */
  const sRange = (t: number): [number, number] | null => {
    let lo = Infinity, hi = -Infinity;
    const ring = lot.area.outer;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
      const ta = (a[0] - f.o[0]) * f.n[0] + (a[1] - f.o[1]) * f.n[1], tb = (b[0] - f.o[0]) * f.n[0] + (b[1] - f.o[1]) * f.n[1];
      if ((ta - t) * (tb - t) > 0 || ta === tb) continue;
      const sa = (a[0] - f.o[0]) * f.u[0] + (a[1] - f.o[1]) * f.u[1], sb = (b[0] - f.o[0]) * f.u[0] + (b[1] - f.o[1]) * f.u[1];
      const s = sa + ((sb - sa) * (t - ta)) / (tb - ta);
      lo = Math.min(lo, s); hi = Math.max(hi, s);
    }
    return lo <= hi ? [lo, hi] : null;
  };
  const cps = lot.frontage.length >= 2 && side !== null && side !== undefined
    ? lot.area.outer.filter((p) => frontDist(p) <= 5.5 && sideDist(p, side) <= 5 + sideHalfW) : [];
  /** Corner buildings never taper or skew to fit a corner (Amendment 28): rectangles only on a corner plot. */
  const cornerPlot = cps.length > 0 || cornerSide !== null;

  // Corner end (§6.6 Corner house, §13): the lot vertices at the owner frontage's kerb band and within 5 m of the side street's
  // kerb. A range "reaches" the corner end when a front vertex lies within 1 m, along the frontage, of the corner end or, at an
  // acute corner, of the acute-tip setback point (where a range of that depth clears the side street).
  const limF = frontHalfW !== undefined ? frontHalfW + 1.2 : 5.5;
  const ccs: { c: Vec; u: Vec; sg: number; tanT: number; g: Vec }[] = [];
  if (lot.frontage.length >= 2 && side !== null && side !== undefined) {
    const R = lot.area.outer;
    let gx = 0, gy = 0;
    for (const q of R) { gx += q[0]; gy += q[1]; }
    gx /= R.length; gy /= R.length;
    for (let i = 0; i < R.length; i++) {
      const c = R[i]!;
      if (frontDist(c) > limF || sideDist(c, side) > 5 + sideHalfW) continue;
      let bk = 1, bd = Infinity;
      for (let k = 1; k < lot.frontage.length; k++) { const d = distPointSegment(c, lot.frontage[k - 1]!, lot.frontage[k]!); if (d < bd) { bd = d; bk = k; } }
      const a = lot.frontage[bk - 1]!, b = lot.frontage[bk]!, L = dist(a, b);
      if (L < 1e-9) continue;
      const u: Vec = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      const sg = (gx - c[0]) * u[0] + (gy - c[1]) * u[1] >= 0 ? 1 : -1;
      const p = R[(i + R.length - 1) % R.length]!, q = R[(i + 1) % R.length]!;
      const x1 = p[0] - c[0], y1 = p[1] - c[1], x2 = q[0] - c[0], y2 = q[1] - c[1];
      const th = (acos(Math.max(-1, Math.min(1, (x1 * x2 + y1 * y2) / (Math.sqrt(x1 * x1 + y1 * y1) * Math.sqrt(x2 * x2 + y2 * y2))))) * 180) / Math.PI;
      ccs.push({ c, u, sg, tanT: th < 89 ? tan((th * Math.PI) / 180) : 0, g: [gx, gy] });
    }
  }
  /** The frame at a corner end: u along the frontage, away from the corner; n into the lot. */
  const cFrame = (k: (typeof ccs)[number]): Frame => {
    const lu: Vec = [k.u[0] * k.sg, k.u[1] * k.sg];
    const ln: Vec = (k.g[0] - k.c[0]) * -lu[1] + (k.g[1] - k.c[1]) * lu[0] >= 0 ? [-lu[1], lu[0]] : [lu[1], -lu[0]];
    return { o: k.c, u: lu, n: ln, width: W, depth: D };
  };
  /** The acute-tip setback of a range reaching `depthB` beyond the kerb band: the first offset (0.25 m steps) from the corner end at
   *  which a 3 m wide square fit of that depth clears the lot's outline (a thin or spiky end, or an acute side street). */
  const clearMemo = new Map<string, number | null>();
  const clearOff = (ki: number, depthB: number): number | null => {
    const k = ccs[ki]!, key = `${ki}:${Math.round(depthB * 4)}`;
    if (clearMemo.has(key)) return clearMemo.get(key)!;
    const fr = cFrame(k), tB = Math.max(3.2, limF + Math.round(depthB * 4) / 4 - frontDist(k.c));
    let res: number | null = null;
    for (let off = 0; off <= 40 && res === null; off += 0.25) {
      for (const dt of [0.3, 0.8, 1.5, 2.2]) {
        if (tB - dt < 3) continue;
        const rg = rect(fr, off, off + 3, dt, tB);
        if (rg !== null && insideLot(rg, lot.area)) { res = off; break; }
      }
    }
    clearMemo.set(key, res);
    return res;
  };
  const reaches = (rg: readonly Vec[] | null): boolean => {
    if (rg === null) return false;
    const fr = rg.filter((v) => frontDist(v) <= limF + 1.2);
    if (fr.length === 0) return false;
    let depthB = 0;
    for (const v of rg) depthB = Math.max(depthB, frontDist(v) - limF);
    for (let ki = 0; ki < ccs.length; ki++) {
      const k = ccs[ki]!, s0 = k.c[0] * k.u[0] + k.c[1] * k.u[1];
      const near = (sT: number): boolean => fr.some((v) => Math.abs(v[0] * k.u[0] + v[1] * k.u[1] - sT) <= 1);
      if (near(s0 + k.sg * (k.tanT > 0 ? depthB / k.tanT : 0))) return true;
      const co = clearOff(ki, depthB);
      if (co !== null && near(s0 + k.sg * co)) return true;
    }
    return false;
  };
  /** The corner house when the range above does not reach the corner end (Step 33f): the largest clear rectangle, square to the
   *  owner frontage (the chord frame, else the frontage at the corner), starting at the corner end or the nearest offset where it
   *  clears; down to 3.2 m deep on a thin or spiky end (short side >= 3 m). Wide plots get a range up to the full frontage. */
  let anchorFrame: Frame | null = null, anchorS: [number, number] = [0, 0], anchorT = 0, anchorD = 0;
  const cornerAnchor = (ddMax: number): Vec[] | null => {
    const dds = [...new Set([ddMax, 8, 7, 6, 5, 4.2, 3.6, 3.2].filter((x) => x <= ddMax + 1e-9).map((x) => Math.round(x * 100) / 100))].sort((x, y) => y - x);
    let best = null as { rg: Vec[]; a: number; fr: Frame; s: [number, number]; t: number; d: number } | null;
    for (const dd of dds) {
      for (const k of ccs) {
        const frames: { fr: Frame; sc: number; dir: number; tc: number; wMax: number }[] = [];
        const cu = f.u[0] * k.u[0] + f.u[1] * k.u[1];
        const scF = (k.c[0] - f.o[0]) * f.u[0] + (k.c[1] - f.o[1]) * f.u[1], tcF = (k.c[0] - f.o[0]) * f.n[0] + (k.c[1] - f.o[1]) * f.n[1];
        if (Math.abs(cu) >= 0.99) { const dir = k.sg * cu > 0 ? 1 : -1; frames.push({ fr: f, sc: scF, dir, tc: tcF, wMax: dir > 0 ? W - scF : scF }); }
        frames.push({ fr: cFrame(k), sc: 0, dir: 1, tc: 0, wMax: W });
        for (const F of frames) {
          for (const dt of [0.3, 0.8, 1.5, 2.2]) {
            const t0 = F.tc + dt;
            let first: number | null = null;
            for (let off = 0; off <= Math.min(F.wMax - 3.2, 40) + 1e-9 && (first === null || off <= first + 1); off += 0.25) {
              const fits = (ww: number): Vec[] | null => {
                const s0 = F.sc + F.dir * off, s1 = s0 + F.dir * ww;
                const rg = rect(F.fr, Math.min(s0, s1), Math.max(s0, s1), t0, t0 + dd);
                return rg !== null && insideLot(rg, lot.area) && footprintSound(rg) && !placed.some((o) => polygonsOverlap(o, { outer: rg })) ? rg : null;
              };
              const wMin = Math.max(3.2, (MIN_FOOTPRINT_M2 + 0.5) / dd);
              if (dd > 5 * wMin || fits(wMin) === null) continue;
              if (first === null) first = off;
              const wTop = Math.min(F.wMax - off, 5 * dd, 30);
              for (let ww = wTop; ww >= wMin - 1e-9; ww = ww > wMin + 0.6 ? Math.max(wMin, ww * 0.88) : 0) {
                if (dd > 5 * ww) break;
                const rg = fits(ww);
                if (rg === null) continue;
                if (reaches(rg)) {
                  const a = ww * dd * (dd >= 4 ? 2 : 1);
                  const s0 = F.sc + F.dir * off, s1 = s0 + F.dir * ww;
                  if (best === null || a > best.a + 1e-9) best = { rg, a, fr: F.fr, s: [Math.min(s0, s1), Math.max(s0, s1)], t: t0, d: dd };
                }
                break;
              }
            }
          }
        }
      }
      if (best !== null && best.d >= dd && (best.s[1] - best.s[0] >= Math.min(6, 0.6 * W) || dd <= 4.2)) break;
    }
    if (best === null) return null;
    anchorFrame = best.fr; anchorS = best.s; anchorT = best.t; anchorD = best.d;
    return best.rg;
  };
  if (tiny) {
    if (ccs.length === 0) return null;
    const rg = cornerAnchor(Math.max(3.2, Math.min(HOUSEHOLD_SPEC[type]!.sd[1], 0.75 * D)));
    if (rg === null || !accept(rg, Math.min(st, 2), "house")) return null;
    return out;
  }
  const TAN10 = 0.1763;
  /** A part over [s0, s1] x [t0, t1]: a rectangle, else a quadrilateral whose sides follow the lot's side lines, tapering by
   *  at most 10 degrees from the rectangle (a lot's side lines are rarely square to the frontage). */
  const piece = (s0: number, s1: number, t0: number, t1: number, tr0 = t0, tr1 = t1, tanMax = TAN10, skipRect = false): Vec[] | null => {
    for (const ins of skipRect ? [] : [0, 0.15, 0.3]) {
      const r = rect(f, s0 + ins, s1 - ins, t0, t1);
      if (r !== null && insideLot(r, lot.area) && footprintSound(r)) return r;
    }
    if (tanMax < 0) return null;
    const f0 = sRange(t0), f1 = sRange(tr0), b0 = sRange(t1), b1 = sRange(tr1);
    if (f0 === null || f1 === null || b0 === null || b1 === null) return null;
    const lf = Math.max(s0, f0[0]) + 0.1, rf = Math.min(s1, f1[1]) - 0.1, lb = Math.max(s0, b0[0]) + 0.1, rb = Math.min(s1, b1[1]) - 0.1;
    const d = t1 - t0;
    if (rf - lf < 3 || rb - lb < 3) return null;
    if (Math.abs(tr0 - t0) > tanMax * (rf - lf) || Math.abs(lb - lf) > tanMax * d || Math.abs(rb - rf) > tanMax * d) return null;
    const q = quad(f, [[lf, t0], [rf, tr0], [rb, tr1], [lb, t1]]);
    return q !== null && insideLot(q, lot.area) && footprintSound(q) ? q : null;
  };
  /** The street range band over [s0, s1] and depth d, following a curved frontage. */
  let tEnd = 0;
  const band = (s0: number, s1: number, d: number): Vec[] | null => {
    const r = piece(s0, s1, 0.3, 0.3 + d, 0.3, 0.3 + d, cornerPlot ? -1 : TAN10);
    if (r !== null) { tEnd = 0.3 + d; return r; }
    if (cornerPlot) return null;
    const ta = minT(f, lot.area.outer, s0 + 0.2), tb = minT(f, lot.area.outer, s1 - 0.2);
    if (ta === null || tb === null) return null;
    for (const dt of [0.2, 0.5, 1]) {
      const q = piece(s0, s1, ta + dt, ta + dt + d, tb + dt, tb + dt + d);
      if (q !== null) { tEnd = Math.max(ta, tb) + dt + d; return q; }
    }
    return null;
  };

  // Waterfront (§6.6): a through plot gets a warehouse range of 4-8 m at its quay end, full width less a 2.6 m cart passage (none on a
  // plot under 9 m wide); the samples are inset when the quay end is ragged (Step 30f).
  const placeWarehouse = (): boolean => {
    const wd0 = 6 + 2 * rs[9]!;
    const cartLeft = wside === 0, noCart = W < 9;
    const su = cartLeft && !noCart ? 2.6 : 0, sv = cartLeft || noCart ? W : W - 2.6;
    let done = false;
    for (const ins of [0.2, 0.8, 1.6]) {
      const ta = maxT(f, lot.area.outer, su + ins), tb = maxT(f, lot.area.outer, sv - ins);
      if (ta === null || tb === null) continue;
      for (const wdp of [wd0, 6.5, 6, 5, 4.5, 4]) {
        for (let back = 0.3; back <= 3.3 && !done; back += 1) {
          done = accept(piece(su + ins, sv - ins, Math.min(ta, tb) - back - wdp, Math.min(ta, tb) - back), 2, "warehouse")
            || accept(piece(su + ins, sv - ins, ta - back - wdp, ta - back, tb - back - wdp, tb - back), 2, "warehouse");
        }
        if (done) break;
      }
      if (done) break;
    }
    // A skewed quay end: the part between the lot's own side lines at the warehouse's two depths.
    const tTop = Math.max(...lot.area.outer.map((v) => (v[0] - f.o[0]) * f.n[0] + (v[1] - f.o[1]) * f.n[1]));
    for (let wdp = wd0; !done && wdp >= 4; wdp -= 1) {
      for (let back = 0.3; back <= 6.3 && !done; back += 1) {
        const tb1 = tTop - back, tb0 = tb1 - wdp, r0 = sRange(tb0 + 0.01), r1 = sRange(tb1 - 0.01);
        if (r0 === null || r1 === null) continue;
        const lo = Math.max(r0[0], r1[0]) + 0.4, hi = Math.min(r0[1], r1[1]) - 0.4;
        if (hi - lo >= 3.4) done = accept(piece(lo, Math.min(hi, lo + 30), tb0, tb1), 2, "warehouse");
      }
    }
    return done;
  };

  // Street range.
  const sdT = spec.sd[0] + (spec.sd[1] - spec.sd[0]) * rs[3]!;
  let sd = Math.min(sdT, 0.62 * Dm);
  // A through plot keeps room for a quay-end warehouse of at least 4 m behind its street range (Step 30f).
  if (lot.through === true && type !== "warehouse") sd = Math.min(sd, Math.max(4, Dm - 5.2));
  if (sd < 4) sd = Math.min(4.6, Dm - 0.5);
  let ring: Vec[] | null = null;
  for (; sd >= 4 - 1e-9 && ring === null; sd -= 0.7) ring = band(su0, su1, sd);
  sd += 0.7;
  // An irregular or curved lot has no band across the whole frontage: a narrower range along it, widest first (Step 30j), so the
  // building stands in the lot's regular part instead of the generic fallback clipping a footprint to the lot's borders.
  const bare = (rg: readonly Vec[]): number => cps.length === 0 ? 0 : Math.min(...cps.map((c) => Math.min(...rg.map((q) => dist(q, c)))));
  /** A corner plot whose full-width range does not fit (oblique, acute or ragged corner): a rectangle square to the owner frontage,
   *  as wide as fits among those that start nearest the corner end; at an acute corner the offset is the acute-tip setback
   *  (Amendment 28). */
  const cornerSearch = (): Vec[] | null => {
    // A ragged corner remnant takes a range shallower than the usual 4 m (down to 3.2 m, short side >= 3 m) rather than none.
    for (const dd of [Math.min(sd, 0.62 * Dm), 6, 5, 4.2, 4, 3.6, 3.2]) {
      if (dd > Math.max(0.62 * Dm, 3.2) + 1e-9) continue;
      for (const t0c of [0.3, 0.8, 1.5, 2.5]) {
        const cands: { rg: Vec[]; off: number; a: number }[] = [];
        for (const ww of [Math.min(W - 0.4, 10), 8, 6.5, 5.5, 4.5, 3.6, 3.4]) {
          if (ww < 3.4 || ww > W) continue;
          for (let off = 0; off + ww <= W + 1e-9; off += 0.5) {
            const s0 = cornerSide === 1 ? su1 - off - ww : su0 + off;
            const rg = piece(s0, s0 + ww, t0c, t0c + dd, t0c, t0c + dd, -1);
            if (rg !== null) { cands.push({ rg, off, a: polygonArea({ outer: rg }) }); break; }
          }
        }
        if (cands.length === 0) continue;
        const minOff = Math.min(...cands.map((c) => c.off));
        let best = cands[0]!;
        for (const c of cands) if (c.off <= minOff + 1 && c.a > (best.off <= minOff + 1 ? best.a : 0)) best = c;
        tEnd = t0c + dd;
        return best.rg;
      }
    }
    // A ragged corner: a rectangle square to the lot's own frontage-side edge at the corner point (that edge is the owner
    // frontage's local direction, within 20 degrees of the chord frame).
    const R = lot.area.outer;
    let best: Vec[] | null = null, bestA = 0;
    for (const c of cps) {
      const i = R.findIndex((q) => q[0] === c[0] && q[1] === c[1]);
      if (i < 0) continue;
      for (const j of [(i + 1) % R.length, (i + R.length - 1) % R.length]) {
        const e = R[j]!, L = dist(c, e);
        if (L < 3.6) continue;
        const u: Vec = [(e[0] - c[0]) / L, (e[1] - c[1]) / L];
        if (Math.abs(u[0] * f.n[0] + u[1] * f.n[1]) > 0.34) continue;
        for (const sg of [1, -1]) {
          const n: Vec = [-u[1] * sg, u[0] * sg];
          const fr: Frame = { o: c, u, n, width: L, depth: L };
          for (const dd of [Math.min(sd, 0.62 * Dm), 6, 5, 4.2]) {
            if (dd < 4 - 1e-9) continue;
            for (const ww of [8, 6.5, 5.5, 4.5, 3.6]) {
              const rg = rect(fr, 0.3, 0.3 + ww, 0.3, 0.3 + dd);
              if (rg === null || !insideLot(rg, lot.area) || !footprintSound(rg) || bare(rg) > 0.9) continue;
              const a = polygonArea({ outer: rg });
              if (a > bestA) { best = rg; bestA = a; tEnd = D + 10; }
            }
          }
        }
      }
    }
    return best;
  };
  if (ring === null && cps.length > 0) { ring = cornerSearch(); if (ring !== null && tEnd < D + 5) sd = tEnd - 0.3; }
  if (ring === null) {
    const full = su1 - su0;
    for (let d = Math.min(sdT, 0.62 * Dm, 9); d >= 4 - 1e-9 && ring === null; d -= 1.4) {
      for (let ww = full * 0.85; ww >= 4 && ring === null; ww *= 0.85) {
        const stp = Math.max(1.5, ww * 0.25);
        // A corner plot's narrower range hugs the corner (Step 31b2c), not the far end.
        if (cornerSide === 1) { for (let s1 = su1; s1 - ww >= su0 - 1e-9 && ring === null; s1 -= stp) { ring = band(s1 - ww, s1, d); if (ring !== null) sd = d; } }
        else for (let s0 = su0; s0 + ww <= su1 + 1e-9 && ring === null; s0 += stp) { ring = band(s0, s0 + ww, d); if (ring !== null) sd = d; }
      }
    }
  }
  // A corner plot whose range does not reach the corner end takes the corner house there instead (Step 33f).
  let anchored = false, ring0: Vec[] | null = null;
  if (ccs.length > 0 && !reaches(ring)) {
    const rg = cornerAnchor(Math.max(3.2, Math.min(sdT, 0.62 * Dm < 4 ? 0.75 * D : 0.62 * Dm)));
    if (rg !== null) {
      ring0 = ring; ring = rg; anchored = true; sd = anchorD;
      tEnd = anchorFrame === f ? anchorT + anchorD : D + 10;
    }
  }
  if (ring === null) {
    // A through plot whose street range does not fit (a curved lane frontage) still carries its quay-end warehouse.
    if (lot.through === true && type !== "warehouse" && placeWarehouse()) return out;
    return null;
  }
  if (!accept(ring, type === "warehouse" ? Math.min(st, 2) : st, type === "warehouse" ? "warehouse" : "house", pend ? { pend: "1" } : undefined)) {
    if (!anchored || ring0 === null || !accept(ring0, type === "warehouse" ? Math.min(st, 2) : st, type === "warehouse" ? "warehouse" : "house", pend ? { pend: "1" } : undefined)) return null;
    anchored = false; ring0 = null;
  }
  // A corner house standing in its own frame keeps the street range found before beside it, when the two do not overlap.
  if (anchored && ring0 !== null) accept(ring0, st, "house");
  const bd = builtDepth(rank, rs[4]!);
  const t0 = tEnd + 0.1;
  // The rest of the frontage beside a corner house anchored in the plot's frame: a range from the corner house's side outward.
  const inF = anchored && anchorFrame !== null && (anchorFrame as Frame) === f;
  if (inF) {
    const nearLo = anchorS[0] - su0 < su1 - anchorS[1];
    const r0 = nearLo ? anchorS[1] + 0.05 : su0, r1 = nearLo ? su1 : anchorS[0] - 0.05;
    let done = false;
    for (let d = Math.max(sd, 4); d >= 4 - 1e-9 && !done; d -= 1) {
      for (let ww = r1 - r0; ww >= 3.4 && !done; ww = ww > 4 ? Math.max(3.4, ww * 0.85) : 0) {
        done = accept(nearLo ? band(r0, r0 + ww, d) : band(r1 - ww, r1, d), st, "house");
      }
    }
    tEnd = t0 - 0.1;
  }

  if (lot.through === true && type !== "warehouse") placeWarehouse();

  // Inn: galleried wing and barn.
  if (type === "inn") {
    const ww = 5.5;
    const maxLen = Math.min(20 - sd, Math.max(0, 0.7 * Dm - sd));
    let wing = false;
    if (maxLen >= 6) {
      for (const sIdx of [wside, 1 - wside]) {
        const u0 = sIdx === 0 ? su0 : su1 - ww;
        for (let L = Math.min(maxLen, 12 + 8 * rs[5]!); L >= 6 && !wing; L -= 1.5) wing = accept(piece(u0, u0 + ww, t0, t0 + L), Math.max(1, st - 1), "inn-wing");
        if (wing) break;
      }
    }
    for (let L = 5; L >= 4; L -= 1) {
      const d1 = 0.92 * Dm;
      if (d1 - L > t0 + 7 && accept(piece(W * 0.2, W * 0.8, d1 - L, d1), 1, "barn")) break;
    }
    return out;
  }

  // Corner house (Amendment 28): the main range above is square to the owner frontage. Where the side street meets it within
  // CORNER_SQUARE_TOL_DEG of 90 degrees, a return range of the same depth on the corner frontage completes an L of rectangles,
  // then a side-street house beyond it. At a more oblique corner there is no L: the side-street frontage beyond the main range
  // gets its own house square to the side street, and the wedge between stays yard.
  let cornerUsed = false;
  if (cornerSide !== null && cornerDev <= CORNER_SQUARE_TOL_DEG && (!anchored || inF)) {
    const thick = Math.min(sd, Math.max(3.4, W - 3.4));
    const Lr = Math.min(Math.max(0.35 * Dm, 5), 12);
    const c0 = inF ? (cornerSide === 0 ? anchorS[0] : anchorS[1] - thick) : cornerSide === 0 ? su0 : su1 - thick;
    if (accept(piece(c0, c0 + thick, t0 - 0.05, t0 + Lr, t0 - 0.05, t0 + Lr, -1), Math.max(1, st), "house")) {
      cornerUsed = true;
      const avail = D - (t0 + Lr);
      if (avail > 12) accept(piece(c0, c0 + Math.min(5.5, Math.max(4.2, thick)), t0 + Lr, t0 + Lr + Math.min(avail - 1, 9), t0 + Lr, t0 + Lr + Math.min(avail - 1, 9), -1), st, "house");
    }
  } else if (cornerSide !== null && cornerEdge !== null) {
    // The side-street edge, from its end nearest the frontage inward; the house stands square to it, beyond the main range.
    const [ea, eb] = cornerEdge;
    const ta = (ea[0] - f.o[0]) * f.n[0] + (ea[1] - f.o[1]) * f.n[1], tb = (eb[0] - f.o[0]) * f.n[0] + (eb[1] - f.o[1]) * f.n[1];
    const c = ta <= tb ? ea : eb, e = ta <= tb ? eb : ea, L = dist(c, e);
    if (L > 12 + sd) {
      const u: Vec = [(e[0] - c[0]) / L, (e[1] - c[1]) / L];
      let done = false;
      for (const sg of [1, -1]) {
        if (done) break;
        const n: Vec = [-u[1] * sg, u[0] * sg];
        const fr: Frame = { o: c, u, n, width: L, depth: L };
        const start = sd + 0.6;
        for (const dd of [6, 5, 4.2]) {
          for (const len of [Math.min(L - start - 1, 9), 7, 5.5, 4.2]) {
            if (len < 3.4 || start + len > L) continue;
            done = accept(rect(fr, start, start + len, 0.3, 0.3 + dd), st, "house");
            if (done) break;
          }
          if (done) break;
        }
      }
    }
  }

  // Courtyard house: a merchant house on a plot of at least 600 m2, ranges round a court of at least 25% of the enclosed area.
  let court = false;
  if (type === "merchant" && A >= 600 && cornerSide === null && pw === 0 && W >= 18) {
    const rw = 6;
    const Lc = Math.min(0.66 * Dm - t0 - rw, 20);
    if (Lc >= 8 && (W - 2 * rw) * Lc >= 0.25 * W * (t0 + Lc + rw)) {
      court = accept(piece(0.05, rw, t0, t0 + Lc), st, "wing") && accept(piece(W - rw, W - 0.05, t0, t0 + Lc), st, "wing") && accept(piece(0.05, W - 0.05, t0 + Lc, t0 + Lc + rw), st, "wing");
      if (!court) { out.length = 1; placed.length = 1; built = polygonArea(placed[0]!); }
    }
  }

  // Rear wing along one side line, away from a corner end; its length is solved from the rank's built depth.
  let wingEnd = 0, wu0 = 0, wd = 0, wingDone = false;
  const sw = su1 - su0;
  const tableWing = type === "merchant";
  const cap = Math.min(tableWing ? 0.66 * Dm : Math.min(BUILT_DEPTH_CAP_M, 0.66 * Dm), 40) - t0;
  const wantWing = spec.wing !== undefined && (spec.wing.p === undefined || rs[6]! < spec.wing.p);
  if (!court && wantWing && sw >= 3.4 && cap >= 3.4) {
    const ws = spec.wing!;
    wd = Math.min(ws.w[0] + (ws.w[1] - ws.w[0]) * rs[7]!, sw - 0.2, sw * 0.75);
    if (sw < 7) wd = Math.min(wd, sw - 0.3);
    wd = Math.max(wd, Math.min(3.3, sw - 0.3));
    // A plot too narrow for a side wing (under 5.5 m between the side lines) takes a rear extension across its width.
    if (sw < 5.5) wd = sw - 0.1;
    // Wing length = the rank's built depth minus the range depth; merchant uses its table length (Amendment 25).
    let L0 = tableWing ? ws.len[0] + (ws.len[1] - ws.len[0]) * rs[5]! : bd - t0;
    // A range that already reaches the built depth keeps no wing; otherwise the wing is at least 3.4 m long (3 m short side).
    if (!tableWing && L0 >= 1.5) L0 = Math.max(L0, 3.4);
    L0 = Math.min(L0, cap);
    const sides = L0 < 3.4 ? [] : cornerSide !== null ? [wside] : [wside, 1 - wside];
    for (const sIdx of sides) {
      wu0 = sIdx === 0 ? su0 : su1 - wd;
      for (let L = L0; L >= 3.4 && !wingDone; L -= 1) {
        wingDone = accept(piece(wu0, wu0 + wd, t0, t0 + L), Math.max(1, st - 1), lot.wharf === true && type === "merchant" ? "warehouse" : "wing");
        if (wingDone) wingEnd = t0 + L;
      }
      if (wingDone) break;
    }
  }

  // Back court (§6.6): a back range against the rear boundary behind an open court of at least 4 m.
  let tailLimit = tailT;
  if (bc && !court) {
    let near = t0 - 0.1;
    for (const o of placed) for (const v of o.outer) near = Math.max(near, (v[0] - f.o[0]) * f.n[0] + (v[1] - f.o[1]) * f.n[1]);
    const narrow = sw < 6;
    const bdp = 4 + rs[4]!, bl = narrow ? 5 + 3 * rs[6]! : bdp;
    // Candidate widths (60-100% of the plot width, or 3.5-4.5 m along a side line) and positions, the drawn ones first.
    const bws = narrow ? [3.5 + rs[5]!, 4.5, 3.5] : [sw * (0.6 + 0.4 * rs[5]!), sw * 0.8, sw * 0.6];
    const placeAt = (bw: number, bs0: number): boolean => {
      for (let back = 0.3; back <= 4.3; back += 1) {
        const ta = maxT(f, lot.area.outer, bs0 + 0.2), tb = maxT(f, lot.area.outer, bs0 + bw - 0.2);
        if (ta === null || tb === null) return false;
        const t1 = Math.min(ta, tb) - back, tz = t1 - bl;
        if (tz < near + 4) return false;
        if (accept(piece(bs0, bs0 + bw, tz, t1, tz, t1, -1), Math.max(1, st - 1), "house", { backcourt: "1" })) { tailLimit = Math.min(tailT, tz - 4); return true; }
      }
      return false;
    };
    const awayLeft = narrow && (wu0 > su0 + 0.5 || !wingDone);
    outer: for (const bw of bws) {
      const starts = narrow ? (awayLeft ? [su0, su1 - bw] : [su1 - bw, su0]) : [su0 + (sw - bw) * rs[7]!, su0, su1 - bw];
      for (const bs0 of starts) if (placeAt(bw, bs0)) break outer;
    }
  }

  // Outbuildings abutting the wing's end and the street range's back, against the side lines, up to two deep; the tail stays open.
  if (spec.shed && !(cornerUsed && !wingDone) && !court && rs[8]! < (rank <= 2 ? 0.9 : 0.8)) {
    const slots: { from: number; sa: number; w: number }[] = [];
    if (wingDone) slots.push({ from: wingEnd, sa: wu0, w: wd });
    else {
      const w0 = Math.min(sw - 0.2, sw >= 9 ? 4.2 + 1.2 * rs[9]! : 3.6 + 1.2 * rs[9]!);
      slots.push({ from: t0, sa: wside === 0 ? su0 : su1 - w0, w: w0 });
      if (sw >= 9.5 && cornerSide === null) { const w1 = Math.min(5, sw - w0 - 0.4); if (w1 >= 3.4) slots.push({ from: t0, sa: wside === 0 ? su1 - w1 : su0, w: w1 }); }
    }
    for (let k = 0; k < 2 && slots.length > 0; k++) {
      slots.sort((x, y) => x.from - y.from);
      const sl = slots[0]!;
      const shd = Math.min(3.5 + 1.3 * ((rs[9]! * 7 + k * 0.37) % 1), tailLimit - sl.from);
      if (shd < 3.2 || sl.w < 3 || !accept(piece(sl.sa, sl.sa + sl.w, sl.from, sl.from + shd), 1, "outbuilding")) { slots.shift(); continue; }
      sl.from += shd;
    }
  }
  return out;
}
